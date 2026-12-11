import { GoogleGenAI, Type } from '@google/genai';

const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.5-flash-lite';

function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY_NOT_CONFIGURED');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export interface AssistantContextSummary {
  language: 'ar' | 'en';
  displayName: string;
  date: string;
  habitsSummary: Array<{
    name: string;
    category: string;
    currentStreak: number;
    targetValue: number;
    completedToday: boolean;
    completionRate7d: number;
  }>;
  tasksSummary: Array<{
    title: string;
    priority: string;
    dueDate: string;
    completed: boolean;
  }>;
  goalsSummary: Array<{
    title: string;
    horizon: string;
    progress: number;
    status: string;
  }>;
  recentReviewRatings: number[];
}

export interface AssistantChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

function getErrorStatus(err: unknown): number | undefined {
  if (typeof err === 'object' && err !== null && 'status' in err) {
    const s = (err as { status?: unknown }).status;
    if (typeof s === 'number') return s;
  }
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('"code":503') || msg.includes('UNAVAILABLE')) return 503;
  if (msg.includes('"code":429') || msg.includes('RESOURCE_EXHAUSTED')) return 429;
  if (msg.includes('"code":401') || msg.includes('UNAUTHENTICATED')) return 401;
  if (msg.includes('"code":403') || msg.includes('PERMISSION_DENIED')) return 403;
  if (msg.includes('"code":400') || msg.includes('INVALID_ARGUMENT')) return 400;
  return undefined;
}

function isTransientError(err: unknown): boolean {
  const status = getErrorStatus(err);
  if (status === 429 || status === 500 || status === 502 || status === 503 || status === 504) {
    return true;
  }
  const msg = (err instanceof Error ? err.message : String(err)).toUpperCase();
  return (
    msg.includes('UNAVAILABLE') ||
    msg.includes('HIGH DEMAND') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('DEADLINE_EXCEEDED') ||
    msg.includes('ECONNRESET') ||
    msg.includes('ETIMEDOUT') ||
    msg.includes('FETCH FAILED')
  );
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function generateWithResilience(
  ai: GoogleGenAI,
  buildParams: (model: string) => Parameters<GoogleGenAI['models']['generateContent']>[0]
) {
  const attempts: Array<{ model: string; delayBeforeMs: number }> = [
    { model: PRIMARY_MODEL, delayBeforeMs: 0 },
    { model: PRIMARY_MODEL, delayBeforeMs: 700 },
    { model: FALLBACK_MODEL, delayBeforeMs: 250 },
  ];

  let lastError: unknown;
  for (let i = 0; i < attempts.length; i++) {
    const { model, delayBeforeMs } = attempts[i];
    if (delayBeforeMs > 0) {
      await sleep(delayBeforeMs);
    }
    try {
      const response = await ai.models.generateContent(buildParams(model));
      const text = response.text?.trim() || '';
      if (!text) {
        throw new Error('EMPTY_AI_RESPONSE');
      }
      return { response, text, model };
    } catch (err) {
      lastError = err;
      const shouldRetry = isTransientError(err) || (err instanceof Error && err.message === 'EMPTY_AI_RESPONSE');
      if (!shouldRetry || i === attempts.length - 1) {
        throw err;
      }
      console.warn(`[AI] Attempt ${i + 1} (${model}) transient failure, retrying/falling back...`);
    }
  }
  throw lastError;
}

function parseJsonSafe(raw: string): Record<string, unknown> {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned) as Record<string, unknown>;
}

