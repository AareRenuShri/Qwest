import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  AppData,
  DailyReflection,
  ExtraTask,
  Habit,
  HabitLog,
  MoodType,
  TaskStatus,
  UserProfile,
} from '../types';
import {
  createStarterHabits,
  DEFAULT_DATA,
  loadAppData,
  saveAppData,
} from '../utils/storage';
import { calculateGamification, GamificationStats } from '../utils/analytics';
import { getTodayKey } from '../utils/dateUtils';
import { fetchCloudAppData, saveCloudAppData, supabase } from '../utils/supabase';

interface AppContextValue {
  data: AppData;
  gamification: GamificationStats;
  addHabit: (habit: Omit<Habit, 'id' | 'createdAt'>) => void;
  updateHabit: (id: string, updates: Partial<Habit>) => void;
  archiveHabit: (id: string) => void;
  setHabitStatus: (
    habitId: string,
    dateKey: string,
    status: TaskStatus,
    missedReasonTag?: string,
    missedReasonText?: string
  ) => void;
  addExtraTask: (task: Omit<ExtraTask, 'id' | 'status' | 'createdAt' | 'updatedAt'>) => void;
  updateExtraTask: (id: string, updates: Partial<ExtraTask>) => void;
  deleteExtraTask: (id: string) => void;
  setExtraTaskStatus: (
    id: string,
    status: TaskStatus,
    missedReasonTag?: string,
    missedReasonText?: string
  ) => void;
  updateReflection: (
    dateKey: string,
    updates: Partial<
      Pick<
        DailyReflection,
        | 'mood'
        | 'note'
        | 'journalTitle'
        | 'journalGratitude'
        | 'journalPrompt'
        | 'journalBody'
        | 'challengeCompleted'
        | 'challengeId'
        | 'customChallengeTitle'
      >
    >
  ) => void;
  updateProfile: (updates: Partial<UserProfile>) => void;
  loadStarterPack: () => void;
  restoreData: (newData: AppData) => void;
  resetAllData: () => void;
  user: User | null;
  authLoading: boolean;
  syncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  syncError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  syncNow: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppData>(() => loadAppData());
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const [syncError, setSyncError] = useState<string | null>(null);
  const skipNextCloudSaveRef = useRef(false);
  const dataRef = useRef(data);
  dataRef.current = data;

  useEffect(() => {
    saveAppData(data);
  }, [data]);

  // Sync pending deadlines to the macOS desktop note widget (when running inside Qwest.app)
  useEffect(() => {
    const priorityRank: Record<string, number> = { high: 0, medium: 1, low: 2 };
    const resolveDeadlineDate = (t: ExtraTask): string => {
      if (t.deadlineDate && /^\d{4}-\d{2}-\d{2}$/.test(t.deadlineDate)) return t.deadlineDate;
      if (t.deadline && /^\d{4}-\d{2}-\d{2}$/.test(t.deadline)) return t.deadline;
      return t.date;
    };

    const pendingDeadlines = data.extraTasks
      .filter((t) => t.status === 'pending' && Boolean(t.deadlineDate || t.deadline))
      .map((t) => ({
        id: t.id,
        title: t.title,
        date: resolveDeadlineDate(t),
        priority: t.priority,
        category: t.category,
      }))
      .sort((a, b) => {
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        return (priorityRank[a.priority] ?? 3) - (priorityRank[b.priority] ?? 3);
      });

    try {
      const wk = (
        window as unknown as {
          webkit?: {
            messageHandlers?: {
              qwestDeadlines?: { postMessage: (msg: unknown) => void };
            };
          };
        }
      ).webkit;
      wk?.messageHandlers?.qwestDeadlines?.postMessage(pendingDeadlines);
    } catch {
      // Ignore outside WKWebView
    }
  }, [data.extraTasks]);

