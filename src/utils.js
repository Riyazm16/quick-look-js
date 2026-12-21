export const FORMAT_EXTENSIONS = Object.freeze({
  pdf: ['pdf'],
  image: ['png', 'jpg', 'jpeg'],
  text: ['txt'],
  spreadsheet: ['xlsx', 'xls', 'ods', 'csv'],
  docx: ['docx'],
  pptx: ['pptx'],
});

export const SUPPORTED_FORMATS = Object.freeze([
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

export function getExtension(filename) {
  if (typeof filename !== 'string') return '';
  const clean = filename.trim().split('?')[0].split('#')[0];
  const idx = clean.lastIndexOf('.');
  return idx > 0 && idx < clean.length - 1 ? clean.slice(idx + 1).toLowerCase() : '';
}

export function detectFormat(filename) {
  const ext = getExtension(filename);
  return EXTENSION_TO_CATEGORY.get(ext) || null;
}

export function isSupportedFile(filename) {
  return detectFormat(filename) !== null;
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function debounce(fn, waitMs = 150) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), waitMs);
  };
}

const scriptCache = new Map();

export function loadScriptOnce(src) {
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

export function createObjectUrlTracker() {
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
