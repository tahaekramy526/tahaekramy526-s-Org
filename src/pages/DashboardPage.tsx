import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  CheckSquare,
  Circle,
  Clock,
  Flame,
  Minus,
  Plus,
  Quote,
  RefreshCw,
  Repeat,
  SlidersHorizontal,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useData } from '../contexts/DataContext.tsx';
import { formatReadableDate, shiftDateKey, todayDateKey } from '../lib/i18n.ts';
import { useRotatingQuote } from '../lib/motivations.ts';
import {
  DEFAULT_PRAYERS_HABIT,
  FIVE_PRAYERS,
  PRAYERS_HABIT_ID,
  isFixedPrayersHabit,
  parsePrayerLogNote,
  serializePrayerLogNote,
  type PrayerKey,
} from '../lib/prayerHabit.ts';
import { calculatePrayerTimes } from '../lib/prayerTimes.ts';
import {
  ALL_SHORTCUTS,
  getDefaultDashboardPreferences,
  loadDashboardPreferences,
  saveDashboardPreferences,
  type DashboardPreferences,
  type DashboardSectionId,
} from '../lib/dashboardPrefs.ts';
import { AppIcon } from '../components/AppIcon.tsx';
import { DashboardCustomizeModal } from '../components/DashboardCustomizeModal.tsx';
import type { Habit, NavSection } from '../types/enjaz.ts';

