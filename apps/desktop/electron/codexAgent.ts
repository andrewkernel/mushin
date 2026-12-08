import type { BrowserWindow, IpcMain } from 'electron';
import { execFile, spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export type CodexEngineKind = 'app-server' | 'codex' | 'ollama' | 'fallback';
export type ConcreteReasoningEffort = 'low' | 'medium' | 'high' | 'xhigh';
export type EffortInput = 'auto' | ConcreteReasoningEffort | string;

export interface CodexStreamPayload {
  requestId: string;
  prompt: string;
  noteTitle: string;
  noteContent: string;
  model: string;
  effort: EffortInput;
  vaultNotes?: Array<{ id: string; title: string; folder: string }>;
}

export interface CodexTraceItem {
  id: string;
  label: string;
  detail?: string;
  status: 'running' | 'completed' | 'failed';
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
  resolvedEffort?: ConcreteReasoningEffort;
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
  resolvedEffort?: ConcreteReasoningEffort;
  cancelled?: boolean;
  trace: CodexTraceItem[];
}

export interface CodexGeneratePracticePayload {
  noteId: string;
  noteTitle: string;
  noteContent: string;
  model?: string;
  effort?: EffortInput;
  count?: number;
  customPrompt?: string;
}

export interface GeneratedPracticeQuestion {
  id: string;
  concept: string;
  prompt: string;
  latex?: string;
  options: string[];
  correctIndex: number;
  hint: string;
  explanation: string;
  sourceNote: string;
  difficulty?: 'Core' | 'Applied' | 'Synthesis';
  verificationSteps?: string[];
}

export interface CodexGeneratePracticeResult {
  ok: boolean;
  questions: GeneratedPracticeQuestion[];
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
  effort?: EffortInput;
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

export interface CodexRuntimeInfo {
  appServerReady: boolean;
  ollamaReady: boolean;
  ollamaModel: string | null;
  codexVersion: string;
  avgLatencyMs: number | null;
  defaultModel: string | null;
}

interface ActiveExecRun {
  child: ChildProcess;
  cancelled: boolean;
  startedAt: number;
}

const activeExecRuns = new Map<string, ActiveExecRun>();
const unsupportedModels = new Set<string>();
const recentLatenciesMs: number[] = [];

let cachedCodexVersion = '';
let ollamaReadyState = false;
let ollamaModelState: string | null = null;
let warmupPromise: Promise<void> | null = null;

function recordLatency(ms: number) {
  if (!Number.isFinite(ms) || ms <= 0) return;
  recentLatenciesMs.push(ms);
  if (recentLatenciesMs.length > 20) recentLatenciesMs.shift();
}

function getAverageLatencyMs(): number | null {
  if (recentLatenciesMs.length === 0) return null;
  const sum = recentLatenciesMs.reduce((a, b) => a + b, 0);
  return Math.round(sum / recentLatenciesMs.length);
}

export function resolveCodexBinary(): string | null {
  const candidates = [
    '/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex',
    '/opt/homebrew/bin/codex',
    '/usr/local/bin/codex',
    path.join(os.homedir(), '.local', 'bin', 'codex'),
  ];
  for (const c of candidates) {
    if (fsSync.existsSync(c)) return c;
  }
  return 'codex';
}

function sendStreamEvent(getMainWindow: () => BrowserWindow | null, event: CodexStreamEvent) {
  const win = getMainWindow();
  if (win && !win.isDestroyed()) {
    win.webContents.send('codex:stream-event', event);
  }
}

function isUnsupportedModelError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes('not supported when using codex') ||
    lower.includes('model_not_found') ||
    lower.includes('unsupported model') ||
    lower.includes('does not exist')
  );
}

// ─── Smart Task-Based Effort Routing ────────────────────────────────────

export function resolveReasoningEffort(
  effort: EffortInput | undefined,
  prompt: string,
  task: 'chat' | 'edit' | 'practice' | 'math' = 'chat'
): ConcreteReasoningEffort {
  const norm = (effort || 'auto').toLowerCase().trim();
  if (norm === 'low' || norm === 'medium' || norm === 'high' || norm === 'xhigh') {
    return norm;
  }

  // Deterministic 'auto' routing
  if (task === 'math') return 'low';
  const lower = prompt.toLowerCase();

  const highSignals =
    /\b(deep|rigorous|rigorously|prove|proof|exam|formal proof|theorem|comprehensive|derive from first principles|full derivation|step[- ]by[- ]step proof)\b/i;
  if (highSignals.test(lower)) {
    return 'high';
  }

  if (task === 'edit' || task === 'practice') {
    return 'medium';
  }

  const mediumSignals =
    /\b(derive|derivation|solve|calculate|compute|multi[- ]step|verify|check my|why does|compare|contrast|integrate|differentiate|eigen|matrix|equation|debug|implement|transform)\b/i;
  const quickSignals =
    /\b(define|definition|what is|what's|summarize|summary|tl;?dr|briefly|quick|meaning of|intuition|in one sentence|list)\b/i;

  if (quickSignals.test(lower) && !mediumSignals.test(lower)) {
    return 'low';
  }
  if (mediumSignals.test(lower) || prompt.length > 180) {
    return 'medium';
  }
  return 'low';
}

// ─── Tight Context Slicing ──────────────────────────────────────────────

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'what', 'when', 'where',
  'how', 'why', 'does', 'are', 'was', 'were', 'have', 'has', 'had', 'can', 'could', 'would',
  'should', 'about', 'note', 'notes', 'explain', 'please', 'tell', 'show', 'give', 'using',
]);

