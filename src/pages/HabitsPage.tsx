import React, { useMemo, useState } from 'react';
import {
  Archive,
  Calendar,
  CheckCircle2,
  Edit3,
  Flame,
  Minus,
  PauseCircle,
  PlayCircle,
  Plus,
  Tag,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useData } from '../contexts/DataContext.tsx';
import { shiftDateKey, todayDateKey } from '../lib/i18n.ts';
import { makeId } from '../services/firestoreService.ts';
import {
  FIVE_PRAYER_KEYS,
  getPrayerHabitDescription,
  getPrayerHabitTitle,
  getPrayerHabitUnit,
  isFixedPrayersHabit,
  parsePrayerLogNote,
  serializePrayerLogNote,
  sortHabitsWithFixedFirst,
  type PrayerKey,
} from '../lib/prayerHabit.ts';
import { AppIcon, HABIT_ICON_OPTIONS } from '../components/AppIcon.tsx';
import { PrayersChecklist } from '../components/PrayersChecklist.tsx';
import type { Habit, HabitFrequencyType, HabitStatus } from '../types/enjaz.ts';

const HABIT_COLORS = ['#0f766e', '#2563eb', '#16a34a', '#ea580c', '#4f46e5', '#9333ea', '#dc2626'];
const HABIT_ICONS = HABIT_ICON_OPTIONS.map((o) => o.id);

