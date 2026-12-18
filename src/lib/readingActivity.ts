export interface LocalReadingSnapshot {
  bookSlug: string;
  chapterSlug: string;
  progressPercent: number;
  updatedAt: string;
}

export interface StreakSnapshot {
  streakDays: number;
  weekDaysActive: boolean[]; // [Mon, Tue, Wed, Thu, Fri, Sat, Sun]
}

const PROGRESS_STORAGE_KEY = 'luminous-reading-snapshot';
const STREAK_STORAGE_KEY = 'luminous-reading-days';

function toLocalIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getStoredReadingSnapshot(): LocalReadingSnapshot | null {
  try {
    const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LocalReadingSnapshot;
    if (parsed && parsed.bookSlug && parsed.chapterSlug) return parsed;
  } catch {
    // ignore storage errors
  }
  return null;
}

export function saveLocalReadingSnapshot(snapshot: Omit<LocalReadingSnapshot, 'updatedAt'>) {
  try {
    const payload: LocalReadingSnapshot = {
      ...snapshot,
      progressPercent: Math.max(0, Math.min(100, Math.round(snapshot.progressPercent))),
      updatedAt: new Date().toISOString()
    };
    window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(payload));
    markTodayActiveInStreak();
  } catch {
    // ignore storage errors
  }
}

export function clearLocalReadingSnapshot() {
  try {
    window.localStorage.removeItem(PROGRESS_STORAGE_KEY);
    window.localStorage.removeItem(STREAK_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function markTodayActiveInStreak() {
  try {
    const today = toLocalIsoDate(new Date());
    const raw = window.localStorage.getItem(STREAK_STORAGE_KEY);
    const dates: string[] = raw ? (JSON.parse(raw) as string[]) : [];
    if (!dates.includes(today)) {
      const updated = [...dates, today].slice(-60);
      window.localStorage.setItem(STREAK_STORAGE_KEY, JSON.stringify(updated));
    }
  } catch {
    // ignore storage errors
  }
}

export function getStreakSnapshot(): StreakSnapshot {
  const now = new Date();
  const todayIso = toLocalIsoDate(now);
  let dates: string[] = [];

  try {
    const raw = window.localStorage.getItem(STREAK_STORAGE_KEY);
    dates = raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    // keep default empty array
  }

  // Always include today once the reader opens the app or has read
  const activeSet = new Set(dates);
  if (activeSet.size === 0) {
    activeSet.add(todayIso);
  }

  // Compute Monday-Sunday of current week
  const dayOfWeek = now.getDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(now);
  monday.setDate(now.getDate() + mondayOffset);

  const weekDaysActive: boolean[] = [];
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    weekDaysActive.push(activeSet.has(toLocalIsoDate(d)));
  }

  // Compute consecutive streak ending today (or yesterday)
  let streakDays = 0;
  const cursor = new Date(now);
  if (!activeSet.has(toLocalIsoDate(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (activeSet.has(toLocalIsoDate(cursor))) {
    streakDays += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return {
    streakDays: Math.max(1, streakDays),
    weekDaysActive
  };
}