export function sliceRelevantNoteContext(
  noteTitle: string,
  noteContent: string,
  prompt: string,
  maxChars = 1800
): string {
  const clean = noteContent.trim();
  if (clean.length <= maxChars) return clean;

  // Build compact heading outline
  const headings = Array.from(clean.matchAll(/^(#{1,3}\s+.+)$/gm))
    .map((m) => m[1].trim())
    .slice(0, 12);
  const outlineBlock = headings.length > 0 ? `Outline:\n${headings.join('\n')}\n\n` : '';

  const blocks = clean
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  const queryTokens = Array.from(
    new Set(
      prompt
        .toLowerCase()
        .replace(/[^a-z0-9_\\]+/g, ' ')
        .split(/\s+/)
        .filter((t) => t.length >= 3 && !STOP_WORDS.has(t))
    )
  );

  const scored = blocks.map((block, index) => {
    const lower = block.toLowerCase();
    let score = 0;
    for (const tok of queryTokens) {
      if (lower.includes(tok)) score += 3;
    }
    if (block.includes('$$')) score += 1.5;
    if (block.startsWith('#')) score += 0.8;
    if (index === 0) score += 1.2;
    if (lower.includes(noteTitle.toLowerCase().slice(0, 16))) score += 0.5;
    return { block, index, score };
  });

  // Always pick top 3 highest-scoring blocks, then sort back into natural reading order
  const selected = scored
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, 4)
    .sort((a, b) => a.index - b.index);

  let budget = Math.max(400, maxChars - outlineBlock.length);
  const chosenBlocks: string[] = [];
  for (const item of selected) {
    if (item.block.length <= budget) {
      chosenBlocks.push(item.block);
      budget -= item.block.length + 2;
    } else if (chosenBlocks.length === 0) {
      chosenBlocks.push(item.block.slice(0, budget));
      break;
    }
  }

  return `${outlineBlock}${chosenBlocks.join('\n\n')}`.slice(0, maxChars);
}

// ─── Persistent Warm `codex app-server` Daemon ──────────────────────────

type ThreadLane = 'qa' | 'math';

interface PendingRpc {
  resolve: (value: unknown) => void;
  reject: (err: Error) => void;
  timer: NodeJS.Timeout;
}

interface ActiveAppServerTurn {
  requestId: string;
  threadId: string;
  turnId: string;
  startedAt: number;
  modelUsed: string;
  resolvedEffort: ConcreteReasoningEffort;
  emitToRenderer: boolean;
  getMainWindow: () => BrowserWindow | null;
  accumulatedText: string;
  trace: CodexTraceItem[];
  cancelled: boolean;
  lastError: string;
  timeout: NodeJS.Timeout;
  resolve: (res: {
    ok: boolean;
    text: string;
    error?: string;
    cancelled?: boolean;
    modelUsed: string;
    trace: CodexTraceItem[];
  }) => void;
}

class PersistentCodexAppServer {
  private child: ChildProcess | null = null;
  private stdoutBuffer = '';
  private nextRpcId = 1;
  private pendingRpc = new Map<number, PendingRpc>();
  private activeTurnsByTurnId = new Map<string, ActiveAppServerTurn>();
  private activeTurnIdByRequestId = new Map<string, string>();
  private startPromise: Promise<void> | null = null;
  private ready = false;
  private shuttingDown = false;
  private defaultModel: string | null = null;

  private laneThreadIds: Record<ThreadLane, string | null> = { qa: null, math: null };
  private laneTurnCounts: Record<ThreadLane, number> = { qa: 0, math: 0 };
  private laneLocks: Record<ThreadLane, Promise<void>> = {
    qa: Promise.resolve(),
    math: Promise.resolve(),
  };

  isReady(): boolean {
    return this.ready && this.child !== null && !this.child.killed;
  }

  getDefaultModel(): string | null {
    return this.defaultModel;
  }

  async ensureStarted(): Promise<void> {
    if (this.isReady()) return;
    if (this.startPromise) return this.startPromise;

    this.shuttingDown = false;
    this.startPromise = this.spawnAndInitialize().finally(() => {
      this.startPromise = null;
    });
    return this.startPromise;
  }

  private async spawnAndInitialize(): Promise<void> {
    const bin = resolveCodexBinary();
    if (!bin) throw new Error('Codex CLI not found.');

    this.killChildQuietly();

    const child = spawn(bin, ['app-server', '--stdio'], {
      stdio: ['pipe', 'pipe', 'pipe'],
      env: process.env,
    });
    this.child = child;
    this.stdoutBuffer = '';
    this.ready = false;
    this.laneThreadIds = { qa: null, math: null };
    this.laneTurnCounts = { qa: 0, math: 0 };

    child.stdout?.on('data', (chunk: Buffer) => {
      this.stdoutBuffer += chunk.toString('utf8');
      let nl = this.stdoutBuffer.indexOf('\n');
      while (nl !== -1) {
        const line = this.stdoutBuffer.slice(0, nl).trim();
        this.stdoutBuffer = this.stdoutBuffer.slice(nl + 1);
        if (line.startsWith('{')) {
          this.handleMessageLine(line);
        }
        nl = this.stdoutBuffer.indexOf('\n');
      }
    });

    child.stderr?.on('data', () => {
      // Drain stderr so the child process pipe never blocks
    });

    const onProcessGone = (reason: string) => {
      if (this.child !== child) return;
      this.ready = false;
      this.child = null;
      this.laneThreadIds = { qa: null, math: null };
      this.laneTurnCounts = { qa: 0, math: 0 };

      for (const [, p] of Array.from(this.pendingRpc.entries())) {
        clearTimeout(p.timer);
        p.reject(new Error(reason));
      }
      this.pendingRpc.clear();

      for (const [turnId, turn] of Array.from(this.activeTurnsByTurnId.entries())) {
        clearTimeout(turn.timeout);
        this.activeTurnsByTurnId.delete(turnId);
        this.activeTurnIdByRequestId.delete(turn.requestId);
        turn.resolve({
          ok: false,
          text: turn.accumulatedText,
          error: reason,
          cancelled: turn.cancelled,
          modelUsed: turn.modelUsed,
          trace: turn.trace,
        });
      }
    };

    child.on('error', (err) => onProcessGone(`Codex app-server error: ${err.message}`));
    child.on('close', (code) => {
      onProcessGone(`Codex app-server exited (code ${code ?? 'unknown'})`);
      // Auto-reconnect in the background if not intentionally shutting down
      if (!this.shuttingDown) {
        setTimeout(() => {
          if (!this.shuttingDown && !this.isReady()) {
            this.ensureStarted().catch(() => {});
          }
        }, 1500);
      }
    });

    await this.sendRpc(
      'initialize',
      {
        clientInfo: { name: 'mushin', title: 'Mushin', version: '0.1.0' },
        capabilities: null,
      },
      10_000
    );
    this.sendNotification('initialized');
    this.ready = true;
  }

  private sendRaw(payload: Record<string, unknown>) {
    if (!this.child?.stdin || this.child.stdin.destroyed) {
      throw new Error('Codex app-server stdin unavailable.');
    }
    this.child.stdin.write(`${JSON.stringify(payload)}\n`);
  }

  private sendNotification(method: string, params?: Record<string, unknown>) {
    const msg: Record<string, unknown> = { jsonrpc: '2.0', method };
    if (params !== undefined) msg.params = params;
    this.sendRaw(msg);
  }

  private sendRpc<T = unknown>(
    method: string,
    params: Record<string, unknown>,
    timeoutMs = 15_000
  ): Promise<T> {
    const id = this.nextRpcId++;
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pendingRpc.delete(id);
        reject(new Error(`RPC ${method} timed out after ${timeoutMs}ms`));
      }, timeoutMs);

      this.pendingRpc.set(id, {
        resolve: (v) => resolve(v as T),
        reject,
        timer,
      });

      try {
        this.sendRaw({ jsonrpc: '2.0', id, method, params });
      } catch (err) {
        clearTimeout(timer);
        this.pendingRpc.delete(id);
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    });
  }

  private handleMessageLine(line: string) {
    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(line) as Record<string, unknown>;
    } catch {
      return;
    }

    // JSON-RPC response
    if (typeof msg.id === 'number' && this.pendingRpc.has(msg.id)) {
      const pending = this.pendingRpc.get(msg.id)!;
      this.pendingRpc.delete(msg.id);
      clearTimeout(pending.timer);
      if (msg.error) {
        const errObj = msg.error as Record<string, unknown>;
        const errMsg =
          typeof errObj.message === 'string' ? errObj.message : JSON.stringify(msg.error);
        pending.reject(new Error(errMsg));
      } else {
        pending.resolve(msg.result);
      }
      return;
    }

    // JSON-RPC server notification
    const method = typeof msg.method === 'string' ? msg.method : '';
    const params = (msg.params || {}) as Record<string, unknown>;
    if (!method) return;

    if (method === 'item/agentMessage/delta') {
      const turnId = extractString(params, 'turnId');
      const delta = extractString(params, 'delta') || '';
      if (!turnId || !delta) return;
      const turn = this.activeTurnsByTurnId.get(turnId);
      if (!turn) return;
      turn.accumulatedText += delta;
      if (turn.emitToRenderer) {
        sendStreamEvent(turn.getMainWindow, {
          requestId: turn.requestId,
          type: 'delta',
          text: delta,
          elapsedMs: Date.now() - turn.startedAt,
          modelUsed: turn.modelUsed,
          engine: 'app-server',
          resolvedEffort: turn.resolvedEffort,
        });
      }
      return;
    }

    if (method === 'item/reasoning/summaryTextDelta' || method === 'item/reasoning/textDelta') {
      const turnId = extractString(params, 'turnId');
      const itemId = extractString(params, 'itemId') || 'reasoning';
      const delta = extractString(params, 'delta') || '';
      if (!turnId) return;
      const turn = this.activeTurnsByTurnId.get(turnId);
      if (!turn) return;

      const existing = turn.trace.find((t) => t.id === itemId);
      const nextDetail = ((existing?.detail || '') + delta).slice(0, 140);
      const traceItem: CodexTraceItem = {
        id: itemId,
        label: 'codex.reasoning',
        detail: nextDetail || undefined,
        status: 'running',
      };
      this.upsertTurnTrace(turn, traceItem);
      return;
    }

    if (method === 'item/started' || method === 'item/completed') {
      const turnId = extractString(params, 'turnId');
      const item = params.item as Record<string, unknown> | undefined;
      if (!turnId || !item) return;
      const turn = this.activeTurnsByTurnId.get(turnId);
      if (!turn) return;

      const itemType = extractString(item, 'type') || '';
      const itemId = extractString(item, 'id') || `item-${Date.now()}`;
      const isCompleted = method === 'item/completed';

      if (itemType === 'agentMessage' || itemType === 'agent_message') {
        const text = extractString(item, 'text') || '';
        if (text && text.length > turn.accumulatedText.length) {
          const delta = text.startsWith(turn.accumulatedText)
            ? text.slice(turn.accumulatedText.length)
            : text;
          turn.accumulatedText = text;
          if (turn.emitToRenderer && delta) {
            sendStreamEvent(turn.getMainWindow, {
              requestId: turn.requestId,
              type: 'delta',
              text: delta,
              elapsedMs: Date.now() - turn.startedAt,
              modelUsed: turn.modelUsed,
              engine: 'app-server',
              resolvedEffort: turn.resolvedEffort,
            });
          }
        }
        return;
      }

      if (itemType === 'reasoning') {
        const summaryArr = Array.isArray(item.summary) ? item.summary : [];
        const detail =
          summaryArr.map((s) => String(s)).join(' ').trim() ||
          extractString(item, 'text') ||
          '';
        this.upsertTurnTrace(turn, {
          id: itemId,
          label: 'codex.reasoning',
          detail: detail ? detail.slice(0, 140) : undefined,
          status: isCompleted ? 'completed' : 'running',
        });
        return;
      }

      if (itemType === 'commandExecution' || itemType === 'command_execution') {
        const cmd = extractString(item, 'command') || 'shell';
        this.upsertTurnTrace(turn, {
          id: itemId,
          label: `shell(${cmd.slice(0, 48)})`,
          status: isCompleted ? 'completed' : 'running',
        });
        return;
      }

      if (itemType === 'mcpToolCall' || itemType === 'mcp_tool_call') {
        const server = extractString(item, 'server') || 'mcp';
        const tool = extractString(item, 'tool') || 'call';
        this.upsertTurnTrace(turn, {
          id: itemId,
          label: `mcp.${server}.${tool}`,
          status: isCompleted ? 'completed' : 'running',
        });
      }
      return;
    }

    if (method === 'error') {
      const turnId = extractString(params, 'turnId');
      const errObj = params.error as Record<string, unknown> | undefined;
      const errMsg = extractString(errObj, 'message') || extractString(params, 'message') || '';
      if (turnId && errMsg) {
        const turn = this.activeTurnsByTurnId.get(turnId);
        if (turn) turn.lastError = errMsg;
      }
      return;
    }

    if (method === 'turn/completed') {
      const turnObj = params.turn as Record<string, unknown> | undefined;
      const turnId = extractString(turnObj, 'id') || extractString(params, 'turnId');
      if (!turnId) return;
      const turn = this.activeTurnsByTurnId.get(turnId);
      if (!turn) return;

      clearTimeout(turn.timeout);
      this.activeTurnsByTurnId.delete(turnId);
      this.activeTurnIdByRequestId.delete(turn.requestId);

      const status = extractString(turnObj, 'status') || 'completed';
      const errObj = turnObj?.error as Record<string, unknown> | undefined;
      const turnErr = extractString(errObj, 'message') || turn.lastError || '';

      // Mark any running traces complete
      turn.trace = turn.trace.map((t) =>
        t.status === 'running'
          ? { ...t, status: status === 'failed' || turn.cancelled ? 'failed' : 'completed' }
          : t
      );

      if (turn.cancelled || status === 'interrupted') {
        turn.resolve({
          ok: false,
          text: turn.accumulatedText,
          cancelled: true,
          error: 'Cancelled by user.',
          modelUsed: turn.modelUsed,
          trace: turn.trace,
        });
        return;
      }

      if (status === 'failed' || (turnErr && !turn.accumulatedText.trim())) {
        turn.resolve({
          ok: false,
          text: turn.accumulatedText,
          error: turnErr || 'Codex app-server turn failed.',
          modelUsed: turn.modelUsed,
          trace: turn.trace,
        });
        return;
      }

      turn.resolve({
        ok: true,
        text: turn.accumulatedText.trim(),
        modelUsed: turn.modelUsed,
        trace: turn.trace,
      });
    }
  }

  private upsertTurnTrace(turn: ActiveAppServerTurn, item: CodexTraceItem) {
    const idx = turn.trace.findIndex((t) => t.id === item.id);
    if (idx >= 0) turn.trace[idx] = item;
    else turn.trace.push(item);

    if (turn.emitToRenderer) {
      sendStreamEvent(turn.getMainWindow, {
        requestId: turn.requestId,
        type: 'trace',
        traceId: item.id,
        label: item.label,
        detail: item.detail,
        status: item.status,
        elapsedMs: Date.now() - turn.startedAt,
        engine: 'app-server',
        resolvedEffort: turn.resolvedEffort,
      });
    }
  }

  async ensureLaneThread(lane: ThreadLane, forceNew = false): Promise<string> {
    await this.ensureStarted();
    const maxTurns = lane === 'math' ? 24 : 16;
    if (!forceNew && this.laneThreadIds[lane] && this.laneTurnCounts[lane] < maxTurns) {
      return this.laneThreadIds[lane]!;
    }

    const developerInstructions =
      lane === 'math'
        ? 'You are a fast STEM math-to-LaTeX interpreter. Always respond ONLY with strict JSON {"suggestions":[{"label":"...","latex":"..."}]} containing 2-3 KaTeX-valid LaTeX suggestions without $ or $$ delimiters.'
        : 'You are Codex inside Mushin, a local-first STEM knowledge workspace. Keep answers concise, rigorous, and grounded in the supplied note slice. Use clean Markdown and KaTeX-compatible LaTeX ($...$ or $$...$$).';

    const res = await this.sendRpc<{ thread: { id: string }; model?: string }>(
      'thread/start',
      {
        ephemeral: true,
        sandbox: 'read-only',
        approvalPolicy: 'never',
        developerInstructions,
      },
      10_000
    );

    const threadId = res.thread.id;
    if (res.model) this.defaultModel = res.model;
    this.laneThreadIds[lane] = threadId;
    this.laneTurnCounts[lane] = 0;
    return threadId;
  }

  private withLaneLock<T>(lane: ThreadLane, fn: () => Promise<T>): Promise<T> {
    const prev = this.laneLocks[lane];
    let release!: () => void;
    const next = new Promise<void>((r) => {
      release = r;
    });
    this.laneLocks[lane] = prev.then(() => next);
    return prev.then(fn).finally(() => release());
  }

  async runTurn(options: {
    lane: ThreadLane;
    requestId: string;
    prompt: string;
    model?: string;
    effort: ConcreteReasoningEffort;
    timeoutMs: number;
    emitToRenderer: boolean;
    getMainWindow: () => BrowserWindow | null;
    initialTrace?: CodexTraceItem[];
  }): Promise<{
    ok: boolean;
    text: string;
    error?: string;
    cancelled?: boolean;
    modelUsed: string;
    trace: CodexTraceItem[];
  }> {
    return this.withLaneLock(options.lane, async () => {
      const startedAt = Date.now();
      const threadId = await this.ensureLaneThread(options.lane);
      const targetModel =
        options.model && !unsupportedModels.has(options.model.trim())
          ? options.model.trim()
          : undefined;
      const modelLabel = targetModel || this.defaultModel || 'default';

      const trace: CodexTraceItem[] = [
        ...(options.initialTrace || []),
        {
          id: `app-server-${threadId.slice(0, 8)}`,
          label: `codex.warm_server(${options.lane}:${threadId.slice(0, 6)}, effort=${options.effort})`,
          status: 'completed',
        },
      ];

      if (options.emitToRenderer) {
        const lastTrace = trace[trace.length - 1];
        sendStreamEvent(options.getMainWindow, {
          requestId: options.requestId,
          type: 'trace',
          traceId: lastTrace.id,
          label: lastTrace.label,
          status: 'completed',
          elapsedMs: Date.now() - startedAt,
          engine: 'app-server',
          resolvedEffort: options.effort,
        });
        sendStreamEvent(options.getMainWindow, {
          requestId: options.requestId,
          type: 'status',
          text: `Warm Server (${options.effort} effort)…`,
          elapsedMs: Date.now() - startedAt,
          modelUsed: modelLabel,
          engine: 'app-server',
          resolvedEffort: options.effort,
        });
      }

      const executeTurnOnce = async (
        activeThreadId: string,
        overrideModel?: string
      ): Promise<{
        ok: boolean;
        text: string;
        error?: string;
        cancelled?: boolean;
        modelUsed: string;
        trace: CodexTraceItem[];
      }> => {
        const turnParams: Record<string, unknown> = {
          threadId: activeThreadId,
          input: [{ type: 'text', text: options.prompt, text_elements: [] }],
          effort: options.effort,
          approvalPolicy: 'never',
          summary: options.lane === 'math' ? 'none' : 'concise',
        };
        if (overrideModel) {
          turnParams.model = overrideModel;
        }

        const startRes = await this.sendRpc<{ turn: { id: string } }>('turn/start', turnParams, 10_000);
        const turnId = startRes.turn.id;
        this.laneTurnCounts[options.lane] += 1;

        return new Promise((resolve) => {
          const timeout = setTimeout(() => {
            const active = this.activeTurnsByTurnId.get(turnId);
            if (!active) return;
            this.activeTurnsByTurnId.delete(turnId);
            this.activeTurnIdByRequestId.delete(options.requestId);
            this.sendRpc('turn/interrupt', { threadId: activeThreadId, turnId }, 2000).catch(() => {});
            // Reset lane thread on timeout so the next request starts fresh
            this.laneThreadIds[options.lane] = null;
            resolve({
              ok: false,
              text: active.accumulatedText,
              error: 'Warm Codex server turn timed out.',
              modelUsed: active.modelUsed,
              trace: active.trace,
            });
          }, options.timeoutMs);

          const activeTurn: ActiveAppServerTurn = {
            requestId: options.requestId,
            threadId: activeThreadId,
            turnId,
            startedAt,
            modelUsed: overrideModel || this.defaultModel || 'default',
            resolvedEffort: options.effort,
            emitToRenderer: options.emitToRenderer,
            getMainWindow: options.getMainWindow,
            accumulatedText: '',
            trace,
            cancelled: false,
            lastError: '',
            timeout,
            resolve,
          };

          this.activeTurnsByTurnId.set(turnId, activeTurn);
          this.activeTurnIdByRequestId.set(options.requestId, turnId);
        });
      };

      let result = await executeTurnOnce(threadId, targetModel);

      if (
        !result.ok &&
        !result.cancelled &&
        targetModel &&
        result.error &&
        isUnsupportedModelError(result.error)
      ) {
        unsupportedModels.add(targetModel);
        // `turn/start` persists model overrides on the thread, so explicitly restore defaultModel or rotate thread
        const fallbackModel = this.defaultModel || undefined;
        const retryThreadId = fallbackModel ? threadId : await this.ensureLaneThread(options.lane, true);
        result = await executeTurnOnce(retryThreadId, fallbackModel);
      }

      return result;
    });
  }

  async cancelRequest(requestId?: string): Promise<number> {
    let count = 0;
    const cancelTurn = async (turn: ActiveAppServerTurn) => {
      turn.cancelled = true;
      count += 1;
      clearTimeout(turn.timeout);
      this.activeTurnsByTurnId.delete(turn.turnId);
      this.activeTurnIdByRequestId.delete(turn.requestId);
      try {
        await this.sendRpc('turn/interrupt', { threadId: turn.threadId, turnId: turn.turnId }, 2000);
      } catch {
        // ignore interrupt error if already done
      }
      turn.resolve({
        ok: false,
        text: turn.accumulatedText,
        cancelled: true,
        error: 'Cancelled by user.',
        modelUsed: turn.modelUsed,
        trace: turn.trace,
      });
    };

    if (requestId) {
      const turnId = this.activeTurnIdByRequestId.get(requestId);
      if (turnId) {
        const turn = this.activeTurnsByTurnId.get(turnId);
        if (turn) await cancelTurn(turn);
      }
    } else {
      for (const turn of Array.from(this.activeTurnsByTurnId.values())) {
        await cancelTurn(turn);
      }
    }

    return count;
  }

  shutdown() {
    this.shuttingDown = true;
    this.ready = false;
    this.laneThreadIds = { qa: null, math: null };
    this.laneTurnCounts = { qa: 0, math: 0 };
    this.killChildQuietly();
  }

  private killChildQuietly() {
    const child = this.child;
    this.child = null;
    if (!child) return;
    try {
      child.stdin?.end();
    } catch {
      // ignore
    }
    try {
      child.kill('SIGTERM');
      setTimeout(() => {
        if (!child.killed) {
          try {
            child.kill('SIGKILL');
          } catch {
            // ignore
          }
        }
      }, 800).unref();
    } catch {
      // ignore
    }
  }
}

