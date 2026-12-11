import * as webpush from 'web-push';

interface StoredSubscription {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

interface ScheduledReminder {
  id: string;
  uid: string;
  title: string;
  body: string;
  type: 'habit' | 'task' | 'review' | 'sleep' | 'prayer' | 'system';
  triggerAtIso: string;
  url: string;
  sent: boolean;
}

const envPublic = process.env.VAPID_PUBLIC_KEY?.trim() || '';
const envPrivate = process.env.VAPID_PRIVATE_KEY?.trim() || '';
const envSubject = process.env.VAPID_SUBJECT?.trim() || 'mailto:admin@enjaz.app';

let vapidKeys: { publicKey: string; privateKey: string };
let persistentVapidConfigured = false;

if (envPublic && envPrivate) {
  vapidKeys = { publicKey: envPublic, privateKey: envPrivate };
  persistentVapidConfigured = true;
} else {
  vapidKeys = webpush.generateVAPIDKeys();
  persistentVapidConfigured = false;
}

webpush.setVapidDetails(envSubject, vapidKeys.publicKey, vapidKeys.privateKey);

const userSubscriptions = new Map<string, StoredSubscription[]>();
const scheduledReminders = new Map<string, ScheduledReminder>();

export function getVapidStatus() {
  return {
    publicKey: vapidKeys.publicKey,
    persistentVapidConfigured,
  };
}

export function registerPushSubscription(uid: string, sub: StoredSubscription) {
  const existing = userSubscriptions.get(uid) ?? [];
  const filtered = existing.filter((item) => item.endpoint !== sub.endpoint);
  filtered.push(sub);
  userSubscriptions.set(uid, filtered.slice(-10));
}

export function removePushSubscription(uid: string, endpoint: string) {
  const existing = userSubscriptions.get(uid) ?? [];
  userSubscriptions.set(
    uid,
    existing.filter((item) => item.endpoint !== endpoint)
  );
}

export function upsertUserReminders(uid: string, reminders: Omit<ScheduledReminder, 'uid' | 'sent'>[]) {
  for (const [key, value] of scheduledReminders.entries()) {
    if (value.uid === uid && !value.sent) {
      scheduledReminders.delete(key);
    }
  }
  for (const item of reminders.slice(0, 50)) {
    const key = `${uid}:${item.id}`;
    scheduledReminders.set(key, {
      ...item,
      uid,
      sent: false,
    });
  }
}

export async function sendPushToUser(
  uid: string,
  payload: { title: string; body: string; url?: string; tag?: string; type?: string }
) {
  const subs = userSubscriptions.get(uid) ?? [];
  if (subs.length === 0) {
    return { delivered: 0, reason: 'no_active_subscriptions' };
  }

  let delivered = 0;
  const expiredEndpoints: string[] = [];

  for (const sub of subs) {
    try {
      await webpush.sendNotification(sub, JSON.stringify(payload));
      delivered++;
    } catch (err: unknown) {
      const statusCode = (err as { statusCode?: number })?.statusCode;
      if (statusCode === 404 || statusCode === 410) {
        expiredEndpoints.push(sub.endpoint);
      } else {
        console.error('Web Push delivery error:', err);
      }
    }
  }

  if (expiredEndpoints.length > 0) {
    userSubscriptions.set(
      uid,
      subs.filter((s) => !expiredEndpoints.includes(s.endpoint))
    );
  }

  return { delivered };
}

let schedulerStarted = false;

export function startPushScheduler() {
  if (schedulerStarted) return;
  schedulerStarted = true;

  setInterval(async () => {
    const now = Date.now();
    for (const [key, item] of scheduledReminders.entries()) {
      if (item.sent) continue;
      const triggerTime = Date.parse(item.triggerAtIso);
      if (Number.isNaN(triggerTime)) continue;
      if (triggerTime <= now && now - triggerTime <= 5 * 60 * 1000) {
        item.sent = true;
        scheduledReminders.set(key, item);
        await sendPushToUser(item.uid, {
          title: item.title,
          body: item.body,
          url: item.url,
          tag: `enjaz-${item.type}-${item.id}`,
          type: item.type,
        });
      }
    }
  }, 30_000);
}
