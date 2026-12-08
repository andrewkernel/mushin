# Mushin — Architecture Specification

## 1. System Overview

Mushin is a local-first, open-source (**Apache 2.0**) desktop knowledge workspace built on **Electron + React 19 + TypeScript + Vite**. All user notes live as plain `.md` files on disk (Obsidian-compatible), while indexing, AI streaming, and local audio capture are isolated in Electron's main process behind a strictly sandboxed IPC bridge.

```mermaid
flowchart LR
  subgraph Renderer["Sandboxed Renderer (React 19 + Vite)"]
    Editor["TipTap WYSIWYG + Smart Math (⌘M)"]
    Graph["Dynamic Graph & Mind Map (Canvas)"]
    AudioUI["Audio DSP & Transcript UI"]
    CodexUI["Codex Drawer (Ask / Edit Diff / Practice)"]
  end

  subgraph Preload["Restricted Preload Bridge (contextIsolation: true)"]
    Bridge["window.mushin (Typed IPC)"]
  end

  subgraph Main["Electron Main Process (Node 22)"]
    Vault["Markdown Vault CRUD + Portable HTML"]
    FTS["SQLite FTS5 / BM25 Indexer"]
    AppServer["Persistent Warm codex app-server (JSON-RPC)"]
    Ollama["Local Ollama Fast Tier (11434)"]
    AudioEng["Local Audio Storage + Whisper CLI"]
  end

  Renderer <--> Bridge <--> Main
```

## 2. Process & Security Model

- **`contextIsolation: true`**, **`nodeIntegration: false`**, **`sandbox: true`** on every renderer window.
- Preload bundle (`dist-electron/preload.cjs`) is verified in CI to `require()` **only** `electron`.
- **Untrusted CSS & Theme Sanitization:** Custom CSS snippets strip `@import` and external `url(http...)` references before injection (`src/lib/themeCustomizer.ts`).
- **Safe Math Evaluation:** Interactive function plotting (`src/lib/mathEval.ts`) uses a pure recursive-descent numerical evaluator—never `eval()` or `new Function()`.
- **Opt-In Cloud AI:** Codex operates strictly **Read-Only** by default. Note edits require explicit user intent (`Edit Note` / `/edit` / `Suggest Edit`) + visual diff approval with native `⌘Z` undo.

## 3. AI Runtime & Latency Architecture

1. **Tier 1 (<1 ms):** Recursive-descent AST math parser (`src/lib/mathParser.ts`) for arbitrary nested expressions + client-side 128-entry LRU cache.
2. **Tier 2 (~80–150 ms, offline):** Pre-warmed local Ollama small model (`qwen2.5-math`, `qwen3`, `gemma3`, `llama3.2`) with `keep_alive: "30m"`.
3. **Tier 3 (~1.0–1.2s TTFT):** Persistent warm `codex app-server --stdio` daemon with separate `qa` and `math` warm thread lanes, `Auto (Fast)` task-based effort routing, tight context slicing, and automatic fallback to `codex exec --json`.

## 4. Storage & Portability

- **Source of Truth:** Plain Markdown (`.md`) files in any user-selected folder or Obsidian vault.
- **Search Index:** Reconstructible `node:sqlite` FTS5 index (with automatic in-memory BM25 fallback).
- **Portable Exports:** Self-contained, zero-CDN `.html` files (`src/lib/exportHtml.ts`) bundling rendered math, interactive Projectile Motion / SVD / Function Plotter simulations, and a toggleable Mini Mind Map.

## 5. Performance & Code Splitting

- Vite `manualChunks` separates `vendor-editor` (TipTap/ProseMirror), `vendor-katex`, `vendor-motion`, `vendor-icons`, and `vendor-react`.
- `GraphView`, `AudioView`, `PracticeView`, `SettingsView`, and `RightSidebar` are lazy-loaded via `React.lazy`, keeping the initial main entry chunk at ~215 kB (~61 kB gzip).