const appServer = new PersistentCodexAppServer();

// ─── Cold-Fallback `codex exec --json` Runner ───────────────────────────

function buildExecArgs(prompt: string, tmpFile: string, model?: string, effort = 'medium'): string[] {
  const args = [
    'exec',
    '--json',
    '--skip-git-repo-check',
    '--sandbox',
    'read-only',
    '--ephemeral',
  ];
  if (model && model.trim()) {
    args.push('-m', model.trim());
  }
  if (effort && effort.trim()) {
    args.push('-c', `model_reasoning_effort="${effort.trim()}"`);
  }
  args.push('-o', tmpFile, prompt);
  return args;
}

function parseJsonLine(line: string): Record<string, unknown> | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith('{') || !trimmed.endsWith('}')) return null;
  try {
    const parsed = JSON.parse(trimmed);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function extractString(obj: unknown, key: string): string | undefined {
  if (!obj || typeof obj !== 'object') return undefined;
  const val = (obj as Record<string, unknown>)[key];
  return typeof val === 'string' ? val : undefined;
}

interface ExecStreamOptions {
  requestId: string;
  prompt: string;
  model?: string;
  effort?: ConcreteReasoningEffort;
  timeoutMs?: number;
  emitToRenderer?: boolean;
  getMainWindow: () => BrowserWindow | null;
  initialTrace?: CodexTraceItem[];
}

async function runCodexExecStream(options: ExecStreamOptions): Promise<CodexStreamResult> {
  const {
    requestId,
    prompt,
    model,
    effort = 'medium',
    timeoutMs = 120_000,
    emitToRenderer = true,
    getMainWindow,
    initialTrace = [],
  } = options;

  const bin = resolveCodexBinary();
  if (!bin) {
    const errMsg = 'Codex CLI not found on this machine.';
    if (emitToRenderer) {
      sendStreamEvent(getMainWindow, {
        requestId,
        type: 'error',
        text: errMsg,
        elapsedMs: 0,
        engine: 'codex',
        resolvedEffort: effort,
      });
    }
    return {
      ok: false,
      requestId,
      error: errMsg,
      elapsedMs: 0,
      engine: 'codex',
      resolvedEffort: effort,
      trace: initialTrace,
    };
  }

  const startedAt = Date.now();
  const trace: CodexTraceItem[] = [...initialTrace];

  const pushTrace = (item: CodexTraceItem) => {
    const existingIdx = trace.findIndex((t) => t.id === item.id);
    if (existingIdx >= 0) trace[existingIdx] = item;
    else trace.push(item);

    if (emitToRenderer) {
      sendStreamEvent(getMainWindow, {
        requestId,
        type: 'trace',
        traceId: item.id,
        label: item.label,
        detail: item.detail,
        status: item.status,
        elapsedMs: Date.now() - startedAt,
        engine: 'codex',
        resolvedEffort: effort,
      });
    }
  };

  const executeOnce = (targetModel?: string): Promise<{
    ok: boolean;
    text: string;
    error?: string;
    cancelled?: boolean;
    modelUsed: string;
    usage?: CodexStreamEvent['usage'];
  }> => {
    return new Promise((resolve) => {
      const tmpFile = path.join(os.tmpdir(), `mushin-codex-${requestId}-${Date.now()}.txt`);
      const args = buildExecArgs(prompt, tmpFile, targetModel, effort);
      const modelLabel = targetModel?.trim() || 'default';

      if (emitToRenderer) {
        sendStreamEvent(getMainWindow, {
          requestId,
          type: 'status',
          text: `Starting Codex (${modelLabel} · ${effort})…`,
          elapsedMs: Date.now() - startedAt,
          modelUsed: modelLabel,
          engine: 'codex',
          resolvedEffort: effort,
        });
      }

      const child = spawn(bin, args, {
        stdio: ['ignore', 'pipe', 'pipe'],
        env: process.env,
      });

      const runEntry: ActiveExecRun = { child, cancelled: false, startedAt };
      activeExecRuns.set(requestId, runEntry);

      let stdoutBuffer = '';
      let stderr = '';
      let accumulatedText = '';
      let lastError = '';
      let usage: CodexStreamEvent['usage'];
      let timedOut = false;

      const timer = setTimeout(() => {
        timedOut = true;
        try {
          child.kill('SIGTERM');
        } catch {
          // ignore
        }
      }, timeoutMs);

      const handleParsedEvent = (evt: Record<string, unknown>) => {
        const type = extractString(evt, 'type');
        if (!type) return;

        if (type === 'thread.started') {
          const threadId = extractString(evt, 'thread_id') || 'session';
          pushTrace({
            id: `thread-${threadId.slice(0, 8)}`,
            label: `codex.thread(${threadId.slice(0, 8)})`,
            status: 'completed',
          });
          return;
        }

        if (type === 'turn.started') {
          if (emitToRenderer) {
            sendStreamEvent(getMainWindow, {
              requestId,
              type: 'status',
              text: `Reasoning with ${modelLabel} (${effort} effort)…`,
              elapsedMs: Date.now() - startedAt,
              modelUsed: modelLabel,
              engine: 'codex',
              resolvedEffort: effort,
            });
          }
          return;
        }

        if (type === 'turn.completed') {
          const u = evt.usage as Record<string, unknown> | undefined;
          if (u) {
            usage = {
              inputTokens: typeof u.input_tokens === 'number' ? u.input_tokens : undefined,
              outputTokens: typeof u.output_tokens === 'number' ? u.output_tokens : undefined,
              reasoningTokens:
                typeof u.reasoning_output_tokens === 'number' ? u.reasoning_output_tokens : undefined,
            };
          }
          return;
        }

        if (type === 'error') {
          const msg = extractString(evt, 'message');
          if (msg) lastError = msg;
          return;
        }

        if (type === 'turn.failed') {
          const errObj = evt.error;
          const msg = extractString(errObj, 'message') || extractString(evt, 'message');
          if (msg) lastError = msg;
          return;
        }

        if (
          type === 'response.output_text.delta' ||
          type === 'agent_message_delta' ||
          type === 'item.delta'
        ) {
          const delta = extractString(evt, 'delta') || extractString(evt, 'text');
          if (delta) {
            accumulatedText += delta;
            if (emitToRenderer) {
              sendStreamEvent(getMainWindow, {
                requestId,
                type: 'delta',
                text: delta,
                elapsedMs: Date.now() - startedAt,
                modelUsed: modelLabel,
                engine: 'codex',
                resolvedEffort: effort,
              });
            }
          }
          return;
        }

        if (type === 'item.started' || type === 'item.updated' || type === 'item.completed') {
          const item = evt.item as Record<string, unknown> | undefined;
          if (!item) return;
          const itemType = extractString(item, 'type');
          const itemId = extractString(item, 'id') || `item-${Date.now()}`;
          const isCompleted = type === 'item.completed';

          if (itemType === 'agent_message') {
            const full = extractString(item, 'text') || '';
            if (full && full.length > accumulatedText.length) {
              const delta = full.startsWith(accumulatedText)
                ? full.slice(accumulatedText.length)
                : full;
              accumulatedText = full;
              if (emitToRenderer && delta) {
                sendStreamEvent(getMainWindow, {
                  requestId,
                  type: 'delta',
                  text: delta,
                  elapsedMs: Date.now() - startedAt,
                  modelUsed: modelLabel,
                  engine: 'codex',
                  resolvedEffort: effort,
                });
              }
            }
            return;
          }

          if (itemType === 'reasoning') {
            const detail = extractString(item, 'text') || extractString(item, 'summary') || '';
            pushTrace({
              id: itemId,
              label: 'codex.reasoning',
              detail: detail ? detail.slice(0, 140) : undefined,
              status: isCompleted ? 'completed' : 'running',
            });
            return;
          }

          if (itemType === 'command_execution') {
            const cmd = extractString(item, 'command') || 'shell';
            pushTrace({
              id: itemId,
              label: `shell(${cmd.slice(0, 48)})`,
              status: isCompleted ? 'completed' : 'running',
            });
            return;
          }

          if (itemType === 'mcp_tool_call') {
            const server = extractString(item, 'server') || 'mcp';
            const tool = extractString(item, 'tool') || 'call';
            pushTrace({
              id: itemId,
              label: `mcp.${server}.${tool}`,
              status: isCompleted ? 'completed' : 'running',
            });
            return;
          }

          if (itemType === 'web_search') {
            const query = extractString(item, 'query') || '';
            pushTrace({
              id: itemId,
              label: `web_search("${query.slice(0, 40)}")`,
              status: isCompleted ? 'completed' : 'running',
            });
            return;
          }

          if (itemType === 'error') {
            const msg = extractString(item, 'message') || '';
            if (msg && !msg.toLowerCase().includes('fallback metadata')) {
              lastError = msg;
            }
          }
        }
      };

      child.stdout?.on('data', (chunk: Buffer) => {
        stdoutBuffer += chunk.toString('utf8');
        let newlineIdx = stdoutBuffer.indexOf('\n');
        while (newlineIdx !== -1) {
          const line = stdoutBuffer.slice(0, newlineIdx);
          stdoutBuffer = stdoutBuffer.slice(newlineIdx + 1);
          const parsed = parseJsonLine(line);
          if (parsed) handleParsedEvent(parsed);
          newlineIdx = stdoutBuffer.indexOf('\n');
        }
      });

      child.stderr?.on('data', (chunk: Buffer) => {
        stderr += chunk.toString('utf8');
      });

      child.on('error', (err) => {
        clearTimeout(timer);
        activeExecRuns.delete(requestId);
        fs.unlink(tmpFile).catch(() => {});
        resolve({
          ok: false,
          text: accumulatedText,
          error: err.message,
          cancelled: runEntry.cancelled,
          modelUsed: modelLabel,
        });
      });

      child.on('close', async (code) => {
        clearTimeout(timer);
        activeExecRuns.delete(requestId);

        if (stdoutBuffer.trim()) {
          const parsed = parseJsonLine(stdoutBuffer);
          if (parsed) handleParsedEvent(parsed);
        }

        let fileText = '';
        try {
          fileText = (await fs.readFile(tmpFile, 'utf8')).trim();
        } catch {
          // ignore
        } finally {
          await fs.unlink(tmpFile).catch(() => {});
        }

        if (runEntry.cancelled) {
          resolve({
            ok: false,
            text: accumulatedText || fileText,
            cancelled: true,
            error: 'Cancelled by user.',
            modelUsed: modelLabel,
          });
          return;
        }

        if (timedOut) {
          resolve({
            ok: false,
            text: accumulatedText || fileText,
            error: 'Codex request timed out.',
            modelUsed: modelLabel,
          });
          return;
        }

        const finalText = (fileText || accumulatedText).trim();
        if (finalText && (code === 0 || !lastError)) {
          if (emitToRenderer && finalText.length > accumulatedText.length) {
            const delta = finalText.startsWith(accumulatedText)
              ? finalText.slice(accumulatedText.length)
              : finalText;
            if (delta) {
              sendStreamEvent(getMainWindow, {
                requestId,
                type: 'delta',
                text: delta,
                elapsedMs: Date.now() - startedAt,
                modelUsed: modelLabel,
                engine: 'codex',
                resolvedEffort: effort,
              });
            }
          }
          resolve({ ok: true, text: finalText, modelUsed: modelLabel, usage });
          return;
        }

        const errText =
          lastError ||
          stderr
            .split('\n')
            .filter((l) => !l.includes(' WARN ') && l.trim().length > 0)
            .slice(-3)
            .join(' ')
            .trim() ||
          `Codex exited with code ${code}`;

        resolve({ ok: false, text: finalText, error: errText, modelUsed: modelLabel });
      });
    });
  };

  const initialModel = model && !unsupportedModels.has(model.trim()) ? model : undefined;
  let attempt = await executeOnce(initialModel);

  if (!attempt.ok && !attempt.cancelled && initialModel && attempt.error && isUnsupportedModelError(attempt.error)) {
    unsupportedModels.add(initialModel.trim());
    pushTrace({
      id: 'model-fallback',
      label: `codex.fallback(${initialModel} -> default)`,
      detail: 'Selected model not enabled on account; using default Codex model.',
      status: 'completed',
    });
    attempt = await executeOnce(undefined);
  }

  const elapsedMs = Date.now() - startedAt;

  if (attempt.ok) {
    recordLatency(elapsedMs);
    if (emitToRenderer) {
      sendStreamEvent(getMainWindow, {
        requestId,
        type: 'done',
        text: attempt.text,
        elapsedMs,
        modelUsed: attempt.modelUsed,
        engine: 'codex',
        resolvedEffort: effort,
        usage: attempt.usage,
      });
    }
    return {
      ok: true,
      requestId,
      text: attempt.text,
      elapsedMs,
      modelUsed: attempt.modelUsed,
      engine: 'codex',
      resolvedEffort: effort,
      trace,
    };
  }

  if (emitToRenderer) {
    sendStreamEvent(getMainWindow, {
      requestId,
      type: 'error',
      text: attempt.error || 'Codex request failed.',
      cancelled: attempt.cancelled,
      elapsedMs,
      modelUsed: attempt.modelUsed,
      engine: 'codex',
      resolvedEffort: effort,
    });
  }

  return {
    ok: false,
    requestId,
    text: attempt.text || undefined,
    error: attempt.error,
    cancelled: attempt.cancelled,
    elapsedMs,
    modelUsed: attempt.modelUsed,
    engine: 'codex',
    resolvedEffort: effort,
    trace,
  };
}

// Unified runner: Warm persistent `codex app-server` first, graceful fallback to `codex exec --json`
async function runCodexWithWarmServer(options: {
  lane: ThreadLane;
  requestId: string;
  prompt: string;
  model?: string;
  effort: ConcreteReasoningEffort;
  timeoutMs?: number;
  emitToRenderer: boolean;
  getMainWindow: () => BrowserWindow | null;
  initialTrace?: CodexTraceItem[];
}): Promise<CodexStreamResult> {
  const startedAt = Date.now();
  const timeoutMs = options.timeoutMs ?? 90_000;

  try {
    const res = await appServer.runTurn({
      lane: options.lane,
      requestId: options.requestId,
      prompt: options.prompt,
      model: options.model,
      effort: options.effort,
      timeoutMs,
      emitToRenderer: options.emitToRenderer,
      getMainWindow: options.getMainWindow,
      initialTrace: options.initialTrace,
    });

    const elapsedMs = Date.now() - startedAt;

    if (res.ok) {
      recordLatency(elapsedMs);
      if (options.emitToRenderer) {
        sendStreamEvent(options.getMainWindow, {
          requestId: options.requestId,
          type: 'done',
          text: res.text,
          elapsedMs,
          modelUsed: res.modelUsed,
          engine: 'app-server',
          resolvedEffort: options.effort,
        });
      }
      return {
        ok: true,
        requestId: options.requestId,
        text: res.text,
        elapsedMs,
        modelUsed: res.modelUsed,
        engine: 'app-server',
        resolvedEffort: options.effort,
        trace: res.trace,
      };
    }

    if (res.cancelled) {
      if (options.emitToRenderer) {
        sendStreamEvent(options.getMainWindow, {
          requestId: options.requestId,
          type: 'error',
          text: 'Cancelled by user.',
          cancelled: true,
          elapsedMs,
          modelUsed: res.modelUsed,
          engine: 'app-server',
          resolvedEffort: options.effort,
        });
      }
      return {
        ok: false,
        requestId: options.requestId,
        text: res.text || undefined,
        error: 'Cancelled by user.',
        cancelled: true,
        elapsedMs,
        modelUsed: res.modelUsed,
        engine: 'app-server',
        resolvedEffort: options.effort,
        trace: res.trace,
      };
    }
  } catch {
    // Fall through gracefully to `codex exec --json`
  }

  return runCodexExecStream({
    requestId: options.requestId,
    prompt: options.prompt,
    model: options.model,
    effort: options.effort,
    timeoutMs,
    emitToRenderer: options.emitToRenderer,
    getMainWindow: options.getMainWindow,
    initialTrace: options.initialTrace,
  });
}

// ─── Warmup, Shutdown & Runtime Info ────────────────────────────────────

function detectCodexVersion(): Promise<string> {
  const bin = resolveCodexBinary();
  if (!bin) return Promise.resolve('');
  return new Promise((resolve) => {
    execFile(bin, ['--version'], { timeout: 3000 }, (err, stdout) => {
      if (err) {
        resolve('');
        return;
      }
      cachedCodexVersion = stdout.trim();
      resolve(cachedCodexVersion);
    });
  });
}

async function prewarmOllamaModel(): Promise<void> {
  const model = await pickLocalOllamaModel(400);
  if (!model) {
    ollamaReadyState = false;
    ollamaModelState = null;
    return;
  }
  ollamaModelState = model;
  ollamaReadyState = true;

  // Send a tiny warm-up request so model weights stay hot in unified RAM
  try {
    await fetchWithTimeout(
      `${OLLAMA_BASE_URL}/api/generate`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          prompt: '1+1',
          stream: false,
          keep_alive: '30m',
          options: { num_predict: 1, temperature: 0 },
        }),
      },
      12_000
    );
  } catch {
    // non-fatal warm-up error
  }
}

