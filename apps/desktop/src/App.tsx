import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  FileCode,
  FilePlus,
  FileText,
  FolderOpen,
  FolderPlus,
  Keyboard,
  Layers,
  Loader2,
  Maximize2,
  Mic,
  Minimize2,
  Network,
  PanelLeft,
  Pencil,
  Pin,
  Printer,
  Search,
  Settings,
  Share,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { applyThemeTokens, THEMES } from './lib/themes';
import { applyThemeCustomizations } from './lib/themeCustomizer';
import { buildPortableHtml } from './lib/exportHtml';
import { buildLatexDocument } from './lib/exportLatex';
import { searchVaultNotes, type VaultSearchHit } from './lib/vaultGraph';
import { useStudioStore } from './lib/studioStore';
import { STUDIO_FOCUS_PRESETS } from './lib/studioPrompt';
import { STEM_NOTE_TEMPLATES } from './lib/noteTemplates';
import { buildFormulaSheetMarkdown } from './lib/formulaSheet';
import { extractNoteTags } from './lib/textTransforms';
import { applyQoLPrefsToDocument, loadQoLPrefs } from './lib/editorPrefs';
import { ambientAudio } from './lib/ambientAudio';
import { useWorkspaceStore, type WorkspaceMode } from './store/useWorkspaceStore';
import { MushinLogo } from './components/MushinLogo';
import { EditorView } from './components/EditorView';
import { Overlays } from './components/Overlays';
import { OnboardingModal } from './components/OnboardingModal';
import { ErrorBoundary } from './components/ErrorBoundary';

