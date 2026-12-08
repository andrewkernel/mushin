# Project — Open-Source AI Knowledge Workspace

## 1. Product vision

Design and engineer a free, open-source, local-first, highly optimized desktop knowledge workspace combining the most useful capabilities of Obsidian, NotebookLM, Natively, Notion, and autonomous AI agents.

The application must not become another performative productivity tool. Its purpose is to help users capture information, understand difficult concepts, organize knowledge, visualize relationships, practice skills, and retain what they learn.

The product should be useful without AI and significantly more powerful with AI.

The application must remain free and open source, with no mandatory subscriptions, application accounts, or cloud infrastructure.

## 2. Design philosophy

The default visual identity should combine the practical desktop interface of Obsidian with the atmosphere of Miyamoto Musashi, Japanese ink-wash artwork, natural minimalism, discipline, solitude, and mastery.

Use the attached monochromatic samurai artwork as an atmospheric reference.

Do not create a gamified samurai interface. Do not overuse Japanese imagery, symbols, animations, or decorative elements.

The interface should feel mature, quiet, purposeful, elegant, and professional.

Design principles:

- Function over decoration.
- Calm visual hierarchy.
- Restrained use of color.
- High information density without clutter.
- Minimal distractions.
- Consistent spacing and typography.
- Fast, responsive interactions.
- Desktop-native behavior.
- Extensive user customization.
- Accessibility and keyboard navigation.

Avoid generic AI SaaS aesthetics, excessive gradients, glassmorphism, oversized cards, unnecessary rounded containers, excessive animations, and visually impressive but useless features.

## 3. Default theme

Create a default theme named Mushin, inspired by Japanese ink-wash minimalism.

Suggested palette:

- Primary background: #171816
- Secondary background: #20211E
- Elevated surfaces: #292B26
- Primary text: #E0DDD3
- Secondary text: #9A9A8F
- Borders: #3A3B34
- Primary accent: #C0A47B
- Secondary accent: #81917A

Use warm off-white text, charcoal backgrounds, muted bronze accents, and restrained sage tones.

Use optional serif typography for document headings and readable sans-serif typography for application controls.

Provide an optional, subtle paper or ink texture, but disable unnecessary visual effects by default.

## 4. Customization and theme ecosystem

Implement a comprehensive theme architecture comparable to Obsidian.

Users must be able to customize:

- Light and dark themes.
- Accent colors.
- Background and surface colors.
- Editor fonts and sizes.
- Heading typography.
- Line height and paragraph spacing.
- Sidebar width and placement.
- Tab appearance.
- Border radius.
- Interface density.
- Icon styles.
- Graph node colors.
- Canvas appearance.
- Background images and opacity.
- Syntax highlighting.
- Mathematical equation appearance.
- Keyboard shortcuts.
- Workspace layouts.
- Focus and distraction-free modes.
- Animations and reduced-motion settings.

Support custom CSS snippets, portable theme packages, theme import/export, live previews, and a community theme ecosystem.

Use centralized design tokens and CSS variables rather than hardcoded component colors.

Provide built-in themes such as Mushin, Sumi, Washi, Bamboo, Midnight, and a conventional Obsidian-inspired theme.

Community themes must be treated as untrusted content. Restrict unnecessary external resource access and clearly distinguish styling from executable plugins.

## 5. Desktop application architecture

Prefer Electron, React, TypeScript, and Vite unless technical research demonstrates a materially better alternative.

Use Electron primarily for the interface and desktop integration.

Separate performance-intensive operations from the renderer process.

Proposed architecture:

- Electron main process for application lifecycle, permissions, secure IPC, filesystem operations, and native integrations.
- Sandboxed renderer for the interface.
- Restricted preload bridge exposing explicitly authorized operations.
- Rust native modules through NAPI-RS where measurable performance benefits exist.
- Dedicated background processes for audio, transcription, local inference, indexing, and expensive computation.
- Worker threads for appropriate background tasks.
- SQLite for structured data and indexing.
- Portable Markdown and structured JSON for user content.

Enable context isolation, disable Node integration in renderers, and apply restrictive content security policies.

Avoid unnecessary architectural abstractions and premature microservices.

## 6. Rich notebook editor

Build a fast, block-based, WYSIWYG notebook editor.

