import { escapeHtml } from '../utils.js';

export function renderPdfPreview({ name, buffer, container, tracker }) {
  const url = tracker.create(new Blob([buffer], { type: 'application/pdf' }));
  container.innerHTML = `
    <div class="ql-root">
      <div class="ql-statusbar">
        <span>Native browser PDF engine (in-memory <code>blob:</code>)</span>
        <span>100% client-side</span>
      </div>
      <iframe class="ql-pdf-frame" src="${url}" title="${escapeHtml(name)}"></iframe>
    </div>
  `;
  return { details: 'PDF ready' };
}

export function renderImagePreview({
  name,
  ext,
  buffer,
  container,
  tracker,
  isCurrent,
  onMeta,
}) {
  const mime = ext === 'png' ? 'image/png' : 'image/jpeg';
  const url = tracker.create(new Blob([buffer], { type: mime }));
  let zoom = null;

  container.innerHTML = `
    <div class="ql-root">
      <div class="ql-statusbar">
        <span data-ql="meta">Loading image...</span>
        <div class="ql-controls">
          <button type="button" data-ql="zoom-out" class="ql-btn">-</button>
          <button type="button" data-ql="zoom-fit" class="ql-btn">Fit</button>
          <button type="button" data-ql="zoom-100" class="ql-btn">100%</button>
          <button type="button" data-ql="zoom-in" class="ql-btn">+</button>
        </div>
      </div>
      <div class="ql-image-stage">
        <img data-ql="img" class="fit" decoding="async" alt="${escapeHtml(name)}" src="${url}" />
      </div>
    </div>
  `;

  const img = container.querySelector('[data-ql="img"]');
  const meta = container.querySelector('[data-ql="meta"]');

  const applyZoom = (pct) => {
    zoom = pct;
    if (zoom === null) {
      img.className = 'fit';
      img.style.width = '';
    } else {
      img.className = '';
      img.style.width = `${Math.round((img.naturalWidth * zoom) / 100)}px`;
    }
    if (img.naturalWidth) {
      meta.textContent = `${img.naturalWidth} × ${img.naturalHeight} px · ${zoom === null ? 'Fit' : `${zoom}%`}`;
    }
  };

  img.onload = () => {
    if (!isCurrent()) return;
    meta.textContent = `${img.naturalWidth} × ${img.naturalHeight} px · Fit`;
    onMeta?.(`${img.naturalWidth}×${img.naturalHeight}`);
  };

  container.querySelector('[data-ql="zoom-fit"]').onclick = () => applyZoom(null);
  container.querySelector('[data-ql="zoom-100"]').onclick = () => applyZoom(100);
  container.querySelector('[data-ql="zoom-in"]').onclick = () =>
    applyZoom(Math.min((zoom ?? 100) + 25, 400));
  container.querySelector('[data-ql="zoom-out"]').onclick = () =>
    applyZoom(Math.max((zoom ?? 100) - 25, 25));

  return { details: `${ext.toUpperCase()} image` };
}
