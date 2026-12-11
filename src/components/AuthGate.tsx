import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Lock,
  Mail,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { EnjazLogo } from './AppIcon.tsx';

export const AuthGate: React.FC = () => {
  const {
    firebaseUser,
    twoFactorPending,
    accountStatus,
    globalSettings,
    isAdmin,
    language,
    theme,
    setLanguage,
    setTheme,
    signInGoogle,
    signInEmail,
    signUpEmail,
    resendVerificationEmail,
    reloadVerificationState,
    sendResetPassword,
    verifyTwoFactorChallenge,
    logout,
  } = useAuth();

  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [totpCode, setTotpCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const isAr = language === 'ar';

  const mapAuthError = (err: unknown): string => {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/operation-not-allowed') {
      return isAr
        ? 'تسجيل البريد الإلكتروني وكلمة المرور غير مفعّل بعد في Firebase Console (Authentication > Sign-in method). يمكنك الدخول بحساب Google الآن أو تفعيل Email/Password من لوحة Firebase.'
        : 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication > Sign-in method). You can sign in with Google right now or enable Email/Password in Firebase Console.';
    }
    if (code === 'auth/email-already-in-use') {
      return isAr ? 'هذا البريد الإلكتروني مسجل مسبقاً.' : 'This email is already registered.';
    }
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return isAr ? 'بيانات الدخول غير صحيحة.' : 'Invalid email or password.';
    }
    if (code === 'auth/weak-password') {
      return isAr ? 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.' : 'Password must be at least 6 characters.';
    }
    if (code === 'auth/too-many-requests') {
      return isAr ? 'محاولات كثيرة متتالية، يرجى الانتظار قليلاً.' : 'Too many attempts. Please wait a moment.';
    }
    return err instanceof Error ? err.message : isAr ? 'تعذر إتمام الطلب.' : 'Request failed.';
  };

  // Suspended Account screen
  if (firebaseUser && accountStatus?.accountStatus === 'suspended' && !isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-4">
        <div className="w-full max-w-md rounded-2xl border border-rose-200 dark:border-rose-900 bg-white dark:bg-slate-900 p-6">
          <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
            <span className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/60 flex items-center justify-center shrink-0">
              <AlertCircle className="w-5 h-5" />
            </span>
            <h1 className="text-lg font-semibold">
              {isAr ? 'تم تعليق هذا الحساب' : 'Account Suspended'}
            </h1>
          </div>
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {accountStatus.suspensionReason ||
              (isAr
                ? 'تم تقييد الوصول مؤقتاً من قبل الإدارة. يرجى التواصل مع الدعم.'
                : 'Access has been temporarily restricted by administration.')}
          </p>
          <button
            type="button"
            onClick={logout}
            className="mt-5 w-full rounded-lg bg-slate-900 dark:bg-slate-100 py-2.5 text-sm font-medium text-white dark:text-slate-900 cursor-pointer"
          >
            {isAr ? 'تسجيل الخروج' : 'Sign Out'}
          </button>
        </div>
      </div>
    );
  }

  // Maintenance mode screen for non-admins
  if (firebaseUser && globalSettings?.maintenanceMode && !isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-4">
        <div className="w-full max-w-md rounded-2xl border border-amber-200 dark:border-amber-900 bg-white dark:bg-slate-900 p-6">
          <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            {isAr ? 'المنصة في وضع الصيانة المجدولة' : 'Scheduled Maintenance'}
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {isAr
              ? globalSettings.announcementAr || 'نعمل على تحسين الخدمة وسنعود قريباً.'
              : globalSettings.announcementEn || 'We are performing scheduled maintenance and will return shortly.'}
          </p>
          <button
            type="button"
            onClick={logout}
            className="mt-5 w-full rounded-lg border border-slate-300 dark:border-slate-700 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            {isAr ? 'تسجيل الخروج' : 'Sign Out'}
          </button>
        </div>
      </div>
    );
  }

  // Email Verification Gate
  if (firebaseUser && !firebaseUser.emailVerified) {
    const handleCheck = async () => {
      setBusy(true);
      setError('');
      setNotice('');
      try {
        const verified = await reloadVerificationState();
        if (!verified) {
          setNotice(
            isAr
              ? 'لم يتم تأكيد البريد الإلكتروني بعد. تحقق من بريدك الوارد أو مجلد الرسائل غير المرغوبة.'
              : 'Email not verified yet. Please check your inbox or spam folder.'
          );
        }
      } catch (err) {
        setError(mapAuthError(err));
      } finally {
        setBusy(false);
      }
    };

    const handleResend = async () => {
      setBusy(true);
      setError('');
      setNotice('');
      try {
        await resendVerificationEmail();
        setNotice(
          isAr ? 'تم إرسال رابط تحقق جديد إلى بريدك.' : 'A new verification link was sent to your email.'
        );
      } catch (err) {
        setError(mapAuthError(err));
      } finally {
        setBusy(false);
      }
    };

    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-7">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 border border-teal-200/70 dark:border-teal-800/60 flex items-center justify-center shrink-0">
              <Mail className="w-5 h-5" strokeWidth={1.8} />
            </span>
            <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              {isAr ? 'تأكيد البريد الإلكتروني مطلوب' : 'Verify Your Email'}
            </h1>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {isAr
              ? `أرسلنا رابط التحقق إلى ${firebaseUser.email}. يرجى تأكيد بريدك للوصول إلى مساحة إنجاز الخاصة بك.`
              : `We sent a verification link to ${firebaseUser.email}. Please confirm it to access your private workspace.`}
          </p>

          {error && (
            <div className="mt-4 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}
          {notice && (
            <div className="mt-4 rounded-lg border border-teal-200 dark:border-teal-900 bg-teal-50 dark:bg-teal-950/40 p-3 text-xs text-teal-800 dark:text-teal-300">
              {notice}
            </div>
          )}

          <div className="mt-5 flex flex-col gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={handleCheck}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 py-2.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
              <span>{isAr ? 'لقد أكدت بريدي، متابعة' : "I've Verified, Continue"}</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleResend}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              {isAr ? 'إعادة إرسال رابط التحقق' : 'Resend Verification Email'}
            </button>
            <button
              type="button"
              onClick={logout}
              className="w-full py-2 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
            >
              {isAr ? 'تسجيل الخروج أو استخدام حساب آخر' : 'Sign out / Switch account'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2FA TOTP Gate
  if (firebaseUser && twoFactorPending) {
    const handle2FA = async (e: React.FormEvent) => {
      e.preventDefault();
      setBusy(true);
      setError('');
      try {
        const ok = await verifyTwoFactorChallenge(totpCode);
        if (!ok) {
          setError(
            isAr
              ? 'رمز المصادقة أو رمز الاسترداد غير صحيح.'
              : 'Invalid authenticator or recovery code.'
          );
        }
      } catch (err) {
        setError(mapAuthError(err));
      } finally {
        setBusy(false);
      }
    };

    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-4">
        <form
          onSubmit={handle2FA}
          className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-7"
        >
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 border border-teal-200/70 dark:border-teal-800/60 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" strokeWidth={1.8} />
            </span>
            <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              {isAr ? 'التحقق بخطوتين (2FA)' : 'Two-Factor Authentication'}
            </h1>
          </div>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            {isAr
              ? 'أدخل الرمز المكون من 6 أرقام من تطبيق المصادقة، أو أحد رموز الاسترداد.'
              : 'Enter the 6-digit code from your authenticator app, or a backup recovery code.'}
          </p>

          <div className="mt-4">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              {isAr ? 'رمز التحقق' : 'Verification Code'}
            </label>
            <input
              type="text"
              required
              autoFocus
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value)}
              placeholder="123456"
              dir="ltr"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-center font-mono text-base tracking-widest text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          {error && (
            <div className="mt-3 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="mt-5 w-full rounded-lg bg-teal-700 py-2.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
          >
            {busy ? (isAr ? 'جارٍ التحقق...' : 'Verifying...') : isAr ? 'تحقق ودخول' : 'Verify & Continue'}
          </button>

          <button
            type="button"
            onClick={logout}
            className="mt-3 w-full py-1.5 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
          >
            {isAr ? 'تسجيل الخروج' : 'Sign Out'}
          </button>
        </form>
      </div>
    );
  }

  // Primary Auth Form
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (mode === 'login') {
        await signInEmail(email, password);
      } else if (mode === 'register') {
        if (globalSettings && globalSettings.registrationEnabled === false) {
          setError(isAr ? 'التسجيل الجديد مغلق حالياً من قبل الإدارة.' : 'New registrations are currently disabled.');
          return;
        }
        await signUpEmail(name, email, password);
        setNotice(
          isAr
            ? 'تم إنشاء الحساب وإرسال رابط التحقق إلى بريدك الإلكتروني.'
            : 'Account created! A verification link has been sent to your email.'
        );
      } else {
        await sendResetPassword(email);
        setNotice(
          isAr
            ? 'تم إرسال رابط استعادة كلمة المرور إلى بريدك الإلكتروني.'
            : 'Password reset link sent to your email.'
        );
      }
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setBusy(true);
    setError('');
    try {
      await signInGoogle();
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const switchMode = (next: 'login' | 'register' | 'reset') => {
    setMode(next);
    setError('');
    setNotice('');
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Clean Top Bar */}
      <header className="flex items-center justify-between gap-8 px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur">
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <EnjazLogo className="w-8 h-8 shrink-0" />
          <span className="text-lg font-bold tracking-tight">
            {isAr ? 'إنجاز' : 'Enjaz'}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setLanguage(isAr ? 'en' : 'ar')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{isAr ? 'English' : 'العربية'}</span>
          </button>
          <button
            type="button"
            aria-label={isAr ? 'تبديل المظهر' : 'Toggle theme'}
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Centered Minimal Auth Workspace */}
      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:px-6">
        <div className="w-full max-w-md space-y-6">
          {/* Standalone Large Headline (No Box / Rectangle) */}
          <h2 className="text-2xl sm:text-3xl font-bold leading-snug text-center text-slate-900 dark:text-slate-100 text-balance">
            {isAr
              ? 'مساحة هادئة لبناء عاداتك وتنظيم يومك بثبات'
              : 'A calm workspace to build lasting habits and clarity'}
          </h2>

          {/* Sign In / Sign Up Card */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 flex flex-col justify-center">
            {mode !== 'reset' ? (
              <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 mb-6">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    mode === 'login'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {isAr ? 'تسجيل الدخول' : 'Sign In'}
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    mode === 'register'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {isAr ? 'إنشاء حساب جديد' : 'Create Account'}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline mb-5 self-start cursor-pointer"
              >
                {isAr ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
                <span>{isAr ? 'العودة لتسجيل الدخول' : 'Back to sign in'}</span>
              </button>
            )}

            <div className="mb-5">
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
                {mode === 'login'
                  ? isAr
                    ? 'مرحباً بعودتك إلى إنجاز'
                    : 'Welcome back to Enjaz'
                  : mode === 'register'
                  ? isAr
                    ? 'ابدأ رحلتك في إنجاز'
                    : 'Start your Enjaz workspace'
                  : isAr
                  ? 'استعادة كلمة المرور'
                  : 'Reset your password'}
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                {mode === 'login'
                  ? isAr
                    ? 'سجّل دخولك لمتابعة عاداتك ومهامك اليومية'
                    : 'Sign in to continue tracking your daily habits & goals'
                  : mode === 'register'
                  ? isAr
                    ? 'أنشئ مساحة عمل خاصة بك خلال ثوانٍ'
                    : 'Create your private personal workspace in seconds'
                  : isAr
                  ? 'أدخل بريدك الإلكتروني وسنرسل لك رابط الاستعادة'
                  : 'Enter your email to receive a password reset link'}
              </p>
            </div>

            {mode !== 'reset' && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleGoogle}
                  className="w-full inline-flex items-center justify-center gap-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 py-2.5 px-4 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                    <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
                  </svg>
                  <span>{isAr ? 'المتابعة باستخدام Google' : 'Continue with Google'}</span>
                </button>

                <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
                  <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                  <span>{isAr ? 'أو بالبريد الإلكتروني' : 'Or with email'}</span>
                  <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                </div>
              </>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    {isAr ? 'الاسم الكامل' : 'Full Name'}
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-slate-400 absolute top-3 start-3" />
                    <input
                      type="text"
                      required
                      autoComplete="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={isAr ? 'مثال: أحمد محمد' : 'e.g. Ahmad'}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 ps-9 pe-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  {isAr ? 'البريد الإلكتروني' : 'Email Address'}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute top-3 start-3" />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    dir="ltr"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 ps-9 pe-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>

              {mode !== 'reset' && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      {isAr ? 'كلمة المرور' : 'Password'}
                    </label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => switchMode('reset')}
                        className="inline-flex items-center gap-1 text-xs text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                      >
                        <KeyRound className="w-3 h-3" />
                        <span>{isAr ? 'نسيت كلمة المرور؟' : 'Forgot password?'}</span>
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute top-3 start-3" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      dir="ltr"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 ps-9 pe-10 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? (isAr ? 'إخفاء كلمة المرور' : 'Hide password') : isAr ? 'إظهار كلمة المرور' : 'Show password'}
                      className="absolute top-2.5 end-2.5 p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              {error && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-300">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {notice && (
                <div className="flex items-start gap-2 rounded-xl border border-teal-200 dark:border-teal-900 bg-teal-50 dark:bg-teal-950/40 p-3 text-xs text-teal-800 dark:text-teal-300">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{notice}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-xl bg-teal-700 py-2.5 px-4 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60 transition-colors cursor-pointer"
              >
                {busy
                  ? isAr
                    ? 'جارٍ التنفيذ...'
                    : 'Please wait...'
                  : mode === 'login'
                  ? isAr
                    ? 'تسجيل الدخول'
                    : 'Sign In'
                  : mode === 'register'
                  ? isAr
                    ? 'إنشاء الحساب'
                    : 'Create Account'
                  : isAr
                  ? 'إرسال رابط الاستعادة'
                  : 'Send Reset Link'}
              </button>
            </form>
          </section>
        </div>
      </main>

      <footer className="px-6 py-3.5 text-center text-xs text-slate-500 dark:text-slate-400 border-t border-slate-200/70 dark:border-slate-800/70">
        {isAr ? 'إنجاز — كل يوم خطوة نحو الأفضل' : 'Enjaz — Every Day a Step Better'}
      </footer>
    </div>
  );
};
