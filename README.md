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

- **True In-Place WYSIWYG Editor + Universal Math (`⌘M`)** — Built on TipTap/ProseMirror with lossless `Rich | Markdown` round-tripping, caret-anchored `/` slash commands, a recursive-descent natural-math parser (`(x^2+4)/(sqrt(y-1))`, `lim(x->0) sin(x)/x`, `e^(-x^2/2)`), in-place equation grouping flips (`x^2 + 4` ↔ `x^{2+4}`), and `⌘M` universal AI math interpretation with `<1ms` client caching.
- **Real Local Vault Indexing & Dynamic Knowledge Graph** — Zero-native-dependency SQLite FTS5 (`node:sqlite`) with automatic BM25 fallback for `<1ms` full-text `⌘K` search across any Obsidian vault or local Markdown folder. Extracts `[[wikilinks]]`, headings, and `$LaTeX$` formulas into a live pan/zoom Global Graph ↔ Hierarchical Mind Map with typed edges (`Prerequisite`, `Derived from`, `Applies to`, `Related to`).
- **Warm Persistent Codex Agent + Local Ollama Fast Tier** — Maintains a warm `codex app-server` daemon (`~1.1s` TTFT, >10× faster than cold CLI spawning) with Auto (Fast) effort routing, tight note context slicing, and optional ~100ms local Ollama math interpretation (`ollama pull qwen2.5-math:1.5b`). Read-only by default (`Ask`) with opt-in diff preview + Approve & Apply + 1-click Undo, plus on-demand source-grounded Practice Sets.
- **Lecture Audio Intelligence** — Real microphone capture (`getUserMedia` + `MediaRecorder`), live Web Audio `AnalyserNode` FFT waveform, audible **Enhanced DSP vs. Original Mic** playback chain (85 Hz high-pass, presence EQ, noise gate, compressor), local `~/.mushin/recordings/` storage, local Whisper CLI transcription, and 1-click timestamped Markdown note generation.
- **Viral Offline Portable HTML Exports** — Export any note into a single self-contained `.html` file with zero external CDN dependencies: offline math rendering, live interactive **Projectile Motion** and **SVD Low-Rank Spectrum** simulators in vanilla JS, a toggleable Mini Knowledge Mind Map, and Light/Dark reader modes.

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
├── design-system/            # Centralized CSS token systems
└── docs/                     # Product vision & design specifications
```

## License

Licensed under the [Apache License 2.0](LICENSE).
