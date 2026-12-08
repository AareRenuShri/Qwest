import {
  AppData,
  ExtraTask,
  Habit,
  HabitLog,
  Priority,
  TaskStatus,
} from '../types';
import { DAILY_CHALLENGES } from '../data/kanhaAssets';
import {
  addDays,
  getDayOfWeek,
  getLastNDays,
  getMonthDates,
  getTodayKey,
  parseDeadlineDate,
  getWeekDates,
} from './dateUtils';

export interface ScheduledHabitItem {
  habit: Habit;
  status: TaskStatus;
  log?: HabitLog;
}

export interface DaySummary {
  date: string;
  habits: ScheduledHabitItem[];
  extraTasks: ExtraTask[];
  totalCount: number;
  completedCount: number;
  pendingCount: number;
  missedCount: number;
  skippedCount: number;
  completionPercent: number;
  productivityScore: number;
  missedReasons: Array<{ title: string; tag?: string; text?: string; type: 'habit' | 'extra'; id: string }>;
}

const PRIORITY_XP: Record<Priority, number> = {
  low: 15,
  medium: 20,
  high: 30,
};

export function isHabitScheduledOnDate(habit: Habit, dateKey: string): boolean {
  if (dateKey < habit.createdAt) return false;
  if (habit.archivedAt && dateKey >= habit.archivedAt) return false;
  const freq = habit.frequency ?? 'daily';
  if (freq === 'monthly') {
    const dt = new Date(dateKey + 'T00:00:00');
    const lastDayOfMonth = new Date(dt.getFullYear(), dt.getMonth() + 1, 0).getDate();
    const targetDay = Math.min(habit.monthlyDay ?? 1, lastDayOfMonth);
    return dt.getDate() === targetDay;
  }
  const dow = getDayOfWeek(dateKey);
  return habit.daysOfWeek.includes(dow);
}

export function getDaySummary(data: AppData, dateKey: string): DaySummary {
  const scheduledHabits: ScheduledHabitItem[] = [];
  const seenHabitIds = new Set<string>();

  for (const habit of data.habits) {
    const logKey = `${dateKey}::${habit.id}`;
    const log = data.habitLogs[logKey];
    if (isHabitScheduledOnDate(habit, dateKey) || log) {
      seenHabitIds.add(habit.id);
      scheduledHabits.push({
        habit,
        status: log?.status ?? 'pending',
        log,
      });
    }
  }

  // Also include historical logs whose habit might have been hard-removed in older data
  for (const log of Object.values(data.habitLogs)) {
    if (log.date === dateKey && !seenHabitIds.has(log.habitId)) {
      scheduledHabits.push({
        habit: {
          id: log.habitId,
          name: log.habitNameSnapshot,
          description: '',
          category: log.categorySnapshot,
          target: '',
          priority: log.prioritySnapshot,
          daysOfWeek: [getDayOfWeek(dateKey)],
          color: '#DCD6F7',
          createdAt: dateKey,
          archivedAt: dateKey,
        },
        status: log.status,
        log,
      });
    }
  }

  const extraTasks = data.extraTasks.filter(
    (t) => t.date === dateKey || parseDeadlineDate(t.deadlineDate, t.deadline) === dateKey
  );

  let completedCount = 0;
  let pendingCount = 0;
  let missedCount = 0;
  let skippedCount = 0;
  let earnedPoints = 0;
  let maxPoints = 0;

  const missedReasons: DaySummary['missedReasons'] = [];

  for (const item of scheduledHabits) {
    const weight = item.habit.priority === 'high' ? 3 : item.habit.priority === 'medium' ? 2 : 1;
    maxPoints += weight;
    if (item.status === 'completed') {
      completedCount++;
      earnedPoints += weight;
    } else if (item.status === 'missed') {
      missedCount++;
      missedReasons.push({
        id: item.habit.id,
        type: 'habit',
        title: item.habit.name,
        tag: item.log?.missedReasonTag,
        text: item.log?.missedReasonText,
      });
    } else if (item.status === 'skipped') {
      skippedCount++;
    } else {
      pendingCount++;
    }
  }

  for (const t of extraTasks) {
    const weight = t.priority === 'high' ? 3 : t.priority === 'medium' ? 2 : 1;
    maxPoints += weight;
    if (t.status === 'completed') {
      completedCount++;
      earnedPoints += weight;
    } else if (t.status === 'missed') {
      missedCount++;
      missedReasons.push({
        id: t.id,
        type: 'extra',
        title: t.title,
        tag: t.missedReasonTag,
        text: t.missedReasonText,
      });
    } else if (t.status === 'skipped') {
      skippedCount++;
    } else {
      pendingCount++;
    }
  }

  const totalCount = scheduledHabits.length + extraTasks.length;
  const completionPercent = totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100);
  const productivityScore = maxPoints === 0 ? 0 : Math.round((earnedPoints / maxPoints) * 100);

  return {
    date: dateKey,
    habits: scheduledHabits,
    extraTasks,
    totalCount,
    completedCount,
    pendingCount,
    missedCount,
    skippedCount,
    completionPercent,
    productivityScore,
    missedReasons,
  };
}

