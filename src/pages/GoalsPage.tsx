import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Edit3,
  Plus,
  Target,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useData } from '../contexts/DataContext.tsx';
import { todayDateKey } from '../lib/i18n.ts';
import { makeId } from '../services/firestoreService.ts';
import type { Goal, GoalHorizon, GoalMilestone, GoalStatus } from '../types/enjaz.ts';

export const GoalsPage: React.FC = () => {
  const { language } = useAuth();
  const { goals, habits, tasks, upsertGoal, deleteGoal } = useData();
  const isAr = language === 'ar';

  const [horizonFilter, setHorizonFilter] = useState<'all' | GoalHorizon>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | GoalStatus>('all');
  const [showForm, setShowForm] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [horizon, setHorizon] = useState<GoalHorizon>('short');
  const [startDate, setStartDate] = useState(todayDateKey());
  const [endDate, setEndDate] = useState('');
  const [status, setStatus] = useState<GoalStatus>('active');
  const [milestones, setMilestones] = useState<GoalMilestone[]>([]);
  const [linkedHabitIds, setLinkedHabitIds] = useState<string[]>([]);
  const [newMilestoneTitle, setNewMilestoneTitle] = useState('');

  const openCreate = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setHorizon('short');
    setStartDate(todayDateKey());
    setEndDate('');
    setStatus('active');
    setMilestones([]);
    setLinkedHabitIds([]);
    setNewMilestoneTitle('');
    setShowForm(true);
  };

  const openEdit = (g: Goal) => {
    setEditingId(g.id);
    setTitle(g.title);
    setDescription(g.description);
    setHorizon(g.horizon);
    setStartDate(g.startDate);
    setEndDate(g.endDate);
    setStatus(g.status);
    setMilestones(g.milestones || []);
    setLinkedHabitIds(g.linkedHabitIds || []);
    setShowForm(true);
  };

  const addMilestoneDraft = () => {
    if (!newMilestoneTitle.trim()) return;
    setMilestones((prev) => [
      ...prev,
      {
        id: makeId('ms'),
        title: newMilestoneTitle.trim(),
        dueDate: endDate || '',
        completed: false,
        subTasks: [],
      },
    ]);
    setNewMilestoneTitle('');
  };

  const addSubTaskToMilestone = (msId: string, subTitle: string) => {
    if (!subTitle.trim()) return;
    setMilestones((prev) =>
      prev.map((m) =>
        m.id === msId
          ? {
              ...m,
              subTasks: [
                ...(m.subTasks || []),
                { id: makeId('sub'), title: subTitle.trim(), completed: false },
              ],
            }
          : m
      )
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await upsertGoal(
      {
        id: editingId || makeId('goal'),
        title: title.trim(),
        description: description.trim(),
        horizon,
        startDate,
        endDate,
        status,
        milestones,
        linkedHabitIds,
        progress: 0,
      },
      !editingId
    );
    setShowForm(false);
  };

  const toggleMilestoneInline = async (goal: Goal, msId: string) => {
    if (goal.status === 'completed' || goal.status === 'cancelled') return;
    const updated = goal.milestones.map((m) =>
      m.id === msId ? { ...m, completed: !m.completed } : m
    );
    await upsertGoal({ ...goal, milestones: updated }, false);
  };

  const toggleSubTaskInline = async (goal: Goal, msId: string, subId: string) => {
    if (goal.status === 'completed' || goal.status === 'cancelled') return;
    const updated = goal.milestones.map((m) => {
      if (m.id !== msId) return m;
      const subs = (m.subTasks || []).map((s) =>
        s.id === subId ? { ...s, completed: !s.completed } : s
      );
      const allDone = subs.length > 0 && subs.every((s) => s.completed);
      return { ...m, subTasks: subs, completed: allDone };
    });
    await upsertGoal({ ...goal, milestones: updated }, false);
  };

  const filteredGoals = useMemo(() => {
    return goals.filter((g) => {
      if (horizonFilter !== 'all' && g.horizon !== horizonFilter) return false;
      if (statusFilter !== 'all' && g.status !== statusFilter) return false;
      return true;
    });
  }, [goals, horizonFilter, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={horizonFilter}
            onChange={(e) => setHorizonFilter(e.target.value as 'all' | GoalHorizon)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
          >
            <option value="all">{isAr ? 'كل المدد' : 'All Horizons'}</option>
            <option value="short">{isAr ? 'قصير المدى' : 'Short-term'}</option>
            <option value="medium">{isAr ? 'متوسط المدى' : 'Medium-term'}</option>
            <option value="long">{isAr ? 'طويل المدى' : 'Long-term'}</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | GoalStatus)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
          >
            <option value="all">{isAr ? 'كل الحالات' : 'All Statuses'}</option>
            <option value="active">{isAr ? 'نشط' : 'Active'}</option>
            <option value="completed">{isAr ? 'مكتمل' : 'Completed'}</option>
            <option value="paused">{isAr ? 'متوقف مؤقتاً' : 'Paused'}</option>
            <option value="cancelled">{isAr ? 'ملغي' : 'Cancelled'}</option>
          </select>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{isAr ? 'هدف جديد' : 'New Goal'}</span>
        </button>
      </div>

      {filteredGoals.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-2">
          <div className="w-11 h-11 rounded-xl bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-400 flex items-center justify-center mx-auto">
            <Target className="w-5 h-5" strokeWidth={1.75} />
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {isAr ? 'لم تضف أهدافاً بعد.' : 'No goals added yet.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filteredGoals.map((g) => {
            const linkedTasks = tasks.filter((t) => t.linkedGoalId === g.id);
            const isTerminal = g.status === 'completed' || g.status === 'cancelled';

            return (
              <div
                key={g.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-400 flex items-center justify-center shrink-0 mt-0.5">
                      <Target className="w-4 h-4" strokeWidth={1.85} />
                    </span>
                    <div className="min-w-0">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {g.horizon === 'short'
                        ? isAr
                          ? 'قصير المدى'
                          : 'Short-term'
                        : g.horizon === 'medium'
                        ? isAr
                          ? 'متوسط المدى'
                          : 'Medium-term'
                        : isAr
                        ? 'طويل المدى'
                        : 'Long-term'}
                      <span aria-hidden="true"> · </span>
                      <span>
                        {g.status === 'active'
                          ? isAr
                            ? 'نشط'
                            : 'Active'
                          : g.status === 'completed'
                          ? isAr
                            ? 'مكتمل'
                            : 'Completed'
                          : g.status === 'paused'
                          ? isAr
                            ? 'متوقف'
                            : 'Paused'
                          : isAr
                          ? 'ملغي'
                          : 'Cancelled'}
                      </span>
                      {g.endDate && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono">{g.endDate}</span>
                        </>
                      )}
                    </div>
                    <h3 className="mt-1 text-base font-semibold truncate">{g.title}</h3>
                    {g.description && (
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{g.description}</p>
                    )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {!isTerminal && (
                      <button
                        type="button"
                        onClick={() => openEdit(g)}
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => deleteGoal(g.id)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                    <span className="text-slate-500 dark:text-slate-400">
                      {isAr ? 'التقدم الإجمالي' : 'Progress'}
                    </span>
                    <span className="font-semibold text-teal-700 dark:text-teal-400">{g.progress}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full bg-teal-600 transition-all" style={{ width: `${g.progress}%` }} />
                  </div>
                </div>

                {/* Milestones */}
                {g.milestones.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      {isAr ? 'المراحل والمهام الصغيرة' : 'Milestones & Sub-tasks'}
                    </div>
                    {g.milestones.map((m) => (
                      <div key={m.id} className="space-y-1">
                        <button
                          type="button"
                          disabled={isTerminal}
                          onClick={() => toggleMilestoneInline(g, m.id)}
                          className="flex items-center gap-2 text-sm text-start cursor-pointer disabled:cursor-default"
                        >
                          {m.completed ? (
                            <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
                          ) : (
                            <Circle className="w-4 h-4 text-slate-400 shrink-0" />
                          )}
                          <span className={m.completed ? 'line-through text-slate-400' : 'font-medium'}>
                            {m.title}
                          </span>
                        </button>
                        {m.subTasks && m.subTasks.length > 0 && (
                          <div className="ps-6 space-y-1">
                            {m.subTasks.map((s) => (
                              <button
                                key={s.id}
                                type="button"
                                disabled={isTerminal}
                                onClick={() => toggleSubTaskInline(g, m.id, s.id)}
                                className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer"
                              >
                                {s.completed ? (
                                  <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                                ) : (
                                  <Circle className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                )}
                                <span className={s.completed ? 'line-through text-slate-400' : ''}>
                                  {s.title}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {linkedTasks.length > 0 && (
                  <div className="text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
                    {isAr
                      ? `مرتبط بـ ${linkedTasks.length} مهمة يومية`
                      : `Linked to ${linkedTasks.length} tasks`}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Goal Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
          >
            <h2 className="text-lg font-semibold">
              {editingId ? (isAr ? 'تعديل الهدف' : 'Edit Goal') : isAr ? 'هدف جديد' : 'New Goal'}
            </h2>

            <div>
              <label className="block text-xs font-medium mb-1">{isAr ? 'عنوان الهدف' : 'Goal Title'}</label>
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

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">{isAr ? 'المدى' : 'Horizon'}</label>
                <select
                  value={horizon}
                  onChange={(e) => setHorizon(e.target.value as GoalHorizon)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs"
                >
                  <option value="short">{isAr ? 'قصير المدى' : 'Short'}</option>
                  <option value="medium">{isAr ? 'متوسط المدى' : 'Medium'}</option>
                  <option value="long">{isAr ? 'طويل المدى' : 'Long'}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">{isAr ? 'الحالة' : 'Status'}</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as GoalStatus)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs"
                >
                  <option value="active">{isAr ? 'نشط' : 'Active'}</option>
                  <option value="paused">{isAr ? 'متوقف' : 'Paused'}</option>
                  <option value="completed">{isAr ? 'مكتمل' : 'Completed'}</option>
                  <option value="cancelled">{isAr ? 'ملغي' : 'Cancelled'}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">{isAr ? 'البداية' : 'Start'}</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">{isAr ? 'النهاية' : 'End'}</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-2 text-xs font-mono"
                />
              </div>
            </div>

            {/* Milestones Editor */}
            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <label className="block text-xs font-medium">
                {isAr ? 'مراحل الهدف (Milestones)' : 'Milestones'}
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newMilestoneTitle}
                  onChange={(e) => setNewMilestoneTitle(e.target.value)}
                  placeholder={isAr ? 'اسم المرحلة...' : 'Milestone title...'}
                  className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={addMilestoneDraft}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium cursor-pointer"
                >
                  {isAr ? 'إضافة مرحلة' : 'Add'}
                </button>
              </div>

              <div className="space-y-2 max-h-44 overflow-y-auto">
                {milestones.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-medium">
                      <span>{m.title}</span>
                      <button
                        type="button"
                        onClick={() => setMilestones((prev) => prev.filter((x) => x.id !== m.id))}
                        className="text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        placeholder={isAr ? 'أضف مهمة صغيرة واضغط Enter' : 'Add sub-task & press Enter'}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            const val = (e.target as HTMLInputElement).value;
                            addSubTaskToMilestone(m.id, val);
                            (e.target as HTMLInputElement).value = '';
                          }
                        }}
                        className="flex-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1 text-xs"
                      />
                    </div>
                    {m.subTasks && m.subTasks.length > 0 && (
                      <ul className="ps-4 list-disc text-xs text-slate-500">
                        {m.subTasks.map((s) => (
                          <li key={s.id}>{s.title}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Linked Habits */}
            {habits.length > 0 && (
              <div>
                <label className="block text-xs font-medium mb-1">
                  {isAr ? 'ربط بعادات داعمة' : 'Link Supporting Habits'}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {habits.map((h) => {
                    const active = linkedHabitIds.includes(h.id);
                    return (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() =>
                          setLinkedHabitIds((prev) =>
                            prev.includes(h.id) ? prev.filter((x) => x !== h.id) : [...prev, h.id]
                          )
                        }
                        className={`px-2.5 py-1 rounded-md text-xs cursor-pointer ${
                          active
                            ? 'bg-teal-700 text-white'
                            : 'border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {h.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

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
                {isAr ? 'حفظ الهدف' : 'Save Goal'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
