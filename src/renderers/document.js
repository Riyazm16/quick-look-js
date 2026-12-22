import { loadScriptOnce } from '../utils.js';

export async function renderDocxPreview({
  buffer,
  container,
  options,
  isCurrent,
}) {
  let docxLib = options.parsers?.docxPreview || (typeof window !== 'undefined' ? window.docx : null);

  if (!docxLib && options.vendorBaseUrl) {
    const base = options.vendorBaseUrl.replace(/\/+$/, '');
    if (typeof window !== 'undefined' && !window.JSZip) {
      await loadScriptOnce(`${base}/jszip.min.js`);
    }
    await loadScriptOnce(`${base}/docx-preview.min.js`);
    docxLib = typeof window !== 'undefined' ? window.docx : null;
  }

  if (!docxLib) {
    try {
      if (typeof window !== 'undefined' && !window.JSZip) {
        const jszipMod = await import('jszip');
        window.JSZip = jszipMod?.default || jszipMod;
      }
      const mod = await import('docx-preview');
      docxLib = typeof mod?.renderAsync === 'function' ? mod : mod?.default || null;
    } catch {
      docxLib = null;
    }
  }

  if (!docxLib || typeof docxLib.renderAsync !== 'function') {
    throw new Error(
      'docx-preview parser not found. Pass options.parsers.docxPreview or configure options.vendorBaseUrl.'
    );
  }

  if (!isCurrent()) return null;

  container.innerHTML = `
    <div class="ql-root">
      <div class="ql-statusbar">
        <span>Rendered client-side via <strong>docx-preview</strong></span>
        <span data-ql="status">Rendering...</span>
      </div>
      <div class="ql-scroll"><div data-ql="host" class="ql-docx-host"></div></div>
    </div>
  `;

  const host = container.querySelector('[data-ql="host"]');
  await docxLib.renderAsync(buffer.slice(0), host, undefined, {
    inWrapper: true,
    ignoreWidth: false,
    ignoreHeight: false,
    breakPages: true,
  });

  if (!isCurrent()) return null;
  const statusEl = container.querySelector('[data-ql="status"]');
  if (statusEl) statusEl.textContent = 'Ready';
  return { details: 'DOCX rendered' };
}

export async function renderPptxPreview({
  buffer,
  container,
  options,
  isCurrent,
}) {
  let pptxLib =
    options.parsers?.pptxPreview || (typeof window !== 'undefined' ? window.pptxPreview : null);

  if (!pptxLib && options.vendorBaseUrl) {
    const base = options.vendorBaseUrl.replace(/\/+$/, '');
    await loadScriptOnce(`${base}/pptx-preview.umd.js`);
    pptxLib = typeof window !== 'undefined' ? window.pptxPreview : null;
  }

  if (!pptxLib) {
    try {
      const mod = await import('pptx-preview');
      pptxLib = typeof mod?.init === 'function' ? mod : mod?.default || null;
    } catch {
      pptxLib = null;
    }
  }

  if (!pptxLib || typeof pptxLib.init !== 'function') {
    throw new Error(
      'pptx-preview parser not found. Pass options.parsers.pptxPreview or configure options.vendorBaseUrl.'
    );
  }

  if (!isCurrent()) return null;

  container.innerHTML = `
    <div class="ql-root">
      <div class="ql-statusbar">
        <span>Rendered client-side via <strong>pptx-preview</strong></span>
        <span data-ql="status">Rendering slides...</span>
      </div>
      <div class="ql-scroll"><div data-ql="host" class="ql-pptx-host"></div></div>
    </div>
  `;

  const host = container.querySelector('[data-ql="host"]');
  const width = Math.max(Math.min((host.clientWidth || 900) - 40, 960), 480);
  const height = Math.round((width * 9) / 16);
  const previewer = pptxLib.init(host, { width, height });
  await previewer.preview(buffer.slice(0));

  if (!isCurrent()) return null;
  const statusEl = container.querySelector('[data-ql="status"]');
  if (statusEl) statusEl.textContent = 'Ready';
  return { details: 'PPTX slides rendered' };
}
