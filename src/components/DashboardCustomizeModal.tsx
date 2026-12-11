import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  GripVertical,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  ALL_DASHBOARD_SECTIONS,
  ALL_SHORTCUTS,
  reorderList,
  type DashboardPreferences,
} from '../lib/dashboardPrefs.ts';
import type { Language } from '../types/enjaz.ts';
import { AppIcon } from './AppIcon.tsx';

interface DashboardCustomizeModalProps {
  open: boolean;
  language: Language;
  prefs: DashboardPreferences;
  onChange: (next: DashboardPreferences) => void;
  onReset: () => void;
  onClose: () => void;
}

export const DashboardCustomizeModal: React.FC<DashboardCustomizeModalProps> = ({
  open,
  language,
  prefs,
  onChange,
  onReset,
  onClose,
}) => {
  const isAr = language === 'ar';
  const [tab, setTab] = useState<'shortcuts' | 'sections'>('shortcuts');
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  if (!open) return null;

  const toggleShortcut = (idx: number) => {
    const nextShortcuts = prefs.shortcuts.map((item, i) =>
      i === idx ? { ...item, visible: !item.visible } : item
    );
    onChange({ ...prefs, shortcuts: nextShortcuts });
  };

  const moveShortcut = (from: number, to: number) => {
    onChange({
      ...prefs,
      shortcuts: reorderList(prefs.shortcuts, from, to),
    });
  };

  const toggleSection = (idx: number) => {
    const visibleCount = prefs.sections.filter((s) => s.visible).length;
    const target = prefs.sections[idx];
    if (target.visible && visibleCount <= 1) {
      return; // Keep at least one section visible
    }
    const nextSections = prefs.sections.map((item, i) =>
      i === idx ? { ...item, visible: !item.visible } : item
    );
    onChange({ ...prefs, sections: nextSections });
  };

  const moveSection = (from: number, to: number) => {
    onChange({
      ...prefs,
      sections: reorderList(prefs.sections, from, to),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isAr ? 'تخصيص لوحة التحكم' : 'Customize Dashboard'}
        className="w-full max-w-lg max-h-[88vh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border border-teal-200/70 dark:border-teal-800/60 flex items-center justify-center shrink-0">
              <SlidersHorizontal className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                {isAr ? 'تخصيص لوحة التحكم' : 'Customize Dashboard'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isAr
                  ? 'اختر الأيقونات الظاهرة وأعد ترتيبها بالسحب أو الأسهم'
                  : 'Choose visible icons and reorder them by dragging or arrows'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Segmented Tabs */}
        <div className="px-5 pt-4">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => {
                setTab('shortcuts');
                setDragIndex(null);
              }}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'shortcuts'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {isAr ? 'أيقونات الاختصارات' : 'Shortcut Icons'}
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('sections');
                setDragIndex(null);
              }}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'sections'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {isAr ? 'ترتيب أقسام اللوحة' : 'Dashboard Sections'}
            </button>
          </div>
        </div>

        {/* Scrollable List */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-2">
          {tab === 'shortcuts'
            ? prefs.shortcuts.map((item, idx) => {
                const def = ALL_SHORTCUTS.find((s) => s.id === item.id);
                if (!def) return null;
                return (
                  <div
                    key={item.id}
                    draggable
                    onDragStart={() => setDragIndex(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragIndex !== null && dragIndex !== idx) {
                        moveShortcut(dragIndex, idx);
                      }
                      setDragIndex(null);
                    }}
                    onDragEnd={() => setDragIndex(null)}
                    className={`flex items-center justify-between gap-3 rounded-xl border p-3 transition-colors ${
                      dragIndex === idx
                        ? 'border-teal-600 bg-teal-50/60 dark:bg-teal-950/40'
                        : item.visible
                        ? 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                        : 'border-slate-200/70 dark:border-slate-800/70 bg-slate-50/70 dark:bg-slate-950/50 opacity-75'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 cursor-grab active:cursor-grabbing shrink-0"
                        title={isAr ? 'اسحب لإعادة الترتيب' : 'Drag to reorder'}
                      >
                        <GripVertical className="w-4 h-4" />
                      </span>
                      <span className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-teal-700 dark:text-teal-400 flex items-center justify-center shrink-0">
                        <AppIcon name={def.icon} className="w-4 h-4" strokeWidth={1.85} />
                      </span>
                      <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {isAr ? def.ar : def.en}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveShortcut(idx, idx - 1)}
                        title={isAr ? 'تحريك لأعلى' : 'Move up'}
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === prefs.shortcuts.length - 1}
                        onClick={() => moveShortcut(idx, idx + 1)}
                        title={isAr ? 'تحريك لأسفل' : 'Move down'}
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleShortcut(idx)}
                        aria-pressed={item.visible}
                        title={item.visible ? (isAr ? 'إخفاء' : 'Hide') : isAr ? 'إظهار' : 'Show'}
                        className={`ms-1 inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                          item.visible
                            ? 'bg-teal-700 text-white hover:bg-teal-800'
                            : 'border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        {item.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        <span>{item.visible ? (isAr ? 'ظاهرة' : 'Shown') : isAr ? 'مخفية' : 'Hidden'}</span>
                      </button>
                    </div>
                  </div>
                );
              })
            : prefs.sections.map((item, idx) => {
                const def = ALL_DASHBOARD_SECTIONS.find((s) => s.id === item.id);
                if (!def) return null;
                return (
                  <div
                    key={item.id}
                    draggable
                    onDragStart={() => setDragIndex(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragIndex !== null && dragIndex !== idx) {
                        moveSection(dragIndex, idx);
                      }
                      setDragIndex(null);
                    }}
                    onDragEnd={() => setDragIndex(null)}
                    className={`flex items-center justify-between gap-3 rounded-xl border p-3 transition-colors ${
                      dragIndex === idx
                        ? 'border-teal-600 bg-teal-50/60 dark:bg-teal-950/40'
                        : item.visible
                        ? 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                        : 'border-slate-200/70 dark:border-slate-800/70 bg-slate-50/70 dark:bg-slate-950/50 opacity-75'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        className="mt-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 cursor-grab active:cursor-grabbing shrink-0"
                        title={isAr ? 'اسحب لإعادة الترتيب' : 'Drag to reorder'}
                      >
                        <GripVertical className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {isAr ? def.ar : def.en}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                          {isAr ? def.descAr : def.descEn}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveSection(idx, idx - 1)}
                        title={isAr ? 'تحريك لأعلى' : 'Move up'}
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === prefs.sections.length - 1}
                        onClick={() => moveSection(idx, idx + 1)}
                        title={isAr ? 'تحريك لأسفل' : 'Move down'}
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleSection(idx)}
                        aria-pressed={item.visible}
                        title={item.visible ? (isAr ? 'إخفاء' : 'Hide') : isAr ? 'إظهار' : 'Show'}
                        className={`ms-1 inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                          item.visible
                            ? 'bg-teal-700 text-white hover:bg-teal-800'
                            : 'border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        {item.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        <span>{item.visible ? (isAr ? 'ظاهرة' : 'Shown') : isAr ? 'مخفية' : 'Hidden'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{isAr ? 'استعادة الافتراضي' : 'Reset Defaults'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            {isAr ? 'حفظ وإغلاق' : 'Done'}
          </button>
        </div>
      </div>
    </div>
  );
};
