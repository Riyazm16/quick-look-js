import {
  FORMAT_EXTENSIONS,
  SUPPORTED_FORMATS,
  createObjectUrlTracker,
  debounce,
  detectFormat,
  escapeHtml,
  formatBytes,
  getExtension,
  isSupportedFile,
} from './utils.js';
import { renderSpreadsheetPreview } from './renderers/spreadsheet.js';
import { renderDocxPreview, renderPptxPreview } from './renderers/document.js';
import { renderImagePreview, renderPdfPreview } from './renderers/media.js';
import { renderTextPreview } from './renderers/text.js';

export {
  FORMAT_EXTENSIONS,
  SUPPORTED_FORMATS,
  debounce,
  detectFormat,
  escapeHtml,
  formatBytes,
  getExtension,
  isSupportedFile,
};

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

export function createQuickLook(defaultOptions = {}) {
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

export async function renderQuickLook(fileInput, container, options = {}) {
  const instance = createQuickLook(options);
  return instance.render(fileInput, container, options);
}
