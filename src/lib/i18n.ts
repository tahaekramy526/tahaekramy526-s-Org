import type { Language } from '../types/enjaz.ts';

export function todayDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + deltaDays);
  return todayDateKey(dt);
}

export function formatReadableDate(dateKey: string, lang: Language): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SA' : 'en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(dt);
}

export function formatShortDate(dateKey: string, lang: Language): string {
  if (!dateKey) return '';
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SA' : 'en-US', {
    month: 'short',
    day: 'numeric',
  }).format(dt);
}

export function getGreeting(lang: Language, name: string): string {
  const hour = new Date().getHours();
  if (lang === 'ar') {
    if (hour < 12) return `صباح الخير، ${name}`;
    if (hour < 17) return `طاب يومك، ${name}`;
    return `مساء الخير، ${name}`;
  }
  if (hour < 12) return `Good morning, ${name}`;
  if (hour < 17) return `Good afternoon, ${name}`;
  return `Good evening, ${name}`;
}

export const NAV_LABELS: Record<
  string,
  { ar: string; en: string }
> = {
  dashboard: { ar: 'لوحة التحكم', en: 'Dashboard' },
  habits: { ar: 'العادات', en: 'Habits' },
  tasks: { ar: 'المهام اليومية', en: 'Tasks' },
  goals: { ar: 'الأهداف', en: 'Goals' },
  calendar: { ar: 'التقويم', en: 'Calendar' },
  notifications: { ar: 'التنبيهات والصلاة', en: 'Alerts & Prayer' },
  review: { ar: 'المراجعة اليومية', en: 'Daily Review' },
  notes: { ar: 'الملاحظات', en: 'Notes' },
  challenges: { ar: 'التحديات', en: 'Challenges' },
  gamification: { ar: 'المستوى والشارات', en: 'Levels & Rewards' },
  analytics: { ar: 'الإحصائيات والتقارير', en: 'Analytics & Reports' },
  assistant: { ar: 'مساعد إنجاز الذكي', en: 'AI Assistant' },
  settings: { ar: 'الإعدادات والنسخ', en: 'Settings & Backup' },
  admin: { ar: 'لوحة المدير', en: 'Admin Console' },
};

export const CATEGORY_PRESETS = [
  { id: 'worship', nameAr: 'العبادة', nameEn: 'Worship', color: '#0f766e', icon: 'moon' },
  { id: 'study', nameAr: 'الدراسة', nameEn: 'Study', color: '#2563eb', icon: 'book' },
  { id: 'health', nameAr: 'الصحة', nameEn: 'Health', color: '#16a34a', icon: 'heart' },
  { id: 'sport', nameAr: 'الرياضة', nameEn: 'Fitness', color: '#ea580c', icon: 'dumbbell' },
  { id: 'sleep', nameAr: 'النوم', nameEn: 'Sleep', color: '#4f46e5', icon: 'bed' },
  { id: 'growth', nameAr: 'التطوير الشخصي', nameEn: 'Personal Growth', color: '#9333ea', icon: 'compass' },
  { id: 'work', nameAr: 'العمل', nameEn: 'Work', color: '#0284c7', icon: 'briefcase' },
];