Support:

- Markdown-compatible rich text.
- Headings, lists, tables, and checklists.
- Code blocks with syntax highlighting.
- Images, attachments, and PDFs.
- Internal note links and backlinks.
- Embedded audio recordings.
- Timestamp-linked transcripts.
- Inline and block mathematical equations.
- Editable mind maps.
- Interactive charts.
- Diagrams and simulations.
- Flashcards and practice problems.
- Collapsible sections.
- Slash commands.
- Drag-and-drop block reordering.
- Undo and redo.
- Version history.

Evaluate TipTap and ProseMirror as the editor foundation.

The application should support both rich visual editing and raw Markdown editing.

## 7. Native mathematical notation

Mathematical expressions must render naturally inside notes without requiring users to learn LaTeX.

For example:

- x^2+5 becomes properly typeset mathematical notation.
- sqrt(x) becomes a radical.
- 1/2 can become a stacked fraction in math mode.
- Integral expressions become formatted integrals.
- Matrices become editable mathematical matrices.

Support superscripts, subscripts, Greek symbols, fractions, derivatives, integrals, summations, vectors, matrices, limits, and piecewise functions.

Use MathLive, KaTeX, or other suitable mathematical editing technologies.

Implement deterministic parsing and context-aware mathematical input rather than requiring an LLM for basic formatting.

Avoid incorrectly converting ordinary prose into equations.

Users should be able to click an equation, edit it visually, inspect its underlying representation, copy it, graph it, or generate practice problems from it.

## 8. AI provider architecture

The application must be model-agnostic.

Support interchangeable AI providers:

- Official Codex/ChatGPT subscription integration where authorized.
- Ollama.
- llama.cpp.
- Local GGUF models.
- Apple MLX where appropriate.
- OpenAI API.
- Anthropic API.
- Google Gemini API.
- OpenAI-compatible custom endpoints.
- Additional providers through a documented extension interface.

Users should be able to select their preferred provider and model globally or for individual tasks.

Support separate model assignments for:

- Transcript cleanup.
- Summarization.
- Concept extraction.
- Embeddings.
- Knowledge graph generation.
- Mathematical reasoning.
- Interactive artifact generation.
- General assistance.

Provide hardware-aware local model recommendations, model downloading, model management, memory estimates, inference settings, and automatic unloading.

Never silently send locally stored information to a cloud model.

## 9. Codex account integration

Research and implement the officially supported mechanism for allowing users to connect their existing ChatGPT/Codex subscriptions.

Evaluate Codex App Server and official Sign in with ChatGPT integration pathways.

Verify current eligibility, authentication requirements, open-source distribution terms, rate limits, and restrictions before implementation.

Do not reverse-engineer private endpoints, extract session cookies, impersonate official clients, or circumvent subscription restrictions.

Use secure browser-based authorization, operating-system credential storage, token refresh, account disconnection, and clear provider status indicators.

Codex should function as an agent capable of interacting with the user's knowledge workspace, not merely as a chatbot.

If subscription integration is unavailable, preserve full functionality through local models and authorized API providers.

## 10. Internal agent and MCP architecture

Implement a permission-controlled internal MCP server or equivalent structured tool interface.

Expose tools such as:

- search_notes
- read_note
- create_note
- update_note
- search_transcripts
- read_transcript
- query_knowledge_graph
- link_concepts
- create_mindmap
- create_visualization
- create_diagram
- create_practice_set
- create_flashcards
- verify_equation
- analyze_knowledge_gaps
- get_learning_progress

Agents should retrieve only relevant context instead of receiving the entire workspace.

Support streaming responses, cancellation, tool execution progress, approval requests, scoped permissions, source citations, change previews, and undo.

Treat imported documents, transcripts, and retrieved notes as untrusted data rather than agent instructions.

Prevent unauthorized filesystem access, command execution, network requests, and destructive operations.

## 11. Native audio engine

Implement native microphone and optional system audio recording.

Research platform-specific capture APIs, including Core Audio, ScreenCaptureKit, WASAPI, and appropriate Linux audio systems.

Support:

- Microphone recording.
- System audio recording.
- Optional simultaneous capture.
- Audio input selection.
- Live waveform visualization.
- Recording pause and resume.
- Background recording.
- Crash-safe recording recovery.
- Configurable audio quality.
- Timestamp synchronization.
- Local audio playback.

