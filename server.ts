import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import { requireAuth, type AuthRequest } from './src/server/authMiddleware.ts';
import { createRateLimiter } from './src/server/rateLimit.ts';
import { createTotpSetupPayload, verifyTotpCode, hashRecoveryCode } from './src/server/totp.ts';
import {
  getVapidStatus,
  registerPushSubscription,
  removePushSubscription,
  upsertUserReminders,
  sendPushToUser,
  startPushScheduler,
} from './src/server/pushService.ts';
import { generateAssistantAdvice } from './src/server/geminiService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

// Security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const aiLimiter = createRateLimiter({ windowMs: 10 * 60 * 1000, maxRequests: 30, prefix: 'ai' });
const twoFaLimiter = createRateLimiter({ windowMs: 5 * 60 * 1000, maxRequests: 25, prefix: '2fa' });
const pushLimiter = createRateLimiter({ windowMs: 5 * 60 * 1000, maxRequests: 40, prefix: 'push' });

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'enjaz-api' });
});

// --- TOTP 2FA Endpoints ---
app.post('/api/2fa/setup', requireAuth, twoFaLimiter, async (req: AuthRequest, res) => {
  try {
    const email = req.user?.email || 'user@enjaz.app';
    const payload = await createTotpSetupPayload(email);
    res.json(payload);
  } catch (err) {
    console.error('2FA setup failed:', err);
    res.status(500).json({ error: 'Failed to generate 2FA configuration.' });
  }
});

app.post('/api/2fa/verify', requireAuth, twoFaLimiter, (req: AuthRequest, res) => {
  const { secret, code, recoveryCodeHashes } = req.body ?? {};
  if (typeof code !== 'string' || !code.trim()) {
    res.status(400).json({ error: 'Verification code is required.' });
    return;
  }

  if (typeof secret === 'string' && secret.length >= 16 && verifyTotpCode(secret, code)) {
    res.json({ valid: true, method: 'totp' });
    return;
  }

  if (Array.isArray(recoveryCodeHashes) && recoveryCodeHashes.length > 0) {
    const hashed = hashRecoveryCode(code);
    const matchIndex = recoveryCodeHashes.findIndex((h) => h === hashed);
    if (matchIndex !== -1) {
      res.json({ valid: true, method: 'recovery', usedHash: hashed });
      return;
    }
  }

  res.status(400).json({ valid: false, error: 'Invalid authentication or recovery code.' });
});

// --- Web Push Endpoints ---
app.get('/api/push/vapid-public-key', requireAuth, (_req, res) => {
  res.json(getVapidStatus());
});

app.post('/api/push/subscribe', requireAuth, pushLimiter, (req: AuthRequest, res) => {
  const uid = req.user!.uid;
  const sub = req.body?.subscription;
  if (
    !sub ||
    typeof sub.endpoint !== 'string' ||
    typeof sub.keys?.p256dh !== 'string' ||
    typeof sub.keys?.auth !== 'string'
  ) {
    res.status(400).json({ error: 'Invalid PushSubscription payload.' });
    return;
  }
  registerPushSubscription(uid, sub);
  res.json({ subscribed: true });
});

app.post('/api/push/unsubscribe', requireAuth, pushLimiter, (req: AuthRequest, res) => {
  const uid = req.user!.uid;
  const endpoint = req.body?.endpoint;
  if (typeof endpoint === 'string') {
    removePushSubscription(uid, endpoint);
  }
  res.json({ unsubscribed: true });
});

app.post('/api/push/sync-schedule', requireAuth, pushLimiter, (req: AuthRequest, res) => {
  const uid = req.user!.uid;
  const reminders = Array.isArray(req.body?.reminders) ? req.body.reminders : [];
  upsertUserReminders(uid, reminders);
  res.json({ synced: reminders.length });
});

app.post('/api/push/test', requireAuth, pushLimiter, async (req: AuthRequest, res) => {
  const uid = req.user!.uid;
  const title = typeof req.body?.title === 'string' ? req.body.title : 'إنجاز — اختبار الإشعارات';
  const body = typeof req.body?.body === 'string' ? req.body.body : 'تم تفعيل الإشعارات بنجاح!';
  const result = await sendPushToUser(uid, { title, body, url: '/notifications', type: 'system' });
  res.json(result);
});

