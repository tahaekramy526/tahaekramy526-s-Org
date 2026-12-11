import React, { useEffect, useState } from 'react';
import { Compass, Crown, Flame, Heart, Moon, Sparkles, Star, User as UserIcon } from 'lucide-react';

export interface AvatarPreset {
  id: string;
  labelAr: string;
  labelEn: string;
  bgClass: string;
  textClass: string;
  icon?: 'initials' | 'compass' | 'star' | 'crown' | 'moon' | 'heart' | 'flame' | 'user';
}

export const AVATAR_PRESETS: AvatarPreset[] = [
  {
    id: 'avatar:teal-initials',
    labelAr: 'الأحرف الأولى',
    labelEn: 'Initials',
    bgClass: 'bg-teal-700',
    textClass: 'text-white',
    icon: 'initials',
  },
  {
    id: 'avatar:teal-compass',
    labelAr: 'بوصلة الإنجاز',
    labelEn: 'Compass',
    bgClass: 'bg-gradient-to-br from-teal-600 to-emerald-800',
    textClass: 'text-white',
    icon: 'compass',
  },
  {
    id: 'avatar:amber-crown',
    labelAr: 'تاج التميز',
    labelEn: 'Crown',
    bgClass: 'bg-gradient-to-br from-amber-500 to-amber-700',
    textClass: 'text-white',
    icon: 'crown',
  },
  {
    id: 'avatar:sky-star',
    labelAr: 'نجمة الطموح',
    labelEn: 'Star',
    bgClass: 'bg-gradient-to-br from-sky-600 to-blue-800',
    textClass: 'text-white',
    icon: 'star',
  },
  {
    id: 'avatar:indigo-moon',
    labelAr: 'هدوء الليل',
    labelEn: 'Crescent',
    bgClass: 'bg-gradient-to-br from-indigo-600 to-slate-800',
    textClass: 'text-white',
    icon: 'moon',
  },
  {
    id: 'avatar:rose-heart',
    labelAr: 'العافية',
    labelEn: 'Vitality',
    bgClass: 'bg-gradient-to-br from-rose-600 to-rose-800',
    textClass: 'text-white',
    icon: 'heart',
  },
  {
    id: 'avatar:orange-flame',
    labelAr: 'الشغف',
    labelEn: 'Flame',
    bgClass: 'bg-gradient-to-br from-orange-500 to-red-700',
    textClass: 'text-white',
    icon: 'flame',
  },
  {
    id: 'avatar:slate-user',
    labelAr: 'كلاسيكي',
    labelEn: 'Classic',
    bgClass: 'bg-gradient-to-br from-slate-700 to-slate-900',
    textClass: 'text-white',
    icon: 'user',
  },
];

interface UserAvatarProps {
  name?: string;
  photoURL?: string;
  sizeClass?: string;
  textClass?: string;
  iconClass?: string;
}

export const UserAvatar: React.FC<UserAvatarProps> = ({
  name = '',
  photoURL = '',
  sizeClass = 'w-9 h-9',
  textClass = 'text-xs',
  iconClass = 'w-4 h-4',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [photoURL]);

  const trimmedName = name.trim();
  const initial = trimmedName ? trimmedName.slice(0, 1).toUpperCase() : 'إ';

  const preset = AVATAR_PRESETS.find((p) => p.id === photoURL);

  if (photoURL && !photoURL.startsWith('avatar:') && !imgFailed) {
    return (
      <img
        src={photoURL}
        alt={trimmedName || 'Profile avatar'}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${sizeClass} rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800`}
      />
    );
  }

  const activePreset = preset || AVATAR_PRESETS[0];

  const renderSymbol = () => {
    switch (activePreset.icon) {
      case 'compass':
        return <Compass className={iconClass} strokeWidth={1.85} />;
      case 'crown':
        return <Crown className={iconClass} strokeWidth={1.85} />;
      case 'star':
        return <Star className={iconClass} strokeWidth={1.85} />;
      case 'moon':
        return <Moon className={iconClass} strokeWidth={1.85} />;
      case 'heart':
        return <Heart className={iconClass} strokeWidth={1.85} />;
      case 'flame':
        return <Flame className={iconClass} strokeWidth={1.85} />;
      case 'user':
        return <UserIcon className={iconClass} strokeWidth={1.85} />;
      case 'initials':
      default:
        return trimmedName ? (
          <span className={`${textClass} font-bold leading-none select-none`}>{initial}</span>
        ) : (
          <Sparkles className={iconClass} strokeWidth={1.85} />
        );
    }
  };

  return (
    <div
      className={`${sizeClass} ${activePreset.bgClass} ${activePreset.textClass} rounded-full flex items-center justify-center shrink-0 ring-1 ring-black/10 dark:ring-white/15`}
      aria-hidden="true"
    >
      {renderSymbol()}
    </div>
  );
};
