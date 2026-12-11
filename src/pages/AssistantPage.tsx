import React, { useMemo, useState } from 'react';
import {
  Bot,
  CalendarClock,
  CheckCircle2,
  FileBarChart,
  Layers,
  Lock,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useData } from '../contexts/DataContext.tsx';
import { authFetch } from '../lib/firebase.ts';
import { shiftDateKey, todayDateKey } from '../lib/i18n.ts';
import { makeId, updateUserProfile } from '../services/firestoreService.ts';
import type { GoalMilestone } from '../types/enjaz.ts';

type AssistantMode = 'analyze' | 'plan_day' | 'breakdown_goal' | 'weekly_report' | 'chat';

interface BreakdownResult {
  summary: string;
  milestones: Array<{ title: string; tasks: string[] }>;
}

interface ChatEntry {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

export const AssistantPage: React.FC = () => {
  const { firebaseUser, profile, globalSettings, refreshProfile, language } = useAuth();
  const { habits, habitLogs, tasks, goals, reviews, upsertGoal, showToast } = useData();

  const isAr = language === 'ar';
  const today = todayDateKey();

  const [activeMode, setActiveMode] = useState<AssistantMode>('analyze');
  const [availableHours, setAvailableHours] = useState(6);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalDescription, setGoalDescription] = useState('');
  const [selectedGoalId, setSelectedGoalId] = useState('');
  const [question, setQuestion] = useState('');
  const [chatHistory, setChatHistory] = useState<ChatEntry[]>([]);
  const [outputText, setOutputText] = useState('');
  const [breakdown, setBreakdown] = useState<BreakdownResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [consentBusy, setConsentBusy] = useState(false);
  const [error, setError] = useState('');
  const chatBoxRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (chatBoxRef.current) {
      chatBoxRef.current.scrollTop = chatBoxRef.current.scrollHeight;
    }
  }, [chatHistory, busy]);

  // Build authorized compact context from user's real Firestore records
  const contextPayload = useMemo(() => {
    const last7Keys = new Set(Array.from({ length: 7 }, (_, i) => shiftDateKey(today, -i)));
    return {
      language,
      displayName: profile?.displayName || 'User',
      date: today,
      habitsSummary: habits
        .filter((h) => h.status === 'active')
        .slice(0, 20)
        .map((h) => {
          const logs7 = habitLogs.filter(
            (l) => l.habitId === h.id && last7Keys.has(l.date) && l.completed
          ).length;
          return {
            name: h.name,
            category: h.category,
            currentStreak: h.currentStreak,
            targetValue: h.targetValue,
            completedToday: habitLogs.some(
              (l) => l.habitId === h.id && l.date === today && l.completed
            ),
            completionRate7d: Math.round((logs7 / 7) * 100),
          };
        }),
      tasksSummary: tasks.slice(0, 25).map((t) => ({
        title: t.title,
        priority: t.priority,
        dueDate: t.dueDate,
        completed: t.completed,
      })),
      goalsSummary: goals.slice(0, 15).map((g) => ({
        title: g.title,
        horizon: g.horizon,
        progress: g.progress,
        status: g.status,
      })),
      recentReviewRatings: [...reviews]
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 7)
        .map((r) => r.rating),
    };
  }, [goals, habitLogs, habits, language, profile?.displayName, reviews, tasks, today]);

  if (globalSettings?.aiAssistantEnabled === false) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
        <Bot className="w-8 h-8 text-slate-400 mx-auto" />
        <h1 className="mt-3 text-lg font-semibold">
          {isAr ? 'المساعد الذكي متوقف مؤقتاً' : 'AI Assistant Temporarily Disabled'}
        </h1>
        <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
          {isAr
            ? 'تم تعطيل ميزة المساعد الذكي حالياً من الإعدادات العامة للمنصة.'
            : 'The AI assistant is currently disabled by platform administration.'}
        </p>
      </div>
    );
  }

  const toggleConsent = async (consent: boolean) => {
    if (!firebaseUser || consentBusy) return;
    setConsentBusy(true);
    setError('');
    try {
      await updateUserProfile(firebaseUser.uid, { aiDataConsent: consent });
      await refreshProfile();
      showToast(
        consent
          ? isAr
            ? 'تم تفعيل موافقة المساعد الذكي'
            : 'AI data sharing consent enabled'
          : isAr
          ? 'تم إيقاف مشاركة البيانات مع المساعد الذكي'
          : 'AI data sharing consent revoked',
        'info'
      );
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : isAr
          ? 'تعذر حفظ تفضيل الخصوصية. حاول مجدداً.'
          : 'Could not update AI privacy preference.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setConsentBusy(false);
    }
  };

  if (!profile?.aiDataConsent) {
    return (
      <div className="max-w-2xl mx-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8">
        <div className="flex items-center gap-3 text-teal-700 dark:text-teal-400">
          <Lock className="w-6 h-6 shrink-0" />
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            {isAr ? 'خصوصية مساعد إنجاز الذكي' : 'Enjaz AI Privacy & Consent'}
          </h1>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {isAr
            ? 'احتراماً لخصوصيتك، لا يتم إرسال أي ملخص عن عاداتك أو مهامك أو أهدافك إلى خدمة الذكاء الاصطناعي إلا بموافقتك الصريحة. لا يتم إرسال كلمة مرورك أو رموز المصادقة الثنائية أو ملاحظاتك الخاصة إلا عند سؤالك المباشر.'
            : 'To protect your privacy, no summary of your habits, tasks, or goals is sent to AI without your explicit opt-in consent. Passwords, 2FA secrets, and unrelated private notes are never shared.'}
        </p>
        <div className="mt-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 text-xs text-slate-600 dark:text-slate-400 space-y-1.5">
          <div className="font-semibold text-slate-800 dark:text-slate-200">
            {isAr ? 'ما الذي يمكن للمساعد فعله بعد الموافقة؟' : 'What can the assistant do once enabled?'}
          </div>
          <p>• {isAr ? 'تحليل تقدمك واكتشاف أنماط الالتزام والتكرار.' : 'Analyze your progress and identify consistency patterns.'}</p>
          <p>• {isAr ? 'بناء جدول يومي مخصص حسب ساعات فراغك.' : 'Plan a realistic daily schedule based on available hours.'}</p>
          <p>• {isAr ? 'تقسيم الأهداف الكبيرة إلى مراحل ومهام صغيرة قابلة للحفظ.' : 'Break down large goals into actionable milestones & sub-tasks.'}</p>
          <p>• {isAr ? 'توليد تقارير ذكية والإجابة عن أسئلتك الإنتاجية.' : 'Generate smart reports and answer productivity questions.'}</p>
        </div>
        {error && (
          <div className="mt-4 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}
        <button
          type="button"
          disabled={consentBusy}
          onClick={() => toggleConsent(true)}
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
        >
          <ShieldCheck className="w-4 h-4" />
          <span>
            {consentBusy
              ? isAr
                ? 'جارٍ التفعيل...'
                : 'Enabling...'
              : isAr
              ? 'أوافق على تحليل ملخص بياناتي وتفعيل المساعد'
              : 'Enable AI Assistant with Consent'}
          </span>
        </button>
      </div>
    );
  }

  const runAssistant = async (mode: AssistantMode, customMsg = '') => {
    if (busy) return;
    setBusy(true);
    setError('');
    const priorHistory = chatHistory;
    try {
      const targetGoal = goals.find((g) => g.id === selectedGoalId);
      const effectiveGoalTitle = goalTitle.trim() || targetGoal?.title || '';
      const effectiveGoalDesc = goalDescription.trim() || targetGoal?.description || '';

      if (mode === 'breakdown_goal' && !effectiveGoalTitle) {
        setError(isAr ? 'يرجى اختيار هدف أو كتابة عنوان الهدف أولاً.' : 'Please select or enter a goal title.');
        setBusy(false);
        return;
      }

      if (mode === 'chat' && !customMsg.trim()) {
        setBusy(false);
        return;
      }

      if (mode === 'chat') {
        setChatHistory((prev) => [
          ...prev,
          { id: makeId('u'), role: 'user', text: customMsg.trim() },
        ]);
        setQuestion('');
      }

      const res = await authFetch('/api/ai/assist', {
        method: 'POST',
        body: JSON.stringify({
          mode,
          message: customMsg.trim(),
          history: mode === 'chat' ? priorHistory.slice(-8).map((h) => ({ role: h.role, text: h.text })) : undefined,
          availableHours,
          goalTitle: effectiveGoalTitle,
          goalDescription: effectiveGoalDesc,
          context: contextPayload,
          aiDataConsent: true,
        }),
      });

      const rawBody = await res.text();
      let data: { error?: string; text?: string; structured?: BreakdownResult } = {};
      if (rawBody) {
        try {
          data = JSON.parse(rawBody) as { error?: string; text?: string; structured?: BreakdownResult };
        } catch {
          data = { error: isAr ? 'استجابة غير متوقعة من الخادم.' : 'Unexpected response from server.' };
        }
      }

      if (!res.ok) {
        throw new Error(data.error || (isAr ? 'تعذر إتمام الطلب من المساعد.' : 'AI request failed'));
      }

      if (mode === 'breakdown_goal') {
        if (data.structured?.milestones && Array.isArray(data.structured.milestones) && data.structured.milestones.length > 0) {
          setBreakdown(data.structured);
          setOutputText('');
        } else {
          throw new Error(isAr ? 'لم يتمكن المساعد من تنسيق مراحل الهدف. حاول مرة أخرى.' : 'Could not format goal breakdown. Please try again.');
        }
      } else if (mode === 'chat') {
        setChatHistory((prev) => [
          ...prev,
          { id: makeId('a'), role: 'assistant', text: data.text || '' },
        ]);
      } else {
        setBreakdown(null);
        setOutputText(data.text || '');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : isAr ? 'تعذر الاتصال بالمساعد.' : 'Assistant failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveBreakdownGoal = async () => {
    if (!breakdown) return;
    const title = goalTitle.trim() || goals.find((g) => g.id === selectedGoalId)?.title || (isAr ? 'هدف مقسّم' : 'Planned Goal');
    const milestones: GoalMilestone[] = breakdown.milestones.map((m) => ({
      id: makeId('ms'),
      title: m.title,
      dueDate: '',
      completed: false,
      subTasks: m.tasks.map((tk) => ({
        id: makeId('sub'),
        title: tk,
        completed: false,
      })),
    }));
    await upsertGoal(
      {
        id: makeId('goal'),
        title,
        description: breakdown.summary || goalDescription.trim(),
        horizon: 'medium',
        startDate: today,
        endDate: shiftDateKey(today, 60),
        status: 'active',
        milestones,
        linkedHabitIds: [],
        progress: 0,
      },
      true
    );
    showToast(isAr ? 'تم إنشاء الهدف ومراحله في قسم الأهداف!' : 'Goal & milestones saved to Goals!');
  };

  const modes: Array<{ id: AssistantMode; labelAr: string; labelEn: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'analyze', labelAr: 'تحليل التقدم والأنماط', labelEn: 'Analyze Patterns', icon: Sparkles },
    { id: 'plan_day', labelAr: 'تنظيم جدول اليوم', labelEn: 'Daily Schedule', icon: CalendarClock },
    { id: 'breakdown_goal', labelAr: 'تقسيم هدف كبير', labelEn: 'Break Down Goal', icon: Layers },
    { id: 'weekly_report', labelAr: 'تقرير ذكي شامل', labelEn: 'Smart Report', icon: FileBarChart },
    { id: 'chat', labelAr: 'محادثة إنتاجية', labelEn: 'Productivity Q&A', icon: Bot },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">{isAr ? 'مساعد إنجاز الذكي' : 'Enjaz AI Assistant'}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isAr
              ? 'يعمل على تحليل بياناتك المصرح بها فقط لتقديم خطط وتوصيات عملية'
              : 'Analyzes your authorized progress summary for practical planning & coaching'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => toggleConsent(false)}
          className="text-xs text-slate-500 hover:text-rose-600 underline self-start sm:self-auto cursor-pointer"
        >
          {isAr ? 'إيقاف مشاركة البيانات مع المساعد' : 'Revoke AI consent'}
        </button>
      </div>

      {/* Mode Selector */}
      <div className="flex flex-wrap gap-2">
        {modes.map((m) => {
          const Icon = m.icon;
          const active = activeMode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setActiveMode(m.id);
                setError('');
              }}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-teal-700 text-white'
                  : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{isAr ? m.labelAr : m.labelEn}</span>
            </button>
          );
        })}
      </div>

      {/* Mode Controls */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
        {activeMode === 'analyze' && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {isAr
                ? 'يفحص التزامك خلال آخر 7 أيام وسلاسل الاستمرارية ومستوى مهامك لاكتشاف الأنماط المؤثرة واقتراح 4 خطوات فورية.'
                : 'Reviews your 7-day habit consistency, streaks, and tasks to uncover patterns and suggest 4 concrete adjustments.'}
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => runAssistant('analyze')}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>{busy ? (isAr ? 'جارٍ التحليل...' : 'Analyzing...') : isAr ? 'تحليل تقدمي الآن' : 'Analyze My Progress'}</span>
            </button>
          </div>
        )}

        {activeMode === 'plan_day' && (
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="flex-1 max-w-xs">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                {isAr ? 'ساعات التركيز المتاحة اليوم' : 'Available focus hours today'}
              </label>
              <input
                type="number"
                min={1}
                max={16}
                value={availableHours}
                onChange={(e) => setAvailableHours(Math.min(16, Math.max(1, Number(e.target.value) || 1)))}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono"
              />
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => runAssistant('plan_day')}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap cursor-pointer"
            >
              <CalendarClock className="w-4 h-4" />
              <span>{busy ? (isAr ? 'جارٍ الترتيب...' : 'Planning...') : isAr ? 'إنشاء جدول اليوم' : 'Build Today Schedule'}</span>
            </button>
          </div>
        )}

        {activeMode === 'breakdown_goal' && (
          <div className="space-y-4">
            {goals.length > 0 && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  {isAr ? 'اختر من أهدافك الحالية (أو اكتب هدفاً جديداً بالأسفل)' : 'Pick an existing goal (or enter a new one below)'}
                </label>
                <select
                  value={selectedGoalId}
                  onChange={(e) => {
                    setSelectedGoalId(e.target.value);
                    const g = goals.find((item) => item.id === e.target.value);
                    if (g) {
                      setGoalTitle(g.title);
                      setGoalDescription(g.description);
                    }
                  }}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                >
                  <option value="">{isAr ? '-- هدف جديد --' : '-- New custom goal --'}</option>
                  {goals.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title} ({g.progress}%)
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  {isAr ? 'عنوان الهدف' : 'Goal Title'}
                </label>
                <input
                  type="text"
                  value={goalTitle}
                  onChange={(e) => setGoalTitle(e.target.value)}
                  placeholder={isAr ? 'مثال: إتقان تطوير الويب خلال 3 أشهر' : 'e.g. Launch personal SaaS MVP'}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  {isAr ? 'تفاصيل أو قيود وقتية' : 'Details / constraints'}
                </label>
                <input
                  type="text"
                  value={goalDescription}
                  onChange={(e) => setGoalDescription(e.target.value)}
                  placeholder={isAr ? 'ساعة واحدة يومياً مساءً' : '1 hour every evening'}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => runAssistant('breakdown_goal')}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
            >
              <Layers className="w-4 h-4" />
              <span>{busy ? (isAr ? 'جارٍ التقسيم...' : 'Generating...') : isAr ? 'تقسيم إلى مراحل ومهام' : 'Generate Milestones & Tasks'}</span>
            </button>
          </div>
        )}

        {activeMode === 'weekly_report' && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {isAr
                ? 'ينشئ ملخصاً ذكياً متوازناً لنقاط القوة، العادات التي تحتاج اهتماماً، وخطة تركيز الأسبوع القادم.'
                : 'Generates a balanced executive summary of your strengths, habits needing support, and next week focus.'}
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => runAssistant('weekly_report')}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap cursor-pointer"
            >
              <FileBarChart className="w-4 h-4" />
              <span>{busy ? (isAr ? 'جارٍ التوليد...' : 'Generating...') : isAr ? 'توليد التقرير الذكي' : 'Generate Smart Report'}</span>
            </button>
          </div>
        )}

        {activeMode === 'chat' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {isAr ? 'محادثة سياقية مع مساعدك الشخصي' : 'Contextual coaching chat'}
              </span>
              {chatHistory.length > 0 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setChatHistory([]);
                    setError('');
                  }}
                  className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 underline cursor-pointer disabled:opacity-50"
                >
                  {isAr ? 'مسح المحادثة' : 'Clear chat'}
                </button>
              )}
            </div>
            <div
              ref={chatBoxRef}
              className="max-h-96 overflow-y-auto space-y-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4"
            >
              {chatHistory.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-8">
                  {isAr
                    ? 'اسأل المساعد عن أولوياتك، أو كيف تعالج التشتت، أو أي عادة ترغب في تثبيتها.'
                    : 'Ask the assistant about priorities, reducing distraction, or strengthening any habit.'}
                </p>
              ) : (
                chatHistory.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-lg px-4 py-3 text-sm whitespace-pre-wrap leading-relaxed ${
                      item.role === 'user'
                        ? 'bg-teal-700 text-white ms-8'
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 me-8'
                    }`}
                  >
                    {item.text}
                  </div>
                ))
              )}
              {busy && (
                <div className="rounded-lg px-4 py-3 text-xs text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 me-8 animate-pulse">
                  {isAr ? 'يفكر المساعد في إجابة مناسبة لبياناتك...' : 'Assistant is thinking...'}
                </div>
              )}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAssistant('chat', question);
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder={isAr ? 'اكتب سؤالك هنا...' : 'Ask a productivity question...'}
                className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm"
              />
              <button
                type="submit"
                disabled={busy || !question.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2.5 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{busy ? (isAr ? 'جارٍ الإرسال...' : 'Sending...') : isAr ? 'إرسال' : 'Send'}</span>
              </button>
            </form>
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}
      </section>

      {/* Output Card */}
      {outputText && activeMode !== 'chat' && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
          <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800 dark:text-slate-200">
            {outputText}
          </div>
        </section>
      )}

      {/* Structured Goal Breakdown Preview + 1-Click Save */}
      {breakdown && activeMode === 'breakdown_goal' && (
        <section className="rounded-xl border border-teal-200 dark:border-teal-900 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold">
                {isAr ? 'خطة تقسيم الهدف المقترحة' : 'Suggested Goal Breakdown'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{breakdown.summary}</p>
            </div>
            <button
              type="button"
              onClick={handleSaveBreakdownGoal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{isAr ? 'حفظ كهدف في حسابي' : 'Save as Goal'}</span>
            </button>
          </div>

          <div className="space-y-3">
            {breakdown.milestones.map((m, idx) => (
              <div
                key={idx}
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4"
              >
                <div className="font-semibold text-sm">
                  {idx + 1}. {m.title}
                </div>
                <ul className="mt-2 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                  {m.tasks.map((tk, tIdx) => (
                    <li key={tIdx}>• {tk}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
