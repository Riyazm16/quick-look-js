# Contributing to quick-file-look-js

Thank you for your interest in improving `quick-file-look-js`!

## Development Setup

```bash
git clone https://github.com/Riyazm16/quick-file-look-js.git
cd quick-file-look-js
npm run build
npm run lint
npm test
```

## Guidelines

1. Keep the core library **100% browser-only** — never add external network calls, telemetry, or third-party iframe viewers.
2. Keep `quick-file-look-js` dependency-free (`0` runtime dependencies); optional Office parsers should remain lazy-loaded or injected via `options.parsers`.
3. Update `src/index.d.ts`, `tests/quicklook.test.mjs`, and `README.md` when changing public APIs.
4. Ensure `npm run lint`, `npm run build`, and `npm test` all pass before opening a pull request.

## Commit Style

Use concise, descriptive commit messages (e.g., `feat: add zoom reset shortcut`, `fix: revoke blob URL on rapid file switch`).
