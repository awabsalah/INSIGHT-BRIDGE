/**
 * Captures rendered Recharts SVG elements inside a report preview container as PNG data URLs.
 */
export async function captureChartSvgs(
  containerEl: HTMLElement | null
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (!containerEl) return map;

  const nodes = containerEl.querySelectorAll<HTMLElement>('[data-report-chart-id]');
  for (const node of nodes) {
    const vizId = node.getAttribute('data-report-chart-id');
    const svg = node.querySelector('svg');
    if (!vizId || !svg) continue;

    try {
      const rect = svg.getBoundingClientRect();
      const rawW = Math.max(svg.clientWidth || rect.width || 640, 320);
      const rawH = Math.max(svg.clientHeight || rect.height || 240, 180);
      const svgClone = svg.cloneNode(true) as SVGSVGElement;
      if (!svgClone.getAttribute('viewBox')) {
        svgClone.setAttribute('viewBox', `0 0 ${rawW} ${rawH}`);
      }
      svgClone.setAttribute('width', String(rawW));
      svgClone.setAttribute('height', String(rawH));

      const serializer = new XMLSerializer();
      const svgStr = serializer.serializeToString(svgClone);
      const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('SVG load error'));
        img.src = url;
      });
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(rawW * 2);
      canvas.height = Math.round(rawH * 2);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        map.set(vizId, canvas.toDataURL('image/png'));
      }
      URL.revokeObjectURL(url);
    } catch {
      // Skip chart image capture if SVG serialization fails
    }
  }
  return map;
}