export function warmupCodexAgent(): Promise<void> {
  if (warmupPromise) return warmupPromise;

  warmupPromise = (async () => {
    await Promise.allSettled([
      detectCodexVersion(),
      prewarmOllamaModel(),
      (async () => {
        await appServer.ensureStarted();
        // Pre-initialize both warm lanes so first Q&A and first ⌘M math hit warm threads
        await Promise.allSettled([
          appServer.ensureLaneThread('qa'),
          appServer.ensureLaneThread('math'),
        ]);
      })(),
    ]);
  })().catch(() => {});

  return warmupPromise;
}

export function shutdownCodexAgent(): void {
  appServer.shutdown();
  for (const [id, entry] of Array.from(activeExecRuns.entries())) {
    entry.cancelled = true;
    try {
      entry.child.kill('SIGTERM');
    } catch {
      // ignore
    }
    activeExecRuns.delete(id);
  }
  warmupPromise = null;
}

export async function getCodexRuntimeInfo(): Promise<CodexRuntimeInfo> {
  // Refresh Ollama status quickly (400ms cap) if not currently detected
  if (!ollamaReadyState) {
    const detected = await pickLocalOllamaModel(400);
    ollamaReadyState = Boolean(detected);
    ollamaModelState = detected;
  }
  if (!cachedCodexVersion) {
    await detectCodexVersion();
  }
  return {
    appServerReady: appServer.isReady(),
    ollamaReady: ollamaReadyState,
    ollamaModel: ollamaModelState,
    codexVersion: cachedCodexVersion,
    avgLatencyMs: getAverageLatencyMs(),
    defaultModel: appServer.getDefaultModel(),
  };
}