  // Listen for Supabase Auth session & load/hydrate cloud data on sign-in
  useEffect(() => {
    let mounted = true;

    const hydrateForUser = async (signedInUser: User) => {
      setSyncStatus('syncing');
      setSyncError(null);
      try {
        const cloudData = await fetchCloudAppData(signedInUser.id);
        if (!mounted) return;
        if (cloudData) {
          skipNextCloudSaveRef.current = true;
          setData(cloudData);
        } else {
          await saveCloudAppData(signedInUser.id, dataRef.current);
        }
        if (mounted) setSyncStatus('synced');
      } catch (err) {
        if (!mounted) return;
        setSyncStatus('error');
        setSyncError(err instanceof Error ? err.message : 'Cloud sync failed');
      }
    };

    supabase.auth.getSession().then(({ data: sessionData }) => {
      if (!mounted) return;
      const sessionUser = sessionData.session?.user ?? null;
      setUser(sessionUser);
      setAuthLoading(false);
      if (sessionUser) {
        void hydrateForUser(sessionUser);
      }
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      setAuthLoading(false);
      if (nextUser) {
        void hydrateForUser(nextUser);
      } else {
        setSyncStatus('idle');
        setSyncError(null);
      }
    });

    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  // Debounced auto-save to Supabase whenever data changes while signed in
  useEffect(() => {
    if (!user) return;
    if (skipNextCloudSaveRef.current) {
      skipNextCloudSaveRef.current = false;
      return;
    }

    setSyncStatus('syncing');
    const timer = window.setTimeout(async () => {
      try {
        await saveCloudAppData(user.id, data);
        setSyncStatus('synced');
        setSyncError(null);
      } catch (err) {
        setSyncStatus('error');
        setSyncError(err instanceof Error ? err.message : 'Cloud sync failed');
      }
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [data, user]);

  const signInWithGoogle = async () => {
    const redirectTo = `${window.location.origin}${window.location.pathname}`;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo },
    });
    if (error) {
      setSyncStatus('error');
      setSyncError(error.message);
    }
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setSyncStatus('idle');
    setSyncError(null);
  };

  const syncNow = async () => {
    if (!user) return;
    setSyncStatus('syncing');
    setSyncError(null);
    try {
      await saveCloudAppData(user.id, dataRef.current);
      setSyncStatus('synced');
    } catch (err) {
      setSyncStatus('error');
      setSyncError(err instanceof Error ? err.message : 'Cloud sync failed');
    }
  };

  const gamification = useMemo(() => calculateGamification(data), [data]);

  const addHabit = (habit: Omit<Habit, 'id' | 'createdAt'>) => {
    const newHabit: Habit = {
      ...habit,
      id: `hab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: getTodayKey(),
    };
    setData((prev) => ({ ...prev, habits: [...prev.habits, newHabit] }));
  };

  const updateHabit = (id: string, updates: Partial<Habit>) => {
    setData((prev) => ({
      ...prev,
      habits: prev.habits.map((h) => (h.id === id ? { ...h, ...updates } : h)),
    }));
  };

  const archiveHabit = (id: string) => {
    const today = getTodayKey();
    setData((prev) => ({
      ...prev,
      habits: prev.habits.map((h) => (h.id === id ? { ...h, archivedAt: today } : h)),
    }));
  };

  const setHabitStatus = (
    habitId: string,
    dateKey: string,
    status: TaskStatus,
    missedReasonTag?: string,
    missedReasonText?: string
  ) => {
    setData((prev) => {
      const habit = prev.habits.find((h) => h.id === habitId);
      const logKey = `${dateKey}::${habitId}`;
      const existing = prev.habitLogs[logKey];

      if (status === 'pending' && !missedReasonTag && !missedReasonText) {
        const nextLogs = { ...prev.habitLogs };
        delete nextLogs[logKey];
        return { ...prev, habitLogs: nextLogs };
      }

      const log: HabitLog = {
        id: logKey,
        habitId,
        date: dateKey,
        status,
        missedReasonTag: status === 'missed' ? missedReasonTag : undefined,
        missedReasonText: status === 'missed' ? missedReasonText : undefined,
        updatedAt: new Date().toISOString(),
        habitNameSnapshot: habit?.name ?? existing?.habitNameSnapshot ?? 'Habit',
        categorySnapshot: habit?.category ?? existing?.categorySnapshot ?? 'Other',
        prioritySnapshot: habit?.priority ?? existing?.prioritySnapshot ?? 'medium',
      };

      return {
        ...prev,
        habitLogs: {
          ...prev.habitLogs,
          [logKey]: log,
        },
      };
    });
  };

  const addExtraTask = (task: Omit<ExtraTask, 'id' | 'status' | 'createdAt' | 'updatedAt'>) => {
    const now = new Date().toISOString();
    const newTask: ExtraTask = {
      ...task,
      id: `ext-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    };
    setData((prev) => ({ ...prev, extraTasks: [...prev.extraTasks, newTask] }));
  };

  const updateExtraTask = (id: string, updates: Partial<ExtraTask>) => {
    setData((prev) => ({
      ...prev,
      extraTasks: prev.extraTasks.map((t) =>
        t.id === id ? { ...t, ...updates, updatedAt: new Date().toISOString() } : t
      ),
    }));
  };

  const deleteExtraTask = (id: string) => {
    setData((prev) => ({
      ...prev,
      extraTasks: prev.extraTasks.filter((t) => t.id !== id),
    }));
  };

  const setExtraTaskStatus = (
    id: string,
    status: TaskStatus,
    missedReasonTag?: string,
    missedReasonText?: string
  ) => {
    setData((prev) => ({
      ...prev,
      extraTasks: prev.extraTasks.map((t) =>
        t.id === id
          ? {
              ...t,
              status,
              missedReasonTag: status === 'missed' ? missedReasonTag : undefined,
              missedReasonText: status === 'missed' ? missedReasonText : undefined,
              updatedAt: new Date().toISOString(),
            }
          : t
      ),
    }));
  };

  const updateReflection = (
    dateKey: string,
    updates: Partial<
      Pick<
        DailyReflection,
        | 'mood'
        | 'note'
        | 'journalTitle'
        | 'journalGratitude'
        | 'journalPrompt'
        | 'journalBody'
        | 'challengeCompleted'
        | 'challengeId'
        | 'customChallengeTitle'
      >
    >
  ) => {
    setData((prev) => {
      const existing = prev.reflections[dateKey] ?? {
        date: dateKey,
        note: '',
        updatedAt: new Date().toISOString(),
      };
      return {
        ...prev,
        reflections: {
          ...prev.reflections,
          [dateKey]: {
            ...existing,
            ...updates,
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
  };

  const updateProfile = (updates: Partial<UserProfile>) => {
    setData((prev) => ({ ...prev, profile: { ...prev.profile, ...updates } }));
  };

  const loadStarterPack = () => {
    setData((prev) => {
      const existingNames = new Set(prev.habits.map((h) => h.name.toLowerCase()));
      const starters = createStarterHabits().filter(
        (s) => !existingNames.has(s.name.toLowerCase())
      );
      return { ...prev, habits: [...prev.habits, ...starters] };
    });
  };

  const restoreData = (newData: AppData) => {
    setData(newData);
  };

  const resetAllData = () => {
    setData(DEFAULT_DATA);
  };

  return (
    <AppContext.Provider
      value={{
        data,
        gamification,
        addHabit,
        updateHabit,
        archiveHabit,
        setHabitStatus,
        addExtraTask,
        updateExtraTask,
        deleteExtraTask,
        setExtraTaskStatus,
        updateReflection,
        updateProfile,
        loadStarterPack,
        restoreData,
        resetAllData,
        user,
        authLoading,
        syncStatus,
        syncError,
        signInWithGoogle,
        signOut,
        syncNow,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
