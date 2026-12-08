export type TaskStatus = 'pending' | 'completed' | 'missed' | 'skipped';
export type Priority = 'low' | 'medium' | 'high';
export type Category =
  | 'Study'
  | 'Coding'
  | 'Projects'
  | 'Health'
  | 'Reading'
  | 'Wellness'
  | 'Mindfulness'
  | 'Other';

export type MoodType =
  | 'happy'
  | 'calm'
  | 'grateful'
  | 'inspired'
  | 'playful'
  | 'focused'
  | 'cozy'
  | 'tired'
  | 'anxious'
  | 'stressed';

export type RecurrenceFrequency = 'daily' | 'weekly' | 'monthly';

export interface Habit {
  id: string;
  name: string;
  description: string;
  category: Category;
  target: string; // e.g. "2 hours", "30 mins", "8 glasses"
  priority: Priority;
  frequency?: RecurrenceFrequency; // defaults to 'daily'
  daysOfWeek: number[]; // 0 (Sun) - 6 (Sat)
  monthlyDay?: number; // 1 - 31 for monthly frequency
  preferredTime?: string; // "08:30"
  color: string; // pastel hex
  createdAt: string; // YYYY-MM-DD
  archivedAt?: string; // YYYY-MM-DD if deleted/archived, preserves history before this date
}

export interface HabitLog {
  id: string; // `${date}::${habitId}`
  habitId: string;
  date: string; // YYYY-MM-DD
  status: TaskStatus;
  missedReasonTag?: string;
  missedReasonText?: string;
  updatedAt: string; // ISO
  // Snapshot for historical accuracy even if habit is later edited/archived
  habitNameSnapshot: string;
  categorySnapshot: Category;
  prioritySnapshot: Priority;
}

export interface ExtraTask {
  id: string;
  title: string;
  description: string;
  date: string; // YYYY-MM-DD (assigned date)
  deadlineDate?: string; // YYYY-MM-DD (optional due/deadline date)
  deadline?: string; // e.g. "17:00" or "5:00 PM"
  priority: Priority;
  category: Category;
  status: TaskStatus;
  missedReasonTag?: string;
  missedReasonText?: string;
  createdAt: string; // ISO
  updatedAt: string; // ISO
}

export interface DailyReflection {
  date: string; // YYYY-MM-DD
  mood?: MoodType;
  note: string;
  journalTitle?: string;
  journalGratitude?: string;
  journalPrompt?: string;
  journalBody?: string;
  challengeId?: string;
  customChallengeTitle?: string;
  challengeCompleted?: boolean;
  updatedAt: string;
}

export interface UserProfile {
  name: string;
  title: string;
  bio?: string;
  avatar?: string;
  wakeTime?: string;
  sleepTime?: string;
  theme?: 'light' | 'dark';
  kanhaMode?: boolean;
  dailyGoalPercent: number;
  pomodoroMinutes: number;
  companionName: string;
  showMotivationalQuotes: boolean;
}

export interface AppData {
  version: number;
  firstUsedDate?: string; // YYYY-MM-DD
  profile: UserProfile;
  habits: Habit[];
  habitLogs: Record<string, HabitLog>; // keyed by `${date}::${habitId}`
  extraTasks: ExtraTask[];
  reflections: Record<string, DailyReflection>; // keyed by YYYY-MM-DD
}

export type PageId =
  | 'home'
  | 'habits'
  | 'tasks'
  | 'calendar'
  | 'analytics'
  | 'achievements'
  | 'settings';
