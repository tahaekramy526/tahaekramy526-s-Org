import type { Habit, Language } from '../types/enjaz.ts';

export const PRAYERS_HABIT_ID = 'fixed_five_prayers';

export type PrayerKey = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export interface PrayerDefinition {
  key: PrayerKey;
  ar: string;
  en: string;
  icon: 'sunrise' | 'sun' | 'cloud-sun' | 'sunset' | 'moon';
}

export const FIVE_PRAYERS: PrayerDefinition[] = [
  { key: 'fajr', ar: 'الفجر', en: 'Fajr', icon: 'sunrise' },
  { key: 'dhuhr', ar: 'الظهر', en: 'Dhuhr', icon: 'sun' },
  { key: 'asr', ar: 'العصر', en: 'Asr', icon: 'cloud-sun' },
  { key: 'maghrib', ar: 'المغرب', en: 'Maghrib', icon: 'sunset' },
  { key: 'isha', ar: 'العشاء', en: 'Isha', icon: 'moon' },
];

export const FIVE_PRAYER_KEYS: PrayerKey[] = FIVE_PRAYERS.map((p) => p.key);

export const DEFAULT_PRAYERS_HABIT: Omit<Habit, 'uid' | 'createdAt' | 'updatedAt'> = {
  id: PRAYERS_HABIT_ID,
  name: 'الصلوات الخمس',
  description: 'متابعة الالتزام اليومي بالصلوات الخمس المفروضة',
  icon: 'moon',
  color: '#0f766e',
  category: 'worship',
  frequencyType: 'daily',
  specificDays: [0, 1, 2, 3, 4, 5, 6],
  weeklyTarget: 7,
  targetValue: 5,
  unit: 'صلاة',
  reminderTime: '',
  status: 'active',
  currentStreak: 0,
  bestStreak: 0,
};

export function isFixedPrayersHabit(habitId?: string | null): boolean {
  return habitId === PRAYERS_HABIT_ID;
}

export function getPrayerHabitTitle(habit: Pick<Habit, 'id' | 'name'>, lang: Language): string {
  if (isFixedPrayersHabit(habit.id)) {
    return lang === 'ar' ? 'الصلوات الخمس' : 'Five Daily Prayers';
  }
  return habit.name;
}

export function getPrayerHabitDescription(
  habit: Pick<Habit, 'id' | 'description'>,
  lang: Language
): string {
  if (isFixedPrayersHabit(habit.id)) {
    return lang === 'ar'
      ? 'متابعة الالتزام اليومي بالصلوات الخمس المفروضة'
      : 'Track your daily commitment across the five obligatory prayers';
  }
  return habit.description;
}

export function getPrayerHabitUnit(habit: Pick<Habit, 'id' | 'unit'>, lang: Language): string {
  if (isFixedPrayersHabit(habit.id)) {
    return lang === 'ar' ? 'صلاة' : 'prayers';
  }
  return habit.unit;
}

export function parsePrayerLogNote(note?: string, fallbackCount = 0): PrayerKey[] {
  if (typeof note === 'string' && note.startsWith('prayers:')) {
    const raw = note
      .slice('prayers:'.length)
      .split(',')
      .map((s) => s.trim())
      .filter((s): s is PrayerKey => FIVE_PRAYER_KEYS.includes(s as PrayerKey));
    const unique = new Set(raw);
    return FIVE_PRAYER_KEYS.filter((k) => unique.has(k));
  }
  const safeCount = Math.min(FIVE_PRAYER_KEYS.length, Math.max(0, Math.round(fallbackCount || 0)));
  return FIVE_PRAYER_KEYS.slice(0, safeCount);
}

export function serializePrayerLogNote(keys: PrayerKey[]): string {
  const unique = new Set(keys);
  const ordered = FIVE_PRAYER_KEYS.filter((k) => unique.has(k));
  return `prayers:${ordered.join(',')}`;
}

export function sortHabitsWithFixedFirst(list: Habit[]): Habit[] {
  return [...list].sort((a, b) => {
    const aFixed = isFixedPrayersHabit(a.id) ? 0 : 1;
    const bFixed = isFixedPrayersHabit(b.id) ? 0 : 1;
    return aFixed - bFixed;
  });
}
