import { create } from 'zustand';
import { SAMPLE_NOTES, type NoteItem } from '../data/sampleVault';
import { THEMES, applyThemeTokens, type ThemeDefinition } from '../lib/themes';
import { applyThemeCustomizations } from '../lib/themeCustomizer';
import { clearDraftSnapshot, recordDraftSnapshot } from '../lib/draftJournal';

export type WorkspaceMode = 'editor' | 'graph' | 'audio' | 'practice' | 'planner' | 'settings';
export type RightPanelTab = 'codex' | 'inspector';
export type ReasoningEffort = 'auto' | 'low' | 'medium' | 'high' | 'xhigh';
export type AiProviderKind = 'codex' | 'ollama' | 'api';

export interface AiProviderConfig {
  provider: AiProviderKind;
  apiBaseUrl: string;
  apiKey: string;
  apiModel: string;
}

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

const STORAGE_KEY = 'mushin.workspace.v1';

interface PersistedWorkspace {
  vaultName?: string;
  vaultPath?: string | null;
  customFolders?: string[];
  themeId?: string;
  useSerifHeadings?: boolean;
  accentOverride?: string | null;
  editorFontSize?: number;
  editorMaxWidth?: number;
  customCss?: string;
  codexModel?: string;
  codexEffort?: ReasoningEffort;
  aiProvider?: AiProviderKind;
  apiBaseUrl?: string;
  apiKey?: string;
  apiModel?: string;
  onboardingCompleted?: boolean;
  pinnedNoteIds?: string[];
  notes?: NoteItem[];
  activeNoteId?: string;
  openTabIds?: string[];
}

function loadPersisted(): PersistedWorkspace {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as PersistedWorkspace;
  } catch {
    return {};
  }
}

function savePersisted(data: PersistedWorkspace) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

const persisted = loadPersisted();
const initialNotes =
  Array.isArray(persisted.notes) && persisted.notes.length > 0 ? persisted.notes : SAMPLE_NOTES;
const initialActiveId =
  persisted.activeNoteId && initialNotes.some((n) => n.id === persisted.activeNoteId)
    ? persisted.activeNoteId
    : initialNotes[0].id;
const initialTabs =
  Array.isArray(persisted.openTabIds) && persisted.openTabIds.length > 0
    ? persisted.openTabIds.filter((id) => initialNotes.some((n) => n.id === id))
    : [initialActiveId];
if (!initialTabs.includes(initialActiveId)) {
  initialTabs.unshift(initialActiveId);
}

interface WorkspaceState {
  vaultName: string;
  vaultPath: string | null;
  customFolders: string[];
  notes: NoteItem[];
  activeNoteId: string;
  openTabIds: string[];
  pinnedNoteIds: string[];
  mode: WorkspaceMode;
  themeId: string;
  useSerifHeadings: boolean;
  accentOverride: string | null;
  editorFontSize: number;
  editorMaxWidth: number;
  customCss: string;
  leftSidebarOpen: boolean;
  rightSidebarOpen: boolean;
  focusMode: boolean;
  rightTab: RightPanelTab;
  selectedConceptId: string;
  commandPaletteOpen: boolean;
  shortcutsModalOpen: boolean;
  quickCaptureOpen: boolean;
  onboardingCompleted: boolean;
  onboardingOpen: boolean;
  codexConnected: boolean;
  codexVersion: string;
  codexModel: string;
  codexEffort: ReasoningEffort;
  aiProvider: AiProviderKind;
  apiBaseUrl: string;
  apiKey: string;
  apiModel: string;
  codexModalOpen: boolean;
  codexPlan: string;
  toastMessage: string | null;

  setMode: (mode: WorkspaceMode) => void;
  setActiveNote: (id: string) => void;
  closeTab: (id: string) => void;
  togglePinNote: (id: string) => void;
  updateNoteContent: (id: string, content: string) => void;
  renameNote: (id: string, newTitle: string) => Promise<void>;
  deleteNote: (id: string) => Promise<void>;
  duplicateNote: (id: string) => void;
  createNewNote: (title?: string, folder?: string, content?: string) => void;
  createFolder: (folderName: string) => Promise<void>;
  moveNoteToFolder: (noteId: string, targetFolder: string) => Promise<void>;
  loadLocalVault: (name: string, folderPath: string, notes: NoteItem[]) => void;
  setTheme: (id: string) => void;
  toggleSerifHeadings: () => void;
  setAccentOverride: (hex: string | null) => void;
  setEditorFontSize: (size: number) => void;
  setEditorMaxWidth: (width: number) => void;
  setCustomCss: (css: string) => void;
  toggleLeftSidebar: () => void;
  toggleRightSidebar: () => void;
  toggleFocusMode: () => void;
  setRightTab: (tab: RightPanelTab) => void;
  setSelectedConcept: (id: string) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setShortcutsModalOpen: (open: boolean) => void;
  setQuickCaptureOpen: (open: boolean) => void;
  setOnboardingOpen: (open: boolean) => void;
  completeOnboarding: () => void;
  setCodexModalOpen: (open: boolean) => void;
  setCodexRuntime: (available: boolean, version: string) => void;
  setCodexModel: (model: string) => void;
  setCodexEffort: (effort: ReasoningEffort) => void;
  setAiConfig: (partial: Partial<AiProviderConfig>) => void;
  connectCodex: (plan: string) => void;
  disconnectCodex: () => void;
  showToast: (msg: string) => void;
}