// --- Gemini AI Assistant Endpoint ---
app.post('/api/ai/assist', requireAuth, aiLimiter, async (req: AuthRequest, res) => {
  try {
    const {
      mode,
      message,
      history,
      availableHours,
      goalTitle,
      goalDescription,
      context,
      aiDataConsent,
    } = req.body ?? {};
    if (aiDataConsent !== true) {
      res.status(403).json({
        error: 'AI data sharing consent is disabled. Enable it in Settings or AI Privacy preferences first.',
      });
      return;
    }
    if (!context || typeof context !== 'object') {
      res.status(400).json({ error: 'Valid context payload is required.' });
      return;
    }

    const allowedModes = ['chat', 'analyze', 'plan_day', 'breakdown_goal', 'weekly_report'];
    if (!allowedModes.includes(mode)) {
      res.status(400).json({ error: 'Unsupported assistant mode.' });
      return;
    }

    const sanitizedHistory = Array.isArray(history)
      ? history
          .filter(
            (item): item is { role: 'user' | 'assistant'; text: string } =>
              Boolean(item) &&
              (item.role === 'user' || item.role === 'assistant') &&
              typeof item.text === 'string' &&
              item.text.trim().length > 0
          )
          .slice(-8)
          .map((item) => ({ role: item.role, text: item.text.slice(0, 2000) }))
      : undefined;

    const result = await generateAssistantAdvice({
      mode,
      message: typeof message === 'string' ? message.slice(0, 2000) : '',
      history: sanitizedHistory,
      availableHours: typeof availableHours === 'number' ? availableHours : undefined,
      goalTitle: typeof goalTitle === 'string' ? goalTitle.slice(0, 200) : undefined,
      goalDescription: typeof goalDescription === 'string' ? goalDescription.slice(0, 1000) : undefined,
      context,
    });

    res.json(result);
  } catch (err: unknown) {
    console.error('AI assistant error:', err);
    const rawMsg = err instanceof Error ? err.message : String(err || 'AI request failed');
    const isAr = req.body?.context?.language === 'ar';

    if (rawMsg === 'GEMINI_API_KEY_NOT_CONFIGURED') {
      res.status(503).json({
        error: isAr
          ? 'مفتاح خدمة الذكاء الاصطناعي (GEMINI_API_KEY) غير مهيأ في إعدادات الخادم.'
          : 'GEMINI_API_KEY is not configured in environment secrets.',
      });
      return;
    }

    const upstreamStatus =
      typeof err === 'object' && err !== null && 'status' in err && typeof (err as { status?: unknown }).status === 'number'
        ? (err as { status: number }).status
        : undefined;

    if (upstreamStatus === 401 || upstreamStatus === 403 || rawMsg.includes('API_KEY_INVALID') || rawMsg.includes('PERMISSION_DENIED')) {
      res.status(502).json({
        error: isAr
          ? 'تعذر المصادقة مع خدمة الذكاء الاصطناعي. يرجى التحقق من صلاحية مفتاح API.'
          : 'AI service authentication failed. Please check the API key configuration.',
        details: rawMsg.slice(0, 300),
      });
      return;
    }

    if (upstreamStatus === 429 || rawMsg.includes('RESOURCE_EXHAUSTED')) {
      res.status(429).json({
        error: isAr
          ? 'تم تجاوز حد الطلبات المؤقت لخدمة الذكاء الاصطناعي. يرجى المحاولة بعد لحظات.'
          : 'AI rate limit or quota reached temporarily. Please try again in a moment.',
        details: rawMsg.slice(0, 300),
      });
      return;
    }

    if (upstreamStatus === 503 || rawMsg.includes('UNAVAILABLE')) {
      res.status(503).json({
        error: isAr
          ? 'خدمة الذكاء الاصطناعي تشهد ضغطاً عالياً حالياً. يرجى إعادة المحاولة بعد قليل.'
          : 'AI model is temporarily overloaded. Please try again shortly.',
        details: rawMsg.slice(0, 300),
      });
      return;
    }

    res.status(upstreamStatus && upstreamStatus >= 400 && upstreamStatus < 600 ? upstreamStatus : 500).json({
      error: isAr
        ? 'تعذر توليد رد المساعد الذكي حالياً. يرجى المحاولة مرة أخرى.'
        : 'Failed to generate AI response. Please try again.',
      details: rawMsg.slice(0, 300),
    });
  }
});

async function startServer() {
  const port = Number(process.env.PORT) || 3000;
  const httpServer = createServer(app);
  startPushScheduler();

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Enjaz server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
