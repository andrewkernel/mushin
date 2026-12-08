import { create } from 'zustand';
import type { NoteItem } from '../data/sampleVault';
import { useWorkspaceStore, type ReasoningEffort } from '../store/useWorkspaceStore';
import { getCodexBridge, usePracticeStore } from './practiceStore';
import {
  buildFallbackReportMarkdown,
  buildStudioReportPrompt,
  combineNotesForStudio,
  normalizeCustomPrompt,
  REPORT_PROMPTS,
  type StudioReportKind,
} from './studioPrompt';

export type StudioJobKind = StudioReportKind | 'quiz';
export type StudioJobStatus = 'running' | 'done' | 'error';

export interface StudioJob {
  id: string;
  kind: StudioJobKind;
  title: string;
  sourceNoteId: string;
  sourceNoteTitle: string;
  sourceCount?: number;
  customPrompt?: string;
  status: StudioJobStatus;
  createdAt: number;
  completedAt?: number;
  elapsedMs?: number;
  outputNoteId?: string;
  error?: string;
}

const STUDIO_JOBS_KEY = 'mushin.studioJobs.v1';

function loadSavedJobs(): StudioJob[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STUDIO_JOBS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StudioJob[];
    return parsed.slice(0, 20).map((j) =>
      j.status === 'running' ? { ...j, status: 'error', error: 'Interrupted by app reload' } : j
    );
  } catch {
    return [];
  }
}

function saveJobs(jobs: StudioJob[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STUDIO_JOBS_KEY, JSON.stringify(jobs.slice(0, 20)));
  } catch {
    // ignore quota errors
  }
}

interface StudioState {
  jobs: StudioJob[];
  jobsPopoverOpen: boolean;
  codexStreamingInBackground: boolean;

  setJobsPopoverOpen: (open: boolean) => void;
  setCodexStreamingInBackground: (running: boolean) => void;
  startBackgroundReport: (
    noteOrNotes: NoteItem | NoteItem[],
    kind: StudioReportKind,
    model: string,
    effort: ReasoningEffort,
    customPrompt?: string,
    scopeLabel?: string
  ) => Promise<void>;
  startBackgroundQuiz: (
    noteOrNotes: NoteItem | NoteItem[],
    model: string,
    effort: ReasoningEffort,
    customPrompt?: string,
    scopeLabel?: string
  ) => Promise<void>;
  openJobResult: (jobId: string) => void;
  removeJob: (jobId: string) => void;
}