export const HabitsPage: React.FC = () => {
  const { language } = useAuth();
  const {
    habits,
    habitLogs,
    categories,
    upsertHabit,
    deleteHabit,
    logHabitProgress,
    upsertCategory,
    deleteCategory,
  } = useData();

  const isAr = language === 'ar';
  const [selectedDate, setSelectedDate] = useState(todayDateKey());
  const [statusFilter, setStatusFilter] = useState<HabitStatus | 'all'>('active');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [showForm, setShowForm] = useState(false);
  const [showCategoriesModal, setShowCategoriesModal] = useState(false);
  const [calendarHabit, setCalendarHabit] = useState<Habit | null>(null);

  // Habit Form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(categories[0]?.id || 'worship');
  const [color, setColor] = useState(HABIT_COLORS[0]);
  const [icon, setIcon] = useState(HABIT_ICONS[0]);
  const [frequencyType, setFrequencyType] = useState<HabitFrequencyType>('daily');
  const [specificDays, setSpecificDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [weeklyTarget, setWeeklyTarget] = useState(4);
  const [targetValue, setTargetValue] = useState(1);
  const [unit, setUnit] = useState('');
  const [reminderTime, setReminderTime] = useState('');

  // Category Form state
  const [newCatAr, setNewCatAr] = useState('');
  const [newCatEn, setNewCatEn] = useState('');
  const [newCatColor, setNewCatColor] = useState('#0f766e');
  const [newCatIcon, setNewCatIcon] = useState('tag');

  const openCreate = () => {
    setEditingId(null);
    setName('');
    setDescription('');
    setCategory(categories[0]?.id || 'worship');
    setColor(HABIT_COLORS[0]);
    setIcon(HABIT_ICONS[0]);
    setFrequencyType('daily');
    setSpecificDays([0, 1, 2, 3, 4, 5, 6]);
    setWeeklyTarget(4);
    setTargetValue(1);
    setUnit('');
    setReminderTime('');
    setShowForm(true);
  };

  const openEdit = (h: Habit) => {
    setEditingId(h.id);
    setName(h.name);
    setDescription(h.description);
    setCategory(h.category);
    setColor(h.color || HABIT_COLORS[0]);
    setIcon(h.icon || HABIT_ICONS[0]);
    setFrequencyType(h.frequencyType);
    setSpecificDays(h.specificDays || [0, 1, 2, 3, 4, 5, 6]);
    setWeeklyTarget(h.weeklyTarget || 3);
    setTargetValue(h.targetValue || 1);
    setUnit(h.unit || '');
    setReminderTime(h.reminderTime || '');
    setShowForm(true);
  };

  const handleSaveHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    const editingFixed = isFixedPrayersHabit(editingId);
    if (!editingFixed && !name.trim()) return;
    const existing = editingId ? habits.find((h) => h.id === editingId) : null;
    await upsertHabit(
      {
        id: editingId || makeId('hab'),
        name: editingFixed ? 'الصلوات الخمس' : name.trim(),
        description: description.trim(),
        icon,
        color,
        category: editingFixed ? 'worship' : category,
        frequencyType: editingFixed ? 'daily' : frequencyType,
        specificDays: editingFixed ? [0, 1, 2, 3, 4, 5, 6] : specificDays,
        weeklyTarget: editingFixed ? 7 : weeklyTarget,
        targetValue: editingFixed ? 5 : Math.max(1, Number(targetValue) || 1),
        unit: editingFixed ? 'صلاة' : unit.trim(),
        reminderTime,
        status: editingFixed ? 'active' : existing?.status || 'active',
        currentStreak: existing?.currentStreak || 0,
        bestStreak: existing?.bestStreak || 0,
      },
      !editingId
    );
    setShowForm(false);
  };

  const handleStatusChange = async (h: Habit, status: HabitStatus) => {
    await upsertHabit({ ...h, status }, false);
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatAr.trim() && !newCatEn.trim()) return;
    await upsertCategory(
      {
        id: makeId('cat'),
        nameAr: (newCatAr || newCatEn).trim(),
        nameEn: (newCatEn || newCatAr).trim(),
        color: newCatColor,
        icon: newCatIcon || 'tag',
        isDefault: false,
      },
      true
    );
    setNewCatAr('');
    setNewCatEn('');
    setNewCatIcon('tag');
  };

  const filteredHabits = useMemo(() => {
    const filtered = habits.filter((h) => {
      if (statusFilter !== 'all' && h.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && h.category !== categoryFilter) return false;
      return true;
    });
    return sortHabitsWithFixedFirst(filtered);
  }, [habits, statusFilter, categoryFilter]);

  const getCategoryLabel = (catId: string) => {
    const found = categories.find((c) => c.id === catId);
    if (!found) return catId;
    return isAr ? found.nameAr : found.nameEn;
  };

  const dayNames = isAr
    ? ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت']
    : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  // Last 30 days for habit calendar modal
  const last30Days = useMemo(() => {
    const t = todayDateKey();
    return Array.from({ length: 30 }, (_, i) => shiftDateKey(t, i - 29));
  }, []);

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
              {isAr ? 'تاريخ التسجيل' : 'Log Date'}
            </label>
            <input
              type="date"
              value={selectedDate}
              max={todayDateKey()}
              onChange={(e) => setSelectedDate(e.target.value || todayDateKey())}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs font-mono text-slate-800 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
              {isAr ? 'التصنيف' : 'Category'}
            </label>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-800 dark:text-slate-100"
            >
              <option value="all">{isAr ? 'كل التصنيفات' : 'All Categories'}</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {isAr ? c.nameAr : c.nameEn}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
              {isAr ? 'الحالة' : 'Status'}
            </label>
            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
              {(['active', 'paused', 'archived', 'all'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    statusFilter === st
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {st === 'active'
                    ? isAr
                      ? 'نشطة'
                      : 'Active'
                    : st === 'paused'
                    ? isAr
                      ? 'متوقفة'
                      : 'Paused'
                    : st === 'archived'
                    ? isAr
                      ? 'مؤرشفة'
                      : 'Archived'
                    : isAr
                    ? 'الكل'
                    : 'All'}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowCategoriesModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
          >
            <Tag className="w-3.5 h-3.5" />
            <span>{isAr ? 'التصنيفات' : 'Categories'}</span>
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isAr ? 'عادة جديدة' : 'New Habit'}</span>
          </button>
        </div>
      </div>

      {/* Habits List */}
      {filteredHabits.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {isAr ? 'لا توجد عادات مطابقة للعرض الحالي.' : 'No habits match the current filter.'}
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isAr ? 'إضافة عادة' : 'Add Habit'}</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredHabits.map((h) => {
            const fixedPrayers = isFixedPrayersHabit(h.id);
            const log = habitLogs.find((l) => l.habitId === h.id && l.date === selectedDate);
            const completedPrayers = fixedPrayers
              ? parsePrayerLogNote(log?.note, log?.value ?? 0)
              : [];
            const currentVal = fixedPrayers ? completedPrayers.length : (log?.value ?? 0);
            const pct = Math.min(100, Math.round((currentVal / h.targetValue) * 100));
            const isCompleted = fixedPrayers ? currentVal >= h.targetValue : Boolean(log?.completed);
            const displayTitle = getPrayerHabitTitle(h, language);
            const displayDesc = getPrayerHabitDescription(h, language);
            const displayUnit = getPrayerHabitUnit(h, language);

            const handleTogglePrayer = (key: PrayerKey) => {
              const nextKeys = completedPrayers.includes(key)
                ? completedPrayers.filter((k) => k !== key)
                : [...completedPrayers, key];
              logHabitProgress(h, selectedDate, nextKeys.length, serializePrayerLogNote(nextKeys));
            };

            return (
              <div
                key={h.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <span
                        className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border mt-0.5"
                        style={{
                          backgroundColor: `${h.color || '#0f766e'}15`,
                          borderColor: `${h.color || '#0f766e'}35`,
                          color: h.color || '#0f766e',
                        }}
                      >
                        <AppIcon name={h.icon || 'check'} className="w-5 h-5" strokeWidth={1.8} />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
                          {fixedPrayers && (
                            <>
                              <span className="font-medium text-teal-700 dark:text-teal-400">
                                {isAr ? 'عادة ثابتة' : 'Built-in'}
                              </span>
                              <span aria-hidden="true">·</span>
                            </>
                          )}
                          <span>{getCategoryLabel(h.category)}</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {h.frequencyType === 'daily'
                              ? isAr
                                ? 'يومي'
                                : 'Daily'
                              : h.frequencyType === 'weekly_target'
                              ? isAr
                                ? `${h.weeklyTarget} مرات أسبوعياً`
                                : `${h.weeklyTarget}x / week`
                              : isAr
                              ? 'أيام محددة'
                              : 'Specific days'}
                          </span>
                          {h.reminderTime && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono">{h.reminderTime}</span>
                            </>
                          )}
                        </div>
                        <h3 className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {displayTitle}
                        </h3>
                        {displayDesc && (
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                            {displayDesc}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setCalendarHabit(h)}
                        title={isAr ? 'سجل التقويم' : 'Calendar History'}
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Calendar className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(h)}
                        title={isAr ? 'تعديل' : 'Edit'}
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      {!fixedPrayers && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              handleStatusChange(h, h.status === 'paused' ? 'active' : 'paused')
                            }
                            title={h.status === 'paused' ? (isAr ? 'استئناف' : 'Resume') : isAr ? 'إيقاف مؤقت' : 'Pause'}
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            {h.status === 'paused' ? (
                              <PlayCircle className="w-4 h-4 text-teal-600" />
                            ) : (
                              <PauseCircle className="w-4 h-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleStatusChange(h, h.status === 'archived' ? 'active' : 'archived')
                            }
                            title={isAr ? 'أرشفة' : 'Archive'}
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Archive className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteHabit(h.id)}
                            title={isAr ? 'حذف' : 'Delete'}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Progress & Streak */}
                  <div className="mt-4 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {currentVal} / {h.targetValue} {displayUnit} ({pct}%)
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums text-amber-600 dark:text-amber-400">
                        <Flame className="w-3.5 h-3.5" />
                        {h.currentStreak} ({isAr ? 'أفضل:' : 'best:'} {h.bestStreak})
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full transition-all duration-300"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: h.color || '#0f766e',
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* Logging Controls */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  {fixedPrayers ? (
                    <PrayersChecklist
                      completedKeys={completedPrayers}
                      language={language}
                      onTogglePrayer={handleTogglePrayer}
                    />
                  ) : h.targetValue > 1 ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => logHabitProgress(h, selectedDate, Math.max(0, currentVal - 1))}
                        className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => logHabitProgress(h, selectedDate, currentVal + 1)}
                        className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-800 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>+1</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => logHabitProgress(h, selectedDate, h.targetValue)}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        {isAr ? 'إتمام الهدف' : 'Complete Target'}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => logHabitProgress(h, selectedDate, isCompleted ? 0 : 1)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                        isCompleted
                          ? 'bg-teal-700 text-white'
                          : 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>
                        {isCompleted
                          ? isAr
                            ? 'تم الإنجاز لهذا اليوم'
                            : 'Completed for Date'
                          : isAr
                          ? 'تسجيل الإنجاز'
                          : 'Mark Completed'}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Habit Create/Edit Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleSaveHabit}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
          >
            <h2 className="text-lg font-semibold">
              {editingId ? (isAr ? 'تعديل العادة' : 'Edit Habit') : isAr ? 'إضافة عادة جديدة' : 'New Habit'}
            </h2>

            {!isFixedPrayersHabit(editingId) && (
              <>
                <div>
                  <label className="block text-xs font-medium mb-1">{isAr ? 'اسم العادة' : 'Habit Name'}</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={isAr ? 'مثال: شرب 8 أكواب ماء' : 'e.g. Drink 8 glasses of water'}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">{isAr ? 'الوصف (اختياري)' : 'Description'}</label>
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                  />
                </div>
              </>
            )}

            <div className={`grid grid-cols-1 ${isFixedPrayersHabit(editingId) ? '' : 'sm:grid-cols-2'} gap-3`}>
              {!isFixedPrayersHabit(editingId) && (
                <div>
                  <label className="block text-xs font-medium mb-1">{isAr ? 'التصنيف' : 'Category'}</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {isAr ? c.nameAr : c.nameEn}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-xs font-medium mb-1">{isAr ? 'وقت التذكير' : 'Reminder Time'}</label>
                <input
                  type="time"
                  value={reminderTime}
                  onChange={(e) => setReminderTime(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono"
                />
              </div>
            </div>

            {!isFixedPrayersHabit(editingId) && (
              <>
                <div>
                  <label className="block text-xs font-medium mb-1">{isAr ? 'التكرار' : 'Frequency'}</label>
                  <select
                    value={frequencyType}
                    onChange={(e) => setFrequencyType(e.target.value as HabitFrequencyType)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                  >
                    <option value="daily">{isAr ? 'يومياً' : 'Daily'}</option>
                    <option value="specific_days">{isAr ? 'أيام محددة من الأسبوع' : 'Specific Days'}</option>
                    <option value="weekly_target">{isAr ? 'عدد مرات أسبوعياً' : 'Weekly Target'}</option>
                  </select>
                </div>

                {frequencyType === 'specific_days' && (
                  <div className="flex flex-wrap gap-1.5">
                    {dayNames.map((dName, idx) => {
                      const selected = specificDays.includes(idx);
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() =>
                            setSpecificDays((prev) =>
                              prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx]
                            )
                          }
                          className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                            selected
                              ? 'bg-teal-700 text-white'
                              : 'border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {dName}
                        </button>
                      );
                    })}
                  </div>
                )}

                {frequencyType === 'weekly_target' && (
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      {isAr ? 'عدد المرات في الأسبوع (1-7)' : 'Times per week (1-7)'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={7}
                      value={weeklyTarget}
                      onChange={(e) => setWeeklyTarget(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono"
                    />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      {isAr ? 'الهدف الرقمي اليومي' : 'Daily Target Value'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={10000}
                      value={targetValue}
                      onChange={(e) => setTargetValue(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      {isAr ? 'الوحدة (مثال: كوب، صفحة)' : 'Unit (e.g. cups, pages)'}
                    </label>
                    <input
                      type="text"
                      value={unit}
                      onChange={(e) => setUnit(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              </>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium mb-1.5">{isAr ? 'أيقونة العادة' : 'Habit Icon'}</label>
                <div className="grid grid-cols-6 gap-2">
                  {HABIT_ICON_OPTIONS.map((opt) => {
                    const selected = icon === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setIcon(opt.id)}
                        title={isAr ? opt.ar : opt.en}
                        className={`h-10 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                          selected
                            ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 ring-1 ring-teal-600'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <AppIcon name={opt.id} className="w-4 h-4" strokeWidth={1.85} />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1.5">{isAr ? 'اللون المميز' : 'Accent Color'}</label>
                <div className="flex items-center gap-2">
                  {HABIT_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      className={`w-7 h-7 rounded-full cursor-pointer ${
                        color === c ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white' : ''
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-medium cursor-pointer"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="submit"
                className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 cursor-pointer"
              >
                {isAr ? 'حفظ العادة' : 'Save Habit'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Categories Modal */}
      {showCategoriesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <h2 className="text-lg font-semibold">
              {isAr ? 'تصنيفات العادات' : 'Habit Categories'}
            </h2>
            <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {categories.map((c) => (
                <div key={c.id} className="py-2 flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-7 h-7 rounded-lg flex items-center justify-center border shrink-0"
                      style={{
                        backgroundColor: `${c.color || '#0f766e'}15`,
                        borderColor: `${c.color || '#0f766e'}35`,
                        color: c.color || '#0f766e',
                      }}
                    >
                      <AppIcon name={c.icon || 'tag'} className="w-3.5 h-3.5" strokeWidth={1.85} />
                    </span>
                    <span>{isAr ? c.nameAr : c.nameEn}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteCategory(c.id)}
                    className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <form onSubmit={handleAddCategory} className="space-y-2.5 pt-3 border-t border-slate-200 dark:border-slate-800">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder={isAr ? 'الاسم بالعربية' : 'Arabic Name'}
                  value={newCatAr}
                  onChange={(e) => setNewCatAr(e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
                />
                <input
                  type="text"
                  placeholder={isAr ? 'الاسم بالإنجليزية' : 'English Name'}
                  value={newCatEn}
                  onChange={(e) => setNewCatEn(e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {HABIT_ICON_OPTIONS.slice(0, 8).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setNewCatIcon(opt.id)}
                    title={isAr ? opt.ar : opt.en}
                    className={`w-8 h-8 rounded-lg border flex items-center justify-center cursor-pointer ${
                      newCatIcon === opt.id
                        ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-500'
                    }`}
                  >
                    <AppIcon name={opt.id} className="w-3.5 h-3.5" />
                  </button>
                ))}
              </div>
              <div className="flex items-center justify-between">
                <input
                  type="color"
                  value={newCatColor}
                  onChange={(e) => setNewCatColor(e.target.value)}
                  className="w-8 h-8 rounded cursor-pointer"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCategoriesModal(false)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs cursor-pointer"
                  >
                    {isAr ? 'إغلاق' : 'Close'}
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-medium text-white cursor-pointer"
                  >
                    {isAr ? 'إضافة' : 'Add'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Habit 30-Day Calendar History Modal */}
      {calendarHabit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <h2 className="text-base font-semibold">
              {isAr
                ? `سجل آخر 30 يوماً — ${getPrayerHabitTitle(calendarHabit, language)}`
                : `Last 30 Days — ${getPrayerHabitTitle(calendarHabit, language)}`}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isAr
                ? 'اضغط على أي يوم لتعديل حالة الالتزام لذلك اليوم.'
                : 'Click any day to toggle or edit completion for that date.'}
            </p>
            <div className="grid grid-cols-6 gap-2">
              {last30Days.map((dk) => {
                const log = habitLogs.find((l) => l.habitId === calendarHabit.id && l.date === dk);
                const done = Boolean(log?.completed);
                const partial = (log?.value ?? 0) > 0 && !done;
                const fixedPrayers = isFixedPrayersHabit(calendarHabit.id);
                return (
                  <button
                    key={dk}
                    type="button"
                    onClick={() =>
                      logHabitProgress(
                        calendarHabit,
                        dk,
                        done ? 0 : calendarHabit.targetValue,
                        fixedPrayers
                          ? serializePrayerLogNote(done ? [] : FIVE_PRAYER_KEYS)
                          : ''
                      )
                    }
                    className={`rounded-lg p-2 text-center border text-xs font-mono tabular-nums cursor-pointer ${
                      done
                        ? 'bg-teal-700 border-teal-700 text-white'
                        : partial
                        ? 'bg-amber-100 dark:bg-amber-950/50 border-amber-400 text-amber-800 dark:text-amber-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {dk.slice(8)}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => setCalendarHabit(null)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 py-2 text-xs font-medium cursor-pointer"
            >
              {isAr ? 'إغلاق' : 'Close'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
