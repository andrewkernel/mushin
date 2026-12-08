import { create } from 'zustand';
import type { NoteItem } from '../data/sampleVault';
import { useWorkspaceStore, type ReasoningEffort } from '../store/useWorkspaceStore';
import { getCodexBridge, usePracticeStore } from './practiceStore';

export type StudioJobKind = 'report' | 'study-guide' | 'briefing' | 'quiz';
export type StudioJobStatus = 'running' | 'done' | 'error';

export interface StudioJob {
  id: string;
  kind: StudioJobKind;
  title: string;
  sourceNoteId: string;
  sourceNoteTitle: string;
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

const REPORT_PROMPTS: Record<'report' | 'study-guide' | 'briefing', { label: string; instruction: string }> = {
  report: {
    label: 'Deep-Dive Report',
    instruction:
      'Write a comprehensive, structured technical study report based strictly on this note. Include: Executive Summary, Core Mathematical Foundations (with clean KaTeX $$...$$ equations), Key Intuition & Geometric Meaning, Common Pitfalls, and Synthesis Questions. Return clean Markdown.',
  },
  'study-guide': {
    label: 'Exam Study Guide',
    instruction:
      'Create a concise, high-density Exam Study Guide from this note. Include: Key Definitions, Must-Know Formula Sheet ($$...$$), Step-by-Step Worked Example, and 3 Self-Check Conceptual Prompts. Return clean Markdown.',
  },
  briefing: {
    label: 'Executive Briefing',
    instruction:
      'Create a crisp 1-page Executive Briefing synthesizing this note: Core Thesis, 5 Key Takeaways (bulleted), Critical Formula(s), and Practical Applications. Return clean Markdown.',
  },
};

interface StudioState {
  jobs: StudioJob[];
  jobsPopoverOpen: boolean;
  codexStreamingInBackground: boolean;

  setJobsPopoverOpen: (open: boolean) => void;
  setCodexStreamingInBackground: (running: boolean) => void;
  startBackgroundReport: (
    note: NoteItem,
    kind: 'report' | 'study-guide' | 'briefing',
    model: string,
    effort: ReasoningEffort
  ) => Promise<void>;
  startBackgroundQuiz: (
    note: NoteItem,
    model: string,
    effort: ReasoningEffort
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

  startBackgroundReport: async (note, kind, model, effort) => {
    const cfg = REPORT_PROMPTS[kind];
    const jobId = `job-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const job: StudioJob = {
      id: jobId,
      kind,
      title: `${cfg.label}: ${note.title}`,
      sourceNoteId: note.id,
      sourceNoteTitle: note.title,
      status: 'running',
      createdAt: Date.now(),
    };

    set((s) => {
      const next = [job, ...s.jobs].slice(0, 20);
      saveJobs(next);
      return { jobs: next };
    });

    useWorkspaceStore.getState().showToast(`Started ${cfg.label} in background — keep working!`);

    const startedAt = Date.now();
    try {
      const bridge = getCodexBridge();
      let generatedMarkdown = '';

      if (bridge?.codexAsk) {
        const res = await bridge.codexAsk({
          prompt: cfg.instruction,
          noteTitle: note.title,
          noteContent: note.content,
          model,
          effort: effort === 'auto' ? 'medium' : effort,
        });
        if (res.ok && res.text) {
          generatedMarkdown = res.text;
        }
      }

      if (!generatedMarkdown) {
        const headings = note.content
          .split('\n')
          .filter((l) => /^#{1,3}\s+/.test(l.trim()))
          .map((l) => `- ${l.replace(/^#{1,3}\s+/, '').trim()}`)
          .join('\n');
        const eqs = (note.content.match(/\$\$[\s\S]+?\$\$/g) || []).join('\n\n');
        generatedMarkdown = `# ${cfg.label} — ${note.title}\n\n*Generated locally in background from ${note.folder} / ${note.title}*\n\n## Key Structure\n\n${headings || '- Core concepts from note'}\n\n${eqs ? `## Formula Sheet\n\n${eqs}\n\n` : ''}## Synthesis Prompts\n\n- Derive the primary result from first principles without looking at the note.\n- Identify one boundary condition where the underlying assumptions break down.`;
      }

      const elapsedMs = Date.now() - startedAt;
      const reportNoteId = `report-${Date.now()}`;
      const reportNote: NoteItem = {
        id: reportNoteId,
        title: `${cfg.label} — ${note.title}`,
        folder: 'Reports',
        updatedAt: 'Just now',
        content: generatedMarkdown,
        backlinks: [note.title],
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

      useWorkspaceStore.getState().showToast(`✓ ${cfg.label} ready — open from Studio bar`);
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

  startBackgroundQuiz: async (note, model, effort) => {
    const jobId = `job-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const job: StudioJob = {
      id: jobId,
      kind: 'quiz',
      title: `Quiz: ${note.title}`,
      sourceNoteId: note.id,
      sourceNoteTitle: note.title,
      status: 'running',
      createdAt: Date.now(),
    };

    set((s) => {
      const next = [job, ...s.jobs].slice(0, 20);
      saveJobs(next);
      return { jobs: next };
    });

    useWorkspaceStore.getState().showToast(`Generating Quiz for "${note.title}" in background…`);
    const startedAt = Date.now();

    try {
      await usePracticeStore.getState().generateForNote(note, model, effort, 4);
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
      useWorkspaceStore.getState().showToast(`✓ Quiz ready for "${note.title}" — open from Studio bar`);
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