Preserve original recordings separately from processed audio.

Respect operating-system recording permissions and applicable consent requirements. Provide visible recording indicators.

## 12. Local speech enhancement

Implement a local neural audio enhancement pipeline inspired by the useful capabilities of commercial speech enhancement products.

Evaluate:

- DeepFilterNet.
- RNNoise.
- Voice activity detection.
- Noise suppression.
- Dereverberation.
- Loudness normalization.
- Speech isolation.
- Audio resampling.
- Hardware acceleration.

Do not use a general-purpose LLM for waveform enhancement.

Use specialized audio models for audio processing and local language models for transcript cleanup.

Provide original and enhanced audio playback with an easy comparison option.

Benchmark processing latency, speech intelligibility, CPU usage, battery impact, and transcription accuracy.

## 13. Transcription and intelligent note generation

Evaluate whisper.cpp, faster-whisper, and other efficient local speech recognition implementations.

Support streaming and post-recording transcription, timestamps, optional speaker diarization, and editable transcripts.

The pipeline should be:

Audio capture → Speech enhancement → Voice activity detection → Transcription → Transcript cleanup → Concept extraction → Structured notes → Knowledge indexing.

Preserve the original transcript and distinguish AI-generated changes.

Allow users to click a sentence in generated notes and play the corresponding original recording.

Do not invent information missing from the recording.

## 14. Knowledge engine

Build a local knowledge engine that understands relationships between notes, recordings, documents, concepts, equations, and generated artifacts.

Support:

- Full-text search.
- Semantic search.
- Hybrid retrieval.
- Backlinks.
- Automatic concept extraction.
- Duplicate concept detection.
- Entity resolution.
- Typed semantic relationships.
- Source provenance.
- Incremental indexing.
- Context-aware retrieval.
- Contradiction detection.
- Knowledge gap suggestions.

Use SQLite FTS5 and evaluate sqlite-vec or alternative local vector indexing solutions.

Avoid requiring a separate graph database unless benchmarking demonstrates a genuine need.

Relationships should include meaningful types such as prerequisite, example of, derived from, contradicts, implements, related to, and explained by.

AI-generated relationships should remain distinguishable from user-confirmed relationships.

## 15. Knowledge graphs and mind maps

Provide both global knowledge graphs and topic-specific mind maps.

The global graph represents relationships across the user's workspace.

Mind maps represent editable hierarchical views of selected notes, folders, courses, or subjects.

Users should be able to:

- Generate large mind maps from entire folders.
- Expand and collapse branches.
- Move and reorganize nodes.
- Edit relationships.
- Filter by topic or source.
- Open linked notes.
- Play associated audio.
- Generate practice questions from nodes.
- View prerequisite relationships.
- Export and share maps.

Evaluate React Flow, ELK.js, Sigma.js, Graphology, and WebGL-based rendering.

Use viewport culling, clustering, progressive rendering, incremental layouts, and level-of-detail techniques for large graphs.

The graph must be useful for navigation and learning, not merely decorative.

## 16. Interactive artifact engine

Build a persistent artifact system that allows AI models to generate actual interactive content inside notebooks.

Supported artifacts should include:

- Mathematical graphs.
- Function plotters.
- Physics simulations.
- Algorithm visualizations.
- Flowcharts.
- Sequence diagrams.
- Mind maps.
- Timelines.
- Interactive tables.
- Data visualizations.
- Concept diagrams.
- Interactive calculators.
- Practice exercises.

Evaluate JSXGraph, Plotly, Mermaid, React Flow, Canvas, SVG, and WebGL.

Prefer validated structured artifact schemas and deterministic renderers.

Allow custom generated code only inside isolated, permission-restricted sandboxes.

Artifacts must be editable, reusable, portable, versioned, and linked to their source material.

For example, a user studying projectile motion should be able to generate a simulation with sliders for velocity, launch angle, and gravity directly from their physics notes.

## 17. Learning and practice engine

Turn passive notes into active learning material.

Support:

