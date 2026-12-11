import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Ban,
  CheckCircle2,
  FileText,
  RefreshCw,
  Settings,
  Shield,
  Target,
  Users,
} from 'lucide-react';
import { collection, doc, getDoc, getDocs, limit, orderBy, query } from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useData } from '../contexts/DataContext.tsx';
import { db } from '../lib/firebase.ts';
import { todayDateKey } from '../lib/i18n.ts';
import {
  logSecurityEvent,
  saveGlobalSettings,
  setAccountSuspension,
} from '../services/firestoreService.ts';
import type { AccountStatusRecord, GlobalSettings, SecurityLog } from '../types/enjaz.ts';

export const AdminPage: React.FC = () => {
  const { firebaseUser, isAdmin, language, refreshProfile } = useAuth();
  const { showToast } = useData();
  const isAr = language === 'ar';
  const today = todayDateKey();

  const [accounts, setAccounts] = useState<AccountStatusRecord[]>([]);
  const [logs, setLogs] = useState<SecurityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingGlobal, setSavingGlobal] = useState(false);

  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [registrationEnabled, setRegistrationEnabled] = useState(true);
  const [aiAssistantEnabled, setAiAssistantEnabled] = useState(true);
  const [announcementAr, setAnnouncementAr] = useState('');
  const [announcementEn, setAnnouncementEn] = useState('');
  const [suspendReasons, setSuspendReasons] = useState<Record<string, string>>({});

  const loadAdminData = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const [accSnap, gsSnap, logSnap] = await Promise.all([
        getDocs(query(collection(db, 'accountStatuses'), limit(200))),
        getDoc(doc(db, 'globalSettings', 'platform')),
        getDocs(query(collection(db, 'securityLogs'), orderBy('createdAt', 'desc'), limit(60))),
      ]);

      setAccounts(accSnap.docs.map((d) => d.data() as AccountStatusRecord));
      if (gsSnap.exists()) {
        const gs = gsSnap.data() as GlobalSettings;
        setMaintenanceMode(Boolean(gs.maintenanceMode));
        setRegistrationEnabled(gs.registrationEnabled !== false);
        setAiAssistantEnabled(gs.aiAssistantEnabled !== false);
        setAnnouncementAr(gs.announcementAr || '');
        setAnnouncementEn(gs.announcementEn || '');
      }
      setLogs(logSnap.docs.map((d) => ({ id: d.id, ...d.data() } as SecurityLog)));
    } catch (err) {
      console.error('Admin load error:', err);
      showToast(isAr ? 'تعذر تحميل بيانات الإدارة' : 'Failed to load admin console', 'error');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, isAr, showToast]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const aggregates = useMemo(() => {
    const activeToday = accounts.filter((a) => a.lastActiveDate === today).length;
    const suspended = accounts.filter((a) => a.accountStatus === 'suspended').length;
    const totalHabits = accounts.reduce((s, a) => s + (a.habitsCount || 0), 0);
    const totalTasks = accounts.reduce((s, a) => s + (a.tasksCount || 0), 0);
    const totalGoals = accounts.reduce((s, a) => s + (a.goalsCount || 0), 0);
    const totalNotes = accounts.reduce((s, a) => s + (a.notesCount || 0), 0);
    return { activeToday, suspended, totalHabits, totalTasks, totalGoals, totalNotes };
  }, [accounts, today]);

  const hasStrictAdminAccess =
    isAdmin && (firebaseUser?.email || '').toLowerCase() === 'tahaekramy526@gmail.com';

  if (!hasStrictAdminAccess) {
    return (
      <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-white dark:bg-slate-900 p-8 text-center">
        <Shield className="w-8 h-8 text-rose-600 mx-auto" />
        <h1 className="mt-3 text-lg font-bold">
          {isAr ? 'الوصول مقتصر على مدير النظام' : 'Administrator Access Only'}
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {isAr ? 'لا تملك صلاحية عرض هذه الصفحة.' : 'You do not have permission to view this page.'}
        </p>
      </div>
    );
  }

  const handleSaveGlobal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setSavingGlobal(true);
    try {
      await saveGlobalSettings({
        maintenanceMode,
        registrationEnabled,
        aiAssistantEnabled,
        announcementAr,
        announcementEn,
      });
      await logSecurityEvent(
        firebaseUser.uid,
        'admin_global_settings',
        `maintenance=${maintenanceMode}, reg=${registrationEnabled}, ai=${aiAssistantEnabled}`,
        'info'
      );
      await refreshProfile();
      showToast(isAr ? 'تم حفظ الإعدادات العامة للمنصة' : 'Platform settings saved');
      await loadAdminData();
    } finally {
      setSavingGlobal(false);
    }
  };

  const handleToggleAccount = async (rec: AccountStatusRecord) => {
    if (!firebaseUser || rec.uid === firebaseUser.uid) return;
    const nextStatus = rec.accountStatus === 'active' ? 'suspended' : 'active';
    const reason =
      nextStatus === 'suspended'
        ? suspendReasons[rec.uid] || (isAr ? 'تعليق إداري' : 'Administrative suspension')
        : '';
    await setAccountSuspension(rec.uid, nextStatus, reason);
    await logSecurityEvent(
      firebaseUser.uid,
      nextStatus === 'suspended' ? 'admin_suspend_user' : 'admin_reactivate_user',
      reason || 'Account reactivated',
      nextStatus === 'suspended' ? 'warning' : 'info',
      rec.uid
    );
    showToast(
      nextStatus === 'suspended'
        ? isAr ? 'تم تعليق الحساب' : 'Account suspended'
        : isAr ? 'تم إعادة تفعيل الحساب' : 'Account reactivated',
      'info'
    );
    await loadAdminData();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">{isAr ? 'لوحة مدير النظام' : 'Platform Admin Console'}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isAr
              ? 'إحصائيات استخدام تجميعية وحالة الحسابات وإعدادات المنصة — مع عزل تام لخصوصية ملاحظات ومحتوى المستخدمين'
              : 'Aggregate platform metrics, account statuses, and global controls — user private notes and goals remain strictly isolated'}
          </p>
        </div>
        <button
          type="button"
          onClick={loadAdminData}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 self-start sm:self-auto cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{isAr ? 'تحديث البيانات' : 'Refresh'}</span>
        </button>
      </div>

      {/* Aggregate KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{isAr ? 'المستخدمون المسجلون' : 'Registered Users'}</span>
            <span className="w-8 h-8 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-400 flex items-center justify-center">
              <Users className="w-4 h-4" strokeWidth={1.85} />
            </span>
          </div>
          <div className="mt-2 text-3xl font-bold font-mono tabular-nums">{accounts.length}</div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {isAr ? `معلقون: ${aggregates.suspended}` : `Suspended: ${aggregates.suspended}`}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{isAr ? 'النشطون اليوم' : 'Active Today'}</span>
            <span className="w-8 h-8 rounded-lg bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-400 flex items-center justify-center">
              <Activity className="w-4 h-4" strokeWidth={1.85} />
            </span>
          </div>
          <div className="mt-2 text-3xl font-bold font-mono tabular-nums text-teal-700 dark:text-teal-400">
            {aggregates.activeToday}
          </div>
          <div className="mt-1 text-xs text-slate-500">{today}</div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{isAr ? 'إجمالي العادات والمهام' : 'Total Habits & Tasks'}</span>
            <span className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-400 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" strokeWidth={1.85} />
            </span>
          </div>
          <div className="mt-2 text-3xl font-bold font-mono tabular-nums">
            {aggregates.totalHabits + aggregates.totalTasks}
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {aggregates.totalHabits} {isAr ? 'عادة' : 'habits'} · {aggregates.totalTasks} {isAr ? 'مهمة' : 'tasks'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{isAr ? 'إجمالي الأهداف والملاحظات' : 'Total Goals & Notes'}</span>
            <span className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 flex items-center justify-center">
              <Target className="w-4 h-4" strokeWidth={1.85} />
            </span>
          </div>
          <div className="mt-2 text-3xl font-bold font-mono tabular-nums">
            {aggregates.totalGoals + aggregates.totalNotes}
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {aggregates.totalGoals} {isAr ? 'هدف' : 'goals'} · {aggregates.totalNotes} {isAr ? 'ملاحظة' : 'notes'}
          </div>
        </div>
      </section>

      {/* Global Settings Form */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
        <div className="flex items-center gap-2.5 mb-4">
          <span className="w-8 h-8 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-400 flex items-center justify-center">
            <Settings className="w-4 h-4" strokeWidth={1.85} />
          </span>
          <h2 className="text-base font-semibold">{isAr ? 'الإعدادات العامة للمنصة' : 'Global Platform Controls'}</h2>
        </div>

        <form onSubmit={handleSaveGlobal} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 p-3 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={maintenanceMode}
                onChange={(e) => setMaintenanceMode(e.target.checked)}
              />
              <span>{isAr ? 'وضع الصيانة المجدولة' : 'Maintenance Mode'}</span>
            </label>
            <label className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 p-3 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={registrationEnabled}
                onChange={(e) => setRegistrationEnabled(e.target.checked)}
              />
              <span>{isAr ? 'السماح بالتسجيل الجديد' : 'Allow New Registrations'}</span>
            </label>
            <label className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 p-3 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={aiAssistantEnabled}
                onChange={(e) => setAiAssistantEnabled(e.target.checked)}
              />
              <span>{isAr ? 'تفعيل المساعد الذكي' : 'Enable AI Assistant'}</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                {isAr ? 'إعلان أعلى المنصة (عربي)' : 'Platform Announcement (AR)'}
              </label>
              <input
                type="text"
                value={announcementAr}
                onChange={(e) => setAnnouncementAr(e.target.value)}
                placeholder={isAr ? 'اختياري...' : 'Optional Arabic banner...'}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                {isAr ? 'إعلان أعلى المنصة (إنجليزي)' : 'Platform Announcement (EN)'}
              </label>
              <input
                type="text"
                dir="ltr"
                value={announcementEn}
                onChange={(e) => setAnnouncementEn(e.target.value)}
                placeholder="Optional English banner..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingGlobal}
            className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
          >
            {savingGlobal ? (isAr ? 'جارٍ الحفظ...' : 'Saving...') : isAr ? 'حفظ الإعدادات العامة' : 'Save Platform Settings'}
          </button>
        </form>
      </section>

      {/* Account Status Management Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="flex items-center gap-2.5 mb-4">
          <span className="w-8 h-8 rounded-lg bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-400 flex items-center justify-center">
            <Users className="w-4 h-4" strokeWidth={1.85} />
          </span>
          <h2 className="text-base font-semibold">
            {isAr ? 'إدارة حالة الحسابات (مجهول المحتوى)' : 'Account Status Management (Metadata Only)'}
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-start">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                <th className="py-2 px-3 text-start">{isAr ? 'الاسم / المعرّف' : 'Account'}</th>
                <th className="py-2 px-3 text-start">{isAr ? 'آخر نشاط' : 'Last Active'}</th>
                <th className="py-2 px-3 text-start">{isAr ? 'الأعداد' : 'Counts (H/T/G/N)'}</th>
                <th className="py-2 px-3 text-start">{isAr ? 'الحالة' : 'Status'}</th>
                <th className="py-2 px-3 text-start">{isAr ? 'إجراء' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {accounts.map((acc) => (
                <tr key={acc.uid}>
                  <td className="py-2.5 px-3">
                    <div className="font-medium">{acc.accountLabel || 'User'}</div>
                    <div className="text-[11px] font-mono text-slate-400">{acc.uid.slice(0, 12)}...</div>
                  </td>
                  <td className="py-2.5 px-3 font-mono text-xs">{acc.lastActiveDate || '—'}</td>
                  <td className="py-2.5 px-3 font-mono text-xs tabular-nums">
                    {acc.habitsCount}/{acc.tasksCount}/{acc.goalsCount}/{acc.notesCount}
                  </td>
                  <td className="py-2.5 px-3 text-xs">
                    {acc.accountStatus === 'active' ? (
                      <span className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-400">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{isAr ? 'نشط' : 'Active'}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400">
                        <Ban className="w-3.5 h-3.5" />
                        <span>{isAr ? 'معلق' : 'Suspended'}</span>
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-3">
                    {acc.uid === firebaseUser?.uid ? (
                      <span className="text-xs text-slate-400">{isAr ? 'حسابك الحالي' : 'Current admin'}</span>
                    ) : (
                      <div className="flex items-center gap-2">
                        {acc.accountStatus === 'active' && (
                          <input
                            type="text"
                            value={suspendReasons[acc.uid] || ''}
                            onChange={(e) =>
                              setSuspendReasons((prev) => ({ ...prev, [acc.uid]: e.target.value }))
                            }
                            placeholder={isAr ? 'سبب التعليق' : 'Reason'}
                            className="w-28 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs"
                          />
                        )}
                        <button
                          type="button"
                          onClick={() => handleToggleAccount(acc)}
                          className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                            acc.accountStatus === 'active'
                              ? 'border border-rose-300 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                              : 'border border-teal-300 text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/40'
                          }`}
                        >
                          {acc.accountStatus === 'active'
                            ? isAr ? 'تعليق' : 'Suspend'
                            : isAr ? 'إعادة تفعيل' : 'Reactivate'}
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Security Audit Logs */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="flex items-center gap-2.5 mb-4">
          <span className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center">
            <FileText className="w-4 h-4" strokeWidth={1.85} />
          </span>
          <h2 className="text-base font-semibold">{isAr ? 'سجل الأحداث الأمنية' : 'Security Audit Logs'}</h2>
        </div>
        {logs.length === 0 ? (
          <p className="text-xs text-slate-500">{isAr ? 'لا توجد أحداث مسجلة بعد.' : 'No audit logs yet.'}</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {logs.map((l) => (
              <div key={l.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">{l.action}</span>
                  <span className="mx-2 text-slate-400">·</span>
                  <span className="text-slate-600 dark:text-slate-400">{l.details}</span>
                </div>
                <div className="font-mono text-slate-400">
                  {l.severity.toUpperCase()} · {l.uid.slice(0, 8)}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
