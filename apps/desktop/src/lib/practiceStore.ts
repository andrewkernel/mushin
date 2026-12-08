import { create } from 'zustand';
import { PRACTICE_QUESTIONS, type NoteItem, type PracticeQuestion } from '../data/sampleVault';
import type { ReasoningEffort } from '../store/useWorkspaceStore';

export interface PracticeQuestionItem extends PracticeQuestion {
  difficulty?: 'Core' | 'Applied' | 'Synthesis';
  verificationSteps?: string[];
}

export interface PracticeSetEntry {
  noteId: string;
  noteTitle: string;
  questions: PracticeQuestionItem[];
  source: 'codex' | 'fallback' | 'sample';
  generatedAt: number;
  modelUsed?: string;
  elapsedMs?: number;
  customPrompt?: string;
}

export interface CodexTraceItem {
  id: string;
  label: string;
  detail?: string;
  status: 'running' | 'completed' | 'failed';
}

export interface CodexStreamPayload {
  requestId: string;
  prompt: string;
  noteTitle: string;
  noteContent: string;
  model: string;
  effort: string;
  vaultNotes?: Array<{ id: string; title: string; folder: string }>;
}

export type CodexEngineKind = 'app-server' | 'codex' | 'ollama' | 'fallback';

export interface CodexRuntimeInfo {
  appServerReady: boolean;
  ollamaReady: boolean;
  ollamaModel: string | null;
  codexVersion: string;
  avgLatencyMs: number | null;
  defaultModel: string | null;
}

export interface CodexStreamEvent {
  requestId: string;
  type: 'status' | 'trace' | 'delta' | 'done' | 'error';
  text?: string;
  traceId?: string;
  label?: string;
  detail?: string;
  status?: 'running' | 'completed' | 'failed';
  elapsedMs: number;
  modelUsed?: string;
  engine?: CodexEngineKind;
  resolvedEffort?: string;
  cancelled?: boolean;
  usage?: {
    inputTokens?: number;
    outputTokens?: number;
    reasoningTokens?: number;
  };
}

export interface CodexStreamResult {
  ok: boolean;
  requestId: string;
  text?: string;
  error?: string;
  elapsedMs: number;
  modelUsed?: string;
  engine?: CodexEngineKind;
  resolvedEffort?: string;
  cancelled?: boolean;
  trace: CodexTraceItem[];
}

export interface CodexGeneratePracticePayload {
  noteId: string;
  noteTitle: string;
  noteContent: string;
  model?: string;
  effort?: string;
  count?: number;
  customPrompt?: string;
}

export interface CodexGeneratePracticeResult {
  ok: boolean;
  questions: PracticeQuestionItem[];
  source: 'codex' | 'fallback';
  engine?: CodexEngineKind;
  elapsedMs: number;
  modelUsed?: string;
  error?: string;
}

export interface CodexProposeEditPayload {
  instruction: string;
  noteId: string;
  noteTitle: string;
  noteContent: string;
  model?: string;
  effort?: string;
}

export interface DiffLine {
  type: 'context' | 'add' | 'remove';
  text: string;
}

export interface CodexProposeEditResult {
  ok: boolean;
  summary: string;
  mode: 'replace' | 'append';
  originalSnippet: string;
  proposedSnippet: string;
  updatedContent: string;
  diffLines: DiffLine[];
  elapsedMs: number;
  source: 'codex' | 'fallback';
  engine?: CodexEngineKind;
  modelUsed?: string;
  error?: string;
}

export interface MathInterpretationSuggestion {
  label: string;
  latex: string;
}

export interface CodexInterpretMathPayload {
  input: string;
  context?: string;
}

export interface CodexInterpretMathResult {
  ok: boolean;
  suggestions: MathInterpretationSuggestion[];
  engine: CodexEngineKind;
  modelUsed?: string;
  elapsedMs: number;
  error?: string;
}

export interface CodexAgentBridgeExtension {
  codexRuntimeInfo?: () => Promise<CodexRuntimeInfo>;
  codexStream?: (payload: CodexStreamPayload) => Promise<CodexStreamResult>;
  codexCancel?: (requestId?: string) => Promise<{ ok: boolean; cancelled: number }>;
  onCodexStreamEvent?: (listener: (event: CodexStreamEvent) => void) => () => void;
  codexGeneratePractice?: (payload: CodexGeneratePracticePayload) => Promise<CodexGeneratePracticeResult>;
  codexProposeNoteEdit?: (payload: CodexProposeEditPayload) => Promise<CodexProposeEditResult>;
  codexInterpretMath?: (payload: CodexInterpretMathPayload) => Promise<CodexInterpretMathResult>;
}

