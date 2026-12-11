import React from 'react';
import { Check } from 'lucide-react';
import { FIVE_PRAYERS, type PrayerKey } from '../lib/prayerHabit.ts';
import type { Language } from '../types/enjaz.ts';
import { AppIcon } from './AppIcon.tsx';

interface PrayersChecklistProps {
  completedKeys: PrayerKey[];
  language: Language;
  onTogglePrayer: (key: PrayerKey) => void;
  compact?: boolean;
}

export const PrayersChecklist: React.FC<PrayersChecklistProps> = ({
  completedKeys,
  language,
  onTogglePrayer,
  compact = false,
}) => {
  const isAr = language === 'ar';

  return (
    <div className={compact ? 'grid grid-cols-5 gap-1.5 w-full' : 'grid grid-cols-5 gap-2 w-full'}>
      {FIVE_PRAYERS.map((prayer) => {
        const done = completedKeys.includes(prayer.key);
        return (
          <button
            key={prayer.key}
            type="button"
            onClick={() => onTogglePrayer(prayer.key)}
            aria-pressed={done}
            className={`group flex flex-col items-center justify-center rounded-lg border transition-colors cursor-pointer ${
              compact ? 'py-1.5 px-1 gap-1' : 'py-2 px-1.5 gap-1.5'
            } ${
              done
                ? 'bg-teal-700 border-teal-700 text-white'
                : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 text-slate-600 dark:text-slate-300 hover:border-teal-500/60 hover:bg-teal-50/50 dark:hover:bg-teal-950/30'
            }`}
          >
            <div className="flex items-center justify-center gap-1">
              <AppIcon
                name={prayer.icon}
                className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'}
                strokeWidth={1.85}
              />
              {done && <Check className="w-3 h-3 shrink-0" strokeWidth={2.5} />}
            </div>
            <span className={`font-medium truncate max-w-full ${compact ? 'text-[10px]' : 'text-[11px]'}`}>
              {isAr ? prayer.ar : prayer.en}
            </span>
          </button>
        );
      })}
    </div>
  );
};
