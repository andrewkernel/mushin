export type PlannerItemKind = 'exam' | 'pset' | 'lab' | 'project';

export interface StudyPlannerItem {
  id: string;
  title: string;
  course: string; // matches class folder name
  kind: PlannerItemKind;
  dueDate: string; // YYYY-MM-DD
  completed: boolean;
  notes?: string;
}

const PLANNER_KEY = 'mushin.studyPlanner.v1';

export function computeDaysUntil(dueDate: string, nowMs = Date.now()): number {
  const parts = dueDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return 0;
  const due = new Date(parts[0], parts[1] - 1, parts[2], 23, 59, 59).getTime();
  return Math.ceil((due - nowMs) / 86_400_000);
}

export function sortPlannerItems(items: StudyPlannerItem[]): StudyPlannerItem[] {
  return [...items].sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    return a.dueDate.localeCompare(b.dueDate);
  });
}

function defaultSeedItems(): StudyPlannerItem[] {
  const inDays = (d: number) => {
    const dt = new Date(Date.now() + d * 86_400_000);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  };
  return [
    {
      id: 'plan-1',
      title: 'Linear Algebra Midterm (SVD & Eigenvalues)',
      course: 'Linear Algebra',
      kind: 'exam',
      dueDate: inDays(6),
      completed: false,
      notes: 'Review Eckart-Young theorem, orthogonal projections, and worked proofs.',
    },
    {
      id: 'plan-2',
      title: 'Classical Mechanics PSet #4 — Drag & Trajectories',
      course: 'Physics',
      kind: 'pset',
      dueDate: inDays(3),
      completed: false,
    },
  ];
}

export function loadPlannerItems(): StudyPlannerItem[] {
  if (typeof window === 'undefined') return defaultSeedItems();
  try {
    const raw = window.localStorage.getItem(PLANNER_KEY);
    if (!raw) return defaultSeedItems();
    const parsed = JSON.parse(raw) as StudyPlannerItem[];
    return Array.isArray(parsed) ? parsed : defaultSeedItems();
  } catch {
    return defaultSeedItems();
  }
}

export function savePlannerItems(items: StudyPlannerItem[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PLANNER_KEY, JSON.stringify(items));
  } catch {
    // ignore quota
  }
}