const GraphView = lazy(() => import('./components/GraphView').then((m) => ({ default: m.GraphView })));
const AudioView = lazy(() => import('./components/AudioView').then((m) => ({ default: m.AudioView })));
const PracticeView = lazy(() => import('./components/PracticeView').then((m) => ({ default: m.PracticeView })));
const SettingsView = lazy(() => import('./components/SettingsView').then((m) => ({ default: m.SettingsView })));
const StudyPlannerView = lazy(() => import('./components/StudyPlannerView').then((m) => ({ default: m.StudyPlannerView })));
const RightSidebar = lazy(() => import('./components/RightSidebar').then((m) => ({ default: m.RightSidebar })));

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
    customFolders,
    notes,
    activeNoteId,
    openTabIds,
    pinnedNoteIds,
    setActiveNote,
    closeTab,
    togglePinNote,
    renameNote,
    deleteNote,
    createNewNote,
    createFolder,
    moveNoteToFolder,
    loadLocalVault,
    mode,
    setMode,
    themeId,
    setTheme,
    accentOverride,
    editorFontSize,
    editorMaxWidth,
    customCss,
    leftSidebarOpen,
    toggleLeftSidebar,
    rightSidebarOpen,
    toggleRightSidebar,
    focusMode,
    toggleFocusMode,
    setShortcutsModalOpen,
    setCodexModalOpen,
    codexConnected,
    codexModel,
    codexEffort,
    setCodexRuntime,
    showToast,
  } = useWorkspaceStore();

  const {
    jobs: studioJobs,
    jobsPopoverOpen,
    setJobsPopoverOpen,
    codexStreamingInBackground,
    startBackgroundReport,
    startBackgroundQuiz,
    openJobResult,
    removeJob,
  } = useStudioStore();

  const [hasMountedRightSidebar, setHasMountedRightSidebar] = useState(rightSidebarOpen);
  useEffect(() => {
    if (rightSidebarOpen) setHasMountedRightSidebar(true);
  }, [rightSidebarOpen]);

  const runningStudioCount = useMemo(
    () => studioJobs.filter((j) => j.status === 'running').length,
    [studioJobs]
  );

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [movingNoteId, setMovingNoteId] = useState<string | null>(null);
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [newFolderDraft, setNewFolderDraft] = useState('');
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [studioScope, setStudioScope] = useState<'note' | 'folder' | 'vault'>('note');
  const [studioPrompt, setStudioPrompt] = useState('');
  const [focusTimerSec, setFocusTimerSec] = useState(25 * 60);
  const [focusTimerRunning, setFocusTimerRunning] = useState(false);

  useEffect(() => {
    if (!focusTimerRunning) return;
    const id = window.setInterval(() => {
      setFocusTimerSec((s) => {
        if (s <= 1) {
          setFocusTimerRunning(false);
          showToast('Focus session complete — take a 5-minute break!');
          return 25 * 60;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [focusTimerRunning, showToast]);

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
    applyThemeCustomizations(activeTheme, {
      accentOverride,
      editorFontSize,
      editorMaxWidth,
      customCss,
    });
  }, [activeTheme, accentOverride, editorFontSize, editorMaxWidth, customCss]);

  // Detect real local Codex CLI + auth on startup, and auto-reopen last local vault folder
  const autoReopenedRef = useRef(false);
  useEffect(() => {
    if (window.mushin?.codexStatus) {
      window.mushin.codexStatus().then((st) => {
        setCodexRuntime(st.available && st.loggedIn, st.version);
      });
    }
    if (!autoReopenedRef.current && vaultPath && window.mushin?.loadVaultFolder) {
      autoReopenedRef.current = true;
      window.mushin
        .loadVaultFolder(vaultPath)
        .then((res) => {
          if (res && res.files.length > 0) {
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
          }
        })
        .catch(() => {});
    }
  }, [setCodexRuntime, vaultPath, loadLocalVault]);

  // Listen for live external edits to the open local vault (Obsidian / VS Code / Git interop)
  useEffect(() => {
    if (!window.mushin?.onVaultExternalChange) return;
    return window.mushin.onVaultExternalChange((payload) => {
      if (!payload.files || payload.files.length === 0) return;
      const ws = useWorkspaceStore.getState();
      const prevActiveId = ws.activeNoteId;
      const nextNotes = payload.files.map((f) => ({
        id: f.id,
        title: f.title,
        folder: f.folder,
        filePath: f.filePath,
        updatedAt: 'Synced',
        content: f.content,
        backlinks: [],
      }));
      useWorkspaceStore.setState({
        notes: nextNotes,
        activeNoteId: nextNotes.some((n) => n.id === prevActiveId) ? prevActiveId : nextNotes[0].id,
      });
    });
  }, []);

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
      } else if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        toggleFocusMode();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        if (window.mushin?.exportPdf && activeNote) {
          const filename = `${activeNote.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`;
          void window.mushin.exportPdf(filename).then((res) => {
            if (res.ok) showToast(`Exported PDF: ${filename}`);
          });
        } else {
          window.print();
        }
      } else if ((e.metaKey || e.ctrlKey) && e.key === '/') {
        e.preventDefault();
        setShortcutsModalOpen(true);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'w' && openTabIds.length > 1) {
        e.preventDefault();
        closeTab(activeNoteId);
      } else if ((e.metaKey || e.ctrlKey) && /^[1-8]$/.test(e.key)) {
        const idx = Number(e.key) - 1;
        if (openTabIds[idx]) {
          e.preventDefault();
          setActiveNote(openTabIds[idx]);
        }
      }
    };
    window.addEventListener('keydown', onKeyCapture, true);
    return () => window.removeEventListener('keydown', onKeyCapture, true);
  }, [
    searchOpen,
    toggleLeftSidebar,
    toggleRightSidebar,
    toggleFocusMode,
    setShortcutsModalOpen,
    openTabIds,
    activeNoteId,
    activeNote,
    closeTab,
    setActiveNote,
    showToast,
  ]);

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

  const handleExportPdf = useCallback(async () => {
    if (!activeNote) return;
    setExportMenuOpen(false);
    const filename = `${activeNote.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`;
    if (window.mushin?.exportPdf) {
      const res = await window.mushin.exportPdf(filename);
      if (res.ok) showToast(`Exported PDF: ${filename}`);
    } else {
      window.print();
    }
  }, [activeNote, showToast]);

  const handleExportLatex = useCallback(async () => {
    if (!activeNote) return;
    setExportMenuOpen(false);
    const tex = buildLatexDocument(activeNote);
    const filename = `${activeNote.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.tex`;
    if (window.mushin?.exportTextFile) {
      const res = await window.mushin.exportTextFile(filename, tex, 'LaTeX Document', 'tex');
      if (res.ok) showToast(`Exported LaTeX: ${filename}`);
    } else {
      const blob = new Blob([tex], { type: 'application/x-tex' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`Downloaded ${filename}`);
    }
  }, [activeNote, showToast]);

  const studioTargets = useMemo(() => {
    if (!activeNote) return { notes: [] as typeof notes, label: '' };
    if (studioScope === 'folder') {
      const folderNotes = notes.filter((n) => n.folder === activeNote.folder);
      return {
        notes: folderNotes.length > 0 ? folderNotes : [activeNote],
        label: `${activeNote.folder} (${folderNotes.length} notes)`,
      };
    }
    if (studioScope === 'vault') {
      const nonReport = notes.filter((n) => n.folder !== 'Reports').slice(0, 12);
      const picked = nonReport.length > 0 ? nonReport : notes.slice(0, 12);
      return {
        notes: picked,
        label: `${vaultName} (${picked.length} notes)`,
      };
    }
    return { notes: [activeNote], label: activeNote.title };
  }, [activeNote, notes, studioScope, vaultName]);

  const handleExportHtml = useCallback(async () => {
    setExportMenuOpen(false);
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
        id: 'cmd-focus',
        kind: 'command',
        label: focusMode ? 'Exit Focus Mode (⌘⇧F)' : 'Enter Focus / Zen Mode (⌘⇧F)',
        group: 'View',
        run: toggleFocusMode,
      },
      {
        id: 'cmd-shortcuts',
        kind: 'command',
        label: 'Keyboard Shortcuts Cheatsheet (⌘/)',
        group: 'Help',
        run: () => setShortcutsModalOpen(true),
      },
      {
        id: 'cmd-formula-sheet',
        kind: 'command',
        label: 'Compile Printable Formula Cheat Sheet (All Notes)',
        group: 'Study',
        snippet: 'Extracts every $$...$$ equation across your vault into a printable sheet',
        run: () => {
          const sourceNotes = notes.filter((n) => n.folder !== 'Reports');
          const md = buildFormulaSheetMarkdown(`${vaultName} — Formula Cheat Sheet`, sourceNotes);
          createNewNote(`${vaultName} Formula Sheet`, 'Exam Prep', md);
          showToast('Compiled Formula Cheat Sheet — press ⌘P to export PDF');
        },
      },
      {
        id: 'cmd-codex',
        kind: 'command',
        label: 'Manage ChatGPT / Codex Subscription Auth',
        group: 'AI',
        run: () => setCodexModalOpen(true),
      },
      ...STEM_NOTE_TEMPLATES.map((tpl) => ({
        id: `tpl-${tpl.id}`,
        kind: 'command' as const,
        label: `Template → ${tpl.name}`,
        group: 'Template',
        snippet: tpl.description,
        run: () => {
          createNewNote(tpl.name, tpl.folder, tpl.content);
          showToast(`Created "${tpl.name}" in ${tpl.folder}`);
        },
      })),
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
    vaultName,
    createNewNote,
    handleOpenVault,
    handleExportHtml,
    setMode,
    focusMode,
    toggleFocusMode,
    setShortcutsModalOpen,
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

  const [sidebarFilter, setSidebarFilter] = useState<'all' | 'math' | 'tasks'>('all');
  const [sidebarTag, setSidebarTag] = useState<string | null>(null);
  const [sidebarSort, setSidebarSort] = useState<'default' | 'alpha' | 'words'>('default');

  // Apply persisted QoL typography/accessibility prefs + optional keyclicks + 20-20-20 eye-strain reminder
  useEffect(() => {
    const prefs = loadQoLPrefs();
    applyQoLPrefsToDocument(prefs);

    const onKeyDown = (e: KeyboardEvent) => {
      if (!loadQoLPrefs().keyClickAudio) return;
      if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
        ambientAudio.playKeyClick();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    const eyeInterval = window.setInterval(() => {
      if (loadQoLPrefs().eyeStrainReminder) {
        showToast('20-20-20 Eye Break: look 20 ft away for 20 seconds');
      }
    }, 20 * 60 * 1000);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.clearInterval(eyeInterval);
    };
  }, [showToast]);

  const allVaultTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const n of notes) {
      for (const t of extractNoteTags(n.content)) {
        counts.set(t, (counts.get(t) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([tag]) => tag);
  }, [notes]);

  const groupedNotes = useMemo(() => {
    const filtered = notes.filter((n) => {
      if (sidebarFilter === 'math' && !/\$[^$]+\$/.test(n.content)) return false;
      if (sidebarFilter === 'tasks' && !/-\s+\[\s\]/.test(n.content)) return false;
      if (sidebarTag && !extractNoteTags(n.content).includes(sidebarTag)) return false;
      return true;
    });
    const sorted = [...filtered].sort((a, b) => {
      if (sidebarSort === 'alpha') return a.title.localeCompare(b.title);
      if (sidebarSort === 'words') {
        const wa = a.content.trim() ? a.content.trim().split(/\s+/).length : 0;
        const wb = b.content.trim() ? b.content.trim().split(/\s+/).length : 0;
        return wb - wa;
      }
      return 0;
    });

    const map = new Map<string, typeof notes>();
    if (sidebarFilter === 'all' && !sidebarTag) {
      customFolders.forEach((f) => {
        if (!map.has(f)) map.set(f, []);
      });
    }
    sorted.forEach((n) => {
      const list = map.get(n.folder) || [];
      list.push(n);
      map.set(n.folder, list);
    });
    return Array.from(map.entries());
  }, [notes, customFolders, sidebarFilter, sidebarTag, sidebarSort]);

  const modeTitle: Record<WorkspaceMode, string> = {
    editor: activeNote ? `${activeNote.folder} / ${activeNote.title}` : 'Notebook',
    graph: 'Knowledge Graph & Mind Map',
    audio: 'Lecture Audio Intelligence',
    practice: 'Practice Session (On-Demand)',
    planner: 'Course & Exam Study Planner',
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
                  onClick={() => {
                    setCreatingFolder((v) => !v);
                    setNewFolderDraft('');
                  }}
                  title="New Class Folder"
                  className="btn-quiet p-1.5 rounded-[6px] text-[var(--muted)] hover:text-[var(--fg)] hover:bg-[var(--surface)]"
                >
                  <FolderPlus className="w-4 h-4" />
                </button>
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
                { id: 'planner' as WorkspaceMode, label: 'Study Planner', icon: <Calendar className="w-4 h-4" /> },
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

            {/* Scrollable Vault Notes Tree with Pinned Section + Class Folder CRUD */}
            <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
              {creatingFolder && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (newFolderDraft.trim()) {
                      void createFolder(newFolderDraft.trim());
                    }
                    setCreatingFolder(false);
                    setNewFolderDraft('');
                  }}
                  className="px-1"
                >
                  <input
                    value={newFolderDraft}
                    onChange={(e) => setNewFolderDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') setCreatingFolder(false);
                    }}
                    placeholder="Class folder (e.g. MATH 240)"
                    autoFocus
                    className="w-full h-7 px-2 rounded-[6px] border border-[var(--accent)] bg-[var(--bg)] text-[12px] text-[var(--fg)] placeholder:text-[var(--meta)] outline-none"
                  />
                </form>
              )}
              {pinnedNoteIds.length > 0 && (
                <div className="space-y-0.5">
                  <div className="px-2.5 pb-1 text-[11px] uppercase tracking-[0.06em] text-[var(--meta)] fw-510 flex items-center gap-1.5">
                    <Pin className="w-3 h-3" />
                    <span>Pinned</span>
                  </div>
                  {pinnedNoteIds
                    .map((pid) => notes.find((n) => n.id === pid))
                    .filter((n): n is NonNullable<typeof n> => Boolean(n))
                    .map((note) => {
                      const active = note.id === activeNoteId && mode === 'editor';
                      return (
                        <button
                          key={`pin-${note.id}`}
                          onClick={() => setActiveNote(note.id)}
                          className={`btn-quiet w-full h-8 px-2.5 rounded-[7px] text-left truncate text-[13px] ${
                            active
                              ? 'bg-[var(--surface-elevated)] text-[var(--fg)] fw-510'
                              : 'text-[var(--fg-2)] opacity-80 hover:opacity-100 hover:bg-[var(--surface)]'
                          }`}
                        >
                          {note.title}
                        </button>
                      );
                    })}
                </div>
              )}

              {/* Quick Sidebar Filter, Sort & #Tag Chips */}
              <div className="px-2 pb-1.5 space-y-1.5">
                <div className="flex items-center justify-between gap-1 text-[10.5px]">
                  <div className="flex items-center gap-1">
                    {(
                      [
                        { id: 'all', label: 'All' },
                        { id: 'math', label: 'Math' },
                        { id: 'tasks', label: 'Tasks' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setSidebarFilter(f.id)}
                        className={`px-1.5 py-0.5 rounded-[4px] cursor-pointer ${
                          sidebarFilter === f.id
                            ? 'bg-[var(--surface-elevated)] text-[var(--fg)] fw-510'
                            : 'text-[var(--meta)] hover:text-[var(--fg)]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                  <select
                    value={sidebarSort}
                    onChange={(e) => setSidebarSort(e.target.value as 'default' | 'alpha' | 'words')}
                    title="Sort sidebar notes"
                    className="bg-transparent text-[10px] text-[var(--meta)] hover:text-[var(--fg)] outline-none cursor-pointer"
                  >
                    <option value="default">Default</option>
                    <option value="alpha">A–Z</option>
                    <option value="words">Words</option>
                  </select>
                </div>
                {allVaultTags.length > 0 && (
                  <div className="flex items-center gap-1 flex-wrap">
                    {allVaultTags.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setSidebarTag((prev) => (prev === tag ? null : tag))}
                        className={`px-1.5 py-0.5 rounded-[4px] mono text-[9.5px] cursor-pointer ${
                          sidebarTag === tag
                            ? 'bg-[var(--accent)] text-[var(--accent-on)] fw-510'
                            : 'bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--fg)]'
                        }`}
                      >
                        #{tag}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {groupedNotes.map(([folder, items]) => (
                <div key={folder} className="space-y-0.5">
                  <div className="group/folder flex items-center justify-between px-2.5 pb-1">
                    <span className="text-[11px] uppercase tracking-[0.06em] text-[var(--meta)] fw-510 truncate">
                      {folder}
                    </span>
                    <button
                      onClick={() => createNewNote('Untitled Note', folder)}
                      title={`New note in ${folder}`}
                      className="opacity-0 group-hover/folder:opacity-100 transition-opacity p-0.5 rounded text-[var(--meta)] hover:text-[var(--fg)] hover:bg-[var(--surface)]"
                    >
                      <FilePlus className="w-3 h-3" />
                    </button>
                  </div>
                  {items.length === 0 && (
                    <div className="px-2.5 py-1 text-[11.5px] text-[var(--meta)] italic">
                      Empty folder
                    </div>
                  )}
                  {items.map((note) => {
                    const active = note.id === activeNoteId && mode === 'editor';
                    const isPinned = pinnedNoteIds.includes(note.id);
                    const isRenaming = renamingId === note.id;
                    const isMoving = movingNoteId === note.id;

                    if (isMoving) {
                      return (
                        <div key={note.id} className="px-1 py-0.5">
                          <select
                            autoFocus
                            defaultValue={note.folder}
                            onChange={(e) => {
                              void moveNoteToFolder(note.id, e.target.value);
                              setMovingNoteId(null);
                            }}
                            onBlur={() => setMovingNoteId(null)}
                            className="w-full h-7 px-2 rounded-[6px] border border-[var(--accent)] bg-[var(--bg)] text-[12px] text-[var(--fg)] outline-none"
                          >
                            {groupedNotes.map(([f]) => (
                              <option key={f} value={f}>
                                Move → {f}
                              </option>
                            ))}
                          </select>
                        </div>
                      );
                    }

                    if (isRenaming) {
                      return (
                        <form
                          key={note.id}
                          onSubmit={(e) => {
                            e.preventDefault();
                            void renameNote(note.id, renameDraft);
                            setRenamingId(null);
                          }}
                          className="px-1 py-0.5"
                        >
                          <input
                            value={renameDraft}
                            onChange={(e) => setRenameDraft(e.target.value)}
                            onBlur={() => {
                              void renameNote(note.id, renameDraft);
                              setRenamingId(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Escape') setRenamingId(null);
                            }}
                            autoFocus
                            className="w-full h-7 px-2 rounded-[6px] border border-[var(--accent)] bg-[var(--bg)] text-[12.5px] text-[var(--fg)] outline-none"
                          />
                        </form>
                      );
                    }

                    return (
                      <div
                        key={note.id}
                        className={`group flex items-center rounded-[7px] pr-1 ${
                          active
                            ? 'bg-[var(--surface-elevated)] text-[var(--fg)] fw-510'
                            : 'text-[var(--fg-2)] opacity-80 hover:opacity-100 hover:bg-[var(--surface)]'
                        }`}
                      >
                        <button
                          onClick={() => setActiveNote(note.id)}
                          onDoubleClick={() => {
                            setRenamingId(note.id);
                            setRenameDraft(note.title);
                          }}
                          className="btn-quiet flex-1 min-w-0 h-8 px-2.5 text-left truncate text-[13px]"
                        >
                          {note.title}
                        </button>
                        <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              togglePinNote(note.id);
                            }}
                            title={isPinned ? 'Unpin' : 'Pin note'}
                            className="p-1 rounded hover:bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--fg)]"
                          >
                            <Pin className={`w-3 h-3 ${isPinned ? 'text-[var(--accent)]' : ''}`} />
                          </button>
                          {groupedNotes.length > 1 && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setMovingNoteId(note.id);
                              }}
                              title="Move to class folder"
                              className="p-1 rounded hover:bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--fg)]"
                            >
                              <FolderOpen className="w-3 h-3" />
                            </button>
                          )}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setRenamingId(note.id);
                              setRenameDraft(note.title);
                            }}
                            title="Rename note"
                            className="p-1 rounded hover:bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--fg)]"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              void deleteNote(note.id);
                            }}
                            title="Delete note"
                            className="p-1 rounded hover:bg-[var(--bg)] text-[var(--muted)] hover:text-red-400"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          {/* Clean Sidebar Footer */}
          <div className="p-3 border-t border-[var(--border-soft)] flex items-center gap-1.5">
            <button
              onClick={handleOpenVault}
              className="btn-quiet flex-1 h-8 px-2.5 rounded-[7px] border border-[var(--border)] bg-[var(--surface)] text-[12px] text-[var(--fg-2)] hover:text-[var(--fg)] flex items-center justify-center gap-1.5"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>Open Vault</span>
            </button>
            <button
              onClick={() => setShortcutsModalOpen(true)}
              title="Keyboard Shortcuts (⌘/)"
              className="btn-quiet w-8 h-8 rounded-[7px] border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--fg)] flex items-center justify-center shrink-0"
            >
              <Keyboard className="w-3.5 h-3.5" />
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
          <div className="app-no-drag flex items-center gap-1.5 min-w-0 overflow-x-auto pr-3">
            {!leftSidebarOpen && (
              <button
                onClick={toggleLeftSidebar}
                title="Open Sidebar (⌘\)"
                className="btn-quiet p-1.5 rounded-[6px] text-[var(--muted)] hover:text-[var(--fg)] hover:bg-[var(--surface)] shrink-0"
              >
                <PanelLeft className="w-4 h-4" />
              </button>
            )}
            {mode === 'editor' && !focusMode ? (
              <div className="flex items-center gap-1 min-w-0">
                {openTabIds.map((tabId) => {
                  const tabNote = notes.find((n) => n.id === tabId);
                  if (!tabNote) return null;
                  const active = tabId === activeNoteId;
                  return (
                    <div
                      key={tabId}
                      className={`group flex items-center gap-1 h-7 pl-2.5 pr-1.5 rounded-[6px] border text-[12px] max-w-[180px] shrink-0 transition-colors ${
                        active
                          ? 'bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--fg)] fw-510'
                          : 'bg-transparent border-transparent text-[var(--muted)] hover:bg-[var(--surface)] hover:text-[var(--fg-2)]'
                      }`}
                    >
                      <button
                        onClick={() => setActiveNote(tabId)}
                        className="truncate text-left flex-1"
                        title={tabNote.title}
                      >
                        {tabNote.title}
                      </button>
                      {openTabIds.length > 1 && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            closeTab(tabId);
                          }}
                          title="Close tab (⌘W)"
                          className="p-0.5 rounded opacity-0 group-hover:opacity-75 hover:!opacity-100 hover:bg-[var(--bg)]"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
                <button
                  onClick={() => createNewNote()}
                  title="New Note"
                  className="btn-quiet w-6 h-6 rounded-[5px] flex items-center justify-center text-[var(--muted)] hover:text-[var(--fg)] hover:bg-[var(--surface)] shrink-0"
                >
                  <FilePlus className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <span className="text-[13px] text-[var(--muted)] truncate fw-510">{modeTitle[mode]}</span>
            )}
          </div>

          <div className="app-no-drag flex items-center gap-2 shrink-0">
            {focusMode && (
              <div className="flex items-center gap-1.5 h-8 px-2.5 rounded-[7px] border border-[var(--border)] bg-[var(--surface)] text-[11.5px] mono">
                <span className="text-[var(--accent)] fw-510">
                  {String(Math.floor(focusTimerSec / 60)).padStart(2, '0')}:
                  {String(focusTimerSec % 60).padStart(2, '0')}
                </span>
                <button
                  onClick={() => setFocusTimerRunning((r) => !r)}
                  className="text-[10.5px] text-[var(--fg-2)] hover:text-[var(--fg)] px-1"
                >
                  {focusTimerRunning ? 'Pause' : 'Start'}
                </button>
                <button
                  onClick={() => {
                    setFocusTimerRunning(false);
                    setFocusTimerSec(25 * 60);
                  }}
                  className="text-[10.5px] text-[var(--meta)] hover:text-[var(--fg)]"
                >
                  Reset
                </button>
              </div>
            )}
            <button
              onClick={toggleFocusMode}
              title={focusMode ? 'Exit Focus Mode (⌘⇧F)' : 'Focus Mode (⌘⇧F)'}
              className={`btn-quiet h-8 px-2.5 rounded-[7px] border text-[12px] flex items-center gap-1.5 ${
                focusMode
                  ? 'border-[var(--accent)] bg-[var(--surface-elevated)] text-[var(--fg)] fw-510'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--fg)]'
              }`}
            >
              {focusMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              {focusMode && <span>Exit Focus</span>}
            </button>

            {/* Multi-format Export Popover (Interactive HTML / Print-Ready PDF / LaTeX .tex) */}
            <div className="relative">
              <button
                onClick={() => setExportMenuOpen((v) => !v)}
                className="btn-quiet h-8 px-3 rounded-[7px] border border-[var(--border)] bg-[var(--surface)] text-[12.5px] text-[var(--fg-2)] hover:text-[var(--fg)] flex items-center gap-1.5 fw-510"
              >
                <Share className="w-3.5 h-3.5" />
                <span>Export</span>
              </button>
              {exportMenuOpen && (
                <div className="absolute right-0 mt-2 w-[230px] z-40 shell-outer shadow-2xl">
                  <div className="shell-inner p-1.5 space-y-0.5 text-[12px]">
                    <button
                      onClick={handleExportHtml}
                      className="btn-quiet w-full px-2.5 py-2 rounded-[6px] hover:bg-[var(--surface-elevated)] text-left flex items-center gap-2 text-[var(--fg)]"
                    >
                      <Share className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                      <div>
                        <div className="fw-510">Interactive HTML</div>
                        <div className="text-[10.5px] text-[var(--meta)]">Offline sims + mind map</div>
                      </div>
                    </button>
                    <button
                      onClick={() => void handleExportPdf()}
                      className="btn-quiet w-full px-2.5 py-2 rounded-[6px] hover:bg-[var(--surface-elevated)] text-left flex items-center gap-2 text-[var(--fg)]"
                    >
                      <Printer className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                      <div>
                        <div className="fw-510">Print-Ready PDF</div>
                        <div className="text-[10.5px] text-[var(--meta)]">Clean cheat sheet / homework</div>
                      </div>
                    </button>
                    <button
                      onClick={() => void handleExportLatex()}
                      className="btn-quiet w-full px-2.5 py-2 rounded-[6px] hover:bg-[var(--surface-elevated)] text-left flex items-center gap-2 text-[var(--fg)]"
                    >
                      <FileCode className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                      <div>
                        <div className="fw-510">LaTeX (.tex)</div>
                        <div className="text-[10.5px] text-[var(--meta)]">Overleaf &amp; academic ready</div>
                      </div>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* NotebookLM-style Background Studio Jobs Pill & Popover */}
            <div className="relative">
              <button
                onClick={() => setJobsPopoverOpen(!jobsPopoverOpen)}
                title="Generate background reports & quizzes (NotebookLM Studio)"
                className={`btn-quiet h-8 px-3 rounded-[7px] border text-[12.5px] flex items-center gap-1.5 fw-510 ${
                  jobsPopoverOpen || runningStudioCount > 0
                    ? 'border-[var(--accent)] bg-[var(--surface-elevated)] text-[var(--fg)]'
                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--fg-2)] hover:text-[var(--fg)]'
                }`}
              >
                {runningStudioCount > 0 ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--accent)]" />
                ) : (
                  <Layers className="w-3.5 h-3.5 text-[var(--muted)]" />
                )}
                <span>
                  {runningStudioCount > 0
                    ? `Studio (${runningStudioCount} running)`
                    : studioJobs.length > 0
                      ? `Studio (${studioJobs.length})`
                      : 'Studio'}
                </span>
              </button>

              {jobsPopoverOpen && (
                <div className="absolute right-0 mt-2 w-[368px] z-40 shell-outer shadow-2xl">
                  <div className="flex items-center justify-between px-3 py-2 text-[12px]">
                    <span className="fw-510 text-[var(--fg)]">Background Studio</span>
                    <button
                      onClick={() => setJobsPopoverOpen(false)}
                      className="text-[var(--muted)] hover:text-[var(--fg)]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="shell-inner p-3 space-y-3">
                    {activeNote && (
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-[10.5px] uppercase tracking-[0.06em] text-[var(--meta)] fw-510 truncate">
                            Sources · {studioTargets.label.slice(0, 28)}
                          </div>
                        </div>

                        {/* Multi-source NotebookLM scope selector */}
                        <div className="grid grid-cols-3 gap-1 p-0.5 rounded-[6px] border border-[var(--border-soft)] bg-[var(--bg)] text-[10.5px]">
                          {(
                            [
                              { id: 'note', label: 'This Note' },
                              { id: 'folder', label: 'Class Folder' },
                              { id: 'vault', label: 'All Notes' },
                            ] as const
                          ).map((sc) => (
                            <button
                              key={sc.id}
                              type="button"
                              onClick={() => setStudioScope(sc.id)}
                              className={`py-1 rounded-[5px] transition-colors ${
                                studioScope === sc.id
                                  ? 'bg-[var(--surface-elevated)] text-[var(--fg)] fw-510'
                                  : 'text-[var(--muted)] hover:text-[var(--fg)]'
                              }`}
                            >
                              {sc.label}
                            </button>
                          ))}
                        </div>

                        {/* Optional NotebookLM-style custom focus prompt */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[11px]">
                            <label htmlFor="studio-custom-prompt" className="text-[var(--muted)]">
                              Custom focus <span className="text-[var(--meta)]">(optional)</span>
                            </label>
                            {studioPrompt.trim().length > 0 && (
                              <button
                                onClick={() => setStudioPrompt('')}
                                className="text-[10.5px] text-[var(--meta)] hover:text-[var(--fg)]"
                              >
                                Clear
                              </button>
                            )}
                          </div>
                          <textarea
                            id="studio-custom-prompt"
                            rows={2}
                            value={studioPrompt}
                            onChange={(e) => setStudioPrompt(e.target.value)}
                            placeholder="e.g., Focus on geometric intuition, skip long proofs, include 2 exam edge cases… (leave blank for default)"
                            className="w-full rounded-[6px] border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-[11.5px] leading-[1.45] text-[var(--fg)] placeholder:text-[var(--meta)] outline-none focus:border-[var(--accent)] resize-none"
                          />
                          <div className="flex flex-wrap gap-1">
                            {STUDIO_FOCUS_PRESETS.map((preset) => {
                              const active = studioPrompt.trim() === preset.prompt;
                              return (
                                <button
                                  key={preset.label}
                                  type="button"
                                  onClick={() =>
                                    setStudioPrompt((curr) =>
                                      curr.trim() === preset.prompt ? '' : preset.prompt
                                    )
                                  }
                                  className={`px-2 py-0.5 rounded-[5px] border text-[10.5px] transition-colors ${
                                    active
                                      ? 'border-[var(--accent)] bg-[var(--surface-elevated)] text-[var(--fg)] fw-510'
                                      : 'border-[var(--border-soft)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--fg)] hover:border-[var(--border)]'
                                  }`}
                                >
                                  {preset.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5 text-[11.5px]">
                          <button
                            onClick={() => {
                              const prompt = studioPrompt.trim() || undefined;
                              setStudioPrompt('');
                              void startBackgroundReport(
                                studioTargets.notes,
                                'report',
                                codexModel,
                                codexEffort,
                                prompt,
                                studioTargets.label
                              );
                            }}
                            className="btn-quiet px-2.5 py-2 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] hover:bg-[var(--surface-elevated)] text-left flex items-center gap-1.5 text-[var(--fg)]"
                          >
                            <FileText className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                            <span>Deep-Dive Report</span>
                          </button>
                          <button
                            onClick={() => {
                              const prompt = studioPrompt.trim() || undefined;
                              setStudioPrompt('');
                              void startBackgroundReport(
                                studioTargets.notes,
                                'study-guide',
                                codexModel,
                                codexEffort,
                                prompt,
                                studioTargets.label
                              );
                            }}
                            className="btn-quiet px-2.5 py-2 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] hover:bg-[var(--surface-elevated)] text-left flex items-center gap-1.5 text-[var(--fg)]"
                          >
                            <BookOpen className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                            <span>Study Guide</span>
                          </button>
                          <button
                            onClick={() => {
                              const prompt = studioPrompt.trim() || undefined;
                              setStudioPrompt('');
                              void startBackgroundReport(
                                studioTargets.notes,
                                'briefing',
                                codexModel,
                                codexEffort,
                                prompt,
                                studioTargets.label
                              );
                            }}
                            className="btn-quiet px-2.5 py-2 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] hover:bg-[var(--surface-elevated)] text-left flex items-center gap-1.5 text-[var(--fg)]"
                          >
                            <Layers className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                            <span>Briefing Doc</span>
                          </button>
                          <button
                            onClick={() => {
                              const prompt = studioPrompt.trim() || undefined;
                              setStudioPrompt('');
                              void startBackgroundQuiz(
                                studioTargets.notes,
                                codexModel,
                                codexEffort,
                                prompt,
                                studioTargets.label
                              );
                            }}
                            className="btn-quiet px-2.5 py-2 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] hover:bg-[var(--surface-elevated)] text-left flex items-center gap-1.5 text-[var(--fg)]"
                          >
                            <Sparkles className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                            <span>Practice Quiz</span>
                          </button>
                          <button
                            onClick={() => {
                              const prompt = studioPrompt.trim() || undefined;
                              setStudioPrompt('');
                              void startBackgroundReport(
                                studioTargets.notes,
                                'podcast',
                                codexModel,
                                codexEffort,
                                prompt,
                                studioTargets.label
                              );
                            }}
                            className="col-span-2 btn-quiet px-2.5 py-2 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] hover:bg-[var(--surface-elevated)] text-left flex items-center justify-between gap-1.5 text-[var(--fg)]"
                          >
                            <span className="flex items-center gap-1.5">
                              <Mic className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                              <span>Audio Overview (2-Host Study Podcast)</span>
                            </span>
                            <span className="mono text-[10px] text-[var(--meta)]">Listen offline</span>
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="border-t border-[var(--border-soft)] pt-2.5 space-y-1.5">
                      <div className="text-[10.5px] uppercase tracking-[0.06em] text-[var(--meta)] fw-510">
                        Recent &amp; Running Jobs ({studioJobs.length})
                      </div>
                      {studioJobs.length === 0 ? (
                        <div className="py-3 text-center text-[11.5px] text-[var(--muted)]">
                          Reports and quizzes run in the background—reopen them anytime here.
                        </div>
                      ) : (
                        <div className="max-h-56 overflow-y-auto space-y-1.5">
                          {studioJobs.map((job) => (
                            <div
                              key={job.id}
                              className="p-2 rounded-[6px] border border-[var(--border-soft)] bg-[var(--bg)] flex items-center justify-between gap-2 text-[11.5px]"
                            >
                              <button
                                disabled={job.status !== 'done'}
                                onClick={() => openJobResult(job.id)}
                                className="flex-1 min-w-0 text-left flex items-center gap-2 disabled:cursor-default"
                              >
                                {job.status === 'running' ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--accent)] shrink-0" />
                                ) : job.status === 'done' ? (
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                ) : (
                                  <X className="w-3.5 h-3.5 text-red-400 shrink-0" />
                                )}
                                <div className="min-w-0">
                                  <div className="truncate text-[var(--fg)] fw-510">{job.title}</div>
                                  {job.customPrompt && (
                                    <div
                                      className="truncate text-[10.5px] text-[var(--muted)]"
                                      title={job.customPrompt}
                                    >
                                      Focus: {job.customPrompt}
                                    </div>
                                  )}
                                  <div className="mono text-[10px] text-[var(--meta)]">
                                    {job.status === 'running'
                                      ? 'Running in background…'
                                      : job.status === 'done'
                                        ? `Ready · Click to open${job.elapsedMs ? ` (${(job.elapsedMs / 1000).toFixed(1)}s)` : ''}`
                                        : job.error || 'Failed'}
                                  </div>
                                </div>
                              </button>
                              <button
                                onClick={() => removeJob(job.id)}
                                title="Dismiss job"
                                className="p-1 text-[var(--muted)] hover:text-[var(--fg)] shrink-0"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={toggleRightSidebar}
              className={`btn-quiet h-8 px-3 rounded-[7px] border text-[12.5px] flex items-center gap-1.5 fw-510 ${
                rightSidebarOpen || codexStreamingInBackground
                  ? 'border-[var(--accent)] bg-[var(--surface-elevated)] text-[var(--fg)]'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--fg-2)] hover:text-[var(--fg)]'
              }`}
            >
              {codexStreamingInBackground ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--accent)]" />
              ) : (
                <Sparkles
                  className="w-3.5 h-3.5"
                  style={{ color: codexConnected ? 'var(--accent)' : 'var(--muted)' }}
                />
              )}
              <span>{codexStreamingInBackground && !rightSidebarOpen ? 'Codex (Live)' : 'Codex'}</span>
              <span className="kbd ml-0.5">⌘L</span>
            </button>
          </div>
        </header>

        {/* Workspace Stage + Optional Right Drawer */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          <main className="flex-1 min-w-0 h-full overflow-hidden">
            <ErrorBoundary key={`${mode}-${activeNoteId || ''}`} scope={modeTitle[mode]}>
              <Suspense fallback={<div className="h-full w-full bg-[var(--bg)]" />}>
                {mode === 'editor' && <EditorView onExportHtml={handleExportHtml} />}
                {mode === 'graph' && <GraphView />}
                {mode === 'audio' && <AudioView />}
                {mode === 'practice' && <PracticeView />}
                {mode === 'planner' && <StudyPlannerView />}
                {mode === 'settings' && <SettingsView />}
              </Suspense>
            </ErrorBoundary>
          </main>

          {/* Keep RightSidebar mounted once opened so closing ⌘L never drops live Codex streams */}
          {hasMountedRightSidebar && (
            <div className={rightSidebarOpen ? 'flex shrink-0 h-full' : 'hidden'}>
              <ErrorBoundary scope="Inspector & AI Drawer">
                <Suspense
                  fallback={
                    <div className="w-[340px] shrink-0 border-l border-[var(--border)] bg-[var(--rail)]" />
                  }
                >
                  <RightSidebar />
                </Suspense>
              </ErrorBoundary>
            </div>
          )}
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
      <OnboardingModal onOpenVault={handleOpenVault} />
    </div>
  );
};
