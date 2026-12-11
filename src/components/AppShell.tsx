import React, { useState } from 'react';
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  CalendarDays,
  CheckSquare,
  Flame,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Repeat,
  Settings,
  Shield,
  StickyNote,
  Sun,
  Target,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useData } from '../contexts/DataContext.tsx';
import { NAV_LABELS } from '../lib/i18n.ts';
import { PWAInstallButton } from './PWAInstallButton.tsx';
import { OfflineIndicator } from './OfflineIndicator.tsx';
import { EnjazLogo } from './AppIcon.tsx';
import { ProfileEditModal, ProfileMenu } from './ProfileMenu.tsx';
import { UserAvatar } from './UserAvatar.tsx';
import type { NavSection } from '../types/enjaz.ts';

interface AppShellProps {
  activeSection: NavSection;
  onNavigate: (sec: NavSection) => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ activeSection, onNavigate, children }) => {
  const { profile, isAdmin, language, theme, setLanguage, setTheme, logout, globalSettings } = useAuth();
  const { notifications, toasts, dismissToast } = useData();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarEditOpen, setSidebarEditOpen] = useState(false);

  const isAr = language === 'ar';
  const unreadCount = notifications.filter((n) => !n.read).length;

  const navItems: Array<{ id: NavSection; icon: React.ComponentType<{ className?: string; strokeWidth?: number }>; adminOnly?: boolean }> = [
    { id: 'dashboard', icon: LayoutDashboard },
    { id: 'habits', icon: Repeat },
    { id: 'tasks', icon: CheckSquare },
    { id: 'goals', icon: Target },
    { id: 'calendar', icon: CalendarDays },
    { id: 'notifications', icon: Bell },
    { id: 'review', icon: BookOpen },
    { id: 'notes', icon: StickyNote },
    { id: 'challenges', icon: Flame },
    { id: 'gamification', icon: Award },
    { id: 'analytics', icon: BarChart3 },
    { id: 'assistant', icon: Bot },
    { id: 'settings', icon: Settings },
    ...(isAdmin ? [{ id: 'admin' as NavSection, icon: Shield, adminOnly: true }] : []),
  ];

  const handleNav = (id: NavSection) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  const renderNavList = () => (
    <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label={isAr ? 'القائمة الرئيسية' : 'Main Navigation'}>
      {navItems.map((item) => {
        const Icon = item.icon;
        const active = activeSection === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => handleNav(item.id)}
            className={`w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
              active
                ? 'bg-teal-700 text-white shadow-xs'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
            }`}
          >
            <span className="flex items-center gap-3 min-w-0">
              <span
                className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                  active
                    ? 'bg-white/15 text-white'
                    : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400'
                }`}
              >
                <Icon className="w-4 h-4" strokeWidth={1.85} />
              </span>
              <span className="truncate">{isAr ? NAV_LABELS[item.id].ar : NAV_LABELS[item.id].en}</span>
            </span>
            {item.id === 'notifications' && unreadCount > 0 && (
              <span className={`text-xs font-mono tabular-nums ${active ? 'text-teal-100' : 'text-teal-700 dark:text-teal-400'}`}>
                {unreadCount}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-e border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 no-print">
        <div className="flex items-center gap-2.5 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <EnjazLogo className="w-8 h-8 shrink-0" />
          <div className="min-w-0">
            <div className="text-base font-bold tracking-tight truncate">
              {isAr ? 'إنجاز' : 'Enjaz'}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {isAr ? 'كل يوم خطوة نحو الأفضل' : 'Step better every day'}
            </div>
          </div>
        </div>

        {renderNavList()}

        <div className="p-3 border-t border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2 px-1 py-1">
            <button
              type="button"
              onClick={() => setSidebarEditOpen(true)}
              title={isAr ? 'تعديل الملف الشخصي والأيقونة' : 'Edit Profile & Avatar'}
              className="flex items-center gap-2.5 flex-1 min-w-0 rounded-lg p-1.5 text-start hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
            >
              <UserAvatar
                name={profile?.displayName}
                photoURL={profile?.photoURL}
                sizeClass="w-8 h-8"
                textClass="text-xs"
                iconClass="w-4 h-4"
              />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold truncate">{profile?.displayName}</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums truncate">
                  {isAr ? `المستوى ${profile?.level ?? 1} · ${profile?.points ?? 0} نقطة` : `Lv.${profile?.level ?? 1} · ${profile?.points ?? 0} pts`}
                </div>
              </div>
            </button>
            <button
              type="button"
              onClick={logout}
              title={isAr ? 'تسجيل الخروج' : 'Sign Out'}
              aria-label={isAr ? 'تسجيل الخروج' : 'Sign Out'}
              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 w-72 max-w-[82vw] flex flex-col bg-white dark:bg-slate-900 border-e border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <EnjazLogo className="w-7 h-7 shrink-0" />
                <span className="font-bold text-base">{isAr ? 'إنجاز' : 'Enjaz'}</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label={isAr ? 'إغلاق القائمة' : 'Close menu'}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderNavList()}
            <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  setSidebarEditOpen(true);
                }}
                className="w-full flex items-center gap-2.5 rounded-lg p-1.5 text-start hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
              >
                <UserAvatar
                  name={profile?.displayName}
                  photoURL={profile?.photoURL}
                  sizeClass="w-8 h-8"
                  textClass="text-xs"
                  iconClass="w-4 h-4"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold truncate">{profile?.displayName}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums truncate">
                    {isAr ? `المستوى ${profile?.level ?? 1} · ${profile?.points ?? 0} نقطة` : `Lv.${profile?.level ?? 1} · ${profile?.points ?? 0} pts`}
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={logout}
                className="w-full flex items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>{isAr ? 'تسجيل الخروج' : 'Sign Out'}</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean 3-Zone Top Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 px-4 sm:px-6 py-3 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label={isAr ? 'فتح القائمة' : 'Open menu'}
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <h2 className="text-base sm:text-lg font-semibold truncate">
              {isAr ? NAV_LABELS[activeSection].ar : NAV_LABELS[activeSection].en}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton lang={language} />
            <button
              type="button"
              onClick={() => handleNav('notifications')}
              aria-label={isAr ? 'الإشعارات' : 'Notifications'}
              className="relative p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -end-1 min-w-[16px] h-4 px-1 rounded-full bg-teal-700 text-white text-[10px] font-mono flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setLanguage(isAr ? 'en' : 'ar')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isAr ? 'EN' : 'AR'}</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label={isAr ? 'تبديل المظهر' : 'Toggle theme'}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <ProfileMenu onNavigate={handleNav} />
          </div>
        </header>

        {/* Platform Announcement (if set by Admin) */}
        {(isAr ? globalSettings?.announcementAr : globalSettings?.announcementEn) && (
          <div className="px-4 sm:px-6 py-2 bg-teal-50 dark:bg-teal-950/40 border-b border-teal-200 dark:border-teal-900 text-xs text-teal-900 dark:text-teal-200 no-print">
            {isAr ? globalSettings?.announcementAr : globalSettings?.announcementEn}
          </div>
        )}

        {/* Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Toast Stack */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 end-4 z-50 flex flex-col gap-2 max-w-sm no-print">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-xs font-medium shadow-lg ${
                t.type === 'error'
                  ? 'border-rose-300 bg-rose-600 text-white'
                  : t.type === 'info'
                  ? 'border-slate-300 dark:border-slate-700 bg-slate-900 text-white'
                  : 'border-teal-300 bg-teal-700 text-white'
              }`}
            >
              <span>{t.text}</span>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="opacity-80 hover:opacity-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      <OfflineIndicator lang={language} />
      <ProfileEditModal open={sidebarEditOpen} onClose={() => setSidebarEditOpen(false)} />
    </div>
  );
};
