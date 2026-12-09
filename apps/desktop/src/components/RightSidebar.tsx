import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUp,
  BookOpen,
  Check,
  FileDiff,
  FileText,
  Loader2,
  Network,
  RotateCcw,
  Sparkles,
  Square,
  Terminal,
  X,
} from 'lucide-react';
import { GRAPH_EDGES, GRAPH_NODES } from '../data/sampleVault';
import { extractDocumentOutline } from '../lib/outline';
import { STEM_CONSTANTS } from '../lib/stemConstants';
import { InspectorPowerTools } from './InspectorPowerTools';
import {
  convertUnit,
  formatConvertedValue,
  UNIT_CATEGORIES,
  type UnitCategory,
} from '../lib/unitConverter';
import { formatBibtex, formatInlineCitation } from '../lib/citations';
import { findRelatedNotes, retrieveVaultRagChunks } from '../lib/semanticSearch';
import { useStudioStore } from '../lib/studioStore';
import {
  getCodexBridge,
  usePracticeStore,
  type CodexEngineKind,
  type CodexRuntimeInfo,
  type CodexStreamEvent,
  type CodexTraceItem,
  type DiffLine,
} from '../lib/practiceStore';
import {
  CODEX_MODELS,
  REASONING_EFFORTS,
  useWorkspaceStore,
  type ReasoningEffort,
} from '../store/useWorkspaceStore';
import { MarkdownMathRenderer, MathBlock } from './MathText';

function formatElapsed(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return '0ms';
  return ms < 1000 ? `${Math.round(ms)}ms` : `${(ms / 1000).toFixed(1)}s`;
}

function formatEngineLabel(engine?: CodexEngineKind): string {
  if (engine === 'app-server') return 'Warm Server';
  if (engine === 'ollama') return 'Ollama';
  if (engine === 'codex') return 'Codex';
  if (engine === 'fallback') return 'Local';
  return 'Codex';
}

interface ProposedEditState {
  noteId: string;
  noteTitle: string;
  summary: string;
  mode: 'replace' | 'append';
  diffLines: DiffLine[];
  updatedContent: string;
  previousContent: string;
  source: 'codex' | 'fallback';
  status: 'pending' | 'applied' | 'dismissed' | 'undone';
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  meta?: string;
  traces?: CodexTraceItem[];
  streaming?: boolean;
  error?: boolean;
  proposedEdit?: ProposedEditState;
}

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 'm1',
    role: 'assistant',
    traces: [
      { id: 'init-1', label: 'codex.connect(local_subscription)', status: 'completed' },
      { id: 'init-2', label: 'mcp.workspace.attach(active_note)', status: 'completed' },
    ],
    text: 'Connected to your local Codex workspace agent. Ask about the active note, switch to **Edit Note** (or prefix `/edit`) to preview & approve targeted note diffs, or generate an on-demand practice set.',
  },
];

function buildClientFallbackEdit(
  instruction: string,
  noteTitle: string,
  noteContent: string
): { summary: string; mode: 'append'; diffLines: DiffLine[]; updatedContent: string } {
  const cleanHeading =
    instruction
      .replace(/^\/edit\s+/i, '')
      .replace(/^(add|insert|append|create|write)\s+(a\s+)?/i, '')
      .trim() || 'Key Note Addition';
  const title = cleanHeading.length > 52 ? `${cleanHeading.slice(0, 49).trim()}…` : cleanHeading;
  const snippet = [
    `## ${title}`,
    ``,
    `- Grounded addition for **${noteTitle}**: ${instruction.replace(/^\/edit\s+/i, '').trim()}.`,
    `- Check assumptions, dimensions, and limiting behavior before applying in problem sets.`,
  ].join('\n');

  const trimmed = noteContent.trimEnd();
  const updatedContent = `${trimmed}\n\n${snippet}`;
  const tail = trimmed.split('\n').slice(-2);
  const diffLines: DiffLine[] = [
    ...tail.map((text): DiffLine => ({ type: 'context', text })),
    ...snippet.split('\n').map((text): DiffLine => ({ type: 'add', text })),
  ];

  return {
    summary: `Append structured section to "${noteTitle}"`,
    mode: 'append',
    diffLines,
    updatedContent,
  };
}

