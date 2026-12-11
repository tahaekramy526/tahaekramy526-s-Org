import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import {
  collection,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, authFetch } from '../lib/firebase.ts';
import { useAuth } from './AuthContext.tsx';
import {
  addPointsLedgerEntry,
  createNotificationRecord,
  makeId,
  removeChallenge,
  removeGoal,
  removeHabit,
  removeHabitCategory,
  removeNote,
  removeNotificationRecord,
  removeReward,
  removeTask,
  saveChallenge,
  saveDailyReview,
  saveGoal,
  saveHabit,
  saveHabitCategory,
  saveHabitLog,
  saveNote,
  saveReward,
  saveTask,
  syncAccountCounts,
  updateNotificationRecord,
  updateUserProfile,
} from '../services/firestoreService.ts';
import { computeLevelFromPoints } from '../lib/gamification.ts';
import { shiftDateKey, todayDateKey } from '../lib/i18n.ts';
import { DEFAULT_PRAYERS_HABIT, isFixedPrayersHabit, PRAYERS_HABIT_ID } from '../lib/prayerHabit.ts';
import { calculatePrayerTimes } from '../lib/prayerTimes.ts';
import type {
  Challenge,
  DailyReview,
  Goal,
  Habit,
  HabitCategory,
  HabitLog,
  NoteItem,
  NotificationItem,
  PointsEntry,
  Reward,
  TaskItem,
} from '../types/enjaz.ts';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface DataContextValue {
  loading: boolean;
  habits: Habit[];
  habitLogs: HabitLog[];
  categories: HabitCategory[];
  tasks: TaskItem[];
  goals: Goal[];
  reviews: DailyReview[];
  notes: NoteItem[];
  challenges: Challenge[];
  rewards: Reward[];
  pointsLedger: PointsEntry[];
  notifications: NotificationItem[];
  toasts: ToastMessage[];
  showToast: (text: string, type?: 'success' | 'error' | 'info') => void;
  dismissToast: (id: string) => void;
  awardPoints: (
    amount: number,
    reason: string,
    sourceType: PointsEntry['sourceType'],
    sourceId?: string
  ) => Promise<void>;
  upsertHabit: (habit: Omit<Habit, 'uid' | 'createdAt' | 'updatedAt'>, isNew: boolean) => Promise<void>;
  deleteHabit: (habitId: string) => Promise<void>;
  logHabitProgress: (habit: Habit, date: string, value: number, note?: string) => Promise<void>;
  upsertCategory: (cat: Omit<HabitCategory, 'uid' | 'createdAt' | 'updatedAt'>, isNew: boolean) => Promise<void>;
  deleteCategory: (categoryId: string) => Promise<void>;
  upsertTask: (task: Omit<TaskItem, 'uid' | 'createdAt' | 'updatedAt'>, isNew: boolean) => Promise<void>;
  toggleTaskComplete: (task: TaskItem) => Promise<void>;
  postponeTask: (task: TaskItem, newDate: string) => Promise<void>;
  deleteTask: (taskId: string) => Promise<void>;
  upsertGoal: (goal: Omit<Goal, 'uid' | 'createdAt' | 'updatedAt'>, isNew: boolean) => Promise<void>;
  deleteGoal: (goalId: string) => Promise<void>;
  upsertDailyReview: (review: Omit<DailyReview, 'uid' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  upsertNote: (note: Omit<NoteItem, 'uid' | 'createdAt' | 'updatedAt'>, isNew: boolean) => Promise<void>;
  deleteNote: (noteId: string) => Promise<void>;
  upsertChallenge: (challenge: Omit<Challenge, 'uid' | 'createdAt' | 'updatedAt'>, isNew: boolean) => Promise<void>;
  toggleChallengeDate: (challenge: Challenge, dateKey: string) => Promise<void>;
  deleteChallenge: (challengeId: string) => Promise<void>;
  upsertReward: (reward: Omit<Reward, 'uid' | 'createdAt' | 'updatedAt'>, isNew: boolean) => Promise<void>;
  redeemReward: (reward: Reward) => Promise<void>;
  deleteReward: (rewardId: string) => Promise<void>;
  addNotification: (item: Omit<NotificationItem, 'id' | 'uid' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  markNotificationRead: (notifId: string, read: boolean) => Promise<void>;
  snoozeNotification: (notifId: string, minutes: number) => Promise<void>;
  deleteNotification: (notifId: string) => Promise<void>;
}

const DataContext = createContext<DataContextValue | null>(null);

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { firebaseUser, profile, twoFactorPending, refreshProfile, language } = useAuth();
  const [loading, setLoading] = useState(true);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [habitLogs, setHabitLogs] = useState<HabitLog[]>([]);
  const [categories, setCategories] = useState<HabitCategory[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [reviews, setReviews] = useState<DailyReview[]>([]);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [pointsLedger, setPointsLedger] = useState<PointsEntry[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [habitsSnapshotUid, setHabitsSnapshotUid] = useState<string | null>(null);
  const seededPrayersUidRef = useRef<string | null>(null);

  const uid = firebaseUser?.emailVerified && profile && !twoFactorPending ? firebaseUser.uid : null;

  const showToast = useCallback((text: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = makeId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Subscribe to all user subcollections safely
  useEffect(() => {
    if (!uid) {
      setHabits([]);
      setHabitLogs([]);
      setCategories([]);
      setTasks([]);
      setGoals([]);
      setReviews([]);
      setNotes([]);
      setChallenges([]);
      setRewards([]);
      setPointsLedger([]);
      setNotifications([]);
      setHabitsSnapshotUid(null);
      seededPrayersUidRef.current = null;
      setLoading(false);
      return;
    }

    setLoading(true);
    setHabitsSnapshotUid(null);
    seededPrayersUidRef.current = null;
    let settledCount = 0;
    const markSettled = () => {
      settledCount++;
      if (settledCount >= 4) setLoading(false);
    };

    const unsubs: Array<() => void> = [];

    const subscribe = <T,>(
      colName: string,
      maxDocs: number,
      setter: React.Dispatch<React.SetStateAction<T[]>>,
      trackLoad = false,
      onData?: () => void
    ) => {
      const path = `users/${uid}/${colName}`;
      const q = query(collection(db, 'users', uid, colName), where('uid', '==', uid), limit(maxDocs));
      const unsub = onSnapshot(
        q,
        (snap) => {
          setter(snap.docs.map((d) => ({ id: d.id, ...d.data() } as T)));
          onData?.();
          if (trackLoad) markSettled();
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, path);
        }
      );
      unsubs.push(unsub);
    };

    subscribe<Habit>('habits', 200, setHabits, true, () => setHabitsSnapshotUid(uid));
    subscribe<HabitLog>('habitLogs', 800, setHabitLogs);
    subscribe<HabitCategory>('habitCategories', 50, setCategories);
    subscribe<TaskItem>('tasks', 400, setTasks, true);
    subscribe<Goal>('goals', 150, setGoals, true);
    subscribe<DailyReview>('dailyReviews', 200, setReviews);
    subscribe<NoteItem>('notes', 400, setNotes, true);
    subscribe<Challenge>('challenges', 100, setChallenges);
    subscribe<Reward>('rewards', 100, setRewards);
    subscribe<PointsEntry>('pointsLedger', 250, setPointsLedger);
    subscribe<NotificationItem>('notifications', 150, setNotifications);

    return () => {
      for (const u of unsubs) u();
    };
  }, [uid]);

  // Guarantee built-in Five Daily Prayers habit exists for every user (including existing accounts)
  useEffect(() => {
    if (!uid || habitsSnapshotUid !== uid) return;
    if (seededPrayersUidRef.current === uid) return;
    const exists = habits.some((h) => h.id === PRAYERS_HABIT_ID);
    seededPrayersUidRef.current = uid;
    if (!exists) {
      saveHabit(uid, DEFAULT_PRAYERS_HABIT, true).catch(() => {
        if (seededPrayersUidRef.current === uid) {
          seededPrayersUidRef.current = null;
        }
      });
    }
  }, [uid, habitsSnapshotUid, habits]);

  // Sync aggregate counts to privacy-safe accountStatuses (debounced)
  const syncTimerRef = useRef<number | null>(null);
  useEffect(() => {
    if (!uid || !profile) return;
    if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    syncTimerRef.current = window.setTimeout(() => {
      syncAccountCounts(uid, {
        accountLabel: profile.displayName,
        habitsCount: habits.length,
        tasksCount: tasks.length,
        goalsCount: goals.length,
        notesCount: notes.length,
      });
    }, 2000);
    return () => {
      if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    };
  }, [uid, profile, habits.length, tasks.length, goals.length, notes.length]);

  // Sync scheduled reminders with backend push scheduler when pushEnabled
  useEffect(() => {
    if (!uid || !profile?.notificationSettings?.pushEnabled) return;
    const today = todayDateKey();
    const reminders: Array<{
      id: string;
      title: string;
      body: string;
      type: 'habit' | 'task' | 'review' | 'sleep' | 'prayer';
      triggerAtIso: string;
      url: string;
    }> = [];

    const toIsoToday = (hhmm: string, minusMinutes = 0) => {
      if (!/^\d{2}:\d{2}$/.test(hhmm)) return null;
      const [h, m] = hhmm.split(':').map(Number);
      const dt = new Date();
      dt.setHours(h, m - minusMinutes, 0, 0);
      return dt.toISOString();
    };

    if (profile.notificationSettings.habitsReminder) {
      for (const h of habits) {
        if (h.status === 'active' && h.reminderTime) {
          const iso = toIsoToday(h.reminderTime);
          if (iso) {
            reminders.push({
              id: `habit_${h.id}_${today}`,
              title: language === 'ar' ? `تذكير عادة: ${h.name}` : `Habit Reminder: ${h.name}`,
              body: language === 'ar' ? 'حان وقت خطوتك اليومية نحو الأفضل.' : 'Time for your daily habit step.',
              type: 'habit',
              triggerAtIso: iso,
              url: '/',
            });
          }
        }
      }
    }

    if (profile.notificationSettings.tasksReminder) {
      for (const t of tasks) {
        if (!t.completed && t.dueDate === today && t.dueTime) {
          if (t.reminderMinutesBefore > 0) {
            const isoBefore = toIsoToday(t.dueTime, t.reminderMinutesBefore);
            if (isoBefore) {
              reminders.push({
                id: `task_pre_${t.id}`,
                title: language === 'ar' ? `مهمة قريبة: ${t.title}` : `Upcoming Task: ${t.title}`,
                body:
                  language === 'ar'
                    ? `بعد ${t.reminderMinutesBefore} دقيقة`
                    : `Due in ${t.reminderMinutesBefore} minutes`,
                type: 'task',
                triggerAtIso: isoBefore,
                url: '/',
              });
            }
          }
          if (profile.notificationSettings.taskDueAlert) {
            const isoDue = toIsoToday(t.dueTime, 0);
            if (isoDue) {
              reminders.push({
                id: `task_due_${t.id}`,
                title: language === 'ar' ? `حان موعد المهمة: ${t.title}` : `Task Due Now: ${t.title}`,
                body: t.description || (language === 'ar' ? 'موعد الإنجاز الآن.' : 'Scheduled now.'),
                type: 'task',
                triggerAtIso: isoDue,
                url: '/',
              });
            }
          }
        }
      }
    }

    if (profile.notificationSettings.dailyReviewReminder && profile.notificationSettings.dailyReviewTime) {
      const iso = toIsoToday(profile.notificationSettings.dailyReviewTime);
      if (iso) {
        reminders.push({
          id: `review_${today}`,
          title: language === 'ar' ? 'تذكير المراجعة اليومية' : 'Daily Review Reminder',
          body:
            language === 'ar'
              ? 'خصّص 5 دقائق لتقييم يومك وتحديد أولويات الغد.'
              : 'Take 5 minutes to reflect on today and plan tomorrow.',
          type: 'review',
          triggerAtIso: iso,
          url: '/',
        });
      }
    }

    if (profile.notificationSettings.bedtimeReminder && profile.notificationSettings.bedtimeTime) {
      const iso = toIsoToday(profile.notificationSettings.bedtimeTime);
      if (iso) {
        reminders.push({
          id: `sleep_${today}`,
          title: language === 'ar' ? 'تذكير قبل النوم' : 'Bedtime Reminder',
          body:
            language === 'ar'
              ? 'استعد لنوم هانئ واستراحة ذهنية لغدٍ منتج.'
              : 'Wind down for restful sleep and tomorrow’s energy.',
          type: 'sleep',
          triggerAtIso: iso,
          url: '/',
        });
      }
    }

    if (profile.notificationSettings.prayerReminders?.enabled) {
      const pt = calculatePrayerTimes(profile.prayerSettings, new Date());
      if (pt) {
        const ps = profile.notificationSettings.prayerReminders;
        const prayers: Array<{ key: 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'; time: string; ar: string; en: string }> = [
          { key: 'fajr', time: pt.fajr, ar: 'الفجر', en: 'Fajr' },
          { key: 'dhuhr', time: pt.dhuhr, ar: 'الظهر', en: 'Dhuhr' },
          { key: 'asr', time: pt.asr, ar: 'العصر', en: 'Asr' },
          { key: 'maghrib', time: pt.maghrib, ar: 'المغرب', en: 'Maghrib' },
          { key: 'isha', time: pt.isha, ar: 'العشاء', en: 'Isha' },
        ];
        for (const p of prayers) {
          if (ps[p.key]) {
            const iso = toIsoToday(p.time, -(ps.minutesAfter || 0));
            if (iso) {
              reminders.push({
                id: `prayer_${p.key}_${today}`,
                title: language === 'ar' ? `صلاة ${p.ar}` : `${p.en} Prayer`,
                body:
                  language === 'ar'
                    ? `تذكير بعد صلاة ${p.ar} (${p.time})`
                    : `Reminder after ${p.en} prayer (${p.time})`,
                type: 'prayer',
                triggerAtIso: iso,
                url: '/',
              });
            }
          }
        }
      }
    }

    authFetch('/api/push/sync-schedule', {
      method: 'POST',
      body: JSON.stringify({ reminders }),
    }).catch(() => {
      // non-fatal
    });
  }, [uid, profile, habits, tasks, language]);

  const awardPoints = useCallback(
    async (
      amount: number,
      reason: string,
      sourceType: PointsEntry['sourceType'],
      sourceId = ''
    ) => {
      if (!uid || !profile) return;
      const nextPoints = Math.max(0, (profile.points || 0) + amount);
      const levelInfo = computeLevelFromPoints(nextPoints);

      const nextBadges = new Set(profile.unlockedBadges || []);
      if (amount > 0) {
        nextBadges.add('first_step');
        if (nextPoints >= 500) nextBadges.add('points_500');
        if (nextPoints >= 2000) nextBadges.add('points_2000');
      }

      await addPointsLedgerEntry(uid, { amount, reason, sourceType, sourceId });
      await updateUserProfile(uid, {
        points: nextPoints,
        level: levelInfo.level,
        unlockedBadges: Array.from(nextBadges),
      });
      await refreshProfile();
    },
    [uid, profile, refreshProfile]
  );

  const upsertHabit = async (habit: Omit<Habit, 'uid' | 'createdAt' | 'updatedAt'>, isNew: boolean) => {
    if (!uid) return;
    const normalized = isFixedPrayersHabit(habit.id)
      ? {
          ...habit,
          status: 'active' as const,
          targetValue: 5,
          frequencyType: 'daily' as const,
          category: habit.category || 'worship',
        }
      : habit;
    await saveHabit(uid, normalized, isNew);
    showToast(language === 'ar' ? 'تم حفظ العادة بنجاح' : 'Habit saved');
  };

  const deleteHabit = async (habitId: string) => {
    if (!uid) return;
    if (isFixedPrayersHabit(habitId)) {
      showToast(
        language === 'ar'
          ? 'عادة الصلوات الخمس ثابتة ولا يمكن حذفها'
          : 'Five Daily Prayers is a built-in habit and cannot be deleted',
        'info'
      );
      return;
    }
    await removeHabit(uid, habitId);
    showToast(language === 'ar' ? 'تم حذف العادة' : 'Habit deleted', 'info');
  };

  const logHabitProgress = async (habit: Habit, date: string, value: number, note = '') => {
    if (!uid || !profile) return;
    const prevLog = habitLogs.find((l) => l.habitId === habit.id && l.date === date);
    const wasCompleted = Boolean(prevLog?.completed);
    const completed = value >= habit.targetValue;

    await saveHabitLog(uid, {
      habitId: habit.id,
      date,
      value,
      targetValue: habit.targetValue,
      completed,
      note,
    });

    // Recompute streak gently (look back from today)
    const completedDatesSet = new Set(
      habitLogs
        .filter((l) => l.habitId === habit.id && l.completed && l.date !== date)
        .map((l) => l.date)
    );
    if (completed) completedDatesSet.add(date);

    let streak = 0;
    let cursor = todayDateKey();
    if (!completedDatesSet.has(cursor)) {
      cursor = shiftDateKey(cursor, -1);
    }
    while (completedDatesSet.has(cursor)) {
      streak++;
      cursor = shiftDateKey(cursor, -1);
    }
    const bestStreak = Math.max(habit.bestStreak || 0, streak);
    await saveHabit(uid, { ...habit, currentStreak: streak, bestStreak }, false);

    // Fair points (no penalty if missed)
    if (!wasCompleted && completed) {
      const nextBadges = new Set(profile.unlockedBadges || []);
      const totalHabitDone = habitLogs.filter((l) => l.completed).length + 1;
      if (totalHabitDone >= 10) nextBadges.add('habit_builder');
      if (streak >= 7) nextBadges.add('streak_7');
      if (streak >= 30) nextBadges.add('streak_30');
      const globalBest = Math.max(profile.bestStreak || 0, streak);

      await updateUserProfile(uid, {
        currentStreak: streak,
        bestStreak: globalBest,
        unlockedBadges: Array.from(nextBadges),
      });
      await awardPoints(
        15,
        language === 'ar' ? `إنجاز عادة: ${habit.name}` : `Completed habit: ${habit.name}`,
        'habit',
        habit.id
      );
    }
  };

  const upsertCategory = async (cat: Omit<HabitCategory, 'uid' | 'createdAt' | 'updatedAt'>, isNew: boolean) => {
    if (!uid) return;
    await saveHabitCategory(uid, cat, isNew);
    showToast(language === 'ar' ? 'تم حفظ التصنيف' : 'Category saved');
  };

  const deleteCategory = async (categoryId: string) => {
    if (!uid) return;
    await removeHabitCategory(uid, categoryId);
  };

  const upsertTask = async (task: Omit<TaskItem, 'uid' | 'createdAt' | 'updatedAt'>, isNew: boolean) => {
    if (!uid) return;
    await saveTask(uid, task, isNew);
    showToast(language === 'ar' ? 'تم حفظ المهمة' : 'Task saved');
  };

  const toggleTaskComplete = async (task: TaskItem) => {
    if (!uid || !profile) return;
    const nextCompleted = !task.completed;
    await saveTask(
      uid,
      {
        ...task,
        completed: nextCompleted,
        completedAt: nextCompleted ? new Date().toISOString() : '',
      },
      false
    );
    if (nextCompleted) {
      const doneCount = tasks.filter((t) => t.completed).length + 1;
      if (doneCount >= 10) {
        const nextBadges = new Set(profile.unlockedBadges || []);
        nextBadges.add('task_master');
        await updateUserProfile(uid, { unlockedBadges: Array.from(nextBadges) });
      }
      const pts = task.priority === 'high' ? 25 : task.priority === 'medium' ? 15 : 10;
      await awardPoints(
        pts,
        language === 'ar' ? `إنجاز مهمة: ${task.title}` : `Completed task: ${task.title}`,
        'task',
        task.id
      );
    }
  };

  const postponeTask = async (task: TaskItem, newDate: string) => {
    if (!uid) return;
    await saveTask(
      uid,
      {
        ...task,
        postponedFrom: task.dueDate || todayDateKey(),
        dueDate: newDate,
      },
      false
    );
    showToast(language === 'ar' ? 'تم تأجيل المهمة' : 'Task postponed', 'info');
  };

  const deleteTask = async (taskId: string) => {
    if (!uid) return;
    await removeTask(uid, taskId);
    showToast(language === 'ar' ? 'تم حذف المهمة' : 'Task deleted', 'info');
  };

  const upsertGoal = async (goal: Omit<Goal, 'uid' | 'createdAt' | 'updatedAt'>, isNew: boolean) => {
    if (!uid || !profile) return;
    // Automatically compute progress from milestones/subtasks if present
    let progress = goal.progress;
    if (goal.milestones.length > 0) {
      let total = 0;
      let done = 0;
      for (const m of goal.milestones) {
        if (m.subTasks && m.subTasks.length > 0) {
          total += m.subTasks.length;
          done += m.subTasks.filter((s) => s.completed).length;
        } else {
          total += 1;
          if (m.completed) done += 1;
        }
      }
      progress = total > 0 ? Math.round((done / total) * 100) : goal.progress;
    }

    const nextStatus = progress === 100 && goal.status === 'active' ? 'completed' : goal.status;
    await saveGoal(uid, { ...goal, progress, status: nextStatus }, isNew);

    if (nextStatus === 'completed') {
      const nextBadges = new Set(profile.unlockedBadges || []);
      nextBadges.add('goal_achiever');
      await updateUserProfile(uid, { unlockedBadges: Array.from(nextBadges) });
      await awardPoints(
        60,
        language === 'ar' ? `تحقيق هدف: ${goal.title}` : `Goal achieved: ${goal.title}`,
        'challenge',
        goal.id
      );
    }
    showToast(language === 'ar' ? 'تم حفظ الهدف' : 'Goal saved');
  };

  const deleteGoal = async (goalId: string) => {
    if (!uid) return;
    await removeGoal(uid, goalId);
    showToast(language === 'ar' ? 'تم حذف الهدف' : 'Goal deleted', 'info');
  };

  const upsertDailyReview = async (review: Omit<DailyReview, 'uid' | 'createdAt' | 'updatedAt'>) => {
    if (!uid || !profile) return;
    const isNew = !reviews.some((r) => r.date === review.date);
    await saveDailyReview(uid, review);
    if (isNew) {
      const nextCount = reviews.length + 1;
      if (nextCount >= 5) {
        const nextBadges = new Set(profile.unlockedBadges || []);
        nextBadges.add('reflector');
        await updateUserProfile(uid, { unlockedBadges: Array.from(nextBadges) });
      }
      await awardPoints(
        20,
        language === 'ar' ? `مراجعة يوم ${review.date}` : `Daily review ${review.date}`,
        'review',
        review.date
      );
    }
    showToast(language === 'ar' ? 'تم حفظ المراجعة اليومية' : 'Daily review saved');
  };

  const upsertNote = async (note: Omit<NoteItem, 'uid' | 'createdAt' | 'updatedAt'>, isNew: boolean) => {
    if (!uid) return;
    await saveNote(uid, note, isNew);
  };

  const deleteNote = async (noteId: string) => {
    if (!uid) return;
    await removeNote(uid, noteId);
    showToast(language === 'ar' ? 'تم حذف الملاحظة' : 'Note deleted', 'info');
  };

  const upsertChallenge = async (challenge: Omit<Challenge, 'uid' | 'createdAt' | 'updatedAt'>, isNew: boolean) => {
    if (!uid) return;
    await saveChallenge(uid, challenge, isNew);
    showToast(language === 'ar' ? 'تم حفظ التحدي' : 'Challenge saved');
  };

  const toggleChallengeDate = async (challenge: Challenge, dateKey: string) => {
    if (!uid || !profile) return;
    if (challenge.status !== 'active') return;
    const exists = challenge.completedDates.includes(dateKey);
    const updatedDates = exists
      ? challenge.completedDates.filter((d) => d !== dateKey)
      : [...challenge.completedDates, dateKey];

    const completedNow = updatedDates.length >= challenge.durationDays;
    await saveChallenge(
      uid,
      {
        ...challenge,
        completedDates: updatedDates,
        status: completedNow ? 'completed' : challenge.status,
      },
      false
    );

    if (!exists) {
      await awardPoints(
        20,
        language === 'ar' ? `يوم التزام في تحدي: ${challenge.title}` : `Challenge day: ${challenge.title}`,
        'challenge',
        challenge.id
      );
    }

    if (completedNow) {
      const nextBadges = new Set(profile.unlockedBadges || []);
      nextBadges.add('challenger');
      await updateUserProfile(uid, { unlockedBadges: Array.from(nextBadges) });
      await awardPoints(
        100,
        language === 'ar' ? `إتمام تحدي: ${challenge.title}` : `Challenge completed: ${challenge.title}`,
        'challenge',
        challenge.id
      );
    }
  };

  const deleteChallenge = async (challengeId: string) => {
    if (!uid) return;
    await removeChallenge(uid, challengeId);
    showToast(language === 'ar' ? 'تم حذف التحدي' : 'Challenge deleted', 'info');
  };

  const upsertReward = async (reward: Omit<Reward, 'uid' | 'createdAt' | 'updatedAt'>, isNew: boolean) => {
    if (!uid) return;
    await saveReward(uid, reward, isNew);
    showToast(language === 'ar' ? 'تم حفظ المكافأة' : 'Reward saved');
  };

  const redeemReward = async (reward: Reward) => {
    if (!uid || !profile) return;
    if ((profile.points || 0) < reward.pointsCost) {
      showToast(language === 'ar' ? 'نقاطك الحالية غير كافية بعد' : 'Not enough points yet', 'error');
      return;
    }
    await saveReward(uid, { ...reward, redeemedCount: reward.redeemedCount + 1 }, false);
    await awardPoints(
      -reward.pointsCost,
      language === 'ar' ? `استبدال مكافأة: ${reward.title}` : `Redeemed reward: ${reward.title}`,
      'reward_redeem',
      reward.id
    );
    showToast(language === 'ar' ? `استمتع بمكافأتك: ${reward.title}` : `Enjoy your reward: ${reward.title}`);
  };

  const deleteReward = async (rewardId: string) => {
    if (!uid) return;
    await removeReward(uid, rewardId);
  };

  const addNotification = async (item: Omit<NotificationItem, 'id' | 'uid' | 'createdAt' | 'updatedAt'>) => {
    if (!uid) return;
    await createNotificationRecord(uid, item);
  };

  const markNotificationRead = async (notifId: string, read: boolean) => {
    if (!uid) return;
    await updateNotificationRecord(uid, notifId, { read });
  };

  const snoozeNotification = async (notifId: string, minutes: number) => {
    if (!uid) return;
    const until = new Date(Date.now() + minutes * 60_000).toISOString();
    await updateNotificationRecord(uid, notifId, { snoozedUntil: until, read: false });
    showToast(language === 'ar' ? `تم التأجيل لمدة ${minutes} دقيقة` : `Snoozed for ${minutes} min`, 'info');
  };

  const deleteNotification = async (notifId: string) => {
    if (!uid) return;
    await removeNotificationRecord(uid, notifId);
  };

  return (
    <DataContext.Provider
      value={{
        loading,
        habits,
        habitLogs,
        categories,
        tasks,
        goals,
        reviews,
        notes,
        challenges,
        rewards,
        pointsLedger,
        notifications,
        toasts,
        showToast,
        dismissToast,
        awardPoints,
        upsertHabit,
        deleteHabit,
        logHabitProgress,
        upsertCategory,
        deleteCategory,
        upsertTask,
        toggleTaskComplete,
        postponeTask,
        deleteTask,
        upsertGoal,
        deleteGoal,
        upsertDailyReview,
        upsertNote,
        deleteNote,
        upsertChallenge,
        toggleChallengeDate,
        deleteChallenge,
        upsertReward,
        redeemReward,
        deleteReward,
        addNotification,
        markNotificationRead,
        snoozeNotification,
        deleteNotification,
      }}
    >
      {children}
    </DataContext.Provider>
  );
};

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside DataProvider');
  return ctx;
}
