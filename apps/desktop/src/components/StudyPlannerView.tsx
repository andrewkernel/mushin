import React, { useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Circle, Plus, Sparkles, Trash2 } from 'lucide-react';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { useStudioStore } from '../lib/studioStore';
import {
  computeDaysUntil,
  loadPlannerItems,
  savePlannerItems,
  sortPlannerItems,
  type PlannerItemKind,
  type StudyPlannerItem,
} from '../lib/studyPlanner';

export const StudyPlannerView: React.FC = () => {
  const { notes, codexModel, codexEffort, showToast } = useWorkspaceStore();
  const { startBackgroundReport, startBackgroundQuiz, setJobsPopoverOpen } = useStudioStore();

  const [items, setItems] = useState<StudyPlannerItem[]>(() => loadPlannerItems());
  const [title, setTitle] = useState('');
  const [course, setCourse] = useState(() => notes[0]?.folder || 'Physics');
  const [kind, setKind] = useState<PlannerItemKind>('exam');
  const [dueDate, setDueDate] = useState(() => {
    const dt = new Date(Date.now() + 7 * 86_400_000);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  });

  const folders = useMemo(
    () => Array.from(new Set(notes.map((n) => n.folder))),
    [notes]
  );

  const sorted = useMemo(() => sortPlannerItems(items), [items]);
  const upcomingCount = sorted.filter((i) => !i.completed).length;

  const updateItems = (next: StudyPlannerItem[]) => {
    setItems(next);
    savePlannerItems(next);
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const next: StudyPlannerItem[] = [
      ...items,
      {
        id: `plan-${Date.now()}`,
        title: title.trim(),
        course: course.trim() || 'General',
        kind,
        dueDate,
        completed: false,
      },
    ];
    updateItems(next);
    setTitle('');
    showToast(`Added "${title.trim()}" to Study Planner`);
  };

  const launchPrepForItem = (item: StudyPlannerItem) => {
    const courseNotes = notes.filter(
      (n) => n.folder.toLowerCase() === item.course.toLowerCase()
    );
    const targets = courseNotes.length > 0 ? courseNotes : notes.slice(0, 3);
    if (targets.length === 0) return;
    const focus = `Prep specifically for ${item.kind.toUpperCase()}: "${item.title}" (${item.course}). Emphasize high-yield formulas, worked examples, and likely exam traps.`;
    void startBackgroundReport(
      targets,
      'study-guide',
      codexModel,
      codexEffort,
      focus,
      `${item.course} (${targets.length} notes)`
    );
    void startBackgroundQuiz(
      targets,
      codexModel,
      codexEffort,
      focus,
      `${item.course} (${targets.length} notes)`
    );
    setJobsPopoverOpen(true);
  };

  return (
    <div className="h-full overflow-y-auto px-8 sm:px-12 py-8 bg-[var(--bg)]">
      <div className="max-w-[780px] mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[22px] tracking-[-0.02em] font-semibold text-[var(--fg)]">
              Course &amp; Exam Study Planner
            </h1>
            <p className="text-[13px] text-[var(--muted)] mt-1">
              Track midterms, finals, problem sets, and labs — launch 1-click Background Studio prep for any class.
            </p>
          </div>
          <span className="mono text-[11.5px] px-2.5 py-1 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-2)]">
            {upcomingCount} upcoming
          </span>
        </div>

        {/* Daily STEM Study Prompt Banner */}
        <div className="px-4 py-2.5 rounded-[8px] border border-[var(--border-soft)] bg-[var(--surface)] flex items-center justify-between gap-3 text-[12px]">
          <span className="text-[var(--fg-2)] italic">
            “
            {[
              'What I cannot create, I do not understand. — Richard Feynman',
              'In mathematics you do not understand things. You just get used to them. — John von Neumann',
              'An equation means nothing to me unless it expresses a thought of God. — Srinivasa Ramanujan',
              'If you cannot explain it simply, you do not understand it well enough. — Albert Einstein',
              'Science is what we understand well enough to explain to a computer. — Donald Knuth',
              'The book of nature is written in the language of mathematics. — Galileo Galilei',
              'Nothing in life is to be feared, it is only to be understood. — Marie Curie',
            ][new Date().getDate() % 7]}
            ”
          </span>
          <span className="mono text-[10px] uppercase tracking-[0.06em] text-[var(--meta)] shrink-0">Daily Focus</span>
        </div>

        {/* Add Upcoming Exam / Assignment */}
        <form onSubmit={handleAdd} className="shell-outer">
          <div className="px-3.5 py-2 text-[11.5px] fw-510 text-[var(--fg)] flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>Add Exam, PSet, or Lab Deadline</span>
          </div>
          <div className="shell-inner p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-2 text-[12px]">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. PHYS 101 Midterm 2 — Oscillations & Waves"
              className="sm:col-span-5 h-8 px-2.5 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] outline-none focus:border-[var(--accent)]"
            />
            <select
              value={course}
              onChange={(e) => setCourse(e.target.value)}
              className="sm:col-span-2 h-8 px-2 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] outline-none"
            >
              {folders.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
              <option value="General">General</option>
            </select>
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as PlannerItemKind)}
              className="sm:col-span-2 h-8 px-2 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] outline-none"
            >
              <option value="exam">Exam</option>
              <option value="pset">PSet</option>
              <option value="lab">Lab</option>
              <option value="project">Project</option>
            </select>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="sm:col-span-2 h-8 px-2 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] mono text-[11px] text-[var(--fg)] outline-none"
            />
            <button
              type="submit"
              className="sm:col-span-1 btn-tactile h-8 rounded-[6px] flex items-center justify-center"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-on)' }}
              title="Add deadline"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </form>

        {/* Deadlines List */}
        <div className="space-y-2.5">
          {sorted.map((item) => {
            const days = computeDaysUntil(item.dueDate);
            const urgent = !item.completed && days <= 3;
            return (
              <div
                key={item.id}
                className={`p-3.5 rounded-[9px] border bg-[var(--surface)] flex flex-wrap items-center justify-between gap-3 ${
                  urgent ? 'border-[var(--accent)]' : 'border-[var(--border-soft)]'
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <button
                    onClick={() =>
                      updateItems(
                        items.map((x) => (x.id === item.id ? { ...x, completed: !x.completed } : x))
                      )
                    }
                    className="mt-0.5 text-[var(--muted)] hover:text-[var(--accent)] shrink-0"
                  >
                    {item.completed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Circle className="w-4 h-4" />
                    )}
                  </button>
                  <div className="min-w-0">
                    <div
                      className={`text-[13.5px] fw-510 ${
                        item.completed ? 'line-through text-[var(--meta)]' : 'text-[var(--fg)]'
                      }`}
                    >
                      {item.title}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5 mono text-[10.5px] text-[var(--meta)]">
                      <span className="uppercase">{item.kind}</span>
                      <span>·</span>
                      <span>{item.course}</span>
                      <span>·</span>
                      <span>Due {item.dueDate}</span>
                      {!item.completed && (
                        <span className={urgent ? 'text-[var(--accent)] fw-510' : ''}>
                          ({days < 0 ? `${Math.abs(days)}d overdue` : days === 0 ? 'Due today' : `${days}d left`})
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {!item.completed && (
                    <button
                      onClick={() => launchPrepForItem(item)}
                      className="btn-quiet h-7 px-2.5 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--accent)] text-[11.5px] text-[var(--fg)] flex items-center gap-1.5"
                    >
                      <Sparkles className="w-3 h-3 text-[var(--accent)]" />
                      <span>Prep with Studio</span>
                    </button>
                  )}
                  <button
                    onClick={() => updateItems(items.filter((x) => x.id !== item.id))}
                    title="Remove item"
                    className="p-1.5 rounded text-[var(--muted)] hover:text-red-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
