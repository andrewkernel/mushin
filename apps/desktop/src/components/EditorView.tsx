import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Code2,
  Columns2,
  Copy,
  FileText,
  History,
  Loader2,
  Network,
  Paperclip,
  Pin,
  Play,
  RotateCcw,
  Save,
  Search,
  SlidersHorizontal,
  Sparkles,
  Square,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { THEMES } from '../lib/themes';
import {
  MATH_SYMBOL_CATEGORIES,
  QUICK_MATH_SYMBOLS,
  type MathSymbolCategory,
} from '../lib/mathSymbols';
import {
  analyzeNoteReadability,
  appendEquationAppendix,
  cleanupWhitespace,
  deduplicateListItems,
  extractOpenTodosSummary,
  formatMarkdownTables,
  generateTableOfContents,
  normalizeLatexDelimiters,
  polishTypography,
  sortBulletLists,
  stripMarkdownToPlainText,
} from '../lib/textTransforms';
import { STEM_NOTE_TEMPLATES } from '../lib/noteTemplates';
import {
  applyQoLPrefsToDocument,
  loadQoLPrefs,
  saveQoLPrefs,
  type ReadingWidth,
} from '../lib/editorPrefs';
import {
  detectAmbientIntent,
  type AmbientIntentSuggestion,
} from '../lib/ambientIntent';
import {
  findContextualBacklinks,
  linkFirstUnlinkedMention,
} from '../lib/backlinks';
import {
  clearDraftSnapshot,
  findRecoverableDraft,
  formatDraftAge,
  type DraftSnapshot,
} from '../lib/draftJournal';
import {
  computeLineDelta,
  listSnapshots,
  saveSnapshot,
  type NoteSnapshot,
} from '../lib/versionHistory';
import {
  convertExpressionToLatex,
  detectMathAtCursor,
  extractMathPhraseAtCursor,
  type MathMatch,
  type MathSuggestion,
} from '../lib/mathParser';
import { MarkdownMathRenderer, MathBlock } from './MathText';
import { ProjectileArtifact, SvdArtifact } from './Artifacts';
import {
  WysiwygEditor,
  formatMathEngineBadge,
  getCachedAiMath,
  setCachedAiMath,
  sliceCaretContextWindow,
  type MathInterpretEngine,
} from './WysiwygEditor';

export interface EditorViewProps {
  onExportHtml: () => void;
}

type EditorViewMode = 'rich' | 'markdown';

interface CaretViewportCoords {
  left: number;
  top: number;
  bottom: number;
}

interface AiInterpretResponse {
  ok?: boolean;
  suggestions?: Array<{ label: string; latex: string }>;
  engine?: MathInterpretEngine;
  elapsedMs?: number;
  error?: string;
}

type CodexInterpretMathFn = (payload: {
  input: string;
  context?: string;
}) => Promise<AiInterpretResponse>;

interface MdAiSession {
  start: number;
  end: number;
  raw: string;
  suggestions: MathSuggestion[];
  loading: boolean;
  engine?: MathInterpretEngine;
  elapsedMs?: number;
  error?: string | null;
}

/**
 * Computes exact viewport coordinates for the caret inside a <textarea>
 * using a temporary off-screen styled mirror so the Smart Math Popover
 * floats directly above the caret in raw Markdown mode as well.
 */
function getTextareaCaretCoords(el: HTMLTextAreaElement, position: number): CaretViewportCoords {
  const rect = el.getBoundingClientRect();
  const style = window.getComputedStyle(el);

  const mirror = document.createElement('div');
  const propsToCopy = [
    'boxSizing',
    'width',
    'paddingTop',
    'paddingRight',
    'paddingBottom',
    'paddingLeft',
    'borderTopWidth',
    'borderRightWidth',
    'borderBottomWidth',
    'borderLeftWidth',
    'fontFamily',
    'fontSize',
    'fontWeight',
    'fontStyle',
    'letterSpacing',
    'lineHeight',
    'textTransform',
    'wordSpacing',
    'tabSize',
  ] as const;

  mirror.style.position = 'fixed';
  mirror.style.visibility = 'hidden';
  mirror.style.pointerEvents = 'none';
  mirror.style.whiteSpace = 'pre-wrap';
  mirror.style.wordWrap = 'break-word';
  mirror.style.overflow = 'hidden';
  mirror.style.top = `${rect.top}px`;
  mirror.style.left = `${rect.left}px`;

  for (const prop of propsToCopy) {
    mirror.style[prop] = style[prop];
  }

  mirror.textContent = el.value.slice(0, position);
  const marker = document.createElement('span');
  marker.textContent = '\u200b';
  mirror.appendChild(marker);
  document.body.appendChild(mirror);

  const markerRect = marker.getBoundingClientRect();
  const top = markerRect.top - el.scrollTop;
  const bottom = markerRect.bottom - el.scrollTop;
  const left = markerRect.left - el.scrollLeft;

  document.body.removeChild(mirror);

  return {
    left: Math.max(rect.left + 12, Math.min(left, rect.right - 12)),
    top: Math.max(rect.top, Math.min(top, rect.bottom)),
    bottom: Math.max(rect.top + 18, Math.min(bottom, rect.bottom)),
  };
}

