import type { NavSection } from '../types/enjaz.ts';

export type DashboardSectionId =
  | 'welcome'
  | 'prayers'
  | 'telemetry'
  | 'daily_work'
  | 'analytics_calendar'
  | 'goals_challenges';

export interface ShortcutDefinition {
  id: NavSection;
  ar: string;
  en: string;
  icon: string;
}

export interface SectionDefinition {
  id: DashboardSectionId;
  ar: string;
  en: string;
  descAr: string;
  descEn: string;
}

export interface DashboardPreferences {
  shortcuts: Array<{ id: NavSection; visible: boolean }>;
  sections: Array<{ id: DashboardSectionId; visible: boolean }>;
}

export const ALL_SHORTCUTS: ShortcutDefinition[] = [
  { id: 'tasks', ar: 'مهمة جديدة', en: 'New Task', icon: 'check-square' },
  { id: 'habits', ar: 'إضافة عادة', en: 'Add Habit', icon: 'repeat' },
  { id: 'goals', ar: 'إضافة هدف', en: 'Add Goal', icon: 'target' },
  { id: 'notes', ar: 'ملاحظة', en: 'Quick Note', icon: 'sticky-note' },
  { id: 'notifications', ar: 'الصلوات والتنبيهات', en: 'Prayer & Alerts', icon: 'bell' },
  { id: 'calendar', ar: 'التقويم', en: 'Calendar', icon: 'calendar' },
  { id: 'review', ar: 'المراجعة اليومية', en: 'Daily Review', icon: 'book-open' },
  { id: 'challenges', ar: 'التحديات', en: 'Challenges', icon: 'flame' },
  { id: 'gamification', ar: 'المستوى والشارات', en: 'Levels & Badges', icon: 'award' },
  { id: 'analytics', ar: 'الإحصائيات', en: 'Analytics', icon: 'bar-chart' },
  { id: 'assistant', ar: 'المساعد الذكي', en: 'AI Assistant', icon: 'bot' },
  { id: 'settings', ar: 'الإعدادات', en: 'Settings', icon: 'settings' },
];

export const ALL_DASHBOARD_SECTIONS: SectionDefinition[] = [
  {
    id: 'welcome',
    ar: 'الترحيب والاختصارات',
    en: 'Welcome & Shortcuts',
    descAr: 'تحية صاحب الحساب والتاريخ وأيقونات الاختصارات والعبارة التحفيزية',
    descEn: 'Greeting, date, quick shortcut icons, and rotating inspiration',
  },
  {
    id: 'prayers',
    ar: 'الصلوات الخمس اليوم',
    en: 'Five Daily Prayers',
    descAr: 'بطاقة متابعة الصلوات الخمس والمواقيت وسلسلة الالتزام',
    descEn: 'Track the five obligatory prayers, schedule, and streak',
  },
  {
    id: 'telemetry',
    ar: 'المؤشرات اليومية',
    en: 'Daily Metrics Strip',
    descAr: 'نسبة الإنجاز وعدد العادات والمهام وسلسلة الاستمرارية',
    descEn: 'Overall progress, habits count, tasks count, and streak',
  },
  {
    id: 'daily_work',
    ar: 'العادات والمهام اليومية',
    en: 'Today’s Habits & Tasks',
    descAr: 'تسجيل التقدم السريع في العادات وقائمة مهام اليوم',
    descEn: 'Quick habit logging and today’s priority tasks',
  },
  {
    id: 'analytics_calendar',
    ar: 'مؤشر 7 أيام والتقويم',
    en: '7-Day Trend & Mini Calendar',
    descAr: 'رسم بياني لمستوى الالتزام الأسبوعي والتقويم المصغّر',
    descEn: '7-day completion chart and interactive monthly calendar',
  },
  {
    id: 'goals_challenges',
    ar: 'الأهداف والتحديات',
    en: 'Goals & Challenges',
    descAr: 'ملخص نسبة تقدم الأهداف النشطة والتحديات الجارية',
    descEn: 'Active goals progress and ongoing challenges summary',
  },
];

const DEFAULT_VISIBLE_SHORTCUTS = new Set<NavSection>(['tasks', 'habits', 'goals', 'notes']);

export function getDefaultDashboardPreferences(): DashboardPreferences {
  return {
    shortcuts: ALL_SHORTCUTS.map((s) => ({
      id: s.id,
      visible: DEFAULT_VISIBLE_SHORTCUTS.has(s.id),
    })),
    sections: ALL_DASHBOARD_SECTIONS.map((sec) => ({
      id: sec.id,
      visible: true,
    })),
  };
}

function getStorageKey(uid: string): string {
  return `enjaz_dashboard_prefs_v1_${uid}`;
}

export function loadDashboardPreferences(uid?: string | null): DashboardPreferences {
  const fallback = getDefaultDashboardPreferences();
  if (!uid || typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(getStorageKey(uid));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<DashboardPreferences>;

    const validShortcutIds = new Set(ALL_SHORTCUTS.map((s) => s.id));
    const savedShortcuts = Array.isArray(parsed.shortcuts)
      ? parsed.shortcuts.filter(
          (item): item is { id: NavSection; visible: boolean } =>
            Boolean(item && validShortcutIds.has(item.id) && typeof item.visible === 'boolean')
        )
      : [];
    const seenShortcuts = new Set(savedShortcuts.map((s) => s.id));
    const mergedShortcuts = [
      ...savedShortcuts,
      ...ALL_SHORTCUTS.filter((s) => !seenShortcuts.has(s.id)).map((s) => ({
        id: s.id,
        visible: false,
      })),
    ];

    const validSectionIds = new Set(ALL_DASHBOARD_SECTIONS.map((s) => s.id));
    const savedSections = Array.isArray(parsed.sections)
      ? parsed.sections.filter(
          (item): item is { id: DashboardSectionId; visible: boolean } =>
            Boolean(item && validSectionIds.has(item.id) && typeof item.visible === 'boolean')
        )
      : [];
    const seenSections = new Set(savedSections.map((s) => s.id));
    const mergedSections = [
      ...savedSections,
      ...ALL_DASHBOARD_SECTIONS.filter((s) => !seenSections.has(s.id)).map((s) => ({
        id: s.id,
        visible: true,
      })),
    ];

    return {
      shortcuts: mergedShortcuts,
      sections: mergedSections,
    };
  } catch {
    return fallback;
  }
}

export function saveDashboardPreferences(uid: string | undefined | null, prefs: DashboardPreferences) {
  if (!uid || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getStorageKey(uid), JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

export function reorderList<T>(list: T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= list.length ||
    toIndex >= list.length
  ) {
    return list;
  }
  const next = [...list];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}