// ─── JSON Parsing & Diff Utilities ──────────────────────────────────────

function extractJsonBlock(raw: string): unknown {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const firstBracket = cleaned.indexOf('[');
    let start = -1;
    let end = -1;
    if (firstBracket !== -1 && (firstBrace === -1 || firstBracket < firstBrace)) {
      start = firstBracket;
      end = cleaned.lastIndexOf(']');
    } else if (firstBrace !== -1) {
      start = firstBrace;
      end = cleaned.lastIndexOf('}');
    }
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error('No valid JSON block found in Codex response.');
  }
}

function normalizePracticeQuestions(
  raw: unknown,
  noteTitle: string
): GeneratedPracticeQuestion[] {
  const arr = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object' && Array.isArray((raw as Record<string, unknown>).questions)
      ? ((raw as Record<string, unknown>).questions as unknown[])
      : [];

  const valid: GeneratedPracticeQuestion[] = [];
  for (let i = 0; i < arr.length; i++) {
    const item = arr[i];
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const prompt = typeof rec.prompt === 'string' ? rec.prompt.trim() : '';
    const options = Array.isArray(rec.options)
      ? rec.options.map((o) => String(o).trim()).filter(Boolean)
      : [];
    if (!prompt || options.length < 2) continue;

    const rawIdx = typeof rec.correctIndex === 'number' ? Math.floor(rec.correctIndex) : 0;
    const correctIndex = rawIdx >= 0 && rawIdx < options.length ? rawIdx : 0;
    const concept =
      typeof rec.concept === 'string' && rec.concept.trim() ? rec.concept.trim() : noteTitle;
    const latex =
      typeof rec.latex === 'string' && rec.latex.trim()
        ? rec.latex.trim().replace(/^\$\$|\$\$$/g, '').trim()
        : undefined;
    const hint =
      typeof rec.hint === 'string' && rec.hint.trim()
        ? rec.hint.trim()
        : `Re-read the key definitions and equations in "${noteTitle}".`;
    const explanation =
      typeof rec.explanation === 'string' && rec.explanation.trim()
        ? rec.explanation.trim()
        : `Grounded directly in "${noteTitle}".`;
    const diffRaw = typeof rec.difficulty === 'string' ? rec.difficulty : '';
    const difficulty: 'Core' | 'Applied' | 'Synthesis' =
      diffRaw === 'Core' || diffRaw === 'Applied' || diffRaw === 'Synthesis'
        ? diffRaw
        : i === 0
          ? 'Core'
          : i === 1
            ? 'Applied'
            : 'Synthesis';
    const verificationSteps = Array.isArray(rec.verificationSteps)
      ? rec.verificationSteps.map((s) => String(s).trim()).filter(Boolean)
      : undefined;

    valid.push({
      id: `codex-q-${Date.now()}-${i}`,
      concept,
      prompt,
      latex,
      options: options.slice(0, 4),
      correctIndex,
      hint,
      explanation,
      sourceNote: noteTitle,
      difficulty,
      verificationSteps,
    });
  }

  return valid.slice(0, 5);
}

