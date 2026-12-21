/*! quicklook-js v1.0.0 | MIT License | (c) Riyaj Mulla */
(function (globalScope) {
  'use strict';
  // --- utils.js ---
  const FORMAT_EXTENSIONS = Object.freeze({
    pdf: ['pdf'],
    image: ['png', 'jpg', 'jpeg'],
    text: ['txt'],
    spreadsheet: ['xlsx', 'xls', 'ods', 'csv'],
    docx: ['docx'],
    pptx: ['pptx'],
  });

  const SUPPORTED_FORMATS = Object.freeze([
    'pdf',
    'png',
    'jpg',
    'jpeg',
    'txt',
    'docx',
    'xlsx',
    'xls',
    'ods',
    'csv',
    'pptx',
  ]);

  const EXTENSION_TO_CATEGORY = new Map();
  for (const [category, exts] of Object.entries(FORMAT_EXTENSIONS)) {
    for (const ext of exts) {
      EXTENSION_TO_CATEGORY.set(ext, category);
    }
  }

  function getExtension(filename) {
    if (typeof filename !== 'string') return '';
    const clean = filename.trim().split('?')[0].split('#')[0];
    const idx = clean.lastIndexOf('.');
    return idx > 0 && idx < clean.length - 1 ? clean.slice(idx + 1).toLowerCase() : '';
  }

  function detectFormat(filename) {
    const ext = getExtension(filename);
    return EXTENSION_TO_CATEGORY.get(ext) || null;
  }

  function isSupportedFile(filename) {
    return detectFormat(filename) !== null;
  }

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function debounce(fn, waitMs = 150) {
    let timer;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), waitMs);
    };
  }

  const scriptCache = new Map();

  function loadScriptOnce(src) {
    if (typeof document === 'undefined') {
      return Promise.reject(new Error('Script loading requires a browser DOM environment.'));
    }
    if (scriptCache.has(src)) return scriptCache.get(src);
    const promise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        scriptCache.delete(src);
        reject(new Error(`Failed to load parser script: ${src}`));
      };
      document.head.appendChild(script);
    });
    scriptCache.set(src, promise);
    return promise;
  }

  function createObjectUrlTracker() {
    const urls = new Set();
    return {
      create(blob) {
        const url = URL.createObjectURL(blob);
        urls.add(url);
        return url;
      },
      revokeAll() {
        for (const url of urls) {
          URL.revokeObjectURL(url);
        }
        urls.clear();
      },
    };
  }

  // --- renderers/spreadsheet.js ---
  async function renderSpreadsheetPreview({
    buffer,
    container,
    options,
    isCurrent,
  }) {
    const rowLimit = options.initialRowLimit ?? 300;
    let xlsxLib = options.parsers?.xlsx || (typeof window !== 'undefined' ? window.XLSX : null);

    if (!xlsxLib && options.vendorBaseUrl) {
      const base = options.vendorBaseUrl.replace(/\/+$/, '');
      await loadScriptOnce(`${base}/xlsx.full.min.js`);
      xlsxLib = typeof window !== 'undefined' ? window.XLSX : null;
    }

    if (!xlsxLib) {
      throw new Error(
        'SheetJS parser not found. Pass options.parsers.xlsx or configure options.vendorBaseUrl.'
      );
    }

    if (!isCurrent()) return null;

    const workbook = xlsxLib.read(buffer, { type: 'array' });
    if (!isCurrent()) return null;

    let activeSheet = workbook.SheetNames[0] || '';
    let searchTerm = '';
    let showAll = false;

    container.innerHTML = `
      <div class="ql-root">
        <div class="ql-statusbar">
          <div class="ql-sheet-tabs" data-ql="tabs"></div>
          <div class="ql-controls">
            <span data-ql="stats"></span>
            <input data-ql="search" class="ql-search" placeholder="Filter rows..." />
          </div>
        </div>
        <div class="ql-scroll" data-ql="scroll"></div>
        <div data-ql="truncation" class="ql-truncation-bar" style="display:none"></div>
      </div>
    `;

    const tabsEl = container.querySelector('[data-ql="tabs"]');
    const statsEl = container.querySelector('[data-ql="stats"]');
    const searchEl = container.querySelector('[data-ql="search"]');
    const scrollEl = container.querySelector('[data-ql="scroll"]');
    const truncEl = container.querySelector('[data-ql="truncation"]');

    function paintTabs() {
      tabsEl.innerHTML = '';
      for (const sheetName of workbook.SheetNames) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `ql-sheet-tab${sheetName === activeSheet ? ' active' : ''}`;
        btn.textContent = sheetName;
        btn.onclick = () => {
          activeSheet = sheetName;
          showAll = false;
          paintTabs();
          paintTable();
        };
        tabsEl.appendChild(btn);
      }
    }

    function paintTable() {
      const sheet = workbook.Sheets[activeSheet];
      const allRows = sheet
        ? xlsxLib.utils.sheet_to_json(sheet, { header: 1, defval: '', blankrows: false })
        : [];
      const maxCols = allRows.reduce((max, row) => Math.max(max, row.length), 0);
      const query = searchTerm.trim().toLowerCase();
      const filtered = query
        ? allRows.filter((row) =>
            row.some((cell) => String(cell ?? '').toLowerCase().includes(query))
          )
        : allRows;

      statsEl.textContent = `${filtered.length.toLocaleString()} rows × ${maxCols} cols`;

      if (filtered.length === 0) {
        scrollEl.innerHTML = `<div class="ql-center">No matching rows in "${escapeHtml(activeSheet)}".</div>`;
        truncEl.style.display = 'none';
        return;
      }

      const visible = showAll ? filtered : filtered.slice(0, rowLimit);
      const headerRow = visible[0] || [];
      const bodyRows = visible.slice(1);

      let html = '<table class="ql-table"><thead><tr><th class="ql-row-num">#</th>';
      for (let c = 0; c < maxCols; c++) {
        const label = String(headerRow[c] ?? '') || `Col ${c + 1}`;
        html += `<th title="${escapeHtml(label)}">${escapeHtml(label)}</th>`;
      }
      html += '</tr></thead><tbody>';

      for (let r = 0; r < bodyRows.length; r++) {
        const row = bodyRows[r];
        html += `<tr><td class="ql-row-num">${r + 2}</td>`;
        for (let c = 0; c < maxCols; c++) {
          const val = String(row[c] ?? '');
          html += `<td title="${escapeHtml(val)}">${escapeHtml(val)}</td>`;
        }
        html += '</tr>';
      }
      html += '</tbody></table>';
      scrollEl.innerHTML = html;

      if (!showAll && filtered.length > rowLimit) {
        truncEl.style.display = 'flex';
        truncEl.innerHTML = `
          <span>Showing first ${rowLimit.toLocaleString()} of ${filtered.length.toLocaleString()} rows for instant preview.</span>
          <button type="button" data-ql="load-all" class="ql-btn">Load all ${filtered.length.toLocaleString()} rows</button>
        `;
        truncEl.querySelector('[data-ql="load-all"]').onclick = () => {
          showAll = true;
          paintTable();
        };
      } else {
        truncEl.style.display = 'none';
      }
    }

    searchEl.oninput = debounce((e) => {
      searchTerm = e.target.value;
      paintTable();
    }, 150);

    paintTabs();
    paintTable();

    return { details: `${workbook.SheetNames.length} sheet(s)` };
  }

  // --- renderers/document.js ---
  async function renderDocxPreview({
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

  async function renderPptxPreview({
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

  // --- renderers/media.js ---
  function renderPdfPreview({ name, buffer, container, tracker }) {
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

  function renderImagePreview({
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

  // --- renderers/text.js ---
  function renderTextPreview({ buffer, container, options }) {
    const lineLimit = options.initialTextLines ?? 2000;
    const text = new TextDecoder('utf-8').decode(buffer);
    const allLines = text.split(/\r?\n/);
    let searchTerm = '';
    let showAll = false;

    container.innerHTML = `
      <div class="ql-root">
        <div class="ql-statusbar">
          <span data-ql="stats"></span>
          <input data-ql="search" class="ql-search" placeholder="Filter lines..." />
        </div>
        <div class="ql-scroll"><pre data-ql="pre" class="ql-txt-view"></pre></div>
        <div data-ql="truncation" class="ql-truncation-bar" style="display:none"></div>
      </div>
    `;

    const statsEl = container.querySelector('[data-ql="stats"]');
    const searchEl = container.querySelector('[data-ql="search"]');
    const preEl = container.querySelector('[data-ql="pre"]');
    const truncEl = container.querySelector('[data-ql="truncation"]');

    function paint() {
      const query = searchTerm.trim().toLowerCase();
      const matched = query
        ? allLines.filter((line) => line.toLowerCase().includes(query))
        : allLines;
      statsEl.textContent = `${matched.length.toLocaleString()} lines · ${text.length.toLocaleString()} chars`;
      const visible = showAll ? matched : matched.slice(0, lineLimit);
      preEl.textContent = visible.join('\n');

      if (!showAll && matched.length > lineLimit) {
        truncEl.style.display = 'flex';
        truncEl.innerHTML = `
          <span>Showing first ${lineLimit.toLocaleString()} of ${matched.length.toLocaleString()} lines.</span>
          <button type="button" data-ql="load-all" class="ql-btn">Load all ${matched.length.toLocaleString()} lines</button>
        `;
        truncEl.querySelector('[data-ql="load-all"]').onclick = () => {
          showAll = true;
          paint();
        };
      } else {
        truncEl.style.display = 'none';
      }
    }

    searchEl.oninput = debounce((e) => {
      searchTerm = e.target.value;
      paint();
    }, 150);

    paint();

    return { details: `${allLines.length.toLocaleString()} lines` };
  }

  // --- index.js ---
  async function normalizeFileInput(input) {
    if (!input) {
      throw new Error('QuickLook requires a File or { name, buffer } input.');
    }
    if (typeof File !== 'undefined' && input instanceof File) {
      const buffer = await input.arrayBuffer();
      return { name: input.name, buffer, size: input.size };
    }
    if (typeof input.name === 'string' && input.buffer instanceof ArrayBuffer) {
      return {
        name: input.name,
        buffer: input.buffer,
        size: typeof input.size === 'number' ? input.size : input.buffer.byteLength,
      };
    }
    throw new Error('Invalid file input. Expected a browser File or { name: string, buffer: ArrayBuffer }.');
  }

  function createQuickLook(defaultOptions = {}) {
    const tracker = createObjectUrlTracker();
    let renderSeq = 0;

    async function render(fileInput, container, callOptions = {}) {
      if (!container) {
        throw new Error('QuickLook requires a target DOM element container.');
      }

      const options = {
        ...defaultOptions,
        ...callOptions,
        parsers: {
          ...(defaultOptions.parsers || {}),
          ...(callOptions.parsers || {}),
        },
      };

      const seq = ++renderSeq;
      const isCurrent = () => seq === renderSeq;
      tracker.revokeAll();

      const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const file = await normalizeFileInput(fileInput);
      if (!isCurrent()) return null;

      const ext = getExtension(file.name);
      const category = detectFormat(file.name);

      container.innerHTML = `<div class="ql-root"><div class="ql-center">Rendering ${escapeHtml(file.name)}...</div></div>`;

      try {
        let result = null;

        if (category === 'pdf') {
          result = renderPdfPreview({ name: file.name, buffer: file.buffer, container, tracker });
        } else if (category === 'image') {
          result = renderImagePreview({
            name: file.name,
            ext,
            buffer: file.buffer,
            container,
            tracker,
            isCurrent,
            onMeta: (dims) => {
              const elapsed = Math.round(
                (typeof performance !== 'undefined' ? performance.now() : Date.now()) - start
              );
              options.onRenderComplete?.({ format: ext, category, elapsedMs: elapsed, details: dims });
            },
          });
        } else if (category === 'text') {
          result = renderTextPreview({ buffer: file.buffer, container, options });
        } else if (category === 'spreadsheet') {
          result = await renderSpreadsheetPreview({
            buffer: file.buffer,
            container,
            options,
            isCurrent,
          });
        } else if (category === 'docx') {
          result = await renderDocxPreview({
            buffer: file.buffer,
            container,
            options,
            isCurrent,
          });
        } else if (category === 'pptx') {
          result = await renderPptxPreview({
            buffer: file.buffer,
            container,
            options,
            isCurrent,
          });
        } else {
          throw new Error(
            `Unsupported format ".${ext || 'unknown'}". Supported formats: ${SUPPORTED_FORMATS.map((f) => `.${f}`).join(', ')}`
          );
        }

        if (!isCurrent() || !result) return null;

        const elapsedMs = Math.round(
          (typeof performance !== 'undefined' ? performance.now() : Date.now()) - start
        );
        const summary = {
          format: ext,
          category,
          elapsedMs,
          details: result.details,
        };
        if (category !== 'image') {
          options.onRenderComplete?.(summary);
        }
        return summary;
      } catch (err) {
        if (!isCurrent()) return null;
        const message = err instanceof Error ? err.message : String(err);
        container.innerHTML = `
          <div class="ql-root">
            <div class="ql-center">
              <div class="ql-error">
                <strong>Preview failed</strong>
                <div style="margin-top:6px">${escapeHtml(message)}</div>
              </div>
            </div>
          </div>
        `;
        options.onError?.(err);
        throw err;
      }
    }

    function destroy(container) {
      renderSeq++;
      tracker.revokeAll();
      if (container) {
        container.innerHTML = '';
      }
    }

    return {
      render,
      destroy,
    };
  }

  async function renderQuickLook(fileInput, container, options = {}) {
    const instance = createQuickLook(options);
    return instance.render(fileInput, container, options);
  }

  globalScope.QuickLook = {
    FORMAT_EXTENSIONS,
    SUPPORTED_FORMATS,
    getExtension,
    detectFormat,
    isSupportedFile,
    formatBytes,
    escapeHtml,
    debounce,
    createQuickLook,
    renderQuickLook
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
