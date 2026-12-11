import {
  Coordinates,
  CalculationMethod,
  PrayerTimes,
  Madhab,
  type CalculationParameters,
} from 'adhan';
import type { PrayerMethodKey, PrayerSettings } from '../types/enjaz.ts';

export interface DailyPrayerTimes {
  dateKey: string;
  fajr: string;
  sunrise: string;
  dhuhr: string;
  asr: string;
  maghrib: string;
  isha: string;
  nextPrayer: 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha' | 'none';
}

export const PRAYER_METHOD_OPTIONS: Array<{
  key: PrayerMethodKey;
  ar: string;
  en: string;
}> = [
  { key: 'UmmAlQura', ar: 'أم القرى (مكة المكرمة)', en: 'Umm al-Qura (Makkah)' },
  { key: 'MuslimWorldLeague', ar: 'رابطة العالم الإسلامي', en: 'Muslim World League' },
  { key: 'Egyptian', ar: 'الهيئة المصرية العامة للمساحة', en: 'Egyptian General Authority' },
  { key: 'Karachi', ar: 'جامعة العلوم الإسلامية بكراتشي', en: 'University of Karachi' },
  { key: 'NorthAmerica', ar: 'الجمعية الإسلامية لأمريكا الشمالية (ISNA)', en: 'ISNA (North America)' },
  { key: 'Dubai', ar: 'دبي', en: 'Dubai' },
  { key: 'Kuwait', ar: 'الكويت', en: 'Kuwait' },
  { key: 'Qatar', ar: 'قطر', en: 'Qatar' },
  { key: 'Turkey', ar: 'رئاسة الشؤون الدينية التركية', en: 'Diyanet (Turkey)' },
  { key: 'MoonsightingCommittee', ar: 'لجنة تحري الهلال', en: 'Moonsighting Committee' },
  { key: 'Singapore', ar: 'سنغافورة', en: 'Singapore' },
  { key: 'Tehran', ar: 'طهران', en: 'Tehran' },
];

export const MANUAL_CITY_PRESETS: Array<{
  id: string;
  ar: string;
  en: string;
  lat: number;
  lng: number;
  method: PrayerMethodKey;
}> = [
  { id: 'makkah', ar: 'مكة المكرمة', en: 'Makkah', lat: 21.4225, lng: 39.8262, method: 'UmmAlQura' },
  { id: 'madinah', ar: 'المدينة المنورة', en: 'Madinah', lat: 24.4672, lng: 39.6111, method: 'UmmAlQura' },
  { id: 'riyadh', ar: 'الرياض', en: 'Riyadh', lat: 24.7136, lng: 46.6753, method: 'UmmAlQura' },
  { id: 'jeddah', ar: 'جدة', en: 'Jeddah', lat: 21.4858, lng: 39.1925, method: 'UmmAlQura' },
  { id: 'cairo', ar: 'القاهرة', en: 'Cairo', lat: 30.0444, lng: 31.2357, method: 'Egyptian' },
  { id: 'dubai', ar: 'دبي', en: 'Dubai', lat: 25.2048, lng: 55.2708, method: 'Dubai' },
  { id: 'amman', ar: 'عمّان', en: 'Amman', lat: 31.9454, lng: 35.9284, method: 'MuslimWorldLeague' },
  { id: 'kuwait', ar: 'الكويت', en: 'Kuwait City', lat: 29.3759, lng: 47.9774, method: 'Kuwait' },
  { id: 'doha', ar: 'الدوحة', en: 'Doha', lat: 25.2854, lng: 51.531, method: 'Qatar' },
  { id: 'istanbul', ar: 'إسطنبول', en: 'Istanbul', lat: 41.0082, lng: 28.9784, method: 'Turkey' },
  { id: 'london', ar: 'لندن', en: 'London', lat: 51.5074, lng: -0.1278, method: 'MuslimWorldLeague' },
  { id: 'newyork', ar: 'نيويورك', en: 'New York', lat: 40.7128, lng: -74.006, method: 'NorthAmerica' },
];

function getParams(method: PrayerMethodKey, madhab: 'shafi' | 'hanafi'): CalculationParameters {
  let params: CalculationParameters;
  switch (method) {
    case 'UmmAlQura':
      params = CalculationMethod.UmmAlQura();
      break;
    case 'Egyptian':
      params = CalculationMethod.Egyptian();
      break;
    case 'Karachi':
      params = CalculationMethod.Karachi();
      break;
    case 'NorthAmerica':
      params = CalculationMethod.NorthAmerica();
      break;
    case 'Dubai':
      params = CalculationMethod.Dubai();
      break;
    case 'Kuwait':
      params = CalculationMethod.Kuwait();
      break;
    case 'Qatar':
      params = CalculationMethod.Qatar();
      break;
    case 'Singapore':
      params = CalculationMethod.Singapore();
      break;
    case 'Turkey':
      params = CalculationMethod.Turkey();
      break;
    case 'Tehran':
      params = CalculationMethod.Tehran();
      break;
    case 'MoonsightingCommittee':
      params = CalculationMethod.MoonsightingCommittee();
      break;
    case 'MuslimWorldLeague':
    default:
      params = CalculationMethod.MuslimWorldLeague();
      break;
  }
  params.madhab = madhab === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  return params;
}

function fmtHHmm(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function calculatePrayerTimes(
  settings: PrayerSettings,
  date = new Date()
): DailyPrayerTimes | null {
  if (settings.latitude === null || settings.longitude === null) {
    return null;
  }
  const coords = new Coordinates(settings.latitude, settings.longitude);
  const params = getParams(settings.method, settings.madhab);
  const pt = new PrayerTimes(coords, date, params);
  const next = pt.nextPrayer();
  const nextMap: Record<string, DailyPrayerTimes['nextPrayer']> = {
    fajr: 'fajr',
    dhuhr: 'dhuhr',
    asr: 'asr',
    maghrib: 'maghrib',
    isha: 'isha',
  };

  return {
    dateKey: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`,
    fajr: fmtHHmm(pt.fajr),
    sunrise: fmtHHmm(pt.sunrise),
    dhuhr: fmtHHmm(pt.dhuhr),
    asr: fmtHHmm(pt.asr),
    maghrib: fmtHHmm(pt.maghrib),
    isha: fmtHHmm(pt.isha),
    nextPrayer: nextMap[String(next)] ?? 'none',
  };
}
