import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckSquare,
  Compass,
  Home,
  Repeat,
  Settings,
  Sparkles,
  Star,
  Trophy,
} from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { ExtraTask, Habit, PageId } from './types';
import { getLevelNickname, KANHA_IMAGES } from './data/kanhaAssets';
import { HomePage } from './pages/HomePage';
import { HabitsPage } from './pages/HabitsPage';
import { TasksPage } from './pages/TasksPage';
import { CalendarPage } from './pages/CalendarPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { AchievementsPage } from './pages/AchievementsPage';
import { SettingsPage } from './pages/SettingsPage';
import { HabitFormModal } from './components/HabitFormModal';
import { ExtraTaskFormModal } from './components/ExtraTaskFormModal';
import { MissedReasonModal } from './components/MissedReasonModal';
import { JournalModal } from './components/JournalModal';
import { PixelAvatarIcon, PixelCloud, PixelPeacockFeather, PixelSprout, PixelStar } from './components/PixelDecorations';

const NAV_ITEMS: Array<{
  id: PageId;
  label: string;
  mobileLabel?: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'habits', label: 'My Habits', mobileLabel: 'Habits', icon: Repeat },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'achievements', label: 'Achievements', mobileLabel: 'Badges', icon: Trophy },
  { id: 'settings', label: 'Settings', icon: Settings },
];

function normalizeImgPath(path?: string): string {
  if (!path) return '';
  return path.startsWith('/images/') ? path.slice(1) : path;
}

