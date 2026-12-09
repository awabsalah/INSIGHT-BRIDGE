import { auth } from './firebase';

const DIRECT_UPLOAD_THRESHOLD_BYTES = 3 * 1024 * 1024; // 3 MB
const CHUNK_BYTES = 2 * 1024 * 1024; // 2 MB chunks (stays safely under proxy limits)

export function resolveApiUrl(pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) {
    return pathOrUrl;
  }
  const configuredBase = (
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_API_BASE_URL || ''
  )
    .trim()
    .replace(/\/+$/, '');
  if (!configuredBase) {
    return pathOrUrl;
  }
  const normalizedPath = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${configuredBase}${normalizedPath}`;
}

async function getBearerHeaders(extra?: Record<string, string>): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('You must sign in with Google before performing this action.');
  }
  const token = await user.getIdToken();
  return {
    Authorization: `Bearer ${token}`,
    ...extra,
  };
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

class TransientProxyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TransientProxyError';
  }
}

function isNetworkFetchError(err: unknown): boolean {
  if (err instanceof TypeError) return true;
  if (err instanceof Error) {
    return /failed to fetch|networkerror|network request failed|load failed|err_network|connection reset|econnreset/i.test(
      err.message
    );
  }
  return false;
}

function toFriendlyNetworkError(err: unknown): Error {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return new Error('No internet connection detected. Reconnect and retry.');
  }
  const configuredBase = (
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_API_BASE_URL || ''
  ).trim();
  const isStaticHost =
    typeof window !== 'undefined' &&
    /\.github\.io$/i.test(window.location.hostname) &&
    !configuredBase;
  if (isStaticHost) {
    return new Error(
      'Static hosting (GitHub Pages) does not run the backend /api server. Configure VITE_API_BASE_URL or use the full-stack server.'
    );
  }
  if (isNetworkFetchError(err)) {
    return new Error(
      'Network connection interrupted while reaching the server. Please check your connection and try again.'
    );
  }
  return err instanceof Error ? err : new Error(String(err || 'Request failed.'));
}

function normalizeServerErrorMessage(rawMessage: string, fallbackPrefix: string, status: number): string {
  const trimmed = rawMessage.trim();
  if (trimmed.startsWith('{')) {
    try {
      const obj = JSON.parse(trimmed) as {
        error?: { code?: number; message?: string; status?: string };
        message?: string;
      };
      const inner = obj.error ?? obj;
      if (inner.message && inner.message.trim()) {
        return inner.message.trim();
      }
    } catch {
      // Keep original text
    }
  }
  return trimmed || `${fallbackPrefix} (${status})`;
}

async function parseJsonResponseSafe<TResponse>(
  res: Response,
  fallbackErrorPrefix: string
): Promise<TResponse> {
  const rawText = await res.text();
  const trimmed = rawText.trim();
  const looksLikeHtml =
    trimmed.startsWith('<') ||
    (res.headers.get('content-type') || '').toLowerCase().includes('text/html');

  if (looksLikeHtml) {
    if (res.status === 413) {
      throw new Error('File or payload exceeded proxy size limit (HTTP 413).');
    }
    if (res.status === 200 || res.status === 502 || res.status === 503 || res.status === 504) {
      throw new TransientProxyError(
        `${fallbackErrorPrefix} (HTTP ${res.status}): Server returned HTML instead of JSON. Please retry.`
      );
    }
    throw new Error(
      `${fallbackErrorPrefix} (HTTP ${res.status}): Server returned HTML instead of JSON. Please retry.`
    );
  }

  let parsed: unknown = null;
  if (trimmed) {
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      if (res.status >= 502 && res.status <= 504) {
        throw new TransientProxyError(
          `${fallbackErrorPrefix} (HTTP ${res.status}): Temporary gateway error. Please retry.`
        );
      }
      throw new Error(
        `${fallbackErrorPrefix} (HTTP ${res.status}): Invalid JSON response from server.`
      );
    }
  }

  if (!res.ok) {
    const errObj = parsed as { error?: string } | null;
    const cleanMsg = normalizeServerErrorMessage(
      errObj?.error || '',
      fallbackErrorPrefix,
      res.status
    );
    if ([502, 504].includes(res.status)) {
      throw new TransientProxyError(cleanMsg);
    }
    throw new Error(cleanMsg);
  }

  return parsed as TResponse;
}

async function fetchWithTransientRetry<T>(
  runRequest: () => Promise<T>,
  maxRetries = 2
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await runRequest();
    } catch (err) {
      lastError = err;
      const isTransient = err instanceof TransientProxyError || isNetworkFetchError(err);
      if (!isTransient || attempt === maxRetries) {
        throw isNetworkFetchError(err) ? toFriendlyNetworkError(err) : err;
      }
      await sleep(900 * (attempt + 1));
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Request failed.');
}

export async function apiPostJson<TResponse>(url: string, body: unknown): Promise<TResponse> {
  const targetUrl = resolveApiUrl(url);
  return fetchWithTransientRetry(async () => {
    const headers = await getBearerHeaders({ 'Content-Type': 'application/json' });
    const res = await fetch(targetUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
    return parseJsonResponseSafe<TResponse>(res, 'Request failed');
  });
}

export async function apiPostForm<TResponse>(url: string, formData: FormData): Promise<TResponse> {
  const targetUrl = resolveApiUrl(url);
  return fetchWithTransientRetry(async () => {
    const headers = await getBearerHeaders();
    const res = await fetch(targetUrl, {
      method: 'POST',
      headers,
      body: formData,
    });
    return parseJsonResponseSafe<TResponse>(res, 'Upload failed');
  });
}

export async function apiUploadAndParseFile<TResponse>(
  file: File,
  sheetName?: string,
  onProgress?: (pct: number) => void,
  language?: string
): Promise<TResponse> {
  if (file.size <= DIRECT_UPLOAD_THRESHOLD_BYTES) {
    onProgress?.(25);
    const formData = new FormData();
    formData.append('file', file);
    if (sheetName) formData.append('sheetName', sheetName);
    if (language) formData.append('language', language);
    try {
      const result = await apiPostForm<TResponse>('/api/ingest/parse-file', formData);
      onProgress?.(100);
      return result;
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      // If proxy rejected single upload (413/HTML/network drop), retry transparently using chunked upload
      if (
        !msg.includes('413') &&
        !msg.includes('HTML') &&
        !isNetworkFetchError(err) &&
        !/network connection interrupted/i.test(msg)
      ) {
        throw err;
      }
    }
  }

  const totalChunks = Math.max(1, Math.ceil(file.size / CHUNK_BYTES));
  const uploadId = `up_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

  for (let i = 0; i < totalChunks; i++) {
    const start = i * CHUNK_BYTES;
    const end = Math.min(file.size, start + CHUNK_BYTES);
    const slice = file.slice(start, end);

    const formData = new FormData();
    formData.append('chunk', slice, file.name);
    formData.append('uploadId', uploadId);
    formData.append('fileName', file.name);
    formData.append('chunkIndex', String(i));
    formData.append('totalChunks', String(totalChunks));

    await apiPostForm('/api/ingest/upload-chunk', formData);
    onProgress?.(Math.min(85, Math.round(((i + 1) / totalChunks) * 80) + 5));
  }

  onProgress?.(90);
  const parsed = await apiPostJson<TResponse>('/api/ingest/parse-chunked', {
    uploadId,
    sheetName,
    language,
  });
  onProgress?.(100);
  return parsed;
}

export async function apiDownloadBlob(url: string, body: unknown): Promise<Blob> {
  const targetUrl = resolveApiUrl(url);
  return fetchWithTransientRetry(async () => {
    const headers = await getBearerHeaders({ 'Content-Type': 'application/json' });
    const res = await fetch(targetUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const text = await res.text();
      let msg = `Export failed (${res.status})`;
      try {
        const errBody = JSON.parse(text) as { error?: string };
        if (errBody.error) msg = errBody.error;
      } catch {
        if (text.trim().startsWith('<')) {
          if (res.status === 502 || res.status === 503 || res.status === 504) {
            throw new TransientProxyError(
              `Export failed (HTTP ${res.status}): Server returned HTML instead of file data.`
            );
          }
          msg = `Export failed (HTTP ${res.status}): Server returned HTML instead of file data.`;
        }
      }
      if ([502, 504].includes(res.status)) {
        throw new TransientProxyError(msg);
      }
      throw new Error(msg);
    }
    return await res.blob();
  });
}
