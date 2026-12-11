export interface BadgeDefinition {
  id: string;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  thresholdPoints?: number;
  icon: string;
}

export const BADGE_DEFINITIONS: BadgeDefinition[] = [
  {
    id: 'first_step',
    titleAr: 'الخطوة الأولى',
    titleEn: 'First Step',
    descAr: 'أكمل أول عادة أو مهمة بنجاح.',
    descEn: 'Complete your first habit or task.',
    icon: 'footprints',
  },
  {
    id: 'habit_builder',
    titleAr: 'صانع العادات',
    titleEn: 'Habit Builder',
    descAr: 'سجّل 10 إنجازات للعادات.',
    descEn: 'Record 10 habit completions.',
    icon: 'repeat',
  },
  {
    id: 'task_master',
    titleAr: 'منجز المهام',
    titleEn: 'Task Finisher',
    descAr: 'أكمل 10 مهام يومية.',
    descEn: 'Complete 10 daily tasks.',
    icon: 'check-circle',
  },
  {
    id: 'streak_7',
    titleAr: 'أسبوع منضبط',
    titleEn: '7-Day Rhythm',
    descAr: 'حافظ على سلسلة التزام لمدة 7 أيام.',
    descEn: 'Reach a 7-day consistency streak.',
    icon: 'flame',
  },
  {
    id: 'streak_30',
    titleAr: 'شهر من الإنجاز',
    titleEn: '30-Day Steady',
    descAr: 'حافظ على سلسلة التزام لمدة 30 يوماً.',
    descEn: 'Reach a 30-day consistency streak.',
    icon: 'award',
  },
  {
    id: 'goal_achiever',
    titleAr: 'محقق الأهداف',
    titleEn: 'Goal Achiever',
    descAr: 'أكمل هدفاً واحداً على الأقل.',
    descEn: 'Complete at least one goal.',
    icon: 'target',
  },
  {
    id: 'challenger',
    titleAr: 'متحدي النفس',
    titleEn: 'Challenger',
    descAr: 'أنهِ تحدياً شخصياً بالكامل.',
    descEn: 'Finish a personal challenge.',
    icon: 'trophy',
  },
  {
    id: 'reflector',
    titleAr: 'المتأمل اليومي',
    titleEn: 'Daily Reflector',
    descAr: 'احفظ 5 مراجعات يومية.',
    descEn: 'Save 5 daily reviews.',
    icon: 'book-open',
  },
  {
    id: 'points_500',
    titleAr: 'نجم الإنجاز (500)',
    titleEn: '500 Points',
    descAr: 'اجمع 500 نقطة إيجابية.',
    descEn: 'Earn 500 positive points.',
    thresholdPoints: 500,
    icon: 'star',
  },
  {
    id: 'points_2000',
    titleAr: 'قمة التميز (2000)',
    titleEn: '2,000 Points',
    descAr: 'اجمع 2000 نقطة إيجابية.',
    descEn: 'Earn 2,000 positive points.',
    thresholdPoints: 2000,
    icon: 'crown',
  },
];

export function computeLevelFromPoints(points: number): {
  level: number;
  currentLevelMin: number;
  nextLevelMin: number;
  progressPct: number;
  titleAr: string;
  titleEn: string;
} {
  const safePts = Math.max(0, points);
  // Fair quadratic-light curve: level 1 = 0..149, level 2 = 150..349, etc.
  let level = 1;
  let threshold = 0;
  let step = 150;
  while (safePts >= threshold + step) {
    threshold += step;
    level += 1;
    step += 75;
  }
  const currentLevelMin = threshold;
  const nextLevelMin = threshold + step;
  const progressPct = Math.min(
    100,
    Math.round(((safePts - currentLevelMin) / (nextLevelMin - currentLevelMin)) * 100)
  );

  const titlesAr = [
    'مبتدئ الطموح',
    'باني العادات',
    'مثابر متقدم',
    'منظم متمرس',
    'صاحب أثر',
    'نموذج الإنجاز',
  ];
  const titlesEn = [
    'Rising Starter',
    'Habit Builder',
    'Consistent Achiever',
    'Focused Organizer',
    'High Performer',
    'Master of Consistency',
  ];
  const idx = Math.min(titlesAr.length - 1, Math.floor((level - 1) / 2));

  return {
    level,
    currentLevelMin,
    nextLevelMin,
    progressPct,
    titleAr: titlesAr[idx],
    titleEn: titlesEn[idx],
  };
}
