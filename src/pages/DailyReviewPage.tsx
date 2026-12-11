import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Save } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useData } from '../contexts/DataContext.tsx';
import { formatReadableDate, todayDateKey } from '../lib/i18n.ts';

export const DailyReviewPage: React.FC = () => {
  const { language } = useAuth();
  const { reviews, upsertDailyReview } = useData();
  const isAr = language === 'ar';

  const [selectedDate, setSelectedDate] = useState(todayDateKey());
  const [rating, setRating] = useState(8);
  const [achievements, setAchievements] = useState('');
  const [uncompleted, setUncompleted] = useState('');
  const [obstacles, setObstacles] = useState('');
  const [improvements, setImprovements] = useState('');
  const [p1, setP1] = useState('');
  const [p2, setP2] = useState('');
  const [p3, setP3] = useState('');
  const [saving, setSaving] = useState(false);

  const existingReview = useMemo(
    () => reviews.find((r) => r.date === selectedDate),
    [reviews, selectedDate]
  );

  useEffect(() => {
    if (existingReview) {
      setRating(existingReview.rating);
      setAchievements(existingReview.achievements || '');
      setUncompleted(existingReview.uncompleted || '');
      setObstacles(existingReview.obstacles || '');
      setImprovements(existingReview.improvements || '');
      setP1(existingReview.topPriorities?.[0] || '');
      setP2(existingReview.topPriorities?.[1] || '');
      setP3(existingReview.topPriorities?.[2] || '');
    } else {
      setRating(8);
      setAchievements('');
      setUncompleted('');
      setObstacles('');
      setImprovements('');
      setP1('');
      setP2('');
      setP3('');
    }
  }, [existingReview, selectedDate]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await upsertDailyReview({
        id: selectedDate,
        date: selectedDate,
        rating,
        achievements: achievements.trim(),
        uncompleted: uncompleted.trim(),
        obstacles: obstacles.trim(),
        improvements: improvements.trim(),
        topPriorities: [p1, p2, p3].map((x) => x.trim()).filter(Boolean),
      });
    } finally {
      setSaving(false);
    }
  };

  const sortedHistory = useMemo(
    () => [...reviews].sort((a, b) => b.date.localeCompare(a.date)),
    [reviews]
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <form
        onSubmit={handleSave}
        className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div>
            <h2 className="text-base font-semibold">{formatReadableDate(selectedDate, language)}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isAr ? 'مراجعة هادئة ليومك وتجهيز أولويات الغد' : 'Reflect calmly on today and set tomorrow’s focus'}
            </p>
          </div>
          <input
            type="date"
            value={selectedDate}
            max={todayDateKey()}
            onChange={(e) => setSelectedDate(e.target.value || todayDateKey())}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs font-mono"
          />
        </div>

        {/* Rating 1-10 */}
        <div>
          <label className="block text-xs font-medium mb-2">
            {isAr ? `تقييم اليوم: ${rating} / 10` : `Day Rating: ${rating} / 10`}
          </label>
          <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => setRating(num)}
                className={`py-2 rounded-lg text-xs font-mono tabular-nums font-medium border cursor-pointer ${
                  rating === num
                    ? 'bg-teal-700 border-teal-700 text-white'
                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {num}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1">
              {isAr ? 'أهم إنجازات اليوم' : "Today's Key Achievements"}
            </label>
            <textarea
              rows={3}
              value={achievements}
              onChange={(e) => setAchievements(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">
              {isAr ? 'الأشياء التي لم يتم إنجازها' : 'Uncompleted Items'}
            </label>
            <textarea
              rows={3}
              value={uncompleted}
              onChange={(e) => setUncompleted(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">
              {isAr ? 'أسباب العقبات' : 'Obstacles & Causes'}
            </label>
            <textarea
              rows={3}
              value={obstacles}
              onChange={(e) => setObstacles(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">
              {isAr ? 'ما الذي يمكن تحسينه غداً؟' : 'What can be improved tomorrow?'}
            </label>
            <textarea
              rows={3}
              value={improvements}
              onChange={(e) => setImprovements(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-medium">
            {isAr ? 'أهم 3 أولويات لليوم التالي' : 'Top 3 Priorities for Tomorrow'}
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              value={p1}
              onChange={(e) => setP1(e.target.value)}
              placeholder={isAr ? 'الأولوية 1' : 'Priority 1'}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={p2}
              onChange={(e) => setP2(e.target.value)}
              placeholder={isAr ? 'الأولوية 2' : 'Priority 2'}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={p3}
              onChange={(e) => setP3(e.target.value)}
              placeholder={isAr ? 'الأولوية 3' : 'Priority 3'}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? (isAr ? 'جارٍ الحفظ...' : 'Saving...') : isAr ? 'حفظ المراجعة' : 'Save Review'}</span>
          </button>
        </div>
      </form>

      {/* Review Archive */}
      <aside className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-teal-600" />
          <h3 className="text-base font-semibold">
            {isAr ? 'أرشيف المراجعات' : 'Review History'}
          </h3>
        </div>
        {sortedHistory.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">
            {isAr ? 'لم تحفظ أي مراجعة بعد.' : 'No saved reviews yet.'}
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[540px] overflow-y-auto">
            {sortedHistory.map((r) => (
              <button
                key={r.date}
                type="button"
                onClick={() => setSelectedDate(r.date)}
                className={`w-full py-3 px-2 text-start rounded-lg transition-colors cursor-pointer ${
                  r.date === selectedDate
                    ? 'bg-teal-50/70 dark:bg-teal-950/30'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                  <span className="font-semibold">{r.date}</span>
                  <span className="text-teal-700 dark:text-teal-400">{r.rating}/10</span>
                </div>
                {r.achievements && (
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                    {r.achievements}
                  </p>
                )}
              </button>
            ))}
          </div>
        )}
      </aside>
    </div>
  );
};
