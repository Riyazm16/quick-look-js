import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const DIST = path.join(ROOT, 'dist');

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });

const SOURCE_ORDER = [
  'utils.js',
  'renderers/spreadsheet.js',
  'renderers/document.js',
  'renderers/media.js',
  'renderers/text.js',
  'index.js',
];

function stripModuleSyntax(code) {
  return code
    .replace(/^import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^export\s+\{[\s\S]*?\};?\s*$/gm, '')
    .replace(/^export\s+(?=(?:async\s+)?(?:function|const|let|var|class)\b)/gm, '');
}

const combinedBody = SOURCE_ORDER.map((rel) => {
  const raw = fs.readFileSync(path.join(SRC, rel), 'utf8');
  return `// --- ${rel} ---\n${stripModuleSyntax(raw).trim()}`;
}).join('\n\n');

const PUBLIC_EXPORTS = [
  'FORMAT_EXTENSIONS',
  'SUPPORTED_FORMATS',
  'getExtension',
  'detectFormat',
  'isSupportedFile',
  'formatBytes',
  'escapeHtml',
  'debounce',
  'createQuickLook',
  'renderQuickLook',
];

const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const banner = `/*! ${pkg.name} v${pkg.version} | MIT License | (c) Riyaj Mulla */\n`;

// 1. ESM bundle
const esmOutput = `${banner}${combinedBody}\n\nexport {\n  ${PUBLIC_EXPORTS.join(',\n  ')}\n};\n`;
fs.writeFileSync(path.join(DIST, 'index.mjs'), esmOutput, 'utf8');

// 2. CommonJS bundle
const cjsOutput = `${banner}'use strict';\n\n${combinedBody}\n\nmodule.exports = {\n  ${PUBLIC_EXPORTS.join(',\n  ')}\n};\n`;
fs.writeFileSync(path.join(DIST, 'index.cjs'), cjsOutput, 'utf8');

// 3. Browser global IIFE bundle (window.QuickLook)
const browserOutput = `${banner}(function (globalScope) {\n  'use strict';\n${combinedBody
  .split('\n')
  .map((line) => (line ? `  ${line}` : ''))
  .join('\n')}\n\n  globalScope.QuickLook = {\n    ${PUBLIC_EXPORTS.join(',\n    ')}\n  };\n})(typeof globalThis !== 'undefined' ? globalThis : window);\n`;
fs.writeFileSync(path.join(DIST, 'quicklook.browser.js'), browserOutput, 'utf8');

// 4. TypeScript declarations & CSS
fs.copyFileSync(path.join(SRC, 'index.d.ts'), path.join(DIST, 'index.d.ts'));
fs.copyFileSync(path.join(SRC, 'styles.css'), path.join(DIST, 'styles.css'));

console.log('Built quicklook-js into dist/:');
for (const file of fs.readdirSync(DIST).sort()) {
  const size = fs.statSync(path.join(DIST, file)).size;
  console.log(`  - dist/${file} (${(size / 1024).toFixed(1)} KB)`);
}