function persistSnapshot(state: WorkspaceState) {
  savePersisted({
    vaultName: state.vaultName,
    vaultPath: state.vaultPath,
    customFolders: state.customFolders,
    themeId: state.themeId,
    useSerifHeadings: state.useSerifHeadings,
    accentOverride: state.accentOverride,
    editorFontSize: state.editorFontSize,
    editorMaxWidth: state.editorMaxWidth,
    customCss: state.customCss,
    codexModel: state.codexModel,
    codexEffort: state.codexEffort,
    aiProvider: state.aiProvider,
    apiBaseUrl: state.apiBaseUrl,
    apiKey: state.apiKey,
    apiModel: state.apiModel,
    onboardingCompleted: state.onboardingCompleted,
    pinnedNoteIds: state.pinnedNoteIds,
    notes: state.vaultPath ? undefined : state.notes,
    activeNoteId: state.vaultPath ? undefined : state.activeNoteId,
    openTabIds: state.vaultPath ? undefined : state.openTabIds,
  });
}

function syncThemeToDom(state: WorkspaceState) {
  const found: ThemeDefinition = THEMES.find((t) => t.id === state.themeId) || THEMES[0];
  applyThemeTokens(found);
  applyThemeCustomizations(found, {
    accentOverride: state.accentOverride,
    editorFontSize: state.editorFontSize,
    editorMaxWidth: state.editorMaxWidth,
    customCss: state.customCss,
  });
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  vaultName: persisted.vaultName || 'MIT-STEM Vault',
  vaultPath: persisted.vaultPath ?? null,
  customFolders: Array.isArray(persisted.customFolders) ? persisted.customFolders : [],
  notes: initialNotes,
  activeNoteId: initialActiveId,
  openTabIds: initialTabs,
  pinnedNoteIds: Array.isArray(persisted.pinnedNoteIds) ? persisted.pinnedNoteIds : [initialNotes[0].id],
  mode: 'editor',
  themeId: persisted.themeId && THEMES.some((t) => t.id === persisted.themeId) ? persisted.themeId : 'apple-dark',
  useSerifHeadings: persisted.useSerifHeadings ?? true,
  accentOverride: persisted.accentOverride ?? null,
  editorFontSize: persisted.editorFontSize ?? 15,
  editorMaxWidth: persisted.editorMaxWidth ?? 720,
  customCss: persisted.customCss ?? '',
  leftSidebarOpen: true,
  rightSidebarOpen: false,
  focusMode: false,
  rightTab: 'codex',
  selectedConceptId: 'svd',
  commandPaletteOpen: false,
  shortcutsModalOpen: false,
  quickCaptureOpen: false,
  onboardingCompleted: persisted.onboardingCompleted ?? false,
  onboardingOpen: !(persisted.onboardingCompleted ?? false),
  codexConnected: true,
  codexVersion: '',
  codexModel: persisted.codexModel || 'gpt-5.4',
  codexEffort: persisted.codexEffort || 'auto',
  aiProvider: persisted.aiProvider || 'codex',
  apiBaseUrl: persisted.apiBaseUrl || 'https://api.openai.com/v1',
  apiKey: persisted.apiKey || '',
  apiModel: persisted.apiModel || 'gpt-4o-mini',
  codexModalOpen: false,
  codexPlan: 'ChatGPT Subscription',
  toastMessage: null,

  setMode: (mode) => set({ mode }),
  setActiveNote: (id) => {
    set((state) => {
      const openTabIds = state.openTabIds.includes(id)
        ? state.openTabIds
        : [...state.openTabIds.slice(-7), id];
      return { activeNoteId: id, openTabIds, mode: 'editor' };
    });
    persistSnapshot(get());
  },
  closeTab: (id) => {
    set((state) => {
      if (state.openTabIds.length <= 1) return state;
      const idx = state.openTabIds.indexOf(id);
      const nextTabs = state.openTabIds.filter((t) => t !== id);
      const nextActive =
        state.activeNoteId === id
          ? nextTabs[Math.max(0, idx - 1)] || nextTabs[0]
          : state.activeNoteId;
      return { openTabIds: nextTabs, activeNoteId: nextActive };
    });
    persistSnapshot(get());
  },
  togglePinNote: (id) => {
    set((state) => {
      const exists = state.pinnedNoteIds.includes(id);
      const pinnedNoteIds = exists
        ? state.pinnedNoteIds.filter((p) => p !== id)
        : [id, ...state.pinnedNoteIds];
      return { pinnedNoteIds };
    });
    persistSnapshot(get());
  },
  updateNoteContent: (id, content) => {
    set((state) => ({
      notes: state.notes.map((n) => (n.id === id ? { ...n, content, updatedAt: 'Just now' } : n)),
    }));
    const state = get();
    const note = state.notes.find((n) => n.id === id);
    if (note?.filePath && window.mushin) {
      recordDraftSnapshot(id, note.title, content);
      window.mushin
        .writeNoteFile(note.filePath, content)
        .then((res) => {
          if (res?.ok !== false) clearDraftSnapshot(id);
        })
        .catch(() => {});
    } else {
      persistSnapshot(state);
    }
  },
  renameNote: async (id, newTitle) => {
    const trimmed = newTitle.trim();
    if (!trimmed) return;
    const state = get();
    const note = state.notes.find((n) => n.id === id);
    if (!note) return;

    let nextFilePath = note.filePath;
    let finalTitle = trimmed;

    if (note.filePath && window.mushin?.renameNoteFile) {
      const res = await window.mushin.renameNoteFile(note.filePath, trimmed);
      if (!res.ok) {
        get().showToast(res.error || 'Could not rename file on disk');
        return;
      }
      nextFilePath = res.filePath || note.filePath;
      finalTitle = res.title || trimmed;
    }

    set((s) => ({
      notes: s.notes.map((n) =>
        n.id === id ? { ...n, title: finalTitle, filePath: nextFilePath, updatedAt: 'Just now' } : n
      ),
    }));
    persistSnapshot(get());
    get().showToast(`Renamed to "${finalTitle}"`);
  },
  deleteNote: async (id) => {
    const state = get();
    if (state.notes.length <= 1) {
      get().showToast('Cannot delete the last remaining note');
      return;
    }
    const note = state.notes.find((n) => n.id === id);
    if (note?.filePath && window.mushin?.deleteNoteFile) {
      await window.mushin.deleteNoteFile(note.filePath).catch(() => {});
    }
    set((s) => {
      const nextNotes = s.notes.filter((n) => n.id !== id);
      const nextTabs = s.openTabIds.filter((t) => t !== id);
      const nextActive =
        s.activeNoteId === id ? nextTabs[0] || nextNotes[0].id : s.activeNoteId;
      const ensuredTabs = nextTabs.length > 0 ? nextTabs : [nextActive];
      return {
        notes: nextNotes,
        openTabIds: ensuredTabs,
        activeNoteId: nextActive,
        pinnedNoteIds: s.pinnedNoteIds.filter((p) => p !== id),
      };
    });
    persistSnapshot(get());
    get().showToast('Deleted note');
  },
  duplicateNote: (id) => {
    const note = get().notes.find((n) => n.id === id);
    if (!note) return;
    get().createNewNote(`${note.title} (Copy)`, note.folder, note.content);
  },
  createNewNote: (
    title = 'Untitled Note',
    folder = 'Inbox',
    content = '# Untitled Note\n\nTry typing `x^2+4`, `sqrt(x+1)`, or `/plot` for an interactive function plotter. Press **⌘M** on any math phrase for AI interpretation.'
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
    const vaultPath = get().vaultPath;
    set((state) => ({
      notes: [newNote, ...state.notes],
      activeNoteId: id,
      openTabIds: [...state.openTabIds.slice(-7), id],
      mode: 'editor',
    }));

    if (vaultPath && window.mushin?.createNoteFile) {
      window.mushin.createNoteFile(vaultPath, folder, title, content).then((res) => {
        if (res.ok && res.filePath) {
          set((s) => ({
            notes: s.notes.map((n) =>
              n.id === id ? { ...n, filePath: res.filePath, title: res.title || n.title } : n
            ),
          }));
        }
      });
    } else {
      persistSnapshot(get());
    }
  },
  createFolder: async (folderName) => {
    const trimmed = folderName.trim();
    if (!trimmed) return;
    const vaultPath = get().vaultPath;
    let finalName = trimmed;
    if (vaultPath && window.mushin?.createVaultFolder) {
      const res = await window.mushin.createVaultFolder(vaultPath, trimmed);
      if (res.ok && res.folder) finalName = res.folder;
    }
    set((s) => ({
      customFolders: s.customFolders.includes(finalName)
        ? s.customFolders
        : [...s.customFolders, finalName],
    }));
    persistSnapshot(get());
    get().showToast(`Created class folder "${finalName}"`);
  },
  moveNoteToFolder: async (noteId, targetFolder) => {
    const state = get();
    const note = state.notes.find((n) => n.id === noteId);
    if (!note || note.folder === targetFolder) return;
    let nextFilePath = note.filePath;
    if (state.vaultPath && note.filePath && window.mushin?.moveNoteFile) {
      const res = await window.mushin.moveNoteFile(state.vaultPath, note.filePath, targetFolder);
      if (!res.ok) {
        get().showToast(res.error || 'Could not move note on disk');
        return;
      }
      nextFilePath = res.filePath || note.filePath;
    }
    set((s) => ({
      notes: s.notes.map((n) =>
        n.id === noteId ? { ...n, folder: targetFolder, filePath: nextFilePath, updatedAt: 'Just now' } : n
      ),
    }));
    persistSnapshot(get());
    get().showToast(`Moved "${note.title}" → ${targetFolder}`);
  },
  loadLocalVault: (name, folderPath, notes) => {
    if (notes.length === 0) return;
    set({
      vaultName: name,
      vaultPath: folderPath,
      notes,
      activeNoteId: notes[0].id,
      openTabIds: [notes[0].id],
      mode: 'editor',
    });
    persistSnapshot(get());
  },
  setTheme: (id) => {
    const found: ThemeDefinition = THEMES.find((t) => t.id === id) || THEMES[0];
    set({ themeId: found.id });
    syncThemeToDom(get());
    persistSnapshot(get());
  },
  toggleSerifHeadings: () => {
    set((s) => ({ useSerifHeadings: !s.useSerifHeadings }));
    persistSnapshot(get());
  },
  setAccentOverride: (accentOverride) => {
    set({ accentOverride });
    syncThemeToDom(get());
    persistSnapshot(get());
  },
  setEditorFontSize: (editorFontSize) => {
    set({ editorFontSize });
    syncThemeToDom(get());
    persistSnapshot(get());
  },
  setEditorMaxWidth: (editorMaxWidth) => {
    set({ editorMaxWidth });
    syncThemeToDom(get());
    persistSnapshot(get());
  },
  setCustomCss: (customCss) => {
    set({ customCss });
    syncThemeToDom(get());
    persistSnapshot(get());
  },
  toggleLeftSidebar: () => set((s) => ({ leftSidebarOpen: !s.leftSidebarOpen, focusMode: false })),
  toggleRightSidebar: () => set((s) => ({ rightSidebarOpen: !s.rightSidebarOpen, focusMode: false })),
  toggleFocusMode: () =>
    set((s) => {
      const next = !s.focusMode;
      return {
        focusMode: next,
        leftSidebarOpen: !next,
        rightSidebarOpen: false,
      };
    }),
  setRightTab: (tab) => set({ rightTab: tab, rightSidebarOpen: true, focusMode: false }),
  setSelectedConcept: (id) => set({ selectedConceptId: id }),
  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
  setShortcutsModalOpen: (open) => set({ shortcutsModalOpen: open }),
  setQuickCaptureOpen: (open) => set({ quickCaptureOpen: open }),
  setOnboardingOpen: (open) => set({ onboardingOpen: open }),
  completeOnboarding: () => {
    set({ onboardingCompleted: true, onboardingOpen: false });
    persistSnapshot(get());
  },
  setCodexModalOpen: (open) => set({ codexModalOpen: open }),
  setCodexRuntime: (available, version) =>
    set({ codexConnected: available, codexVersion: version }),
  setCodexModel: (codexModel) => {
    set({ codexModel });
    persistSnapshot(get());
  },
  setCodexEffort: (codexEffort) => {
    set({ codexEffort });
    persistSnapshot(get());
  },
  setAiConfig: (partial) => {
    set((s) => ({
      aiProvider: partial.provider ?? s.aiProvider,
      apiBaseUrl: partial.apiBaseUrl ?? s.apiBaseUrl,
      apiKey: partial.apiKey ?? s.apiKey,
      apiModel: partial.apiModel ?? s.apiModel,
    }));
    persistSnapshot(get());
  },
  connectCodex: (plan) => set({ codexConnected: true, codexPlan: plan, codexModalOpen: false }),
  disconnectCodex: () => set({ codexConnected: false, codexModalOpen: false }),
  showToast: (msg) => {
    set({ toastMessage: msg });
    setTimeout(() => {
      if (get().toastMessage === msg) set({ toastMessage: null });
    }, 2800);
  },
}));