export const RightSidebar: React.FC = () => {
  const {
    rightTab,
    setRightTab,
    notes,
    activeNoteId,
    selectedConceptId,
    setSelectedConcept,
    setActiveNote,
    updateNoteContent,
    setMode,
    codexConnected,
    codexVersion,
    codexModel,
    codexEffort,
    aiProvider,
    apiBaseUrl,
    apiKey,
    apiModel,
    setCodexModel,
    setCodexEffort,
    setCodexModalOpen,
    showToast,
  } = useWorkspaceStore();

  const { generateForNote, generatingNoteId } = usePracticeStore();

  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [input, setInput] = useState('');
  const [unitCat, setUnitCat] = useState<UnitCategory>('energy');
  const [unitVal, setUnitVal] = useState('1');
  const [unitFrom, setUnitFrom] = useState('eV');
  const [unitTo, setUnitTo] = useState('J');
  const [citeOpen, setCiteOpen] = useState(false);
  const [citeAuthor, setCiteAuthor] = useState('');
  const [citeTitle, setCiteTitle] = useState('');
  const [citeYear, setCiteYear] = useState('2026');
  const [citeId, setCiteId] = useState('');
  const [composerMode, setComposerMode] = useState<'ask' | 'edit'>('ask');
  const [loading, setLoading] = useState(false);
  const [streamStatus, setStreamStatus] = useState<string>('');
  const [elapsedMs, setElapsedMs] = useState<number>(0);
  const [runtimeInfo, setRuntimeInfo] = useState<CodexRuntimeInfo | null>(null);
  const { setCodexStreamingInBackground, startBackgroundReport, startBackgroundQuiz } =
    useStudioStore();

  useEffect(() => {
    setCodexStreamingInBackground(loading);
    return () => setCodexStreamingInBackground(false);
  }, [loading, setCodexStreamingInBackground]);

  const effortOptions = useMemo(() => {
    const base = REASONING_EFFORTS as ReadonlyArray<{ id: string; label: string }>;
    if (base.some((e) => e.id === 'auto')) return base;
    return [{ id: 'auto', label: 'Auto (Fast)' }, ...base];
  }, []);

  const activeRequestIdRef = useRef<string | null>(null);
  const activeMsgIdRef = useRef<string | null>(null);
  const startedAtRef = useRef<number>(0);
  const codexModelRef = useRef<string>(codexModel);
  const codexEffortRef = useRef<string>(codexEffort as string);
  const feedEndRef = useRef<HTMLDivElement | null>(null);

  codexModelRef.current = codexModel;
  codexEffortRef.current = codexEffort as string;

  const refreshRuntimeInfo = () => {
    const bridge = getCodexBridge();
    if (!bridge?.codexRuntimeInfo) return;
    bridge
      .codexRuntimeInfo()
      .then((info) => setRuntimeInfo(info))
      .catch(() => {});
  };

  useEffect(() => {
    refreshRuntimeInfo();
    const timer = window.setTimeout(refreshRuntimeInfo, 2500);
    return () => window.clearTimeout(timer);
  }, []);

  const activeNote = notes.find((n) => n.id === activeNoteId) || notes[0];
  const isGeneratingPractice = generatingNoteId !== null;

  // Tick real elapsed time smoothly while Codex is running
  useEffect(() => {
    if (!loading) return;
    startedAtRef.current = Date.now();
    setElapsedMs(0);
    const id = window.setInterval(() => {
      setElapsedMs(Date.now() - startedAtRef.current);
    }, 100);
    return () => window.clearInterval(id);
  }, [loading]);

  // Auto-scroll message feed on updates
  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, loading]);

  // Subscribe to live Codex CLI streaming events from Electron main process
  useEffect(() => {
    const bridge = getCodexBridge();
    if (!bridge?.onCodexStreamEvent) return;

    const unsubscribe = bridge.onCodexStreamEvent((evt: CodexStreamEvent) => {
      if (!activeRequestIdRef.current || evt.requestId !== activeRequestIdRef.current) return;
      const targetMsgId = activeMsgIdRef.current;
      if (!targetMsgId) return;

      if (evt.type === 'status' && evt.text) {
        setStreamStatus(evt.text);
        return;
      }

      if (evt.type === 'trace' && evt.label) {
        const traceId = evt.traceId || `${evt.label}-${Date.now()}`;
        const nextItem: CodexTraceItem = {
          id: traceId,
          label: evt.label,
          detail: evt.detail,
          status: evt.status || 'completed',
        };
        setMessages((prev) =>
          prev.map((m) => {
            if (m.id !== targetMsgId) return m;
            const existing = m.traces || [];
            const idx = existing.findIndex((t) => t.id === traceId);
            const updatedTraces =
              idx >= 0
                ? existing.map((t, i) => (i === idx ? nextItem : t))
                : [...existing, nextItem];
            return { ...m, traces: updatedTraces };
          })
        );
        return;
      }

      if (evt.type === 'delta' && evt.text) {
        setStreamStatus('Streaming response…');
        setMessages((prev) =>
          prev.map((m) =>
            m.id === targetMsgId ? { ...m, text: m.text + evt.text } : m
          )
        );
        return;
      }

      if (evt.type === 'done') {
        const ms = evt.elapsedMs || Date.now() - startedAtRef.current;
        const engineLabel = formatEngineLabel(evt.engine);
        const effortTag =
          codexEffortRef.current === 'auto' && evt.resolvedEffort
            ? `auto→${evt.resolvedEffort}`
            : evt.resolvedEffort || codexEffortRef.current;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === targetMsgId
              ? {
                  ...m,
                  text: evt.text || m.text,
                  streaming: false,
                  meta: `${engineLabel} · ${effortTag} · ${formatElapsed(ms)}`,
                  traces: (m.traces || []).map((t) =>
                    t.status === 'running' ? { ...t, status: 'completed' } : t
                  ),
                }
              : m
          )
        );
        activeRequestIdRef.current = null;
        activeMsgIdRef.current = null;
        setLoading(false);
        setStreamStatus('');
        refreshRuntimeInfo();
        return;
      }

      if (evt.type === 'error') {
        const seconds = ((evt.elapsedMs || Date.now() - startedAtRef.current) / 1000).toFixed(1);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === targetMsgId
              ? {
                  ...m,
                  text: evt.cancelled
                    ? m.text
                      ? `${m.text}\n\n_(Stopped after ${seconds}s)_`
                      : `Generation stopped after ${seconds}s.`
                    : `Codex error: ${evt.text || 'Unable to reach local Codex CLI.'}`,
                  streaming: false,
                  error: !evt.cancelled,
                  meta: evt.cancelled ? `Cancelled · ${seconds}s` : `Failed · ${seconds}s`,
                  traces: (m.traces || []).map((t) =>
                    t.status === 'running' ? { ...t, status: 'failed' } : t
                  ),
                }
              : m
          )
        );
        activeRequestIdRef.current = null;
        activeMsgIdRef.current = null;
        setLoading(false);
        setStreamStatus('');
      }
    });

    return () => {
      unsubscribe?.();
    };
  }, []);

  const handleCancel = async () => {
    const reqId = activeRequestIdRef.current;
    const bridge = getCodexBridge();
    if (bridge?.codexCancel) {
      await bridge.codexCancel(reqId || undefined).catch(() => {});
    }
    const targetMsgId = activeMsgIdRef.current;
    const secs = ((Date.now() - startedAtRef.current) / 1000).toFixed(1);
    if (targetMsgId) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === targetMsgId
            ? {
                ...m,
                streaming: false,
                text: m.text
                  ? `${m.text}\n\n_(Stopped after ${secs}s)_`
                  : `Stopped after ${secs}s.`,
                meta: `Cancelled · ${secs}s`,
                traces: (m.traces || []).map((t) =>
                  t.status === 'running' ? { ...t, status: 'failed' } : t
                ),
              }
            : m
        )
      );
    }
    activeRequestIdRef.current = null;
    activeMsgIdRef.current = null;
    setLoading(false);
    setStreamStatus('');
  };

  const handleGeneratePractice = async (userPrompt?: string) => {
    if (!activeNote || isGeneratingPractice) return;
    const now = Date.now();
    const traceMsgId = `a-practice-${now}`;

    setMessages((prev) => [
      ...prev,
      ...(userPrompt ? [{ id: `u-${now}`, role: 'user' as const, text: userPrompt }] : []),
      {
        id: traceMsgId,
        role: 'assistant',
        streaming: true,
        traces: [
          {
            id: `prac-trace-${now}`,
            label: `codex.generate_practice("${activeNote.title.slice(0, 28)}")`,
            status: 'running',
          },
        ],
        text: `Generating a source-grounded practice set from **${activeNote.title}**…`,
      },
    ]);

    setMode('practice');
    const entry = await generateForNote(activeNote, codexModel, codexEffort, 4);
    const secs = ((entry.elapsedMs || 0) / 1000).toFixed(1);

    setMessages((prev) =>
      prev.map((m) =>
        m.id === traceMsgId
          ? {
              ...m,
              streaming: false,
              traces: (m.traces || []).map((t) => ({ ...t, status: 'completed' })),
              text: `Generated **${entry.questions.length} practice questions** grounded in **${activeNote.title}** and opened your practice session.`,
              meta:
                entry.source === 'codex'
                  ? `${entry.modelUsed || codexModel} · ${codexEffort} · ${secs}s`
                  : `Local deterministic fallback · ${secs}s`,
            }
          : m
      )
    );
  };

  const handleProposeNoteEdit = async (instruction: string, displayUserText?: string) => {
    if (!activeNote || loading) return;
    const cleanInstruction = instruction.replace(/^\/edit\s+/i, '').trim();
    if (!cleanInstruction) return;

    const now = Date.now();
    const msgId = `a-edit-${now}`;
    setLoading(true);
    setStreamStatus('Drafting targeted note diff…');

    setMessages((prev) => [
      ...prev,
      { id: `u-${now}`, role: 'user', text: displayUserText || `/edit ${cleanInstruction}` },
      {
        id: msgId,
        role: 'assistant',
        streaming: true,
        traces: [
          {
            id: `edit-read-${now}`,
            label: `mcp.workspace.read_note("${activeNote.title.slice(0, 28)}")`,
            status: 'completed',
          },
          {
            id: `edit-diff-${now}`,
            label: `codex.propose_note_edit(${codexModel})`,
            status: 'running',
          },
        ],
        text: '',
      },
    ]);

    const bridge = getCodexBridge();
    const snapshotBefore = activeNote.content;

    try {
      if (bridge?.codexProposeNoteEdit) {
        const res = await bridge.codexProposeNoteEdit({
          instruction: cleanInstruction,
          noteId: activeNote.id,
          noteTitle: activeNote.title,
          noteContent: activeNote.content,
          model: codexModel,
          effort: codexEffort,
        });
        const secs = ((res.elapsedMs || Date.now() - startedAtRef.current) / 1000).toFixed(1);

        if (res.ok) {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === msgId
                ? {
                    ...m,
                    streaming: false,
                    traces: (m.traces || []).map((t) => ({ ...t, status: 'completed' })),
                    text: `Proposed a **${res.mode}** edit for **${activeNote.title}**. Review the diff below before applying.`,
                    meta:
                      res.source === 'codex'
                        ? `${res.modelUsed || codexModel} · ${codexEffort} · ${secs}s`
                        : `Local fallback draft · ${secs}s`,
                    proposedEdit: {
                      noteId: activeNote.id,
                      noteTitle: activeNote.title,
                      summary: res.summary,
                      mode: res.mode,
                      diffLines: res.diffLines,
                      updatedContent: res.updatedContent,
                      previousContent: snapshotBefore,
                      source: res.source,
                      status: 'pending',
                    },
                  }
                : m
            )
          );
          setLoading(false);
          setStreamStatus('');
          return;
        }
      }
    } catch {
      // Fall through to client fallback below
    }

    const fb = buildClientFallbackEdit(cleanInstruction, activeNote.title, activeNote.content);
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId
          ? {
              ...m,
              streaming: false,
              traces: (m.traces || []).map((t) => ({ ...t, status: 'completed' })),
              text: `Drafted a targeted addition for **${activeNote.title}**. Review and approve below.`,
              meta: `Local preview · ${((Date.now() - startedAtRef.current) / 1000).toFixed(1)}s`,
              proposedEdit: {
                noteId: activeNote.id,
                noteTitle: activeNote.title,
                summary: fb.summary,
                mode: fb.mode,
                diffLines: fb.diffLines,
                updatedContent: fb.updatedContent,
                previousContent: snapshotBefore,
                source: 'fallback',
                status: 'pending',
              },
            }
          : m
      )
    );
    setLoading(false);
    setStreamStatus('');
  };

  const applyProposedEdit = (messageId: string) => {
    const msg = messages.find((m) => m.id === messageId);
    const edit = msg?.proposedEdit;
    if (!edit) return;

    const currentNote = notes.find((n) => n.id === edit.noteId);
    const latestPrevious = currentNote ? currentNote.content : edit.previousContent;

    updateNoteContent(edit.noteId, edit.updatedContent);
    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId && m.proposedEdit
          ? {
              ...m,
              proposedEdit: {
                ...m.proposedEdit,
                previousContent: latestPrevious,
                status: 'applied',
              },
            }
          : m
      )
    );
    showToast(`Applied edit to "${edit.noteTitle}"`);
  };

  const undoProposedEdit = (messageId: string) => {
    const msg = messages.find((m) => m.id === messageId);
    const edit = msg?.proposedEdit;
    if (!edit) return;

    updateNoteContent(edit.noteId, edit.previousContent);
    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId && m.proposedEdit
          ? {
              ...m,
              proposedEdit: { ...m.proposedEdit, status: 'undone' },
            }
          : m
      )
    );
    showToast(`Undid edit on "${edit.noteTitle}"`);
  };

  const dismissProposedEdit = (messageId: string) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId && m.proposedEdit
          ? {
              ...m,
              proposedEdit: { ...m.proposedEdit, status: 'dismissed' },
            }
          : m
      )
    );
  };

  const sendPrompt = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = input.trim();
    if (!q || loading) return;
    setInput('');

    // Opt-in note edit flow: strictly Read-Only in Ask mode unless explicitly switched to Edit Note or prefixed with /edit
    if (composerMode === 'edit' || q.toLowerCase().startsWith('/edit ')) {
      await handleProposeNoteEdit(q);
      return;
    }

    // On-demand Practice trigger if the user asks for practice!
    if (/\b(practice|quiz me|test me|practice set|generate.*questions?)\b/i.test(q)) {
      await handleGeneratePractice(q);
      return;
    }

    const now = Date.now();
    const requestId = `req-${now}`;
    const userMsg: ChatMessage = { id: `u-${now}`, role: 'user', text: q };
    const assistantMsgId = `a-${now + 1}`;
    const assistantPlaceholder: ChatMessage = {
      id: assistantMsgId,
      role: 'assistant',
      text: '',
      streaming: true,
      traces: [],
    };

    setMessages((m) => [...m, userMsg, assistantPlaceholder]);
    setLoading(true);
    setStreamStatus(
      aiProvider === 'ollama'
        ? `Querying Local Ollama (${apiModel || 'auto'})…`
        : aiProvider === 'api'
          ? `Querying ${apiModel || 'API'}…`
          : `Connecting to ${codexModel}…`
    );
    activeRequestIdRef.current = requestId;
    activeMsgIdRef.current = assistantMsgId;

    const bridge = getCodexBridge();
    const ragChunks = activeNote
      ? retrieveVaultRagChunks(q, notes, activeNote.id, 2)
      : [];
    const groundedContent =
      activeNote && ragChunks.length > 0
        ? `${activeNote.content}\n\n---\nCross-Note Vault Context (cite as [1], [2] if helpful):\n${ragChunks
            .map((c, idx) => `[${idx + 1}] From "${c.noteTitle}" (${c.folder}): ${c.snippet}`)
            .join('\n')}`
        : activeNote?.content || '';

    // Non-Codex provider route (Local Ollama or OpenAI-compatible API Key)
    if (aiProvider !== 'codex' && bridge?.codexAsk && activeNote) {
      const res = await bridge.codexAsk({
        prompt: q,
        noteTitle: activeNote.title,
        noteContent: groundedContent,
        model: codexModel,
        effort: codexEffort,
        provider: aiProvider,
        apiBaseUrl,
        apiKey,
        apiModel,
      });
      const ms = res.elapsedMs || Date.now() - startedAtRef.current;
      const engineLabel =
        aiProvider === 'ollama'
          ? `Ollama · ${apiModel || 'local'}`
          : `API · ${apiModel || 'custom'}`;
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMsgId
            ? {
                ...m,
                streaming: false,
                text: res.ok
                  ? res.text || 'No response returned.'
                  : `${engineLabel} error: ${res.error || 'Unable to complete request.'}`,
                error: !res.ok,
                meta: `${engineLabel} · ${formatElapsed(ms)}`,
              }
            : m
        )
      );
      activeRequestIdRef.current = null;
      activeMsgIdRef.current = null;
      setLoading(false);
      setStreamStatus('');
      return;
    }

    if (bridge?.codexStream && activeNote) {
      const res = await bridge.codexStream({
        requestId,
        prompt: q,
        noteTitle: activeNote.title,
        noteContent: groundedContent,
        model: codexModel,
        effort: codexEffort,
        vaultNotes: notes.map((n) => ({ id: n.id, title: n.title, folder: n.folder })),
      });

      // Fallback finalization in case stream 'done'/'error' event was missed
      if (activeRequestIdRef.current === requestId) {
        const ms = res.elapsedMs || Date.now() - startedAtRef.current;
        const engineLabel = formatEngineLabel(res.engine);
        const effortTag =
          (codexEffort as string) === 'auto' && res.resolvedEffort
            ? `auto→${res.resolvedEffort}`
            : res.resolvedEffort || codexEffort;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  streaming: false,
                  text: res.ok
                    ? res.text || m.text
                    : res.cancelled
                      ? m.text || `Stopped after ${formatElapsed(ms)}.`
                      : `Codex error: ${res.error || 'Unable to reach local Codex CLI.'}`,
                  error: !res.ok && !res.cancelled,
                  traces: res.trace?.length ? res.trace : m.traces,
                  meta: res.ok
                    ? `${engineLabel} · ${effortTag} · ${formatElapsed(ms)}`
                    : `${res.cancelled ? 'Cancelled' : 'Failed'} · ${formatElapsed(ms)}`,
                }
              : m
          )
        );
        activeRequestIdRef.current = null;
        activeMsgIdRef.current = null;
        setLoading(false);
        setStreamStatus('');
        refreshRuntimeInfo();
      }
      return;
    }

    // Legacy non-streaming IPC fallback
    if (bridge?.codexAsk && activeNote) {
      const res = await bridge.codexAsk({
        prompt: q,
        noteTitle: activeNote.title,
        noteContent: activeNote.content,
        model: codexModel,
        effort: codexEffort,
      });
      activeRequestIdRef.current = null;
      activeMsgIdRef.current = null;
      setLoading(false);
      setStreamStatus('');
      if (res.ok && res.text) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  streaming: false,
                  traces: [
                    {
                      id: `ask-${now}`,
                      label: `codex_exec(${codexModel}, effort=${codexEffort})`,
                      status: 'completed',
                    },
                  ],
                  meta: `${codexModel} · ${codexEffort} · ${((res.elapsedMs || 0) / 1000).toFixed(1)}s`,
                  text: res.text || '',
                }
              : m
          )
        );
      } else {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  streaming: false,
                  error: true,
                  text: `Codex error: ${res.error || 'Unable to reach local Codex CLI. Run `codex login` or click the status badge above.'}`,
                }
              : m
          )
        );
      }
      return;
    }

    // Browser dev-mode fallback
    activeRequestIdRef.current = null;
    activeMsgIdRef.current = null;
    setLoading(false);
    setStreamStatus('');
    setMessages((prev) =>
      prev.map((m) =>
        m.id === assistantMsgId
          ? {
              ...m,
              streaming: false,
              text: 'Live Codex streaming runs inside the Electron desktop app. You can still test **Edit Note** diff previews and **Generate Practice Set** right here.',
            }
          : m
      )
    );
  };

  // Dynamic Inspector resolution: works with BOTH sample GRAPH_NODES and live vault notes!
  const inspectorData = useMemo(() => {
    const matchedGraphNode = GRAPH_NODES.find((n) => n.id === selectedConceptId);
    const matchedNote =
      notes.find((n) => n.id === selectedConceptId) ||
      (matchedGraphNode?.noteId ? notes.find((n) => n.id === matchedGraphNode.noteId) : undefined) ||
      activeNote;

    if (matchedGraphNode) {
      const linkedEdges = GRAPH_EDGES.filter(
        (e) => e.from === matchedGraphNode.id || e.to === matchedGraphNode.id
      ).map((e) => {
        const otherId = e.from === matchedGraphNode.id ? e.to : e.from;
        const other = GRAPH_NODES.find((n) => n.id === otherId);
        return other
          ? {
              id: other.id,
              direction: e.from === matchedGraphNode.id ? '→' : '←',
              label: other.short,
              relation: e.type,
              noteId: other.noteId,
            }
          : null;
      }).filter((x): x is NonNullable<typeof x> => x !== null);

      const noteLatex =
        matchedNote?.formulaLatex ||
        matchedNote?.content.match(/\$\$([\s\S]+?)\$\$/)?.[1]?.trim();

      return {
        title: matchedGraphNode.label,
        cluster: matchedGraphNode.cluster,
        metricLabel: 'Mastery',
        metricValue: `${matchedGraphNode.mastery}%`,
        latex: noteLatex,
        eqFallback: matchedGraphNode.eq,
        noteId: matchedGraphNode.noteId || matchedNote?.id,
        relations: linkedEdges,
      };
    }

    // Dynamic note-derived inspector for imported Obsidian vaults or new notes
    const note = matchedNote;
    const blockEq = note?.content.match(/\$\$([\s\S]+?)\$\$/)?.[1]?.trim();
    const inlineEq = note?.content.match(/(?<!\$)\$([^$\n]+)\$(?!\$)/)?.[1]?.trim();
    const wikilinks = note
      ? Array.from(note.content.matchAll(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g)).map((m) => m[1].trim())
      : [];
    const relationNames = Array.from(new Set([...wikilinks, ...(note?.backlinks || [])]));
    const relations = relationNames.map((name, idx) => {
      const targetNote = notes.find(
        (n) =>
          n.title.toLowerCase().includes(name.toLowerCase()) ||
          name.toLowerCase().includes(n.title.toLowerCase())
      );
      return {
        id: targetNote?.id || `rel-${idx}`,
        direction: '→',
        label: name,
        relation: wikilinks.includes(name) ? 'Links to' : 'Backlink',
        noteId: targetNote?.id,
      };
    });

    const wordCount = note ? note.content.trim().split(/\s+/).filter(Boolean).length : 0;

    return {
      title: note?.title || 'Untitled Concept',
      cluster: note?.folder || 'Vault',
      metricLabel: 'Length',
      metricValue: `${wordCount} words`,
      latex: note?.formulaLatex || blockEq || inlineEq,
      eqFallback: note?.title || '—',
      noteId: note?.id,
      relations,
    };
  }, [selectedConceptId, notes, activeNote]);

  return (
    <aside className="w-[348px] shrink-0 border-l border-[var(--border)] bg-[var(--rail)] flex flex-col overflow-hidden text-[13px]">
      {/* Segmented Header */}
      <div className="h-11 px-3 border-b border-[var(--border-soft)] flex items-center justify-between shrink-0">
        <div className="inline-flex rounded-[6px] bg-[var(--bg)] border border-[var(--border)] p-0.5 text-[11.5px]">
          <button
            onClick={() => setRightTab('codex')}
            className={`px-2.5 py-0.5 rounded-[4px] flex items-center gap-1.5 ${
              rightTab === 'codex'
                ? 'bg-[var(--surface-elevated)] text-[var(--fg)] fw-510'
                : 'text-[var(--muted)]'
            }`}
          >
            <Sparkles className="w-3 h-3" />
            <span>Codex</span>
          </button>
          <button
            onClick={() => setRightTab('inspector')}
            className={`px-2.5 py-0.5 rounded-[4px] flex items-center gap-1.5 ${
              rightTab === 'inspector'
                ? 'bg-[var(--surface-elevated)] text-[var(--fg)] fw-510'
                : 'text-[var(--muted)]'
            }`}
          >
            <Network className="w-3 h-3" />
            <span>Inspector</span>
          </button>
        </div>

        <button
          onClick={() => setCodexModalOpen(true)}
          className="mono text-[10.5px] text-[var(--muted)] hover:text-[var(--fg)] flex items-center gap-1.5"
          title={
            runtimeInfo?.appServerReady
              ? `Persistent Codex app-server ready${runtimeInfo.ollamaReady ? ` · Local Ollama (${runtimeInfo.ollamaModel})` : ''}`
              : 'Codex connection settings'
          }
        >
          <span
            className="w-1.5 h-1.5 rounded-full"
            style={{
              backgroundColor:
                runtimeInfo?.appServerReady || codexConnected ? '#22c55e' : 'var(--meta)',
            }}
          />
          <span>
            {runtimeInfo?.appServerReady
              ? runtimeInfo.avgLatencyMs
                ? `Warm · ${formatElapsed(runtimeInfo.avgLatencyMs)}`
                : 'Warm Server'
              : runtimeInfo?.ollamaReady
                ? 'Ollama Fast'
                : codexConnected
                  ? codexVersion
                    ? 'Codex Live'
                    : 'Connected'
                  : 'Sign In'}
          </span>
        </button>
      </div>

      {rightTab === 'codex' ? (
        <div className="flex-1 flex flex-col min-h-0">
          {/* Active Note Context Bar */}
          {activeNote && (
            <div className="px-3.5 py-1.5 border-b border-[var(--border-soft)] bg-[var(--bg)]/60 flex items-center justify-between text-[11px] text-[var(--muted)] shrink-0">
              <span className="flex items-center gap-1.5 truncate">
                <FileText className="w-3 h-3 text-[var(--accent)] shrink-0" />
                <span className="truncate">{activeNote.title}</span>
              </span>
              <span
                className={`mono text-[10px] px-1.5 py-0.5 rounded-[4px] border shrink-0 ml-2 ${
                  composerMode === 'edit'
                    ? 'border-[var(--accent)]/40 bg-[var(--accent)]/10 text-[var(--fg)]'
                    : 'border-[var(--border-soft)] bg-[var(--surface)] text-[var(--meta)]'
                }`}
              >
                {composerMode === 'edit' ? 'Edit Preview' : 'Read-Only'}
              </span>
            </div>
          )}

          {/* Messages Feed */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-4 select-text">
            {messages.map((m) => (
              <div key={m.id} className="space-y-1.5">
                {/* Tool & Reasoning Trace Steps */}
                {m.traces && m.traces.length > 0 && (
                  <div className="space-y-1">
                    {m.traces.map((trace) => (
                      <div
                        key={trace.id}
                        className="px-2 py-1 rounded-[5px] border border-[var(--border-soft)] bg-[var(--bg)] text-[10.5px] text-[var(--muted)]"
                      >
                        <div className="mono flex items-center gap-1.5">
                          <Terminal className="w-3 h-3 text-[var(--accent)] shrink-0" />
                          <span className="truncate">{trace.label}</span>
                          {trace.status === 'running' ? (
                            <Loader2 className="w-2.5 h-2.5 ml-auto shrink-0 animate-spin text-[var(--accent)]" />
                          ) : trace.status === 'failed' ? (
                            <AlertCircle className="w-2.5 h-2.5 ml-auto shrink-0 text-red-400" />
                          ) : (
                            <Check className="w-2.5 h-2.5 ml-auto shrink-0 text-emerald-500 opacity-80" />
                          )}
                        </div>
                        {trace.detail && (
                          <div className="mt-1 pl-4 text-[10.5px] leading-snug text-[var(--meta)] line-clamp-2">
                            {trace.detail}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Message Body */}
                {(m.text || m.streaming) && (
                  <div
                    className={`p-3 rounded-[8px] leading-relaxed text-[13px] ${
                      m.role === 'user'
                        ? 'bg-[var(--surface-elevated)] text-[var(--fg)] border border-[var(--border)]'
                        : m.error
                          ? 'border border-red-500/25 bg-red-500/5 text-[var(--fg-2)]'
                          : 'text-[var(--fg-2)]'
                    }`}
                  >
                    {m.role === 'assistant' ? (
                      m.text ? (
                        <MarkdownMathRenderer content={m.text} useSerifHeadings={false} />
                      ) : (
                        <div className="flex items-center gap-2 text-[12px] text-[var(--muted)]">
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--accent)]" />
                          <span>{streamStatus || 'Thinking…'}</span>
                        </div>
                      )
                    ) : (
                      m.text
                    )}
                  </div>
                )}

                {/* Interactive Note Diff Preview Card */}
                {m.proposedEdit && m.proposedEdit.status !== 'dismissed' && (
                  <div className="shell-outer">
                    <div className="px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <FileDiff className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                        <span className="fw-510 text-[var(--fg)] truncate">
                          {m.proposedEdit.summary}
                        </span>
                      </div>
                      <span className="mono text-[10px] shrink-0 flex items-center gap-1">
                        <span className="text-emerald-400">
                          +{m.proposedEdit.diffLines.filter((l) => l.type === 'add').length}
                        </span>
                        {m.proposedEdit.diffLines.some((l) => l.type === 'remove') && (
                          <span className="text-red-400">
                            -{m.proposedEdit.diffLines.filter((l) => l.type === 'remove').length}
                          </span>
                        )}
                      </span>
                    </div>

                    <div className="shell-inner overflow-hidden">
                      <div className="max-h-44 overflow-y-auto mono text-[10.5px] leading-[1.5] py-1.5">
                        {m.proposedEdit.diffLines.map((line, idx) => (
                          <div
                            key={idx}
                            className={`px-2.5 py-0.5 whitespace-pre-wrap break-words ${
                              line.type === 'add'
                                ? 'bg-emerald-500/12 text-emerald-300'
                                : line.type === 'remove'
                                  ? 'bg-red-500/12 text-red-300 line-through opacity-85'
                                  : 'text-[var(--meta)]'
                            }`}
                          >
                            <span className="inline-block w-3.5 select-none opacity-70">
                              {line.type === 'add' ? '+' : line.type === 'remove' ? '-' : ' '}
                            </span>
                            <span>{line.text || ' '}</span>
                          </div>
                        ))}
                      </div>

                      <div className="px-2.5 py-2 border-t border-[var(--border-soft)] bg-[var(--bg)]/70 flex items-center justify-between gap-2">
                        {m.proposedEdit.status === 'pending' && (
                          <>
                            <button
                              onClick={() => dismissProposedEdit(m.id)}
                              className="btn-quiet px-2.5 py-1 rounded-[5px] border border-[var(--border)] bg-[var(--surface)] text-[11px] text-[var(--muted)] hover:text-[var(--fg)] flex items-center gap-1"
                            >
                              <X className="w-3 h-3" />
                              <span>Dismiss</span>
                            </button>
                            <button
                              onClick={() => applyProposedEdit(m.id)}
                              className="btn-tactile px-3 py-1 rounded-[5px] text-[11px] fw-510 flex items-center gap-1"
                              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-on)' }}
                            >
                              <Check className="w-3 h-3" />
                              <span>Approve &amp; Apply</span>
                            </button>
                          </>
                        )}

                        {m.proposedEdit.status === 'applied' && (
                          <>
                            <span className="text-[11px] text-emerald-400 fw-510 flex items-center gap-1">
                              <Check className="w-3 h-3" />
                              <span>Applied to note</span>
                            </span>
                            <button
                              onClick={() => undoProposedEdit(m.id)}
                              className="btn-quiet px-2.5 py-1 rounded-[5px] border border-[var(--border)] bg-[var(--surface)] text-[11px] text-[var(--fg-2)] hover:text-[var(--fg)] flex items-center gap-1"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Undo</span>
                            </button>
                          </>
                        )}

                        {m.proposedEdit.status === 'undone' && (
                          <>
                            <span className="text-[11px] text-[var(--muted)]">Reverted</span>
                            <button
                              onClick={() => applyProposedEdit(m.id)}
                              className="btn-quiet px-2.5 py-1 rounded-[5px] border border-[var(--border)] bg-[var(--surface)] text-[11px] text-[var(--fg-2)] hover:text-[var(--fg)] flex items-center gap-1"
                            >
                              <Check className="w-3 h-3" />
                              <span>Re-apply</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {(m.meta ||
                  (m.role === 'assistant' &&
                    !m.streaming &&
                    !m.error &&
                    !m.proposedEdit &&
                    m.id !== 'm1' &&
                    m.text.trim().length > 0 &&
                    activeNote)) && (
                  <div className="flex items-center justify-between gap-2 px-1">
                    <div className="mono text-[10px] text-[var(--meta)] truncate">
                      {m.meta || ''}
                    </div>
                    {m.role === 'assistant' &&
                      !m.streaming &&
                      !m.error &&
                      !m.proposedEdit &&
                      m.id !== 'm1' &&
                      m.text.trim().length > 0 &&
                      activeNote && (
                        <button
                          type="button"
                          disabled={loading}
                          onClick={() =>
                            handleProposeNoteEdit(
                              `Incorporate the key takeaway or equation from this explanation cleanly into the active note without removing existing content:\n\n${m.text.slice(0, 1200)}`,
                              `Suggest edit from Codex reply`
                            )
                          }
                          className="btn-quiet px-2 py-0.5 rounded-[5px] border border-[var(--border)] bg-[var(--surface)] text-[10.5px] text-[var(--fg-2)] hover:text-[var(--fg)] flex items-center gap-1 shrink-0 disabled:opacity-45"
                        >
                          <FileDiff className="w-2.5 h-2.5 text-[var(--accent)]" />
                          <span>Suggest Edit</span>
                        </button>
                      )}
                  </div>
                )}
              </div>
            ))}

            {/* Live Running Footer Indicator with Elapsed Time + Cancel */}
            {loading && (
              <div className="px-3 py-2 rounded-[8px] border border-[var(--border-soft)] bg-[var(--bg)] flex items-center justify-between gap-2 text-[11.5px] text-[var(--muted)]">
                <div className="flex items-center gap-2 min-w-0">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--accent)] shrink-0" />
                  <span className="truncate">{streamStatus || `Running ${codexModel}…`}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="mono text-[11px] text-[var(--fg)]">
                    {(elapsedMs / 1000).toFixed(1)}s
                  </span>
                  <button
                    onClick={handleCancel}
                    title="Stop generation"
                    className="btn-quiet px-2 py-0.5 rounded-[5px] border border-red-500/30 bg-red-500/10 text-[10.5px] text-red-400 hover:bg-red-500/20 flex items-center gap-1 fw-510"
                  >
                    <Square className="w-2.5 h-2.5 fill-current" />
                    <span>Stop</span>
                  </button>
                </div>
              </div>
            )}

            <div ref={feedEndRef} />
          </div>

          {/* Model + Reasoning Effort Controls & Agent Actions */}
          <div className="p-3 border-t border-[var(--border-soft)] space-y-2 bg-[var(--rail)]">
            <div className="flex items-center gap-2">
              <select
                value={codexModel}
                onChange={(e) => setCodexModel(e.target.value)}
                aria-label="Codex Model"
                className="flex-1 h-7 px-2 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[11.5px] text-[var(--fg)] outline-none"
              >
                {CODEX_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>

              <select
                value={codexEffort as string}
                onChange={(e) => setCodexEffort(e.target.value as ReasoningEffort)}
                aria-label="Reasoning Effort"
                className="w-32 h-7 px-2 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[11.5px] text-[var(--fg)] outline-none"
              >
                {effortOptions.map((ef) => (
                  <option key={ef.id} value={ef.id}>
                    Effort: {ef.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Agentic Action Strip: Ask (Read-Only) vs Opt-in Edit Note + Generate Practice */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5">
                <div className="inline-flex rounded-[6px] bg-[var(--bg)] border border-[var(--border)] p-0.5 text-[11px] shrink-0">
                  <button
                    type="button"
                    onClick={() => setComposerMode('ask')}
                    className={`px-2 py-0.5 rounded-[4px] ${
                      composerMode === 'ask'
                        ? 'bg-[var(--surface-elevated)] text-[var(--fg)] fw-510'
                        : 'text-[var(--muted)]'
                    }`}
                  >
                    Ask
                  </button>
                  <button
                    type="button"
                    onClick={() => setComposerMode('edit')}
                    className={`px-2 py-0.5 rounded-[4px] flex items-center gap-1 ${
                      composerMode === 'edit'
                        ? 'bg-[var(--surface-elevated)] text-[var(--fg)] fw-510'
                        : 'text-[var(--muted)]'
                    }`}
                  >
                    <FileDiff className="w-3 h-3" />
                    <span>Edit Note</span>
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!activeNote}
                  onClick={() => {
                    if (activeNote) void startBackgroundQuiz(activeNote, codexModel, codexEffort);
                  }}
                  title="Generate a Practice Quiz in the background"
                  className="btn-quiet flex-1 h-7 px-2 rounded-[6px] border border-[var(--border-soft)] bg-[var(--surface)] text-[11px] text-[var(--muted)] hover:text-[var(--fg)] flex items-center justify-center gap-1 disabled:opacity-50"
                >
                  <BookOpen className="w-3 h-3 shrink-0" />
                  <span className="truncate">Quiz</span>
                </button>
                <button
                  type="button"
                  disabled={!activeNote}
                  onClick={() => {
                    if (activeNote) void startBackgroundReport(activeNote, 'report', codexModel, codexEffort);
                  }}
                  title="Generate a Deep-Dive Report in the background"
                  className="btn-quiet h-7 px-2 rounded-[6px] border border-[var(--border-soft)] bg-[var(--surface)] text-[11px] text-[var(--muted)] hover:text-[var(--fg)] flex items-center justify-center gap-1 disabled:opacity-50"
                >
                  <FileText className="w-3 h-3 shrink-0" />
                  <span>Report</span>
                </button>
              </div>
              <div className="px-0.5 text-[10.5px] text-[var(--meta)] flex items-center justify-between">
                <span>Read-only by default · Edits only when requested &amp; approved</span>
              </div>
            </div>

            <form onSubmit={sendPrompt}>
              <div className="flex items-center gap-1.5 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5">
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  disabled={loading}
                  placeholder={
                    composerMode === 'edit'
                      ? 'Describe edit to preview diff…'
                      : 'Ask Codex or type /edit …'
                  }
                  className="w-full bg-transparent text-[12.5px] text-[var(--fg)] placeholder:text-[var(--meta)] outline-none"
                />
                {loading ? (
                  <button
                    type="button"
                    onClick={handleCancel}
                    aria-label="Stop generation"
                    className="w-7 h-7 rounded-[6px] flex items-center justify-center shrink-0 border border-red-500/35 bg-red-500/15 text-red-400 hover:bg-red-500/25"
                  >
                    <Square className="w-3 h-3 fill-current" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!input.trim()}
                    aria-label="Send prompt"
                    className="w-7 h-7 rounded-[6px] flex items-center justify-center shrink-0 btn-tactile disabled:opacity-45"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-on)' }}
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col justify-between p-3.5 overflow-y-auto">
          <div className="space-y-4">
            <div>
              <div className="text-[10.5px] uppercase tracking-[0.06em] text-[var(--meta)] fw-510">
                Selected Concept
              </div>
              <h3 className="text-[15px] font-semibold text-[var(--fg)] leading-snug mt-1">
                {inspectorData.title}
              </h3>
            </div>

            <div className="rounded-[7px] border border-[var(--border-soft)] bg-[var(--surface)] divide-y divide-[var(--border-soft)] text-[12px]">
              <div className="px-3 py-2 flex justify-between">
                <span className="text-[var(--muted)]">Cluster</span>
                <span className="text-[var(--fg)] fw-510">{inspectorData.cluster}</span>
              </div>
              <div className="px-3 py-2 flex justify-between">
                <span className="text-[var(--muted)]">{inspectorData.metricLabel}</span>
                <span className="mono text-[var(--fg)]">{inspectorData.metricValue}</span>
              </div>
            </div>

            <div className="rounded-[7px] border border-[var(--border-soft)] bg-[var(--surface)] px-3 py-3 text-center overflow-x-auto">
              {inspectorData.latex ? (
                <MathBlock latex={inspectorData.latex} display />
              ) : (
                <div className="serif-heading text-[18px] text-[var(--fg)]">
                  {inspectorData.eqFallback}
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="text-[10.5px] uppercase tracking-[0.06em] text-[var(--meta)] fw-510">
                Document Outline
              </div>
              {(() => {
                const outline = activeNote ? extractDocumentOutline(activeNote.content) : [];
                if (outline.length === 0) {
                  return (
                    <div className="px-2.5 py-2 rounded-[6px] border border-[var(--border-soft)] bg-[var(--surface)] text-[11.5px] text-[var(--muted)]">
                      Add <span className="mono"># Headings</span> to navigate your note structure.
                    </div>
                  );
                }
                return (
                  <div className="space-y-0.5">
                    {outline.map((h, i) => (
                      <div
                        key={`${h.line}-${i}`}
                        className="group flex items-center gap-1 rounded-[5px] hover:bg-[var(--surface)] transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            const els = document.querySelectorAll('.mushin-wysiwyg h1, .mushin-wysiwyg h2, .mushin-wysiwyg h3, h1, h2, h3');
                            for (const el of Array.from(els)) {
                              if (el.textContent?.trim() === h.text) {
                                el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                const htmlEl = el as HTMLElement;
                                const prevBg = htmlEl.style.backgroundColor;
                                const prevRadius = htmlEl.style.borderRadius;
                                htmlEl.style.transition = 'background-color 300ms ease';
                                htmlEl.style.backgroundColor = 'rgba(139, 92, 246, 0.16)';
                                htmlEl.style.borderRadius = '6px';
                                window.setTimeout(() => {
                                  htmlEl.style.backgroundColor = prevBg;
                                  htmlEl.style.borderRadius = prevRadius;
                                }, 950);
                                break;
                              }
                            }
                          }}
                          className="btn-quiet flex-1 text-left py-1.5 text-[12px] text-[var(--fg-2)] hover:text-[var(--fg)] truncate cursor-pointer"
                          style={{ paddingLeft: `${8 + (h.level - 1) * 12}px`, paddingRight: '4px' }}
                        >
                          {h.text}
                        </button>
                        {activeNote && (
                          <button
                            type="button"
                            title={`Copy [[${activeNote.title}#${h.text}]]`}
                            onClick={(e) => {
                              e.stopPropagation();
                              navigator.clipboard
                                ?.writeText(`[[${activeNote.title}#${h.text}]]`)
                                .then(() => showToast(`Copied section link: #${h.text}`))
                                .catch(() => {});
                            }}
                            className="opacity-0 group-hover:opacity-100 transition-opacity px-1.5 py-0.5 mr-1 rounded text-[10px] mono text-[var(--meta)] hover:text-[var(--fg)] cursor-pointer shrink-0"
                          >
                            #
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>

            <div className="space-y-1.5">
              <div className="text-[10.5px] uppercase tracking-[0.06em] text-[var(--meta)] fw-510">
                Typed Relations
              </div>
              {inspectorData.relations.length > 0 ? (
                inspectorData.relations.map((rel, i) => (
                  <button
                    key={`${rel.id}-${i}`}
                    onClick={() => {
                      setSelectedConcept(rel.id);
                      if (rel.noteId && !GRAPH_NODES.some((n) => n.id === rel.id)) {
                        setActiveNote(rel.noteId);
                      }
                    }}
                    className="btn-quiet w-full text-left px-2.5 py-2 rounded-[6px] border border-[var(--border-soft)] bg-[var(--surface)] flex items-center justify-between text-[12px]"
                  >
                    <span className="text-[var(--fg-2)] truncate">
                      {rel.direction} {rel.label}
                    </span>
                    <span className="text-[10.5px] text-[var(--meta)] ml-1 shrink-0">
                      {rel.relation}
                    </span>
                  </button>
                ))
              ) : (
                <div className="px-2.5 py-2 rounded-[6px] border border-[var(--border-soft)] bg-[var(--surface)] text-[11.5px] text-[var(--muted)]">
                  Add <span className="mono">[[wikilinks]]</span> in this note to surface typed
                  relations here.
                </div>
              )}
            </div>

            {/* Semantic & Symbolic Related Notes (Offline TF-IDF Cosine RAG) */}
            {activeNote &&
              (() => {
                const related = findRelatedNotes(activeNote, notes, 3);
                if (related.length === 0) return null;
                return (
                  <div className="space-y-1.5">
                    <div className="text-[10.5px] uppercase tracking-[0.06em] text-[var(--meta)] fw-510">
                      Semantically Related Notes
                    </div>
                    {related.map((rel) => (
                      <button
                        key={rel.noteId}
                        onClick={() => setActiveNote(rel.noteId)}
                        className="btn-quiet w-full text-left px-2.5 py-2 rounded-[6px] border border-[var(--border-soft)] bg-[var(--surface)] hover:border-[var(--accent)] space-y-0.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-[12px]">
                          <span className="text-[var(--fg)] fw-510 truncate">{rel.title}</span>
                          <span className="mono text-[10px] text-[var(--accent)] shrink-0">
                            {Math.round(rel.score * 100)}%
                          </span>
                        </div>
                        <div className="mono text-[10px] text-[var(--meta)] truncate">
                          Shared: {rel.sharedTerms.join(', ')}
                        </div>
                      </button>
                    ))}
                  </div>
                );
              })()}

            {/* Quick-Insert STEM Physical Constants */}
            <div className="space-y-1.5">
              <div className="text-[10.5px] uppercase tracking-[0.06em] text-[var(--meta)] fw-510">
                STEM Constants (Click to Insert)
              </div>
              <div className="grid grid-cols-2 gap-1">
                {STEM_CONSTANTS.map((c) => (
                  <button
                    key={c.symbol}
                    onClick={() => {
                      if (!activeNote) return;
                      updateNoteContent(
                        activeNote.id,
                        `${activeNote.content.trimEnd()}\n\n$${c.latex}$`
                      );
                      showToast(`Inserted ${c.name} (${c.symbol})`);
                    }}
                    title={`${c.name}: ${c.value} ${c.unit}`}
                    className="btn-quiet px-2 py-1.5 rounded-[5px] border border-[var(--border-soft)] bg-[var(--surface)] hover:border-[var(--accent)] text-left"
                  >
                    <div className="flex items-center justify-between gap-1 text-[11px]">
                      <span className="mono fw-510 text-[var(--accent)]">{c.symbol}</span>
                      <span className="mono text-[9.5px] text-[var(--meta)] truncate">{c.unit}</span>
                    </div>
                    <div className="mono text-[10px] text-[var(--muted)] truncate">{c.value}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Instant Offline STEM Unit Converter */}
            <div className="space-y-1.5">
              <div className="text-[10.5px] uppercase tracking-[0.06em] text-[var(--meta)] fw-510">
                Unit Converter
              </div>
              <div className="p-2.5 rounded-[7px] border border-[var(--border-soft)] bg-[var(--surface)] space-y-2 text-[11px]">
                <div className="flex flex-wrap gap-1">
                  {(Object.keys(UNIT_CATEGORIES) as UnitCategory[]).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        setUnitCat(cat);
                        const units = UNIT_CATEGORIES[cat].units;
                        setUnitFrom(units[0].id);
                        setUnitTo(units[1]?.id || units[0].id);
                      }}
                      className={`px-1.5 py-0.5 rounded-[4px] border text-[10px] ${
                        unitCat === cat
                          ? 'border-[var(--accent)] bg-[var(--surface-elevated)] text-[var(--fg)] fw-510'
                          : 'border-[var(--border-soft)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--fg)]'
                      }`}
                    >
                      {UNIT_CATEGORIES[cat].label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    value={unitVal}
                    onChange={(e) => setUnitVal(e.target.value)}
                    className="w-16 h-7 px-1.5 rounded-[5px] border border-[var(--border)] bg-[var(--bg)] mono text-[11px] text-[var(--fg)] outline-none focus:border-[var(--accent)]"
                  />
                  <select
                    value={unitFrom}
                    onChange={(e) => setUnitFrom(e.target.value)}
                    className="h-7 px-1 rounded-[5px] border border-[var(--border)] bg-[var(--bg)] mono text-[11px] text-[var(--fg)] outline-none"
                  >
                    {UNIT_CATEGORIES[unitCat].units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                  <span className="text-[var(--meta)]">→</span>
                  <select
                    value={unitTo}
                    onChange={(e) => setUnitTo(e.target.value)}
                    className="h-7 px-1 rounded-[5px] border border-[var(--border)] bg-[var(--bg)] mono text-[11px] text-[var(--fg)] outline-none"
                  >
                    {UNIT_CATEGORIES[unitCat].units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                </div>
                {(() => {
                  const res = convertUnit(unitCat, Number(unitVal), unitFrom, unitTo);
                  const formatted = res !== null ? formatConvertedValue(res) : '—';
                  const fromLabel = UNIT_CATEGORIES[unitCat].units.find((u) => u.id === unitFrom)?.label || unitFrom;
                  const toLabel = UNIT_CATEGORIES[unitCat].units.find((u) => u.id === unitTo)?.label || unitTo;
                  return (
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--border-soft)]">
                      <span className="mono text-[11.5px] text-[var(--accent)] fw-510 truncate">
                        = {formatted} {toLabel}
                      </span>
                      {res !== null && activeNote && (
                        <button
                          type="button"
                          onClick={() => {
                            updateNoteContent(
                              activeNote.id,
                              `${activeNote.content.trimEnd()}\n\n$${unitVal}\\,\\mathrm{${fromLabel}} = ${formatted}\\,\\mathrm{${toLabel}}$`
                            );
                            showToast(`Inserted ${formatted} ${toLabel}`);
                          }}
                          className="text-[10px] text-[var(--muted)] hover:text-[var(--fg)] shrink-0"
                        >
                          Insert
                        </button>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>

            {/* BibTeX & Academic Citation Builder */}
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => setCiteOpen((v) => !v)}
                className="w-full flex items-center justify-between text-[10.5px] uppercase tracking-[0.06em] text-[var(--meta)] hover:text-[var(--fg)] fw-510"
              >
                <span>BibTeX / Citation Builder</span>
                <span className="mono">{citeOpen ? '−' : '+'}</span>
              </button>
              {citeOpen && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!activeNote || !citeAuthor.trim() || !citeTitle.trim()) return;
                    const inline = formatInlineCitation({
                      author: citeAuthor,
                      title: citeTitle,
                      year: citeYear || '2026',
                      identifier: citeId,
                    });
                    const bib = formatBibtex({
                      author: citeAuthor,
                      title: citeTitle,
                      year: citeYear || '2026',
                      identifier: citeId,
                    });
                    updateNoteContent(
                      activeNote.id,
                      `${activeNote.content.trimEnd()}\n\n> ${inline}\n\n\`\`\`bibtex\n${bib}\n\`\`\``
                    );
                    setCiteAuthor('');
                    setCiteTitle('');
                    setCiteId('');
                    setCiteOpen(false);
                    showToast('Inserted citation & BibTeX block');
                  }}
                  className="p-2.5 rounded-[7px] border border-[var(--border-soft)] bg-[var(--surface)] space-y-1.5 text-[11px]"
                >
                  <input
                    value={citeAuthor}
                    onChange={(e) => setCiteAuthor(e.target.value)}
                    placeholder="Author (e.g. Gilbert Strang)"
                    className="w-full h-7 px-2 rounded-[5px] border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] outline-none focus:border-[var(--accent)]"
                  />
                  <input
                    value={citeTitle}
                    onChange={(e) => setCiteTitle(e.target.value)}
                    placeholder="Paper / Book Title"
                    className="w-full h-7 px-2 rounded-[5px] border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] outline-none focus:border-[var(--accent)]"
                  />
                  <div className="flex gap-1.5">
                    <input
                      value={citeYear}
                      onChange={(e) => setCiteYear(e.target.value)}
                      placeholder="Year"
                      className="w-16 h-7 px-2 rounded-[5px] border border-[var(--border)] bg-[var(--bg)] mono text-[var(--fg)] outline-none focus:border-[var(--accent)]"
                    />
                    <input
                      value={citeId}
                      onChange={(e) => setCiteId(e.target.value)}
                      placeholder="DOI or arXiv ID (optional)"
                      className="flex-1 h-7 px-2 rounded-[5px] border border-[var(--border)] bg-[var(--bg)] mono text-[var(--fg)] outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={!citeAuthor.trim() || !citeTitle.trim() || !activeNote}
                    className="btn-tactile w-full h-7 rounded-[5px] text-[11px] fw-510 disabled:opacity-45"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-on)' }}
                  >
                    Insert Citation &amp; BibTeX
                  </button>
                </form>
              )}
            </div>

            <InspectorPowerTools
              activeNote={activeNote}
              onInsert={(text, toast) => {
                if (!activeNote) {
                  showToast('Open a note first to insert');
                  return;
                }
                updateNoteContent(activeNote.id, `${activeNote.content.trimEnd()}\n\n${text}`);
                showToast(toast);
              }}
              showToast={showToast}
            />
          </div>

          <div className="pt-3 border-t border-[var(--border-soft)] space-y-2">
            <button
              disabled={isGeneratingPractice || !activeNote}
              onClick={() => {
                if (inspectorData.noteId && inspectorData.noteId !== activeNote?.id) {
                  const target = notes.find((n) => n.id === inspectorData.noteId);
                  if (target) {
                    setActiveNote(target.id);
                    setMode('practice');
                    generateForNote(target, codexModel, codexEffort, 4);
                    return;
                  }
                }
                handleGeneratePractice();
              }}
              className="btn-tactile w-full h-8 rounded-[6px] text-[12.5px] fw-510 flex items-center justify-center gap-1.5 disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-on)' }}
            >
              {isGeneratingPractice ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <BookOpen className="w-3.5 h-3.5" />
              )}
              <span>
                {isGeneratingPractice ? 'Generating Practice…' : 'Generate Practice Set'}
              </span>
            </button>
            {inspectorData.noteId && (
              <button
                onClick={() => setActiveNote(inspectorData.noteId!)}
                className="btn-quiet w-full h-8 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] text-[12.5px] fw-510 text-[var(--fg)] flex items-center justify-center gap-1.5"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Open Linked Note</span>
              </button>
            )}
          </div>
        </div>
      )}
    </aside>
  );
};
