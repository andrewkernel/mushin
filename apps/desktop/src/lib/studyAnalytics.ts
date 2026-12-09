export interface DailyStudyLog {
  date: string; // YYYY-MM-DD
  cardsReviewed: number;
  examsCompleted: number;
  minutesStudied: number;
}

export interface StudyAnalyticsSummary {
  currentStreak: number;
  longestStreak: number;
  totalReviews: number;
  totalExams: number;
  todayReviews: number;
  heatmapDays: Array<{ date: string; count: number; level: 0 | 1 | 2 | 3 | 4 }>;
}

const STUDY_LOG_KEY = 'mushin.studyLog.v1';

export function formatLocalDateKey(ts = Date.now()): string {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function loadStudyLogs(): Record<string, DailyStudyLog> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STUDY_LOG_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, DailyStudyLog>;
  } catch {
    return {};
  }
}

export function recordStudyEvent(
  kind: 'card' | 'exam' | 'focus',
  amount = 1,
  nowMs = Date.now()
): Record<string, DailyStudyLog> {
  const logs = loadStudyLogs();
  const key = formatLocalDateKey(nowMs);
  const cur: DailyStudyLog = logs[key] || {
    date: key,
    cardsReviewed: 0,
    examsCompleted: 0,
    minutesStudied: 0,
  };
  if (kind === 'card') cur.cardsReviewed += amount;
  if (kind === 'exam') cur.examsCompleted += amount;
  if (kind === 'focus') cur.minutesStudied += amount;
  logs[key] = cur;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STUDY_LOG_KEY, JSON.stringify(logs));
    } catch {
      // ignore quota
    }
  }
  return logs;
}

export function computeStudyAnalytics(
  logs: Record<string, DailyStudyLog>,
  days = 56,
  nowMs = Date.now()
): StudyAnalyticsSummary {
  const dayMs = 86_400_000;
  const heatmapDays: Array<{ date: string; count: number; level: 0 | 1 | 2 | 3 | 4 }> = [];

  for (let i = days - 1; i >= 0; i--) {
    const key = formatLocalDateKey(nowMs - i * dayMs);
    const entry = logs[key];
    const count = entry
      ? entry.cardsReviewed + entry.examsCompleted * 5 + Math.floor(entry.minutesStudied / 10)
      : 0;
    const level: 0 | 1 | 2 | 3 | 4 =
      count === 0 ? 0 : count <= 2 ? 1 : count <= 6 ? 2 : count <= 14 ? 3 : 4;
    heatmapDays.push({ date: key, count, level });
  }

  let currentStreak = 0;
  for (let i = heatmapDays.length - 1; i >= 0; i--) {
    if (heatmapDays[i].count > 0) {
      currentStreak++;
    } else if (i < heatmapDays.length - 1) {
      break;
    }
  }

  let longestStreak = 0;
  let run = 0;
  for (const d of heatmapDays) {
    if (d.count > 0) {
      run++;
      if (run > longestStreak) longestStreak = run;
    } else {
      run = 0;
    }
  }

  const allEntries = Object.values(logs);
  const totalReviews = allEntries.reduce((a, e) => a + e.cardsReviewed, 0);
  const totalExams = allEntries.reduce((a, e) => a + e.examsCompleted, 0);
  const todayKey = formatLocalDateKey(nowMs);
  const todayReviews = logs[todayKey]?.cardsReviewed || 0;

  return {
    currentStreak,
    longestStreak,
    totalReviews,
    totalExams,
    todayReviews,
    heatmapDays,
  };
}