export const EditorView: React.FC<EditorViewProps> = ({ onExportHtml }) => {
  const {
    notes,
    activeNoteId,
    setActiveNote,
    updateNoteContent,
    useSerifHeadings,
    themeId,
    setMode,
    setRightTab,
    showToast,
  } = useWorkspaceStore();

  const [viewMode, setViewMode] = useState<EditorViewMode>('rich');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [snapshots, setSnapshots] = useState<NoteSnapshot[]>([]);
  const [splitNoteId, setSplitNoteId] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [symbolsOpen, setSymbolsOpen] = useState(false);
  const [symbolCat, setSymbolCat] = useState<'all' | MathSymbolCategory>('all');
  const [cleanOpen, setCleanOpen] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [replaceQuery, setReplaceQuery] = useState('');
  const [findCaseSensitive, setFindCaseSensitive] = useState(false);
  const [scrollPct, setScrollPct] = useState(0);
  const [lectureMode, setLectureMode] = useState(false);
  const [lectureRunning, setLectureRunning] = useState(false);
  const [lectureSeconds, setLectureSeconds] = useState(0);
  const [ambientEnabled, setAmbientEnabled] = useState(true);
  const [ambientIntent, setAmbientIntent] = useState<AmbientIntentSuggestion | null>(null);
  const [dismissedIntentId, setDismissedIntentId] = useState<string | null>(null);
  const [activeCursorLine, setActiveCursorLine] = useState('');
  const [qolPrefs, setQolPrefs] = useState(() => loadQoLPrefs());
  const [attachment, setAttachment] = useState<{
    name: string;
    kind: 'pdf' | 'image';
    dataUrl: string;
  } | null>(null);

  // Markdown-mode Smart Math + AI Interpret state
  const [cursorPos, setCursorPos] = useState(0);
  const [caretCoords, setCaretCoords] = useState<CaretViewportCoords | null>(null);
  const [selectedSuggestionIdx, setSelectedSuggestionIdx] = useState(0);
  const [dismissedRaw, setDismissedRaw] = useState<string | null>(null);
  const [customEditOpen, setCustomEditOpen] = useState(false);
  const [customLatex, setCustomLatex] = useState('');
  const [mdAiSession, setMdAiSession] = useState<MdAiSession | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const mdAiReqIdRef = useRef<number>(0);

  const note = notes.find((n) => n.id === activeNoteId) || notes[0];
  const theme = THEMES.find((t) => t.id === themeId) || THEMES[0];
  const splitNote = useMemo(
    () => (splitNoteId ? notes.find((n) => n.id === splitNoteId) || null : null),
    [splitNoteId, notes]
  );

  const activeId = note?.id;
  const activeContent = note?.content;

  // Apply persisted reading width / font / accessibility preferences & ⌘F shortcut
  useEffect(() => {
    applyQoLPrefsToDocument(qolPrefs);
  }, [qolPrefs]);

  useEffect(() => {
    if (!lectureMode || !lectureRunning) return;
    const id = window.setInterval(() => setLectureSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [lectureMode, lectureRunning]);

  // Instant 20ms Ambient Intent Skimmer on the live cursor line (works anywhere in the note)
  useEffect(() => {
    if (!ambientEnabled || !activeContent) {
      setAmbientIntent(null);
      return;
    }
    const timer = window.setTimeout(() => {
      const detected = detectAmbientIntent(activeContent, activeCursorLine);
      if (detected && detected.id === dismissedIntentId) {
        setAmbientIntent(null);
      } else {
        setAmbientIntent(detected);
      }
    }, 20);
    return () => window.clearTimeout(timer);
  }, [ambientEnabled, activeContent, activeCursorLine, dismissedIntentId]);

  const [recoverableDraft, setRecoverableDraft] = useState<DraftSnapshot | null>(null);
  const activeContentRef = useRef(activeContent || '');
  activeContentRef.current = activeContent || '';

  useEffect(() => {
    if (!activeId) {
      setRecoverableDraft(null);
      return;
    }
    const draft = findRecoverableDraft(activeId, activeContentRef.current);
    setRecoverableDraft(draft);
  }, [activeId]);

  const acceptAmbientIntent = useCallback(() => {
    if (!ambientIntent || !activeId || activeContent === undefined) return;
    // Insert cleanly right after the active cursor line if found, else append at bottom
    const needle = activeCursorLine.trim();
    let nextContent = `${activeContent.trimEnd()}\n\n${ambientIntent.insertMarkdown}\n`;
    if (needle.length >= 3) {
      const idx = activeContent.indexOf(needle);
      if (idx !== -1) {
        const lineEnd = activeContent.indexOf('\n', idx + needle.length);
        const pos = lineEnd === -1 ? activeContent.length : lineEnd;
        nextContent = `${activeContent.slice(0, pos)}\n\n${ambientIntent.insertMarkdown}\n${activeContent.slice(pos).replace(/^\n+/, '\n')}`;
      }
    }
    updateNoteContent(activeId, nextContent);
    showToast(`Materialized: ${ambientIntent.title.replace(/^Insert\s+/i, '')}`);
    setDismissedIntentId(ambientIntent.id);
    setAmbientIntent(null);
  }, [ambientIntent, activeId, activeContent, activeCursorLine, updateNoteContent, showToast]);

  const formatLectureTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setFindOpen((v) => !v);
      } else if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        setLectureMode((prev) => {
          const next = !prev;
          setLectureRunning(next);
          showToast(next ? 'Live Lecture Mode started (⌘J timestamp, ⌘⇧Q flag review)' : 'Live Lecture Mode closed');
          return next;
        });
      } else if (activeId && activeContent !== undefined && (e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        const ts = formatLectureTime(lectureSeconds);
        updateNoteContent(activeId, `${activeContent.trimEnd()}\n\n**[${ts}]** `);
        showToast(`Inserted [${ts}] timestamp`);
      } else if (activeId && activeContent !== undefined && (e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'q') {
        e.preventDefault();
        const ts = formatLectureTime(lectureSeconds);
        updateNoteContent(activeId, `${activeContent.trimEnd()}\n- [ ] **[${ts}] Review:** `);
        showToast(`Flagged review item at [${ts}]`);
      } else if (activeId && activeContent !== undefined && (e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        const ts = formatLectureTime(lectureSeconds);
        updateNoteContent(activeId, `${activeContent.trimEnd()}\n\n> **Exam Hint [${ts}]:** `);
        showToast(`Inserted Exam Hint callout at [${ts}]`);
      } else if (ambientIntent && (e.metaKey || e.ctrlKey) && e.key === '.') {
        e.preventDefault();
        acceptAmbientIntent();
      } else if (ambientIntent && e.key === 'Escape') {
        setDismissedIntentId(ambientIntent.id);
        setAmbientIntent(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeId, activeContent, lectureSeconds, updateNoteContent, showToast, ambientIntent, acceptAmbientIntent]);

  const readability = useMemo(
    () => analyzeNoteReadability(activeContent ?? ''),
    [activeContent]
  );

  const contextualBacklinks = useMemo(
    () => (note ? findContextualBacklinks(note, notes) : { linked: [], unlinked: [] }),
    [note, notes]
  );

  const findMatchCount = useMemo(() => {
    if (!findQuery || !activeContent) return 0;
    const escaped = findQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const rx = new RegExp(escaped, findCaseSensitive ? 'g' : 'gi');
    return (activeContent.match(rx) ?? []).length;
  }, [findQuery, activeContent, findCaseSensitive]);

  const isPinned = Boolean(activeId && qolPrefs.pinnedNoteIds.includes(activeId));

  const togglePinActive = () => {
    if (!activeId) return;
    setQolPrefs((prev) => {
      const exists = prev.pinnedNoteIds.includes(activeId);
      const pinnedNoteIds = exists
        ? prev.pinnedNoteIds.filter((id) => id !== activeId)
        : [activeId, ...prev.pinnedNoteIds];
      const next = { ...prev, pinnedNoteIds };
      saveQoLPrefs(next);
      showToast(exists ? 'Unpinned note' : 'Pinned note to top');
      return next;
    });
  };

  const cycleReadingWidth = () => {
    const order: ReadingWidth[] = ['narrow', 'balanced', 'wide'];
    setQolPrefs((prev) => {
      const nextWidth = order[(order.indexOf(prev.readingWidth) + 1) % order.length];
      const next = { ...prev, readingWidth: nextWidth };
      saveQoLPrefs(next);
      showToast(`Reading width → ${nextWidth}`);
      return next;
    });
  };

  // Refresh version history when active note changes & stop speech synthesis on note switch/unmount
  useEffect(() => {
    if (!activeId) return;
    setSnapshots(listSnapshots(activeId));
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
    }
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [activeId]);

  useEffect(() => {
    if (!activeId || activeContent === undefined) return;
    const timer = window.setTimeout(() => {
      const res = saveSnapshot(activeId, activeContent, 'Auto-snapshot');
      if (res.saved) setSnapshots(res.list);
    }, 15000);
    return () => window.clearTimeout(timer);
  }, [activeId, activeContent]);

  const handleContentChange = useCallback(
    (nextMarkdown: string) => {
      if (!note) return;
      updateNoteContent(note.id, nextMarkdown);
    },
    [note, updateNoteContent]
  );

  const detectedMdMatch: MathMatch | null = useMemo(() => {
    if (!note || viewMode !== 'markdown') return null;
    const match = detectMathAtCursor(note.content, cursorPos);
    if (match && match.raw === dismissedRaw) return null;
    return match;
  }, [note, viewMode, cursorPos, dismissedRaw]);

  if (!note) return null;

  const mdMathMatch: MathMatch | null = mdAiSession
    ? {
        start: mdAiSession.start,
        end: mdAiSession.end,
        raw: mdAiSession.raw,
        suggestions: mdAiSession.suggestions,
      }
    : detectedMdMatch;

  const activeMdSuggestion: MathSuggestion | null =
    mdMathMatch && mdMathMatch.suggestions.length > 0
      ? mdMathMatch.suggestions[Math.min(selectedSuggestionIdx, mdMathMatch.suggestions.length - 1)]
      : null;

  const triggerMdAiInterpret = async () => {
    const el = textareaRef.current;
    if (!el) return;

    const selStart = el.selectionStart;
    const selEnd = el.selectionEnd;

    let start = selStart;
    let end = selEnd;
    let raw: string;

    if (selEnd > selStart) {
      raw = note.content.slice(selStart, selEnd).trim();
    } else if (detectedMdMatch) {
      start = detectedMdMatch.start;
      end = detectedMdMatch.end;
      raw = detectedMdMatch.raw;
    } else {
      const phrase = extractMathPhraseAtCursor(note.content, selStart);
      if (!phrase) return;
      start = phrase.start;
      end = phrase.end;
      raw = phrase.raw;
    }

    if (!raw) return;

    // Invalidate any previous in-flight request immediately
    const reqId = ++mdAiReqIdRef.current;

    setCaretCoords(getTextareaCaretCoords(el, start));
    setSelectedSuggestionIdx(0);
    setCustomEditOpen(false);
    setDismissedRaw(null);

    // Instant <1ms client-side cache hit (shared with Rich editor!)
    const cached = getCachedAiMath(raw);
    if (cached && cached.length > 0) {
      setMdAiSession({
        start,
        end,
        raw,
        suggestions: cached,
        loading: false,
        engine: 'cached',
        elapsedMs: 0,
        error: null,
      });
      return;
    }

    const localSeed =
      detectedMdMatch && detectedMdMatch.raw === raw
        ? detectedMdMatch.suggestions
        : convertExpressionToLatex(raw);

    setMdAiSession({
      start,
      end,
      raw,
      suggestions: localSeed,
      loading: true,
      error: null,
    });

    const bridgeFn = (window.mushin as unknown as { codexInterpretMath?: CodexInterpretMathFn } | undefined)
      ?.codexInterpretMath;

    if (!bridgeFn) {
      if (mdAiReqIdRef.current !== reqId) return;
      setMdAiSession((prev) =>
        prev
          ? {
              ...prev,
              loading: false,
              engine: localSeed.length > 0 ? 'fallback' : undefined,
              elapsedMs: localSeed.length > 0 ? 0 : undefined,
              error:
                localSeed.length === 0
                  ? 'AI interpreter requires the desktop bridge — click Modify to enter LaTeX.'
                  : null,
            }
          : null
      );
      return;
    }

    try {
      // Tight ~280-char window centered around the caret/selection
      const context = sliceCaretContextWindow(note.content, start, end, 280);

      const res = await bridgeFn({ input: raw, context });
      if (mdAiReqIdRef.current !== reqId) return;

      const seen = new Set<string>();
      const merged: MathSuggestion[] = [];
      for (const item of res?.suggestions ?? []) {
        const tex = String(item?.latex ?? '').trim();
        if (!tex || seen.has(tex)) continue;
        seen.add(tex);
        merged.push({
          label: String(item?.label || 'AI'),
          latex: tex,
          rawReplacement: `$${tex}$`,
        });
      }
      for (const loc of localSeed) {
        if (merged.length >= 4) break;
        if (!seen.has(loc.latex)) {
          seen.add(loc.latex);
          merged.push(loc);
        }
      }

      if (merged.length > 0) {
        setCachedAiMath(raw, merged);
      }

      setSelectedSuggestionIdx(0);
      setMdAiSession((prev) =>
        prev
          ? {
              ...prev,
              suggestions: merged,
              loading: false,
              engine: res?.engine,
              elapsedMs: res?.elapsedMs,
              error: merged.length === 0 ? res?.error || 'Could not interpret expression — try Modify.' : null,
            }
          : null
      );
    } catch (err) {
      if (mdAiReqIdRef.current !== reqId) return;
      const msg = err instanceof Error ? err.message : 'AI interpretation failed';
      setMdAiSession((prev) =>
        prev
          ? {
              ...prev,
              loading: false,
              error: localSeed.length === 0 ? msg : null,
            }
          : null
      );
    }
  };

  const acceptMdMath = (replacement: string, addTrailingSpace = true) => {
    if (!mdMathMatch) return;
    mdAiReqIdRef.current++;
    const suffix = addTrailingSpace ? ' ' : '';
    const updated =
      note.content.slice(0, mdMathMatch.start) +
      replacement +
      suffix +
      note.content.slice(mdMathMatch.end);
    const nextCursor = mdMathMatch.start + replacement.length + suffix.length;
    updateNoteContent(note.id, updated);
    setMdAiSession(null);
    setSelectedSuggestionIdx(0);
    setCustomEditOpen(false);
    setDismissedRaw(null);

    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(nextCursor, nextCursor);
        setCursorPos(nextCursor);
        setCaretCoords(getTextareaCaretCoords(textareaRef.current, nextCursor));
      }
    });
  };

  const handleMdKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'm') {
      e.preventDefault();
      void triggerMdAiInterpret();
      return;
    }

    if (!mdMathMatch || customEditOpen) return;

    if ((e.key === ' ' || e.key === 'Tab') && activeMdSuggestion) {
      e.preventDefault();
      acceptMdMath(activeMdSuggestion.rawReplacement, e.key === ' ');
      return;
    }

    if (e.key === 'Enter' && mdAiSession && activeMdSuggestion) {
      e.preventDefault();
      acceptMdMath(activeMdSuggestion.rawReplacement, false);
      return;
    }

    if (e.key === 'ArrowDown' && mdMathMatch.suggestions.length > 1) {
      e.preventDefault();
      setSelectedSuggestionIdx((i) => (i + 1) % mdMathMatch.suggestions.length);
      return;
    }

    if (e.key === 'ArrowUp' && mdMathMatch.suggestions.length > 1) {
      e.preventDefault();
      setSelectedSuggestionIdx((i) => (i - 1 + mdMathMatch.suggestions.length) % mdMathMatch.suggestions.length);
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      mdAiReqIdRef.current++;
      setMdAiSession(null);
      setDismissedRaw(mdMathMatch.raw);
    }
  };

  const syncMdCursor = (el: HTMLTextAreaElement) => {
    const pos = el.selectionStart;
    setCursorPos(pos);
    setCaretCoords(getTextareaCaretCoords(el, pos));
    setSelectedSuggestionIdx(0);
    setDismissedRaw(null);
    // Always invalidate any in-flight ⌘M request when typing or moving caret
    mdAiReqIdRef.current++;
    if (mdAiSession) {
      setMdAiSession(null);
    }
  };

  // Avoid duplicating an artifact if it's already embedded inline via :::artifact
  const hasInlineProjectile = /:::artifact\s+projectile/i.test(note.content);
  const hasInlineSvd = /:::artifact\s+svd/i.test(note.content);

  const mdPopoverStyle: React.CSSProperties | undefined = (() => {
    if (!caretCoords) return undefined;
    const width = 410;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
    const left = Math.max(16, Math.min(caretCoords.left, vw - width - 16));
    const placeBelow = caretCoords.top < 175;
    return placeBelow
      ? { position: 'fixed', left, top: caretCoords.bottom + 10, zIndex: 60 }
      : { position: 'fixed', left, top: caretCoords.top - 10, transform: 'translateY(-100%)', zIndex: 60 };
  })();

  return (
    <div className="h-full flex flex-col overflow-hidden bg-[var(--bg)]">
      {/* Clean Apple macOS Contextual Action Bar */}
      <div className="h-11 px-5 border-b border-[var(--border-soft)] flex items-center justify-between gap-2 shrink-0 bg-[var(--bg)]/85 backdrop-blur-md">
        <div className="flex items-center gap-0.5 min-w-0 overflow-x-auto">
          {note.audioTimestamp && (
            <button
              onClick={() => {
                setMode('audio');
                showToast(`Jumped to ${note.audioTimestamp}`);
              }}
              className="apple-toolbar-btn mono shrink-0"
            >
              <Play className="w-3 h-3 fill-current text-[var(--accent)]" />
              <span>{note.audioTimestamp}</span>
            </button>
          )}
          <button
            onClick={() => {
              if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
                showToast('Text-to-speech is unavailable in this environment');
                return;
              }
              if (speaking) {
                window.speechSynthesis.cancel();
                setSpeaking(false);
                return;
              }
              const spoken = note.content
                .replace(/```[\s\S]*?```/g, ' code block. ')
                .replace(/\$\$[\s\S]*?\$\$/g, ' equation. ')
                .replace(/:::artifact\s+\w+/g, '')
                .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
                .replace(/[#*_`>[\]()]/g, ' ')
                .replace(/\s+/g, ' ')
                .trim();
              if (!spoken) return;
              window.speechSynthesis.cancel();
              const utter = new SpeechSynthesisUtterance(spoken.slice(0, 8000));
              utter.rate = 1.05;
              utter.onend = () => setSpeaking(false);
              utter.onerror = () => setSpeaking(false);
              setSpeaking(true);
              window.speechSynthesis.speak(utter);
            }}
            title="Listen to this note or Study Podcast offline"
            data-active={speaking}
            className="apple-toolbar-btn shrink-0"
          >
            {speaking ? (
              <Square className="w-3 h-3 fill-current text-[var(--accent)]" />
            ) : (
              <Volume2 className="w-3.5 h-3.5" />
            )}
            <span>{speaking ? 'Stop' : 'Listen'}</span>
          </button>
          <button
            onClick={() => {
              setLectureMode((prev) => {
                const next = !prev;
                setLectureRunning(next);
                return next;
              });
            }}
            title="Live Lecture Capture Mode (⌘⇧L)"
            data-active={lectureMode}
            className="apple-toolbar-btn shrink-0"
          >
            <span className={`w-1.5 h-1.5 rounded-full ${lectureMode && lectureRunning ? 'bg-rose-500 animate-pulse' : 'bg-current opacity-60'}`} />
            <span>{lectureMode ? formatLectureTime(lectureSeconds) : 'Lecture'}</span>
          </button>
          <button
            onClick={() => setSymbolsOpen((v) => !v)}
            title="Toggle Quick LaTeX Symbol Bar"
            data-active={symbolsOpen}
            className="apple-toolbar-btn shrink-0"
          >
            <span className="mono">Σ</span>
            <span>Symbols</span>
          </button>
          <button
            onClick={() => setCleanOpen((v) => !v)}
            title="Smart Note Transforms & Cleanup"
            data-active={cleanOpen}
            className="apple-toolbar-btn shrink-0"
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>Clean</span>
          </button>
          <button
            onClick={() => setFindOpen((v) => !v)}
            title="Find & Replace in Note (⌘F)"
            data-active={findOpen}
            className="apple-toolbar-btn shrink-0"
          >
            <Search className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={togglePinActive}
            title={isPinned ? 'Unpin Note' : 'Pin Note'}
            data-active={isPinned}
            className="apple-toolbar-btn shrink-0"
          >
            <Pin className="w-3.5 h-3.5" />
          </button>
          <div className="w-px h-3.5 bg-[var(--border)] mx-1 shrink-0" />
          <button
            onClick={() => setMode('graph')}
            className="apple-toolbar-btn shrink-0"
          >
            <Network className="w-3.5 h-3.5" />
            <span>Graph</span>
          </button>
          <button
            onClick={() => setRightTab('codex')}
            className="apple-toolbar-btn shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>Ask AI</span>
          </button>
          <button
            onClick={() => {
              if (splitNoteId) {
                setSplitNoteId(null);
              } else {
                const other = notes.find((n) => n.id !== note.id) || note;
                setSplitNoteId(other.id);
              }
            }}
            title="Pin a reference note side-by-side"
            data-active={Boolean(splitNoteId)}
            className="apple-toolbar-btn shrink-0"
          >
            <Columns2 className="w-3.5 h-3.5" />
            <span>Split</span>
          </button>
          <button
            onClick={async () => {
              if (!window.mushin?.pickAttachment) {
                showToast('Attachment viewer requires the Electron desktop app');
                return;
              }
              const res = await window.mushin.pickAttachment();
              if (!res.ok || !res.dataUrl || !res.name || !res.kind) {
                if (res.error) showToast(res.error);
                return;
              }
              setSplitNoteId(null);
              setAttachment({ name: res.name, kind: res.kind, dataUrl: res.dataUrl });
              showToast(`Opened ${res.name} side-by-side`);
            }}
            title="Open a local PDF or Image side-by-side"
            data-active={Boolean(attachment)}
            className="apple-toolbar-btn shrink-0"
          >
            <Paperclip className="w-3.5 h-3.5" />
            <span>Media</span>
          </button>
          <button
            onClick={() => {
              setSnapshots(listSnapshots(note.id));
              setHistoryOpen((o) => !o);
            }}
            title="Local Version History"
            data-active={historyOpen}
            className="apple-toolbar-btn shrink-0"
          >
            <History className="w-3.5 h-3.5" />
            <span>History</span>
          </button>
        </div>

        {/* Clean Rich | Markdown Toggle */}
        <div className="inline-flex rounded-[7px] border border-[var(--border)] bg-[var(--rail)] p-0.5 text-[12px] shrink-0">
          {(
            [
              { id: 'rich', label: 'Rich', icon: <FileText className="w-3 h-3" /> },
              { id: 'markdown', label: 'Markdown', icon: <Code2 className="w-3 h-3" /> },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              onClick={() => setViewMode(item.id)}
              className={`px-2.5 py-1 rounded-[5px] flex items-center gap-1.5 transition-colors ${
                viewMode === item.id
                  ? 'bg-[var(--surface-elevated)] text-[var(--fg)] fw-510'
                  : 'text-[var(--muted)] hover:text-[var(--fg-2)]'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Reading Progress Bar */}
      <div className="no-print h-[2px] w-full bg-[var(--border-soft)] shrink-0 overflow-hidden">
        <div
          className="h-full bg-[var(--accent)] transition-all duration-150"
          style={{ width: `${Math.round(scrollPct)}%` }}
        />
      </div>

      {/* Live Lecture Fast-Capture Ribbon (⌘⇧L) */}
      {lectureMode && (
        <div className="no-print px-5 py-2 border-b border-[var(--border-soft)] bg-[var(--rail)] flex items-center justify-between gap-2 flex-wrap text-[11.5px] shrink-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="flex items-center gap-1.5 mono text-[var(--fg)] fw-510">
              <span className={`w-2 h-2 rounded-full ${lectureRunning ? 'bg-rose-500 animate-pulse' : 'bg-[var(--meta)]'}`} />
              {formatLectureTime(lectureSeconds)}
            </span>
            <button
              type="button"
              onClick={() => setLectureRunning((r) => !r)}
              className="apple-toolbar-btn !h-6 !px-2 !text-[11px]"
            >
              {lectureRunning ? 'Pause' : 'Resume'}
            </button>
            <div className="w-px h-3.5 bg-[var(--border)]" />
            <button
              type="button"
              onClick={() => {
                const ts = formatLectureTime(lectureSeconds);
                updateNoteContent(note.id, `${note.content.trimEnd()}\n\n**[${ts}]** `);
                showToast(`Inserted [${ts}] timestamp`);
              }}
              className="apple-toolbar-btn !h-6 !px-2 !text-[11px]"
            >
              <span>Timestamp</span>
              <span className="kbd">⌘J</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const ts = formatLectureTime(lectureSeconds);
                updateNoteContent(note.id, `${note.content.trimEnd()}\n- [ ] **[${ts}] Review:** `);
                showToast(`Flagged review item at [${ts}]`);
              }}
              className="apple-toolbar-btn !h-6 !px-2 !text-[11px]"
            >
              <span>Flag Review</span>
              <span className="kbd">⌘⇧Q</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const ts = formatLectureTime(lectureSeconds);
                updateNoteContent(note.id, `${note.content.trimEnd()}\n\n> **Exam Hint [${ts}]:** `);
                showToast(`Inserted Exam Hint at [${ts}]`);
              }}
              className="apple-toolbar-btn !h-6 !px-2 !text-[11px]"
            >
              <span>Exam Hint</span>
              <span className="kbd">⌘⇧B</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              let next = normalizeLatexDelimiters(note.content).content;
              next = formatMarkdownTables(next).content;
              next = polishTypography(next).content;
              next = cleanupWhitespace(next);
              const todos = extractOpenTodosSummary(next);
              if (todos.count > 0 && !next.includes('## Open Action Items')) {
                next = todos.content;
              }
              updateNoteContent(note.id, next);
              setLectureRunning(false);
              setLectureMode(false);
              showToast('Finished & polished lecture note');
            }}
            className="btn-tactile h-6 px-2.5 rounded-[6px] text-[11px] fw-510 cursor-pointer shrink-0"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-on)' }}
          >
            Finish &amp; Polish Lecture
          </button>
        </div>
      )}

      {/* Crash-Safe Draft Recovery Banner */}
      {recoverableDraft && (
        <div className="no-print px-6 py-2 border-b border-amber-500/25 bg-amber-500/10 flex items-center justify-between gap-3 text-[12px] shrink-0">
          <div className="flex items-center gap-2 text-amber-300 min-w-0">
            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              Unsaved local draft found from{' '}
              <span className="mono font-medium">{formatDraftAge(recoverableDraft.savedAt)}</span>.
              Restore it?
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                updateNoteContent(note.id, recoverableDraft.content);
                clearDraftSnapshot(note.id);
                setRecoverableDraft(null);
                showToast('Restored unsaved draft');
              }}
              className="h-6 px-2.5 rounded-[5px] bg-amber-500 text-black text-[11px] fw-510 hover:opacity-90 cursor-pointer"
            >
              Restore Draft
            </button>
            <button
              type="button"
              onClick={() => {
                clearDraftSnapshot(note.id);
                setRecoverableDraft(null);
                showToast('Discarded recovery draft');
              }}
              className="h-6 px-2 rounded-[5px] border border-amber-500/30 text-amber-200 text-[11px] hover:bg-amber-500/15 cursor-pointer"
            >
              Discard
            </button>
          </div>
        </div>
      )}

      {/* In-Note Find & Replace Bar (⌘F) */}
      {findOpen && (
        <div className="no-print px-6 py-2 border-b border-[var(--border-soft)] bg-[var(--rail)] flex items-center gap-2 flex-wrap text-[12px] shrink-0">
          <input
            type="text"
            value={findQuery}
            onChange={(e) => setFindQuery(e.target.value)}
            placeholder="Find in note…"
            className="h-7 px-2.5 rounded-[5px] border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] outline-none focus:border-[var(--accent)] w-44"
          />
          <input
            type="text"
            value={replaceQuery}
            onChange={(e) => setReplaceQuery(e.target.value)}
            placeholder="Replace with…"
            className="h-7 px-2.5 rounded-[5px] border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] outline-none focus:border-[var(--accent)] w-40"
          />
          <button
            type="button"
            onClick={() => setFindCaseSensitive((v) => !v)}
            title="Match case"
            className={`h-7 px-2 rounded-[5px] border mono text-[11px] cursor-pointer ${
              findCaseSensitive
                ? 'border-[var(--accent)] text-[var(--accent)] bg-[var(--surface-elevated)]'
                : 'border-[var(--border)] text-[var(--muted)] bg-[var(--bg)]'
            }`}
          >
            Aa
          </button>
          <span className="mono text-[11px] text-[var(--muted)] min-w-[66px]">
            {findQuery ? `${findMatchCount} match${findMatchCount === 1 ? '' : 'es'}` : '0 matches'}
          </span>
          <button
            type="button"
            disabled={!findQuery || findMatchCount === 0}
            onClick={() => {
              const escaped = findQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
              const rx = new RegExp(escaped, findCaseSensitive ? '' : 'i');
              updateNoteContent(note.id, note.content.replace(rx, replaceQuery));
              showToast('Replaced next match');
            }}
            className="h-7 px-2.5 rounded-[5px] border border-[var(--border)] bg-[var(--surface)] text-[var(--fg)] disabled:opacity-40 cursor-pointer"
          >
            Replace
          </button>
          <button
            type="button"
            disabled={!findQuery || findMatchCount === 0}
            onClick={() => {
              const escaped = findQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
              const rx = new RegExp(escaped, findCaseSensitive ? 'g' : 'gi');
              const count = findMatchCount;
              updateNoteContent(note.id, note.content.replace(rx, replaceQuery));
              showToast(`Replaced ${count} match${count === 1 ? '' : 'es'}`);
            }}
            className="h-7 px-2.5 rounded-[5px] text-[11.5px] fw-510 disabled:opacity-40 cursor-pointer"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-on)' }}
          >
            Replace All
          </button>
          <button
            type="button"
            onClick={() => setFindOpen(false)}
            className="ml-auto p-1 text-[var(--muted)] hover:text-[var(--fg)] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Smart Note Transforms Bar */}
      {cleanOpen && (
        <div className="no-print px-6 py-2 border-b border-[var(--border-soft)] bg-[var(--rail)] flex items-center gap-1.5 flex-wrap text-[11.5px] shrink-0">
          {[
            {
              label: 'Format Tables',
              run: () => {
                const r = formatMarkdownTables(note.content);
                updateNoteContent(note.id, r.content);
                showToast(r.tablesFormatted > 0 ? `Formatted ${r.tablesFormatted} table(s)` : 'No tables found');
              },
            },
            {
              label: 'Fix LaTeX',
              run: () => {
                const r = normalizeLatexDelimiters(note.content);
                updateNoteContent(note.id, r.content);
                showToast(r.fixes > 0 ? `Fixed ${r.fixes} delimiter(s)` : 'LaTeX already balanced');
              },
            },
            {
              label: 'Polish Arrows',
              run: () => {
                const r = polishTypography(note.content);
                updateNoteContent(note.id, r.content);
                showToast(r.replacements > 0 ? `Polished ${r.replacements} symbol(s)` : 'Already polished');
              },
            },
            {
              label: 'Clean Spaces',
              run: () => {
                updateNoteContent(note.id, cleanupWhitespace(note.content));
                showToast('Cleaned whitespace');
              },
            },
            {
              label: 'Sort Lists',
              run: () => {
                const r = sortBulletLists(note.content);
                updateNoteContent(note.id, r.content);
                showToast(r.sortedBlocks > 0 ? `Sorted ${r.sortedBlocks} list(s)` : 'No bullet lists found');
              },
            },
            {
              label: 'Dedupe Lists',
              run: () => {
                const r = deduplicateListItems(note.content);
                updateNoteContent(note.id, r.content);
                showToast(r.removed > 0 ? `Removed ${r.removed} duplicate(s)` : 'No duplicates');
              },
            },
            {
              label: 'Auto TOC',
              run: () => {
                updateNoteContent(note.id, generateTableOfContents(note.content));
                showToast('Generated Table of Contents');
              },
            },
            {
              label: 'Equation Appendix',
              run: () => {
                const r = appendEquationAppendix(note.content);
                updateNoteContent(note.id, r.content);
                showToast(r.count > 0 ? `Appended ${r.count} equation(s)` : 'No equations found');
              },
            },
            {
              label: 'Extract TODOs',
              run: () => {
                const r = extractOpenTodosSummary(note.content);
                updateNoteContent(note.id, r.content);
                showToast(r.count > 0 ? `Extracted ${r.count} open task(s)` : 'No open tasks');
              },
            },
            {
              label: 'Copy Plain Text',
              run: () => {
                void navigator.clipboard?.writeText(stripMarkdownToPlainText(note.content));
                showToast('Copied clean plain text');
              },
            },
          ].map((act) => (
            <button
              key={act.label}
              type="button"
              onClick={act.run}
              className="btn-quiet px-2.5 py-1 rounded-[5px] border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--accent)] text-[var(--fg-2)] hover:text-[var(--fg)] cursor-pointer"
            >
              {act.label}
            </button>
          ))}
        </div>
      )}

      {/* Collapsible Categorized Quick LaTeX Symbol Bar */}
      {symbolsOpen && (
        <div className="no-print px-6 py-2 border-b border-[var(--border-soft)] bg-[var(--rail)] space-y-1.5 shrink-0">
          <div className="flex items-center gap-1 flex-wrap">
            {MATH_SYMBOL_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSymbolCat(cat.id)}
                className={`px-2 py-0.5 rounded-[4px] text-[10.5px] cursor-pointer ${
                  symbolCat === cat.id
                    ? 'bg-[var(--accent)] text-[var(--accent-on)] fw-510'
                    : 'bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--fg)] border border-[var(--border-soft)]'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1 flex-wrap">
            {QUICK_MATH_SYMBOLS.filter((s) => symbolCat === 'all' || s.category === symbolCat).map((sym) => (
              <button
                key={`${sym.title}-${sym.label}`}
                type="button"
                title={`${sym.title}: $${sym.latex}$`}
                onClick={() => {
                  updateNoteContent(note.id, `${note.content.trimEnd()} $${sym.latex}$`);
                  showToast(`Inserted ${sym.label}`);
                }}
                className="btn-quiet h-7 min-w-[28px] px-2 rounded-[5px] border border-[var(--border-soft)] bg-[var(--bg)] hover:border-[var(--accent)] text-[12px] mono text-[var(--fg)]"
              >
                {sym.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main Editor Stage (+ Optional Side-by-Side Split Reference & Version History Drawer) */}
      <div className="flex-1 min-h-0 flex overflow-hidden relative">
        <div className="flex-1 min-w-0 h-full flex flex-col overflow-hidden">
          {viewMode === 'rich' ? (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <div
            onScroll={(e) => {
              const el = e.currentTarget;
              const max = Math.max(1, el.scrollHeight - el.clientHeight);
              setScrollPct(Math.min(100, Math.max(0, (el.scrollTop / max) * 100)));
            }}
            className="flex-1 min-h-0 overflow-y-auto px-8 sm:px-14 py-9 select-text"
          >
            <div
              className="mx-auto"
              style={{
                maxWidth: 'var(--editor-max-width, 720px)',
                fontSize: 'var(--editor-font-size, 15px)',
                fontFamily: 'var(--editor-font-family, inherit)',
                lineHeight: 'var(--editor-line-height, 1.72)',
                letterSpacing: 'var(--editor-letter-spacing, normal)',
              }}
            >
              <WysiwygEditor
                noteId={note.id}
                content={note.content}
                onChange={handleContentChange}
                useSerifHeadings={useSerifHeadings}
                monoHeadings={theme.monoHeadings}
                onExportHtml={onExportHtml}
                onActiveLineChange={setActiveCursorLine}
              />

              {/* Smart Empty-State Quick Template Starters */}
              {note.content.trim().length < 24 && (
                <div className="no-print mt-6 p-4 rounded-[10px] border border-dashed border-[var(--border)] bg-[var(--surface)]/60 space-y-2.5">
                  <div className="text-[11px] uppercase tracking-[0.06em] text-[var(--meta)] fw-510">
                    Start Faster with a STEM Template
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {STEM_NOTE_TEMPLATES.slice(0, 8).map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => {
                          updateNoteContent(note.id, tpl.content);
                          showToast(`Applied ${tpl.name} template`);
                        }}
                        className="btn-quiet px-2.5 py-1 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--accent)] text-[11.5px] text-[var(--fg-2)] hover:text-[var(--fg)] cursor-pointer"
                      >
                        {tpl.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Attached note-level interactive artifact (unless already embedded inline via /projectile or /svd) */}
              {note.artifactType === 'projectile' && !hasInlineProjectile && (
                <ProjectileArtifact onExport={onExportHtml} />
              )}
              {note.artifactType === 'svd' && !hasInlineSvd && (
                <SvdArtifact onExport={onExportHtml} />
              )}

              {/* Contextual Backlinks & Unlinked Mentions Footer */}
              {(contextualBacklinks.linked.length > 0 ||
                contextualBacklinks.unlinked.length > 0 ||
                note.backlinks.length > 0) && (
                <div className="no-print mt-10 pt-5 border-t border-[var(--border-soft)] space-y-4">
                  {contextualBacklinks.linked.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-[11px] uppercase tracking-[0.06em] text-[var(--meta)] fw-510">
                        Linked Mentions ({contextualBacklinks.linked.length})
                      </div>
                      <div className="space-y-1.5">
                        {contextualBacklinks.linked.map((occ) => (
                          <button
                            key={`lm-${occ.noteId}`}
                            type="button"
                            onClick={() => setActiveNote(occ.noteId)}
                            className="w-full text-left px-3 py-2 rounded-[8px] border border-[var(--border-soft)] bg-[var(--surface)] hover:border-[var(--accent)] transition-colors cursor-pointer"
                          >
                            <div className="flex items-center justify-between gap-2 text-[12px]">
                              <span className="fw-510 text-[var(--fg)] truncate">{occ.noteTitle}</span>
                              <span className="mono text-[10px] text-[var(--meta)] shrink-0">{occ.folder}</span>
                            </div>
                            <div className="text-[11.5px] text-[var(--muted)] mt-0.5 line-clamp-2">
                              {occ.snippet}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {contextualBacklinks.unlinked.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-[11px] uppercase tracking-[0.06em] text-[var(--meta)] fw-510">
                        Unlinked Mentions ({contextualBacklinks.unlinked.length})
                      </div>
                      <div className="space-y-1.5">
                        {contextualBacklinks.unlinked.map((occ) => (
                          <div
                            key={`um-${occ.noteId}`}
                            className="px-3 py-2 rounded-[8px] border border-[var(--border-soft)] bg-[var(--surface)]/60 flex items-start justify-between gap-3"
                          >
                            <button
                              type="button"
                              onClick={() => setActiveNote(occ.noteId)}
                              className="min-w-0 flex-1 text-left cursor-pointer"
                            >
                              <div className="text-[12px] fw-510 text-[var(--fg-2)] hover:text-[var(--fg)] truncate">
                                {occ.noteTitle}
                              </div>
                              <div className="text-[11.5px] text-[var(--muted)] mt-0.5 line-clamp-2">
                                {occ.snippet}
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const src = notes.find((n) => n.id === occ.noteId);
                                if (!src) return;
                                updateNoteContent(src.id, linkFirstUnlinkedMention(src.content, note.title));
                                showToast(`Linked [[${note.title}]] in "${src.title}"`);
                              }}
                              className="apple-toolbar-btn !h-6 !px-2 !text-[11px] shrink-0"
                            >
                              Link
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {contextualBacklinks.linked.length === 0 && note.backlinks.length > 0 && (
                    <div>
                      <div className="text-[11px] uppercase tracking-[0.06em] text-[var(--meta)] fw-510 mb-2">
                        Linked Concepts ({note.backlinks.length})
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {note.backlinks.map((bl) => (
                          <button
                            key={bl}
                            onClick={() => setMode('graph')}
                            className="btn-quiet px-2.5 py-1 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] text-[12px] text-[var(--fg-2)] hover:text-[var(--fg)] cursor-pointer"
                          >
                            {bl}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Quiet Status & Smart Math Hint Footer */}
          <div className="h-8 px-6 border-t border-[var(--border-soft)] bg-[var(--bg)] flex items-center justify-between text-[11px] text-[var(--meta)] shrink-0">
            <div className="truncate">
              Type <span className="mono text-[var(--muted)]">/</span> for blocks · Natural math{' '}
              <span className="mono text-[var(--muted)]">e^(-x^2/2)</span>,{' '}
              <span className="mono text-[var(--muted)]">lim(x-&gt;0) sin(x)/x</span> ·{' '}
              <span className="kbd">⌘M</span> AI Interpret · Click any equation to edit
            </div>
            <span className="mono shrink-0 ml-4">
              {note.content.trim().split(/\s+/).filter(Boolean).length} words ·{' '}
              {(note.content.match(/\$\$[\s\S]+?\$\$|\$[^$\n]+\$/g) || []).length} eqs · {note.updatedAt}
            </span>
          </div>
        </div>
      ) : (
        /* Raw Markdown Round-Trip Editor with Caret-Anchored Smart Math + ⌘M AI Interpret */
        <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden">
          {mdMathMatch && mdPopoverStyle && (
            <div
              style={mdPopoverStyle}
              className="w-[410px] max-w-[calc(100vw-32px)] shell-outer shadow-2xl"
              onMouseDown={(e) => {
                if ((e.target as HTMLElement).tagName !== 'INPUT') {
                  e.preventDefault();
                }
              }}
            >
              <div className="shell-inner px-3 py-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[11px] text-[var(--muted)] min-w-0">
                    <span className="mono px-1.5 py-0.5 rounded bg-[var(--bg)] border border-[var(--border)] text-[var(--fg)] truncate max-w-[140px]">
                      {mdMathMatch.raw}
                    </span>
                    {mdAiSession?.loading ? (
                      <span className="inline-flex items-center gap-1 text-[var(--accent)]">
                        <Loader2 className="w-3 h-3 animate-spin" />
                        <span>Interpreting…</span>
                      </span>
                    ) : (
                      <>
                        {activeMdSuggestion && (
                          <>
                            <span className="kbd">Space</span>
                            <span>or</span>
                            <span className="kbd">Tab</span>
                          </>
                        )}
                        {mdMathMatch.suggestions.length > 1 && (
                          <>
                            <span className="text-[var(--meta)]">·</span>
                            <span className="kbd">↑↓</span>
                          </>
                        )}
                        {mdAiSession?.engine && (
                          <span className="mono text-[10px] px-1.5 py-0.5 rounded border border-[var(--border)] bg-[var(--bg)] text-[var(--accent)] shrink-0">
                            {formatMathEngineBadge(mdAiSession.engine, mdAiSession.elapsedMs)}
                          </span>
                        )}
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      mdAiReqIdRef.current++;
                      setMdAiSession(null);
                      setDismissedRaw(mdMathMatch.raw);
                    }}
                    className="text-[var(--muted)] hover:text-[var(--fg)] shrink-0"
                    aria-label="Dismiss math suggestion"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {mdMathMatch.suggestions.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {mdMathMatch.suggestions.map((sug, idx) => {
                      const active = idx === selectedSuggestionIdx;
                      return (
                        <button
                          key={`${sug.latex}-${idx}`}
                          type="button"
                          onClick={() => acceptMdMath(sug.rawReplacement, true)}
                          onMouseEnter={() => setSelectedSuggestionIdx(idx)}
                          className="btn-quiet px-2.5 py-1.5 rounded-[7px] border flex items-center gap-2 max-w-full overflow-x-auto"
                          style={{
                            borderColor: active ? 'var(--accent)' : 'var(--border)',
                            backgroundColor: active ? 'var(--surface-elevated)' : 'var(--bg)',
                          }}
                        >
                          <MathBlock latex={sug.latex} />
                          <span className="text-[10.5px] text-[var(--muted)] shrink-0">{sug.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {mdAiSession?.loading && mdMathMatch.suggestions.length === 0 && (
                  <div className="px-3 py-2.5 rounded-[7px] border border-[var(--border-soft)] bg-[var(--bg)] flex items-center gap-2 text-[11.5px] text-[var(--muted)]">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--accent)]" />
                    <span>Generating KaTeX interpretations…</span>
                  </div>
                )}

                {mdAiSession?.error && (
                  <div className="text-[11px] text-[var(--muted)] px-1">{mdAiSession.error}</div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={Boolean(mdAiSession?.loading)}
                      onClick={() => void triggerMdAiInterpret()}
                      className="btn-quiet px-2 py-1 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--accent)] text-[11px] text-[var(--fg-2)] hover:text-[var(--fg)] flex items-center gap-1.5 disabled:opacity-50"
                    >
                      {mdAiSession?.loading ? (
                        <Loader2 className="w-3 h-3 animate-spin text-[var(--accent)]" />
                      ) : (
                        <Sparkles className="w-3 h-3 text-[var(--accent)]" />
                      )}
                      <span>AI Interpret</span>
                      <span className="kbd">⌘M</span>
                    </button>

                    {activeMdSuggestion && (
                      <button
                        type="button"
                        onClick={() => acceptMdMath(`\n\n$$${activeMdSuggestion.latex}$$\n\n`, false)}
                        className="btn-quiet px-2 py-1 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[11px] text-[var(--muted)] hover:text-[var(--fg)]"
                      >
                        As Block
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setCustomLatex(activeMdSuggestion?.latex ?? mdMathMatch.raw);
                      setCustomEditOpen((v) => !v);
                    }}
                    className="btn-quiet px-2 py-1 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[11px] text-[var(--muted)] hover:text-[var(--fg)] flex items-center gap-1"
                  >
                    <SlidersHorizontal className="w-3 h-3" />
                    <span>Modify</span>
                  </button>
                </div>

                {customEditOpen && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (customLatex.trim()) acceptMdMath(`$${customLatex.trim()}$`, true);
                    }}
                    className="flex items-center gap-2 pt-2 border-t border-[var(--border-soft)]"
                  >
                    <input
                      value={customLatex}
                      onChange={(e) => setCustomLatex(e.target.value)}
                      placeholder="Edit LaTeX, e.g. x^{2+4}"
                      autoFocus
                      className="flex-1 h-7 px-2 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] mono text-[12px] text-[var(--fg)] outline-none"
                    />
                    <div className="px-2 py-0.5 rounded-[6px] border border-[var(--border-soft)] bg-[var(--bg)] min-w-[48px] text-center">
                      <MathBlock latex={customLatex || '\\;'} />
                    </div>
                    <button
                      type="submit"
                      className="btn-tactile h-7 px-2.5 rounded-[6px] text-[11.5px] fw-510"
                      style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-on)' }}
                    >
                      Insert
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}

          <div className="flex-1 min-h-0 overflow-y-auto px-8 sm:px-14 py-8">
            <div className="max-w-[700px] mx-auto h-full flex flex-col">
              <textarea
                ref={textareaRef}
                value={note.content}
                onChange={(e) => {
                  updateNoteContent(note.id, e.target.value);
                  syncMdCursor(e.target);
                }}
                onClick={(e) => syncMdCursor(e.currentTarget)}
                onKeyUp={(e) => {
                  if (!['ArrowDown', 'ArrowUp', 'Escape'].includes(e.key) && !(e.metaKey || e.ctrlKey)) {
                    const pos = e.currentTarget.selectionStart;
                    setCursorPos(pos);
                    setCaretCoords(getTextareaCaretCoords(e.currentTarget, pos));
                  }
                }}
                onKeyDown={handleMdKeyDown}
                spellCheck={false}
                placeholder="# Untitled Note&#10;&#10;Raw Markdown (.md) — press ⌘M on any math phrase for AI interpretation."
                className="flex-1 w-full min-h-[480px] bg-transparent text-[var(--fg)] mono text-[13.5px] leading-[1.78] outline-none resize-none select-text"
              />
            </div>
          </div>

          <div className="h-8 px-6 border-t border-[var(--border-soft)] bg-[var(--bg)] flex items-center justify-between text-[11px] text-[var(--meta)] shrink-0">
            <span>
              Raw Markdown (.md) · Smart Math &amp; <span className="kbd">⌘M</span> AI Interpret active
            </span>
            <span className="mono">{note.updatedAt}</span>
          </div>
        </div>
      )}
        </div>

        {/* Optional Side-by-Side Split Reference Note */}
        {splitNote && (
          <aside className="w-[44%] min-w-[300px] max-w-[540px] shrink-0 border-l border-[var(--border)] bg-[var(--rail)] flex flex-col overflow-hidden">
            <div className="h-9 px-3 border-b border-[var(--border-soft)] flex items-center justify-between gap-2 shrink-0 text-[12px]">
              <select
                value={splitNote.id}
                onChange={(e) => setSplitNoteId(e.target.value)}
                aria-label="Reference note"
                className="flex-1 min-w-0 h-7 px-2 rounded-[5px] border border-[var(--border)] bg-[var(--bg)] text-[12px] text-[var(--fg)] outline-none"
              >
                {notes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.folder} / {n.title}
                  </option>
                ))}
              </select>
              <button
                onClick={() => setSplitNoteId(null)}
                title="Close split view"
                className="btn-quiet p-1 rounded text-[var(--muted)] hover:text-[var(--fg)]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-6 select-text">
              <MarkdownMathRenderer
                content={splitNote.content}
                useSerifHeadings={useSerifHeadings}
                monoHeadings={theme.monoHeadings}
              />
            </div>
          </aside>
        )}

        {/* Optional Side-by-Side PDF / Image Attachment Viewer */}
        {attachment && (
          <aside className="w-[46%] min-w-[320px] max-w-[600px] shrink-0 border-l border-[var(--border)] bg-[var(--rail)] flex flex-col overflow-hidden">
            <div className="h-9 px-3 border-b border-[var(--border-soft)] flex items-center justify-between gap-2 shrink-0 text-[12px]">
              <span className="truncate fw-510 text-[var(--fg)]">{attachment.name}</span>
              <button
                onClick={() => setAttachment(null)}
                title="Close attachment viewer"
                className="btn-quiet p-1 rounded text-[var(--muted)] hover:text-[var(--fg)]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-auto bg-[var(--bg)] flex items-center justify-center">
              {attachment.kind === 'pdf' ? (
                <iframe
                  src={attachment.dataUrl}
                  title={attachment.name}
                  className="w-full h-full border-0"
                />
              ) : (
                <img
                  src={attachment.dataUrl}
                  alt={attachment.name}
                  className="max-w-full max-h-full object-contain p-4"
                />
              )}
            </div>
          </aside>
        )}

        {/* Local Version History Drawer */}
        {historyOpen && (
          <aside className="w-[272px] shrink-0 border-l border-[var(--border)] bg-[var(--rail)] flex flex-col overflow-hidden text-[12px]">
            <div className="h-10 px-3 border-b border-[var(--border-soft)] flex items-center justify-between shrink-0">
              <span className="fw-510 text-[var(--fg)]">Version History</span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => {
                    const res = saveSnapshot(note.id, note.content, 'Manual snapshot');
                    setSnapshots(res.list);
                    showToast(res.saved ? 'Saved local snapshot' : 'No changes since last snapshot');
                  }}
                  className="btn-quiet px-2 py-1 rounded-[5px] border border-[var(--border)] bg-[var(--surface)] text-[11px] text-[var(--fg-2)] hover:text-[var(--fg)] flex items-center gap-1"
                >
                  <Save className="w-3 h-3" />
                  <span>Save</span>
                </button>
                <button
                  onClick={() => setHistoryOpen(false)}
                  className="p-1 text-[var(--muted)] hover:text-[var(--fg)]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
              {snapshots.length === 0 ? (
                <div className="p-4 text-center text-[11.5px] text-[var(--muted)]">
                  No snapshots yet. Click <strong>Save</strong> or keep writing—auto-snapshots run locally.
                </div>
              ) : (
                snapshots.map((snap) => {
                  const delta = computeLineDelta(snap.content, note.content);
                  const timeStr = new Date(snap.timestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  });
                  return (
                    <div
                      key={snap.id}
                      className="p-2.5 rounded-[7px] border border-[var(--border-soft)] bg-[var(--surface)] space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="fw-510 text-[var(--fg)] text-[11.5px]">{snap.label}</span>
                        <span className="mono text-[10.5px] text-[var(--meta)]">{timeStr}</span>
                      </div>
                      <div className="flex items-center justify-between text-[10.5px] mono text-[var(--muted)]">
                        <span>{snap.wordCount} words</span>
                        <span>
                          +{delta.added} / -{delta.removed} vs now
                        </span>
                      </div>
                      <button
                        onClick={() => {
                          saveSnapshot(note.id, note.content, 'Before restore');
                          updateNoteContent(note.id, snap.content);
                          setSnapshots(listSnapshots(note.id));
                          showToast(`Restored snapshot from ${timeStr}`);
                        }}
                        className="btn-quiet w-full mt-1 py-1 rounded-[5px] border border-[var(--border)] bg-[var(--bg)] text-[11px] text-[var(--fg-2)] hover:text-[var(--fg)] flex items-center justify-center gap-1"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Restore Snapshot</span>
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </aside>
        )}

        {/* Whisper-Quiet Apple Glass Ambient Intent Copilot Pill (⌘. to materialize) */}
        {ambientIntent && (
          <div className="no-print apple-glass absolute bottom-4 right-5 z-30 max-w-[340px] rounded-[12px] px-3 py-2 flex items-center gap-2.5 animate-in fade-in slide-in-from-bottom-2 duration-150">
            <Sparkles className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="text-[12px] text-[var(--fg)] fw-510 truncate">{ambientIntent.title}</div>
              <div className="text-[10.5px] text-[var(--muted)] truncate">{ambientIntent.subtitle}</div>
            </div>
            <button
              type="button"
              onClick={acceptAmbientIntent}
              className="btn-tactile h-6 px-2.5 rounded-[6px] text-[11px] fw-510 flex items-center gap-1 shrink-0 cursor-pointer"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-on)' }}
            >
              <span>Insert</span>
              <span className="opacity-80 mono text-[10px]">⌘.</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setDismissedIntentId(ambientIntent.id);
                setAmbientIntent(null);
              }}
              title="Dismiss suggestion"
              className="p-0.5 text-[var(--muted)] hover:text-[var(--fg)] cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Live STEM Readability & Writing Metrics Footer */}
      <div className="no-print h-7 px-6 border-t border-[var(--border-soft)] bg-[var(--rail)] flex items-center justify-between gap-3 text-[11px] mono text-[var(--meta)] shrink-0">
        <div className="flex items-center gap-3 overflow-x-auto">
          <span>{readability.words} words</span>
          <span>·</span>
          <span>{readability.equations} eqs</span>
          <span>·</span>
          <span>~{readability.readingMinutes}m read</span>
          <span>·</span>
          <span>~{readability.speakingMinutes}m speak</span>
          {readability.gradeLevel > 0 && (
            <>
              <span>·</span>
              <span>Grade {readability.gradeLevel}</span>
            </>
          )}
          {(readability.openTasks > 0 || readability.doneTasks > 0) && (
            <>
              <span>·</span>
              <span>
                Tasks {readability.doneTasks}/{readability.openTasks + readability.doneTasks}
              </span>
            </>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setAmbientEnabled((v) => {
                const next = !v;
                showToast(next ? 'Ambient Intent Copilot enabled (⌘. to insert)' : 'Ambient Intent Copilot paused');
                return next;
              });
            }}
            className={`hover:text-[var(--fg)] flex items-center gap-1 cursor-pointer ${ambientEnabled ? 'text-[var(--accent)]' : ''}`}
            title="Toggle always-ready Ambient Intent Copilot"
          >
            <Sparkles className="w-3 h-3" />
            <span>Ambient: {ambientEnabled ? 'On' : 'Off'}</span>
          </button>
          <span>·</span>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(stripMarkdownToPlainText(note.content));
              showToast('Copied clean plain text');
            }}
            className="hover:text-[var(--fg)] flex items-center gap-1 cursor-pointer"
            title="Copy note as clean plain text"
          >
            <Copy className="w-3 h-3" />
            <span>Plain</span>
          </button>
          <span>·</span>
          <button
            type="button"
            onClick={cycleReadingWidth}
            className="hover:text-[var(--fg)] capitalize cursor-pointer"
            title="Cycle Zen reading column width"
          >
            Width: {qolPrefs.readingWidth}
          </button>
        </div>
      </div>
    </div>
  );
};
