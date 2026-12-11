import React from 'react';
import {
  Award,
  BarChart3,
  BedDouble,
  Bell,
  BookOpen,
  Bot,
  Brain,
  Briefcase,
  Calendar,
  Check,
  CheckCircle2,
  CheckSquare,
  Clock,
  CloudSun,
  Compass,
  Crown,
  Droplets,
  Dumbbell,
  Flame,
  Footprints,
  Gift,
  HeartPulse,
  Moon,
  Repeat,
  Settings,
  ShieldCheck,
  Sparkles,
  Star,
  StickyNote,
  Sun,
  Sunrise,
  Sunset,
  Tag,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';

export interface HabitIconOption {
  id: string;
  ar: string;
  en: string;
}

export const HABIT_ICON_OPTIONS: HabitIconOption[] = [
  { id: 'check', ar: 'إنجاز', en: 'Check' },
  { id: 'book', ar: 'قراءة', en: 'Reading' },
  { id: 'droplet', ar: 'ماء', en: 'Water' },
  { id: 'dumbbell', ar: 'رياضة', en: 'Fitness' },
  { id: 'moon', ar: 'عبادة', en: 'Worship' },
  { id: 'sun', ar: 'صباح', en: 'Morning' },
  { id: 'heart', ar: 'صحة', en: 'Health' },
  { id: 'brain', ar: 'تركيز', en: 'Focus' },
  { id: 'bed', ar: 'نوم', en: 'Sleep' },
  { id: 'briefcase', ar: 'عمل', en: 'Work' },
  { id: 'compass', ar: 'تطوير', en: 'Growth' },
  { id: 'flame', ar: 'التزام', en: 'Streak' },
];

const ICON_MAP: Record<string, React.ComponentType<{ className?: string; strokeWidth?: number }>> = {
  check: Check,
  'check-circle': CheckCircle2,
  'check-square': CheckSquare,
  book: BookOpen,
  'book-open': BookOpen,
  droplet: Droplets,
  dumbbell: Dumbbell,
  moon: Moon,
  sun: Sun,
  sunrise: Sunrise,
  'cloud-sun': CloudSun,
  sunset: Sunset,
  heart: HeartPulse,
  brain: Brain,
  bed: BedDouble,
  compass: Compass,
  briefcase: Briefcase,
  tag: Tag,
  footprints: Footprints,
  repeat: Repeat,
  flame: Flame,
  award: Award,
  target: Target,
  trophy: Trophy,
  star: Star,
  crown: Crown,
  bell: Bell,
  sparkles: Sparkles,
  calendar: Calendar,
  clock: Clock,
  gift: Gift,
  zap: Zap,
  shield: ShieldCheck,
  'sticky-note': StickyNote,
  'bar-chart': BarChart3,
  bot: Bot,
  settings: Settings,
};

export const AppIcon: React.FC<{
  name?: string;
  className?: string;
  strokeWidth?: number;
}> = ({ name = 'check', className = 'w-4 h-4', strokeWidth = 1.75 }) => {
  const IconComp = ICON_MAP[name] || CheckCircle2;
  return <IconComp className={className} strokeWidth={strokeWidth} />;
};

export const EnjazLogo: React.FC<{ className?: string }> = ({ className = 'w-8 h-8' }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 64 64"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="enjazMarkGrad" x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#0D9488" />
        <stop offset="100%" stopColor="#0F5C56" />
      </linearGradient>
    </defs>
    <rect width="64" height="64" rx="15" fill="url(#enjazMarkGrad)" />
    <rect x="3.5" y="3.5" width="57" height="57" rx="12" stroke="#FFFFFF" strokeOpacity="0.16" strokeWidth="1" />
    <rect x="16" y="36" width="8.5" height="11.5" rx="2.5" fill="#99F6E4" fillOpacity="0.45" />
    <rect x="27.75" y="27.5" width="8.5" height="20" rx="2.5" fill="#CCFBF1" fillOpacity="0.72" />
    <rect x="39.5" y="17.5" width="8.5" height="30" rx="2.5" fill="#FFFFFF" />
    <path
      d="M16.5 29L28 20.5L34.5 24.5L46 14"
      stroke="#FBBF24"
      strokeWidth="2.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M41.5 13.5H46.5V18.5"
      stroke="#FBBF24"
      strokeWidth="2.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
