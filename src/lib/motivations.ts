import { useCallback, useEffect, useState } from 'react';
import type { Language } from '../types/enjaz.ts';

export interface MotivationalQuote {
  id: string;
  ar: string;
  en: string;
  sourceAr: string;
  sourceEn: string;
  context: 'morning' | 'progress' | 'consistency' | 'resilience' | 'focus';
}

export const MOTIVATIONAL_QUOTES: MotivationalQuote[] = [
  {
    id: 'q1',
    ar: 'قليلٌ دائمٌ خيرٌ من كثيرٍ منقطع؛ فالخطوة الصغيرة كل يوم تصنع أثراً لا يُمحى.',
    en: 'Small, steady actions every day outlast occasional bursts of effort.',
    sourceAr: 'مبدأ الاستمرارية',
    sourceEn: 'Principle of Consistency',
    context: 'consistency',
  },
  {
    id: 'q2',
    ar: 'ما لا يُدرك كله لا يُترك جُلّه؛ أنجز ما تستطيعه اليوم بتركيز وإتقان.',
    en: 'Do not abandon what you cannot finish completely; master what is in front of you today.',
    sourceAr: 'حكمة الإنجاز',
    sourceEn: 'Wisdom of Progress',
    context: 'progress',
  },
  {
    id: 'q3',
    ar: 'النجاح ليس قفزة مفاجئة، بل مجموع قراراتك الصغيرة التي تتكرر بهدوء كل صباح.',
    en: 'Growth is rarely a sudden leap; it is the quiet sum of your daily morning choices.',
    sourceAr: 'روتين الصباح',
    sourceEn: 'Morning Discipline',
    context: 'morning',
  },
  {
    id: 'q4',
    ar: 'الأهداف الكبيرة لا تحتاج إلى وقتٍ إضافي بقدر ما تحتاج إلى خطة واضحة والتزام يومي.',
    en: 'Ambitious goals demand clarity and daily commitment more than extra hours.',
    sourceAr: 'وضوح الرؤية',
    sourceEn: 'Clarity of Purpose',
    context: 'focus',
  },
  {
    id: 'q5',
    ar: 'لا تحاسب نفسك على يومٍ تعثرت فيه؛ ابدأ من جديد الآن، فكل ساعة فرصة لبداية أنضج.',
    en: 'Do not punish yourself for a missed day; begin again right now with renewed clarity.',
    sourceAr: 'المرونة الإيجابية',
    sourceEn: 'Positive Resilience',
    context: 'resilience',
  },
  {
    id: 'q6',
    ar: 'استثمارك في عاداتك اليوم هو الهدية الأثمن التي تقدمها لنفسك بعد عام من الآن.',
    en: 'Investing in today’s habits is the finest gift you can offer your future self.',
    sourceAr: 'بناء العادات',
    sourceEn: 'Habit Architecture',
    context: 'consistency',
  },
  {
    id: 'q7',
    ar: 'ترتيب أولوياتك قبل بدء العمل يوفر نصف الجهد ويضاعف جودة النتائج.',
    en: 'Setting clear priorities before you start saves half the effort and doubles the outcome.',
    sourceAr: 'إدارة الأولويات',
    sourceEn: 'Priority Craft',
    context: 'focus',
  },
  {
    id: 'q8',
    ar: 'كل عادة صالحة تبنيها اليوم تصبح جزءاً من شخصيتك وسكينتك في الغد.',
    en: 'Every constructive habit you nurture today becomes part of your calm strength tomorrow.',
    sourceAr: 'النمو الشخصي',
    sourceEn: 'Personal Growth',
    context: 'progress',
  },
  {
    id: 'q9',
    ar: 'المحافظة على أوقات الصلاة تُنير اليوم وتمنح قلبك السكينة وتبارك لك في وقتك.',
    en: 'Guarding your daily prayers brings serenity to the heart and blessing to your time.',
    sourceAr: 'السكينة والبركة',
    sourceEn: 'Serenity & Blessing',
    context: 'consistency',
  },
  {
    id: 'q10',
    ar: 'الإنجاز الحقيقي لا يُقاس بالسرعة بل بالثبات على الطريق الصحيح مهما صغرت الخطوات.',
    en: 'True achievement is measured not by speed, but by staying steady on the right path.',
    sourceAr: 'قوة الثبات',
    sourceEn: 'Power of Steadiness',
    context: 'resilience',
  },
  {
    id: 'q11',
    ar: 'خصّص وقتاً هادئاً لمراجعة يومك؛ فمن يتأمل خطواته اليوم يُحسن مساره غداً.',
    en: 'Reflect calmly at the end of your day; clarity today shapes better choices tomorrow.',
    sourceAr: 'المراجعة الذاتية',
    sourceEn: 'Evening Reflection',
    context: 'focus',
  },
  {
    id: 'q12',
    ar: 'تذكّر أن بداية أي تغيير عظيم كانت ساعة صدقٍ مع النفس وعادة واحدة صغيرة.',
    en: 'Remember that every major transformation began with one honest decision and one small habit.',
    sourceAr: 'بداية التغيير',
    sourceEn: 'Starting Small',
    context: 'morning',
  },
];

export function getDailyQuote(seedOffset = 0, completionPct?: number): MotivationalQuote {
  const now = new Date();
  const daySeed = now.getFullYear() * 372 + (now.getMonth() + 1) * 31 + now.getDate();

  if (seedOffset === 0 && typeof completionPct === 'number') {
    const hour = now.getHours();
    if (completionPct >= 80) {
      return MOTIVATIONAL_QUOTES[1];
    }
    if (hour < 11) {
      return MOTIVATIONAL_QUOTES[2];
    }
  }

  const index = Math.abs(daySeed + seedOffset) % MOTIVATIONAL_QUOTES.length;
  return MOTIVATIONAL_QUOTES[index];
}

export function formatQuoteText(quote: MotivationalQuote, lang: Language) {
  return {
    text: lang === 'ar' ? quote.ar : quote.en,
    source: lang === 'ar' ? quote.sourceAr : quote.sourceEn,
  };
}

/**
 * Automatically rotates motivational phrases on a calm interval and supports manual cycling.
 */
export function useRotatingQuote(
  lang: Language,
  intervalMs = 18000,
  completionPct?: number
) {
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    if (intervalMs <= 0) return;
    const timer = window.setInterval(() => {
      setOffset((prev) => prev + 1);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);

  const nextQuote = useCallback(() => {
    setOffset((prev) => prev + 1);
  }, []);

  const quote = getDailyQuote(offset, completionPct);
  const formatted = formatQuoteText(quote, lang);

  return {
    quote,
    text: formatted.text,
    source: formatted.source,
    nextQuote,
  };
}
