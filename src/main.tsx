import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

function renderStartupError(err: unknown) {
  const rootEl = document.getElementById('root');
  if (!rootEl || rootEl.childElementCount > 0) return;
  const msg = err instanceof Error ? err.message : String(err || 'Unknown startup error');
  const box = document.createElement('div');
  box.style.cssText =
    'min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;font-family:system-ui,sans-serif;background:#f8fafc;color:#0f172a;';
  const card = document.createElement('div');
  card.style.cssText =
    'max-width:520px;width:100%;background:#ffffff;border:1px solid #cbd5e1;border-radius:12px;padding:20px;box-shadow:0 4px 14px rgba(15,23,42,.08);';
  const h2 = document.createElement('h2');
  h2.textContent = 'Unable to load INSIGHT BRIDGE';
  h2.style.cssText = 'margin:0 0 8px;font-size:16px;font-weight:700;color:#b91c1c;';
  const p = document.createElement('p');
  p.textContent = msg;
  p.style.cssText = 'margin:0;font-size:13px;line-height:1.5;color:#334155;word-break:break-word;';
  card.appendChild(h2);
  card.appendChild(p);
  box.appendChild(card);
  rootEl.appendChild(box);
}

window.addEventListener('error', (event) => {
  renderStartupError(event.error || event.message);
});

try {
  createRoot(document.getElementById('root')!).render(<App />);
} catch (err) {
  renderStartupError(err);
}