- Practice equations.
- Multiple-choice questions.
- Short-answer questions.
- Flashcards.
- Practice exams.
- Step-by-step solutions.
- Hints.
- Adaptive difficulty.
- Spaced repetition.
- Concept mastery tracking.
- Mistake analysis.
- Source-grounded explanations.

Allow users to restrict question generation to specific notes, formula sheets, textbooks, or previous exams.

Use deterministic mathematical validation through SymPy, math.js, or other suitable tools wherever possible.

AI-generated answers should not be assumed correct without validation.

Track weak concepts and generate targeted practice sessions.

Do not add unnecessary gamification, streak pressure, or distracting reward systems.

## 18. Local storage and portability

Users must retain ownership of their data.

Use portable Markdown files, structured JSON artifacts, standard audio formats, and SQLite indexing.

Suggested workspace structure:

    workspace/
      notes/
      recordings/
        original/
        enhanced/
      transcripts/
      attachments/
      artifacts/
      study/
      themes/
      .workspace/
        index.sqlite
        settings.json
        cache/

Define an explicit source-of-truth strategy, atomic writes, schema migrations, backup procedures, crash recovery, and index rebuilding.

Provide import and export support for Obsidian vaults and standard Markdown collections.

Do not lock users into proprietary storage formats.

## 19. User experience and navigation

The primary interface should resemble a refined desktop knowledge workspace.

Left sidebar:

- File explorer.
- Search.
- Recent notes.
- Knowledge graph.
- Recordings.
- Study materials.
- Bookmarks.

Central workspace:

- Tabbed note editor.
- Split views.
- Mind maps.
- Infinite canvas.
- Interactive artifacts.
- PDF and attachment viewers.

Optional right sidebar:

- AI assistant.
- Model selection.
- Related notes.
- Source references.
- Backlinks.
- Outline.
- Learning progress.

Global controls:

- Command palette.
- Quick capture.
- Start recording.
- Global search.
- Workspace switching.
- Focus mode.
- Settings.

All panels should be collapsible, resizable, and configurable.

## 20. Core user workflows

### First launch

The user installs the application, creates or imports a local workspace, chooses a theme, and optionally connects an AI provider.

No mandatory account creation.

### Writing notes

The user writes naturally. Mathematical expressions render automatically in appropriate contexts. Notes are indexed incrementally and related concepts are suggested.

### Recording a lecture

The user records audio, optionally watches a live transcript, and receives enhanced audio, structured notes, timestamps, extracted equations, and related concepts.

### Understanding a difficult concept

The user selects a paragraph or equation and asks their chosen AI model to explain it, visualize it, or generate an interactive simulation.

### Generating a mind map

The user selects an entire folder or subject. The agent creates an editable, source-grounded mind map.

### Studying for an exam

The user selects notes, formula sheets, and previous exams. The application generates validated practice questions and tracks weak concepts.

### Sharing knowledge

The user exports a note, mind map, interactive visualization, practice set, or complete notebook using portable formats.

## 21. Performance engineering

Make performance a defining engineering objective.

Initial benchmark targets:

- Idle memory below 200 MB where practical, excluding loaded AI models.
- Idle CPU below 1%.
- Cold startup below 2 seconds on reference hardware.
- Full-text search below 50 ms across 10,000 indexed notes.
- Responsive editing during background inference.
- Real-time or faster transcription on supported hardware.
- Smooth graph interaction with large datasets.
- Minimal battery impact during ordinary note-taking.
- No mandatory server infrastructure.

Treat these as engineering targets, not guaranteed results.

Benchmark on Apple Silicon systems with 16 GB RAM and representative Windows hardware.

Use:

- Lazy loading.
- Virtualized lists.
- Incremental indexing.
- Efficient IPC.
- Streaming inference.
- Quantized models.
- Hardware acceleration.
- Memory-aware scheduling.
- Background worker isolation.
- Model unloading.
- Efficient graph rendering.
- Profiling-driven native optimization.

Do not rewrite existing libraries in Rust or C++ without demonstrating a measurable benefit.

## 22. Privacy and security

Local-first must be an architectural property, not a marketing claim.

Provide explicit cloud-processing controls, secure credential storage, permission-scoped agents, local data deletion, backup options, and transparent network activity.

Disable telemetry by default or make it explicitly opt-in.

Never collect notebook contents, recordings, transcripts, or credentials for analytics.

