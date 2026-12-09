<p align="center">
  <img src="apps/desktop/public/mushin-logo.svg" alt="Mushin" width="56" height="56" />
</p>

<h1 align="center">Mushin</h1>

<p align="center">
  <strong>Local-first AI knowledge workspace for STEM research, mathematical thinking, and interactive study.</strong>
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache%202.0-blue.svg" alt="Apache 2.0 License" /></a>
  <a href="https://github.com/andrewkernel/mushin/actions/workflows/ci.yml"><img src="https://github.com/andrewkernel/mushin/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
</p>

---

Mushin combines a calm, in-place Markdown + KaTeX editor, a dynamic local knowledge graph, persistent warm AI assistance, real microphone lecture intelligence, and zero-dependency interactive HTML exports — all stored as plain local Markdown files with zero cloud lock-in.

## Core Capabilities

- **True In-Place WYSIWYG Editor + Universal Math (`⌘M`) & Chemistry** — Built on TipTap/ProseMirror with lossless `Rich | Markdown` round-tripping, inline clipboard screenshot paste (`⌘V` → local `assets/`), caret-anchored `/` slash commands (`/compute`, `/fourier`, `/prob`, `/plot`, `/diagram`, `/projectile`, `/svd`, `/theorem`, `/checklist`, `/table`), recursive-descent natural-math & chemistry formula auto-KaTeX (`(x^2+4)/(sqrt(y-1))`, `H2SO4`, `C6H12O6`), in-place equation grouping flips (`x^2 + 4` ↔ `x^{2+4}`), and `⌘M` universal AI math interpretation.
- **NotebookLM-Style Multi-Source Background Studio** — Synthesize across **This Note**, an entire **Class Folder**, or **All Vault Notes** with optional custom focus prompts into **Deep-Dive Reports**, **Exam Study Guides**, **Briefing Docs**, **2-Host Audio Overview Podcasts** (with built-in offline **Listen** playback), **Practice Quizzes**, and **Timed Mock Exams** — all running in the background and saved directly to `Reports/`.
- **Universal AI Provider Router** — Works with your **ChatGPT/Codex subscription** (warm persistent `codex app-server` daemon, ~1.1s TTFT), **100% offline Local Ollama**, or any **OpenAI-compatible API key** (OpenAI, OpenRouter, Gemini).
- **Disk-First Local Vault, Live Watcher & Dynamic Knowledge Graph** — Auto-reopens your last Obsidian/Markdown vault (up to 2,500 notes) with atomic file writes, live external-edit sync, class folder management, `<1ms` SQLite FTS5 / BM25 `⌘K` full-text search, STEM templates, and a pan/zoom Global Graph ↔ Mind Map.
- **Live Lecture Audio Companion** — Real microphone capture, Web Audio FFT waveform, audible **Enhanced DSP vs. Original** playback, local Whisper transcription, **Audio-Synced Timestamped Notes**, and 1-click **Explain Last 90s**.
- **Academic & Viral Exports** — 1-click **Offline Interactive HTML** (zero CDN, includes working Projectile, SVD, Function Plotter, Fourier Series, and STEM Compute Cell widgets + Mini Mind Map), **Print-Ready PDF (`⌘P`)**, **LaTeX (`.tex`)**, and **Anki Flashcards (`.tsv`)**.

## Quickstart

Requires **Node.js 22+** and **pnpm 11+**.

```bash
# Install dependencies
pnpm install

# Build & launch the Electron desktop app
pnpm start
```

### Development Commands

```bash
# Run Vite renderer dev server
pnpm dev

# Full production build (TypeScript check + Vite + Electron main & preload)
pnpm build
```

### Optional Local Speed Boosts

- **Sub-150ms Offline `⌘M` Math:** Install [Ollama](https://ollama.com) and pull a small math model:
  ```bash
  ollama pull qwen2.5-math:1.5b
  ```
- **Local Lecture Transcription:** Install `whisper-cpp` (`brew install whisper-cpp`) or `openai-whisper` for offline timestamped transcripts.

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `⌘K` / `Ctrl+K` | Live full-text vault search (SQLite FTS5 / BM25) & command palette |
| `⌘M` / `Ctrl+M` | Universal AI Math Interpreter on selection or phrase at caret |
| `Space` / `Tab` | Accept top KaTeX preview in Smart Math popover (`↑`/`↓` to switch) |
| `/` | Caret-anchored slash commands (`/heading`, `/equation`, `/code`, `/projectile`, `/svd`, `/divider`) |
| `⌘L` / `Ctrl+L` | Toggle Codex workspace agent & concept inspector drawer |
| `⌘\` / `Ctrl+\` | Toggle left vault sidebar |

## Architecture

```text
mushin/
├── apps/desktop/
│   ├── electron/
│   │   ├── main.ts           # Sandboxed BrowserWindow, vault & export IPC, warm daemon lifecycle
│   │   ├── preload.ts        # Strictly typed, sandbox-safe window.mushin bridge
│   │   ├── vaultIndex.ts     # node:sqlite FTS5 + BM25 fallback local vault search & graph indexer
│   │   ├── codexAgent.ts     # Persistent codex app-server daemon, Ollama fast math, diff & practice IPC
│   │   └── audioEngine.ts    # Local recording persistence & Whisper CLI transcription pipeline
│   └── src/
│       ├── components/       # WysiwygEditor, EditorView, GraphView, AudioView, RightSidebar, PracticeView, SettingsView
│       ├── lib/              # Recursive-descent mathParser, vaultGraph, exportHtml, practiceStore, themes
│       └── store/            # Zustand workspace store
```

## License

Licensed under the [Apache License 2.0](LICENSE).