function buildDeterministicPracticeFallback(
  noteTitle: string,
  noteContent: string
): GeneratedPracticeQuestion[] {
  const headings = Array.from(noteContent.matchAll(/^#{1,3}\s+(.+)$/gm)).map((m) => m[1].trim());
  const blockFormulas = Array.from(noteContent.matchAll(/\$\$([\s\S]+?)\$\$/g)).map((m) =>
    m[1].trim()
  );
  const inlineFormulas = Array.from(noteContent.matchAll(/(?<!\$)\$([^$\n]+)\$(?!\$)/g)).map((m) =>
    m[1].trim()
  );
  const boldTerms = Array.from(noteContent.matchAll(/\*\*([^*]+)\*\*/g))
    .map((m) => m[1].trim())
    .filter((t) => t.length > 2 && t.length < 64);

  const primaryConcept = headings[0] || noteTitle;
  const secondaryConcept = headings[1] || boldTerms[0] || primaryConcept;
  const primaryFormula = blockFormulas[0] || inlineFormulas[0];
  const secondaryFormula = blockFormulas[1] || inlineFormulas[1];
  const lower = `${noteTitle}\n${noteContent}`.toLowerCase();

  const questions: GeneratedPracticeQuestion[] = [];

  if (lower.includes('singular value') || lower.includes('svd')) {
    questions.push(
      {
        id: `fb-svd-1-${Date.now()}`,
        concept: 'Singular Value Decomposition',
        difficulty: 'Core',
        prompt:
          'For a rectangular matrix $A \\in \\mathbb{R}^{6 \\times 4}$, what are the exact dimensions of $U$, $\\Sigma$, and $V^T$ in the full SVD?',
        latex: 'A = U \\Sigma V^T, \\quad A \\in \\mathbb{R}^{6 \\times 4}',
        options: [
          '$U \\in \\mathbb{R}^{6 \\times 6},\\; \\Sigma \\in \\mathbb{R}^{6 \\times 4},\\; V^T \\in \\mathbb{R}^{4 \\times 4}$',
          '$U \\in \\mathbb{R}^{4 \\times 4},\\; \\Sigma \\in \\mathbb{R}^{6 \\times 4},\\; V^T \\in \\mathbb{R}^{6 \\times 6}$',
          '$U \\in \\mathbb{R}^{6 \\times 4},\\; \\Sigma \\in \\mathbb{R}^{6 \\times 6},\\; V^T \\in \\mathbb{R}^{4 \\times 4}$',
          'Full SVD requires $A$ to be square and symmetric',
        ],
        correctIndex: 0,
        hint: 'Check the output space dimension ($m=6$) for $U$ and input space dimension ($n=4$) for $V^T$.',
        explanation:
          'In full SVD of an $m \\times n$ matrix, $U$ is $m \\times m$ orthogonal, $\\Sigma$ is $m \\times n$ diagonal, and $V^T$ is $n \\times n$ orthogonal.',
        sourceNote: noteTitle,
        verificationSteps: [
          'Identify dimensions: $m = 6$ rows (column space) and $n = 4$ columns (row space).',
          'Verify matrix multiplication compatibility: $(6 \\times 6)(6 \\times 4)(4 \\times 4) = 6 \\times 4$.',
          'Confirm SVD exists for every real or complex rectangular matrix.',
        ],
      },
      {
        id: `fb-svd-2-${Date.now()}`,
        concept: 'Eckart–Young–Mirsky Theorem',
        difficulty: 'Applied',
        prompt:
          'How is the optimal rank-$k$ approximation $A_k$ to a matrix $A$ constructed in both Frobenius and spectral norms?',
        latex: 'A_k = \\sum_{i=1}^{k} \\sigma_i \\mathbf{u}_i \\mathbf{v}_i^T',
        options: [
          'Keep the $k$ largest singular values and their corresponding left/right singular vectors',
          'Keep the $k$ smallest singular values to minimize numerical overflow',
          'Zero out the first $k$ columns of $U$ and $V^T$',
          'Replace all singular values with their arithmetic mean',
        ],
        correctIndex: 0,
        hint: 'Each rank-1 outer product $\\sigma_i \\mathbf{u}_i \\mathbf{v}_i^T$ carries energy proportional to $\\sigma_i^2$.',
        explanation:
          'By the Eckart–Young–Mirsky theorem, truncating the SVD to the top $k$ singular values minimizes $\\|A - B\\|_F$ and $\\|A - B\\|_2$ over all rank-$k$ matrices $B$.',
        sourceNote: noteTitle,
        verificationSteps: [
          'Order singular values descending: $\\sigma_1 \\ge \\sigma_2 \\ge \\dots \\ge \\sigma_r > 0$.',
          'Truncate the dyadic sum at $i = k$: $A_k = \\sum_{i=1}^{k} \\sigma_i \\mathbf{u}_i \\mathbf{v}_i^T$.',
          'Approximation error is bounded by $\\|A - A_k\\|_2 = \\sigma_{k+1}$.',
        ],
      },
      {
        id: `fb-svd-3-${Date.now()}`,
        concept: 'Geometric Interpretation of SVD',
        difficulty: 'Synthesis',
        prompt:
          'Geometrically, how does $A\\mathbf{x} = U\\Sigma V^T \\mathbf{x}$ transform a unit sphere in $\\mathbb{R}^n$?',
        latex: 'A\\mathbf{x} = U(\\Sigma(V^T \\mathbf{x}))',
        options: [
          'Rotate/reflect via $V^T$, stretch along coordinate axes by $\\Sigma$, then rotate/reflect via $U$',
          'Translate by $V^T$, shear by $\\Sigma$, and project non-linearly via $U$',
          'Scale uniformly by $\\det(A)$ without changing orthogonal angles',
          'Invert the basis twice, returning the original sphere unchanged',
        ],
        correctIndex: 0,
        hint: 'Both $U$ and $V^T$ are orthogonal matrices, preserving lengths and angles.',
        explanation:
          'Orthogonal maps $V^T$ and $U$ act as rigid rotations/reflections, while $\\Sigma$ scales the orthogonal axes by the non-negative singular values $\\sigma_i$.',
        sourceNote: noteTitle,
        verificationSteps: [
          'Apply $V^T$: orthogonal map preserves unit sphere radius.',
          'Apply $\\Sigma$: scales orthogonal basis vectors into ellipsoid semi-axes $\\sigma_i$.',
          'Apply $U$: rotates the ellipsoid into the column space $\\mathbb{R}^m$.',
        ],
      }
    );
    return questions;
  }

  if (lower.includes('projectile') || lower.includes('air resistance') || lower.includes('drag')) {
    questions.push(
      {
        id: `fb-proj-1-${Date.now()}`,
        concept: 'Ideal Projectile Range',
        difficulty: 'Core',
        prompt:
          'A projectile is launched over level ground in vacuum with $v_0 = 20\\,\\text{m/s}$, $\\theta = 45^\\circ$, and $g = 10\\,\\text{m/s}^2$. What is the horizontal range $R$?',
        latex: 'R = \\frac{v_0^2 \\sin(2\\theta)}{g}',
        options: ['$40\\,\\text{m}$', '$20\\,\\text{m}$', '$28.3\\,\\text{m}$', '$80\\,\\text{m}$'],
        correctIndex: 0,
        hint: 'Substitute $\\sin(2 \\cdot 45^\\circ) = \\sin(90^\\circ) = 1$.',
        explanation:
          'Using $R = v_0^2 \\sin(2\\theta)/g = (20^2 \\cdot 1)/10 = 40\\,\\text{m}$.',
        sourceNote: noteTitle,
        verificationSteps: [
          'Compute $v_0^2 = 20^2 = 400\\,\\text{m}^2/\\text{s}^2$.',
          'Evaluate $\\sin(2\\theta) = \\sin(90^\\circ) = 1$.',
          'Divide by $g = 10\\,\\text{m/s}^2$ to obtain $R = 40\\,\\text{m}$.',
        ],
      },
      {
        id: `fb-proj-2-${Date.now()}`,
        concept: 'Quadratic Air Drag',
        difficulty: 'Applied',
        prompt:
          'When quadratic air drag $F_d = -c v^2 \\hat{v}$ is introduced, how do the optimal launch angle and trajectory shape change compared to vacuum?',
        latex: 'F_d = -c v^2 \\hat{v}',
        options: [
          'Optimal angle drops below $45^\\circ$ and the descent becomes steeper than the ascent',
          'Optimal angle increases above $45^\\circ$ and the trajectory remains a symmetric parabola',
          'Optimal angle stays exactly $45^\\circ$ while peak height increases',
          'Horizontal velocity remains constant because drag acts only vertically',
        ],
        correctIndex: 0,
        hint: 'Drag continuously removes horizontal speed, penalizing long flight times.',
        explanation:
          'With quadratic drag, spending less time in the air maximizes range (angle $< 45^\\circ$), and decaying horizontal velocity makes the falling branch steeper.',
        sourceNote: noteTitle,
        verificationSteps: [
          'Note that $F_d$ opposes total velocity $\\mathbf{v}$, reducing both $v_x$ and $v_y$.',
          'Lower launch angles shorten flight time, preserving more horizontal travel.',
          'Because $v_x(t)$ decays monotonically, $|dy/dx|$ is larger on descent than ascent.',
        ],
      },
      {
        id: `fb-proj-3-${Date.now()}`,
        concept: 'Cartesian Trajectory Equation',
        difficulty: 'Synthesis',
        prompt:
          'In the vacuum trajectory $y(x) = x\\tan(\\theta) - \\frac{g x^2}{2 v_0^2 \\cos^2(\\theta)}$, what happens to peak height if $v_0$ is doubled at fixed $\\theta$?',
        latex: 'y(x) = x \\tan(\\theta) - \\frac{g x^2}{2 v_0^2 \\cos^2(\\theta)}',
        options: [
          'Peak height increases by a factor of $4$',
          'Peak height increases by a factor of $2$',
          'Peak height stays constant because $\\theta$ is unchanged',
          'Peak height increases by a factor of $\\sqrt{2}$',
        ],
        correctIndex: 0,
        hint: 'Set $dy/dx = 0$ or recall $H = \\frac{v_0^2 \\sin^2(\\theta)}{2g}$.',
        explanation:
          'Both peak height $H$ and range $R$ scale quadratically with initial speed ($\\propto v_0^2$), so doubling $v_0$ quadruples $H$.',
        sourceNote: noteTitle,
        verificationSteps: [
          'Differentiate $y(x)$ to find apex at $x_{\\text{max}} = \\frac{v_0^2 \\sin(\\theta)\\cos(\\theta)}{g}$.',
          'Substitute $x_{\\text{max}}$ back into $y(x)$ to get $H = \\frac{v_0^2 \\sin^2(\\theta)}{2g}$.',
          'Replace $v_0 \\to 2v_0$: $H_{\\text{new}} = 4H$.',
        ],
      }
    );
    return questions;
  }

  questions.push({
    id: `fb-gen-1-${Date.now()}`,
    concept: primaryConcept,
    difficulty: 'Core',
    prompt: primaryFormula
      ? `Which expression from "${noteTitle}" captures the core relationship introduced under ${primaryConcept}?`
      : `What is the central concept structured under "${primaryConcept}" in "${noteTitle}"?`,
    latex: primaryFormula,
    options: primaryFormula
      ? [
          `$${primaryFormula}$`,
          `The expression holds only when all variables vanish identically`,
          `It is an empirical approximation unrelated to ${primaryConcept}`,
          `It cannot be evaluated without inverting every term to zero`,
        ]
      : [
          `The core principles and definitions documented in ${primaryConcept}`,
          `An unrelated historical footnote outside ${noteTitle}`,
          `Only raw formatting metadata without conceptual links`,
          `A deprecated theorem superseded by empty sets`,
        ],
    correctIndex: 0,
    hint: `Check the opening section of "${noteTitle}" for the main equation or definition.`,
    explanation: `In "${noteTitle}", ${primaryConcept} anchors the note's primary mathematical/conceptual formulation.`,
    sourceNote: noteTitle,
    verificationSteps: [
      `Locate the primary heading "${primaryConcept}" in "${noteTitle}".`,
      primaryFormula
        ? `Confirm the canonical formula $${primaryFormula}$ directly matches the note.`
        : `Verify the key claim in the opening paragraph.`,
    ],
  });

  questions.push({
    id: `fb-gen-2-${Date.now()}`,
    concept: secondaryConcept,
    difficulty: 'Applied',
    prompt:
      boldTerms.length > 0
        ? `In "${noteTitle}", how does **${boldTerms[0]}** connect to ${primaryConcept}?`
        : `Which takeaway best aligns with "${secondaryConcept}" in "${noteTitle}"?`,
    latex: secondaryFormula,
    options: [
      `It directly extends or characterizes ${primaryConcept} using the note's core mechanism`,
      `It contradicts the assumptions stated earlier in "${noteTitle}"`,
      `It applies exclusively when no relationships exist between variables`,
      `It replaces the need to check boundary conditions or dimensionality`,
    ],
    correctIndex: 0,
    hint: `Review the section "${secondaryConcept}" in "${noteTitle}".`,
    explanation: `"${secondaryConcept}" builds directly on "${primaryConcept}" inside "${noteTitle}".`,
    sourceNote: noteTitle,
    verificationSteps: [
      `Inspect the "${secondaryConcept}" section of "${noteTitle}".`,
      `Verify how its highlighted terms (${boldTerms.slice(0, 2).join(', ') || primaryConcept}) reinforce the primary derivation.`,
    ],
  });

  questions.push({
    id: `fb-gen-3-${Date.now()}`,
    concept: `${primaryConcept} — Verification`,
    difficulty: 'Synthesis',
    prompt: `When reviewing "${noteTitle}" for an exam or derivation check, what is the strongest way to validate an answer grounded in this note?`,
    options: [
      'Check dimensions/assumptions against the primary equation and test a limiting edge case',
      'Memorize only the final number without verifying assumptions or units',
      'Ignore boundary conditions and apply the formula outside its domain',
      'Skip intermediate steps because intermediate forms never affect validity',
    ],
    correctIndex: 0,
    hint: 'Think about dimensional analysis, domain assumptions, and limiting cases.',
    explanation:
      'Checking domain assumptions, dimensions, and limiting cases deterministically catches algebraic and conceptual errors.',
    sourceNote: noteTitle,
    verificationSteps: [
      'State the domain and assumptions from the note.',
      'Check units/dimensions on both sides of the equation.',
      'Evaluate a known limiting case to verify consistency.',
    ],
  });

  return questions;
}

function buildLineDiff(
  originalContent: string,
  mode: 'replace' | 'append',
  targetSnippet: string,
  proposedSnippet: string
): {
  updatedContent: string;
  diffLines: DiffLine[];
  effectiveMode: 'replace' | 'append';
  effectiveOriginal: string;
} {
  const cleanProposed = proposedSnippet.trim();

  if (mode === 'replace' && targetSnippet.trim() && originalContent.includes(targetSnippet)) {
    const idx = originalContent.indexOf(targetSnippet);
    const updatedContent =
      originalContent.slice(0, idx) + cleanProposed + originalContent.slice(idx + targetSnippet.length);

    const beforeLines = originalContent.slice(0, idx).split('\n').filter((l) => l.length > 0);
    const afterLines = originalContent
      .slice(idx + targetSnippet.length)
      .split('\n')
      .filter((l) => l.length > 0);

    const diffLines: DiffLine[] = [];
    if (beforeLines.length > 0) {
      diffLines.push({ type: 'context', text: beforeLines[beforeLines.length - 1] });
    }
    for (const line of targetSnippet.split('\n')) {
      diffLines.push({ type: 'remove', text: line });
    }
    for (const line of cleanProposed.split('\n')) {
      diffLines.push({ type: 'add', text: line });
    }
    if (afterLines.length > 0) {
      diffLines.push({ type: 'context', text: afterLines[0] });
    }

    return {
      updatedContent,
      diffLines,
      effectiveMode: 'replace',
      effectiveOriginal: targetSnippet,
    };
  }

  const trimmedOrig = originalContent.trimEnd();
  const updatedContent = `${trimmedOrig}\n\n${cleanProposed}`;
  const tailContext = trimmedOrig.split('\n').slice(-2);
  const diffLines: DiffLine[] = [
    ...tailContext.map((text): DiffLine => ({ type: 'context', text })),
    ...cleanProposed.split('\n').map((text): DiffLine => ({ type: 'add', text })),
  ];

  return {
    updatedContent,
    diffLines,
    effectiveMode: 'append',
    effectiveOriginal: '',
  };
}

function buildFallbackNoteEdit(
  instruction: string,
  noteTitle: string,
  noteContent: string
): Omit<CodexProposeEditResult, 'elapsedMs' | 'error'> {
  const sectionTitle = instruction.length > 52 ? `${instruction.slice(0, 49).trim()}…` : instruction;
  const formulas = Array.from(noteContent.matchAll(/\$\$([\s\S]+?)\$\$/g)).map((m) => m[1].trim());
  const firstFormula = formulas[0];

  const proposedSnippet = [
    `## ${sectionTitle.replace(/^[-#*\s]+/, '').replace(/^(add|insert|append|create|write)\s+(a\s+)?/i, '') || 'Key Note Addition'}`,
    ``,
    `> Added for **${noteTitle}** based on: _${instruction}_`,
    ``,
    firstFormula
      ? `- Verify assumptions and limiting behavior for $${firstFormula}$.`
      : `- Summarize core assumptions, boundary conditions, and intuition for **${noteTitle}**.`,
    `- Connect this takeaway to related notes in your vault for spaced review.`,
  ].join('\n');

  const diff = buildLineDiff(noteContent, 'append', '', proposedSnippet);
  return {
    ok: true,
    summary: `Append structured section to "${noteTitle}"`,
    mode: diff.effectiveMode,
    originalSnippet: diff.effectiveOriginal,
    proposedSnippet,
    updatedContent: diff.updatedContent,
    diffLines: diff.diffLines,
    source: 'fallback',
    engine: 'fallback',
  };
}

// ─── AI Universal Math Interpreter (Warm Ollama -> Warm App-Server -> Exec -> Fallback) ───

const OLLAMA_BASE_URL = 'http://127.0.0.1:11434';
const PREFERRED_OLLAMA_MODELS = ['qwen2.5-math', 'qwen3', 'qwen2.5', 'gemma3', 'llama3.2'];
const mathInterpretCache = new Map<string, CodexInterpretMathResult>();

function stripMathDelimiters(latex: string): string {
  let s = latex.trim();
  if (s.startsWith('$$') && s.endsWith('$$') && s.length > 4) {
    s = s.slice(2, -2).trim();
  } else if (s.startsWith('$') && s.endsWith('$') && s.length > 2) {
    s = s.slice(1, -1).trim();
  } else if (s.startsWith('\\[') && s.endsWith('\\]')) {
    s = s.slice(2, -2).trim();
  } else if (s.startsWith('\\(') && s.endsWith('\\)')) {
    s = s.slice(2, -2).trim();
  }
  return s;
}

function normalizeMathSuggestions(raw: unknown): MathInterpretationSuggestion[] {
  const arr = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object' && Array.isArray((raw as Record<string, unknown>).suggestions)
      ? ((raw as Record<string, unknown>).suggestions as unknown[])
      : [];

  const seen = new Set<string>();
  const results: MathInterpretationSuggestion[] = [];

  for (let i = 0; i < arr.length; i++) {
    const item = arr[i];
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const rawLatex = typeof rec.latex === 'string' ? stripMathDelimiters(rec.latex) : '';
    if (!rawLatex) continue;

    const dedupeKey = rawLatex.replace(/\s+/g, '');
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const label =
      typeof rec.label === 'string' && rec.label.trim()
        ? rec.label.trim().slice(0, 48)
        : i === 0
          ? 'Primary interpretation'
          : `Alternate ${i}`;

    results.push({ label, latex: rawLatex });
    if (results.length >= 3) break;
  }

  return results;
}

function buildMathInterpreterPrompt(input: string, context?: string): string {
  const ctx =
    context && context.trim() ? `\nContext: ${context.trim().slice(0, 350)}\n` : '';
  return [
    `Interpret into 2-3 KaTeX LaTeX suggestions ordered most likely first.`,
    `Return ONLY strict JSON: {"suggestions":[{"label":"2-5 word label","latex":"LaTeX without $"}]}`,
    ctx,
    `Input: ${input.trim()}`,
  ].join('\n');
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function pickLocalOllamaModel(timeoutMs = 400): Promise<string | null> {
  try {
    const res = await fetchWithTimeout(`${OLLAMA_BASE_URL}/api/tags`, { method: 'GET' }, timeoutMs);
    if (!res.ok) return null;
    const data = (await res.json()) as { models?: Array<{ name?: string; model?: string }> };
    const names = (data.models || [])
      .map((m) => (m.name || m.model || '').trim())
      .filter((n) => n.length > 0 && !n.toLowerCase().includes('embed'));
    if (names.length === 0) return null;

    for (const pref of PREFERRED_OLLAMA_MODELS) {
      const exactOrPrefix = names.find((n) => n.toLowerCase().startsWith(pref));
      if (exactOrPrefix) return exactOrPrefix;
    }
    for (const pref of PREFERRED_OLLAMA_MODELS) {
      const partial = names.find((n) => n.toLowerCase().includes(pref));
      if (partial) return partial;
    }
    return names[0];
  } catch {
    return null;
  }
}

async function tryOllamaInterpretMath(
  input: string,
  context?: string
): Promise<{ suggestions: MathInterpretationSuggestion[]; modelUsed: string } | null> {
  const model = ollamaModelState || (await pickLocalOllamaModel(400));
  if (!model) {
    ollamaReadyState = false;
    ollamaModelState = null;
    return null;
  }
  ollamaReadyState = true;
  ollamaModelState = model;

  try {
    const prompt = buildMathInterpreterPrompt(input, context);
    const res = await fetchWithTimeout(
      `${OLLAMA_BASE_URL}/api/generate`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          prompt,
          stream: false,
          format: 'json',
          keep_alive: '30m',
          options: {
            temperature: 0,
            num_predict: 160,
          },
        }),
      },
      6000
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { response?: string };
    if (!data.response) return null;
    const parsed = extractJsonBlock(data.response);
    const suggestions = normalizeMathSuggestions(parsed);
    if (suggestions.length === 0) return null;
    return { suggestions, modelUsed: model };
  } catch {
    ollamaReadyState = false;
    ollamaModelState = null;
    return null;
  }
}

function buildDeterministicMathInterpretations(input: string): MathInterpretationSuggestion[] {
  const raw = input.trim();
  const lower = raw.toLowerCase();
  const out: MathInterpretationSuggestion[] = [];

  if (lower.includes('rotation matrix')) {
    if (lower.includes('3x3') || lower.includes('3×3') || /\b(around|about)\s+[xyz]\b/.test(lower)) {
      if (/\bx\b/.test(lower)) {
        out.push({
          label: '3×3 rotation around x-axis',
          latex: 'R_x(\\theta) = \\begin{pmatrix} 1 & 0 & 0 \\\\ 0 & \\cos\\theta & -\\sin\\theta \\\\ 0 & \\sin\\theta & \\cos\\theta \\end{pmatrix}',
        });
      } else if (/\by\b/.test(lower)) {
        out.push({
          label: '3×3 rotation around y-axis',
          latex: 'R_y(\\theta) = \\begin{pmatrix} \\cos\\theta & 0 & \\sin\\theta \\\\ 0 & 1 & 0 \\\\ -\\sin\\theta & 0 & \\cos\\theta \\end{pmatrix}',
        });
      } else {
        out.push({
          label: '3×3 rotation around z-axis',
          latex: 'R_z(\\theta) = \\begin{pmatrix} \\cos\\theta & -\\sin\\theta & 0 \\\\ \\sin\\theta & \\cos\\theta & 0 \\\\ 0 & 0 & 1 \\end{pmatrix}',
        });
      }
      out.push({
        label: '2×2 planar rotation matrix',
        latex: 'R(\\theta) = \\begin{pmatrix} \\cos\\theta & -\\sin\\theta \\\\ \\sin\\theta & \\cos\\theta \\end{pmatrix}',
      });
      return out;
    }
    out.push(
      {
        label: '2×2 rotation matrix',
        latex: 'R(\\theta) = \\begin{pmatrix} \\cos\\theta & -\\sin\\theta \\\\ \\sin\\theta & \\cos\\theta \\end{pmatrix}',
      },
      {
        label: '3×3 rotation around z-axis',
        latex: 'R_z(\\theta) = \\begin{pmatrix} \\cos\\theta & -\\sin\\theta & 0 \\\\ \\sin\\theta & \\cos\\theta & 0 \\\\ 0 & 0 & 1 \\end{pmatrix}',
      }
    );
    return out;
  }

  if (lower.includes('identity matrix')) {
    const dim = lower.includes('2x2') || lower.includes('2×2') ? 2 : 3;
    if (dim === 2) {
      return [
        { label: '2×2 identity matrix', latex: 'I_2 = \\begin{pmatrix} 1 & 0 \\\\ 0 & 1 \\end{pmatrix}' },
        { label: 'Compact notation', latex: 'I_2 \\in \\mathbb{R}^{2 \\times 2}' },
      ];
    }
    return [
      {
        label: '3×3 identity matrix',
        latex: 'I_3 = \\begin{pmatrix} 1 & 0 & 0 \\\\ 0 & 1 & 0 \\\\ 0 & 0 & 1 \\end{pmatrix}',
      },
      { label: 'Compact notation', latex: 'I_3 \\in \\mathbb{R}^{3 \\times 3}' },
    ];
  }

  if (lower.includes('integral')) {
    const bounds = lower.match(/from\s+([^\s]+)\s+to\s+([^\s]+)(?:\s+of\s+(.+))?/i);
    if (bounds) {
      const a = bounds[1].replace(/inf(inity)?/i, '\\infty');
      const b = bounds[2].replace(/inf(inity)?/i, '\\infty');
      const body = (bounds[3] || 'f(x)')
        .replace(/e\^\(?-x\^2\)?/gi, 'e^{-x^2}')
        .replace(/\bdx\b/gi, '')
        .trim();
      return [
        { label: 'Definite integral', latex: `\\int_{${a}}^{${b}} ${body}\\,dx` },
        { label: 'Indefinite integral', latex: `\\int ${body}\\,dx` },
      ];
    }
  }

  if (lower.includes('limit')) {
    if (lower.includes('(1+1/n)^n') || lower.includes('1 + 1/n')) {
      return [
        { label: 'Euler limit definition', latex: '\\lim_{n \\to \\infty} \\left(1 + \\frac{1}{n}\\right)^n = e' },
        { label: 'Without evaluation', latex: '\\lim_{n \\to \\infty} \\left(1 + \\frac{1}{n}\\right)^n' },
      ];
    }
    return [
      { label: 'Standard limit', latex: '\\lim_{x \\to 0} f(x)' },
      { label: 'Limit at infinity', latex: '\\lim_{n \\to \\infty} a_n' },
    ];
  }

  const expTail = raw.match(/^([a-zA-Z0-9)]+)\^([a-zA-Z0-9]+)([+\-*/].+)$/);
  if (expTail) {
    const [, base, exp, tail] = expTail;
    return [
      { label: 'Standard precedence', latex: `${base}^{${exp}} ${tail}` },
      { label: 'Grouped exponent', latex: `${base}^{${exp}${tail}}` },
    ];
  }

  const simpleFrac = raw.match(/^([^/\s]+)\/([^/\s]+)$/);
  if (simpleFrac) {
    return [
      { label: 'Fraction', latex: `\\frac{${simpleFrac[1]}}{${simpleFrac[2]}}` },
      { label: 'Inline slash', latex: `${simpleFrac[1]} / ${simpleFrac[2]}` },
    ];
  }

  return [{ label: 'LaTeX expression', latex: raw }];
}

