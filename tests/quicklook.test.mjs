import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import * as esm from '../dist/index.mjs';

const require = createRequire(import.meta.url);
const cjs = require('../dist/index.cjs');

test('ESM and CommonJS bundles expose identical public API', () => {
  const expectedKeys = [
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

  for (const key of expectedKeys) {
    assert.ok(key in esm, `ESM export missing "${key}"`);
    assert.ok(key in cjs, `CJS export missing "${key}"`);
  }
});

test('getExtension handles uppercase, paths, query strings, and edge cases', () => {
  assert.equal(esm.getExtension('report.XLSX'), 'xlsx');
  assert.equal(esm.getExtension('/path/to/deck.pptx?download=1#slide2'), 'pptx');
  assert.equal(esm.getExtension('archive.tar.gz'), 'gz');
  assert.equal(esm.getExtension('README'), '');
  assert.equal(esm.getExtension('.gitignore'), '');
  assert.equal(esm.getExtension(''), '');
});

test('detectFormat and isSupportedFile classify all 11 supported extensions', () => {
  assert.equal(esm.detectFormat('doc.pdf'), 'pdf');
  assert.equal(esm.detectFormat('photo.png'), 'image');
  assert.equal(esm.detectFormat('photo.jpg'), 'image');
  assert.equal(esm.detectFormat('photo.JPEG'), 'image');
  assert.equal(esm.detectFormat('notes.txt'), 'text');
  assert.equal(esm.detectFormat('sheet.xlsx'), 'spreadsheet');
  assert.equal(esm.detectFormat('legacy.xls'), 'spreadsheet');
  assert.equal(esm.detectFormat('calc.ods'), 'spreadsheet');
  assert.equal(esm.detectFormat('data.csv'), 'spreadsheet');
  assert.equal(esm.detectFormat('brief.docx'), 'docx');
  assert.equal(esm.detectFormat('slides.pptx'), 'pptx');
  assert.equal(esm.detectFormat('video.mp4'), null);

  assert.equal(esm.isSupportedFile('sheet.ods'), true);
  assert.equal(esm.isSupportedFile('binary.exe'), false);
});

test('formatBytes formats bytes, KB, and MB cleanly', () => {
  assert.equal(esm.formatBytes(512), '512 B');
  assert.equal(esm.formatBytes(2048), '2.0 KB');
  assert.equal(esm.formatBytes(2 * 1024 * 1024), '2.00 MB');
  assert.equal(esm.formatBytes(-1), '0 B');
});

test('escapeHtml neutralizes HTML and attribute injection characters', () => {
  assert.equal(
    esm.escapeHtml('<img src="x" onerror=\'alert(1)\'> &'),
    '&lt;img src=&quot;x&quot; onerror=&#39;alert(1)&#39;&gt; &amp;'
  );
});

test('createQuickLook rejects unsupported formats and renders error box cleanly', async () => {
  const container = { innerHTML: '' };
  const ql = esm.createQuickLook();
  const buffer = new ArrayBuffer(8);

  await assert.rejects(
    () => ql.render({ name: 'archive.zip', buffer }, container),
    /Unsupported format "\.zip"/
  );
  assert.match(container.innerHTML, /Preview failed/);

  ql.destroy(container);
  assert.equal(container.innerHTML, '');
});

test('createQuickLook renders plain text completely offline in-memory', async () => {
  const elements = new Map();
  const fakePre = { textContent: '' };
  const fakeStats = { textContent: '' };
  const fakeSearch = { oninput: null };
  const fakeTrunc = { style: { display: 'none' }, innerHTML: '' };

  elements.set('[data-ql="stats"]', fakeStats);
  elements.set('[data-ql="search"]', fakeSearch);
  elements.set('[data-ql="pre"]', fakePre);
  elements.set('[data-ql="truncation"]', fakeTrunc);

  const container = {
    innerHTML: '',
    querySelector: (sel) => elements.get(sel) || null,
  };

  const ql = esm.createQuickLook();
  const encoded = new TextEncoder().encode('hello\nworld\nquicklook-js').buffer;
  const result = await ql.render({ name: 'notes.txt', buffer: encoded }, container);

  assert.equal(result.format, 'txt');
  assert.equal(result.category, 'text');
  assert.equal(fakePre.textContent, 'hello\nworld\nquicklook-js');
  assert.match(fakeStats.textContent, /3 lines/);
});
