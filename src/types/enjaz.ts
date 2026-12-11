export type Language = 'ar' | 'en';
export type ThemeMode = 'light' | 'dark';

export type PrayerMethodKey =
  | 'UmmAlQura'
  | 'MuslimWorldLeague'
  | 'Egyptian'
  | 'Karachi'
  | 'NorthAmerica'
  | 'Dubai'
  | 'Kuwait'
  | 'Qatar'
  | 'Singapore'
  | 'Turkey'
  | 'Tehran'
  | 'MoonsightingCommittee';

export interface NotificationSettings {
  pushEnabled: boolean;
  habitsReminder: boolean;
  tasksReminder: boolean;
  taskDueAlert: boolean;
  dailyReviewReminder: boolean;
  dailyReviewTime: string; // HH:mm
  bedtimeReminder: boolean;
  bedtimeTime: string; // HH:mm
  prayerReminders: {
    enabled: boolean;
    minutesAfter: number;
    fajr: boolean;
    dhuhr: boolean;
    asr: boolean;
    maghrib: boolean;
    isha: boolean;
  };
}

export interface PrayerSettings {
  method: PrayerMethodKey;
  madhab: 'shafi' | 'hanafi';
  latitude: number | null;
  longitude: number | null;
  cityLabel: string;
  autoDetectLocation: boolean;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  role: 'user';
  language: Language;
  theme: ThemeMode;
  timezone: string;
  points: number;
  level: number;
  currentStreak: number;
  bestStreak: number;
  unlockedBadges: string[];
  aiDataConsent: boolean;
  twoFactorEnabled: boolean;
  notificationSettings: NotificationSettings;
  prayerSettings: PrayerSettings;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserSecurityPrivate {
  uid: string;
  twoFactorEnabled: boolean;
  totpSecret: string;
  recoveryCodeHashes: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface HabitCategory {
  id: string;
  uid: string;
  nameAr: string;
  nameEn: string;
  color: string;
  icon: string;
  isDefault: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type HabitFrequencyType = 'daily' | 'specific_days' | 'weekly_target';
export type HabitStatus = 'active' | 'paused' | 'archived';

export interface Habit {
  id: string;
  uid: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  category: string;
  frequencyType: HabitFrequencyType;
  specificDays: number[]; // 0=Sun..6=Sat
  weeklyTarget: number;
  targetValue: number;
  unit: string;
  reminderTime: string;
  status: HabitStatus;
  currentStreak: number;
  bestStreak: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface HabitLog {
  id: string;
  uid: string;
  habitId: string;
  date: string; // YYYY-MM-DD
  value: number;
  targetValue: number;
  completed: boolean;
  note: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type TaskPriority = 'high' | 'medium' | 'low';

export interface TaskItem {
  id: string;
  uid: string;
  title: string;
  description: string;
  dueDate: string; // YYYY-MM-DD or ''
  dueTime: string; // HH:mm or ''
  priority: TaskPriority;
  category: string;
  completed: boolean;
  completedAt: string;
  postponedFrom: string;
  linkedGoalId: string;
  linkedHabitId: string;
  milestoneId: string;
  reminderMinutesBefore: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GoalSubTask {
  id: string;
  title: string;
  completed: boolean;
}

export interface GoalMilestone {
  id: string;
  title: string;
  dueDate: string;
  completed: boolean;
  subTasks: GoalSubTask[];
}

export type GoalHorizon = 'short' | 'medium' | 'long';
export type GoalStatus = 'active' | 'completed' | 'paused' | 'cancelled';

export interface Goal {
  id: string;
  uid: string;
  title: string;
  description: string;
  horizon: GoalHorizon;
  startDate: string;
  endDate: string;
  status: GoalStatus;
  milestones: GoalMilestone[];
  linkedHabitIds: string[];
  progress: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DailyReview {
  id: string;
  uid: string;
  date: string; // YYYY-MM-DD
  rating: number; // 1..10
  achievements: string;
  uncompleted: string;
  obstacles: string;
  improvements: string;
  topPriorities: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NoteItem {
  id: string;
  uid: string;
  title: string;
  content: string;
  category: string;
  pinned: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ChallengeStatus = 'active' | 'paused' | 'completed' | 'abandoned';

export interface Challenge {
  id: string;
  uid: string;
  title: string;
  description: string;
  durationDays: number;
  startDate: string;
  status: ChallengeStatus;
  linkedHabitId: string;
  linkedGoalId: string;
  completedDates: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Reward {
  id: string;
  uid: string;
  title: string;
  description: string;
  pointsCost: number;
  redeemedCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PointsEntry {
  id: string;
  uid: string;
  amount: number;
  reason: string;
  sourceType: 'habit' | 'task' | 'challenge' | 'review' | 'badge' | 'reward_redeem';
  sourceId: string;
  createdAt?: unknown;
}

export interface NotificationItem {
  id: string;
  uid: string;
  type: 'habit' | 'task' | 'review' | 'sleep' | 'prayer' | 'system';
  title: string;
  body: string;
  scheduledFor: string;
  read: boolean;
  snoozedUntil: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AccountStatusRecord {
  uid: string;
  accountLabel: string;
  accountStatus: 'active' | 'suspended';
  suspensionReason: string;
  lastActiveDate: string;
  habitsCount: number;
  tasksCount: number;
  goalsCount: number;
  notesCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GlobalSettings {
  maintenanceMode: boolean;
  registrationEnabled: boolean;
  aiAssistantEnabled: boolean;
  announcementAr: string;
  announcementEn: string;
  updatedAt?: unknown;
}

export interface SecurityLog {
  id: string;
  uid: string;
  action: string;
  targetUid: string;
  severity: 'info' | 'warning' | 'critical';
  details: string;
  createdAt?: unknown;
}

export type NavSection =
  | 'dashboard'
  | 'habits'
  | 'tasks'
  | 'goals'
  | 'calendar'
  | 'notifications'
  | 'review'
  | 'notes'
  | 'challenges'
  | 'gamification'
  | 'analytics'
  | 'assistant'
  | 'settings'
  | 'admin';
