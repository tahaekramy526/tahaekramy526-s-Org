import React, { useState } from 'react';
import { Award, CheckCircle2, Crown, Gift, Lock, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useData } from '../contexts/DataContext.tsx';
import { BADGE_DEFINITIONS, computeLevelFromPoints } from '../lib/gamification.ts';
import { makeId } from '../services/firestoreService.ts';
import { AppIcon } from '../components/AppIcon.tsx';

export const GamificationPage: React.FC = () => {
  const { profile, language } = useAuth();
  const { rewards, pointsLedger, upsertReward, redeemReward, deleteReward } = useData();
  const isAr = language === 'ar';

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [pointsCost, setPointsCost] = useState(100);

  const points = profile?.points ?? 0;
  const levelInfo = computeLevelFromPoints(points);
  const unlockedSet = new Set(profile?.unlockedBadges || []);

  const handleAddReward = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await upsertReward(
      {
        id: makeId('rwd'),
        title: title.trim(),
        description: description.trim(),
        pointsCost: Math.max(10, Number(pointsCost) || 100),
        redeemedCount: 0,
      },
      true
    );
    setTitle('');
    setDescription('');
    setPointsCost(100);
  };

  return (
    <div className="space-y-6">
      {/* Level & Points Banner (Positive & Fair, Zero Guilt) */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <span className="w-12 h-12 rounded-xl bg-teal-50 dark:bg-teal-950/70 text-teal-700 dark:text-teal-400 border border-teal-200 dark:border-teal-800/60 flex items-center justify-center shrink-0">
              <Crown className="w-6 h-6" strokeWidth={1.75} />
            </span>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {isAr ? 'نظام تحفيزي إيجابي وعادل — لا عقوبات عند الغياب' : 'Positive & Fair Progress — Never penalized for missed days'}
              </div>
              <h2 className="mt-1 text-2xl font-bold">
                {isAr
                  ? `المستوى ${levelInfo.level}: ${levelInfo.titleAr}`
                  : `Level ${levelInfo.level}: ${levelInfo.titleEn}`}
              </h2>
            </div>
          </div>
          <div className="text-start md:text-end">
            <div className="text-3xl font-bold font-mono tabular-nums text-teal-700 dark:text-teal-400">
              {points}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {isAr ? 'إجمالي النقاط المتاحة' : 'Available Points'}
            </div>
          </div>
        </div>

        <div className="mt-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            <span>{levelInfo.currentLevelMin} pts</span>
            <span>
              {levelInfo.progressPct}% ({isAr ? `الهدف: ${levelInfo.nextLevelMin}` : `Next: ${levelInfo.nextLevelMin}`})
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-teal-600 transition-all duration-300"
              style={{ width: `${levelInfo.progressPct}%` }}
            />
          </div>
        </div>
      </section>

      {/* Badges */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <h3 className="text-base font-semibold flex items-center gap-2">
          <Award className="w-4 h-4 text-amber-500" />
          <span>{isAr ? 'شارات الإنجاز' : 'Achievement Badges'}</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {BADGE_DEFINITIONS.map((b) => {
            const unlocked = unlockedSet.has(b.id);
            return (
              <div
                key={b.id}
                className={`rounded-xl border p-4 transition-colors flex flex-col justify-between gap-3 ${
                  unlocked
                    ? 'border-teal-500/70 bg-teal-50/50 dark:bg-teal-950/30'
                    : 'border-slate-200 dark:border-slate-800 opacity-70'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`w-10 h-10 rounded-xl flex items-center justify-center border shrink-0 ${
                      unlocked
                        ? 'bg-teal-700 text-white border-teal-700 shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-400 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <AppIcon name={b.icon} className="w-5 h-5" strokeWidth={1.8} />
                  </span>
                  {unlocked ? (
                    <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                  ) : (
                    <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  )}
                </div>
                <div>
                  <div className="text-xs font-semibold">
                    {isAr ? b.titleAr : b.titleEn}
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    {isAr ? b.descAr : b.descEn}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Personal Rewards + Points Ledger */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h3 className="text-base font-semibold flex items-center gap-2">
            <Gift className="w-4 h-4 text-teal-600" />
            <span>{isAr ? 'مكافآتك الشخصية' : 'Personal Rewards'}</span>
          </h3>

          <form onSubmit={handleAddReward} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={isAr ? 'مثال: قهوة مختصة / نزهة' : 'e.g. Coffee break'}
              className="sm:col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
            />
            <input
              type="number"
              min={10}
              value={pointsCost}
              onChange={(e) => setPointsCost(Number(e.target.value))}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-teal-700 px-3 py-2 text-xs font-medium text-white cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isAr ? 'إضافة' : 'Add'}</span>
            </button>
          </form>

          {rewards.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              {isAr ? 'أضف مكافآت تحبها لاستبدالها بنقاط إنجازك.' : 'Add personal rewards to redeem with your points.'}
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {rewards.map((rw) => (
                <div key={rw.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium">{rw.title}</div>
                    <div className="text-xs text-slate-500 font-mono tabular-nums">
                      {rw.pointsCost} {isAr ? 'نقطة' : 'pts'} · {isAr ? `استُبدلت ${rw.redeemedCount} مرة` : `Redeemed ${rw.redeemedCount}x`}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={points < rw.pointsCost}
                      onClick={() => redeemReward(rw)}
                      className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-40 cursor-pointer"
                    >
                      {isAr ? 'استبدال' : 'Redeem'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteReward(rw.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h3 className="text-base font-semibold">
            {isAr ? 'سجل النقاط المكتسبة' : 'Points History'}
          </h3>
          {pointsLedger.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              {isAr ? 'لا توجد حركات نقاط مسجلة بعد.' : 'No points history yet.'}
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto">
              {pointsLedger.slice(0, 40).map((entry) => (
                <div key={entry.id} className="py-2.5 flex items-center justify-between text-xs">
                  <span className="truncate">{entry.reason}</span>
                  <span
                    className={`font-mono tabular-nums font-semibold ${
                      entry.amount >= 0 ? 'text-teal-700 dark:text-teal-400' : 'text-amber-600'
                    }`}
                  >
                    {entry.amount >= 0 ? `+${entry.amount}` : entry.amount}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
