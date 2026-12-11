import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase.ts';
import { CATEGORY_PRESETS, todayDateKey } from '../lib/i18n.ts';
import { DEFAULT_PRAYERS_HABIT, PRAYERS_HABIT_ID } from '../lib/prayerHabit.ts';
import type {
  AccountStatusRecord,
  Challenge,
  DailyReview,
  GlobalSettings,
  Goal,
  Habit,
  HabitCategory,
  HabitLog,
  NoteItem,
  NotificationItem,
  PointsEntry,
  Reward,
  TaskItem,
  UserProfile,
  UserSecurityPrivate,
} from '../types/enjaz.ts';

export function makeId(prefix = 'id'): string {
  const rand =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : Math.random().toString(36).slice(2, 12);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function defaultProfile(uid: string, displayName: string, email: string, photoURL = ''): Omit<UserProfile, 'createdAt' | 'updatedAt'> {
  return {
    uid,
    displayName: (displayName || email.split('@')[0] || 'مستخدم').slice(0, 100),
    email: email.slice(0, 200),
    photoURL: photoURL.slice(0, 65000),
    role: 'user',
    language: 'ar',
    theme: 'light',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Riyadh',
    points: 0,
    level: 1,
    currentStreak: 0,
    bestStreak: 0,
    unlockedBadges: [],
    aiDataConsent: false,
    twoFactorEnabled: false,
    notificationSettings: {
      pushEnabled: false,
      habitsReminder: true,
      tasksReminder: true,
      taskDueAlert: true,
      dailyReviewReminder: true,
      dailyReviewTime: '21:30',
      bedtimeReminder: true,
      bedtimeTime: '22:45',
      prayerReminders: {
        enabled: true,
        minutesAfter: 10,
        fajr: true,
        dhuhr: true,
        asr: true,
        maghrib: true,
        isha: true,
      },
    },
    prayerSettings: {
      method: 'UmmAlQura',
      madhab: 'shafi',
      latitude: null,
      longitude: null,
      cityLabel: '',
      autoDetectLocation: true,
    },
  };
}

export async function ensureUserProfile(
  uid: string,
  displayName: string,
  email: string,
  photoURL = ''
): Promise<UserProfile> {
  const userRef = doc(db, 'users', uid);
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }

    const profileData = defaultProfile(uid, displayName, email, photoURL);
    await setDoc(userRef, {
      ...profileData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Seed default categories once on first account creation
    const batch = writeBatch(db);
    for (const preset of CATEGORY_PRESETS) {
      const catRef = doc(db, 'users', uid, 'habitCategories', preset.id);
      batch.set(catRef, {
        uid,
        nameAr: preset.nameAr,
        nameEn: preset.nameEn,
        color: preset.color,
        icon: preset.icon,
        isDefault: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const prayersRef = doc(db, 'users', uid, 'habits', PRAYERS_HABIT_ID);
    batch.set(prayersRef, {
      uid,
      name: DEFAULT_PRAYERS_HABIT.name,
      description: DEFAULT_PRAYERS_HABIT.description,
      icon: DEFAULT_PRAYERS_HABIT.icon,
      color: DEFAULT_PRAYERS_HABIT.color,
      category: DEFAULT_PRAYERS_HABIT.category,
      frequencyType: DEFAULT_PRAYERS_HABIT.frequencyType,
      specificDays: DEFAULT_PRAYERS_HABIT.specificDays,
      weeklyTarget: DEFAULT_PRAYERS_HABIT.weeklyTarget,
      targetValue: DEFAULT_PRAYERS_HABIT.targetValue,
      unit: DEFAULT_PRAYERS_HABIT.unit,
      reminderTime: DEFAULT_PRAYERS_HABIT.reminderTime,
      status: DEFAULT_PRAYERS_HABIT.status,
      currentStreak: 0,
      bestStreak: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const statusRef = doc(db, 'accountStatuses', uid);
    batch.set(statusRef, {
      uid,
      accountLabel: profileData.displayName.slice(0, 100),
      accountStatus: 'active',
      suspensionReason: '',
      lastActiveDate: todayDateKey(),
      habitsCount: 0,
      tasksCount: 0,
      goalsCount: 0,
      notesCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    const createdSnap = await getDoc(userRef);
    return createdSnap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export async function updateUserProfile(uid: string, patch: Partial<UserProfile>) {
  const userRef = doc(db, 'users', uid);
  try {
    const allowed: Record<string, unknown> = { updatedAt: serverTimestamp() };
    const keys: Array<keyof UserProfile> = [
      'displayName',
      'email',
      'photoURL',
      'language',
      'theme',
      'timezone',
      'points',
      'level',
      'currentStreak',
      'bestStreak',
      'unlockedBadges',
      'aiDataConsent',
      'twoFactorEnabled',
      'notificationSettings',
      'prayerSettings',
    ];
    for (const k of keys) {
      if (patch[k] !== undefined) {
        allowed[k] = patch[k];
      }
    }
    await updateDoc(userRef, allowed);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function getUserSecurityPrivate(uid: string): Promise<UserSecurityPrivate | null> {
  const secRef = doc(db, 'users', uid, 'private', 'security');
  try {
    const snap = await getDoc(secRef);
    return snap.exists() ? (snap.data() as UserSecurityPrivate) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}/private/security`);
  }
}

export async function saveUserSecurityPrivate(
  uid: string,
  data: { twoFactorEnabled: boolean; totpSecret: string; recoveryCodeHashes: string[] }
) {
  const secRef = doc(db, 'users', uid, 'private', 'security');
  try {
    const snap = await getDoc(secRef);
    if (snap.exists()) {
      await updateDoc(secRef, {
        twoFactorEnabled: data.twoFactorEnabled,
        totpSecret: data.totpSecret.slice(0, 128),
        recoveryCodeHashes: data.recoveryCodeHashes.slice(0, 16),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(secRef, {
        uid,
        twoFactorEnabled: data.twoFactorEnabled,
        totpSecret: data.totpSecret.slice(0, 128),
        recoveryCodeHashes: data.recoveryCodeHashes.slice(0, 16),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/private/security`);
  }
}

export async function syncAccountCounts(
  uid: string,
  counts: {
    accountLabel?: string;
    habitsCount: number;
    tasksCount: number;
    goalsCount: number;
    notesCount: number;
  }
) {
  const ref = doc(db, 'accountStatuses', uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        accountLabel: (counts.accountLabel || 'User').slice(0, 100),
        accountStatus: 'active',
        suspensionReason: '',
        lastActiveDate: todayDateKey(),
        habitsCount: counts.habitsCount,
        tasksCount: counts.tasksCount,
        goalsCount: counts.goalsCount,
        notesCount: counts.notesCount,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const data = snap.data() as AccountStatusRecord;
      if (data.accountStatus === 'active') {
        await updateDoc(ref, {
          ...(counts.accountLabel ? { accountLabel: counts.accountLabel.slice(0, 100) } : {}),
          lastActiveDate: todayDateKey(),
          habitsCount: counts.habitsCount,
          tasksCount: counts.tasksCount,
          goalsCount: counts.goalsCount,
          notesCount: counts.notesCount,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch {
    // Non-fatal background count sync
  }
}

export async function logSecurityEvent(
  uid: string,
  action: string,
  details: string,
  severity: 'info' | 'warning' | 'critical' = 'info',
  targetUid = ''
) {
  const logId = makeId('sec');
  try {
    await setDoc(doc(db, 'securityLogs', logId), {
      uid,
      action: action.slice(0, 80),
      targetUid: targetUid.slice(0, 128),
      severity,
      details: details.slice(0, 400),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Do not block primary user operation on audit log failure
  }
}

// --- Habits ---
export async function saveHabit(uid: string, habit: Omit<Habit, 'uid' | 'createdAt' | 'updatedAt'>, isNew: boolean) {
  const ref = doc(db, 'users', uid, 'habits', habit.id);
  try {
    if (isNew) {
      await setDoc(ref, {
        uid,
        name: habit.name.slice(0, 120),
        description: (habit.description || '').slice(0, 500),
        icon: (habit.icon || 'check').slice(0, 40),
        color: (habit.color || '#0f766e').slice(0, 20),
        category: habit.category.slice(0, 60),
        frequencyType: habit.frequencyType,
        specificDays: habit.specificDays.slice(0, 7),
        weeklyTarget: Math.min(7, Math.max(1, habit.weeklyTarget || 3)),
        targetValue: Math.min(10000, Math.max(1, habit.targetValue || 1)),
        unit: (habit.unit || '').slice(0, 40),
        reminderTime: (habit.reminderTime || '').slice(0, 10),
        status: habit.status || 'active',
        currentStreak: habit.currentStreak || 0,
        bestStreak: habit.bestStreak || 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: habit.name.slice(0, 120),
        description: (habit.description || '').slice(0, 500),
        icon: (habit.icon || 'check').slice(0, 40),
        color: (habit.color || '#0f766e').slice(0, 20),
        category: habit.category.slice(0, 60),
        frequencyType: habit.frequencyType,
        specificDays: habit.specificDays.slice(0, 7),
        weeklyTarget: Math.min(7, Math.max(1, habit.weeklyTarget || 3)),
        targetValue: Math.min(10000, Math.max(1, habit.targetValue || 1)),
        unit: (habit.unit || '').slice(0, 40),
        reminderTime: (habit.reminderTime || '').slice(0, 10),
        status: habit.status,
        currentStreak: habit.currentStreak,
        bestStreak: habit.bestStreak,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `users/${uid}/habits/${habit.id}`);
  }
}

export async function removeHabit(uid: string, habitId: string) {
  try {
    await deleteDoc(doc(db, 'users', uid, 'habits', habitId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/habits/${habitId}`);
  }
}

export async function saveHabitLog(
  uid: string,
  payload: { habitId: string; date: string; value: number; targetValue: number; completed: boolean; note?: string }
) {
  const logId = `${payload.habitId}_${payload.date}`;
  const ref = doc(db, 'users', uid, 'habitLogs', logId);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        value: Math.max(0, payload.value),
        targetValue: Math.max(1, payload.targetValue),
        completed: payload.completed,
        note: (payload.note || '').slice(0, 300),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid,
        habitId: payload.habitId,
        date: payload.date,
        value: Math.max(0, payload.value),
        targetValue: Math.max(1, payload.targetValue),
        completed: payload.completed,
        note: (payload.note || '').slice(0, 300),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/habitLogs/${logId}`);
  }
}

export async function saveHabitCategory(uid: string, cat: Omit<HabitCategory, 'uid' | 'createdAt' | 'updatedAt'>, isNew: boolean) {
  const ref = doc(db, 'users', uid, 'habitCategories', cat.id);
  try {
    if (isNew) {
      await setDoc(ref, {
        uid,
        nameAr: cat.nameAr.slice(0, 60),
        nameEn: cat.nameEn.slice(0, 60),
        color: cat.color.slice(0, 20),
        icon: (cat.icon || 'tag').slice(0, 40),
        isDefault: Boolean(cat.isDefault),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        nameAr: cat.nameAr.slice(0, 60),
        nameEn: cat.nameEn.slice(0, 60),
        color: cat.color.slice(0, 20),
        icon: (cat.icon || 'tag').slice(0, 40),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `users/${uid}/habitCategories/${cat.id}`);
  }
}

export async function removeHabitCategory(uid: string, categoryId: string) {
  try {
    await deleteDoc(doc(db, 'users', uid, 'habitCategories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/habitCategories/${categoryId}`);
  }
}

// --- Tasks ---
export async function saveTask(uid: string, task: Omit<TaskItem, 'uid' | 'createdAt' | 'updatedAt'>, isNew: boolean) {
  const ref = doc(db, 'users', uid, 'tasks', task.id);
  try {
    const payload = {
      title: task.title.slice(0, 200),
      description: (task.description || '').slice(0, 1000),
      dueDate: (task.dueDate || '').slice(0, 10),
      dueTime: (task.dueTime || '').slice(0, 10),
      priority: task.priority,
      category: (task.category || '').slice(0, 60),
      completed: Boolean(task.completed),
      completedAt: (task.completedAt || '').slice(0, 40),
      postponedFrom: (task.postponedFrom || '').slice(0, 20),
      linkedGoalId: (task.linkedGoalId || '').slice(0, 128),
      linkedHabitId: (task.linkedHabitId || '').slice(0, 128),
      milestoneId: (task.milestoneId || '').slice(0, 128),
      reminderMinutesBefore: Math.min(10080, Math.max(0, task.reminderMinutesBefore || 0)),
    };
    if (isNew) {
      await setDoc(ref, {
        uid,
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `users/${uid}/tasks/${task.id}`);
  }
}

export async function removeTask(uid: string, taskId: string) {
  try {
    await deleteDoc(doc(db, 'users', uid, 'tasks', taskId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/tasks/${taskId}`);
  }
}

// --- Goals ---
export async function saveGoal(uid: string, goal: Omit<Goal, 'uid' | 'createdAt' | 'updatedAt'>, isNew: boolean) {
  const ref = doc(db, 'users', uid, 'goals', goal.id);
  try {
    const payload = {
      title: goal.title.slice(0, 200),
      description: (goal.description || '').slice(0, 2000),
      horizon: goal.horizon,
      startDate: (goal.startDate || '').slice(0, 10),
      endDate: (goal.endDate || '').slice(0, 10),
      status: goal.status,
      milestones: goal.milestones.slice(0, 30),
      linkedHabitIds: (goal.linkedHabitIds || []).slice(0, 30),
      progress: Math.min(100, Math.max(0, Math.round(goal.progress))),
    };
    if (isNew) {
      await setDoc(ref, {
        uid,
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `users/${uid}/goals/${goal.id}`);
  }
}

export async function removeGoal(uid: string, goalId: string) {
  try {
    await deleteDoc(doc(db, 'users', uid, 'goals', goalId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/goals/${goalId}`);
  }
}

// --- Daily Reviews ---
export async function saveDailyReview(uid: string, review: Omit<DailyReview, 'uid' | 'createdAt' | 'updatedAt'>) {
  const ref = doc(db, 'users', uid, 'dailyReviews', review.date);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        rating: Math.min(10, Math.max(1, review.rating)),
        achievements: (review.achievements || '').slice(0, 2000),
        uncompleted: (review.uncompleted || '').slice(0, 2000),
        obstacles: (review.obstacles || '').slice(0, 2000),
        improvements: (review.improvements || '').slice(0, 2000),
        topPriorities: (review.topPriorities || []).slice(0, 5),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid,
        date: review.date,
        rating: Math.min(10, Math.max(1, review.rating)),
        achievements: (review.achievements || '').slice(0, 2000),
        uncompleted: (review.uncompleted || '').slice(0, 2000),
        obstacles: (review.obstacles || '').slice(0, 2000),
        improvements: (review.improvements || '').slice(0, 2000),
        topPriorities: (review.topPriorities || []).slice(0, 5),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/dailyReviews/${review.date}`);
  }
}

// --- Notes ---
export async function saveNote(uid: string, note: Omit<NoteItem, 'uid' | 'createdAt' | 'updatedAt'>, isNew: boolean) {
  const ref = doc(db, 'users', uid, 'notes', note.id);
  try {
    const payload = {
      title: note.title.slice(0, 200) || 'ملاحظة',
      content: (note.content || '').slice(0, 20000),
      category: (note.category || 'عام').slice(0, 60),
      pinned: Boolean(note.pinned),
    };
    if (isNew) {
      await setDoc(ref, {
        uid,
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `users/${uid}/notes/${note.id}`);
  }
}

export async function removeNote(uid: string, noteId: string) {
  try {
    await deleteDoc(doc(db, 'users', uid, 'notes', noteId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/notes/${noteId}`);
  }
}

// --- Challenges ---
export async function saveChallenge(uid: string, challenge: Omit<Challenge, 'uid' | 'createdAt' | 'updatedAt'>, isNew: boolean) {
  const ref = doc(db, 'users', uid, 'challenges', challenge.id);
  try {
    const payload = {
      title: challenge.title.slice(0, 160),
      description: (challenge.description || '').slice(0, 1000),
      durationDays: Math.min(365, Math.max(1, challenge.durationDays)),
      startDate: challenge.startDate,
      status: challenge.status,
      linkedHabitId: (challenge.linkedHabitId || '').slice(0, 128),
      linkedGoalId: (challenge.linkedGoalId || '').slice(0, 128),
      completedDates: (challenge.completedDates || []).slice(0, 366),
    };
    if (isNew) {
      await setDoc(ref, {
        uid,
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `users/${uid}/challenges/${challenge.id}`);
  }
}

export async function removeChallenge(uid: string, challengeId: string) {
  try {
    await deleteDoc(doc(db, 'users', uid, 'challenges', challengeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/challenges/${challengeId}`);
  }
}

// --- Rewards & Points ---
export async function saveReward(uid: string, reward: Omit<Reward, 'uid' | 'createdAt' | 'updatedAt'>, isNew: boolean) {
  const ref = doc(db, 'users', uid, 'rewards', reward.id);
  try {
    const payload = {
      title: reward.title.slice(0, 120),
      description: (reward.description || '').slice(0, 400),
      pointsCost: Math.max(1, reward.pointsCost),
      redeemedCount: Math.max(0, reward.redeemedCount),
    };
    if (isNew) {
      await setDoc(ref, {
        uid,
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `users/${uid}/rewards/${reward.id}`);
  }
}

export async function removeReward(uid: string, rewardId: string) {
  try {
    await deleteDoc(doc(db, 'users', uid, 'rewards', rewardId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/rewards/${rewardId}`);
  }
}

export async function addPointsLedgerEntry(
  uid: string,
  entry: Omit<PointsEntry, 'id' | 'uid' | 'createdAt'>
) {
  const id = makeId('pts');
  try {
    await setDoc(doc(db, 'users', uid, 'pointsLedger', id), {
      uid,
      amount: entry.amount,
      reason: entry.reason.slice(0, 200),
      sourceType: entry.sourceType,
      sourceId: (entry.sourceId || '').slice(0, 128),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${uid}/pointsLedger/${id}`);
  }
}

// --- Notifications ---
export async function createNotificationRecord(
  uid: string,
  item: Omit<NotificationItem, 'id' | 'uid' | 'createdAt' | 'updatedAt'>
) {
  const id = makeId('notif');
  try {
    await setDoc(doc(db, 'users', uid, 'notifications', id), {
      uid,
      type: item.type,
      title: item.title.slice(0, 200),
      body: (item.body || '').slice(0, 500),
      scheduledFor: (item.scheduledFor || '').slice(0, 40),
      read: Boolean(item.read),
      snoozedUntil: (item.snoozedUntil || '').slice(0, 40),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${uid}/notifications/${id}`);
  }
}

export async function updateNotificationRecord(
  uid: string,
  notifId: string,
  patch: { read?: boolean; snoozedUntil?: string }
) {
  try {
    await updateDoc(doc(db, 'users', uid, 'notifications', notifId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/notifications/${notifId}`);
  }
}

export async function removeNotificationRecord(uid: string, notifId: string) {
  try {
    await deleteDoc(doc(db, 'users', uid, 'notifications', notifId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/notifications/${notifId}`);
  }
}

// --- Admin & Global ---
export async function saveGlobalSettings(settings: Omit<GlobalSettings, 'updatedAt'>) {
  try {
    await setDoc(doc(db, 'globalSettings', 'platform'), {
      ...settings,
      announcementAr: (settings.announcementAr || '').slice(0, 500),
      announcementEn: (settings.announcementEn || '').slice(0, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'globalSettings/platform');
  }
}

export async function setAccountSuspension(
  targetUid: string,
  accountStatus: 'active' | 'suspended',
  suspensionReason: string
) {
  try {
    await updateDoc(doc(db, 'accountStatuses', targetUid), {
      accountStatus,
      suspensionReason: suspensionReason.slice(0, 300),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `accountStatuses/${targetUid}`);
  }
}

// --- Full Backup Export / Import / Account Deletion ---
export async function exportAllUserData(uid: string) {
  const collectionsToFetch = [
    'habits',
    'habitLogs',
    'habitCategories',
    'tasks',
    'goals',
    'dailyReviews',
    'notes',
    'challenges',
    'rewards',
    'pointsLedger',
    'notifications',
  ] as const;

  const userDoc = await getDoc(doc(db, 'users', uid));
  const result: Record<string, unknown> = {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    ownerUid: uid,
    profile: userDoc.exists() ? userDoc.data() : null,
  };

  for (const colName of collectionsToFetch) {
    const q = query(
      collection(db, 'users', uid, colName),
      where('uid', '==', uid),
      limit(1000)
    );
    const snap = await getDocs(q);
    result[colName] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  return result;
}

export async function restoreValidatedBackup(uid: string, rawJson: string) {
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('INVALID_JSON');
  }

  if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== 1) {
    throw new Error('INVALID_BACKUP_SCHEMA');
  }
  if (parsed.ownerUid && parsed.ownerUid !== uid) {
    throw new Error('BACKUP_OWNER_MISMATCH');
  }

  let importedCount = 0;

  const habits = Array.isArray(parsed.habits) ? (parsed.habits as Habit[]) : [];
  for (const h of habits.slice(0, 200)) {
    if (h?.id && h?.name) {
      await saveHabit(uid, { ...h, id: String(h.id) }, true);
      importedCount++;
    }
  }

  const tasks = Array.isArray(parsed.tasks) ? (parsed.tasks as TaskItem[]) : [];
  for (const t of tasks.slice(0, 500)) {
    if (t?.id && t?.title) {
      await saveTask(uid, { ...t, id: String(t.id) }, true);
      importedCount++;
    }
  }

  const goals = Array.isArray(parsed.goals) ? (parsed.goals as Goal[]) : [];
  for (const g of goals.slice(0, 100)) {
    if (g?.id && g?.title) {
      await saveGoal(uid, { ...g, id: String(g.id) }, true);
      importedCount++;
    }
  }

  const notes = Array.isArray(parsed.notes) ? (parsed.notes as NoteItem[]) : [];
  for (const n of notes.slice(0, 500)) {
    if (n?.id && n?.title) {
      await saveNote(uid, { ...n, id: String(n.id) }, true);
      importedCount++;
    }
  }

  const reviews = Array.isArray(parsed.dailyReviews) ? (parsed.dailyReviews as DailyReview[]) : [];
  for (const r of reviews.slice(0, 365)) {
    if (r?.date && r?.rating) {
      await saveDailyReview(uid, r);
      importedCount++;
    }
  }

  const challenges = Array.isArray(parsed.challenges) ? (parsed.challenges as Challenge[]) : [];
  for (const c of challenges.slice(0, 100)) {
    if (c?.id && c?.title && c?.startDate) {
      await saveChallenge(uid, { ...c, id: String(c.id) }, true);
      importedCount++;
    }
  }

  const rewards = Array.isArray(parsed.rewards) ? (parsed.rewards as Reward[]) : [];
  for (const rw of rewards.slice(0, 100)) {
    if (rw?.id && rw?.title) {
      await saveReward(uid, { ...rw, id: String(rw.id) }, true);
      importedCount++;
    }
  }

  return importedCount;
}

export async function purgeAllUserData(uid: string) {
  const subcollections = [
    'habitLogs',
    'habits',
    'habitCategories',
    'tasks',
    'goals',
    'dailyReviews',
    'notes',
    'challenges',
    'rewards',
    'pointsLedger',
    'notifications',
    'pushSubscriptions',
  ];

  for (const colName of subcollections) {
    const q = query(collection(db, 'users', uid, colName), where('uid', '==', uid), limit(500));
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      await deleteDoc(d.ref);
    }
  }

  try {
    await deleteDoc(doc(db, 'users', uid, 'private', 'security'));
  } catch {
    // ignore if absent
  }
  try {
    await deleteDoc(doc(db, 'accountStatuses', uid));
  } catch {
    // ignore if absent
  }
  await deleteDoc(doc(db, 'users', uid));
}