export async function interpretMathExpression(
  payload: CodexInterpretMathPayload,
  getMainWindow: () => BrowserWindow | null = () => null
): Promise<CodexInterpretMathResult> {
  const startedAt = Date.now();
  const input = (payload?.input || '').trim();
  const context = payload?.context?.trim().slice(0, 350);

  if (!input) {
    return {
      ok: false,
      suggestions: [],
      engine: 'fallback',
      elapsedMs: 0,
      error: 'Empty math input.',
    };
  }

  const cacheKey = `${input.toLowerCase()}||${(context || '').slice(0, 80)}`;
  const cached = mathInterpretCache.get(cacheKey);
  if (cached) {
    return { ...cached, elapsedMs: Date.now() - startedAt };
  }

  // 1. Try warm local Ollama first (~80-150ms in Metal unified RAM)
  const ollamaResult = await tryOllamaInterpretMath(input, context);
  if (ollamaResult && ollamaResult.suggestions.length > 0) {
    const elapsedMs = Date.now() - startedAt;
    recordLatency(elapsedMs);
    const result: CodexInterpretMathResult = {
      ok: true,
      suggestions: ollamaResult.suggestions,
      engine: 'ollama',
      modelUsed: ollamaResult.modelUsed,
      elapsedMs,
    };
    if (mathInterpretCache.size >= 64) {
      const oldest = mathInterpretCache.keys().next().value;
      if (oldest) mathInterpretCache.delete(oldest);
    }
    mathInterpretCache.set(cacheKey, result);
    return result;
  }

  // 2. Fallback to warm persistent `codex app-server` (dedicated math lane, low effort), then `codex exec`
  const prompt = buildMathInterpreterPrompt(input, context);
  const codexRes = await runCodexWithWarmServer({
    lane: 'math',
    requestId: `math-${Date.now()}`,
    prompt,
    model: appServer.isReady() ? undefined : 'gpt-5-mini',
    effort: 'low',
    timeoutMs: 25_000,
    emitToRenderer: false,
    getMainWindow,
  });

  if (codexRes.ok && codexRes.text) {
    try {
      const parsed = extractJsonBlock(codexRes.text);
      const suggestions = normalizeMathSuggestions(parsed);
      if (suggestions.length > 0) {
        const result: CodexInterpretMathResult = {
          ok: true,
          suggestions,
          engine: codexRes.engine || 'app-server',
          modelUsed: codexRes.modelUsed || 'gpt-5-mini',
          elapsedMs: Date.now() - startedAt,
        };
        if (mathInterpretCache.size >= 64) {
          const oldest = mathInterpretCache.keys().next().value;
          if (oldest) mathInterpretCache.delete(oldest);
        }
        mathInterpretCache.set(cacheKey, result);
        return result;
      }
    } catch {
      // fall through to deterministic fallback
    }
  }

  // 3. Deterministic offline fallback
  return {
    ok: true,
    suggestions: buildDeterministicMathInterpretations(input),
    engine: 'fallback',
    elapsedMs: Date.now() - startedAt,
    error: codexRes.error,
  };
}