function AppShell() {
  const {
    data,
    gamification,
    addHabit,
    updateHabit,
    addExtraTask,
    updateExtraTask,
    setHabitStatus,
    setExtraTaskStatus,
    updateProfile,
  } = useApp();

  const kanhaMode = Boolean(data.profile.kanhaMode);
  const theme = data.profile.theme === 'dark' ? 'dark' : 'light';
  const isDark = theme === 'dark';
  const [logoTaps, setLogoTaps] = useState(0);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    document.documentElement.classList.remove('peacock');
    document.documentElement.classList.toggle('kanha-mode', kanhaMode);
  }, [isDark, kanhaMode]);

  const handleSecretLogoTap = () => {
    const next = logoTaps + 1;
    if (next >= 5) {
      const nextMode = !kanhaMode;
      updateProfile({
        kanhaMode: nextMode,
        theme,
      });
      setLogoTaps(0);
    } else {
      setLogoTaps(next);
    }
  };

  const [page, setPage] = useState<PageId>('home');

  useEffect(() => {
    const onOpenTasks = () => setPage('tasks');
    window.addEventListener('qwest-open-tasks', onOpenTasks);
    return () => window.removeEventListener('qwest-open-tasks', onOpenTasks);
  }, []);
  const [journalOpen, setJournalOpen] = useState(false);
  const [habitModalOpen, setHabitModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);

  const [extraModalOpen, setExtraModalOpen] = useState(false);
  const [extraDefaultDate, setExtraDefaultDate] = useState<string | undefined>(undefined);
  const [editingExtra, setEditingExtra] = useState<ExtraTask | null>(null);

  const [missedTarget, setMissedTarget] = useState<{
    kind: 'habit' | 'extra';
    id: string;
    dateKey: string;
    title: string;
    initialTag?: string;
    initialText?: string;
  } | null>(null);

  return (
    <div className="min-h-screen bg-[#FFFDF8] text-[#514D60] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-[#EFEBF9] bg-[#FAF8FF] p-4 justify-between gap-3 sticky top-0 h-screen overflow-y-auto">
        <div className="flex flex-col shrink-0">
          <div className="flex items-center gap-3 px-2 mb-3">
            <button
              type="button"
              onClick={handleSecretLogoTap}
              className="w-11 h-11 rounded-2xl bg-[#DCD6F7]/50 p-1 flex items-center justify-center shrink-0 cursor-default focus:outline-none"
              aria-label="App Emblem"
            >
              {kanhaMode && (data.profile.avatar || '').includes('images/') ? (
                <img
                  src={normalizeImgPath(data.profile.avatar) || KANHA_IMAGES.crawlingHappy}
                  alt="Kanha Quest"
                  className="w-9 h-9 object-contain rounded-xl"
                />
              ) : (
                <Sparkles className="w-5 h-5 text-[#6F5BBF]" />
              )}
            </button>
            <div>
              <div className="font-pixel text-base text-[#514D60] leading-tight">
                {kanhaMode ? 'Kanha Quest' : 'Qwest'}
              </div>
              <div className="text-[11px] font-semibold text-[#7E7991] flex items-center gap-1">
                <Compass className="w-3 h-3" /> {data.profile.title || 'Personal Planner'}
              </div>
            </div>
          </div>

          {/* Tiny Level & Nickname badge under Title */}
          <div className="mb-2 px-3 py-2 rounded-2xl bg-white/85 border border-[#E7E2F7]">
            <div className="flex items-center gap-2.5">
              {kanhaMode ? (
                <PixelPeacockFeather className="w-9 h-9" />
              ) : (
                <Star className="w-4 h-4 text-[#E5B84B] shrink-0" />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span>Lvl {gamification.level}</span>
                  <span className="text-[#7E7991]">{gamification.totalXP} XP</span>
                </div>
                <div className="text-[11px] font-bold text-[#2A9D8F] truncate">
                  {getLevelNickname(gamification.level, kanhaMode)}
                </div>
              </div>
            </div>
            <div className="mt-2 h-1.5 rounded-full bg-[#F1EEF9] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#2A9D8F] via-[#56B4D3] to-[#B4A7EE] transition-all duration-500"
                style={{ width: `${gamification.levelProgressPercent}%` }}
              />
            </div>
          </div>

          <nav className="space-y-1 pt-1 shrink-0">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = page === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setPage(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2 rounded-2xl text-sm font-bold transition-all ${
                    active
                      ? 'bg-[#DCD6F7] text-[#514D60] shadow-xs'
                      : 'text-[#7E7991] hover:bg-[#EFEBF9]/70 hover:text-[#514D60]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Bottom Card: Portrait in Kanha Mode only */}
        {kanhaMode && (
          <div className="mt-2 pb-1 shrink-0">
            <div
              className={`rounded-2xl overflow-hidden border-2 shadow-xs ${
                isDark ? 'border-[#2A9D8F]/50' : 'border-[#E9C46A]/65'
              }`}
            >
              <img
                src="images/near_profile.jpg"
                alt="Divine Krishna"
                className="w-full h-auto max-h-[38vh] object-cover object-top block"
              />
            </div>
          </div>
        )}
      </aside>

      {/* Mobile Top Bar */}
      <header className="lg:hidden sticky top-0 z-30 bg-[#FFFDF8]/95 backdrop-blur-xs border-b border-[#EFEBF9] px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleSecretLogoTap}
            className="w-8 h-8 rounded-xl bg-[#DCD6F7]/50 p-0.5 flex items-center justify-center cursor-default focus:outline-none"
            aria-label="App Emblem"
          >
            {kanhaMode && (data.profile.avatar || '').includes('images/') ? (
              <img
                src={normalizeImgPath(data.profile.avatar) || KANHA_IMAGES.crawlingHappy}
                alt="Kanha Quest"
                className="w-7 h-7 object-contain rounded-lg"
              />
            ) : (
              <Sparkles className="w-4 h-4 text-[#6F5BBF]" />
            )}
          </button>
          <span className="font-pixel text-sm text-[#514D60]">
            {kanhaMode ? 'Kanha Quest' : 'Qwest'}
          </span>
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#D9EFE3] text-[11px] font-bold text-[#2B5D4A]">
          {kanhaMode ? (
            <PixelPeacockFeather className="w-5 h-5" />
          ) : (
            <Star className="w-3.5 h-3.5 text-[#E5B84B]" />
          )}{' '}
          Lvl {gamification.level} · {gamification.totalXP} XP
        </span>
      </header>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8 max-w-6xl w-full mx-auto">
        {page === 'home' && (
          <HomePage
            onOpenNewHabit={() => {
              setEditingHabit(null);
              setHabitModalOpen(true);
            }}
            onOpenNewExtraTask={() => {
              setEditingExtra(null);
              setExtraDefaultDate(undefined);
              setExtraModalOpen(true);
            }}
            onOpenMissedModal={(t) => setMissedTarget(t)}
          />
        )}

        {page === 'habits' && (
          <HabitsPage
            onOpenNewHabit={() => {
              setEditingHabit(null);
              setHabitModalOpen(true);
            }}
            onEditHabit={(h) => {
              setEditingHabit(h);
              setHabitModalOpen(true);
            }}
          />
        )}

        {page === 'tasks' && (
          <TasksPage
            onOpenNewExtraTask={() => {
              setEditingExtra(null);
              setExtraDefaultDate(undefined);
              setExtraModalOpen(true);
            }}
            onEditExtraTask={(t) => {
              setEditingExtra(t);
              setExtraModalOpen(true);
            }}
            onOpenMissedModal={(t) => setMissedTarget(t)}
          />
        )}

        {page === 'calendar' && (
          <CalendarPage
            onOpenNewExtraTaskForDate={(dk) => {
              setEditingExtra(null);
              setExtraDefaultDate(dk);
              setExtraModalOpen(true);
            }}
            onOpenNewHabit={() => {
              setEditingHabit(null);
              setHabitModalOpen(true);
            }}
            onOpenMissedModal={(t) => setMissedTarget(t)}
          />
        )}

        {page === 'analytics' && <AnalyticsPage />}
        {page === 'achievements' && <AchievementsPage />}
        {page === 'settings' && <SettingsPage />}
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#FFFDF8]/95 backdrop-blur-xs border-t border-[#EFEBF9] flex justify-around py-1.5 px-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = page === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setPage(item.id)}
              className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl text-[10px] font-bold transition-colors ${
                active ? 'text-[#6E5EC2] bg-[#DCD6F7]/45' : 'text-[#8B869E]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.mobileLabel ?? item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <HabitFormModal
        open={habitModalOpen}
        editingHabit={editingHabit}
        onSave={(habitData) => {
          if (editingHabit) {
            updateHabit(editingHabit.id, habitData);
          } else {
            addHabit(habitData);
          }
        }}
        onClose={() => {
          setHabitModalOpen(false);
          setEditingHabit(null);
        }}
      />

      <ExtraTaskFormModal
        open={extraModalOpen}
        defaultDate={extraDefaultDate}
        editingTask={editingExtra}
        onSave={(taskData) => {
          if (editingExtra) {
            updateExtraTask(editingExtra.id, taskData);
          } else {
            addExtraTask(taskData);
          }
        }}
        onClose={() => {
          setExtraModalOpen(false);
          setEditingExtra(null);
        }}
      />

      <MissedReasonModal
        open={Boolean(missedTarget)}
        taskTitle={missedTarget?.title || ''}
        initialTag={missedTarget?.initialTag}
        initialText={missedTarget?.initialText}
        onSave={(tag, text) => {
          if (!missedTarget) return;
          if (missedTarget.kind === 'habit') {
            setHabitStatus(missedTarget.id, missedTarget.dateKey, 'missed', tag, text);
          } else {
            setExtraTaskStatus(missedTarget.id, 'missed', tag, text);
          }
          setMissedTarget(null);
        }}
        onClose={() => setMissedTarget(null)}
      />

      {/* Floating Bottom-Right Journal Book Button */}
      <button
        type="button"
        onClick={() => setJournalOpen(true)}
        title="Open Journal"
        aria-label="Open Journal"
        className={`fixed bottom-20 lg:bottom-6 right-5 z-40 w-12 h-12 rounded-2xl border shadow-lg flex items-center justify-center transition-all hover:scale-105 active:scale-95 ${
          isDark
            ? 'bg-[#12192B] border-[#C9A962]/50 text-[#E5C16C] shadow-black/50 hover:bg-[#1A243D]'
            : 'bg-[#F8F3FF] border-[#D5C9F2] text-[#6F5BBF] shadow-[#6F5BBF]/15 hover:bg-[#EFE6FD]'
        }`}
      >
        <BookOpen className="w-5 h-5" />
      </button>

      <JournalModal open={journalOpen} onClose={() => setJournalOpen(false)} />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