export async function generateAssistantAdvice(params: {
  mode: 'chat' | 'analyze' | 'plan_day' | 'breakdown_goal' | 'weekly_report';
  message: string;
  history?: AssistantChatMessage[];
  availableHours?: number;
  goalTitle?: string;
  goalDescription?: string;
  context: AssistantContextSummary;
}) {
  const ai = getAiClient();
  const isAr = params.context.language === 'ar';

  const systemInstruction = isAr
    ? `أنت «مساعد إنجاز الذكي»، مستشار إنتاجية عملي ومحفز وعادل. تحدّث باللغة العربية الفصحى الواضحة والعملية، دون تعقيد أو مبالغة. اعتمد فقط على بيانات المستخدم المرفقة في السياق، ولا تلمّ المستخدم عند التقصير، بل قدّم خطوات عملية قابلة للتنفيذ فوراً.`
    : `You are Enjaz AI Assistant, a practical, encouraging, and fair productivity coach. Respond in clear, actionable English using only the user's authorized context provided.`;

  if (params.mode === 'breakdown_goal') {
    const { text } = await generateWithResilience(ai, (model) => ({
      model,
      contents: isAr
        ? `قسّم الهدف التالي إلى 3-5 مراحل رئيسية، وكل مرحلة إلى 2-4 مهام صغيرة عملية.\nالهدف: ${params.goalTitle}\nالوصف: ${params.goalDescription ?? ''}`
        : `Break down this goal into 3-5 milestones, each with 2-4 small actionable tasks.\nGoal: ${params.goalTitle}\nDescription: ${params.goalDescription ?? ''}`,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            milestones: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  tasks: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                },
                required: ['title', 'tasks'],
              },
            },
          },
          required: ['summary', 'milestones'],
        },
      },
    }));

    const parsed = parseJsonSafe(text);
    if (!Array.isArray(parsed.milestones) || parsed.milestones.length === 0) {
      throw new Error('INVALID_GOAL_BREAKDOWN_RESPONSE');
    }
    return { structured: parsed, text };
  }

  let contents: string | Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = '';
  if (params.mode === 'analyze') {
    contents = isAr
      ? `حلل تقدم المستخدم التالي واكتشف الأنماط المؤثرة في الالتزام، ثم اقترح 4 تحسينات عملية مباشرة:\n${JSON.stringify(params.context)}`
      : `Analyze the user's progress, identify consistency patterns, and suggest 4 practical improvements:\n${JSON.stringify(params.context)}`;
  } else if (params.mode === 'plan_day') {
    contents = isAr
      ? `رتّب جدول اليوم (${params.context.date}) بناءً على الأولويات والوقت المتاح (${params.availableHours ?? 6} ساعات) والعادات والمهام التالية. اجعل الجدول واقعياً مع فترات راحة:\n${JSON.stringify(params.context)}`
      : `Build a realistic daily schedule for ${params.context.date} within ${params.availableHours ?? 6} available hours based on these tasks, priorities, and habits:\n${JSON.stringify(params.context)}`;
  } else if (params.mode === 'weekly_report') {
    contents = isAr
      ? `أنشئ تقريراً ذكياً شاملاً لأداء المستخدم يتضمن: نقاط القوة، العادات التي تحتاج دعماً، وتوصية مركزة للأسبوع القادم:\n${JSON.stringify(params.context)}`
      : `Generate a comprehensive smart performance report highlighting strengths, habits needing support, and next-week focus:\n${JSON.stringify(params.context)}`;
  } else {
    const historyTurns = (params.history ?? [])
      .filter((h) => h && typeof h.text === 'string' && h.text.trim())
      .slice(-8)
      .map((h) => ({
        role: (h.role === 'assistant' ? 'model' : 'user') as 'user' | 'model',
        parts: [{ text: h.text.trim().slice(0, 2000) }],
      }));

    const userPrompt = isAr
      ? `سؤال المستخدم: ${params.message}\n\nملخص بيانات المستخدم المصرح بمشاركتها:\n${JSON.stringify(params.context)}`
      : `User question: ${params.message}\n\nAuthorized user context:\n${JSON.stringify(params.context)}`;

    contents = [...historyTurns, { role: 'user', parts: [{ text: userPrompt }] }];
  }

  const { text } = await generateWithResilience(ai, (model) => ({
    model,
    contents,
    config: {
      systemInstruction,
    },
  }));

  return { text };
}