// ─── IPC Registration ───────────────────────────────────────────────────

export function registerCodexAgentIpc(
  ipcMain: IpcMain,
  getMainWindow: () => BrowserWindow | null
): void {
  ipcMain.handle('codex:runtime-info', async (): Promise<CodexRuntimeInfo> => {
    return getCodexRuntimeInfo();
  });

  ipcMain.handle('codex:stream', async (_evt, payload: CodexStreamPayload): Promise<CodexStreamResult> => {
    const requestId = payload.requestId || `req-${Date.now()}`;
    const resolvedEffort = resolveReasoningEffort(payload.effort, payload.prompt, 'chat');
    const slicedNote = sliceRelevantNoteContext(
      payload.noteTitle,
      payload.noteContent,
      payload.prompt,
      1800
    );

    const vaultContext =
      payload.vaultNotes && payload.vaultNotes.length > 0
        ? `\nVault notes: ${payload.vaultNotes
            .slice(0, 12)
            .map((n) => n.title)
            .join(', ')}`
        : '';

    const fullPrompt = [
      `Active Note: ${payload.noteTitle}`,
      `---`,
      slicedNote,
      `---`,
      vaultContext,
      ``,
      `Request: ${payload.prompt}`,
    ].join('\n');

    const initialTrace: CodexTraceItem[] = [
      {
        id: 'mcp-read-note',
        label: `mcp.workspace.slice_note("${payload.noteTitle.slice(0, 26)}", ${slicedNote.length}c)`,
        status: 'completed',
      },
    ];
    if (payload.effort === 'auto') {
      initialTrace.push({
        id: 'effort-route',
        label: `codex.route_effort(auto -> ${resolvedEffort})`,
        status: 'completed',
      });
    }

    for (const t of initialTrace) {
      sendStreamEvent(getMainWindow, {
        requestId,
        type: 'trace',
        traceId: t.id,
        label: t.label,
        status: t.status,
        elapsedMs: 0,
        resolvedEffort,
      });
    }

    return runCodexWithWarmServer({
      lane: 'qa',
      requestId,
      prompt: fullPrompt,
      model: payload.model,
      effort: resolvedEffort,
      emitToRenderer: true,
      getMainWindow,
      initialTrace,
    });
  });

  ipcMain.handle('codex:cancel', async (_evt, requestId?: string): Promise<{ ok: boolean; cancelled: number }> => {
    let cancelled = await appServer.cancelRequest(requestId);

    const cancelExec = (id: string, entry: ActiveExecRun) => {
      entry.cancelled = true;
      cancelled += 1;
      try {
        entry.child.kill('SIGTERM');
        setTimeout(() => {
          if (!entry.child.killed) {
            try {
              entry.child.kill('SIGKILL');
            } catch {
              // ignore
            }
          }
        }, 1200).unref();
      } catch {
        // ignore
      }
      activeExecRuns.delete(id);
    };

    if (requestId) {
      const entry = activeExecRuns.get(requestId);
      if (entry) cancelExec(requestId, entry);
    } else {
      for (const [id, entry] of Array.from(activeExecRuns.entries())) {
        cancelExec(id, entry);
      }
    }

    return { ok: true, cancelled };
  });

  ipcMain.handle(
    'codex:generate-practice',
    async (_evt, payload: CodexGeneratePracticePayload): Promise<CodexGeneratePracticeResult> => {
      const startedAt = Date.now();
      const count = Math.min(5, Math.max(3, payload.count || 4));
      const requestId = `practice-${Date.now()}`;
      const customFocus = payload.customPrompt?.trim().slice(0, 600);
      const resolvedEffort = resolveReasoningEffort(
        payload.effort,
        customFocus ? `${payload.noteTitle} ${customFocus}` : payload.noteTitle,
        'practice'
      );
      const noteSlice =
        payload.noteContent.length <= 3600
          ? payload.noteContent
          : sliceRelevantNoteContext(
              payload.noteTitle,
              payload.noteContent,
              customFocus ? `${payload.noteTitle} ${customFocus}` : payload.noteTitle,
              3600
            );

      const prompt = [
        `Generate an on-demand STEM practice problem set grounded strictly in this note.`,
        `Return ONLY valid JSON — no markdown fences, no commentary.`,
        `Schema: {"questions":[{"concept":"...","difficulty":"Core"|"Applied"|"Synthesis","prompt":"...","latex":"optional KaTeX without $$","options":["A","B","C","D"],"correctIndex":0,"hint":"...","explanation":"...","verificationSteps":["Step 1","Step 2"]}]}`,
        ...(customFocus
          ? [`User Custom Focus & Specific Instructions (prioritize these): ${customFocus}`]
          : []),
        `Generate ${count} verified questions from:`,
        `Title: ${payload.noteTitle}`,
        `---`,
        noteSlice,
        `---`,
      ].join('\n');

      const res = await runCodexWithWarmServer({
        lane: 'qa',
        requestId,
        prompt,
        model: payload.model,
        effort: resolvedEffort,
        timeoutMs: 75_000,
        emitToRenderer: false,
        getMainWindow,
      });

      if (res.ok && res.text) {
        try {
          const parsed = extractJsonBlock(res.text);
          const questions = normalizePracticeQuestions(parsed, payload.noteTitle);
          if (questions.length >= 2) {
            return {
              ok: true,
              questions,
              source: 'codex',
              engine: res.engine,
              elapsedMs: Date.now() - startedAt,
              modelUsed: res.modelUsed,
            };
          }
        } catch {
          // fall through to deterministic fallback
        }
      }

      const fallbackQuestions = buildDeterministicPracticeFallback(
        payload.noteTitle,
        payload.noteContent
      );
      return {
        ok: true,
        questions: fallbackQuestions,
        source: 'fallback',
        engine: 'fallback',
        elapsedMs: Date.now() - startedAt,
        error: res.error,
      };
    }
  );

  ipcMain.handle(
    'codex:propose-note-edit',
    async (_evt, payload: CodexProposeEditPayload): Promise<CodexProposeEditResult> => {
      const startedAt = Date.now();
      const requestId = `edit-${Date.now()}`;
      const resolvedEffort = resolveReasoningEffort(payload.effort, payload.instruction, 'edit');

      const prompt = [
        `Propose a targeted Markdown/LaTeX edit to the user's active note in Mushin.`,
        `Return ONLY valid JSON — no markdown fences, no commentary outside JSON.`,
        `Schema: {"summary":"1-sentence summary","mode":"replace"|"append","targetSnippet":"EXACT substring from note if replace, else empty string","proposedSnippet":"clean Markdown + LaTeX"}`,
        ``,
        `Active Note Title: ${payload.noteTitle}`,
        `---`,
        payload.noteContent.slice(0, 8000),
        `---`,
        `Edit Instruction: ${payload.instruction}`,
      ].join('\n');

      const res = await runCodexWithWarmServer({
        lane: 'qa',
        requestId,
        prompt,
        model: payload.model,
        effort: resolvedEffort,
        timeoutMs: 75_000,
        emitToRenderer: false,
        getMainWindow,
      });

      if (res.ok && res.text) {
        try {
          const parsed = extractJsonBlock(res.text) as Record<string, unknown>;
          const summary =
            typeof parsed.summary === 'string' && parsed.summary.trim()
              ? parsed.summary.trim()
              : `Proposed edit to "${payload.noteTitle}"`;
          const mode: 'replace' | 'append' = parsed.mode === 'replace' ? 'replace' : 'append';
          const targetSnippet =
            typeof parsed.targetSnippet === 'string' ? parsed.targetSnippet : '';
          const proposedSnippet =
            typeof parsed.proposedSnippet === 'string' ? parsed.proposedSnippet.trim() : '';

          if (proposedSnippet) {
            const diff = buildLineDiff(payload.noteContent, mode, targetSnippet, proposedSnippet);
            return {
              ok: true,
              summary,
              mode: diff.effectiveMode,
              originalSnippet: diff.effectiveOriginal,
              proposedSnippet,
              updatedContent: diff.updatedContent,
              diffLines: diff.diffLines,
              elapsedMs: Date.now() - startedAt,
              source: 'codex',
              engine: res.engine,
              modelUsed: res.modelUsed,
            };
          }
        } catch {
          // fall through to deterministic fallback
        }
      }

      const fallback = buildFallbackNoteEdit(
        payload.instruction,
        payload.noteTitle,
        payload.noteContent
      );
      return {
        ...fallback,
        elapsedMs: Date.now() - startedAt,
        error: res.error,
      };
    }
  );

  ipcMain.handle(
    'codex:interpret-math',
    async (_evt, payload: CodexInterpretMathPayload): Promise<CodexInterpretMathResult> => {
      return interpretMathExpression(payload, getMainWindow);
    }
  );
}
