import { create } from 'zustand';
import { SAMPLE_NOTES, type NoteItem } from '../data/sampleVault';
import { THEMES, applyThemeTokens, type ThemeDefinition } from '../lib/themes';

export type WorkspaceMode = 'editor' | 'graph' | 'audio' | 'practice' | 'settings';
export type RightPanelTab = 'codex' | 'inspector';
export type ReasoningEffort = 'auto' | 'low' | 'medium' | 'high' | 'xhigh';

export const CODEX_MODELS = [
  { id: 'gpt-5.4', label: 'GPT-5.4' },
  { id: 'gpt-5.3-codex', label: 'GPT-5.3 Codex' },
  { id: 'gpt-5.2-codex', label: 'GPT-5.2 Codex' },
  { id: 'gpt-5-mini', label: 'GPT-5 Mini' },
  { id: 'o4-mini', label: 'o4-mini' },
];

export const REASONING_EFFORTS: Array<{ id: ReasoningEffort; label: string }> = [
  { id: 'auto', label: 'Auto (Fast)' },
  { id: 'low', label: 'Low' },
  { id: 'medium', label: 'Medium' },
  { id: 'high', label: 'High' },
  { id: 'xhigh', label: 'Extra High' },
];

interface WorkspaceState {
  vaultName: string;
  vaultPath: string | null;
  notes: NoteItem[];
  activeNoteId: string;
  mode: WorkspaceMode;
  themeId: string;
  useSerifHeadings: boolean;
  leftSidebarOpen: boolean;
  rightSidebarOpen: boolean;
  rightTab: RightPanelTab;
  selectedConceptId: string;
  commandPaletteOpen: boolean;
  codexConnected: boolean;
  codexVersion: string;
  codexModel: string;
  codexEffort: ReasoningEffort;
  codexModalOpen: boolean;
  codexPlan: string;
  toastMessage: string | null;

  setMode: (mode: WorkspaceMode) => void;
  setActiveNote: (id: string) => void;
  updateNoteContent: (id: string, content: string) => void;
  createNewNote: (title?: string, folder?: string, content?: string) => void;
  loadLocalVault: (name: string, folderPath: string, notes: NoteItem[]) => void;
  setTheme: (id: string) => void;
  toggleSerifHeadings: () => void;
  toggleLeftSidebar: () => void;
  toggleRightSidebar: () => void;
  setRightTab: (tab: RightPanelTab) => void;
  setSelectedConcept: (id: string) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setCodexModalOpen: (open: boolean) => void;
  setCodexRuntime: (available: boolean, version: string) => void;
  setCodexModel: (model: string) => void;
  setCodexEffort: (effort: ReasoningEffort) => void;
  connectCodex: (plan: string) => void;
  disconnectCodex: () => void;
  showToast: (msg: string) => void;
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  vaultName: 'MIT-STEM Vault',
  vaultPath: null,
  notes: SAMPLE_NOTES,
  activeNoteId: SAMPLE_NOTES[0].id,
  mode: 'editor',
  themeId: 'linear',
  useSerifHeadings: true,
  leftSidebarOpen: true,
  rightSidebarOpen: false,
  rightTab: 'codex',
  selectedConceptId: 'svd',
  commandPaletteOpen: false,
  codexConnected: true,
  codexVersion: '',
  codexModel: 'gpt-5.4',
  codexEffort: 'auto',
  codexModalOpen: false,
  codexPlan: 'ChatGPT Subscription',
  toastMessage: null,

  setMode: (mode) => set({ mode }),
  setActiveNote: (id) => set({ activeNoteId: id, mode: 'editor' }),
  updateNoteContent: (id, content) => {
    set((state) => ({
      notes: state.notes.map((n) => (n.id === id ? { ...n, content, updatedAt: 'Just now' } : n)),
    }));
    const note = get().notes.find((n) => n.id === id);
    if (note?.filePath && window.mushin) {
      window.mushin.writeNoteFile(note.filePath, content).catch(() => {});
    }
  },
  createNewNote: (
    title = 'Untitled Note',
    folder = 'Inbox',
    content = '# Untitled Note\n\nTry typing x^2+4, sqrt(x+1), or 1/2 — a live math preview will pop up above your text. Press Space to accept, or ↓ to switch to x^(2+4).'
  ) => {
    const id = `note-${Date.now()}`;
    const newNote: NoteItem = {
      id,
      title,
      folder,
      updatedAt: 'Just now',
      content,
      backlinks: [],
    };
    set((state) => ({
      notes: [newNote, ...state.notes],
      activeNoteId: id,
      mode: 'editor',
    }));
  },
  loadLocalVault: (name, folderPath, notes) => {
    if (notes.length === 0) return;
    set({
      vaultName: name,
      vaultPath: folderPath,
      notes,
      activeNoteId: notes[0].id,
      mode: 'editor',
    });
  },
  setTheme: (id) => {
    const found: ThemeDefinition = THEMES.find((t) => t.id === id) || THEMES[0];
    applyThemeTokens(found);
    set({ themeId: found.id });
  },
  toggleSerifHeadings: () => set((s) => ({ useSerifHeadings: !s.useSerifHeadings })),
  toggleLeftSidebar: () => set((s) => ({ leftSidebarOpen: !s.leftSidebarOpen })),
  toggleRightSidebar: () => set((s) => ({ rightSidebarOpen: !s.rightSidebarOpen })),
  setRightTab: (tab) => set({ rightTab: tab, rightSidebarOpen: true }),
  setSelectedConcept: (id) => set({ selectedConceptId: id }),
  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
  setCodexModalOpen: (open) => set({ codexModalOpen: open }),
  setCodexRuntime: (available, version) =>
    set({ codexConnected: available, codexVersion: version }),
  setCodexModel: (codexModel) => set({ codexModel }),
  setCodexEffort: (codexEffort) => set({ codexEffort }),
  connectCodex: (plan) => set({ codexConnected: true, codexPlan: plan, codexModalOpen: false }),
  disconnectCodex: () => set({ codexConnected: false, codexModalOpen: false }),
  showToast: (msg) => {
    set({ toastMessage: msg });
    setTimeout(() => {
      if (get().toastMessage === msg) set({ toastMessage: null });
    }, 2800);
  },
}));
