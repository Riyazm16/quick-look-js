# Changelog

All notable changes to `quick-file-look-js` will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.1.0] - 2026-12-22

### Added
- Built-in lazy `import()` support for `xlsx`, `docx-preview`, `jszip`, and `pptx-preview` so all 11 formats work out of the box after `npm install quick-file-look-js`.
- Pinned exact dependency versions (`docx-preview@0.3.3`, `jszip@3.10.1`, `pptx-preview@1.0.7`, `xlsx@0.18.5`) to prevent upstream breaking changes.

## [1.0.0] - 2026-12-21

### Added
- Initial release of `quick-file-look-js`.
- 100% browser-only, zero-backend preview support for:
  - **PDF** (`.pdf`) via native browser PDF engine with in-memory `blob:` URLs
  - **Images** (`.png`, `.jpg`, `.jpeg`) with checkerboard backdrop and Fit / 100% / zoom controls
  - **Plain text** (`.txt`) with UTF-8 decoding, line/char counts, debounced search, and 2,000-line initial cap
  - **Spreadsheets** (`.xlsx`, `.xls`, `.ods`, `.csv`) via SheetJS with multi-sheet tabs, sticky headers, debounced search, and 300-row initial cap
  - **Word** (`.docx`) via `docx-preview`
  - **PowerPoint** (`.pptx`) via `pptx-preview`
- On-demand lazy loading for Office parsers (`vendorBaseUrl`) or bundler injection (`parsers`).
- Automatic `URL.createObjectURL` cleanup via `destroy()` and between renders.
- Full ESM, CommonJS, browser IIFE, and TypeScript `.d.ts` support.
