<p align="center">
  <br />
  <img src="apps/desktop/public/mushin-logo.svg" alt="Mushin" width="84" height="84" />
</p>

<h1 align="center">Mushin</h1>

<p align="center">
  <strong>The local-first workspace for mathematical thinking.</strong>
</p>

<p align="center">
  Write plain Markdown with instant LaTeX, run 17 interactive STEM simulations inline,<br />
  explore your vault as a live knowledge graph, and keep every file on your own machine.
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache_2.0-111111?style=flat-square&labelColor=0a0a0a" alt="Apache 2.0" /></a>
  <a href="https://github.com/andrewkernel/mushin/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/andrewkernel/mushin/ci.yml?branch=main&style=flat-square&label=Build&labelColor=0a0a0a&color=111111" alt="CI" /></a>
  <img src="https://img.shields.io/badge/Platform-macOS_%C2%B7_Windows_%C2%B7_Linux-111111?style=flat-square&labelColor=0a0a0a" alt="Platforms" />
  <img src="https://img.shields.io/badge/Storage-Local_Markdown-111111?style=flat-square&labelColor=0a0a0a" alt="Local Markdown" />
</p>

<br />

---

### Why Mushin

Most STEM tools force a trade-off between clean note-taking, real math rendering, interactive intuition, and private ownership of your files. Mushin brings them into a single, calm desktop workspace with zero cloud lock-in.

| | |
| :--- | :--- |
| **Instant Math & Chemistry** | Type natural expressions (`(x^2+4)/sqrt(y-1)`, `H2SO4`) and accept live KaTeX inline with `Space` or `Tab`. Press `⌘M` for AI math interpretation on any selection. |
| **17 Interactive STEM Labs** | Insert live, zero-`eval` simulations directly inside notes via `/` — `/quantum`, `/optics`, `/algo`, `/surface3d`, `/vectorfield`, `/fourier`, `/matrix`, `/calc`, `/circuit`, `/chem`, `/regress`, `/complex`, `/prob`, `/plot`, `/svd`, `/projectile`, and `/compute`. |
| **Live Knowledge Graph** | Switch between a force-directed Knowledge Graph and a hierarchical Mind Map, backed by local SQLite FTS5 search and offline TF-IDF semantic linking. |
| **Background Study Studio** | Generate Study Guides, Deep-Dive Reports, 2-Host Audio Overview Podcasts, Practice Quizzes, and Timed Mock Exams across a note, class folder, or entire vault. |
| **Universal AI Routing** | Bring your own **ChatGPT / Codex subscription**, run **100% offline with Ollama**, or connect any **OpenAI-compatible API key**. |
| **Plain Files, Open Exports** | Opens any Obsidian or Markdown folder directly from disk. Export to zero-CDN interactive HTML, print-ready PDF (`⌘P`), LaTeX (`.tex`), or Anki decks (`.tsv`). |

---

### Get Started

Requires **Node.js 22+** and **pnpm 11+**.

```bash
pnpm install
pnpm start
```

For local packaging:

```bash
# macOS (.dmg) · Windows (.exe) · Linux (.AppImage)
pnpm --filter @mushin/desktop dist:mac
```

<details>
<summary><strong>Optional local speed boosts (Ollama &amp; Whisper)</strong></summary>

- **Sub-150ms offline `⌘M` math:** Install [Ollama](https://ollama.com) and run `ollama pull qwen2.5-math:1.5b`.
- **Offline lecture transcription:** Install `whisper-cpp` (`brew install whisper-cpp`) or `openai-whisper`.

</details>

---

### Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `⌘K` | Command Palette, vault search, instant calculator (`= 2*pi*6371`), unit & molar mass lookup |
| `⌘M` | AI Math Interpreter on selection or phrase at caret |
| `Space` / `Tab` | Accept inline KaTeX preview (`↑` / `↓` to switch groupings) |
| `/` | Insert blocks and interactive STEM labs |
| `⌘F` | Find & replace in active note |
| `⌘L` | Toggle AI assistant & STEM inspector drawer |
| `⌘⇧Z` | Distraction-free Zen mode |
| `⌘/` | Full keyboard shortcuts reference |

---

### Project Structure

```text
mushin/
└── apps/desktop/
    ├── electron/   # Sandboxed main process, preload bridge, SQLite FTS5 index, AI & audio engines
    └── src/        # React 19 + TipTap editor, 17 STEM labs, Knowledge Graph, Practice & Studio
```

---

<p align="center">
  Open source under the <a href="LICENSE">Apache 2.0 License</a>.
</p>
