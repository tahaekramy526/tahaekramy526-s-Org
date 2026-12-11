import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  Clock,
  Edit3,
  Flame,
  LogOut,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  UserCog,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useData } from '../contexts/DataContext.tsx';
import { computeLevelFromPoints } from '../lib/gamification.ts';
import { processAvatarFile } from '../lib/imageUpload.ts';
import { useRotatingQuote } from '../lib/motivations.ts';
import { updateUserProfile } from '../services/firestoreService.ts';
import { AVATAR_PRESETS, UserAvatar } from './UserAvatar.tsx';
import type { NavSection } from '../types/enjaz.ts';

interface ProfileEditModalProps {
  open: boolean;
  onClose: () => void;
}

export const ProfileEditModal: React.FC<ProfileEditModalProps> = ({ open, onClose }) => {
  const { firebaseUser, profile, language, changeDisplayName, refreshProfile } = useAuth();
  const { showToast } = useData();
  const isAr = language === 'ar';

  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [photoURL, setPhotoURL] = useState(profile?.photoURL || '');
  const [timezone, setTimezone] = useState(
    profile?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Riyadh'
  );
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open && profile) {
      setDisplayName(profile.displayName || '');
      setPhotoURL(profile.photoURL || '');
      setTimezone(profile.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Riyadh');
    }
  }, [open, profile]);

  if (!open) return null;

  const timezones = [
    'Asia/Riyadh',
    'Asia/Dubai',
    'Africa/Cairo',
    'Asia/Kuwait',
    'Asia/Qatar',
    'Asia/Amman',
    'Asia/Baghdad',
    'Africa/Casablanca',
    'Europe/London',
    'Europe/Istanbul',
    'America/New_York',
    'UTC',
  ];
  if (timezone && !timezones.includes(timezone)) {
    timezones.unshift(timezone);
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingImage(true);
    try {
      const processed = await processAvatarFile(file);
      setPhotoURL(processed);
      showToast(isAr ? 'تم تجهيز الصورة، اضغط حفظ لتثبيتها' : 'Image ready, click Save to apply');
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      showToast(
        code === 'INVALID_IMAGE_TYPE'
          ? isAr ? 'يرجى اختيار ملف صورة صالح' : 'Please select a valid image file'
          : code === 'IMAGE_TOO_LARGE'
          ? isAr ? 'حجم الصورة كبير جداً (الحد الأقصى 15MB)' : 'Image is too large (max 15MB)'
          : isAr ? 'تعذر معالجة الصورة' : 'Failed to process image',
        'error'
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !displayName.trim()) return;
    setSaving(true);
    try {
      await changeDisplayName(displayName.trim(), photoURL.trim());
      await updateUserProfile(firebaseUser.uid, { timezone });
      await refreshProfile();
      showToast(isAr ? 'تم تحديث الملف الشخصي بنجاح' : 'Profile updated successfully');
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : isAr ? 'تعذر الحفظ' : 'Save failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const hasCustomUploadedPhoto = Boolean(photoURL && !photoURL.startsWith('avatar:'));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-modal-title"
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5 shadow-xl"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 flex items-center justify-center">
              <UserCog className="w-4 h-4" strokeWidth={1.85} />
            </span>
            <h2 id="profile-modal-title" className="text-base font-bold">
              {isAr ? 'تعديل الملف الشخصي والصورة' : 'Edit Profile & Photo'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Avatar Preview + Upload from Device */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <UserAvatar
              name={displayName}
              photoURL={photoURL}
              sizeClass="w-16 h-16"
              textClass="text-xl"
              iconClass="w-7 h-7"
            />
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">{displayName || (isAr ? 'مستخدم إنجاز' : 'Enjaz User')}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate" dir="ltr">
                {profile?.email}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploadingImage}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>
                {uploadingImage
                  ? isAr ? 'جارٍ الرفع...' : 'Processing...'
                  : isAr ? 'رفع صورة من الجهاز' : 'Upload Photo'}
              </span>
            </button>
            {hasCustomUploadedPhoto && (
              <button
                type="button"
                onClick={() => setPhotoURL('')}
                title={isAr ? 'إزالة الصورة' : 'Remove photo'}
                className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              {isAr ? 'الاسم المعروض' : 'Display Name'}
            </label>
            <input
              type="text"
              required
              maxLength={100}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
              {isAr ? 'أو اختر رمزاً شخصياً جاهزاً' : 'Or Choose a Preset Avatar Emblem'}
            </label>
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
              {AVATAR_PRESETS.map((preset) => {
                const selected = photoURL === preset.id || (!photoURL && preset.id === 'avatar:teal-initials');
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setPhotoURL(preset.id === 'avatar:teal-initials' ? '' : preset.id)}
                    title={isAr ? preset.labelAr : preset.labelEn}
                    className={`flex flex-col items-center justify-center p-1.5 rounded-xl border transition-all cursor-pointer ${
                      selected
                        ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/50 ring-2 ring-teal-600/30'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <UserAvatar
                      name={displayName}
                      photoURL={preset.id}
                      sizeClass="w-8 h-8"
                      textClass="text-xs"
                      iconClass="w-4 h-4"
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              {isAr ? 'المنطقة الزمنية' : 'Timezone'}
            </label>
            <select
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            >
              {timezones.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={saving || uploadingImage}
              className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
            >
              {saving ? (isAr ? 'جارٍ الحفظ...' : 'Saving...') : isAr ? 'حفظ التغييرات' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface ProfileMenuProps {
  onNavigate: (sec: NavSection) => void;
}

export const ProfileMenu: React.FC<ProfileMenuProps> = ({ onNavigate }) => {
  const { firebaseUser, profile, securityPrivate, isAdmin, language, logout } = useAuth();
  const isAr = language === 'ar';

  const [open, setOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const rotatingQuote = useRotatingQuote(language, 18000);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    if (open) {
      document.addEventListener('mousedown', onPointerDown);
      document.addEventListener('keydown', onKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const points = profile?.points ?? 0;
  const levelInfo = computeLevelFromPoints(points);
  const twoFactorEnabled = Boolean(securityPrivate?.twoFactorEnabled || profile?.twoFactorEnabled);

  const goTo = (sec: NavSection) => {
    setOpen(false);
    onNavigate(sec);
  };

  return (
    <>
      <div className="relative" ref={menuRef}>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={isAr ? 'قائمة الملف الشخصي' : 'Profile Menu'}
          className={`inline-flex items-center gap-2 rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            open
              ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/50 text-teal-800 dark:text-teal-200'
              : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <UserAvatar
            name={profile?.displayName}
            photoURL={profile?.photoURL}
            sizeClass="w-6 h-6"
            textClass="text-[11px]"
            iconClass="w-3.5 h-3.5"
          />
          <span className="hidden md:inline max-w-[110px] truncate">
            {profile?.displayName || (isAr ? 'حسابي' : 'Account')}
          </span>
          <ChevronDown
            className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
          />
        </button>

        {open && (
          <div
            role="menu"
            className="absolute end-0 mt-2 w-80 sm:w-84 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl z-50 overflow-hidden"
          >
            {/* User Identity Header */}
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50">
              <div className="flex items-start gap-3">
                <UserAvatar
                  name={profile?.displayName}
                  photoURL={profile?.photoURL}
                  sizeClass="w-12 h-12"
                  textClass="text-base"
                  iconClass="w-5 h-5"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                      {profile?.displayName || (isAr ? 'مستخدم إنجاز' : 'Enjaz User')}
                    </span>
                    {firebaseUser?.emailVerified && (
                      <CheckCircle2
                        className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0"
                        aria-label={isAr ? 'بريد موثق' : 'Verified Email'}
                      />
                    )}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5" dir="ltr">
                    {profile?.email || firebaseUser?.email}
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      <span className="truncate max-w-[120px]">{profile?.timezone || 'UTC'}</span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`inline-flex items-center gap-1 font-medium ${
                        twoFactorEnabled
                          ? 'text-teal-700 dark:text-teal-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {twoFactorEnabled ? (
                        <ShieldCheck className="w-3 h-3" />
                      ) : (
                        <ShieldAlert className="w-3 h-3" />
                      )}
                      <span>{twoFactorEnabled ? (isAr ? '2FA مفعلة' : '2FA On') : isAr ? '2FA متاحة' : '2FA Off'}</span>
                    </span>
                    {isAdmin && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-indigo-600 dark:text-indigo-400 font-medium">
                          {isAr ? 'مدير النظام' : 'Admin'}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Level, Points & Streak Snapshot */}
              <div className="mt-3.5 pt-3 border-t border-slate-200/70 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {isAr
                      ? `المستوى ${levelInfo.level}: ${levelInfo.titleAr}`
                      : `Lv.${levelInfo.level}: ${levelInfo.titleEn}`}
                  </span>
                  <div className="flex items-center gap-2 font-mono tabular-nums">
                    <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                      <Flame className="w-3.5 h-3.5" />
                      <span>{profile?.currentStreak ?? 0}</span>
                    </span>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">|</span>
                    <span className="text-teal-700 dark:text-teal-400 font-semibold">
                      {points} {isAr ? 'نقطة' : 'pts'}
                    </span>
                  </div>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-teal-600 transition-all duration-300"
                    style={{ width: `${levelInfo.progressPct}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Menu Actions */}
            <div className="p-2 space-y-0.5 text-xs font-medium">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  setEditModalOpen(true);
                }}
                className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <span className="w-7 h-7 rounded-md bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 flex items-center justify-center shrink-0">
                  <Edit3 className="w-3.5 h-3.5" strokeWidth={1.85} />
                </span>
                <span>{isAr ? 'تعديل الملف الشخصي والصورة' : 'Edit Profile & Photo'}</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => goTo('gamification')}
                className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-md bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                    <Award className="w-3.5 h-3.5" strokeWidth={1.85} />
                  </span>
                  <span>{isAr ? 'الأوسمة والمكافآت الشخصية' : 'Badges & Rewards'}</span>
                </span>
                <span className="font-mono tabular-nums text-[11px] text-slate-400">
                  {profile?.unlockedBadges?.length ?? 0}
                </span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => goTo('analytics')}
                className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <span className="w-7 h-7 rounded-md bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-400 flex items-center justify-center shrink-0">
                  <BarChart3 className="w-3.5 h-3.5" strokeWidth={1.85} />
                </span>
                <span>{isAr ? 'إحصائياتي وتقارير الأداء' : 'My Analytics & Reports'}</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => goTo('settings')}
                className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <span className="w-7 h-7 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <UserCog className="w-3.5 h-3.5" strokeWidth={1.85} />
                </span>
                <span>{isAr ? 'إعدادات الحساب والأمان والنسخ' : 'Account, Security & Backups'}</span>
              </button>

              {isAdmin && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => goTo('admin')}
                  className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <span className="w-7 h-7 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0">
                    <Shield className="w-3.5 h-3.5" strokeWidth={1.85} />
                  </span>
                  <span>{isAr ? 'لوحة مدير النظام' : 'Platform Admin Console'}</span>
                </button>
              )}
            </div>

            {/* Daily Motivation Footnote */}
            <div className="px-4 py-2.5 border-t border-slate-100 dark:border-slate-800 bg-teal-50/40 dark:bg-teal-950/20 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300 flex items-start gap-2">
              <Sparkles className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
              <span>{rotatingQuote.text}</span>
            </div>

            {/* Sign Out */}
            <div className="p-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  logout();
                }}
                className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4 shrink-0" strokeWidth={1.85} />
                <span>{isAr ? 'تسجيل الخروج' : 'Sign Out'}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      <ProfileEditModal open={editModalOpen} onClose={() => setEditModalOpen(false)} />
    </>
  );
};
