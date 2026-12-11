import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  Check,
  Clock,
  Compass,
  Info,
  MapPin,
  Send,
  Trash2,
} from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useData } from '../contexts/DataContext.tsx';
import { authFetch, db } from '../lib/firebase.ts';
import {
  calculatePrayerTimes,
  MANUAL_CITY_PRESETS,
  PRAYER_METHOD_OPTIONS,
} from '../lib/prayerTimes.ts';
import { updateUserProfile } from '../services/firestoreService.ts';
import { AppIcon } from '../components/AppIcon.tsx';
import type { PrayerMethodKey } from '../types/enjaz.ts';

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export const NotificationsPrayerPage: React.FC = () => {
  const { firebaseUser, profile, refreshProfile, language } = useAuth();
  const {
    notifications,
    addNotification,
    markNotificationRead,
    snoozeNotification,
    deleteNotification,
    showToast,
  } = useData();

  const isAr = language === 'ar';
  const [pushBusy, setPushBusy] = useState(false);
  const [persistentVapid, setPersistentVapid] = useState<boolean | null>(null);
  const [locBusy, setLocBusy] = useState(false);
  const [permissionState, setPermissionState] = useState<NotificationPermission>(
    typeof Notification !== 'undefined' ? Notification.permission : 'default'
  );

  const notifSettings = profile?.notificationSettings;
  const prayerSettings = profile?.prayerSettings;

  useEffect(() => {
    authFetch('/api/push/vapid-public-key')
      .then((r) => r.json())
      .then((d) => {
        if (typeof d.persistentVapidConfigured === 'boolean') {
          setPersistentVapid(d.persistentVapidConfigured);
        }
      })
      .catch(() => {});
  }, []);

  const todayPrayers = useMemo(() => {
    if (!prayerSettings) return null;
    return calculatePrayerTimes(prayerSettings, new Date());
  }, [prayerSettings]);

  const handleEnablePush = async () => {
    if (!firebaseUser || !profile || !notifSettings) return;
    if (typeof Notification === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window)) {
      showToast(
        isAr
          ? 'هذا المتصفح لا يدعم Web Push Notifications.'
          : 'This browser does not support Web Push Notifications.',
        'error'
      );
      return;
    }

    setPushBusy(true);
    try {
      const perm = await Notification.requestPermission();
      setPermissionState(perm);
      if (perm !== 'granted') {
        showToast(
          isAr ? 'تم رفض إذن الإشعارات من المتصفح.' : 'Notification permission was denied.',
          'error'
        );
        return;
      }

      const keyRes = await authFetch('/api/push/vapid-public-key');
      const keyData = await keyRes.json();
      setPersistentVapid(Boolean(keyData.persistentVapidConfigured));

      const reg = await navigator.serviceWorker.ready;
      const existingSub = await reg.pushManager.getSubscription();
      const sub =
        existingSub ||
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(keyData.publicKey),
        }));

      const jsonSub = sub.toJSON();
      await authFetch('/api/push/subscribe', {
        method: 'POST',
        body: JSON.stringify({ subscription: jsonSub }),
      });

      if (jsonSub.endpoint && jsonSub.keys?.p256dh && jsonSub.keys?.auth) {
        const subId = 'sub_' + btoa(jsonSub.endpoint).replace(/[^a-zA-Z0-9]/g, '').slice(0, 24);
        await setDoc(doc(db, 'users', firebaseUser.uid, 'pushSubscriptions', subId), {
          uid: firebaseUser.uid,
          endpoint: jsonSub.endpoint.slice(0, 1000),
          p256dh: jsonSub.keys.p256dh.slice(0, 300),
          auth: jsonSub.keys.auth.slice(0, 100),
          userAgent: navigator.userAgent.slice(0, 300),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await updateUserProfile(firebaseUser.uid, {
        notificationSettings: { ...notifSettings, pushEnabled: true },
      });
      await refreshProfile();
      showToast(isAr ? 'تم تفعيل إشعارات Push بنجاح' : 'Web Push enabled');
    } catch (err) {
      console.error(err);
      showToast(isAr ? 'تعذر تفعيل إشعارات المتصفح.' : 'Failed to enable push notifications.', 'error');
    } finally {
      setPushBusy(false);
    }
  };

  const handleTestPush = async () => {
    setPushBusy(true);
    try {
      const title = isAr ? 'إنجاز — تنبيه تجريبي' : 'Enjaz — Test Alert';
      const body = isAr
        ? 'كل يوم خطوة نحو الأفضل — نظام الإشعارات يعمل!'
        : 'A better step every day — notifications are active!';
      await authFetch('/api/push/test', {
        method: 'POST',
        body: JSON.stringify({ title, body }),
      });
      await addNotification({
        type: 'system',
        title,
        body,
        scheduledFor: new Date().toISOString(),
        read: false,
        snoozedUntil: '',
      });
      showToast(isAr ? 'تم إرسال إشعار تجريبي' : 'Test notification sent');
    } catch {
      showToast(isAr ? 'فشل إرسال الإشعار التجريبي' : 'Failed to send test alert', 'error');
    } finally {
      setPushBusy(false);
    }
  };

  const updateNotif = async (patch: Partial<NonNullable<typeof notifSettings>>) => {
    if (!firebaseUser || !notifSettings) return;
    await updateUserProfile(firebaseUser.uid, {
      notificationSettings: { ...notifSettings, ...patch },
    });
    await refreshProfile();
  };

  const updatePrayerNotif = async (
    patch: Partial<NonNullable<typeof notifSettings>['prayerReminders']>
  ) => {
    if (!firebaseUser || !notifSettings) return;
    await updateUserProfile(firebaseUser.uid, {
      notificationSettings: {
        ...notifSettings,
        prayerReminders: { ...notifSettings.prayerReminders, ...patch },
      },
    });
    await refreshProfile();
  };

  const handleDetectLocation = () => {
    if (!firebaseUser || !prayerSettings) return;
    if (!('geolocation' in navigator)) {
      showToast(isAr ? 'المتصفح لا يدعم تحديد الموقع.' : 'Geolocation unsupported.', 'error');
      return;
    }
    setLocBusy(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        await updateUserProfile(firebaseUser.uid, {
          prayerSettings: {
            ...prayerSettings,
            latitude: Number(pos.coords.latitude.toFixed(4)),
            longitude: Number(pos.coords.longitude.toFixed(4)),
            cityLabel: isAr ? 'الموقع التلقائي (GPS)' : 'Auto-detected (GPS)',
            autoDetectLocation: true,
          },
        });
        await refreshProfile();
        setLocBusy(false);
        showToast(isAr ? 'تم تحديث الإحداثيات ومواقيت الصلاة' : 'Coordinates & prayer times updated');
      },
      () => {
        setLocBusy(false);
        showToast(
          isAr
            ? 'تعذر الوصول للموقع التلقائي — اختر مدينة يدوياً من القائمة.'
            : 'Location denied — please pick a city manually below.',
          'error'
        );
      },
      { timeout: 10000 }
    );
  };

  const handleSelectCity = async (cityId: string) => {
    if (!firebaseUser || !prayerSettings) return;
    const city = MANUAL_CITY_PRESETS.find((c) => c.id === cityId);
    if (!city) return;
    await updateUserProfile(firebaseUser.uid, {
      prayerSettings: {
        ...prayerSettings,
        latitude: city.lat,
        longitude: city.lng,
        cityLabel: isAr ? city.ar : city.en,
        method: city.method,
        autoDetectLocation: false,
      },
    });
    await refreshProfile();
    showToast(isAr ? `تم اختيار ${city.ar}` : `Selected ${city.en}`);
  };

  const handleMethodChange = async (method: PrayerMethodKey) => {
    if (!firebaseUser || !prayerSettings) return;
    await updateUserProfile(firebaseUser.uid, {
      prayerSettings: { ...prayerSettings, method },
    });
    await refreshProfile();
  };

  return (
    <div className="space-y-6">
      {/* Web Push & Background Delivery Setup */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">
              {isAr ? 'نظام الإشعارات الفورية (Web Push & PWA)' : 'Web Push & PWA Notifications'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isAr
                ? `حالة إذن المتصفح: ${permissionState === 'granted' ? 'مسموح' : permissionState === 'denied' ? 'مرفوض' : 'بانتظار الإذن'}`
                : `Browser permission: ${permissionState}`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pushBusy}
              onClick={handleEnablePush}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-teal-800 cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>{isAr ? 'طلب الإذن وتفعيل Push' : 'Enable Push Alerts'}</span>
            </button>
            <button
              type="button"
              disabled={pushBusy}
              onClick={handleTestPush}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isAr ? 'إشعار تجريبي' : 'Send Test'}</span>
            </button>
          </div>
        </div>

        {/* Browser & OS limitations transparency */}
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 text-xs text-slate-600 dark:text-slate-300 flex items-start gap-2.5">
          <Info className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
          <div className="space-y-1 leading-relaxed">
            <div>
              {isAr
                ? 'قيود المتصفحات والأنظمة: على iPhone/iPad (iOS 16.4+) يشترط تثبيت التطبيق على الشاشة الرئيسية أولاً لتفعيل Web Push. كما يجب إبقاء الخدمة الخلفية (أو Cron / Worker عند النشر) مزودة بمفاتيح VAPID_PUBLIC_KEY وVAPID_PRIVATE_KEY لضمان الإرسال الموثوق حتى عند إغلاق التبويب.'
                : 'Browser & OS Limits: On iOS 16.4+, Web Push requires installing the PWA to the Home Screen first. On serverless hosts, configure persistent VAPID_PUBLIC_KEY & VAPID_PRIVATE_KEY and a scheduled background worker/cron for guaranteed delivery while closed.'}
            </div>
            {persistentVapid === false && (
              <div className="text-amber-700 dark:text-amber-400 font-medium">
                {isAr
                  ? 'تنبيه البيئة الحالية: مفاتيح VAPID الحالية مؤقتة لهذه الجلسة حتى تقوم بإضافة VAPID_PUBLIC_KEY وVAPID_PRIVATE_KEY في إعدادات البيئة.'
                  : 'Environment note: Currently using session-scoped VAPID keys until VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY are set in environment secrets.'}
              </div>
            )}
          </div>
        </div>

        {/* Notification Types */}
        {notifSettings && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <label className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 p-3 cursor-pointer">
              <span className="text-sm">{isAr ? 'تذكيرات العادات في أوقاتها' : 'Habit scheduled reminders'}</span>
              <input
                type="checkbox"
                checked={notifSettings.habitsReminder}
                onChange={(e) => updateNotif({ habitsReminder: e.target.checked })}
                className="w-4 h-4 accent-teal-700"
              />
            </label>
            <label className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 p-3 cursor-pointer">
              <span className="text-sm">{isAr ? 'تذكيرات المهام قبل الموعد' : 'Pre-due task reminders'}</span>
              <input
                type="checkbox"
                checked={notifSettings.tasksReminder}
                onChange={(e) => updateNotif({ tasksReminder: e.target.checked })}
                className="w-4 h-4 accent-teal-700"
              />
            </label>
            <label className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 p-3 cursor-pointer">
              <span className="text-sm">{isAr ? 'تنبيه عند حلول موعد المهمة' : 'Alert at exact task due time'}</span>
              <input
                type="checkbox"
                checked={notifSettings.taskDueAlert}
                onChange={(e) => updateNotif({ taskDueAlert: e.target.checked })}
                className="w-4 h-4 accent-teal-700"
              />
            </label>
            <div className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 p-3 gap-2">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifSettings.dailyReviewReminder}
                  onChange={(e) => updateNotif({ dailyReviewReminder: e.target.checked })}
                  className="w-4 h-4 accent-teal-700"
                />
                <span>{isAr ? 'تذكير المراجعة اليومية' : 'Daily review reminder'}</span>
              </label>
              <input
                type="time"
                value={notifSettings.dailyReviewTime}
                onChange={(e) => updateNotif({ dailyReviewTime: e.target.value })}
                className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs font-mono"
              />
            </div>
            <div className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 p-3 gap-2">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifSettings.bedtimeReminder}
                  onChange={(e) => updateNotif({ bedtimeReminder: e.target.checked })}
                  className="w-4 h-4 accent-teal-700"
                />
                <span>{isAr ? 'تذكير قبل النوم' : 'Bedtime reminder'}</span>
              </label>
              <input
                type="time"
                value={notifSettings.bedtimeTime}
                onChange={(e) => updateNotif({ bedtimeTime: e.target.value })}
                className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs font-mono"
              />
            </div>
          </div>
        )}
      </section>

      {/* Prayer Times Section */}
      {prayerSettings && notifSettings && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold flex items-center gap-2">
                <Compass className="w-4 h-4 text-teal-600" />
                <span>{isAr ? 'مواقيت الصلاة والتنبيهات' : 'Prayer Times & Reminders'}</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {prayerSettings.cityLabel
                  ? `${prayerSettings.cityLabel} (${prayerSettings.latitude}, ${prayerSettings.longitude})`
                  : isAr
                  ? 'حدد موقعك تلقائياً أو اختر مدينة لحساب المواقيت'
                  : 'Detect location or choose a city to compute prayer times'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={locBusy}
                onClick={handleDetectLocation}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-2 text-xs font-medium text-white hover:bg-teal-800 cursor-pointer"
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>{locBusy ? (isAr ? 'جارٍ التحديد...' : 'Detecting...') : isAr ? 'تحديد الموقع تلقائياً' : 'Detect Location'}</span>
              </button>

              <select
                value=""
                onChange={(e) => e.target.value && handleSelectCity(e.target.value)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
              >
                <option value="">{isAr ? 'اختيار مدينة يدوي...' : 'Manual city...'}</option>
                {MANUAL_CITY_PRESETS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {isAr ? c.ar : c.en}
                  </option>
                ))}
              </select>

              <select
                value={prayerSettings.method}
                onChange={(e) => handleMethodChange(e.target.value as PrayerMethodKey)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
              >
                {PRAYER_METHOD_OPTIONS.map((m) => (
                  <option key={m.key} value={m.key}>
                    {isAr ? m.ar : m.en}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {todayPrayers ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {[
                { key: 'fajr', icon: 'sunrise', labelAr: 'الفجر', labelEn: 'Fajr', time: todayPrayers.fajr, toggleable: true },
                { key: 'sunrise', icon: 'sun', labelAr: 'الشروق', labelEn: 'Sunrise', time: todayPrayers.sunrise, toggleable: false },
                { key: 'dhuhr', icon: 'sun', labelAr: 'الظهر', labelEn: 'Dhuhr', time: todayPrayers.dhuhr, toggleable: true },
                { key: 'asr', icon: 'cloud-sun', labelAr: 'العصر', labelEn: 'Asr', time: todayPrayers.asr, toggleable: true },
                { key: 'maghrib', icon: 'sunset', labelAr: 'المغرب', labelEn: 'Maghrib', time: todayPrayers.maghrib, toggleable: true },
                { key: 'isha', icon: 'moon', labelAr: 'العشاء', labelEn: 'Isha', time: todayPrayers.isha, toggleable: true },
              ].map((p) => {
                const isNext = todayPrayers.nextPrayer === p.key;
                const enabled =
                  p.toggleable &&
                  notifSettings.prayerReminders[p.key as 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'];
                return (
                  <div
                    key={p.key}
                    className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2.5 ${
                      isNext
                        ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/40'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <AppIcon
                          name={p.icon}
                          className={`w-3.5 h-3.5 ${isNext ? 'text-teal-700 dark:text-teal-400' : 'text-amber-500 dark:text-amber-400'}`}
                          strokeWidth={1.85}
                        />
                        <span>{isAr ? p.labelAr : p.labelEn}</span>
                      </span>
                      {p.toggleable && (
                        <button
                          type="button"
                          onClick={() =>
                            updatePrayerNotif({
                              [p.key]: !enabled,
                            })
                          }
                          title={isAr ? 'تبديل إشعار الصلاة' : 'Toggle prayer alert'}
                          className="cursor-pointer"
                        >
                          {enabled ? (
                            <Bell className="w-3.5 h-3.5 text-teal-600" />
                          ) : (
                            <BellOff className="w-3.5 h-3.5 text-slate-400" />
                          )}
                        </button>
                      )}
                    </div>
                    <div className="text-lg font-bold font-mono tabular-nums">{p.time}</div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
              {isAr
                ? 'اختر مدينة يدوياً أو فعّل تحديد الموقع التلقائي لعرض مواقيت الصلاة اليومية.'
                : 'Select a city or detect your location to view today’s prayer times.'}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={notifSettings.prayerReminders.enabled}
                onChange={(e) => updatePrayerNotif({ enabled: e.target.checked })}
                className="w-4 h-4 accent-teal-700"
              />
              <span>{isAr ? 'تفعيل إشعارات ما بعد الصلاة' : 'Enable post-prayer reminders'}</span>
            </label>
            <div className="flex items-center gap-2">
              <span>{isAr ? 'إرسال الإشعار بعد الأذان بـ:' : 'Notify after prayer (min):'}</span>
              <input
                type="number"
                min={0}
                max={60}
                value={notifSettings.prayerReminders.minutesAfter}
                onChange={(e) =>
                  updatePrayerNotif({ minutesAfter: Math.max(0, Number(e.target.value)) })
                }
                className="w-16 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 font-mono"
              />
            </div>
          </div>
        </section>
      )}

      {/* Notification History & Snooze */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <h2 className="text-base font-semibold">
          {isAr ? 'سجل الإشعارات السابقة' : 'Notification History'}
        </h2>
        {notifications.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
            {isAr ? 'لا توجد إشعارات مسجلة بعد.' : 'No notifications recorded yet.'}
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {notifications.map((n) => {
              const typeIcon =
                n.type === 'habit'
                  ? 'repeat'
                  : n.type === 'task'
                  ? 'check-square'
                  : n.type === 'review'
                  ? 'book-open'
                  : n.type === 'sleep'
                  ? 'bed'
                  : n.type === 'prayer'
                  ? 'sunrise'
                  : 'bell';
              return (
              <div key={n.id} className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="flex items-start gap-3 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-teal-700 dark:text-teal-400 flex items-center justify-center shrink-0 mt-0.5">
                    <AppIcon name={typeIcon} className="w-4 h-4" strokeWidth={1.8} />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-medium flex items-center gap-2">
                      <span>{n.title}</span>
                      {!n.read && (
                        <span className="text-[11px] text-teal-700 dark:text-teal-400 font-medium">
                          {isAr ? 'جديد' : 'New'}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{n.body}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => snoozeNotification(n.id, 15)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Clock className="w-3 h-3" />
                    <span>{isAr ? 'تأجيل 15 د' : 'Snooze 15m'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => markNotificationRead(n.id, !n.read)}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    title={isAr ? 'تحديد كمقروء' : 'Toggle read'}
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteNotification(n.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