export interface PeriodStats {
  days: DaySummary[];
  totalCompleted: number;
  totalMissed: number;
  totalSkipped: number;
  totalPending: number;
  totalScheduled: number;
  completionPercent: number;
  bestDay: DaySummary | null;
  habitConsistencyPercent: number;
}

export function getPeriodStats(data: AppData, dateKeys: string[]): PeriodStats {
  const days = dateKeys.map((k) => getDaySummary(data, k));
  let totalCompleted = 0;
  let totalMissed = 0;
  let totalSkipped = 0;
  let totalPending = 0;
  let totalScheduled = 0;
  let habitCompleted = 0;
  let habitScheduled = 0;
  let bestDay: DaySummary | null = null;

  for (const d of days) {
    totalCompleted += d.completedCount;
    totalMissed += d.missedCount;
    totalSkipped += d.skippedCount;
    totalPending += d.pendingCount;
    totalScheduled += d.totalCount;

    for (const h of d.habits) {
      habitScheduled++;
      if (h.status === 'completed') habitCompleted++;
    }

    if (
      d.totalCount > 0 &&
      (!bestDay ||
        d.completionPercent > bestDay.completionPercent ||
        (d.completionPercent === bestDay.completionPercent && d.completedCount > bestDay.completedCount))
    ) {
      bestDay = d;
    }
  }

  return {
    days,
    totalCompleted,
    totalMissed,
    totalSkipped,
    totalPending,
    totalScheduled,
    completionPercent: totalScheduled === 0 ? 0 : Math.round((totalCompleted / totalScheduled) * 100),
    bestDay,
    habitConsistencyPercent:
      habitScheduled === 0 ? 0 : Math.round((habitCompleted / habitScheduled) * 100),
  };
}

export interface HabitBreakdown {
  habit: Habit;
  scheduled: number;
  completed: number;
  missed: number;
  skipped: number;
  rate: number;
}

export function getHabitBreakdowns(data: AppData, dateKeys: string[]): HabitBreakdown[] {
  return data.habits
    .filter((h) => !h.archivedAt || dateKeys.some((k) => k < h.archivedAt!))
    .map((habit) => {
      let scheduled = 0;
      let completed = 0;
      let missed = 0;
      let skipped = 0;
      for (const dk of dateKeys) {
        const log = data.habitLogs[`${dk}::${habit.id}`];
        if (isHabitScheduledOnDate(habit, dk) || log) {
          scheduled++;
          const st = log?.status ?? 'pending';
          if (st === 'completed') completed++;
          else if (st === 'missed') missed++;
          else if (st === 'skipped') skipped++;
        }
      }
      return {
        habit,
        scheduled,
        completed,
        missed,
        skipped,
        rate: scheduled === 0 ? 0 : Math.round((completed / scheduled) * 100),
      };
    })
    .filter((b) => b.scheduled > 0);
}

export interface GamificationStats {
  totalXP: number;
  level: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
  levelProgressPercent: number;
  currentStreak: number;
  longestStreak: number;
  totalTasksCompleted: number;
  perfectDaysCount: number;
  unlockedAchievements: string[];
}

export function getDailyChallengeForDate(dateKey: string) {
  const num = dateKey.split('-').reduce((acc, p) => acc + Number(p), 0);
  return DAILY_CHALLENGES[num % DAILY_CHALLENGES.length];
}

