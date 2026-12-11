import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useData } from '../contexts/DataContext.tsx';
import { formatReadableDate, shiftDateKey, todayDateKey } from '../lib/i18n.ts';

type ViewMode = 'month' | 'week' | 'day';

export const CalendarPage: React.FC = () => {
  const { language } = useAuth();
  const {
    habits,
    habitLogs,
    tasks,
    goals,
    challenges,
    reviews,
    logHabitProgress,
    toggleTaskComplete,
  } = useData();

  const isAr = language === 'ar';
  const today = todayDateKey();
  const [viewMode, setViewMode] = useState<ViewMode>('month');
  const [cursorDate, setCursorDate] = useState(today);

  const [year, month] = useMemo(() => {
    const [y, m] = cursorDate.split('-').map(Number);
    return [y, m - 1];
  }, [cursorDate]);

  const monthCells = useMemo(() => {
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstDay = new Date(year, month, 1).getDay();
    const cells: Array<{ dateKey: string | null; day: number | null }> = [];
    for (let i = 0; i < firstDay; i++) cells.push({ dateKey: null, day: null });
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        dateKey: `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
        day: d,
      });
    }
    return cells;
  }, [year, month]);

  const weekDates = useMemo(() => {
    const [y, m, d] = cursorDate.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const dayOfWeek = dt.getDay();
    const startKey = shiftDateKey(cursorDate, -dayOfWeek);
    return Array.from({ length: 7 }, (_, i) => shiftDateKey(startKey, i));
  }, [cursorDate]);

  const navigateStep = (dir: -1 | 1) => {
    if (viewMode === 'day') {
      setCursorDate(shiftDateKey(cursorDate, dir));
    } else if (viewMode === 'week') {
      setCursorDate(shiftDateKey(cursorDate, dir * 7));
    } else {
      const next = new Date(year, month + dir, 1);
      setCursorDate(
        `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-01`
      );
    }
  };

  const monthTitle = new Intl.DateTimeFormat(isAr ? 'ar-SA' : 'en-US', {
    year: 'numeric',
    month: 'long',
  }).format(new Date(year, month, 1));

  const dayDetails = useMemo(() => {
    const activeHabits = habits.filter((h) => h.status === 'active');
    const dayTasks = tasks.filter((t) => t.dueDate === cursorDate);
    const dayMilestones = goals.flatMap((g) =>
      (g.milestones || [])
        .filter((m) => m.dueDate === cursorDate)
        .map((m) => ({ goalTitle: g.title, milestone: m }))
    );
    const dayGoalsEnd = goals.filter((g) => g.endDate === cursorDate);
    const dayChallenges = challenges.filter(
      (c) => c.status === 'active' && c.startDate <= cursorDate
    );
    const dayReview = reviews.find((r) => r.date === cursorDate);
    return { activeHabits, dayTasks, dayMilestones, dayGoalsEnd, dayChallenges, dayReview };
  }, [habits, tasks, goals, challenges, reviews, cursorDate]);

  const weekdays = isAr
    ? ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
    : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigateStep(-1)}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            {isAr ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
          <span className="text-sm font-semibold min-w-[140px] text-center">
            {viewMode === 'day' ? formatReadableDate(cursorDate, language) : monthTitle}
          </span>
          <button
            type="button"
            onClick={() => navigateStep(1)}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            {isAr ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setCursorDate(today)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            {isAr ? 'اليوم' : 'Today'}
          </button>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 self-start sm:self-auto">
          {(
            [
              { id: 'month', ar: 'شهري', en: 'Month' },
              { id: 'week', ar: 'أسبوعي', en: 'Week' },
              { id: 'day', ar: 'يومي', en: 'Day' },
            ] as const
          ).map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => setViewMode(v.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                viewMode === v.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {isAr ? v.ar : v.en}
            </button>
          ))}
        </div>
      </div>

      {/* Month View */}
      {viewMode === 'month' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="grid grid-cols-7 gap-2 text-center text-xs font-medium text-slate-500 pb-2">
            {weekdays.map((w) => (
              <div key={w}>{w}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-2">
            {monthCells.map((cell, idx) => {
              if (!cell.dateKey) return <div key={`empty_${idx}`} className="min-h-[82px]" />;
              const dk = cell.dateKey;
              const habitsDone = habitLogs.filter((l) => l.date === dk && l.completed).length;
              const dayTasksCount = tasks.filter((t) => t.dueDate === dk).length;
              const selected = dk === cursorDate;
              return (
                <button
                  key={dk}
                  type="button"
                  onClick={() => setCursorDate(dk)}
                  className={`min-h-[82px] rounded-lg border p-2 text-start flex flex-col justify-between transition-colors cursor-pointer ${
                    selected
                      ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/40'
                      : dk === today
                      ? 'border-amber-400 dark:border-amber-600'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <span className="text-xs font-mono tabular-nums font-semibold">{cell.day}</span>
                  <div className="space-y-0.5 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {habitsDone > 0 && (
                      <div className="text-teal-700 dark:text-teal-400">
                        {habitsDone} {isAr ? 'ع' : 'H'}
                      </div>
                    )}
                    {dayTasksCount > 0 && (
                      <div className="text-blue-600 dark:text-blue-400">
                        {dayTasksCount} {isAr ? 'م' : 'T'}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Week View */}
      {viewMode === 'week' && (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
          {weekDates.map((dk) => {
            const habitsDone = habitLogs.filter((l) => l.date === dk && l.completed).length;
            const dayTasks = tasks.filter((t) => t.dueDate === dk);
            const selected = dk === cursorDate;
            return (
              <button
                key={dk}
                type="button"
                onClick={() => setCursorDate(dk)}
                className={`rounded-xl border p-3 text-start space-y-2 cursor-pointer ${
                  selected
                    ? 'border-teal-600 bg-teal-50/60 dark:bg-teal-950/30'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                }`}
              >
                <div className="text-xs font-mono tabular-nums font-semibold">{dk}</div>
                <div className="text-xs text-teal-700 dark:text-teal-400">
                  {habitsDone} {isAr ? 'عادات منجزة' : 'habits done'}
                </div>
                <div className="space-y-1">
                  {dayTasks.slice(0, 3).map((t) => (
                    <div key={t.id} className="text-[11px] truncate text-slate-600 dark:text-slate-300">
                      • {t.title}
                    </div>
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Selected Day Interactive Panel (Supports editing past dates too!) */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div>
            <h3 className="text-base font-semibold">{formatReadableDate(cursorDate, language)}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isAr
                ? 'يمكنك تعديل سجل العادات والمهام لهذا التاريخ مباشرة'
                : 'You can log or update habits and tasks for this date directly'}
            </p>
          </div>
          {dayDetails.dayReview && (
            <div className="text-xs font-mono tabular-nums text-teal-700 dark:text-teal-400">
              {isAr ? `تقييم اليوم: ${dayDetails.dayReview.rating}/10` : `Review: ${dayDetails.dayReview.rating}/10`}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div>
            <h4 className="text-sm font-semibold mb-2.5">{isAr ? 'العادات' : 'Habits'}</h4>
            {dayDetails.activeHabits.length === 0 ? (
              <p className="text-xs text-slate-500">{isAr ? 'لا توجد عادات نشطة.' : 'No active habits.'}</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {dayDetails.activeHabits.map((h) => {
                  const log = habitLogs.find((l) => l.habitId === h.id && l.date === cursorDate);
                  const done = Boolean(log?.completed);
                  return (
                    <div key={h.id} className="py-2.5 flex items-center justify-between">
                      <span className="text-sm">{h.name}</span>
                      <button
                        type="button"
                        onClick={() => logHabitProgress(h, cursorDate, done ? 0 : h.targetValue)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer"
                      >
                        {done ? (
                          <CheckCircle2 className="w-4 h-4 text-teal-600" />
                        ) : (
                          <Circle className="w-4 h-4 text-slate-400" />
                        )}
                        <span>{done ? (isAr ? 'منجز' : 'Done') : isAr ? 'تسجيل' : 'Log'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <h4 className="text-sm font-semibold mb-2.5">{isAr ? 'المهام والمراحل' : 'Tasks & Milestones'}</h4>
            {dayDetails.dayTasks.length === 0 &&
            dayDetails.dayMilestones.length === 0 &&
            dayDetails.dayGoalsEnd.length === 0 ? (
              <p className="text-xs text-slate-500">
                {isAr ? 'لا توجد مهام أو مراحل مجدولة في هذا اليوم.' : 'No tasks or milestones on this date.'}
              </p>
            ) : (
              <div className="space-y-2">
                {dayDetails.dayTasks.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => toggleTaskComplete(t)}
                    className="w-full flex items-center gap-2.5 text-sm py-1.5 text-start cursor-pointer"
                  >
                    {t.completed ? (
                      <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
                    ) : (
                      <Circle className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                    <span className={t.completed ? 'line-through text-slate-400' : ''}>{t.title}</span>
                  </button>
                ))}
                {dayDetails.dayMilestones.map((item, i) => (
                  <div key={i} className="text-xs text-slate-600 dark:text-slate-300 py-1">
                    {isAr ? 'مرحلة هدف:' : 'Milestone:'} {item.goalTitle} — {item.milestone.title}
                  </div>
                ))}
                {dayDetails.dayGoalsEnd.map((g) => (
                  <div key={g.id} className="text-xs text-teal-700 dark:text-teal-400 py-1">
                    {isAr ? 'موعد إنهاء هدف:' : 'Goal deadline:'} {g.title}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