export function getCodexBridge(): (NonNullable<Window['mushin']> & CodexAgentBridgeExtension) | undefined {
  if (typeof window === 'undefined' || !window.mushin) return undefined;
  return window.mushin as NonNullable<Window['mushin']> & CodexAgentBridgeExtension;
}

const STORAGE_KEY = 'mushin-practice-sets-v1';

function loadPersistedSets(): Record<string, PracticeSetEntry> {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return {};
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, PracticeSetEntry>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function savePersistedSets(sets: Record<string, PracticeSetEntry>) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sets));
  } catch {
    // ignore quota errors
  }
}

export function buildClientFallbackPracticeQuestions(note: NoteItem): PracticeQuestionItem[] {
  // First check if any sample questions directly match this note
  const matchedSamples = PRACTICE_QUESTIONS.filter(
    (q) =>
      q.sourceNote.toLowerCase() === note.title.toLowerCase() ||
      note.title.toLowerCase().includes(q.concept.toLowerCase().split(' ')[0])
  ).map((q, idx): PracticeQuestionItem => ({
    ...q,
    id: `${q.id}-${note.id}-${idx}`,
    difficulty: idx === 0 ? 'Core' : 'Applied',
    verificationSteps: [
      `Verify the expression directly against "${q.sourceNote}".`,
      q.explanation,
    ],
  }));

  const headings = Array.from(note.content.matchAll(/^#{1,3}\s+(.+)$/gm)).map((m) => m[1].trim());
  const blockFormulas = Array.from(note.content.matchAll(/\$\$([\s\S]+?)\$\$/g)).map((m) => m[1].trim());
  const inlineFormulas = Array.from(note.content.matchAll(/(?<!\$)\$([^$\n]+)\$(?!\$)/g)).map((m) => m[1].trim());
  const boldTerms = Array.from(note.content.matchAll(/\*\*([^*]+)\*\*/g))
    .map((m) => m[1].trim())
    .filter((t) => t.length > 2 && t.length < 64);

  const primaryConcept = headings[0] || note.title;
  const secondaryConcept = headings[1] || boldTerms[0] || primaryConcept;
  const primaryFormula = blockFormulas[0] || inlineFormulas[0] || note.formulaLatex;
  const secondaryFormula = blockFormulas[1] || inlineFormulas[1];

  const derived: PracticeQuestionItem[] = [
    ...matchedSamples,
    {
      id: `local-${note.id}-1-${Date.now()}`,
      concept: primaryConcept,
      difficulty: 'Core',
      prompt: primaryFormula
        ? `Which formula from "${note.title}" expresses the foundational relation in ${primaryConcept}?`
        : `What is the primary conceptual focus established under "${primaryConcept}" in "${note.title}"?`,
      latex: primaryFormula,
      options: primaryFormula
        ? [
            `$${primaryFormula}$`,
            'It only holds when every matrix or variable is identically zero',
            'It assumes non-linear chaotic coupling with no closed-form structure',
            'It cannot be applied without removing all boundary assumptions',
          ]
        : [
            `The foundational definitions and structure presented in ${primaryConcept}`,
            'An unrelated footnote outside the scope of this note',
            'Pure formatting directives without domain semantics',
            'An assumption that contradicts the remaining sections of the note',
          ],
      correctIndex: 0,
      hint: `Check the opening section of "${note.title}" for the core equation or theorem.`,
      explanation: `"${primaryConcept}" introduces this core relationship as the anchor for "${note.title}".`,
      sourceNote: note.title,
      verificationSteps: [
        `Inspect the heading "${primaryConcept}" in "${note.title}".`,
        primaryFormula
          ? `Match every symbol in $${primaryFormula}$ to its definition in the note.`
          : 'Confirm the opening definition aligns with the remaining takeaways.',
      ],
    },
    {
      id: `local-${note.id}-2-${Date.now()}`,
      concept: secondaryConcept,
      difficulty: 'Applied',
      prompt:
        boldTerms.length > 0
          ? `In "${note.title}", what role does **${boldTerms[0]}** play relative to ${primaryConcept}?`
          : `How does "${secondaryConcept}" extend the main idea of "${note.title}"?`,
      latex: secondaryFormula,
      options: [
        `It directly applies or sharpens ${primaryConcept} under the note's stated conditions`,
        `It disproves the core equation introduced in ${primaryConcept}`,
        'It only applies when dimensionality and units are discarded',
        'It is an optional styling annotation with no mathematical consequence',
      ],
      correctIndex: 0,
      hint: `Look at how "${secondaryConcept}" is connected to "${primaryConcept}" in your note.`,
      explanation: `In "${note.title}", "${secondaryConcept}" builds directly on "${primaryConcept}" to connect theory to practice.`,
      sourceNote: note.title,
      verificationSteps: [
        `Read the "${secondaryConcept}" section of "${note.title}".`,
        `Check how highlighted concepts (${boldTerms.slice(0, 2).join(', ') || secondaryConcept}) reinforce the primary derivation.`,
      ],
    },
    {
      id: `local-${note.id}-3-${Date.now()}`,
      concept: `${primaryConcept} — Edge Cases`,
      difficulty: 'Synthesis',
      prompt: `When validating a derivation from "${note.title}", which check most reliably confirms correctness?`,
      options: [
        'Verify domain assumptions, dimensions/shapes, and a known limiting edge case',
        'Substitute arbitrary values while ignoring units and matrix dimensions',
        'Drop intermediate steps so only the final constant is memorized',
        'Assume symmetry or linearity even when not stated in the note',
      ],
      correctIndex: 0,
      hint: 'Dimensional consistency and limiting cases catch almost every algebraic mistake.',
      explanation:
        'Verifying domain conditions, shapes/units, and limiting behavior provides deterministic confidence in any STEM derivation.',
      sourceNote: note.title,
      verificationSteps: [
        'List the explicit assumptions stated in the note.',
        'Check units or matrix dimensions across both sides of the equation.',
        'Test a simple limiting case (e.g., $k=1$, $\\theta=45^\\circ$, or $r \\ll d$).',
      ],
    },
  ];

  // Deduplicate and cap at 4 questions
  const seen = new Set<string>();
  const unique: PracticeQuestionItem[] = [];
  for (const q of derived) {
    const key = q.prompt.slice(0, 60);
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(q);
    }
    if (unique.length >= 4) break;
  }
  return unique;
}

interface PracticeState {
  setsByNoteId: Record<string, PracticeSetEntry>;
  generatingNoteId: string | null;
  error: string | null;
  lastGeneratedAt: number;

  generateForNote: (
    note: NoteItem,
    model: string,
    effort: ReasoningEffort | 'auto' | string,
    count?: number,
    customPrompt?: string
  ) => Promise<PracticeSetEntry>;
  setQuestionsForNote: (entry: PracticeSetEntry) => void;
  clearError: () => void;
}

export const usePracticeStore = create<PracticeState>((set, get) => ({
  setsByNoteId: loadPersistedSets(),
  generatingNoteId: null,
  error: null,
  lastGeneratedAt: 0,

  setQuestionsForNote: (entry) => {
    const next = { ...get().setsByNoteId, [entry.noteId]: entry };
    savePersistedSets(next);
    set({ setsByNoteId: next, lastGeneratedAt: Date.now() });
  },

  clearError: () => set({ error: null }),

  generateForNote: async (note, model, effort, count = 4, customPrompt?: string) => {
    set({ generatingNoteId: note.id, error: null });
    const startedAt = Date.now();
    const bridge = getCodexBridge();
    const trimmedPrompt = customPrompt?.trim() || undefined;

    try {
      if (bridge?.codexGeneratePractice) {
        const res = await bridge.codexGeneratePractice({
          noteId: note.id,
          noteTitle: note.title,
          noteContent: note.content,
          model,
          effort,
          count,
          customPrompt: trimmedPrompt,
        });

        if (res.ok && res.questions && res.questions.length > 0) {
          const entry: PracticeSetEntry = {
            noteId: note.id,
            noteTitle: note.title,
            questions: res.questions,
            source: res.source,
            generatedAt: Date.now(),
            modelUsed: res.modelUsed || model,
            elapsedMs: res.elapsedMs,
            customPrompt: trimmedPrompt,
          };
          const next = { ...get().setsByNoteId, [note.id]: entry };
          savePersistedSets(next);
          set({
            setsByNoteId: next,
            generatingNoteId: null,
            error: res.source === 'fallback' && res.error ? res.error : null,
            lastGeneratedAt: Date.now(),
          });
          return entry;
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach Codex CLI.';
      set({ error: msg });
    }

    // Client-side deterministic fallback when outside Electron or IPC unavailable
    const questions = buildClientFallbackPracticeQuestions(note);
    const entry: PracticeSetEntry = {
      noteId: note.id,
      noteTitle: note.title,
      questions,
      source: 'fallback',
      generatedAt: Date.now(),
      elapsedMs: Date.now() - startedAt,
      customPrompt: trimmedPrompt,
    };
    const next = { ...get().setsByNoteId, [note.id]: entry };
    savePersistedSets(next);
    set({
      setsByNoteId: next,
      generatingNoteId: null,
      lastGeneratedAt: Date.now(),
    });
    return entry;
  },
}));