export function calculateGamification(data: AppData): GamificationStats {
  let totalXP = 0;
  let totalTasksCompleted = 0;
  const datesWithActivity = new Set<string>();

  for (const log of Object.values(data.habitLogs)) {
    datesWithActivity.add(log.date);
    if (log.status === 'completed') {
      totalTasksCompleted++;
      totalXP += PRIORITY_XP[log.prioritySnapshot ?? 'medium'];
    }
  }

  for (const task of data.extraTasks) {
    datesWithActivity.add(task.date);
    if (task.status === 'completed') {
      totalTasksCompleted++;
      totalXP += PRIORITY_XP[task.priority];
    }
  }

  for (const ref of Object.values(data.reflections)) {
    if (ref.challengeCompleted) {
      totalXP += 40;
    }
  }

  // Evaluate daily perfect bonuses & streaks across all dates from earliest activity up to today
  const today = getTodayKey();
  const allDates = Array.from(datesWithActivity).sort();
  let perfectDaysCount = 0;

  if (allDates.length > 0) {
    const start = allDates[0];
    let cursor = start;
    while (cursor <= today) {
      const summary = getDaySummary(data, cursor);
      if (summary.habits.length > 0 && summary.habits.every((h) => h.status === 'completed')) {
        totalXP += 50; // All daily habits bonus
      }
      if (summary.totalCount > 0 && summary.completionPercent === 100) {
        perfectDaysCount++;
      }
      cursor = addDays(cursor, 1);
    }
  }

  // Level calculation: level N needs 100 + (N-1)*40 XP
  let level = 1;
  let remaining = totalXP;
  let needed = 100;
  while (remaining >= needed) {
    remaining -= needed;
    level++;
    needed = 100 + (level - 1) * 40;
  }
  const levelProgressPercent = Math.round((remaining / needed) * 100);

  // Streak calculation: a day counts if >= 1 habit/task scheduled and >= 50% completed
  // Current streak checks backwards from today (if today is still pending, check from yesterday)
  let currentStreak = 0;
  const todaySummary = getDaySummary(data, today);
  let checkCursor = todaySummary.completedCount > 0 ? today : addDays(today, -1);

  for (let i = 0; i < 365; i++) {
    const s = getDaySummary(data, checkCursor);
    if (s.totalCount > 0 && s.completionPercent >= 50) {
      currentStreak++;
      checkCursor = addDays(checkCursor, -1);
    } else {
      break;
    }
  }

  // Longest streak
  let longestStreak = currentStreak;
  if (allDates.length > 0) {
    let run = 0;
    let cursor = allDates[0];
    while (cursor <= today) {
      const s = getDaySummary(data, cursor);
      if (s.totalCount > 0 && s.completionPercent >= 50) {
        run++;
        if (run > longestStreak) longestStreak = run;
      } else if (s.totalCount > 0) {
        run = 0;
      }
      cursor = addDays(cursor, 1);
    }
  }

  // Perfect week check (any 7 consecutive days >= 80%)
  let hasPerfectWeek = false;
  if (allDates.length > 0) {
    let run80 = 0;
    let cursor = allDates[0];
    while (cursor <= today) {
      const s = getDaySummary(data, cursor);
      if (s.totalCount > 0 && s.completionPercent >= 80) {
        run80++;
        if (run80 >= 7) {
          hasPerfectWeek = true;
          break;
        }
      } else {
        run80 = 0;
      }
      cursor = addDays(cursor, 1);
    }
  }

  const journalCount = Object.values(data.reflections).filter((r) => r.note.trim().length > 0).length;
  const challengeCount = Object.values(data.reflections).filter((r) => r.challengeCompleted).length;

  const unlocked: string[] = [];
  if (totalTasksCompleted >= 1) unlocked.push('first-step');
  if (longestStreak >= 3) unlocked.push('streak-3');
  if (longestStreak >= 7) unlocked.push('streak-7');
  if (longestStreak >= 30) unlocked.push('streak-30');
  if (totalTasksCompleted >= 25) unlocked.push('tasks-25');
  if (totalTasksCompleted >= 100) unlocked.push('tasks-100');
  if (perfectDaysCount >= 1) unlocked.push('perfect-day');
  if (hasPerfectWeek) unlocked.push('perfect-week');
  if (journalCount >= 5) unlocked.push('journaler');
  if (challengeCount >= 5) unlocked.push('challenger');

  return {
    totalXP,
    level,
    xpIntoLevel: remaining,
    xpForNextLevel: needed,
    levelProgressPercent,
    currentStreak,
    longestStreak,
    totalTasksCompleted,
    perfectDaysCount,
    unlockedAchievements: unlocked,
  };
}

export function getWeeklyComparison(data: AppData, anchorKey: string) {
  const thisWeek = getWeekDates(anchorKey);
  const prevWeek = getWeekDates(addDays(anchorKey, -7));
  const current = getPeriodStats(data, thisWeek);
  const previous = getPeriodStats(data, prevWeek);
  const diff = current.completionPercent - previous.completionPercent;
  return { current, previous, diff, thisWeek, prevWeek };
}

export function getMonthlyAnalytics(data: AppData, year: number, monthZero: number) {
  const monthDates = getMonthDates(year, monthZero);
  const stats = getPeriodStats(data, monthDates);
  const breakdowns = getHabitBreakdowns(data, monthDates).sort((a, b) => b.rate - a.rate);
  const mostConsistent = breakdowns[0] ?? null;
  const leastConsistent = breakdowns.length > 1 ? breakdowns[breakdowns.length - 1] : null;
  const trend7 = getLastNDays(getTodayKey(), 7).map((d) => getDaySummary(data, d));
  return { monthDates, stats, breakdowns, mostConsistent, leastConsistent, trend7 };
}
