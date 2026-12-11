import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  KeyRound,
  Lock,
  ShieldCheck,
  Trash2,
  Upload,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useData } from '../contexts/DataContext.tsx';
import { authFetch } from '../lib/firebase.ts';
import { todayDateKey } from '../lib/i18n.ts';
import { processAvatarFile } from '../lib/imageUpload.ts';
import {
  exportAllUserData,
  logSecurityEvent,
  restoreValidatedBackup,
  saveUserSecurityPrivate,
  updateUserProfile,
} from '../services/firestoreService.ts';
import { AVATAR_PRESETS, UserAvatar } from '../components/UserAvatar.tsx';

interface TwoFactorSetupState {
  secret: string;
  otpauthUrl: string;
  qrDataUrl: string;
  recoveryCodes: string[];
  recoveryCodeHashes: string[];
}

export const SettingsPage: React.FC = () => {
  const {
    firebaseUser,
    profile,
    securityPrivate,
    language,
    theme,
    setLanguage,
    setTheme,
    refreshProfile,
    changeDisplayName,
    changeAccountEmail,
    changeAccountPassword,
    sendResetPassword,
    deleteAccountCompletely,
  } = useAuth();
  const { habits, tasks, goals, notes, showToast } = useData();
  const isAr = language === 'ar';

  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [photoURL, setPhotoURL] = useState(profile?.photoURL || '');
  const [timezone, setTimezone] = useState(
    profile?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Riyadh'
  );
  const [newEmail, setNewEmail] = useState(profile?.email || '');
  const [newPassword, setNewPassword] = useState('');

  const [setup2FA, setSetup2FA] = useState<TwoFactorSetupState | null>(null);
  const [verify2FACode, setVerify2FACode] = useState('');
  const [disable2FACode, setDisable2FACode] = useState('');
  const [busy, setBusy] = useState(false);

  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [backupMessage, setBackupMessage] = useState('');
  const [backupError, setBackupError] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const avatarFileInputRef = useRef<HTMLInputElement | null>(null);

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

  const handleAvatarFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const processed = await processAvatarFile(file);
      setPhotoURL(processed);
      showToast(isAr ? 'تم رفع الصورة، اضغط حفظ التغييرات لتثبيتها' : 'Photo uploaded, click Save Profile to apply');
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
      setUploadingPhoto(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setBusy(true);
    try {
      await changeDisplayName(displayName, photoURL);
      await updateUserProfile(firebaseUser.uid, { timezone });
      await refreshProfile();
      showToast(isAr ? 'تم تحديث الملف الشخصي' : 'Profile updated');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleEmailUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmail.trim()) return;
    setBusy(true);
    try {
      await changeAccountEmail(newEmail);
      showToast(isAr ? 'تم تحديث البريد وإرسال رابط التحقق' : 'Email updated & verification sent');
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      showToast(
        code === 'auth/requires-recent-login'
          ? isAr
            ? 'لحماية حسابك، يرجى تسجيل الخروج والدخول مجدداً قبل تغيير البريد.'
            : 'Please sign out and sign back in before changing email.'
          : err instanceof Error
          ? err.message
          : 'Failed',
        'error'
      );
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) return;
    setBusy(true);
    try {
      await changeAccountPassword(newPassword);
      setNewPassword('');
      showToast(isAr ? 'تم تغيير كلمة المرور بنجاح' : 'Password updated');
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      showToast(
        code === 'auth/requires-recent-login'
          ? isAr
            ? 'يرجى تسجيل الخروج والدخول مجدداً قبل تغيير كلمة المرور.'
            : 'Please sign out and sign back in before changing password.'
          : err instanceof Error
          ? err.message
          : 'Failed',
        'error'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleStart2FA = async () => {
    setBusy(true);
    try {
      const res = await authFetch('/api/2fa/setup', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '2FA setup failed');
      setSetup2FA(data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '2FA setup failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirm2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !setup2FA) return;
    setBusy(true);
    try {
      const res = await authFetch('/api/2fa/verify', {
        method: 'POST',
        body: JSON.stringify({
          secret: setup2FA.secret,
          code: verify2FACode.trim(),
          recoveryCodeHashes: [],
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.valid) {
        showToast(isAr ? 'رمز التحقق غير صحيح' : 'Invalid verification code', 'error');
        setBusy(false);
        return;
      }

      await saveUserSecurityPrivate(firebaseUser.uid, {
        twoFactorEnabled: true,
        totpSecret: setup2FA.secret,
        recoveryCodeHashes: setup2FA.recoveryCodeHashes,
      });
      await updateUserProfile(firebaseUser.uid, { twoFactorEnabled: true });
      sessionStorage.setItem(`enjaz_2fa_ok_${firebaseUser.uid}`, '1');
      await logSecurityEvent(firebaseUser.uid, '2fa_enabled', 'TOTP 2FA enabled', 'info');
      setSetup2FA(null);
      setVerify2FACode('');
      await refreshProfile();
      showToast(isAr ? 'تم تفعيل التحقق بخطوتين (2FA) بنجاح' : '2FA enabled successfully');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDisable2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !securityPrivate) return;
    setBusy(true);
    try {
      const res = await authFetch('/api/2fa/verify', {
        method: 'POST',
        body: JSON.stringify({
          secret: securityPrivate.totpSecret,
          code: disable2FACode.trim(),
          recoveryCodeHashes: securityPrivate.recoveryCodeHashes,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.valid) {
        showToast(isAr ? 'أدخل رمز مصادقة صحيح لتعطيل 2FA' : 'Enter a valid 2FA or recovery code to disable', 'error');
        setBusy(false);
        return;
      }

      await saveUserSecurityPrivate(firebaseUser.uid, {
        twoFactorEnabled: false,
        totpSecret: '',
        recoveryCodeHashes: [],
      });
      await updateUserProfile(firebaseUser.uid, { twoFactorEnabled: false });
      sessionStorage.removeItem(`enjaz_2fa_ok_${firebaseUser.uid}`);
      await logSecurityEvent(firebaseUser.uid, '2fa_disabled', 'TOTP 2FA disabled', 'info');
      setDisable2FACode('');
      await refreshProfile();
      showToast(isAr ? 'تم إيقاف التحقق بخطوتين' : '2FA disabled', 'info');
    } finally {
      setBusy(false);
    }
  };

  const handleExportJson = async () => {
    if (!firebaseUser) return;
    setBusy(true);
    try {
      const payload = await exportAllUserData(firebaseUser.uid);
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `enjaz-backup-${todayDateKey()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(isAr ? 'تم تصدير النسخة الاحتياطية JSON' : 'JSON backup exported');
    } finally {
      setBusy(false);
    }
  };

  const handleExportCsv = () => {
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows: string[] = [
      ['Type', 'Title', 'Category', 'StatusOrDone', 'DateOrProgress'].map(esc).join(','),
    ];
    for (const h of habits) {
      rows.push(['Habit', h.name, h.category, h.status, `${h.currentStreak}d`].map(esc).join(','));
    }
    for (const t of tasks) {
      rows.push(['Task', t.title, t.category, t.completed ? 'completed' : 'pending', t.dueDate].map(esc).join(','));
    }
    for (const g of goals) {
      rows.push(['Goal', g.title, g.horizon, g.status, `${g.progress}%`].map(esc).join(','));
    }
    for (const n of notes) {
      rows.push(['Note', n.title, n.category, n.pinned ? 'pinned' : 'normal', ''].map(esc).join(','));
    }
    // UTF-8 BOM for proper Arabic display in Excel
    const blob = new Blob(['\uFEFF' + rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `enjaz-summary-${todayDateKey()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(isAr ? 'تم تصدير ملف CSV' : 'CSV exported');
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !firebaseUser) return;
    setBackupError('');
    setBackupMessage('');
    try {
      const text = await file.text();
      const count = await restoreValidatedBackup(firebaseUser.uid, text);
      setBackupMessage(
        isAr ? `تم استيراد ${count} سجل بنجاح والتحقق من تطابق المالك.` : `Restored ${count} records with owner validation.`
      );
      showToast(isAr ? 'تمت استعادة النسخة الاحتياطية' : 'Backup restored');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'BACKUP_OWNER_MISMATCH') {
        setBackupError(
          isAr
            ? 'مرفوض أمنياً: ملف النسخة الاحتياطية ينتمي إلى حساب مستخدم آخر.'
            : 'Security rejected: Backup belongs to a different user account.'
        );
      } else if (msg === 'INVALID_BACKUP_SCHEMA' || msg === 'INVALID_JSON') {
        setBackupError(isAr ? 'صيغة ملف النسخة الاحتياطية غير صالحة.' : 'Invalid backup file format or schema.');
      } else {
        setBackupError(msg || (isAr ? 'فشل الاستيراد.' : 'Import failed.'));
      }
    } finally {
      e.target.value = '';
    }
  };

  const handleDeleteAccount = async () => {
    const expected = isAr ? 'حذف' : 'DELETE';
    if (deleteConfirmText.trim() !== expected) {
      showToast(
        isAr ? `يرجى كتابة كلمة "${expected}" للتأكيد` : `Please type "${expected}" to confirm`,
        'error'
      );
      return;
    }
    setBusy(true);
    try {
      await deleteAccountCompletely();
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      showToast(
        code === 'auth/requires-recent-login'
          ? isAr
            ? 'لأمانك، سجّل الخروج ثم ادخل مجدداً قبل حذف الحساب نهائياً.'
            : 'For security, please sign out and back in before deleting your account.'
          : err instanceof Error
          ? err.message
          : 'Failed',
        'error'
      );
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-xl font-bold">{isAr ? 'الإعدادات والنسخ الاحتياطي' : 'Settings & Backup'}</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          {isAr
            ? 'إدارة الحساب، اللغة والمظهر، المصادقة الثنائية 2FA، والنسخ الاحتياطي الكامل'
            : 'Manage profile, preferences, TOTP 2FA security, and full data backups'}
        </p>
      </div>

      {/* Profile & Preferences */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-400 flex items-center justify-center">
            <UserIcon className="w-4 h-4" strokeWidth={1.85} />
          </span>
          <h2 className="text-base font-semibold">{isAr ? 'الملف الشخصي والتفضيلات' : 'Profile & Preferences'}</h2>
        </div>

        <form onSubmit={handleSaveProfile} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <UserAvatar
                name={displayName}
                photoURL={photoURL}
                sizeClass="w-14 h-14"
                textClass="text-lg"
                iconClass="w-6 h-6"
              />
              <div className="min-w-0">
                <div className="text-sm font-semibold truncate">{displayName || profile?.displayName}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate" dir="ltr">
                  {profile?.email}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {AVATAR_PRESETS.map((preset) => {
                const selected = photoURL === preset.id || (!photoURL && preset.id === 'avatar:teal-initials');
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setPhotoURL(preset.id === 'avatar:teal-initials' ? '' : preset.id)}
                    title={isAr ? preset.labelAr : preset.labelEn}
                    className={`p-1 rounded-full border transition-all cursor-pointer ${
                      selected
                        ? 'border-teal-600 ring-2 ring-teal-600/30 scale-105'
                        : 'border-transparent hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <UserAvatar
                      name={displayName}
                      photoURL={preset.id}
                      sizeClass="w-7 h-7"
                      textClass="text-[11px]"
                      iconClass="w-3.5 h-3.5"
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              {isAr ? 'الاسم المعروض' : 'Display Name'}
            </label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              {isAr ? 'الصورة الشخصية من الجهاز' : 'Profile Photo from Device'}
            </label>
            <input
              ref={avatarFileInputRef}
              type="file"
              accept="image/*"
              onChange={handleAvatarFileSelected}
              className="hidden"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={uploadingPhoto}
                onClick={() => avatarFileInputRef.current?.click()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>
                  {uploadingPhoto
                    ? isAr ? 'جارٍ المعالجة...' : 'Processing...'
                    : photoURL && !photoURL.startsWith('avatar:')
                    ? isAr ? 'تغيير الصورة من الجهاز' : 'Change Photo'
                    : isAr ? 'اختر صورة من الجهاز' : 'Upload from Device'}
                </span>
              </button>
              {photoURL && !photoURL.startsWith('avatar:') && (
                <button
                  type="button"
                  onClick={() => setPhotoURL('')}
                  title={isAr ? 'إزالة الصورة' : 'Remove photo'}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 p-2 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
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
          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={() => setLanguage(isAr ? 'en' : 'ar')}
              className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 py-2 px-3 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {isAr ? 'اللغة: العربية' : 'Language: English'}
            </button>
            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 py-2 px-3 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {theme === 'dark' ? (isAr ? 'المظهر: داكن' : 'Theme: Dark') : isAr ? 'المظهر: فاتح' : 'Theme: Light'}
            </button>
          </div>
          <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-2">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(profile?.aiDataConsent)}
                onChange={async (e) => {
                  if (!firebaseUser) return;
                  await updateUserProfile(firebaseUser.uid, { aiDataConsent: e.target.checked });
                  await refreshProfile();
                  showToast(isAr ? 'تم تحديث تفضيل الذكاء الاصطناعي' : 'AI privacy preference updated');
                }}
                className="rounded border-slate-300 text-teal-700"
              />
              <span>
                {isAr
                  ? 'السماح لمساعد إنجاز الذكي بتحليل ملخص بياناتي عند طلبي'
                  : 'Allow Enjaz AI Assistant to analyze my progress summary on request'}
              </span>
            </label>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
            >
              {isAr ? 'حفظ التغييرات' : 'Save Profile'}
            </button>
          </div>
        </form>
      </section>

      {/* Email & Password Security */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-lg bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-400 flex items-center justify-center">
            <KeyRound className="w-4 h-4" strokeWidth={1.85} />
          </span>
          <h2 className="text-base font-semibold">{isAr ? 'البريد الإلكتروني وكلمة المرور' : 'Email & Password'}</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <form onSubmit={handleEmailUpdate} className="space-y-2.5">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              {isAr ? 'تحديث البريد الإلكتروني' : 'Update Email Address'}
            </label>
            <div className="flex gap-2">
              <input
                type="email"
                dir="ltr"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
              >
                {isAr ? 'تحديث' : 'Update'}
              </button>
            </div>
          </form>

          <form onSubmit={handlePasswordUpdate} className="space-y-2.5">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              {isAr ? 'تغيير كلمة المرور (6 أحرف فأكثر)' : 'Change Password (min 6 chars)'}
            </label>
            <div className="flex gap-2">
              <input
                type="password"
                dir="ltr"
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={busy || newPassword.length < 6}
                className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
              >
                {isAr ? 'حفظ' : 'Change'}
              </button>
            </div>
            {profile?.email && (
              <button
                type="button"
                onClick={async () => {
                  await sendResetPassword(profile.email);
                  showToast(isAr ? 'تم إرسال رابط استعادة كلمة المرور لبريدك' : 'Reset link sent to email');
                }}
                className="text-xs text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
              >
                {isAr ? 'إرسال رابط إعادة تعيين كلمة المرور للبريد' : 'Send password reset email'}
              </button>
            )}
          </form>
        </div>
      </section>

      {/* Two-Factor Authentication (TOTP + Recovery Codes) */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-400 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" strokeWidth={1.85} />
            </span>
            <h2 className="text-base font-semibold">
              {isAr ? 'التحقق بخطوتين (TOTP 2FA)' : 'Two-Factor Authentication (TOTP)'}
            </h2>
          </div>
          <span
            className={`text-xs font-medium ${
              securityPrivate?.twoFactorEnabled
                ? 'text-teal-700 dark:text-teal-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {securityPrivate?.twoFactorEnabled
              ? isAr ? 'مفعّل' : 'Enabled'
              : isAr ? 'غير مفعّل' : 'Disabled'}
          </span>
        </div>

        {!securityPrivate?.twoFactorEnabled && !setup2FA && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {isAr
                ? 'أضف طبقة حماية إضافية باستخدام Google Authenticator أو Authy مع 8 رموز استرداد احتياطية.'
                : 'Add TOTP protection with Google Authenticator or Authy plus 8 backup recovery codes.'}
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={handleStart2FA}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{isAr ? 'إعداد التحقق بخطوتين' : 'Set Up 2FA'}</span>
            </button>
          </div>
        )}

        {setup2FA && (
          <div className="rounded-lg border border-teal-200 dark:border-teal-900 bg-slate-50 dark:bg-slate-950 p-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div className="flex flex-col items-center justify-center bg-white p-3 rounded-lg border border-slate-200">
                <img src={setup2FA.qrDataUrl} alt="TOTP QR" className="w-40 h-40" />
                <div className="mt-2 text-[11px] font-mono text-slate-700 break-all text-center">
                  {setup2FA.secret}
                </div>
              </div>
              <div className="space-y-2">
                <div className="text-xs font-semibold">
                  {isAr ? 'رموز الاسترداد الاحتياطية (احفظها بأمان):' : 'Backup Recovery Codes (Save securely):'}
                </div>
                <div className="grid grid-cols-2 gap-1.5 font-mono text-xs bg-white dark:bg-slate-900 p-2.5 rounded border border-slate-200 dark:border-slate-800" dir="ltr">
                  {setup2FA.recoveryCodes.map((c) => (
                    <span key={c}>{c}</span>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(setup2FA.recoveryCodes.join('\n'));
                    showToast(isAr ? 'تم نسخ رموز الاسترداد' : 'Recovery codes copied');
                  }}
                  className="inline-flex items-center gap-1 text-xs text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  <span>{isAr ? 'نسخ الرموز' : 'Copy codes'}</span>
                </button>
              </div>
            </div>

            <form onSubmit={handleConfirm2FA} className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                required
                dir="ltr"
                value={verify2FACode}
                onChange={(e) => setVerify2FACode(e.target.value)}
                placeholder={isAr ? 'أدخل الرمز المكون من 6 أرقام من التطبيق' : 'Enter 6-digit code from app'}
                className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono"
              />
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap cursor-pointer"
              >
                {isAr ? 'تأكيد وتفعيل 2FA' : 'Verify & Enable'}
              </button>
              <button
                type="button"
                onClick={() => setSetup2FA(null)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs cursor-pointer"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
            </form>
          </div>
        )}

        {securityPrivate?.twoFactorEnabled && (
          <form onSubmit={handleDisable2FA} className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1">
            <input
              type="text"
              required
              dir="ltr"
              value={disable2FACode}
              onChange={(e) => setDisable2FACode(e.target.value)}
              placeholder={isAr ? 'أدخل رمز المصادقة لتعطيل 2FA' : 'Enter 2FA code to disable'}
              className="flex-1 max-w-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono"
            />
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg border border-rose-300 dark:border-rose-800 px-4 py-2 text-xs font-medium text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
            >
              {isAr ? 'إيقاف التحقق بخطوتين' : 'Disable 2FA'}
            </button>
          </form>
        )}
      </section>

      {/* Backup & Restore */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 flex items-center justify-center">
            <Download className="w-4 h-4" strokeWidth={1.85} />
          </span>
          <h2 className="text-base font-semibold">{isAr ? 'النسخ الاحتياطي والاستعادة' : 'Backup & Restore'}</h2>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          {isAr
            ? 'صدّر كامل بياناتك كملف JSON للاستعادة الآمنة لحسابك فقط، أو صدّر ملخصاً بصيغة CSV.'
            : 'Export a complete JSON backup bound to your account UID, or download a CSV summary.'}
        </p>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isAr ? 'تصدير نسخة كاملة (JSON)' : 'Export Full Backup (JSON)'}</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isAr ? 'تصدير جدول (CSV)' : 'Export Summary (CSV)'}</span>
          </button>
          <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>{isAr ? 'استعادة من ملف JSON' : 'Restore from JSON'}</span>
            <input type="file" accept="application/json" onChange={handleImportJson} className="hidden" />
          </label>
        </div>

        {backupMessage && (
          <div className="flex items-center gap-2 rounded-lg border border-teal-200 dark:border-teal-900 bg-teal-50 dark:bg-teal-950/40 p-3 text-xs text-teal-800 dark:text-teal-300">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{backupMessage}</span>
          </div>
        )}
        {backupError && (
          <div className="flex items-center gap-2 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-300">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{backupError}</span>
          </div>
        )}
      </section>

      {/* Danger Zone: Delete Account */}
      <section className="rounded-xl border border-rose-200 dark:border-rose-900 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-3">
        <div className="flex items-center gap-2.5 text-rose-600 dark:text-rose-400">
          <span className="w-8 h-8 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center">
            <Trash2 className="w-4 h-4" strokeWidth={1.85} />
          </span>
          <h2 className="text-base font-semibold">{isAr ? 'حذف الحساب نهائياً' : 'Delete Account Permanently'}</h2>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          {isAr
            ? 'سيتم مسح جميع عاداتك ومهامك وأهدافك وملاحظاتك وسجلاتك بشكل دائم لا يمكن التراجع عنه. اكتب "حذف" لتأكيد العملية.'
            : 'All your habits, tasks, goals, notes, and logs will be permanently deleted. Type "DELETE" to confirm.'}
        </p>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={deleteConfirmText}
            onChange={(e) => setDeleteConfirmText(e.target.value)}
            placeholder={isAr ? 'اكتب: حذف' : 'Type: DELETE'}
            className="max-w-xs rounded-lg border border-rose-300 dark:border-rose-800 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
          />
          <button
            type="button"
            disabled={busy}
            onClick={handleDeleteAccount}
            className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-60 cursor-pointer"
          >
            {isAr ? 'حذف حسابي وجميع بياناتي' : 'Permanently Delete Account'}
          </button>
        </div>
      </section>
    </div>
  );
};
