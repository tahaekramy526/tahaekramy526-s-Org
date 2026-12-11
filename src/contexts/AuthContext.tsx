import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateEmail,
  updatePassword,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db, googleProvider, testConnection, authFetch } from '../lib/firebase.ts';
import {
  ensureUserProfile,
  getUserSecurityPrivate,
  logSecurityEvent,
  purgeAllUserData,
  saveUserSecurityPrivate,
  updateUserProfile,
} from '../services/firestoreService.ts';
import type {
  AccountStatusRecord,
  GlobalSettings,
  Language,
  ThemeMode,
  UserProfile,
  UserSecurityPrivate,
} from '../types/enjaz.ts';

interface AuthContextValue {
  firebaseUser: User | null;
  authReady: boolean;
  profile: UserProfile | null;
  securityPrivate: UserSecurityPrivate | null;
  accountStatus: AccountStatusRecord | null;
  globalSettings: GlobalSettings | null;
  isAdmin: boolean;
  twoFactorPending: boolean;
  language: Language;
  theme: ThemeMode;
  setLanguage: (lang: Language) => Promise<void>;
  setTheme: (theme: ThemeMode) => Promise<void>;
  refreshProfile: () => Promise<void>;
  signInGoogle: () => Promise<void>;
  signInEmail: (email: string, password: string) => Promise<void>;
  signUpEmail: (name: string, email: string, password: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  reloadVerificationState: () => Promise<boolean>;
  sendResetPassword: (email: string) => Promise<void>;
  verifyTwoFactorChallenge: (code: string) => Promise<boolean>;
  changeDisplayName: (name: string, photoURL?: string) => Promise<void>;
  changeAccountEmail: (newEmail: string) => Promise<void>;
  changeAccountPassword: (newPassword: string) => Promise<void>;
  deleteAccountCompletely: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const OWNER_ADMIN_EMAIL = 'tahaekramy526@gmail.com';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [securityPrivate, setSecurityPrivate] = useState<UserSecurityPrivate | null>(null);
  const [accountStatus, setAccountStatus] = useState<AccountStatusRecord | null>(null);
  const [globalSettings, setGlobalSettings] = useState<GlobalSettings | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [twoFactorPending, setTwoFactorPending] = useState(false);

  const [language, setLanguageState] = useState<Language>(() => {
    const saved = localStorage.getItem('enjaz_lang');
    return saved === 'en' ? 'en' : 'ar';
  });
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('enjaz_theme');
    return saved === 'dark' ? 'dark' : 'light';
  });

  // Apply lang/dir/dark to <html>
  useEffect(() => {
    const root = document.documentElement;
    root.lang = language;
    root.dir = language === 'ar' ? 'rtl' : 'ltr';
    localStorage.setItem('enjaz_lang', language);
  }, [language]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('enjaz_theme', theme);
  }, [theme]);

  // Startup Firestore connection check
  useEffect(() => {
    testConnection();
  }, []);

  const loadUserWorkspace = useCallback(async (user: User) => {
    if (!user.emailVerified) {
      setProfile(null);
      setSecurityPrivate(null);
      setTwoFactorPending(false);
      setIsAdmin(false);
      return;
    }

    // Load global settings
    try {
      const gsSnap = await getDoc(doc(db, 'globalSettings', 'platform'));
      if (gsSnap.exists()) {
        setGlobalSettings(gsSnap.data() as GlobalSettings);
      }
    } catch {
      // global settings doc may not exist yet
    }

    // Strict single-owner admin access
    const adminFlag =
      (user.email || '').toLowerCase() === OWNER_ADMIN_EMAIL && user.emailVerified;
    setIsAdmin(adminFlag);

    // Check account status
    try {
      const statusSnap = await getDoc(doc(db, 'accountStatuses', user.uid));
      if (statusSnap.exists()) {
        const st = statusSnap.data() as AccountStatusRecord;
        setAccountStatus(st);
        if (st.accountStatus === 'suspended' && !adminFlag) {
          setProfile(null);
          return;
        }
      }
    } catch {
      // ignore if first time
    }

    const loadedProfile = await ensureUserProfile(
      user.uid,
      user.displayName || '',
      user.email || '',
      user.photoURL || ''
    );
    setProfile(loadedProfile);
    if (loadedProfile.language) setLanguageState(loadedProfile.language);
    if (loadedProfile.theme) setThemeState(loadedProfile.theme);

    const sec = await getUserSecurityPrivate(user.uid);
    setSecurityPrivate(sec);

    if (sec?.twoFactorEnabled && sec.totpSecret) {
      const sessionKey = `enjaz_2fa_ok_${user.uid}`;
      const verifiedInSession = sessionStorage.getItem(sessionKey) === '1';
      setTwoFactorPending(!verifiedInSession);
    } else {
      setTwoFactorPending(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          await loadUserWorkspace(user);
        } catch (err) {
          console.error('Error loading workspace:', err);
        }
      } else {
        setProfile(null);
        setSecurityPrivate(null);
        setAccountStatus(null);
        setIsAdmin(false);
        setTwoFactorPending(false);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [loadUserWorkspace]);

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) return;
    await loadUserWorkspace(auth.currentUser);
  }, [loadUserWorkspace]);

  const setLanguage = async (lang: Language) => {
    setLanguageState(lang);
    if (firebaseUser && profile) {
      await updateUserProfile(firebaseUser.uid, { language: lang });
      setProfile((p) => (p ? { ...p, language: lang } : p));
    }
  };

  const setTheme = async (nextTheme: ThemeMode) => {
    setThemeState(nextTheme);
    if (firebaseUser && profile) {
      await updateUserProfile(firebaseUser.uid, { theme: nextTheme });
      setProfile((p) => (p ? { ...p, theme: nextTheme } : p));
    }
  };

  const signInGoogle = async () => {
    const cred = await signInWithPopup(auth, googleProvider);
    if (cred.user.emailVerified) {
      await logSecurityEvent(cred.user.uid, 'login_google', 'User signed in via Google');
    }
  };

  const signInEmail = async (email: string, password: string) => {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    if (cred.user.emailVerified) {
      await logSecurityEvent(cred.user.uid, 'login_email', 'User signed in via Email/Password');
    }
  };

  const signUpEmail = async (name: string, email: string, password: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    if (name.trim()) {
      await updateProfile(cred.user, { displayName: name.trim().slice(0, 100) });
    }
    await sendEmailVerification(cred.user);
  };

  const resendVerificationEmail = async () => {
    if (!auth.currentUser) throw new Error('Not signed in');
    await sendEmailVerification(auth.currentUser);
  };

  const reloadVerificationState = async () => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    const updatedUser = auth.currentUser;
    setFirebaseUser(updatedUser);
    if (updatedUser.emailVerified) {
      await loadUserWorkspace(updatedUser);
      await logSecurityEvent(updatedUser.uid, 'email_verified', 'User verified email address');
      return true;
    }
    return false;
  };

  const sendResetPassword = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const verifyTwoFactorChallenge = async (code: string) => {
    if (!firebaseUser || !securityPrivate) return false;
    const res = await authFetch('/api/2fa/verify', {
      method: 'POST',
      body: JSON.stringify({
        secret: securityPrivate.totpSecret,
        code: code.trim(),
        recoveryCodeHashes: securityPrivate.recoveryCodeHashes,
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.valid) {
      return false;
    }

    if (data.method === 'recovery' && data.usedHash) {
      const remaining = securityPrivate.recoveryCodeHashes.filter((h) => h !== data.usedHash);
      await saveUserSecurityPrivate(firebaseUser.uid, {
        twoFactorEnabled: true,
        totpSecret: securityPrivate.totpSecret,
        recoveryCodeHashes: remaining,
      });
      setSecurityPrivate((prev) =>
        prev ? { ...prev, recoveryCodeHashes: remaining } : prev
      );
      await logSecurityEvent(firebaseUser.uid, '2fa_recovery_used', 'Recovery code consumed', 'warning');
    }

    sessionStorage.setItem(`enjaz_2fa_ok_${firebaseUser.uid}`, '1');
    setTwoFactorPending(false);
    return true;
  };

  const changeDisplayName = async (name: string, photoURL?: string) => {
    if (!auth.currentUser || !profile) return;
    const trimmed = name.trim().slice(0, 100);
    const trimmedPhoto = photoURL !== undefined ? photoURL.trim().slice(0, 65000) : undefined;
    const authPhotoUpdate =
      trimmedPhoto !== undefined && trimmedPhoto.length <= 500
        ? { photoURL: trimmedPhoto }
        : {};
    await updateProfile(auth.currentUser, {
      displayName: trimmed,
      ...authPhotoUpdate,
    });
    await updateUserProfile(auth.currentUser.uid, {
      displayName: trimmed,
      ...(trimmedPhoto !== undefined ? { photoURL: trimmedPhoto } : {}),
    });
    setProfile((p) =>
      p
        ? {
            ...p,
            displayName: trimmed,
            ...(trimmedPhoto !== undefined ? { photoURL: trimmedPhoto } : {}),
          }
        : p
    );
  };

  const changeAccountEmail = async (newEmail: string) => {
    if (!auth.currentUser) return;
    await updateEmail(auth.currentUser, newEmail.trim());
    await updateUserProfile(auth.currentUser.uid, { email: newEmail.trim() });
    await sendEmailVerification(auth.currentUser);
    await logSecurityEvent(auth.currentUser.uid, 'email_updated', 'Account email updated');
    await refreshProfile();
  };

  const changeAccountPassword = async (newPassword: string) => {
    if (!auth.currentUser) return;
    await updatePassword(auth.currentUser, newPassword);
    await logSecurityEvent(auth.currentUser.uid, 'password_updated', 'Account password changed');
  };

  const deleteAccountCompletely = async () => {
    if (!auth.currentUser) return;
    const uid = auth.currentUser.uid;
    await logSecurityEvent(uid, 'account_deleted', 'User initiated permanent account deletion', 'warning');
    await purgeAllUserData(uid);
    sessionStorage.removeItem(`enjaz_2fa_ok_${uid}`);
    await deleteUser(auth.currentUser);
  };

  const logout = async () => {
    if (firebaseUser) {
      sessionStorage.removeItem(`enjaz_2fa_ok_${firebaseUser.uid}`);
    }
    await signOut(auth);
  };

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        authReady,
        profile,
        securityPrivate,
        accountStatus,
        globalSettings,
        isAdmin,
        twoFactorPending,
        language,
        theme,
        setLanguage,
        setTheme,
        refreshProfile,
        signInGoogle,
        signInEmail,
        signUpEmail,
        resendVerificationEmail,
        reloadVerificationState,
        sendResetPassword,
        verifyTwoFactorChallenge,
        changeDisplayName,
        changeAccountEmail,
        changeAccountPassword,
        deleteAccountCompletely,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
