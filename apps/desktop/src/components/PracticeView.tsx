import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  HelpCircle,
  Loader2,
  RefreshCw,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { buildAnkiTsv } from '../lib/exportLatex';
import {
  buildClientFallbackPracticeQuestions,
  usePracticeStore,
  type PracticeQuestionItem,
} from '../lib/practiceStore';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import {
  extractFlashcardsFromNotes,
  loadSavedSrsState,
  persistSrsCard,
  scheduleSm2,
  type Flashcard,
  type ReviewGrade,
} from '../lib/spacedRepetition';
import {
  computeStudyAnalytics,
  loadStudyLogs,
  recordStudyEvent,
} from '../lib/studyAnalytics';
import { parseFlashcardsFromNote } from '../lib/textTransforms';
import { MathBlock } from './MathText';

const InlineMathText: React.FC<{ text: string }> = ({ text }) => {
  const parts = useMemo(() => text.split(/(\$[^$]+\$|\*\*[^*]+\*\*)/g), [text]);
  return (
    <>
      {parts.map((part, idx) => {
        if (part.startsWith('$') && part.endsWith('$') && part.length > 2) {
          return <MathBlock key={idx} latex={part.slice(1, -1)} />;
        }
        if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
          return (
            <strong key={idx} className="font-semibold text-[var(--fg)]">
              {part.slice(2, -2)}
            </strong>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </>
  );
};

export const PracticeView: React.FC = () => {
  const { notes, activeNoteId, setMode, createNewNote, codexModel, codexEffort, showToast } = useWorkspaceStore();
  const { setsByNoteId, generatingNoteId, generateForNote, lastGeneratedAt } = usePracticeStore();

  const activeNote = useMemo(
    () => notes.find((n) => n.id === activeNoteId) || notes[0],
    [notes, activeNoteId]
  );

  const storedEntry = activeNote ? setsByNoteId[activeNote.id] : undefined;
  const isGenerating = Boolean(activeNote && generatingNoteId === activeNote.id);

  const questions: PracticeQuestionItem[] = useMemo(() => {
    if (storedEntry && storedEntry.questions.length > 0) {
      return storedEntry.questions;
    }
    if (activeNote) {
      return buildClientFallbackPracticeQuestions(activeNote);
    }
    return [];
  }, [storedEntry, activeNote]);

  const [studyTab, setStudyTab] = useState<'quiz' | 'exam' | 'flashcards'>('quiz');
  const [reverseCards, setReverseCards] = useState(false);
  const [cardSearch, setCardSearch] = useState('');
  const [examMinutes, setExamMinutes] = useState<5 | 10 | 20>(10);
  const [examStatus, setExamStatus] = useState<'setup' | 'active' | 'submitted'>('setup');
  const [examRemainingSec, setExamRemainingSec] = useState(600);
  const [examAnswers, setExamAnswers] = useState<Record<number, number>>({});
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [cardIdx, setCardIdx] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [studyLogs, setStudyLogs] = useState(() => loadStudyLogs());
  const [creatingCard, setCreatingCard] = useState(false);
  const [newCardFront, setNewCardFront] = useState('');
  const [newCardBack, setNewCardBack] = useState('');
  const [newCardLatex, setNewCardLatex] = useState('');

  const studyAnalytics = useMemo(() => computeStudyAnalytics(studyLogs, 56), [studyLogs]);

  useEffect(() => {
    if (examStatus !== 'active') return;
    const id = window.setInterval(() => {
      setExamRemainingSec((prev) => {
        if (prev <= 1) {
          setExamStatus('submitted');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [examStatus]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  useEffect(() => {
    const saved = loadSavedSrsState();
    const extracted = extractFlashcardsFromNotes(notes).map((c) =>
      saved[c.id] ? { ...c, ...saved[c.id] } : c
    );
    setFlashcards(extracted);
    setCardIdx(0);
    setCardFlipped(false);
  }, [notes]);

  const gradeFlashcard = (grade: ReviewGrade) => {
    const cur = flashcards[cardIdx];
    if (!cur) return;
    const updated = scheduleSm2(cur, grade);
    persistSrsCard(updated);
    setStudyLogs(recordStudyEvent('card', 1));
    setFlashcards((list) => list.map((c) => (c.id === updated.id ? updated : c)));
    setCardFlipped(false);
    setCardIdx((i) => (i + 1) % Math.max(1, flashcards.length));
    showToast(`Scheduled next review in ${updated.intervalDays}d (EF ${updated.easeFactor})`);
  };

  // Keyboard-first flashcard review: Space = flip, 1/2/3/4 = Again/Hard/Good/Easy
  useEffect(() => {
    if (studyTab !== 'flashcards' || flashcards.length === 0) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        setCardFlipped((f) => !f);
      } else if (cardFlipped && e.key === '1') {
        gradeFlashcard(1);
      } else if (cardFlipped && e.key === '2') {
        gradeFlashcard(3);
      } else if (cardFlipped && e.key === '3') {
        gradeFlashcard(4);
      } else if (cardFlipped && e.key === '4') {
        gradeFlashcard(5);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [showHint, setShowHint] = useState(false);
  const [showSteps, setShowSteps] = useState(true);
  const [genElapsedMs, setGenElapsedMs] = useState(0);

  // Reset progress whenever active note or generated question set changes
  useEffect(() => {
    setIndex(0);
    setAnswers({});
    setShowHint(false);
    setShowSteps(true);
  }, [activeNote?.id, lastGeneratedAt, storedEntry?.generatedAt]);

  // Live elapsed timer during Codex practice generation
  useEffect(() => {
    if (!isGenerating) return;
    const started = Date.now();
    setGenElapsedMs(0);
    const id = window.setInterval(() => {
      setGenElapsedMs(Date.now() - started);
    }, 100);
    return () => window.clearInterval(id);
  }, [isGenerating]);

  const safeIndex = Math.min(index, Math.max(0, questions.length - 1));
  const q = questions[safeIndex];
  const selected = answers[safeIndex] ?? null;
  const answered = selected !== null;
  const isCorrect = q ? selected === q.correctIndex : false;

  const stats = useMemo(() => {
    const entries = Object.entries(answers);
    const total = entries.length;
    const correct = entries.reduce((acc, [idxStr, choice]) => {
      const item = questions[Number(idxStr)];
      return acc + (item && item.correctIndex === choice ? 1 : 0);
    }, 0);
    return { correct, total, complete: questions.length > 0 && total === questions.length };
  }, [answers, questions]);

  const verificationSteps = useMemo(() => {
    if (!q) return [];
    if (q.verificationSteps && q.verificationSteps.length > 0) {
      return q.verificationSteps;
    }
    return q.explanation
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }, [q]);

  const choose = (optIdx: number) => {
    if (answered) return;
    setAnswers((prev) => ({ ...prev, [safeIndex]: optIdx }));
  };

  const goTo = (nextIdx: number) => {
    setShowHint(false);
    setIndex(nextIdx);
  };

  const handleRestart = () => {
    setIndex(0);
    setAnswers({});
    setShowHint(false);
  };

  const handleRegenerate = async () => {
    if (!activeNote || isGenerating) return;
    const entry = await generateForNote(activeNote, codexModel, codexEffort, 4);
    if (entry.source === 'codex') {
      showToast(`Generated ${entry.questions.length} fresh Codex practice questions`);
    } else {
      showToast(`Refreshed ${entry.questions.length} source-grounded practice questions`);
    }
  };

  if (!activeNote) {
    return (
      <div className="h-full flex items-center justify-center bg-[var(--bg)] text-[var(--muted)] text-[13px]">
        Select a note to generate practice questions.
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto px-6 sm:px-10 py-7 bg-[var(--bg)]">
      <div className="max-w-[720px] mx-auto space-y-6">
        {/* Top Action Bar: Back to Note + Regenerate with Codex */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={() => setMode('editor')}
            className="btn-quiet h-8 px-3 rounded-[7px] border border-[var(--border)] bg-[var(--surface)] text-[12.5px] text-[var(--fg-2)] hover:text-[var(--fg)] flex items-center gap-1.5 fw-510"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="max-w-[260px] truncate">Back to {activeNote.title}</span>
          </button>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-[7px] border border-[var(--border)] bg-[var(--rail)] p-0.5 text-[11.5px]">
              <button
                onClick={() => setStudyTab('quiz')}
                className={`px-2.5 py-1 rounded-[5px] ${
                  studyTab === 'quiz' ? 'bg-[var(--surface-elevated)] text-[var(--fg)] fw-510' : 'text-[var(--muted)]'
                }`}
              >
                Practice Quiz
              </button>
              <button
                onClick={() => setStudyTab('exam')}
                className={`px-2.5 py-1 rounded-[5px] ${
                  studyTab === 'exam' ? 'bg-[var(--surface-elevated)] text-[var(--fg)] fw-510' : 'text-[var(--muted)]'
                }`}
              >
                Mock Exam
              </button>
              <button
                onClick={() => setStudyTab('flashcards')}
                className={`px-2.5 py-1 rounded-[5px] ${
                  studyTab === 'flashcards'
                    ? 'bg-[var(--surface-elevated)] text-[var(--fg)] fw-510'
                    : 'text-[var(--muted)]'
                }`}
              >
                Flashcards ({flashcards.length})
              </button>
            </div>
            {storedEntry && studyTab === 'quiz' && (
              <span className="mono text-[10.5px] px-2 py-1 rounded-[5px] border border-[var(--border-soft)] bg-[var(--surface)] text-[var(--muted)]">
                {storedEntry.source === 'codex'
                  ? `Codex · ${storedEntry.modelUsed || codexModel}`
                  : 'Grounded Local'}
              </span>
            )}
            {studyTab === 'flashcards' && flashcards.length > 0 && (
              <button
                onClick={async () => {
                  const tsv = buildAnkiTsv(flashcards);
                  if (window.mushin?.exportTextFile) {
                    const res = await window.mushin.exportTextFile(
                      'mushin-flashcards.tsv',
                      tsv,
                      'Anki Flashcards (TSV)',
                      'tsv'
                    );
                    if (res.ok) showToast(`Exported ${flashcards.length} flashcards for Anki`);
                  } else {
                    const blob = new Blob([tsv], { type: 'text/tab-separated-values' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = 'mushin-flashcards.tsv';
                    a.click();
                    URL.revokeObjectURL(url);
                    showToast(`Downloaded ${flashcards.length} flashcards for Anki`);
                  }
                }}
                className="btn-quiet h-8 px-3 rounded-[7px] border border-[var(--border)] bg-[var(--surface)] text-[12px] text-[var(--fg-2)] hover:text-[var(--fg)] flex items-center gap-1.5 fw-510"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Anki</span>
              </button>
            )}
            <button
              onClick={handleRegenerate}
              disabled={isGenerating}
              className="btn-tactile h-8 px-3 rounded-[7px] text-[12px] fw-510 flex items-center gap-1.5 disabled:opacity-55"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-on)' }}
            >
              {isGenerating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>{isGenerating ? 'Generating…' : 'Regenerate with Codex'}</span>
            </button>
          </div>
        </div>

        {/* Timed Mock Exam Mode */}
        {studyTab === 'exam' && (
          <div className="space-y-4">
            {examStatus === 'setup' && (
              <div className="shell-outer">
                <div className="flex items-center justify-between px-3.5 py-2 text-[12px]">
                  <span className="fw-510 text-[var(--fg)]">Timed Mock Exam — {activeNote.title}</span>
                  <span className="mono text-[11px] text-[var(--meta)]">{questions.length} questions</span>
                </div>
                <div className="shell-inner p-5 space-y-4">
                  <p className="text-[13px] text-[var(--muted)]">
                    Simulate real exam conditions: hints and instant answer reveals are locked until you submit or time runs out.
                  </p>
                  <div className="flex items-center gap-2 text-[12px]">
                    <span className="text-[var(--muted)]">Timer:</span>
                    {([5, 10, 20] as const).map((mins) => (
                      <button
                        key={mins}
                        onClick={() => setExamMinutes(mins)}
                        className={`px-3 py-1 rounded-[6px] border ${
                          examMinutes === mins
                            ? 'border-[var(--accent)] bg-[var(--surface-elevated)] text-[var(--fg)] fw-510'
                            : 'border-[var(--border)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--fg)]'
                        }`}
                      >
                        {mins} min
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={() => {
                      setExamAnswers({});
                      setExamRemainingSec(examMinutes * 60);
                      setExamStatus('active');
                    }}
                    className="btn-tactile h-9 px-4 rounded-[7px] text-[12.5px] fw-510"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-on)' }}
                  >
                    Start Timed Exam ({examMinutes}:00)
                  </button>
                </div>
              </div>
            )}

            {examStatus === 'active' && (
              <div className="space-y-4">
                <div className="p-3 rounded-[9px] border border-[var(--accent)] bg-[var(--surface)] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 text-[12.5px]">
                    <span className="mono text-[14px] fw-510 text-[var(--accent)]">
                      {formatTimer(examRemainingSec)}
                    </span>
                    <span className="text-[var(--muted)]">
                      Answered {Object.keys(examAnswers).length} / {questions.length}
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      setStudyLogs(recordStudyEvent('exam', 1));
                      setExamStatus('submitted');
                    }}
                    className="btn-tactile h-8 px-3.5 rounded-[7px] text-[12px] fw-510"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-on)' }}
                  >
                    Submit Exam
                  </button>
                </div>

                {questions.map((eq, qIdx) => (
                  <div key={eq.id} className="shell-outer">
                    <div className="flex items-center justify-between px-3.5 py-2 text-[11.5px]">
                      <span className="fw-510 text-[var(--fg)]">Question {qIdx + 1} · {eq.concept}</span>
                      {examAnswers[qIdx] !== undefined && (
                        <span className="mono text-[10.5px] text-[var(--accent)]">Answered</span>
                      )}
                    </div>
                    <div className="shell-inner p-4 space-y-3">
                      <p className="text-[14px] leading-relaxed text-[var(--fg)]">
                        <InlineMathText text={eq.prompt} />
                      </p>
                      {eq.latex && (
                        <div className="py-2 px-3 rounded-[6px] bg-[var(--bg)] border border-[var(--border-soft)] text-center overflow-x-auto">
                          <MathBlock latex={eq.latex} display />
                        </div>
                      )}
                      <div className="space-y-1.5">
                        {eq.options.map((opt, oIdx) => {
                          const picked = examAnswers[qIdx] === oIdx;
                          return (
                            <button
                              key={oIdx}
                              onClick={() => setExamAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))}
                              className={`w-full text-left px-3 py-2 rounded-[6px] border text-[13px] transition-colors ${
                                picked
                                  ? 'border-[var(--accent)] bg-[var(--surface-elevated)] text-[var(--fg)] fw-510'
                                  : 'border-[var(--border-soft)] bg-[var(--bg)] text-[var(--fg-2)] hover:border-[var(--border)]'
                              }`}
                            >
                              <span className="mono text-[11px] text-[var(--meta)] mr-2">
                                {String.fromCharCode(65 + oIdx)}.
                              </span>
                              <InlineMathText text={opt} />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {examStatus === 'submitted' &&
              (() => {
                const correctCount = questions.reduce(
                  (acc, eq, idx) => acc + (examAnswers[idx] === eq.correctIndex ? 1 : 0),
                  0
                );
                const pct = questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0;
                const usedSec = examMinutes * 60 - examRemainingSec;
                return (
                  <div className="space-y-4">
                    <div className="shell-outer">
                      <div className="shell-inner p-5 flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <div className="text-[18px] font-semibold text-[var(--fg)]">
                            Exam Score: {correctCount} / {questions.length} ({pct}%)
                          </div>
                          <div className="mono text-[11.5px] text-[var(--muted)] mt-1">
                            Time used: {formatTimer(usedSec)} · Source: {activeNote.title}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => {
                              const md = [
                                `# Mock Exam Review — ${activeNote.title}`,
                                '',
                                `**Score:** ${correctCount}/${questions.length} (${pct}%) · **Time:** ${formatTimer(usedSec)}`,
                                '',
                                ...questions.map((eq, idx) => {
                                  const picked = examAnswers[idx];
                                  const ok = picked === eq.correctIndex;
                                  return [
                                    `## Q${idx + 1}: ${eq.concept} (${ok ? 'Correct' : 'Needs Review'})`,
                                    '',
                                    eq.prompt,
                                    '',
                                    `- **Correct Answer:** ${eq.options[eq.correctIndex]}`,
                                    `- **Explanation:** ${eq.explanation}`,
                                    '',
                                  ].join('\n');
                                }),
                              ].join('\n');
                              createNewNote(`Exam Review — ${activeNote.title}`, 'Reports', md);
                              showToast('Saved Exam Review to Reports');
                            }}
                            className="btn-quiet h-8 px-3 rounded-[7px] border border-[var(--border)] bg-[var(--bg)] text-[12px] text-[var(--fg)]"
                          >
                            Save Review to Notes
                          </button>
                          <button
                            onClick={() => setExamStatus('setup')}
                            className="btn-tactile h-8 px-3 rounded-[7px] text-[12px] fw-510"
                            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-on)' }}
                          >
                            Retake Exam
                          </button>
                        </div>
                      </div>
                    </div>

                    {questions.map((eq, idx) => {
                      const picked = examAnswers[idx];
                      const ok = picked === eq.correctIndex;
                      return (
                        <div
                          key={eq.id}
                          className="p-4 rounded-[8px] border border-[var(--border-soft)] bg-[var(--surface)] space-y-2 text-[12.5px]"
                        >
                          <div className="flex items-center justify-between">
                            <span className="fw-510 text-[var(--fg)]">
                              Q{idx + 1}. {eq.concept}
                            </span>
                            <span className={ok ? 'text-emerald-400 fw-510' : 'text-red-400 fw-510'}>
                              {ok ? 'Correct' : 'Missed'}
                            </span>
                          </div>
                          <p className="text-[var(--fg-2)]">
                            <InlineMathText text={eq.prompt} />
                          </p>
                          <div className="text-[var(--muted)]">
                            <span className="fw-510 text-[var(--fg)]">Answer: </span>
                            <InlineMathText text={eq.options[eq.correctIndex]} /> —{' '}
                            <InlineMathText text={eq.explanation} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
          </div>
        )}

        {/* SM-2 Flashcards Mode */}
        {studyTab === 'flashcards' && (
          <div className="space-y-4">
            {/* 56-Day Study Streak & Review Heatmap */}
            <div className="shell-outer">
              <div className="flex items-center justify-between px-3.5 py-2 text-[11.5px]">
                <span className="fw-510 text-[var(--fg)]">
                  Study Streak: {studyAnalytics.currentStreak}d · Today: {studyAnalytics.todayReviews} cards · Total: {studyAnalytics.totalReviews}
                </span>
                <button
                  onClick={() => setCreatingCard((v) => !v)}
                  className="btn-quiet px-2 py-0.5 rounded-[5px] border border-[var(--border)] bg-[var(--bg)] text-[11px] text-[var(--fg)] hover:border-[var(--accent)]"
                >
                  {creatingCard ? 'Cancel' : '+ New Card'}
                </button>
              </div>
              <div className="shell-inner p-3 space-y-3">
                <div className="grid grid-cols-14 sm:grid-cols-28 gap-1">
                  {studyAnalytics.heatmapDays.map((d) => (
                    <div
                      key={d.date}
                      title={`${d.date}: ${d.count} study actions`}
                      className="h-3 rounded-[2px] border border-[var(--border-soft)]"
                      style={{
                        backgroundColor:
                          d.level === 0
                            ? 'var(--bg)'
                            : d.level === 1
                              ? 'color-mix(in srgb, var(--accent) 25%, var(--bg))'
                              : d.level === 2
                                ? 'color-mix(in srgb, var(--accent) 50%, var(--bg))'
                                : d.level === 3
                                  ? 'color-mix(in srgb, var(--accent) 75%, var(--bg))'
                                  : 'var(--accent)',
                      }}
                    />
                  ))}
                </div>

                {creatingCard && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!newCardFront.trim() || !newCardBack.trim()) return;
                      const customCard: Flashcard = {
                        id: `custom-fc-${Date.now()}`,
                        sourceNote: activeNote.title,
                        front: newCardFront.trim(),
                        back: newCardBack.trim(),
                        latex: newCardLatex.trim() || undefined,
                        intervalDays: 1,
                        easeFactor: 2.5,
                        repetitions: 0,
                        dueAt: Date.now(),
                      };
                      persistSrsCard(customCard);
                      setFlashcards((prev) => [customCard, ...prev]);
                      setCardIdx(0);
                      setCardFlipped(false);
                      setNewCardFront('');
                      setNewCardBack('');
                      setNewCardLatex('');
                      setCreatingCard(false);
                      showToast('Added custom SM-2 flashcard');
                    }}
                    className="pt-2 border-t border-[var(--border-soft)] space-y-2 text-[12px]"
                  >
                    <input
                      value={newCardFront}
                      onChange={(e) => setNewCardFront(e.target.value)}
                      placeholder="Front prompt (e.g. State the Spectral Theorem for symmetric matrices)"
                      className="w-full h-8 px-2.5 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] outline-none focus:border-[var(--accent)]"
                    />
                    <input
                      value={newCardBack}
                      onChange={(e) => setNewCardBack(e.target.value)}
                      placeholder="Back explanation"
                      className="w-full h-8 px-2.5 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] outline-none focus:border-[var(--accent)]"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        value={newCardLatex}
                        onChange={(e) => setNewCardLatex(e.target.value)}
                        placeholder="Optional LaTeX formula (e.g. A = Q \Lambda Q^T)"
                        className="flex-1 h-8 px-2.5 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] mono text-[11.5px] text-[var(--fg)] outline-none focus:border-[var(--accent)]"
                      />
                      <button
                        type="submit"
                        className="btn-tactile h-8 px-3 rounded-[6px] text-[12px] fw-510"
                        style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-on)' }}
                      >
                        Add Card
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
            {flashcards.length === 0 ? (
              <div className="shell-outer">
                <div className="shell-inner p-6 text-center text-[13px] text-[var(--muted)]">
                  Add equations (`$$...$$`) or section headings (`## ...`) to your notes to automatically generate SM-2 flashcards.
                </div>
              </div>
            ) : (
              (() => {
                const filteredDeck = cardSearch.trim()
                  ? flashcards.filter((c) =>
                      `${c.front} ${c.back} ${c.sourceNote}`.toLowerCase().includes(cardSearch.trim().toLowerCase())
                    )
                  : flashcards;
                const activeDeck = filteredDeck.length > 0 ? filteredDeck : flashcards;
                const safeIdx = Math.min(cardIdx, activeDeck.length - 1);
                const card = activeDeck[safeIdx];
                const shownFront = reverseCards ? card.back : card.front;
                const shownBack = reverseCards ? card.front : card.back;
                const remainingCards = Math.max(0, activeDeck.length - safeIdx);
                const etaMin = Math.max(1, Math.ceil((remainingCards * 12) / 60));

                return (
                  <div className="space-y-3">
                    {/* Deck Controls: Search, Reverse Mode, Import from Note, ETA */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <input
                          value={cardSearch}
                          onChange={(e) => {
                            setCardSearch(e.target.value);
                            setCardIdx(0);
                          }}
                          placeholder="Search cards…"
                          className="h-7 px-2.5 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] text-[var(--fg)] outline-none focus:border-[var(--accent)] w-40"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setReverseCards((v) => !v);
                            setCardFlipped(false);
                          }}
                          className={`h-7 px-2.5 rounded-[6px] border cursor-pointer ${
                            reverseCards
                              ? 'border-[var(--accent)] bg-[var(--surface-elevated)] text-[var(--fg)] fw-510'
                              : 'border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--fg)]'
                          }`}
                        >
                          Reverse: {reverseCards ? 'On' : 'Off'}
                        </button>
                        {activeNote && (
                          <button
                            type="button"
                            onClick={() => {
                              const parsed = parseFlashcardsFromNote(activeNote.content);
                              if (parsed.length === 0) {
                                showToast('Add "Term :: Definition" or "Q: / A:" lines to your note to import');
                                return;
                              }
                              const now = Date.now();
                              const imported: Flashcard[] = parsed.map((p, idx) => ({
                                id: `import-${activeNote.id}-${idx}-${now}`,
                                sourceNote: activeNote.title,
                                front: p.front,
                                back: p.back,
                                easeFactor: 2.5,
                                intervalDays: 1,
                                repetitions: 0,
                                dueAt: now,
                              }));
                              imported.forEach((c) => persistSrsCard(c));
                              setFlashcards((prev) => [...imported, ...prev]);
                              setCardIdx(0);
                              setCardFlipped(false);
                              showToast(`Imported ${imported.length} flashcard(s) from "${activeNote.title}"`);
                            }}
                            className="h-7 px-2.5 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-2)] hover:text-[var(--fg)] cursor-pointer"
                          >
                            Import from Note
                          </button>
                        )}
                      </div>
                      <span className="mono text-[11px] text-[var(--meta)]">
                        ~{etaMin}m left · Space flip · 1–4 rate
                      </span>
                    </div>

                    {/* Session Progress Bar */}
                    <div className="h-1 w-full rounded-full bg-[var(--border-soft)] overflow-hidden">
                      <div
                        className="h-full bg-[var(--accent)] transition-all duration-200"
                        style={{ width: `${Math.round(((safeIdx + 1) / activeDeck.length) * 100)}%` }}
                      />
                    </div>

                    <div className="shell-outer">
                      <div className="flex items-center justify-between px-3.5 py-2 text-[11.5px]">
                        <span className="fw-510 text-[var(--fg)]">{card.sourceNote}</span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
                              window.speechSynthesis.cancel();
                              const text = cardFlipped ? `${shownFront}. ${shownBack}` : shownFront;
                              window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
                            }}
                            className="text-[11px] text-[var(--muted)] hover:text-[var(--fg)] cursor-pointer"
                            title="Read card aloud offline"
                          >
                            Speak
                          </button>
                          <span className="mono text-[var(--muted)]">
                            Card {safeIdx + 1} / {activeDeck.length} · EF {card.easeFactor} · {card.intervalDays}d
                          </span>
                        </div>
                      </div>
                      <div className="shell-inner p-6 space-y-5">
                        <div className="text-[15.5px] leading-relaxed text-[var(--fg)] fw-510">
                          {shownFront}
                        </div>

                        {!cardFlipped ? (
                          <button
                            onClick={() => setCardFlipped(true)}
                            className="btn-tactile w-full py-2.5 rounded-[7px] text-[13px] fw-510"
                            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-on)' }}
                          >
                            Reveal Answer (Space)
                          </button>
                        ) : (
                          <div className="space-y-4 pt-3 border-t border-[var(--border-soft)]">
                            {card.latex && (
                              <div className="rounded-md border border-[var(--border-soft)] bg-[var(--bg)] px-4 py-4 text-center">
                                <MathBlock latex={card.latex} display />
                              </div>
                            )}
                            <p className="text-[14px] leading-relaxed text-[var(--fg-2)]">{shownBack}</p>

                            <div className="grid grid-cols-4 gap-2 pt-2">
                              {(
                                [
                                  { g: 1 as ReviewGrade, label: 'Again', sub: '1 · 1d' },
                                  { g: 3 as ReviewGrade, label: 'Hard', sub: '2 · Shorter' },
                                  { g: 4 as ReviewGrade, label: 'Good', sub: '3 · SM-2' },
                                  { g: 5 as ReviewGrade, label: 'Easy', sub: '4 · Longer' },
                                ] as const
                              ).map((opt) => (
                                <button
                                  key={opt.g}
                                  onClick={() => gradeFlashcard(opt.g)}
                                  className="btn-quiet py-2 px-2 rounded-[7px] border border-[var(--border)] bg-[var(--bg)] hover:bg-[var(--surface-elevated)] text-center"
                                >
                                  <div className="text-[12.5px] fw-510 text-[var(--fg)]">{opt.label}</div>
                                  <div className="mono text-[10.5px] text-[var(--muted)]">{opt.sub}</div>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()
            )}
          </div>
        )}

        {/* Title & Score Header (Quiz Mode) */}
        {studyTab === 'quiz' && (
        <>
        <div className="flex items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-[22px] tracking-[-0.02em] font-semibold text-[var(--fg)]">
              Active Practice &amp; Validation
            </h1>
            <p className="text-[13px] text-[var(--muted)] mt-1 truncate">
              Grounded in <span className="text-[var(--fg-2)] fw-510">{activeNote.title}</span> (
              {activeNote.folder})
            </p>
          </div>

          <div className="text-right mono text-[12px] text-[var(--muted)] shrink-0">
            <div>
              Question {questions.length > 0 ? safeIndex + 1 : 0} / {questions.length}
            </div>
            {stats.total > 0 && (
              <div className="text-[var(--fg)]">
                Accuracy: {Math.round((stats.correct / stats.total) * 100)}% ({stats.correct}/
                {stats.total})
              </div>
            )}
          </div>
        </div>

        {/* Progress Step Pills */}
        {!isGenerating && questions.length > 0 && (
          <div className="flex items-center gap-1.5">
            {questions.map((item, idx) => {
              const ans = answers[idx];
              const isCurr = idx === safeIndex;
              const right = ans !== undefined && ans === item.correctIndex;
              const wrong = ans !== undefined && ans !== item.correctIndex;
              return (
                <button
                  key={item.id}
                  onClick={() => goTo(idx)}
                  title={`Question ${idx + 1}: ${item.concept}`}
                  className={`h-2 flex-1 rounded-full transition-all ${
                    isCurr ? 'ring-2 ring-[var(--accent)] ring-offset-1 ring-offset-[var(--bg)]' : ''
                  }`}
                  style={{
                    backgroundColor: right
                      ? '#22c55e'
                      : wrong
                        ? '#ef4444'
                        : isCurr
                          ? 'var(--accent)'
                          : 'var(--border)',
                  }}
                />
              );
            })}
          </div>
        )}

        {/* Live Codex Generating State */}
        {isGenerating ? (
          <div className="shell-outer">
            <div className="shell-inner p-8 flex flex-col items-center justify-center text-center space-y-3">
              <div className="w-10 h-10 rounded-full border border-[var(--border)] bg-[var(--bg)] flex items-center justify-center">
                <Loader2 className="w-5 h-5 animate-spin text-[var(--accent)]" />
              </div>
              <div className="space-y-1">
                <div className="text-[14.5px] fw-510 text-[var(--fg)]">
                  Synthesizing source-grounded questions with Codex…
                </div>
                <div className="text-[12.5px] text-[var(--muted)]">
                  Analyzing equations, definitions, and edge cases in{' '}
                  <span className="text-[var(--fg-2)]">{activeNote.title}</span>
                </div>
              </div>
              <div className="mono text-[11.5px] text-[var(--meta)]">
                {codexModel} · {codexEffort} effort · {(genElapsedMs / 1000).toFixed(1)}s
              </div>
            </div>
          </div>
        ) : q ? (
          <>
            {/* Question Concentric Card */}
            <div className="shell-outer">
              <div className="flex items-center justify-between gap-2 px-3 py-2 text-[11.5px]">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="fw-510 text-[var(--fg)] truncate">{q.concept}</span>
                  {q.difficulty && (
                    <span className="mono text-[10px] px-1.5 py-0.5 rounded-[4px] border border-[var(--border)] bg-[var(--bg)] text-[var(--muted)] shrink-0">
                      {q.difficulty}
                    </span>
                  )}
                </div>
                <span className="mono text-[var(--muted)] truncate">Source: {q.sourceNote}</span>
              </div>

              <div className="shell-inner p-5 space-y-5">
                <p className="text-[14.5px] leading-relaxed text-[var(--fg)] select-text">
                  <InlineMathText text={q.prompt} />
                </p>

                {q.latex && (
                  <div className="rounded-md border border-[var(--border-soft)] bg-[var(--bg)] px-4 py-3 text-center overflow-x-auto">
                    <MathBlock latex={q.latex} display />
                  </div>
                )}

                <div className="space-y-2">
                  {q.options.map((opt, idx) => {
                    const chosen = selected === idx;
                    const right = idx === q.correctIndex;
                    let border = 'var(--border)';
                    let bg = 'var(--bg)';
                    if (answered && right) {
                      border = '#22c55e';
                      bg = 'rgba(34, 197, 94, 0.08)';
                    } else if (answered && chosen && !right) {
                      border = '#ef4444';
                      bg = 'rgba(239, 68, 68, 0.08)';
                    }
                    const letter = String.fromCharCode(65 + idx);
                    return (
                      <button
                        key={`${q.id}-opt-${idx}`}
                        onClick={() => choose(idx)}
                        disabled={answered}
                        className="btn-quiet w-full text-left px-3.5 py-2.5 rounded-[7px] border text-[13px] flex items-center justify-between gap-3 disabled:cursor-default"
                        style={{ borderColor: border, backgroundColor: bg }}
                      >
                        <span className="flex items-start gap-2.5 text-[var(--fg)] leading-relaxed">
                          <span className="mono text-[11px] text-[var(--meta)] mt-0.5 shrink-0">
                            {letter}.
                          </span>
                          <span>
                            <InlineMathText text={opt} />
                          </span>
                        </span>
                        {answered && right && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                        )}
                        {answered && chosen && !right && (
                          <XCircle className="w-4 h-4 text-red-500 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {showHint && !answered && (
                  <div className="px-3.5 py-2.5 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[12.5px] leading-relaxed text-[var(--fg-2)]">
                    <span className="fw-510 text-[var(--fg)]">Hint: </span>
                    <InlineMathText text={q.hint} />
                  </div>
                )}

                {answered && (
                  <div className="space-y-3">
                    <div className="px-3.5 py-3 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[12.5px] leading-relaxed text-[var(--fg-2)]">
                      <span
                        className={`fw-510 ${isCorrect ? 'text-emerald-400' : 'text-[var(--fg)]'}`}
                      >
                        {isCorrect ? 'Verified correct — ' : 'Review — '}
                      </span>
                      <InlineMathText text={q.explanation} />
                    </div>

                    {/* Step-by-Step Verification */}
                    {verificationSteps.length > 0 && (
                      <div className="rounded-[7px] border border-[var(--border-soft)] bg-[var(--bg)] overflow-hidden">
                        <button
                          type="button"
                          onClick={() => setShowSteps((s) => !s)}
                          className="w-full px-3.5 py-2 flex items-center justify-between text-[11.5px] fw-510 text-[var(--fg-2)] hover:text-[var(--fg)]"
                        >
                          <span>Step-by-Step Verification ({verificationSteps.length} steps)</span>
                          <span className="mono text-[10.5px] text-[var(--meta)]">
                            {showSteps ? 'Hide' : 'Show'}
                          </span>
                        </button>
                        {showSteps && (
                          <ol className="px-3.5 pb-3 pt-1 space-y-2 border-t border-[var(--border-soft)]">
                            {verificationSteps.map((step, sIdx) => (
                              <li
                                key={sIdx}
                                className="flex items-start gap-2.5 text-[12.5px] leading-relaxed text-[var(--fg-2)]"
                              >
                                <span className="w-4 h-4 rounded-full bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                                  <Check className="w-2.5 h-2.5" />
                                </span>
                                <span>
                                  <span className="mono text-[11px] text-[var(--meta)] mr-1.5">
                                    {sIdx + 1}.
                                  </span>
                                  <InlineMathText text={step} />
                                </span>
                              </li>
                            ))}
                          </ol>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Card Footer Controls */}
                <div className="flex items-center justify-between pt-2 border-t border-[var(--border-soft)]">
                  <button
                    onClick={() => setShowHint((h) => !h)}
                    disabled={answered}
                    className="btn-quiet flex items-center gap-1.5 text-[12px] text-[var(--muted)] hover:text-[var(--fg)] disabled:opacity-40"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    <span>{showHint ? 'Hide Hint' : 'Show Hint'}</span>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => goTo((safeIndex - 1 + questions.length) % questions.length)}
                      disabled={questions.length <= 1}
                      className="btn-quiet h-8 px-2.5 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[12px] text-[var(--fg-2)] hover:text-[var(--fg)] flex items-center gap-1 disabled:opacity-40"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>Prev</span>
                    </button>

                    <button
                      onClick={() => goTo((safeIndex + 1) % questions.length)}
                      disabled={questions.length <= 1}
                      className="btn-tactile h-8 px-3.5 rounded-[6px] text-[12px] fw-510 flex items-center gap-1.5 disabled:opacity-40"
                      style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-on)' }}
                    >
                      <span>Next Question</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Session Summary Banner when all questions answered */}
            {stats.complete && (
              <div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-[13.5px] fw-510 text-[var(--fg)]">
                    Practice set complete — {stats.correct}/{stats.total} verified (
                    {Math.round((stats.correct / stats.total) * 100)}%)
                  </div>
                  <div className="text-[12px] text-[var(--muted)]">
                    Retry this set or ask Codex for fresh angles on {activeNote.title}.
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleRestart}
                    className="btn-quiet h-8 px-3 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[12px] text-[var(--fg-2)] hover:text-[var(--fg)] flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Retry</span>
                  </button>
                  <button
                    onClick={handleRegenerate}
                    className="btn-tactile h-8 px-3 rounded-[6px] text-[12px] fw-510 flex items-center gap-1.5"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-on)' }}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>New Codex Set</span>
                  </button>
                </div>
              </div>
            )}
          </>
        ) : null}
        </>
        )}
      </div>
    </div>
  );
};