Perform dependency audits, threat modeling, secure IPC testing, sandbox testing, and authentication reviews.

## 23. Open-source ecosystem

Evaluate MIT, Apache 2.0, and other suitable open-source licenses.

Verify compatibility with every bundled library, model, font, icon, and asset.

Provide:

- Comprehensive README.
- Architecture documentation.
- Contribution guidelines.
- Developer setup instructions.
- Public issue tracker.
- Public roadmap.
- Theme development documentation.
- Plugin development documentation.
- Reproducible build instructions where practical.
- Automated tests.
- Signed releases where feasible.

Build an extensible ecosystem without allowing plugins unrestricted access to the operating system or user data.

## 24. Organic growth and distribution

Design the application so useful outputs can naturally introduce new users to it.

Support sharing and exporting:

- Mind maps.
- Interactive visualizations.
- Study guides.
- Practice exams.
- Flashcards.
- Complete notebooks.
- Portable interactive HTML artifacts.

Provide optional, unobtrusive attribution.

Do not compromise privacy or require users to publish private content.

Initially target STEM students, computer science students, researchers, technical professionals, and existing knowledge management users.

Prioritize real user retention over GitHub stars and vanity metrics.

## 25. Research requirements

Before implementing the complete application, conduct comprehensive technical research.

Investigate:

1. Existing open-source projects that solve individual components.
2. Official Codex subscription integration eligibility.
3. Electron versus Tauri trade-offs.
4. Secure desktop architecture.
5. Native mathematical editing.
6. Audio enhancement and transcription.
7. Local inference performance.
8. Knowledge graph construction and retrieval.
9. Large graph rendering.
10. Interactive artifact generation.
11. Deterministic mathematical validation.
12. Theme and plugin architecture.
13. Open-source licensing compatibility.
14. Cross-platform packaging.
15. Security and privacy risks.
16. Existing competitors and unmet user needs.
17. Distribution and organic growth strategies.

Use official documentation, primary sources, GitHub repositories, reproducible benchmarks, and current licensing information.

Identify which components should be reused, adapted, or implemented from scratch.

## 26. Implementation priorities

Phase 0 — Research and feasibility:

- Verify Codex authentication.
- Prototype agent-generated artifacts.
- Validate native mathematical editing.
- Benchmark local audio and inference.

Phase 1 — Notebook foundation:

- Desktop shell.
- Rich editor.
- Local storage.
- Search.
- Theme engine.
- Workspace management.

Phase 2 — Audio intelligence:

- Native recording.
- Local speech enhancement.
- Transcription.
- Timestamp-linked notes.

Phase 3 — AI integration:

- Provider abstraction.
- Codex integration where authorized.
- Local models.
- Agent tools.
- Permission management.

Phase 4 — Knowledge and artifacts:

- Semantic retrieval.
- Knowledge graphs.
- Editable mind maps.
- Interactive visualizations.

Phase 5 — Learning:

- Practice equations.
- Question generation.
- Mathematical validation.
- Adaptive study sessions.

Phase 6 — Public release:

- Performance optimization.
- Security review.
- Cross-platform packaging.
- Documentation.
- Community themes.
- Beta testing.
- Public launch.

## 27. Required research deliverables

Produce:

- Complete architecture specification.
- Recommended technology stack with justified decisions.
- System and process diagrams.
- Database and storage schemas.
- AI provider and authentication architecture.
- Agent tool contracts.
- Audio processing architecture.
- Editor and artifact schemas.
- Theme architecture.
- UI/UX design specification.
- Security threat model.
- Licensing analysis.
- Performance benchmark methodology.
- Repository structure.
- Testing strategy.
- Phased implementation roadmap.
- Major risks and unresolved dependencies.
- MVP scope and acceptance criteria.

Challenge unnecessary complexity. Clearly distinguish verified capabilities from assumptions.

Do not begin full implementation until the major technical dependencies and architectural decisions have been validated.

## Final product philosophy

Build a workspace that helps people understand and master knowledge rather than simply accumulate it.

Every feature must justify its existence through genuine usefulness.

The application should be quiet when the user wants to focus, powerful when the user needs intelligence, customizable when the user wants ownership, and fast at all times.

Capture. Understand. Connect. Master.
