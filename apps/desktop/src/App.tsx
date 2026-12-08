import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  FilePlus,
  FileText,
  FolderOpen,
  Mic,
  Network,
  PanelLeft,
  Search,
  Settings,
  Share,
  Sparkles,
} from 'lucide-react';
import { applyThemeTokens, THEMES } from './lib/themes';
import { buildPortableHtml } from './lib/exportHtml';
import { searchVaultNotes, type VaultSearchHit } from './lib/vaultGraph';
import { useWorkspaceStore, type WorkspaceMode } from './store/useWorkspaceStore';
import { MushinLogo } from './components/MushinLogo';
import { EditorView } from './components/EditorView';
import { GraphView } from './components/GraphView';
import { AudioView } from './components/AudioView';
import { PracticeView } from './components/PracticeView';
import { SettingsView } from './components/SettingsView';
import { RightSidebar } from './components/RightSidebar';
import { Overlays } from './components/Overlays';

interface PaletteEntry {
  id: string;
  kind: 'hit' | 'command';
  label: string;
  group: string;
  snippet?: string;
  formulaPreview?: string;
  run: () => void;
}

export const App: React.FC = () => {
  const {
    vaultName,
    vaultPath,
    notes,
    activeNoteId,
    setActiveNote,
    createNewNote,
    loadLocalVault,
    mode,
    setMode,
    themeId,
    setTheme,
    leftSidebarOpen,
    toggleLeftSidebar,
    rightSidebarOpen,
    toggleRightSidebar,
    setCodexModalOpen,
    codexConnected,
    setCodexRuntime,
    showToast,
  } = useWorkspaceStore();

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchHits, setSearchHits] = useState<VaultSearchHit[]>([]);
  const [searchMeta, setSearchMeta] = useState<{ engine: string; elapsedMs: number } | null>(null);
  const [activeResultIdx, setActiveResultIdx] = useState(0);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const activeTheme = useMemo(() => THEMES.find((t) => t.id === themeId) || THEMES[0], [themeId]);
  const activeNote = useMemo(() => notes.find((n) => n.id === activeNoteId) || notes[0], [notes, activeNoteId]);

  useEffect(() => {
    applyThemeTokens(activeTheme);
  }, [activeTheme]);

  // Detect real local Codex CLI + auth on startup
  useEffect(() => {
    if (!window.mushin?.codexStatus) return;
    window.mushin.codexStatus().then((st) => {
      setCodexRuntime(st.available && st.loggedIn, st.version);
    });
  }, [setCodexRuntime]);

  // Keep local SQLite FTS5 / BM25 vault index warm whenever notes or vaultPath change
  useEffect(() => {
    if (!window.mushin?.indexRebuild) return;
    const timer = window.setTimeout(() => {
      window.mushin
        ?.indexRebuild({
          folderPath: vaultPath ?? undefined,
          notes: notes.map((n) => ({
            id: n.id,
            title: n.title,
            folder: n.folder,
            content: n.content,
            filePath: n.filePath,
            updatedAt: n.updatedAt,
            formulaLatex: n.formulaLatex,
            backlinks: n.backlinks,
          })),
        })
        .catch(() => {});
    }, 220);
    return () => window.clearTimeout(timer);
  }, [notes, vaultPath]);

  // Native desktop keyboard shortcuts: ⌘K (live full-text search), ⌘\ (left sidebar), ⌘L (Codex drawer)
  useEffect(() => {
    const onKeyCapture = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        e.stopImmediatePropagation();
        setSearchOpen((prev) => !prev);
        return;
      }
      if (e.key === 'Escape' && searchOpen) {
        e.preventDefault();
        setSearchOpen(false);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key === '\\') {
        e.preventDefault();
        toggleLeftSidebar();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        toggleRightSidebar();
      }
    };
    window.addEventListener('keydown', onKeyCapture, true);
    return () => window.removeEventListener('keydown', onKeyCapture, true);
  }, [searchOpen, toggleLeftSidebar, toggleRightSidebar]);

  useEffect(() => {
    if (searchOpen) {
      setSearchQuery('');
      setSearchHits([]);
      setSearchMeta(null);
      setActiveResultIdx(0);
      window.setTimeout(() => searchInputRef.current?.focus(), 20);
    }
  }, [searchOpen]);

  // Live full-text search via Electron SQLite FTS5 / BM25 IPC with instant client-side fallback
  useEffect(() => {
    if (!searchOpen) return;
    const q = searchQuery.trim();
    if (!q) {
      setSearchHits([]);
      setSearchMeta(null);
      setActiveResultIdx(0);
      return;
    }

    let cancelled = false;
    const t0 = performance.now();
    const localHits = searchVaultNotes(notes, q, 8);
    const localMs = Number((performance.now() - t0).toFixed(1));
    setSearchHits(localHits);
    setSearchMeta({ engine: 'bm25-local', elapsedMs: localMs });
    setActiveResultIdx(0);

    if (window.mushin?.indexSearch) {
      window.mushin
        .indexSearch({ query: q, limit: 8 })
        .then((res) => {
          if (cancelled || !res) return;
          if (res.hits.length > 0 || localHits.length === 0) {
            setSearchHits(res.hits);
            setSearchMeta({ engine: res.engine, elapsedMs: res.elapsedMs });
          }
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
    };
  }, [searchOpen, searchQuery, notes]);

  const handleOpenVault = useCallback(async () => {
    if (!window.mushin) {
      showToast('Vault picker requires the Electron desktop app');
      return;
    }
    const res = await window.mushin.openVaultFolder();
    if (!res) return;
    if (res.files.length === 0) {
      showToast(`No Markdown files found in "${res.name}"`);
      return;
    }
    loadLocalVault(
      res.name,
      res.folderPath,
      res.files.map((f) => ({
        id: f.id,
        title: f.title,
        folder: f.folder,
        filePath: f.filePath,
        updatedAt: 'Local',
        content: f.content,
        backlinks: [],
      }))
    );
    showToast(`Opened vault "${res.name}" (${res.files.length} notes)`);
  }, [loadLocalVault, showToast]);

  const handleExportHtml = useCallback(async () => {
    if (!activeNote) return;
    const html = buildPortableHtml(activeNote, activeTheme);
    const filename = `${activeNote.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.html`;
    if (window.mushin) {
      const res = await window.mushin.exportPortableHtml(filename, html);
      if (res.ok) showToast(`Exported portable HTML: ${filename}`);
    } else {
      const blob = new Blob([html], { type: 'text/html' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`Downloaded ${filename}`);
    }
  }, [activeNote, activeTheme, showToast]);

  const paletteEntries = useMemo<PaletteEntry[]>(() => {
    const baseCommands: PaletteEntry[] = [
      { id: 'cmd-new', kind: 'command', label: 'New Note', group: 'Action', run: () => createNewNote() },
      {
        id: 'cmd-vault',
        kind: 'command',
        label: 'Open Obsidian Vault / Local Folder…',
        group: 'Vault',
        run: handleOpenVault,
      },
      {
        id: 'cmd-export',
        kind: 'command',
        label: 'Export Current Note as Portable Interactive HTML',
        group: 'Share',
        run: handleExportHtml,
      },
      {
        id: 'cmd-graph',
        kind: 'command',
        label: 'Open Knowledge Graph & Mind Map',
        group: 'View',
        run: () => setMode('graph'),
      },
      {
        id: 'cmd-audio',
        kind: 'command',
        label: 'Open Lecture Audio Intelligence',
        group: 'View',
        run: () => setMode('audio'),
      },
      {
        id: 'cmd-practice',
        kind: 'command',
        label: 'Start Active Practice Session',
        group: 'View',
        run: () => setMode('practice'),
      },
      {
        id: 'cmd-settings',
        kind: 'command',
        label: 'Open Appearance & AI Provider Settings',
        group: 'View',
        run: () => setMode('settings'),
      },
      {
        id: 'cmd-codex',
        kind: 'command',
        label: 'Manage ChatGPT / Codex Subscription Auth',
        group: 'AI',
        run: () => setCodexModalOpen(true),
      },
      ...THEMES.map((t) => ({
        id: `theme-${t.id}`,
        kind: 'command' as const,
        label: `Theme → ${t.name}`,
        group: 'Theme',
        run: () => {
          setTheme(t.id);
          showToast(`Switched theme to ${t.name}`);
        },
      })),
    ];

    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      const quickNotes: PaletteEntry[] = notes.slice(0, 6).map((n) => ({
        id: `note-${n.id}`,
        kind: 'hit',
        label: n.title,
        group: n.folder,
        formulaPreview: n.formulaLatex,
        run: () => setActiveNote(n.id),
      }));
      return [...quickNotes, ...baseCommands.slice(0, 8)];
    }

    const hitEntries: PaletteEntry[] = searchHits.map((hit) => ({
      id: `hit-${hit.noteId}`,
      kind: 'hit',
      label: hit.title,
      group: hit.folder,
      snippet: hit.snippet,
      formulaPreview: hit.formulaPreview,
      run: () => setActiveNote(hit.noteId),
    }));

    const matchingCommands = baseCommands.filter(
      (c) => c.label.toLowerCase().includes(q) || c.group.toLowerCase().includes(q)
    );

    return [...hitEntries, ...matchingCommands];
  }, [
    searchQuery,
    searchHits,
    notes,
    createNewNote,
    handleOpenVault,
    handleExportHtml,
    setMode,
    setCodexModalOpen,
    setTheme,
    showToast,
    setActiveNote,
  ]);

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveResultIdx((idx) => (paletteEntries.length ? (idx + 1) % paletteEntries.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveResultIdx((idx) =>
        paletteEntries.length ? (idx - 1 + paletteEntries.length) % paletteEntries.length : 0
      );
    } else if (e.key === 'Enter' && paletteEntries[activeResultIdx]) {
      e.preventDefault();
      paletteEntries[activeResultIdx].run();
      setSearchOpen(false);
    }
  };

  const groupedNotes = useMemo(() => {
    const map = new Map<string, typeof notes>();
    notes.forEach((n) => {
      const list = map.get(n.folder) || [];
      list.push(n);
      map.set(n.folder, list);
    });
    return Array.from(map.entries());
  }, [notes]);

  const modeTitle: Record<WorkspaceMode, string> = {
    editor: activeNote ? `${activeNote.folder} / ${activeNote.title}` : 'Notebook',
    graph: 'Knowledge Graph & Mind Map',
    audio: 'Lecture Audio Intelligence',
    practice: 'Practice Session (On-Demand)',
    settings: 'Appearance & AI Providers',
  };

  const isMac = window.mushin?.platform === 'darwin' || navigator.platform.toLowerCase().includes('mac');

  return (
    <div className="w-full h-full flex select-none bg-[var(--bg)] text-[var(--fg)] overflow-hidden">
      {/* Unified Linear/Notion-Style 240px Left Sidebar */}
      {leftSidebarOpen && (
        <aside className="w-[240px] shrink-0 border-r border-[var(--border)] bg-[var(--rail)] flex flex-col justify-between overflow-hidden">
          <div className="flex flex-col min-h-0 flex-1">
            {/* macOS Traffic Light Drag Header inside Sidebar */}
            <div
              className={`app-drag flex items-center justify-between px-3.5 shrink-0 ${
                isMac ? 'pt-[42px] pb-3' : 'h-12'
              }`}
            >
              <div className="app-no-drag flex items-center gap-2 min-w-0">
                <MushinLogo size={18} />
                <span className="text-[13.5px] fw-510 tracking-[-0.015em] text-[var(--fg)] truncate">
                  {vaultName}
                </span>
              </div>
              <div className="app-no-drag flex items-center gap-0.5">
                <button
                  onClick={() => createNewNote()}
                  title="New Note"
                  className="btn-quiet p-1.5 rounded-[6px] text-[var(--muted)] hover:text-[var(--fg)] hover:bg-[var(--surface)]"
                >
                  <FilePlus className="w-4 h-4" />
                </button>
                <button
                  onClick={toggleLeftSidebar}
                  title="Collapse Sidebar (⌘\)"
                  className="btn-quiet p-1.5 rounded-[6px] text-[var(--muted)] hover:text-[var(--fg)] hover:bg-[var(--surface)]"
                >
                  <PanelLeft className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Search / Command Trigger */}
            <div className="px-3 pb-3">
              <button
                onClick={() => setSearchOpen(true)}
                className="btn-quiet w-full h-8 px-2.5 rounded-[7px] border border-[var(--border)] bg-[var(--bg)] text-[12.5px] text-[var(--muted)] hover:text-[var(--fg-2)] flex items-center justify-between"
              >
                <span className="flex items-center gap-2">
                  <Search className="w-3.5 h-3.5" />
                  <span>Search…</span>
                </span>
                <span className="kbd">⌘K</span>
              </button>
            </div>

            {/* Primary Navigation (Practice intentionally omitted — generated only on demand) */}
            <div className="px-2.5 space-y-0.5 pb-3.5 border-b border-[var(--border-soft)]">
              {[
                { id: 'graph' as WorkspaceMode, label: 'Knowledge Graph', icon: <Network className="w-4 h-4" /> },
                { id: 'audio' as WorkspaceMode, label: 'Lecture Audio', icon: <Mic className="w-4 h-4" /> },
                { id: 'settings' as WorkspaceMode, label: 'Themes & AI', icon: <Settings className="w-4 h-4" /> },
              ].map((item) => {
                const active = mode === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setMode(item.id)}
                    className={`btn-quiet w-full h-8 px-2.5 rounded-[7px] flex items-center gap-2.5 text-[13px] ${
                      active
                        ? 'bg-[var(--surface-elevated)] text-[var(--fg)] fw-510'
                        : 'text-[var(--fg-2)] opacity-80 hover:opacity-100 hover:bg-[var(--surface)]'
                    }`}
                  >
                    <span className={active ? 'text-[var(--accent)]' : 'text-[var(--muted)]'}>{item.icon}</span>
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Scrollable Vault Notes Tree */}
            <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
              {groupedNotes.map(([folder, items]) => (
                <div key={folder} className="space-y-0.5">
                  <div className="px-2.5 pb-1 text-[11px] uppercase tracking-[0.06em] text-[var(--meta)] fw-510 truncate">
                    {folder}
                  </div>
                  {items.map((note) => {
                    const active = note.id === activeNoteId && mode === 'editor';
                    return (
                      <button
                        key={note.id}
                        onClick={() => setActiveNote(note.id)}
                        className={`btn-quiet w-full h-8 px-2.5 rounded-[7px] text-left truncate text-[13px] ${
                          active
                            ? 'bg-[var(--surface-elevated)] text-[var(--fg)] fw-510'
                            : 'text-[var(--fg-2)] opacity-75 hover:opacity-100 hover:bg-[var(--surface)]'
                        }`}
                      >
                        {note.title}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          {/* Clean Sidebar Footer */}
          <div className="p-3 border-t border-[var(--border-soft)]">
            <button
              onClick={handleOpenVault}
              className="btn-quiet w-full h-8 px-2.5 rounded-[7px] border border-[var(--border)] bg-[var(--surface)] text-[12.5px] text-[var(--fg-2)] hover:text-[var(--fg)] flex items-center justify-center gap-2"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>Open Obsidian Vault</span>
            </button>
          </div>
        </aside>
      )}

      {/* Main Content Column */}
      <div className="flex-1 min-w-0 h-full flex flex-col overflow-hidden">
        <header
          className={`app-drag h-[48px] px-4 border-b border-[var(--border-soft)] bg-[var(--bg)] flex items-center justify-between shrink-0 z-10 ${
            !leftSidebarOpen && isMac ? 'pl-[84px]' : ''
          }`}
        >
          <div className="app-no-drag flex items-center gap-2.5 min-w-0">
            {!leftSidebarOpen && (
              <button
                onClick={toggleLeftSidebar}
                title="Open Sidebar (⌘\)"
                className="btn-quiet p-1.5 rounded-[6px] text-[var(--muted)] hover:text-[var(--fg)] hover:bg-[var(--surface)]"
              >
                <PanelLeft className="w-4 h-4" />
              </button>
            )}
            <span className="text-[13px] text-[var(--muted)] truncate fw-510">{modeTitle[mode]}</span>
          </div>

          <div className="app-no-drag flex items-center gap-2 shrink-0">
            <button
              onClick={handleExportHtml}
              className="btn-quiet h-8 px-3 rounded-[7px] border border-[var(--border)] bg-[var(--surface)] text-[12.5px] text-[var(--fg-2)] hover:text-[var(--fg)] flex items-center gap-1.5 fw-510"
            >
              <Share className="w-3.5 h-3.5" />
              <span>Export HTML</span>
            </button>

            <button
              onClick={toggleRightSidebar}
              className={`btn-quiet h-8 px-3 rounded-[7px] border text-[12.5px] flex items-center gap-1.5 fw-510 ${
                rightSidebarOpen
                  ? 'border-[var(--accent)] bg-[var(--surface-elevated)] text-[var(--fg)]'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--fg-2)] hover:text-[var(--fg)]'
              }`}
            >
              <Sparkles
                className="w-3.5 h-3.5"
                style={{ color: codexConnected ? 'var(--accent)' : 'var(--muted)' }}
              />
              <span>Codex</span>
              <span className="kbd ml-0.5">⌘L</span>
            </button>
          </div>
        </header>

        {/* Workspace Stage + Optional Right Drawer */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          <main className="flex-1 min-w-0 h-full overflow-hidden">
            {mode === 'editor' && <EditorView onExportHtml={handleExportHtml} />}
            {mode === 'graph' && <GraphView />}
            {mode === 'audio' && <AudioView />}
            {mode === 'practice' && <PracticeView />}
            {mode === 'settings' && <SettingsView />}
          </main>

          {rightSidebarOpen && <RightSidebar />}
        </div>
      </div>

      {/* Live ⌘K Full-Text Vault Search & Command Palette (SQLite FTS5 / BM25) */}
      <AnimatePresence>
        {searchOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={() => setSearchOpen(false)}
            className="fixed inset-0 z-50 flex items-start justify-center pt-[13vh] px-4"
            style={{ backgroundColor: 'rgba(0,0,0,0.52)', backdropFilter: 'blur(4px)' }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: -6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: -6 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="shell-outer w-full max-w-[540px] shadow-2xl"
            >
              <div className="shell-inner overflow-hidden">
                <div className="flex items-center gap-2.5 px-3.5 h-11 border-b border-[var(--border-soft)]">
                  <Search className="w-4 h-4 text-[var(--muted)] shrink-0" />
                  <input
                    ref={searchInputRef}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={handleSearchKeyDown}
                    placeholder="Full-text search notes, formulas, themes, or commands…"
                    className="w-full bg-transparent text-[13px] text-[var(--fg)] placeholder:text-[var(--meta)] outline-none"
                  />
                  {searchMeta && searchQuery.trim() && (
                    <span className="mono text-[10px] text-[var(--meta)] shrink-0">
                      {searchMeta.engine === 'sqlite-fts5' ? 'FTS5' : 'BM25'} · {searchMeta.elapsedMs}ms
                    </span>
                  )}
                  <span className="kbd">ESC</span>
                </div>

                <div className="max-h-80 overflow-y-auto p-1.5 space-y-0.5">
                  {paletteEntries.map((entry, idx) => {
                    const selected = idx === activeResultIdx;
                    return (
                      <button
                        key={entry.id}
                        onMouseEnter={() => setActiveResultIdx(idx)}
                        onClick={() => {
                          entry.run();
                          setSearchOpen(false);
                        }}
                        className={`btn-quiet w-full text-left px-2.5 py-2 rounded-[6px] flex flex-col gap-0.5 ${
                          selected
                            ? 'bg-[var(--surface-elevated)] text-[var(--fg)]'
                            : 'text-[var(--fg-2)] hover:bg-[var(--surface-elevated)] hover:text-[var(--fg)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 w-full">
                          <span className="flex items-center gap-2 min-w-0 text-[12.5px] fw-510">
                            {entry.kind === 'hit' && (
                              <FileText className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                            )}
                            <span className="truncate">{entry.label}</span>
                          </span>
                          <span className="mono text-[10.5px] text-[var(--meta)] shrink-0">{entry.group}</span>
                        </div>
                        {entry.snippet && (
                          <div className="text-[11.5px] text-[var(--muted)] line-clamp-1 pl-5">
                            {entry.snippet}
                          </div>
                        )}
                        {!entry.snippet && entry.formulaPreview && (
                          <div className="mono text-[10.5px] text-[var(--meta)] truncate pl-5">
                            {entry.formulaPreview}
                          </div>
                        )}
                      </button>
                    );
                  })}

                  {paletteEntries.length === 0 && (
                    <div className="py-7 text-center text-[12px] text-[var(--muted)]">
                      No matching notes or commands for &ldquo;{searchQuery}&rdquo;
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <Overlays onOpenVault={handleOpenVault} onExportHtml={handleExportHtml} />
    </div>
  );
};
