# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Chrome extension (Manifest V3) that extracts table data from arbitrary web pages and exports it to CSV / Excel (XLSX) / JSON. UI strings and docs are in Chinese; code is plain ES5-style JavaScript (no transpilation, no bundler — files are copied as-is into `dist/`).

## Commands

```bash
npm test                  # Run all Jest tests (jsdom env, runInBand)
npx jest tests/extractor.test.js               # Run a single test file
npx jest -t "name fragment"                    # Run tests matching a name

npm run icons             # Regenerate icons from assets/icon.svg via sharp
npm run build             # Copy src/ → dist/, fetch xlsx.full.min.js from CDN, then zip
npm run bundle            # icons + build (full pipeline)
```

`npm run build` writes `dist/` and produces `form-exporter.zip` via `postbuild`. Load `dist/` as an unpacked extension in `chrome://extensions`. The `xlsx.full.min.js` library is downloaded from a CDN at build time (jsdelivr → unpkg → cdnjs fallback) — building requires network access on first run.

## Architecture

The extension runs across **four execution contexts** that communicate via Chrome messaging and DOM CustomEvents. Understanding which file runs where is essential:

```
┌─────────────────────────────────────────────────────────────┐
│ popup.html / src/popup.js          (extension popup window) │
│   ↕ chrome.tabs.sendMessage                                 │
│ src/content.js                     (ISOLATED world content) │
│   ↕ window CustomEvent bridge                               │
│ src/pageBridge.js                  (MAIN world content)     │
│ src/background.js                  (service worker, minimal)│
└─────────────────────────────────────────────────────────────┘
```

- **`src/content.js`** — orchestrator in the isolated content-script world. Receives `chrome.tabs.sendMessage` actions from the popup, drives extraction, merges results, and replies. It loads alongside `extractor.js`, `tableExtractor.js`, `autoPagination.js`, `injectButtons.js`, `selectionOverlay.js`, and the bundled `xlsx.full.min.js` (see `manifest.json` `content_scripts`).
- **`src/pageBridge.js`** — runs in the page's `MAIN` world (separate `content_scripts` entry). Used to read framework-internal state (Vue/React/Element/AntD instances) that the isolated world cannot see. Communicates with `content.js` only via two `window.dispatchEvent` channels: `__FORM_EXPORTER_DEEP_EXTRACT_REQUEST__` and `__FORM_EXPORTER_DEEP_EXTRACT_RESPONSE__`. **Never import from this file** — it is loaded as a separate script in a different JS realm.
- **`src/extractor.js`** — pure form-field extraction (UMD-wrapped: exports `FormExtractor` to `module.exports` under Node/Jest, otherwise to `self.FormExtractor`).
- **`src/tableExtractor.js`** — table extraction across HTML `<table>`, ARIA grids, Element UI, Ant Design, and other custom DOMs. Same UMD pattern, exposes `TableExtractor`.
- **`src/autoPagination.js`** — drives "click next page → re-extract → merge" loops. Persists in-progress data through `localStorage` (`table_pagination_data`, `table_pagination_meta`) so it survives page navigations triggered by pagination. Same UMD pattern.
- **`src/injectButtons.js`** — injects per-table inline export buttons into the host page.
- **`src/selectionOverlay.js`** — implements pick-an-element-on-page UI for targeted extraction.
- **`src/popup.js`** — popup UI. Talks to the active tab via `chrome.tabs.query` + `chrome.tabs.sendMessage`. Format selection, debug toggle, and the auto-pagination start/stop/progress UI live here.
- **`src/background.js`** — minimal MV3 service worker; currently just a startup log. New cross-tab/long-lived logic goes here.

### Key invariants when modifying extraction code

- All extractor modules use the same UMD wrapper so they can be `require`d from Jest *and* loaded as plain `<script>`s in the content world. Preserve it when adding new modules.
- Tables are deduplicated by a composite key `id::framework::sourceType` (see `tableKey` / `mergeDeepTables` in `content.js`). Whenever you add a new extraction source, ensure each row has a stable `id`, `framework`, and `sourceType` so merging works.
- `pageBridge.js` runs in the MAIN world without access to `chrome.*` APIs — it must communicate only via the two CustomEvent channels above. Adding a new request type means defining matching `request` and `response` event payloads on both sides.
- `autoPagination.js` mutates and reads `localStorage` keys `table_pagination_data` / `table_pagination_meta`. If you change the storage shape, bump or migrate, otherwise stale runs will corrupt new ones.

## Tests

- Jest with `jest-environment-jsdom`, configured by `jest.config.js`. `tests/setup.js` provides the shared DOM/global setup.
- Tests `require()` source modules directly (the UMD wrapper makes them CommonJS-compatible) and exercise pure extraction functions against fabricated DOM. Browser-only paths (`chrome.tabs`, `window.dispatchEvent` bridges) are not covered — keep that in mind when adding tests.
- `npm test` runs with `--runInBand`; some tests share jsdom global state and will fail under parallelism.

## Conventions

- ES5 JS only (`var`, `function () {}`, no destructuring/arrow functions in shipped files). The code targets Chrome MV3 directly without a transpiler — keep new code compatible.
- Files are deliberately defensive (`try { ... } catch (_) {}` around DOM access) because they run on arbitrary third-party pages. Preserve this style; do not let an exception in one extractor abort the rest.
- Debug logging is gated by `self.__FORM_EXPORTER_DEBUG__` (set via the popup's debug toggle) — use the existing `dbg()` helper rather than raw `console.log`.

## Build pipeline note

`scripts/build.js` enumerates every file copied into `dist/` explicitly. **When you add a new file under `src/`, add it both to `manifest.json` (`content_scripts.js`) and to `scripts/build.js`** — otherwise it will not ship in the built extension or zip.