export const useStudioStore = create<StudioState>((set, get) => ({
  jobs: loadSavedJobs(),
  jobsPopoverOpen: false,
  codexStreamingInBackground: false,

  setJobsPopoverOpen: (open) => set({ jobsPopoverOpen: open }),
  setCodexStreamingInBackground: (codexStreamingInBackground) => set({ codexStreamingInBackground }),

  startBackgroundReport: async (noteOrNotes, kind, model, effort, customPrompt, scopeLabel) => {
    const sourceNotes = Array.isArray(noteOrNotes) ? noteOrNotes : [noteOrNotes];
    if (sourceNotes.length === 0) return;
    const primaryNote = sourceNotes[0];
    const combined = combineNotesForStudio(sourceNotes, scopeLabel);
    const cfg = REPORT_PROMPTS[kind];
    const focus = normalizeCustomPrompt(customPrompt);
    const jobId = `job-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const job: StudioJob = {
      id: jobId,
      kind,
      title: `${cfg.label}: ${combined.title}`,
      sourceNoteId: primaryNote.id,
      sourceNoteTitle: combined.title,
      sourceCount: combined.sourceCount,
      customPrompt: focus,
      status: 'running',
      createdAt: Date.now(),
    };

    set((s) => {
      const next = [job, ...s.jobs].slice(0, 20);
      saveJobs(next);
      return { jobs: next };
    });

    const sourceTag = combined.sourceCount > 1 ? ` (${combined.sourceCount} notes)` : '';
    useWorkspaceStore
      .getState()
      .showToast(
        focus
          ? `Started custom ${cfg.label}${sourceTag} in background — keep working!`
          : `Started ${cfg.label}${sourceTag} in background — keep working!`
      );

    const startedAt = Date.now();
    try {
      const ws = useWorkspaceStore.getState();
      const bridge = getCodexBridge();
      let generatedMarkdown = '';

      if (bridge?.codexAsk) {
        const res = await bridge.codexAsk({
          prompt: buildStudioReportPrompt(kind, focus),
          noteTitle: combined.title,
          noteContent: combined.content,
          model,
          effort: effort === 'auto' ? 'medium' : effort,
          provider: ws.aiProvider,
          apiBaseUrl: ws.apiBaseUrl,
          apiKey: ws.apiKey,
          apiModel: ws.apiModel,
        });
        if (res.ok && res.text) {
          generatedMarkdown = res.text;
        }
      }

      if (!generatedMarkdown) {
        generatedMarkdown = buildFallbackReportMarkdown(combined, kind, focus);
      }

      const elapsedMs = Date.now() - startedAt;
      const reportTitle = `${cfg.label} — ${combined.title}`;
      let savedFilePath: string | undefined;

      // Persist report directly to <vaultPath>/Reports/*.md when a local vault is open
      if (ws.vaultPath && window.mushin?.createNoteFile) {
        const diskRes = await window.mushin
          .createNoteFile(ws.vaultPath, 'Reports', reportTitle, generatedMarkdown)
          .catch(() => null);
        if (diskRes?.ok && diskRes.filePath) {
          savedFilePath = diskRes.filePath;
        }
      }

      const reportNoteId = savedFilePath || `report-${Date.now()}`;
      const reportNote: NoteItem = {
        id: reportNoteId,
        title: reportTitle,
        folder: 'Reports',
        filePath: savedFilePath,
        updatedAt: 'Just now',
        content: generatedMarkdown,
        backlinks: sourceNotes.map((n) => n.title),
      };

      useWorkspaceStore.setState((s) => ({
        notes: [reportNote, ...s.notes],
      }));

      set((s) => {
        const next = s.jobs.map((j) =>
          j.id === jobId
            ? {
                ...j,
                status: 'done' as const,
                completedAt: Date.now(),
                elapsedMs,
                outputNoteId: reportNoteId,
              }
            : j
        );
        saveJobs(next);
        return { jobs: next };
      });

      useWorkspaceStore
        .getState()
        .showToast(
          savedFilePath
            ? `✓ ${cfg.label} saved to Reports/ — open from Studio bar`
            : `✓ ${cfg.label} ready — open from Studio bar`
        );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Report generation failed';
      set((s) => {
        const next = s.jobs.map((j) =>
          j.id === jobId ? { ...j, status: 'error' as const, error: msg, completedAt: Date.now() } : j
        );
        saveJobs(next);
        return { jobs: next };
      });
    }
  },

  startBackgroundQuiz: async (noteOrNotes, model, effort, customPrompt, scopeLabel) => {
    const sourceNotes = Array.isArray(noteOrNotes) ? noteOrNotes : [noteOrNotes];
    if (sourceNotes.length === 0) return;
    const primaryNote = sourceNotes[0];
    const combined = combineNotesForStudio(sourceNotes, scopeLabel);
    const focus = normalizeCustomPrompt(customPrompt);
    const jobId = `job-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const job: StudioJob = {
      id: jobId,
      kind: 'quiz',
      title: `Quiz: ${combined.title}`,
      sourceNoteId: primaryNote.id,
      sourceNoteTitle: combined.title,
      sourceCount: combined.sourceCount,
      customPrompt: focus,
      status: 'running',
      createdAt: Date.now(),
    };

    set((s) => {
      const next = [job, ...s.jobs].slice(0, 20);
      saveJobs(next);
      return { jobs: next };
    });

    useWorkspaceStore
      .getState()
      .showToast(
        focus
          ? `Generating custom Quiz for "${combined.title}" in background…`
          : `Generating Quiz for "${combined.title}" in background…`
      );
    const startedAt = Date.now();

    try {
      const syntheticNote: NoteItem = {
        ...primaryNote,
        title: combined.title,
        content: combined.content,
      };
      await usePracticeStore.getState().generateForNote(syntheticNote, model, effort, 4, focus);
      const elapsedMs = Date.now() - startedAt;

      set((s) => {
        const next = s.jobs.map((j) =>
          j.id === jobId
            ? { ...j, status: 'done' as const, completedAt: Date.now(), elapsedMs }
            : j
        );
        saveJobs(next);
        return { jobs: next };
      });
      useWorkspaceStore.getState().showToast(`✓ Quiz ready for "${combined.title}" — open from Studio bar`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Quiz generation failed';
      set((s) => {
        const next = s.jobs.map((j) =>
          j.id === jobId ? { ...j, status: 'error' as const, error: msg, completedAt: Date.now() } : j
        );
        saveJobs(next);
        return { jobs: next };
      });
    }
  },

  openJobResult: (jobId) => {
    const job = get().jobs.find((j) => j.id === jobId);
    if (!job || job.status !== 'done') return;
    const ws = useWorkspaceStore.getState();
    if (job.kind === 'quiz') {
      ws.setActiveNote(job.sourceNoteId);
      ws.setMode('practice');
    } else if (job.outputNoteId) {
      ws.setActiveNote(job.outputNoteId);
    }
    set({ jobsPopoverOpen: false });
  },

  removeJob: (jobId) => {
    set((s) => {
      const next = s.jobs.filter((j) => j.id !== jobId);
      saveJobs(next);
      return { jobs: next };
    });
  },
}));