interface DashboardPageProps {
  onNavigate: (sec: NavSection) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigate }) => {
  const { firebaseUser, profile, language } = useAuth();
  const {
    loading,
    habits,
    habitLogs,
    tasks,
    goals,
    challenges,
    logHabitProgress,
    toggleTaskComplete,
  } = useData();

  const isAr = language === 'ar';
  const today = todayDateKey();
  const uid = firebaseUser?.uid || profile?.uid || '';
  const [selectedMiniDate, setSelectedMiniDate] = useState(today);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [dashboardPrefs, setDashboardPrefs] = useState<DashboardPreferences>(() =>
    loadDashboardPreferences(uid)
  );

  useEffect(() => {
    setDashboardPrefs(loadDashboardPreferences(uid));
  }, [uid]);

  const handlePrefsChange = (next: DashboardPreferences) => {
    setDashboardPrefs(next);
    saveDashboardPreferences(uid, next);
  };

  const handlePrefsReset = () => {
    const defaults = getDefaultDashboardPreferences();
    setDashboardPrefs(defaults);
    saveDashboardPreferences(uid, defaults);
  };

  // Dedicated Fixed Five Daily Prayers Habit (always pinned first at the very top)
  const prayersHabit: Habit = useMemo(() => {
    const found = habits.find((h) => isFixedPrayersHabit(h.id));
    if (found) return found;
    return {
      ...DEFAULT_PRAYERS_HABIT,
      id: PRAYERS_HABIT_ID,
      uid: firebaseUser?.uid || profile?.uid || '',
    };
  }, [habits, firebaseUser?.uid, profile?.uid]);

  const prayersLog = useMemo(
    () => habitLogs.find((l) => l.habitId === prayersHabit.id && l.date === today),
    [habitLogs, prayersHabit.id, today]
  );

  const completedPrayers = useMemo(
    () => parsePrayerLogNote(prayersLog?.note, prayersLog?.value ?? 0),
    [prayersLog]
  );

  const prayersDoneCount = completedPrayers.length;
  const prayersPct = Math.round((prayersDoneCount / 5) * 100);

  const dailyPrayerTimes = useMemo(() => {
    if (!profile?.prayerSettings) return null;
    return calculatePrayerTimes(profile.prayerSettings, new Date());
  }, [profile?.prayerSettings]);

  const handleTogglePrayer = (key: PrayerKey) => {
    const nextKeys = completedPrayers.includes(key)
      ? completedPrayers.filter((k) => k !== key)
      : [...completedPrayers, key];
    logHabitProgress(prayersHabit, today, nextKeys.length, serializePrayerLogNote(nextKeys));
  };

  // Active Habits & Today Stats
  const activeHabits = useMemo(
    () => habits.filter((h) => h.status === 'active'),
    [habits]
  );

  const otherActiveHabits = useMemo(
    () => activeHabits.filter((h) => !isFixedPrayersHabit(h.id)),
    [activeHabits]
  );

  const todayHabitStats = useMemo(() => {
    let completed = 0;
    for (const h of activeHabits) {
      const log = habitLogs.find((l) => l.habitId === h.id && l.date === today);
      if (isFixedPrayersHabit(h.id)) {
        const count = parsePrayerLogNote(log?.note, log?.value ?? 0).length;
        if (count >= 5) completed++;
      } else if (log?.completed) {
        completed++;
      }
    }
    return {
      total: activeHabits.length,
      completed,
      remaining: Math.max(0, activeHabits.length - completed),
    };
  }, [activeHabits, habitLogs, today]);

  // Today Tasks (incomplete high-priority first, completed last)
  const todayTasks = useMemo(() => {
    const priorityRank: Record<string, number> = { high: 0, medium: 1, low: 2 };
    return tasks
      .filter((t) => t.dueDate === today || (!t.dueDate && !t.completed))
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return (priorityRank[a.priority] ?? 2) - (priorityRank[b.priority] ?? 2);
      });
  }, [tasks, today]);

  const todayTaskStats = useMemo(() => {
    const completed = todayTasks.filter((t) => t.completed).length;
    return {
      total: todayTasks.length,
      completed,
      remaining: Math.max(0, todayTasks.length - completed),
    };
  }, [todayTasks]);

  const overallDailyPct = useMemo(() => {
    const total = todayHabitStats.total + todayTaskStats.total;
    if (total === 0) return 0;
    return Math.round(((todayHabitStats.completed + todayTaskStats.completed) / total) * 100);
  }, [todayHabitStats, todayTaskStats]);

  const rotatingQuote = useRotatingQuote(language, 18000, overallDailyPct);

  // 7-day completion trend
  const chartData = useMemo(() => {
    const days: Array<{ label: string; score: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const dk = shiftDateKey(today, -i);
      const hTotal = activeHabits.length;
      const hDone = activeHabits.filter((h) =>
        habitLogs.some((l) => l.habitId === h.id && l.date === dk && l.completed)
      ).length;
      const dayTasks = tasks.filter((t) => t.dueDate === dk);
      const tDone = dayTasks.filter((t) => t.completed).length;
      const totalItems = hTotal + dayTasks.length;
      const pct = totalItems > 0 ? Math.round(((hDone + tDone) / totalItems) * 100) : 0;
      days.push({
        label: dk.slice(5),
        score: pct,
      });
    }
    return days;
  }, [today, activeHabits, habitLogs, tasks]);

  // Mini Calendar
  const miniCalendar = useMemo(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstWeekday = new Date(year, month, 1).getDay();
    const cells: Array<{ dateKey: string | null; day: number | null; active: boolean }> = [];
    for (let i = 0; i < firstWeekday; i++) {
      cells.push({ dateKey: null, day: null, active: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dk = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const hasLog =
        habitLogs.some((l) => l.date === dk && l.completed) ||
        tasks.some((t) => t.dueDate === dk && t.completed);
      cells.push({ dateKey: dk, day: d, active: hasLog });
    }
    return cells;
  }, [habitLogs, tasks]);

  const activeGoals = useMemo(
    () => goals.filter((g) => g.status === 'active'),
    [goals]
  );

  const activeChallenges = useMemo(
    () => challenges.filter((c) => c.status === 'active'),
    [challenges]
  );

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-24 rounded-2xl bg-slate-200 dark:bg-slate-800" />
        <div className="h-44 rounded-2xl bg-slate-200 dark:bg-slate-800" />
        <div className="h-28 rounded-2xl bg-slate-200 dark:bg-slate-800" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-72 rounded-2xl bg-slate-200 dark:bg-slate-800" />
          <div className="h-72 rounded-2xl bg-slate-200 dark:bg-slate-800" />
        </div>
      </div>
    );
  }

  const ownerName = (profile?.displayName || '').trim();
  const welcomeTitle = ownerName
    ? isAr
      ? `مرحباً، ${ownerName}`
      : `Welcome, ${ownerName}`
    : isAr
    ? 'مرحباً بك'
    : 'Welcome';

  const visibleShortcuts = dashboardPrefs.shortcuts.filter((s) => s.visible);
  const isWelcomeVisible = dashboardPrefs.sections.some(
    (sec) => sec.id === 'welcome' && sec.visible
  );

  const renderSection = (sectionId: DashboardSectionId): React.ReactNode => {
    switch (sectionId) {
      case 'welcome':
        return (
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div className="space-y-1">
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 text-balance">
                  {welcomeTitle}
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  {formatReadableDate(today, language)}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {visibleShortcuts.map((item, idx) => {
                  const def = ALL_SHORTCUTS.find((s) => s.id === item.id);
                  if (!def) return null;
                  const isPrimary = idx === 0;
                  return (
                    <button
                      key={def.id}
                      type="button"
                      onClick={() => onNavigate(def.id)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isPrimary
                          ? 'bg-teal-700 text-white hover:bg-teal-800'
                          : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <AppIcon name={def.icon} className="w-3.5 h-3.5" strokeWidth={1.85} />
                      <span>{isAr ? def.ar : def.en}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setCustomizeOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-teal-600 hover:text-teal-700 dark:hover:text-teal-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>{isAr ? 'تخصيص الأيقونات' : 'Customize'}</span>
                </button>
              </div>
            </div>

            <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
              <div className="flex items-start sm:items-center gap-2 text-slate-600 dark:text-slate-300">
                <Quote className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5 sm:mt-0" />
                <span className="leading-relaxed">
                  «{rotatingQuote.text}»
                  <span className="mx-1.5 text-slate-400" aria-hidden="true">·</span>
                  <span className="text-slate-400 dark:text-slate-500">{rotatingQuote.source}</span>
                </span>
              </div>
              <button
                type="button"
                onClick={rotatingQuote.nextQuote}
                className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-400 hover:underline self-start sm:self-auto whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>{isAr ? 'عبارة أخرى' : 'Another quote'}</span>
              </button>
            </div>
          </section>
        );

      case 'prayers':
        return (
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <span className="w-11 h-11 rounded-xl bg-teal-50 dark:bg-teal-950/70 text-teal-700 dark:text-teal-300 border border-teal-200/80 dark:border-teal-800/70 flex items-center justify-center shrink-0">
              <AppIcon name="moon" className="w-5 h-5" strokeWidth={1.85} />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  {isAr ? 'الصلوات الخمس اليوم' : 'Today’s Five Daily Prayers'}
                </h2>
                <span className="text-xs font-mono tabular-nums text-teal-700 dark:text-teal-400 font-semibold">
                  {prayersDoneCount} / 5 ({prayersPct}%)
                </span>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                  <Flame className="w-3.5 h-3.5 text-amber-500" />
                  {isAr
                    ? `سلسلة ${prayersHabit.currentStreak} يوم`
                    : `${prayersHabit.currentStreak}d streak`}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {isAr
                    ? `الأفضل ${prayersHabit.bestStreak}`
                    : `Best ${prayersHabit.bestStreak}`}
                </span>
                {dailyPrayerTimes && profile?.prayerSettings?.cityLabel ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{profile.prayerSettings.cityLabel}</span>
                  </>
                ) : null}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {!dailyPrayerTimes && (
              <button
                type="button"
                onClick={() => onNavigate('notifications')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-teal-700 dark:hover:text-teal-400 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{isAr ? 'ضبط المواقيت' : 'Set Prayer Times'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('habits')}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap cursor-pointer"
            >
              <span>{isAr ? 'سجل الشهر' : 'Monthly Log'}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Continuous Prayer Completion Bar */}
        <div className="mt-4 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-teal-600 transition-all duration-300"
            style={{ width: `${prayersPct}%` }}
          />
        </div>

        {/* Interactive 5-Prayer Track */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {FIVE_PRAYERS.map((prayer) => {
            const done = completedPrayers.includes(prayer.key);
            const prayerTime = dailyPrayerTimes ? dailyPrayerTimes[prayer.key] : '';
            const isNext = dailyPrayerTimes?.nextPrayer === prayer.key && !done;

            return (
              <button
                key={prayer.key}
                type="button"
                onClick={() => handleTogglePrayer(prayer.key)}
                aria-pressed={done}
                className={`group relative flex items-center justify-between gap-2.5 rounded-xl border px-3.5 py-3 text-start transition-all duration-150 active:scale-[0.98] cursor-pointer ${
                  done
                    ? 'bg-teal-700 border-teal-700 text-white'
                    : isNext
                    ? 'bg-teal-50/70 dark:bg-teal-950/35 border-teal-400/80 dark:border-teal-700 text-slate-900 dark:text-slate-100 hover:bg-teal-50 dark:hover:bg-teal-950/50'
                    : 'bg-slate-50/70 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-100/70 dark:hover:bg-slate-800/60'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                      done
                        ? 'bg-white/15 text-white'
                        : isNext
                        ? 'bg-teal-100 dark:bg-teal-900/60 text-teal-700 dark:text-teal-300'
                        : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border border-slate-200/80 dark:border-slate-800'
                    }`}
                  >
                    <AppIcon name={prayer.icon} className="w-4 h-4" strokeWidth={1.85} />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">
                      {isAr ? prayer.ar : prayer.en}
                    </div>
                    <div
                      className={`text-[11px] font-mono tabular-nums truncate ${
                        done
                          ? 'text-teal-100'
                          : isNext
                          ? 'text-teal-700 dark:text-teal-300 font-medium'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {prayerTime
                        ? isNext
                          ? `${prayerTime} · ${isAr ? 'القادمة' : 'Next'}`
                          : prayerTime
                        : done
                        ? isAr
                          ? 'أُدّيت'
                          : 'Prayed'
                        : isAr
                        ? 'تسجيل'
                        : 'Mark'}
                    </div>
                  </div>
                </div>

                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border transition-colors ${
                    done
                      ? 'bg-white text-teal-700 border-white'
                      : 'border-slate-300 dark:border-slate-600 text-transparent group-hover:border-teal-500'
                  }`}
                >
                  <Check className="w-3 h-3" strokeWidth={2.75} />
                </span>
              </button>
            );
          })}
        </div>
      </section>
        );

      case 'telemetry':
        return (
      <section className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-200 dark:bg-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px">
        <div className="bg-white dark:bg-slate-900 p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {isAr ? 'الإنجاز اليومي العام' : 'Daily Progress'}
            </span>
            <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" strokeWidth={1.85} />
          </div>
          <div className="mt-2.5 flex items-baseline justify-between">
            <span className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-teal-700 dark:text-teal-400">
              {overallDailyPct}%
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {todayHabitStats.completed + todayTaskStats.completed} / {todayHabitStats.total + todayTaskStats.total}
            </span>
          </div>
          <div className="mt-3 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-teal-600 transition-all duration-300"
              style={{ width: `${overallDailyPct}%` }}
            />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {isAr ? 'العادات المكتملة' : 'Habits Completed'}
            </span>
            <Repeat className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" strokeWidth={1.85} />
          </div>
          <div className="mt-2.5 flex items-baseline justify-between">
            <span className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {todayHabitStats.completed}
              <span className="text-base font-normal text-slate-400">/{todayHabitStats.total}</span>
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {isAr ? `متبقٍ ${todayHabitStats.remaining} لليوم` : `${todayHabitStats.remaining} remaining today`}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {isAr ? 'مهام اليوم' : 'Today’s Tasks'}
            </span>
            <CheckSquare className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" strokeWidth={1.85} />
          </div>
          <div className="mt-2.5 flex items-baseline justify-between">
            <span className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {todayTaskStats.completed}
              <span className="text-base font-normal text-slate-400">/{todayTaskStats.total}</span>
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {isAr ? `متبقٍ ${todayTaskStats.remaining} مهام` : `${todayTaskStats.remaining} remaining`}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {isAr ? 'سلسلة الالتزام' : 'Consistency Streak'}
            </span>
            <Flame className="w-4 h-4 text-amber-500 shrink-0" strokeWidth={1.85} />
          </div>
          <div className="mt-2.5 flex items-baseline justify-between">
            <span className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
              {profile?.currentStreak ?? 0}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {isAr ? `المستوى ${profile?.level ?? 1}` : `Lv. ${profile?.level ?? 1}`}
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {isAr ? `أفضل سلسلة: ${profile?.bestStreak ?? 0} يوم` : `Best streak: ${profile?.bestStreak ?? 0} days`}
          </p>
        </div>
      </section>
        );

      case 'daily_work':
        return (
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Other Active Habits */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {isAr ? 'عاداتك اليومية الأخرى' : 'Other Daily Habits'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isAr ? 'تحديث مباشر لتقدم عاداتك بجانب الصلوات' : 'Quick progress updates alongside your prayers'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('habits')}
              className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isAr ? 'كل العادات' : 'All Habits'}
            </button>
          </div>

          {otherActiveHabits.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-8 text-center">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {isAr
                  ? 'يمكنك إضافة عادات يومية أخرى كالقراءة أو شرب الماء أو الرياضة.'
                  : 'Add additional daily habits like reading, hydration, or exercise.'}
              </p>
              <button
                type="button"
                onClick={() => onNavigate('habits')}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isAr ? 'إضافة عادة جديدة' : 'Add New Habit'}</span>
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {otherActiveHabits.slice(0, 5).map((h) => {
                const log = habitLogs.find((l) => l.habitId === h.id && l.date === today);
                const val = log?.value ?? 0;
                const done = Boolean(log?.completed);
                const pct = Math.min(100, Math.round((val / h.targetValue) * 100));

                return (
                  <div key={h.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span
                        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border"
                        style={{
                          backgroundColor: `${h.color || '#0f766e'}15`,
                          borderColor: `${h.color || '#0f766e'}35`,
                          color: h.color || '#0f766e',
                        }}
                      >
                        <AppIcon name={h.icon || 'check'} className="w-4 h-4" strokeWidth={1.85} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {h.name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums flex items-center gap-1.5">
                          <span>
                            {val} / {h.targetValue} {h.unit}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{pct}%</span>
                          <span aria-hidden="true">·</span>
                          <span>{isAr ? `${h.currentStreak} يوم` : `${h.currentStreak}d`}</span>
                        </div>
                      </div>
                    </div>

                    {h.targetValue > 1 ? (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          aria-label={isAr ? 'إنقاص' : 'Decrease'}
                          onClick={() => logHabitProgress(h, today, Math.max(0, val - 1))}
                          className="w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            logHabitProgress(h, today, done ? 0 : Math.min(h.targetValue, val + 1))
                          }
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                            done
                              ? 'bg-teal-700 text-white'
                              : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          {done ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{isAr ? 'مكتمل' : 'Done'}</span>
                            </>
                          ) : (
                            <span>+1</span>
                          )}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => logHabitProgress(h, today, done ? 0 : 1)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          done
                            ? 'bg-teal-700 text-white'
                            : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        {done ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Circle className="w-3.5 h-3.5" />}
                        <span>{done ? (isAr ? 'مكتمل' : 'Done') : isAr ? 'إنجاز' : 'Complete'}</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Today's Tasks */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {isAr ? 'أولويات ومهام اليوم' : 'Today’s Priority Tasks'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isAr ? 'مرتبة تلقائياً حسب الأولوية وحالة الإنجاز' : 'Automatically sorted by priority and status'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('tasks')}
              className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isAr ? 'كل المهام' : 'All Tasks'}
            </button>
          </div>

          {todayTasks.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-8 text-center">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {isAr ? 'لا توجد مهام مجدولة لليوم حالياً.' : 'No tasks scheduled for today.'}
              </p>
              <button
                type="button"
                onClick={() => onNavigate('tasks')}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isAr ? 'إضافة مهمة' : 'Add Task'}</span>
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {todayTasks.slice(0, 6).map((t) => (
                <div key={t.id} className="py-3 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => toggleTaskComplete(t)}
                    className="flex items-center gap-3 min-w-0 flex-1 text-start cursor-pointer group"
                  >
                    {t.completed ? (
                      <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
                    ) : (
                      <Circle className="w-4 h-4 text-slate-400 group-hover:text-teal-600 transition-colors shrink-0" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-sm font-medium truncate ${
                          t.completed
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {t.title}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        <span
                          className={
                            t.priority === 'high' && !t.completed
                              ? 'text-rose-600 dark:text-rose-400 font-medium'
                              : t.priority === 'medium' && !t.completed
                              ? 'text-amber-600 dark:text-amber-400'
                              : ''
                          }
                        >
                          {t.priority === 'high'
                            ? isAr
                              ? 'أولوية عالية'
                              : 'High priority'
                            : t.priority === 'medium'
                            ? isAr
                              ? 'أولوية متوسطة'
                              : 'Medium priority'
                            : isAr
                            ? 'أولوية منخفضة'
                            : 'Low priority'}
                        </span>
                        {t.dueTime && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">{t.dueTime}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
        );

      case 'analytics_calendar':
        return (
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {isAr ? 'مؤشر الالتزام خلال آخر 7 أيام' : '7-Day Completion Trend'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isAr ? 'نسبة الإنجاز اليومية للصلوات والعادات والمهام' : 'Daily rate across prayers, habits, and tasks'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{isAr ? 'التقارير الكاملة' : 'Full Analytics'}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="h-60 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="enjazScore" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0f766e" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#0f766e" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="score"
                  stroke="#0f766e"
                  strokeWidth={2}
                  fill="url(#enjazScore)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Mini Calendar */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {isAr ? 'التقويم المصغّر' : 'Mini Calendar'}
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isAr ? 'فتح التقويم' : 'Open Calendar'}
              </button>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-slate-400 mb-2">
              {(isAr ? ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'] : ['S', 'M', 'T', 'W', 'T', 'F', 'S']).map((d, i) => (
                <div key={i}>{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {miniCalendar.map((cell, idx) =>
                cell.dateKey ? (
                  <button
                    key={cell.dateKey}
                    type="button"
                    onClick={() => setSelectedMiniDate(cell.dateKey!)}
                    className={`h-8 rounded-lg text-xs font-mono tabular-nums flex items-center justify-center transition-colors cursor-pointer ${
                      cell.dateKey === selectedMiniDate
                        ? 'bg-teal-700 text-white font-semibold'
                        : cell.dateKey === today
                        ? 'border border-teal-600 text-teal-700 dark:text-teal-400'
                        : cell.active
                        ? 'bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {cell.day}
                  </button>
                ) : (
                  <div key={`empty_${idx}`} className="h-8" />
                )
              )}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between gap-2">
            <span className="font-mono tabular-nums">{selectedMiniDate}</span>
            <span className="font-mono tabular-nums">
              {habitLogs.filter((l) => l.date === selectedMiniDate && l.completed).length}{' '}
              {isAr ? 'عادات' : 'habits'}
              {' · '}
              {tasks.filter((t) => t.dueDate === selectedMiniDate && t.completed).length}{' '}
              {isAr ? 'مهام' : 'tasks'}
            </span>
          </div>
        </div>
      </section>
        );

      case 'goals_challenges':
        return (
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {isAr ? 'الأهداف النشطة' : 'Active Goals'}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('goals')}
              className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isAr ? 'إدارة الأهداف' : 'Manage Goals'}
            </button>
          </div>
          {activeGoals.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
              {isAr ? 'لم تُضف أهدافاً نشطة بعد.' : 'No active goals yet.'}
            </p>
          ) : (
            <div className="space-y-3.5">
              {activeGoals.slice(0, 4).map((g) => (
                <div key={g.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="font-medium text-slate-800 dark:text-slate-200 truncate">{g.title}</span>
                    <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 shrink-0">
                      {g.progress}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full bg-teal-600 transition-all duration-300" style={{ width: `${g.progress}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {isAr ? 'التحديات الجارية' : 'Active Challenges'}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('challenges')}
              className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isAr ? 'عرض التحديات' : 'View Challenges'}
            </button>
          </div>
          {activeChallenges.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
              {isAr ? 'لا توجد تحديات نشطة حالياً.' : 'No active challenges right now.'}
            </p>
          ) : (
            <div className="space-y-3.5">
              {activeChallenges.slice(0, 4).map((c) => {
                const pct = Math.min(100, Math.round((c.completedDates.length / c.durationDays) * 100));
                return (
                  <div key={c.id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="font-medium text-slate-800 dark:text-slate-200 truncate">{c.title}</span>
                      <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 shrink-0">
                        {c.completedDates.length} / {c.durationDays} {isAr ? 'يوم' : 'd'}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div className="h-full bg-amber-500 transition-all duration-300" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
        );
    }
  };

  return (
    <div className="space-y-6">
      {!isWelcomeVisible && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setCustomizeOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-teal-600 hover:text-teal-700 dark:hover:text-teal-400 transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{isAr ? 'تخصيص لوحة التحكم' : 'Customize Dashboard'}</span>
          </button>
        </div>
      )}

      {dashboardPrefs.sections
        .filter((sec) => sec.visible)
        .map((sec) => (
          <React.Fragment key={sec.id}>{renderSection(sec.id)}</React.Fragment>
        ))}

      <DashboardCustomizeModal
        open={customizeOpen}
        language={language}
        prefs={dashboardPrefs}
        onChange={handlePrefsChange}
        onReset={handlePrefsReset}
        onClose={() => setCustomizeOpen(false)}
      />
    </div>
  );
};
