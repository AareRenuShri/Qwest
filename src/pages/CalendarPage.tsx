import React, { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { KANHA_IMAGES } from '../data/kanhaAssets';
import {
  formatReadableDate,
  formatShortDate,
  getDayOfWeek,
  getMonthDates,
  getTodayKey,
  getWeekDates,
  parseDeadlineDate,
  toDateKey,
  WEEKDAY_LABELS,
} from '../utils/dateUtils';
import { getDaySummary, getPeriodStats } from '../utils/analytics';
import { TaskItemRow } from '../components/TaskItemRow';
import { CircularProgress } from '../components/Charts';
import { PixelCloud, PixelFlower } from '../components/PixelDecorations';

interface CalendarPageProps {
  onOpenNewExtraTaskForDate: (dateKey: string) => void;
  onOpenNewHabit: () => void;
  onOpenMissedModal: (target: {
    kind: 'habit' | 'extra';
    id: string;
    dateKey: string;
    title: string;
    initialTag?: string;
    initialText?: string;
  }) => void;
}

export function CalendarPage({
  onOpenNewExtraTaskForDate,
  onOpenNewHabit,
  onOpenMissedModal,
}: CalendarPageProps) {
  const { data, setHabitStatus, setExtraTaskStatus } = useApp();
  const kanhaMode = Boolean(data.profile.kanhaMode);
  const today = getTodayKey();
  const [selectedDate, setSelectedDate] = useState(today);
  const [viewYear, setViewYear] = useState(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(() => new Date().getMonth());

  const monthDates = useMemo(() => getMonthDates(viewYear, viewMonth), [viewYear, viewMonth]);
  const firstDow = useMemo(() => getDayOfWeek(monthDates[0]), [monthDates]);
  const selectedSummary = useMemo(
    () => getDaySummary(data, selectedDate),
    [data, selectedDate]
  );
  const weekStats = useMemo(
    () => getPeriodStats(data, getWeekDates(selectedDate)),
    [data, selectedDate]
  );

  const weeklyAndMonthlyHabits = useMemo(
    () =>
      data.habits.filter(
        (h) => !h.archivedAt && (h.frequency === 'weekly' || h.frequency === 'monthly')
      ),
    [data.habits]
  );

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const getCellColor = (pct: number, total: number) => {
    if (total === 0) return 'bg-[#FAF8FD]';
    if (pct >= 80) return 'bg-[#D9EFE3] border-[#A7D7BD]';
    if (pct >= 40) return 'bg-[#F8EDC9] border-[#E5CF8B]';
    if (pct > 0) return 'bg-[#DCD6F7]/70 border-[#C3B8F0]';
    return 'bg-[#F6DCE8]/65 border-[#E6B8CD]';
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Monthly Calendar */}
        <div className="xl:col-span-2 rounded-3xl bg-white border border-[#E7E2F7] p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="font-pixel text-base sm:text-lg text-[#514D60]">{monthLabel}</h1>
              <p className="text-xs text-[#7E7991]">
                Click any date to inspect tasks, completion score &amp; missed reasons
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={prevMonth}
                className="p-2 rounded-xl bg-[#F5F2FC] hover:bg-[#DCD6F7]/60 text-[#514D60]"
                aria-label="Previous month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => {
                  const now = new Date();
                  setViewYear(now.getFullYear());
                  setViewMonth(now.getMonth());
                  setSelectedDate(toDateKey(now));
                }}
                className="px-3 py-1.5 rounded-xl bg-[#F5F2FC] hover:bg-[#DCD6F7]/60 text-xs font-bold text-[#514D60]"
              >
                Today
              </button>
              <button
                onClick={nextMonth}
                className="p-2 rounded-xl bg-[#F5F2FC] hover:bg-[#DCD6F7]/60 text-[#514D60]"
                aria-label="Next month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 mb-2">
            {WEEKDAY_LABELS.map((d) => (
              <div key={d} className="text-center text-[11px] font-bold text-[#7E7991] py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: firstDow }).map((_, i) => (
              <div key={`empty-${i}`} className="h-14 sm:h-16" />
            ))}
            {monthDates.map((dk) => {
              const s = getDaySummary(data, dk);
              const deadlineCount = s.extraTasks.filter(
                (t) => t.status === 'pending' && parseDeadlineDate(t.deadlineDate, t.deadline) === dk
              ).length;
              const isSelected = dk === selectedDate;
              const isToday = dk === today;
              return (
                <button
                  key={dk}
                  onClick={() => setSelectedDate(dk)}
                  className={`h-13 sm:h-16 rounded-2xl border p-1 sm:p-1.5 flex flex-col items-center justify-center sm:items-stretch sm:justify-between text-center sm:text-left transition-all ${getCellColor(
                    s.completionPercent,
                    s.totalCount
                  )} ${isSelected ? 'ring-2 ring-[#8E7CE0] scale-[1.02]' : 'border-transparent hover:border-[#DCD6F7]'}`}
                >
                  <div className="flex flex-col sm:flex-row items-center sm:justify-between w-full gap-0.5">
                    <span
                      className={`text-xs font-extrabold ${
                        isToday
                          ? 'px-1.5 py-0.5 rounded-full bg-[#514D60] text-white text-[10px]'
                          : 'text-[#514D60]'
                      }`}
                    >
                      {Number(dk.slice(8))}
                    </span>
                    {s.totalCount > 0 && (
                      <span className="text-[9px] sm:text-[10px] font-bold text-[#514D60]/80 leading-none">
                        {s.completionPercent}%
                      </span>
                    )}
                  </div>
                  {(s.totalCount > 0 || deadlineCount > 0) && (
                    <div className="flex items-center justify-between gap-1 w-full">
                      {s.totalCount > 0 && (
                        <span className="hidden sm:inline text-[9px] font-semibold text-[#6B667C] truncate">
                          {s.completedCount}/{s.totalCount} done
                        </span>
                      )}
                      {deadlineCount > 0 && (
                        <span className="text-[9px] font-bold text-[#9A4E6E] truncate">
                          {deadlineCount} due
                        </span>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Weekly Strip for Selected Week */}
          <div className="mt-5 pt-4 border-t border-[#F1EEF8] flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B667C]">
            <span>
              Selected Week Completion:{' '}
              <strong className="text-[#514D60]">{weekStats.completionPercent}%</strong> (
              {weekStats.totalCompleted}/{weekStats.totalScheduled} tasks)
            </span>
            <div className="flex items-center gap-3 text-[11px]">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-[#D9EFE3]" /> 80%+
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-[#F8EDC9]" /> 40–79%
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-[#F6DCE8]" /> Missed/0%
              </span>
            </div>
          </div>
        </div>

        {/* Selected Day Inspector */}
        <div className="rounded-3xl bg-white border border-[#E7E2F7] p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-pixel text-sm text-[#514D60]">{formatShortDate(selectedDate)}</h2>
              <p className="text-[11px] text-[#7E7991]">{formatReadableDate(selectedDate)}</p>
            </div>
            <button
              onClick={() => onOpenNewExtraTaskForDate(selectedDate)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#D9EAF7] hover:bg-[#C6E0F4] text-xs font-bold text-[#514D60]"
            >
              <Plus className="w-3.5 h-3.5" /> Add Task
            </button>
          </div>

          <div className="flex items-center gap-4 rounded-2xl bg-[#FAF8FF] p-3 border border-[#ECE8F6]">
            <CircularProgress percent={selectedSummary.completionPercent} size={74} stroke={8} />
            <div className="text-xs space-y-1">
              <div>
                Productivity Score:{' '}
                <strong className="text-[#514D60]">{selectedSummary.productivityScore}/100</strong>
              </div>
              <div className="text-[#6B667C]">
                {selectedSummary.completedCount} completed · {selectedSummary.missedCount} missed ·{' '}
                {selectedSummary.pendingCount} pending
              </div>
            </div>
          </div>

          {selectedSummary.totalCount === 0 ? (
            <div className="text-center py-6">
              {kanhaMode ? (
                <img
                  src={KANHA_IMAGES.lilyPad}
                  alt="Empty day"
                  className="w-24 h-24 object-contain rounded-2xl mx-auto mb-2"
                />
              ) : (
                <CalendarDays className="w-10 h-10 text-[#A8A3BA] mx-auto mb-2" />
              )}
              <p className="text-xs text-[#7E7991]">No tasks scheduled for this date.</p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
              {selectedSummary.habits.map(({ habit, status, log }) => (
                <TaskItemRow
                  key={habit.id}
                  title={habit.name}
                  category={habit.category}
                  priority={habit.priority}
                  status={status}
                  missedReasonTag={log?.missedReasonTag}
                  missedReasonText={log?.missedReasonText}
                  tintColor={habit.color}
                  onComplete={() => setHabitStatus(habit.id, selectedDate, 'completed')}
                  onMarkMissed={() =>
                    onOpenMissedModal({
                      kind: 'habit',
                      id: habit.id,
                      dateKey: selectedDate,
                      title: habit.name,
                      initialTag: log?.missedReasonTag,
                      initialText: log?.missedReasonText,
                    })
                  }
                  onSkip={() => setHabitStatus(habit.id, selectedDate, 'skipped')}
                  onResetPending={() => setHabitStatus(habit.id, selectedDate, 'pending')}
                  onEditReason={() =>
                    onOpenMissedModal({
                      kind: 'habit',
                      id: habit.id,
                      dateKey: selectedDate,
                      title: habit.name,
                      initialTag: log?.missedReasonTag,
                      initialText: log?.missedReasonText,
                    })
                  }
                />
              ))}

              {selectedSummary.extraTasks.map((t) => (
                <TaskItemRow
                  key={t.id}
                  title={t.title}
                  category={t.category}
                  priority={t.priority}
                  status={t.status}
                  badgeText={
                    parseDeadlineDate(t.deadlineDate, t.deadline) === selectedDate
                      ? 'Deadline'
                      : 'Extra'
                  }
                  timeLabel={t.deadline}
                  missedReasonTag={t.missedReasonTag}
                  missedReasonText={t.missedReasonText}
                  tintColor="#D9EAF7"
                  onComplete={() => setExtraTaskStatus(t.id, 'completed')}
                  onMarkMissed={() =>
                    onOpenMissedModal({
                      kind: 'extra',
                      id: t.id,
                      dateKey: t.date,
                      title: t.title,
                      initialTag: t.missedReasonTag,
                      initialText: t.missedReasonText,
                    })
                  }
                  onSkip={() => setExtraTaskStatus(t.id, 'skipped')}
                  onResetPending={() => setExtraTaskStatus(t.id, 'pending')}
                  onEditReason={() =>
                    onOpenMissedModal({
                      kind: 'extra',
                      id: t.id,
                      dateKey: t.date,
                      title: t.title,
                      initialTag: t.missedReasonTag,
                      initialText: t.missedReasonText,
                    })
                  }
                />
              ))}
            </div>
          )}

          {data.reflections[selectedDate]?.note && (
            <div className="rounded-2xl bg-[#FFF9E6] border border-[#F0DF9F] p-3 text-xs text-[#514D60]">
              <strong className="block text-[#7A6121] mb-0.5">Daily Note:</strong>
              {data.reflections[selectedDate].note}
            </div>
          )}
        </div>
      </div>

      {/* Weekly & Monthly Rituals Section inside Calendar */}
      <div className="rounded-3xl bg-white border border-[#E7E2F7] p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            {kanhaMode ? (
              <img
                src={KANHA_IMAGES.garland}
                alt="Rituals"
                className="w-20 h-20 object-contain rounded-2xl shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-2xl bg-[#DCD6F7]/50 flex items-center justify-center shrink-0">
                <Sparkles className="w-6 h-6 text-[#7E6BC4]" />
              </div>
            )}
            <div>
              <h2 className="font-pixel text-lg text-[#514D60]">Weekly &amp; Monthly Rituals</h2>
              <p className="text-xs text-[#7E7991]">
                Self-care, weekly resets, face masks, or monthly goals that appear on their scheduled week/month days.
              </p>
            </div>
          </div>
          <button
            onClick={onOpenNewHabit}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-[#DCD6F7] hover:bg-[#C9C0F2] text-xs font-bold text-[#514D60]"
          >
            <Plus className="w-4 h-4" /> Add Weekly / Monthly Task
          </button>
        </div>

        {weeklyAndMonthlyHabits.length === 0 ? (
          <div className="rounded-2xl bg-[#FAF8FF] border border-dashed border-[#DCD6F7] p-5 text-center text-xs text-[#7E7991]">
            No weekly or monthly tasks yet. Click &ldquo;Add Weekly / Monthly Task&rdquo; to schedule things like a Sunday Face Mask or Monthly Reset!
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {weeklyAndMonthlyHabits.map((h) => (
              <div
                key={h.id}
                className="rounded-2xl border border-[#ECE8F6] p-3.5 bg-[#FFFDF8] flex items-center justify-between gap-3"
                style={{ borderLeftWidth: '5px', borderLeftColor: h.color }}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-bold text-[#514D60] truncate">{h.name}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold capitalize bg-[#D9EAF7] text-[#3F6A8E]">
                      {h.frequency}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#7E7991] mt-0.5">
                    {h.frequency === 'monthly'
                      ? `Every month on Day ${h.monthlyDay ?? 1}`
                      : `Every ${h.daysOfWeek.map((d) => WEEKDAY_LABELS[d]).join(', ')}`}
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#F3F0FA] text-[#6B667C] shrink-0">
                  {h.category}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
