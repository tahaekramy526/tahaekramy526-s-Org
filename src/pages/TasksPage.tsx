import React, { useMemo, useState } from 'react';
import {
  CalendarPlus,
  CheckCircle2,
  CheckSquare,
  Circle,
  Clock,
  Edit3,
  Flag,
  Plus,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useData } from '../contexts/DataContext.tsx';
import { shiftDateKey, todayDateKey } from '../lib/i18n.ts';
import { makeId } from '../services/firestoreService.ts';
import type { TaskItem, TaskPriority } from '../types/enjaz.ts';

type TaskTab = 'today' | 'upcoming' | 'overdue' | 'completed' | 'all';

export const TasksPage: React.FC = () => {
  const { language } = useAuth();
  const {
    tasks,
    goals,
    habits,
    upsertTask,
    toggleTaskComplete,
    postponeTask,
    deleteTask,
  } = useData();

  const isAr = language === 'ar';
  const today = todayDateKey();

  const [tab, setTab] = useState<TaskTab>('today');
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all');
  const [showForm, setShowForm] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState(today);
  const [dueTime, setDueTime] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [category, setCategory] = useState(isAr ? 'عام' : 'General');
  const [linkedGoalId, setLinkedGoalId] = useState('');
  const [linkedHabitId, setLinkedHabitId] = useState('');
  const [reminderMinutesBefore, setReminderMinutesBefore] = useState(15);

  const openCreate = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setDueDate(today);
    setDueTime('');
    setPriority('medium');
    setCategory(isAr ? 'عام' : 'General');
    setLinkedGoalId('');
    setLinkedHabitId('');
    setReminderMinutesBefore(15);
    setShowForm(true);
  };

  const openEdit = (t: TaskItem) => {
    setEditingId(t.id);
    setTitle(t.title);
    setDescription(t.description);
    setDueDate(t.dueDate);
    setDueTime(t.dueTime);
    setPriority(t.priority);
    setCategory(t.category);
    setLinkedGoalId(t.linkedGoalId);
    setLinkedHabitId(t.linkedHabitId);
    setReminderMinutesBefore(t.reminderMinutesBefore || 0);
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const existing = editingId ? tasks.find((x) => x.id === editingId) : null;
    await upsertTask(
      {
        id: editingId || makeId('tsk'),
        title: title.trim(),
        description: description.trim(),
        dueDate,
        dueTime,
        priority,
        category: category.trim(),
        completed: existing?.completed ?? false,
        completedAt: existing?.completedAt ?? '',
        postponedFrom: existing?.postponedFrom ?? '',
        linkedGoalId,
        linkedHabitId,
        milestoneId: existing?.milestoneId ?? '',
        reminderMinutesBefore: Number(reminderMinutesBefore) || 0,
      },
      !editingId
    );
    setShowForm(false);
  };

  const filteredTasks = useMemo(() => {
    return tasks
      .filter((t) => {
        if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
        if (tab === 'today') return !t.completed && (t.dueDate === today || !t.dueDate);
        if (tab === 'upcoming') return !t.completed && t.dueDate > today;
        if (tab === 'overdue') return !t.completed && Boolean(t.dueDate) && t.dueDate < today;
        if (tab === 'completed') return t.completed;
        return true;
      })
      .sort((a, b) => {
        const pOrder = { high: 0, medium: 1, low: 2 };
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return pOrder[a.priority] - pOrder[b.priority];
      });
  }, [tasks, tab, priorityFilter, today]);

  const completionPct = useMemo(() => {
    if (tasks.length === 0) return 0;
    return Math.round((tasks.filter((t) => t.completed).length / tasks.length) * 100);
  }, [tasks]);

  return (
    <div className="space-y-6">
      {/* Header Summary + Controls */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
            {(
              [
                { id: 'today', ar: 'اليوم', en: 'Today' },
                { id: 'upcoming', ar: 'القادمة', en: 'Upcoming' },
                { id: 'overdue', ar: 'المتأخرة', en: 'Overdue' },
                { id: 'completed', ar: 'المكتملة', en: 'Completed' },
                { id: 'all', ar: 'الكل', en: 'All' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  tab === item.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {isAr ? item.ar : item.en}
              </button>
            ))}
          </div>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as 'all' | TaskPriority)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
          >
            <option value="all">{isAr ? 'كل الأولويات' : 'All Priorities'}</option>
            <option value="high">{isAr ? 'عالية' : 'High'}</option>
            <option value="medium">{isAr ? 'متوسطة' : 'Medium'}</option>
            <option value="low">{isAr ? 'منخفضة' : 'Low'}</option>
          </select>
        </div>

        <div className="flex items-center justify-between lg:justify-end gap-4">
          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {isAr ? `نسبة الإنجاز: ${completionPct}%` : `Completion: ${completionPct}%`}
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isAr ? 'مهمة جديدة' : 'New Task'}</span>
          </button>
        </div>
      </div>

      {/* Task List */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
        {filteredTasks.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <div className="w-11 h-11 rounded-xl bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-400 flex items-center justify-center mx-auto">
              <CheckSquare className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {isAr ? 'لا توجد مهام في هذا القسم.' : 'No tasks in this view.'}
            </p>
          </div>
        ) : (
          filteredTasks.map((t) => {
            const linkedGoal = goals.find((g) => g.id === t.linkedGoalId);
            const linkedHabit = habits.find((h) => h.id === t.linkedHabitId);
            const isOverdue = !t.completed && t.dueDate && t.dueDate < today;

            return (
              <div
                key={t.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => toggleTaskComplete(t)}
                    className="mt-0.5 shrink-0 cursor-pointer"
                  >
                    {t.completed ? (
                      <CheckCircle2 className="w-5 h-5 text-teal-600" />
                    ) : (
                      <Circle className="w-5 h-5 text-slate-400 hover:text-teal-600" />
                    )}
                  </button>
                  <div className="min-w-0">
                    <div className={`text-sm font-medium ${t.completed ? 'line-through text-slate-400' : ''}`}>
                      {t.title}
                    </div>
                    {t.description && (
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{t.description}</p>
                    )}
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span
                        className={`inline-flex items-center gap-1 ${
                          t.priority === 'high'
                            ? 'text-rose-600 dark:text-rose-400 font-medium'
                            : t.priority === 'medium'
                            ? 'text-amber-600 dark:text-amber-400'
                            : ''
                        }`}
                      >
                        <Flag className="w-3 h-3" strokeWidth={2} />
                        <span>
                          {t.priority === 'high'
                            ? isAr
                              ? 'أولوية عالية'
                              : 'High'
                            : t.priority === 'medium'
                            ? isAr
                              ? 'أولوية متوسطة'
                              : 'Medium'
                            : isAr
                            ? 'أولوية منخفضة'
                            : 'Low'}
                        </span>
                      </span>
                      {t.category && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{t.category}</span>
                        </>
                      )}
                      {t.dueDate && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className={`inline-flex items-center gap-1 font-mono ${isOverdue ? 'text-rose-600 dark:text-rose-400 font-medium' : ''}`}>
                            <Clock className="w-3 h-3" strokeWidth={1.85} />
                            <span>
                              {t.dueDate}
                              {t.dueTime ? ` ${t.dueTime}` : ''}
                            </span>
                          </span>
                        </>
                      )}
                      {linkedGoal && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{isAr ? `هدف: ${linkedGoal.title}` : `Goal: ${linkedGoal.title}`}</span>
                        </>
                      )}
                      {linkedHabit && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{isAr ? `عادة: ${linkedHabit.name}` : `Habit: ${linkedHabit.name}`}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {!t.completed && (
                    <button
                      type="button"
                      onClick={() => postponeTask(t, shiftDateKey(t.dueDate || today, 1))}
                      title={isAr ? 'تأجيل للغد' : 'Postpone to tomorrow'}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                    >
                      <CalendarPlus className="w-3.5 h-3.5" />
                      <span>{isAr ? 'تأجيل يوم' : '+1 Day'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEdit(t)}
                    title={isAr ? 'تعديل' : 'Edit'}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteTask(t.id)}
                    title={isAr ? 'حذف' : 'Delete'}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Create/Edit Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
          >
            <h2 className="text-lg font-semibold">
              {editingId ? (isAr ? 'تعديل المهمة' : 'Edit Task') : isAr ? 'مهمة جديدة' : 'New Task'}
            </h2>

            <div>
              <label className="block text-xs font-medium mb-1">{isAr ? 'عنوان المهمة' : 'Title'}</label>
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
                <label className="block text-xs font-medium mb-1">{isAr ? 'تاريخ الاستحقاق' : 'Due Date'}</label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">{isAr ? 'الوقت' : 'Due Time'}</label>
                <input
                  type="time"
                  value={dueTime}
                  onChange={(e) => setDueTime(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">{isAr ? 'الأولوية' : 'Priority'}</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TaskPriority)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                >
                  <option value="high">{isAr ? 'عالية' : 'High'}</option>
                  <option value="medium">{isAr ? 'متوسطة' : 'Medium'}</option>
                  <option value="low">{isAr ? 'منخفضة' : 'Low'}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">{isAr ? 'التصنيف' : 'Category'}</label>
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">{isAr ? 'تذكير قبل (د)' : 'Remind (min)'}</label>
                <input
                  type="number"
                  min={0}
                  max={1440}
                  value={reminderMinutesBefore}
                  onChange={(e) => setReminderMinutesBefore(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">{isAr ? 'ربط بهدف (اختياري)' : 'Link Goal'}</label>
                <select
                  value={linkedGoalId}
                  onChange={(e) => setLinkedGoalId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                >
                  <option value="">{isAr ? 'بدون ربط' : 'None'}</option>
                  {goals.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">{isAr ? 'ربط بعادة (اختياري)' : 'Link Habit'}</label>
                <select
                  value={linkedHabitId}
                  onChange={(e) => setLinkedHabitId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                >
                  <option value="">{isAr ? 'بدون ربط' : 'None'}</option>
                  {habits.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name}
                    </option>
                  ))}
                </select>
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
                {isAr ? 'حفظ المهمة' : 'Save Task'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
