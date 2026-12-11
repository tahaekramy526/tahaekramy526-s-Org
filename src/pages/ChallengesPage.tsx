import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Flame,
  PauseCircle,
  PlayCircle,
  Plus,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useData } from '../contexts/DataContext.tsx';
import { shiftDateKey, todayDateKey } from '../lib/i18n.ts';
import { makeId } from '../services/firestoreService.ts';
import { AppIcon } from '../components/AppIcon.tsx';
import type { Challenge, ChallengeStatus } from '../types/enjaz.ts';

const CHALLENGE_TEMPLATES = [
  { days: 7, icon: 'zap', ar: 'تحدي أسبوع الانضباط (7 أيام)', en: '7-Day Discipline Sprint' },
  { days: 14, icon: 'flame', ar: 'تحدي أسبوعين بلا تسويف (14 يوماً)', en: '14-Day Anti-Procrastination' },
  { days: 30, icon: 'shield', ar: 'تحدي بناء عادة راسخة (30 يوماً)', en: '30-Day Habit Builder' },
  { days: 90, icon: 'trophy', ar: 'تحدي التحول العميق (90 يوماً)', en: '90-Day Deep Transformation' },
];

export const ChallengesPage: React.FC = () => {
  const { language } = useAuth();
  const {
    challenges,
    habits,
    goals,
    upsertChallenge,
    toggleChallengeDate,
    deleteChallenge,
  } = useData();
  const isAr = language === 'ar';
  const today = todayDateKey();

  const [tab, setTab] = useState<'active' | 'completed' | 'all'>('active');
  const [showForm, setShowForm] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [durationDays, setDurationDays] = useState(30);
  const [startDate, setStartDate] = useState(today);
  const [linkedHabitId, setLinkedHabitId] = useState('');
  const [linkedGoalId, setLinkedGoalId] = useState('');

  const openTemplate = (days: number, defaultTitle: string) => {
    setTitle(defaultTitle);
    setDescription('');
    setDurationDays(days);
    setStartDate(today);
    setLinkedHabitId('');
    setLinkedGoalId('');
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await upsertChallenge(
      {
        id: makeId('chl'),
        title: title.trim(),
        description: description.trim(),
        durationDays: Math.min(365, Math.max(1, Number(durationDays) || 7)),
        startDate,
        status: 'active',
        linkedHabitId,
        linkedGoalId,
        completedDates: [],
      },
      true
    );
    setShowForm(false);
  };

  const changeStatus = async (c: Challenge, status: ChallengeStatus) => {
    await upsertChallenge({ ...c, status }, false);
  };

  const filtered = useMemo(() => {
    return challenges.filter((c) => {
      if (tab === 'active') return c.status === 'active' || c.status === 'paused';
      if (tab === 'completed') return c.status === 'completed' || c.status === 'abandoned';
      return true;
    });
  }, [challenges, tab]);

  return (
    <div className="space-y-6">
      {/* Quick Presets */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">
              {isAr ? 'ابدأ تحدياً جاهزاً أو مخصصاً' : 'Start a Preset or Custom Challenge'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isAr
                ? 'تحديات جاهزة لمدة 7، 14، 30، و90 يوماً مع متابعة يومية'
                : 'Ready templates for 7, 14, 30, and 90 days with daily tracking'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => openTemplate(21, '')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isAr ? 'تحدي مخصص' : 'Custom Challenge'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {CHALLENGE_TEMPLATES.map((tpl) => (
            <button
              key={tpl.days}
              type="button"
              onClick={() => openTemplate(tpl.days, isAr ? tpl.ar : tpl.en)}
              className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 text-start hover:border-teal-600 hover:bg-teal-50/40 dark:hover:bg-teal-950/30 transition-colors cursor-pointer flex items-start gap-3"
            >
              <span className="w-9 h-9 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 border border-teal-200/70 dark:border-teal-800/50 flex items-center justify-center shrink-0">
                <AppIcon name={tpl.icon} className="w-4 h-4" strokeWidth={1.85} />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-mono tabular-nums text-teal-700 dark:text-teal-400 font-semibold">
                  {tpl.days} {isAr ? 'يوم' : 'Days'}
                </div>
                <div className="mt-1 text-sm font-medium">{isAr ? tpl.ar : tpl.en}</div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 w-fit">
        {(
          [
            { id: 'active', ar: 'الجارية', en: 'Active' },
            { id: 'completed', ar: 'السجل المنتهي', en: 'Archive' },
            { id: 'all', ar: 'الكل', en: 'All' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              tab === t.id
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {isAr ? t.ar : t.en}
          </button>
        ))}
      </div>

      {/* Challenge Cards */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-500">
          {isAr ? 'لا توجد تحديات في هذا القسم.' : 'No challenges in this view.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filtered.map((c) => {
            const doneCount = c.completedDates.length;
            const remaining = Math.max(0, c.durationDays - doneCount);
            const pct = Math.min(100, Math.round((doneCount / c.durationDays) * 100));
            const todayChecked = c.completedDates.includes(today);
            const isTerminal = c.status === 'completed' || c.status === 'abandoned';
            const linkedHabit = habits.find((h) => h.id === c.linkedHabitId);
            const linkedGoal = goals.find((g) => g.id === c.linkedGoalId);

            return (
              <div
                key={c.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <Flame className="w-3.5 h-3.5 text-amber-500" />
                      <span className="font-mono">{c.durationDays} {isAr ? 'يوم' : 'days'}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {c.status === 'active'
                          ? isAr
                            ? 'نشط'
                            : 'Active'
                          : c.status === 'paused'
                          ? isAr
                            ? 'متوقف مؤقتاً'
                            : 'Paused'
                          : c.status === 'completed'
                          ? isAr
                            ? 'مكتمل'
                            : 'Completed'
                          : isAr
                          ? 'منتهٍ'
                          : 'Ended'}
                      </span>
                    </div>
                    <h3 className="mt-1 text-base font-semibold">{c.title}</h3>
                    {c.description && (
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{c.description}</p>
                    )}
                    {(linkedHabit || linkedGoal) && (
                      <p className="mt-1 text-xs text-teal-700 dark:text-teal-400">
                        {linkedHabit ? `${isAr ? 'عادة:' : 'Habit:'} ${linkedHabit.name} ` : ''}
                        {linkedGoal ? `${isAr ? 'هدف:' : 'Goal:'} ${linkedGoal.title}` : ''}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    {!isTerminal && (
                      <>
                        <button
                          type="button"
                          onClick={() => changeStatus(c, c.status === 'paused' ? 'active' : 'paused')}
                          title={c.status === 'paused' ? (isAr ? 'استئناف' : 'Resume') : isAr ? 'إيقاف مؤقت' : 'Pause'}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          {c.status === 'paused' ? (
                            <PlayCircle className="w-4 h-4 text-teal-600" />
                          ) : (
                            <PauseCircle className="w-4 h-4" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => changeStatus(c, 'abandoned')}
                          title={isAr ? 'إنهاء التحدي' : 'End Challenge'}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 cursor-pointer"
                        >
                          <XCircle className="w-4 h-4" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => deleteChallenge(c.id)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                    <span>
                      {isAr
                        ? `المنجز: ${doneCount} · المتبقي: ${remaining}`
                        : `Done: ${doneCount} · Left: ${remaining}`}
                    </span>
                    <span className="font-semibold text-teal-700 dark:text-teal-400">{pct}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full bg-amber-500 transition-all" style={{ width: `${pct}%` }} />
                  </div>
                </div>

                {/* Day Grid Preview (first 30 slots or compact progress cells) */}
                <div className="flex flex-wrap gap-1.5">
                  {Array.from({ length: Math.min(c.durationDays, 30) }, (_, idx) => {
                    const dk = shiftDateKey(c.startDate, idx);
                    const checked = c.completedDates.includes(dk);
                    return (
                      <button
                        key={dk}
                        type="button"
                        disabled={c.status !== 'active' || dk > today}
                        onClick={() => toggleChallengeDate(c, dk)}
                        title={dk}
                        className={`w-7 h-7 rounded-md text-[11px] font-mono tabular-nums border cursor-pointer disabled:opacity-50 ${
                          checked
                            ? 'bg-teal-700 border-teal-700 text-white'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>

                {c.status === 'active' && (
                  <button
                    type="button"
                    onClick={() => toggleChallengeDate(c, today)}
                    className={`w-full inline-flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-medium cursor-pointer ${
                      todayChecked
                        ? 'bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800'
                        : 'bg-teal-700 text-white hover:bg-teal-800'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {todayChecked
                        ? isAr
                          ? 'تم تسجيل التزام اليوم'
                          : 'Logged Today'
                        : isAr
                        ? 'تسجيل التزام اليوم'
                        : 'Log Today'}
                    </span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create Challenge Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
          >
            <h2 className="text-lg font-semibold">
              {isAr ? 'إنشاء تحدٍ شخصي' : 'New Personal Challenge'}
            </h2>
            <div>
              <label className="block text-xs font-medium mb-1">{isAr ? 'عنوان التحدي' : 'Title'}</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">{isAr ? 'الوصف' : 'Description'}</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">{isAr ? 'المدة (أيام)' : 'Duration (days)'}</label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={durationDays}
                  onChange={(e) => setDurationDays(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">{isAr ? 'تاريخ البداية' : 'Start Date'}</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">{isAr ? 'ربط بعادة' : 'Link Habit'}</label>
                <select
                  value={linkedHabitId}
                  onChange={(e) => setLinkedHabitId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs"
                >
                  <option value="">{isAr ? 'بدون' : 'None'}</option>
                  {habits.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">{isAr ? 'ربط بهدف' : 'Link Goal'}</label>
                <select
                  value={linkedGoalId}
                  onChange={(e) => setLinkedGoalId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs"
                >
                  <option value="">{isAr ? 'بدون' : 'None'}</option>
                  {goals.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs cursor-pointer"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="submit"
                className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white cursor-pointer"
              >
                {isAr ? 'بدء التحدي' : 'Start Challenge'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
