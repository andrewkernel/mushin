# Contributing to Mushin

Thank you for contributing to **Mushin**! This project is licensed under **Apache 2.0**—all contributions must be compatible with permissive Apache 2.0 licensing (no GPL/AGPL dependencies).

## Local Development

```bash
pnpm install
pnpm test      # Runs unit & integration tests (mathParser, mathEval, vaultGraph, exportHtml, SRS, themes)
pnpm build     # Typechecks, builds Vite renderer + Electron main/preload
pnpm start     # Launches the Electron desktop app
```

## Engineering Standards

1. **Local-First & Zero Lock-In:** Never introduce mandatory accounts, cloud storage, or external CDN dependencies inside exported artifacts or themes.
2. **Tailwind v4 Class Hygiene:** Never use `w-510` (Tailwind v4 parses `w-<n>` as width). Use `fw-510` for medium-510 font weight.
3. **Sandbox Safety:** `electron/preload.ts` must only import types from sibling modules and `require('electron')` at runtime—verified automatically by CI.
4. **Tests Required:** Add unit test coverage in `apps/desktop/scripts/run-tests.mjs` for any new parser, evaluator, graph, export, or scheduler logic.
