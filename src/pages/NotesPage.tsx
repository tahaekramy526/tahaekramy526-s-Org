import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pin, Plus, Search, Trash2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useData } from '../contexts/DataContext.tsx';
import { makeId } from '../services/firestoreService.ts';
import type { NoteItem } from '../types/enjaz.ts';

export const NotesPage: React.FC = () => {
  const { language } = useAuth();
  const { notes, upsertNote, deleteNote } = useData();
  const isAr = language === 'ar';

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [activeId, setActiveId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState(isAr ? 'عام' : 'General');
  const [pinned, setPinned] = useState(false);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const isNewDraftRef = useRef(false);
  const dirtyRef = useRef(false);

  const categoriesList = useMemo(() => {
    const set = new Set(notes.map((n) => n.category).filter(Boolean));
    return Array.from(set);
  }, [notes]);

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...notes]
      .filter((n) => {
        if (categoryFilter !== 'all' && n.category !== categoryFilter) return false;
        if (!q) return true;
        return (
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.category.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => Number(b.pinned) - Number(a.pinned));
  }, [notes, search, categoryFilter]);

  const activeNote = useMemo(
    () => notes.find((n) => n.id === activeId) || null,
    [notes, activeId]
  );

  const selectNote = (n: NoteItem) => {
    dirtyRef.current = false;
    isNewDraftRef.current = false;
    setActiveId(n.id);
    setTitle(n.title);
    setContent(n.content);
    setCategory(n.category);
    setPinned(n.pinned);
    setSaveState('idle');
  };

  const createNewNote = async () => {
    const newId = makeId('note');
    const newNote: Omit<NoteItem, 'uid' | 'createdAt' | 'updatedAt'> = {
      id: newId,
      title: isAr ? 'ملاحظة جديدة' : 'Untitled Note',
      content: '',
      category: isAr ? 'عام' : 'General',
      pinned: false,
    };
    await upsertNote(newNote, true);
    dirtyRef.current = false;
    setActiveId(newId);
    setTitle(newNote.title);
    setContent('');
    setCategory(newNote.category);
    setPinned(false);
    setSaveState('saved');
  };

  // Debounced auto-save (>= 1200ms per Firestore quota efficiency guidelines)
  useEffect(() => {
    if (!activeId || !dirtyRef.current) return;
    setSaveState('saving');
    const timer = window.setTimeout(async () => {
      await upsertNote(
        {
          id: activeId,
          title: title.trim() || (isAr ? 'ملاحظة بدون عنوان' : 'Untitled Note'),
          content,
          category: category.trim() || (isAr ? 'عام' : 'General'),
          pinned,
        },
        false
      );
      dirtyRef.current = false;
      setSaveState('saved');
    }, 1200);

    return () => window.clearTimeout(timer);
  }, [activeId, title, content, category, pinned, upsertNote, isAr]);

  const formatTimestamp = (ts: unknown) => {
    if (!ts) return '';
    if (typeof (ts as { toDate?: () => Date }).toDate === 'function') {
      return (ts as { toDate: () => Date }).toDate().toLocaleString(isAr ? 'ar-SA' : 'en-US');
    }
    return '';
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 min-h-[600px]">
      {/* Notes List Sidebar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute top-2.5 start-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isAr ? 'بحث في الملاحظات...' : 'Search notes...'}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 ps-9 pe-3 py-2 text-xs"
            />
          </div>
          <button
            type="button"
            onClick={createNewNote}
            className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-2 text-xs font-medium text-white hover:bg-teal-800 shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isAr ? 'جديدة' : 'New'}</span>
          </button>
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
        >
          <option value="all">{isAr ? 'كل التصنيفات' : 'All Categories'}</option>
          {categoriesList.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
          {filteredNotes.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              {isAr ? 'لا توجد ملاحظات مطابقة.' : 'No matching notes.'}
            </p>
          ) : (
            filteredNotes.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => selectNote(n)}
                className={`w-full py-3 px-2.5 text-start rounded-lg transition-colors cursor-pointer ${
                  n.id === activeId
                    ? 'bg-teal-50/70 dark:bg-teal-950/30'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium truncate">{n.title}</span>
                  {n.pinned && <Pin className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
                </div>
                <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {n.category} · {n.content.slice(0, 60) || (isAr ? 'فارغة' : 'Empty')}
                </div>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Editor Panel */}
      <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col gap-4">
        {!activeNote ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-16">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {isAr
                ? 'اختر ملاحظة من القائمة أو أنشئ ملاحظة جديدة (مع الحفظ التلقائي).'
                : 'Select a note or create a new one (auto-saved automatically).'}
            </p>
            <button
              type="button"
              onClick={createNewNote}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isAr ? 'إنشاء ملاحظة' : 'Create Note'}</span>
            </button>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>
                  {saveState === 'saving'
                    ? isAr
                      ? 'جارٍ الحفظ التلقائي...'
                      : 'Auto-saving...'
                    : saveState === 'saved'
                    ? isAr
                      ? 'تم الحفظ تلقائياً'
                      : 'Saved'
                    : ''}
                </span>
                {Boolean(activeNote.updatedAt) && (
                  <span>
                    · {isAr ? 'آخر تعديل:' : 'Updated:'} {formatTimestamp(activeNote.updatedAt)}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    dirtyRef.current = true;
                    setPinned((p) => !p);
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs cursor-pointer ${
                    pinned
                      ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Pin className="w-3.5 h-3.5" />
                  <span>{pinned ? (isAr ? 'مثبتة' : 'Pinned') : isAr ? 'تثبيت' : 'Pin'}</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const delId = activeNote.id;
                    setActiveId(null);
                    await deleteNote(delId);
                  }}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  dirtyRef.current = true;
                  setTitle(e.target.value);
                }}
                placeholder={isAr ? 'عنوان الملاحظة' : 'Note title'}
                className="sm:col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-base font-semibold"
              />
              <input
                type="text"
                value={category}
                onChange={(e) => {
                  dirtyRef.current = true;
                  setCategory(e.target.value);
                }}
                placeholder={isAr ? 'التصنيف' : 'Category'}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
              />
            </div>

            <textarea
              value={content}
              onChange={(e) => {
                dirtyRef.current = true;
                setContent(e.target.value);
              }}
              placeholder={isAr ? 'اكتب أفكارك ومذكراتك هنا...' : 'Write your thoughts and notes here...'}
              className="flex-1 min-h-[340px] w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-4 text-sm leading-relaxed resize-y"
            />
          </>
        )}
      </div>
    </div>
  );
};
