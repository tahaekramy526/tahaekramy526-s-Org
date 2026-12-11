import React, { useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  CheckCircle2,
  Flame,
  Printer,
  Target,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useData } from '../contexts/DataContext.tsx';
import { formatReadableDate, shiftDateKey, todayDateKey } from '../lib/i18n.ts';

type Period = 'daily' | 'weekly' | 'monthly' | 'yearly';

export const AnalyticsPage: React.FC = () => {
  const { profile, language } = useAuth();
  const { habits, habitLogs, tasks, goals, reviews } = useData();
  const [period, setPeriod] = useState<Period>('weekly');
  const isAr = language === 'ar';
  const today = todayDateKey();

  const activeHabits = useMemo(
    () => habits.filter((h) => h.status !== 'archived'),
    [habits]
  );

  const windowDays = period === 'daily' ? 1 : period === 'weekly' ? 7 : period === 'monthly' ? 30 : 365;

  const metrics = useMemo(() => {
    const computeRange = (endOffsetDays: number, spanDays: number) => {
      const dateKeys: string[] = [];
      for (let i = spanDays - 1; i >= 0; i--) {
        dateKeys.push(shiftDateKey(today, endOffsetDays - i));
      }
      const dateSet = new Set(dateKeys);

      const totalHabitSlots = activeHabits.length * spanDays;
      const completedHabitLogs = habitLogs.filter(
        (l) => dateSet.has(l.date) && l.completed
      ).length;
      const habitRate =
        totalHabitSlots > 0
          ? Math.min(100, Math.round((completedHabitLogs / totalHabitSlots) * 100))
          : 0;

      const periodTasks = tasks.filter(
        (t) =>
          (t.dueDate && dateSet.has(t.dueDate)) ||
          (t.completedAt && dateSet.has(t.completedAt.slice(0, 10)))
      );
      const completedTasks = periodTasks.filter((t) => t.completed).length;
      const taskRate =
        periodTasks.length > 0
          ? Math.round((completedTasks / periodTasks.length) * 100)
          : 0;

      const periodReviews = reviews.filter((r) => dateSet.has(r.date));
      const avgRating =
        periodReviews.length > 0
          ? Number(
              (
                periodReviews.reduce((acc, r) => acc + r.rating, 0) /
                periodReviews.length
              ).toFixed(1)
            )
          : 0;

      return {
        dateKeys,
        dateSet,
        habitRate,
        completedHabitLogs,
        totalHabitSlots,
        taskRate,
        completedTasks,
        totalTasks: periodTasks.length,
        avgRating,
        reviewCount: periodReviews.length,
      };
    };

    const current = computeRange(0, windowDays);
    const previous = computeRange(-windowDays, windowDays);

    return {
      current,
      previous,
      habitDelta: current.habitRate - previous.habitRate,
      taskDelta: current.taskRate - previous.taskRate,
    };
  }, [activeHabits.length, habitLogs, reviews, tasks, today, windowDays]);

  // Chart series adapted to period granularity
  const chartSeries = useMemo(() => {
    if (period === 'daily') {
      return [
        {
          label: isAr ? 'اليوم' : 'Today',
          habitsPct: metrics.current.habitRate,
          tasksPct: metrics.current.taskRate,
        },
        {
          label: isAr ? 'الأمس' : 'Yesterday',
          habitsPct: metrics.previous.habitRate,
          tasksPct: metrics.previous.taskRate,
        },
      ];
    }

    if (period === 'weekly' || period === 'monthly') {
      const bucketSize = period === 'weekly' ? 1 : 5;
      const out: Array<{ label: string; habitsPct: number; tasksPct: number }> = [];
      const keys = metrics.current.dateKeys;
      for (let i = 0; i < keys.length; i += bucketSize) {
        const chunk = keys.slice(i, i + bucketSize);
        const chunkSet = new Set(chunk);
        const hSlots = activeHabits.length * chunk.length;
        const hDone = habitLogs.filter((l) => chunkSet.has(l.date) && l.completed).length;
        const tPeriod = tasks.filter((t) => t.dueDate && chunkSet.has(t.dueDate));
        const tDone = tPeriod.filter((t) => t.completed).length;

        out.push({
          label: chunk.length === 1 ? chunk[0].slice(5) : `${chunk[0].slice(5)}..${chunk[chunk.length - 1].slice(5)}`,
          habitsPct: hSlots > 0 ? Math.min(100, Math.round((hDone / hSlots) * 100)) : 0,
          tasksPct: tPeriod.length > 0 ? Math.round((tDone / tPeriod.length) * 100) : 0,
        });
      }
      return out;
    }

    // Yearly: 12 months backwards
    const out: Array<{ label: string; habitsPct: number; tasksPct: number }> = [];
    const now = new Date();
    for (let mOffset = 11; mOffset >= 0; mOffset--) {
      const d = new Date(now.getFullYear(), now.getMonth() - mOffset, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const daysInMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
      const hSlots = activeHabits.length * daysInMonth;
      const hDone = habitLogs.filter((l) => l.date.startsWith(ym) && l.completed).length;
      const tPeriod = tasks.filter((t) => t.dueDate?.startsWith(ym));
      const tDone = tPeriod.filter((t) => t.completed).length;
      out.push({
        label: ym,
        habitsPct: hSlots > 0 ? Math.min(100, Math.round((hDone / hSlots) * 100)) : 0,
        tasksPct: tPeriod.length > 0 ? Math.round((tDone / tPeriod.length) * 100) : 0,
      });
    }
    return out;
  }, [activeHabits.length, habitLogs, isAr, metrics, period, tasks]);

  // Rank habits within current period
  const habitRankings = useMemo(() => {
    return activeHabits
      .map((h) => {
        const count = habitLogs.filter(
          (l) => l.habitId === h.id && metrics.current.dateSet.has(l.date) && l.completed
        ).length;
        const rate = Math.min(100, Math.round((count / windowDays) * 100));
        return { habit: h, count, rate };
      })
      .sort((a, b) => b.rate - a.rate);
  }, [activeHabits, habitLogs, metrics.current.dateSet, windowDays]);

  const bestHabits = habitRankings.slice(0, 4);
  const needsFocusHabits = [...habitRankings]
    .reverse()
    .filter((item) => item.rate < 80)
    .slice(0, 4);

  const avgGoalProgress = useMemo(() => {
    if (goals.length === 0) return 0;
    return Math.round(goals.reduce((s, g) => s + g.progress, 0) / goals.length);
  }, [goals]);

  const completedGoalsCount = useMemo(
    () => goals.filter((g) => g.status === 'completed').length,
    [goals]
  );

  const periodLabels: Record<Period, { ar: string; en: string }> = {
    daily: { ar: 'يومي', en: 'Daily' },
    weekly: { ar: 'أسبوعي', en: 'Weekly' },
    monthly: { ar: 'شهري', en: 'Monthly' },
    yearly: { ar: 'سنوي', en: 'Yearly' },
  };

  const renderDelta = (delta: number) => {
    if (delta === 0) {
      return (
        <span className="text-xs text-slate-400 font-mono tabular-nums">
          0% {isAr ? 'عن السابق' : 'vs prev'}
        </span>
      );
    }
    const positive = delta > 0;
    return (
      <span
        className={`inline-flex items-center gap-1 text-xs font-mono tabular-nums ${
          positive ? 'text-teal-700 dark:text-teal-400' : 'text-amber-600 dark:text-amber-400'
        }`}
      >
        {positive ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
        <span>
          {positive ? '+' : ''}
          {delta}% {isAr ? 'عن الفترة السابقة' : 'vs prev period'}
        </span>
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header + Period Switcher + Print Report */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 no-print">
        <div>
          <h1 className="text-xl font-bold">{isAr ? 'الإحصائيات والتقارير' : 'Analytics & Reports'}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isAr
              ? 'قياس دقيق للالتزام والمهام والأهداف مع مقارنة بالفترات السابقة وتصدير التقارير'
              : 'Track habit adherence, task completion, goal growth, and printable reports'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1">
            {(['daily', 'weekly', 'monthly', 'yearly'] as Period[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  period === p
                    ? 'bg-teal-700 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {isAr ? periodLabels[p].ar : periodLabels[p].en}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{isAr ? 'طباعة / حفظ PDF' : 'Print / PDF Report'}</span>
          </button>
        </div>
      </div>

      {/* Print Report Header (Visible on Print) */}
      <div className="hidden print:block border-b border-slate-300 pb-4 mb-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">{isAr ? 'تقرير إنجاز الشخصي' : 'Enjaz Personal Report'}</h1>
            <p className="text-sm text-slate-600">
              {profile?.displayName} · {isAr ? periodLabels[period].ar : periodLabels[period].en}
            </p>
          </div>
          <div className="text-sm text-slate-600">{formatReadableDate(today, language)}</div>
        </div>
      </div>

      {/* KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{isAr ? 'نسبة الالتزام بالعادات' : 'Habit Adherence'}</span>
            <span className="w-8 h-8 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 border border-teal-200/60 dark:border-teal-800/50 flex items-center justify-center shrink-0">
              <Flame className="w-4 h-4" strokeWidth={1.85} />
            </span>
          </div>
          <div className="mt-2 text-3xl font-bold font-mono tabular-nums text-teal-700 dark:text-teal-400">
            {metrics.current.habitRate}%
          </div>
          <div className="mt-2">{renderDelta(metrics.habitDelta)}</div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{isAr ? 'نسبة إنجاز المهام' : 'Task Completion'}</span>
            <span className="w-8 h-8 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-400 border border-sky-200/60 dark:border-sky-800/50 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4" strokeWidth={1.85} />
            </span>
          </div>
          <div className="mt-2 text-3xl font-bold font-mono tabular-nums">
            {metrics.current.taskRate}%
          </div>
          <div className="mt-2 flex items-center justify-between gap-2">
            {renderDelta(metrics.taskDelta)}
            <span className="text-xs text-slate-400 font-mono tabular-nums">
              {metrics.current.completedTasks}/{metrics.current.totalTasks}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{isAr ? 'متوسط تقدم الأهداف' : 'Goals Progress'}</span>
            <span className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-800/50 flex items-center justify-center shrink-0">
              <Target className="w-4 h-4" strokeWidth={1.85} />
            </span>
          </div>
          <div className="mt-2 text-3xl font-bold font-mono tabular-nums">
            {avgGoalProgress}%
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {isAr
              ? `أهداف محققة: ${completedGoalsCount} من ${goals.length}`
              : `${completedGoalsCount} of ${goals.length} completed`}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{isAr ? 'تقييم المراجعة اليومية' : 'Daily Review Avg'}</span>
            <span className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border border-amber-200/60 dark:border-amber-800/50 flex items-center justify-center shrink-0">
              <Award className="w-4 h-4" strokeWidth={1.85} />
            </span>
          </div>
          <div className="mt-2 text-3xl font-bold font-mono tabular-nums">
            {metrics.current.avgRating || '—'}
            <span className="text-sm font-normal text-slate-400">/10</span>
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {isAr
              ? `مراجعات مسجلة: ${metrics.current.reviewCount} · أطول سلسلة: ${profile?.bestStreak ?? 0}`
              : `${metrics.current.reviewCount} reviews · Best streak: ${profile?.bestStreak ?? 0}d`}
          </div>
        </div>
      </section>

      {/* Main Comparative Chart */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-teal-600" />
            <h2 className="text-base font-semibold">
              {isAr
                ? `مؤشر الالتزام والإنجاز (${periodLabels[period].ar})`
                : `Adherence & Completion (${periodLabels[period].en})`}
            </h2>
          </div>
        </div>
        <div className="h-72 w-full" dir="ltr">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartSeries}>
              <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
              <Tooltip />
              <Legend />
              <Bar
                dataKey="habitsPct"
                name={isAr ? 'العادات %' : 'Habits %'}
                fill="#0f766e"
                radius={[4, 4, 0, 0]}
              />
              <Bar
                dataKey="tasksPct"
                name={isAr ? 'المهام %' : 'Tasks %'}
                fill="#0284c7"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Best & Needs Support Habits */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-base font-semibold mb-4">
            {isAr ? 'أفضل العادات التزاماً' : 'Most Consistent Habits'}
          </h2>
          {bestHabits.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {isAr ? 'أضف عادات وسجّل التقدم لعرض الترتيب.' : 'Add habits and log progress to see rankings.'}
            </p>
          ) : (
            <div className="space-y-3">
              {bestHabits.map((item) => (
                <div key={item.habit.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium truncate">{item.habit.name}</span>
                    <span className="font-mono tabular-nums text-xs text-teal-700 dark:text-teal-400">
                      {item.rate}% ({item.count}/{windowDays})
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full bg-teal-600" style={{ width: `${item.rate}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-base font-semibold mb-4">
            {isAr ? 'عادات تحتاج تحسيناً ودعماً' : 'Habits Needing Support'}
          </h2>
          {needsFocusHabits.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {activeHabits.length === 0
                ? isAr
                  ? 'لا توجد عادات مسجلة بعد.'
                  : 'No habits recorded yet.'
                : isAr
                ? 'أداء ممتاز! جميع عاداتك فوق 80% في هذه الفترة.'
                : 'Great consistency! All active habits are at 80%+ in this period.'}
            </p>
          ) : (
            <div className="space-y-3">
              {needsFocusHabits.map((item) => (
                <div key={item.habit.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium truncate">{item.habit.name}</span>
                    <span className="font-mono tabular-nums text-xs text-amber-600 dark:text-amber-400">
                      {item.rate}% ({item.count}/{windowDays})
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full bg-amber-500" style={{ width: `${item.rate}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Goals Progress Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h2 className="text-base font-semibold mb-4">
          {isAr ? 'ملخص تطور الأهداف' : 'Goals Progress Summary'}
        </h2>
        {goals.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {isAr ? 'لا توجد أهداف مضافة حالياً.' : 'No goals added yet.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-start">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-3 text-start font-medium">{isAr ? 'الهدف' : 'Goal'}</th>
                  <th className="py-2.5 px-3 text-start font-medium">{isAr ? 'المدى' : 'Horizon'}</th>
                  <th className="py-2.5 px-3 text-start font-medium">{isAr ? 'الحالة' : 'Status'}</th>
                  <th className="py-2.5 px-3 text-start font-medium">{isAr ? 'المراحل' : 'Milestones'}</th>
                  <th className="py-2.5 px-3 text-start font-medium">{isAr ? 'الإنجاز' : 'Progress'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {goals.map((g) => (
                  <tr key={g.id}>
                    <td className="py-2.5 px-3 font-medium">{g.title}</td>
                    <td className="py-2.5 px-3 text-xs text-slate-500">
                      {g.horizon === 'short'
                        ? isAr ? 'قصير المدى' : 'Short'
                        : g.horizon === 'medium'
                        ? isAr ? 'متوسط المدى' : 'Medium'
                        : isAr ? 'طويل المدى' : 'Long'}
                    </td>
                    <td className="py-2.5 px-3 text-xs">
                      {g.status === 'completed'
                        ? isAr ? 'مكتمل' : 'Completed'
                        : g.status === 'paused'
                        ? isAr ? 'متوقف مؤقتاً' : 'Paused'
                        : g.status === 'cancelled'
                        ? isAr ? 'ملغى' : 'Cancelled'
                        : isAr ? 'نشط' : 'Active'}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-xs">
                      {g.milestones.filter((m) => m.completed).length}/{g.milestones.length}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums font-semibold text-teal-700 dark:text-teal-400">
                      {g.progress}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
