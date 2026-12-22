# quick-file-look-js

**Instant, zero-backend browser file preview for PDF, images, text, Word, Excel, LibreOffice Calc, and PowerPoint — 100% client-side.**

[![npm version](https://img.shields.io/npm/v/quick-file-look-js.svg)](https://www.npmjs.com/package/quick-file-look-js)
[![npm downloads](https://img.shields.io/npm/dm/quick-file-look-js.svg)](https://www.npmjs.com/package/quick-file-look-js)
[![license](https://img.shields.io/github/license/Riyazm16/quick-file-look-js.svg)](./LICENSE)
[![zero dependencies](https://img.shields.io/badge/dependencies-0-brightgreen.svg)](./package.json)

`quick-file-look-js` is a lightweight, privacy-first JavaScript & TypeScript **document viewer** and **browser file preview** library inspired by macOS Quick Look. Preview **PDF**, **PNG**, **JPG/JPEG**, **TXT**, **Word (`.docx`)**, **Excel (`.xlsx`, `.xls`)**, **LibreOffice Calc (`.ods`)**, **CSV**, and **PowerPoint (`.pptx`)** files directly in the browser with **zero server uploads** and **zero runtime dependencies**.

> **Demo:** [quicklook-demo](https://github.com/Riyazm16/quicklook-demo)

---

## Features

- **100% Browser-Only & Private** — Files are parsed in-memory via `ArrayBuffer` and local `blob:` URLs. Nothing is ever sent to a server or third-party iframe (works completely offline and under strict CSP).
- **11 Formats, One Unified API** — `.pdf`, `.png`, `.jpg`, `.jpeg`, `.txt`, `.docx`, `.xlsx`, `.xls`, `.ods`, `.csv`, and `.pptx`.
- **Fast by Default** — Heavy Office parsers (`xlsx`, `docx-preview`, `pptx-preview`) are lazy-loaded only when needed; spreadsheets cap at 300 rows initially (with one-click "Load all") and text files cap at 2,000 lines with debounced live search.
- **Native Hardware-Accelerated PDF & Image Viewing** — Uses local `blob:` URLs with automatic `URL.revokeObjectURL` cleanup, PNG transparency checkerboard, and Fit / 100% / Zoom controls.
- **Framework-Agnostic + TypeScript Ready** — Ships ESM (`dist/index.mjs`), CommonJS (`dist/index.cjs`), browser IIFE (`dist/quicklook.browser.js`), TypeScript declarations (`dist/index.d.ts`), and scoped CSS (`dist/styles.css`).

---

## Install

```bash
npm install quick-file-look-js
```

Install only the optional Office parsers you need (not required for PDF, PNG, JPG, or TXT):

```bash
# Optional parsers for Office & LibreOffice formats
npm install xlsx docx-preview jszip pptx-preview
```

---

## Quick Start

### 1. With a Bundler (React, Next.js, Vite, Webpack)

```ts
import { createQuickLook } from 'quick-file-look-js';
import 'quick-file-look-js/styles.css';
import * as XLSX from 'xlsx';
import * as docxPreview from 'docx-preview';
import * as pptxPreview from 'pptx-preview';

const quicklook = createQuickLook({
  parsers: {
    xlsx: XLSX,
    docxPreview,
    pptxPreview,
  },
  onRenderComplete: ({ format, elapsedMs, details }) => {
    console.info(`Previewed .${format} (${details}) in ${elapsedMs}ms`);
  },
});

const input = document.querySelector<HTMLInputElement>('#file-input')!;
const container = document.querySelector<HTMLDivElement>('#preview')!;

input.addEventListener('change', async () => {
  const file = input.files?.[0];
  if (file) {
    await quicklook.render(file, container);
  }
});

// Clean up blob URLs when unmounting
// quicklook.destroy(container);
```

### 2. Zero-Build Browser Usage (Lazy-Loaded Local Parsers)

```html
<link rel="stylesheet" href="/lib/styles.css" />
<div id="preview" style="height: 75vh"></div>

<script src="/lib/quicklook.browser.js"></script>
<script>
  const ql = window.QuickLook.createQuickLook({
    vendorBaseUrl: '/vendor', // lazy-loads xlsx, jszip, docx-preview, pptx-preview on demand
  });

  // Pass a browser File or { name, buffer: ArrayBuffer }
  ql.render(selectedFile, document.getElementById('preview'));
</script>
```

---

## API Reference

| Export | Signature | Description |
|---|---|---|
| `createQuickLook` | `createQuickLook(defaultOptions?: QuickLookOptions): QuickLookInstance` | Creates a reusable preview controller that manages `blob:` URL cleanup and stale render cancellation. |
| `instance.render` | `render(file: File \| { name, buffer, size? }, container: HTMLElement, options?): Promise<QuickLookRenderSummary \| null>` | Renders any supported file into `container` and returns `{ format, category, elapsedMs, details }`. |
| `instance.destroy` | `destroy(container?: HTMLElement): void` | Cancels pending renders, revokes all active `blob:` URLs, and optionally clears `container`. |
| `renderQuickLook` | `renderQuickLook(file, container, options?): Promise<QuickLookRenderSummary \| null>` | One-shot helper for single previews. |
| `detectFormat` | `detectFormat(filename: string): QuickLookCategory \| null` | Maps a filename to `'pdf' \| 'image' \| 'text' \| 'spreadsheet' \| 'docx' \| 'pptx' \| null`. |
| `isSupportedFile` | `isSupportedFile(filename: string): boolean` | Returns `true` if the filename has a supported extension. |
| `getExtension` | `getExtension(filename: string): string` | Extracts the lowercase extension (handles paths and query strings). |
| `formatBytes` | `formatBytes(bytes: number): string` | Formats byte counts into human-readable `B`, `KB`, or `MB`. |
| `SUPPORTED_FORMATS` | `readonly SupportedFormat[]` | List of all 11 supported file extensions. |

### `QuickLookOptions`

| Option | Type | Default | Description |
|---|---|---|---|
| `vendorBaseUrl` | `string` | `undefined` | Local path for lazy-loading Office parser scripts (`xlsx.full.min.js`, `jszip.min.js`, `docx-preview.min.js`, `pptx-preview.umd.js`). |
| `parsers` | `{ xlsx?, docxPreview?, pptxPreview? }` | `{}` | Direct parser module references for bundler apps (Vite, Next.js, Webpack). |
| `initialRowLimit` | `number` | `300` | Initial row cap for spreadsheets before showing the "Load all rows" button. |
| `initialTextLines` | `number` | `2000` | Initial line cap for `.txt` previews before showing "Load all lines". |
| `onRenderComplete` | `(summary) => void` | `undefined` | Called after preview rendering completes with timing and metadata. |
| `onError` | `(error) => void` | `undefined` | Called when parsing fails or an unsupported format is passed. |

---

## Examples

- [examples/browser-basic.html](./examples/browser-basic.html) — Plain HTML + zero-build browser example
- [examples/react-wrapper.tsx](./examples/react-wrapper.tsx) — Reusable React / Next.js component wrapper
- [quicklook-demo](https://github.com/Riyazm16/quicklook-demo) — Full macOS Quick Look–style demo app with 25 multi-size sample files and Spacebar modal overlay

---

## Privacy & Content-Security-Policy (CSP)

Because `quick-file-look-js` never sends data to external servers, it works under strict CSP rules:

```http
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data: blob:; connect-src 'self' blob:; frame-src blob:; object-src blob:; form-action 'none';
```

---

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](./CONTRIBUTING.md) before opening a pull request.

## License

[MIT](./LICENSE) © [Riyaj Mulla](https://github.com/Riyazm16)
