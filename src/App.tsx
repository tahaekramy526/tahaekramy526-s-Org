import React, { useState } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext.tsx';
import { DataProvider } from './contexts/DataContext.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { AuthGate } from './components/AuthGate.tsx';
import { AppShell } from './components/AppShell.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { HabitsPage } from './pages/HabitsPage.tsx';
import { TasksPage } from './pages/TasksPage.tsx';
import { GoalsPage } from './pages/GoalsPage.tsx';
import { CalendarPage } from './pages/CalendarPage.tsx';
import { NotificationsPrayerPage } from './pages/NotificationsPrayerPage.tsx';
import { DailyReviewPage } from './pages/DailyReviewPage.tsx';
import { NotesPage } from './pages/NotesPage.tsx';
import { ChallengesPage } from './pages/ChallengesPage.tsx';
import { GamificationPage } from './pages/GamificationPage.tsx';
import { AnalyticsPage } from './pages/AnalyticsPage.tsx';
import { AssistantPage } from './pages/AssistantPage.tsx';
import { SettingsPage } from './pages/SettingsPage.tsx';
import { AdminPage } from './pages/AdminPage.tsx';
import type { NavSection } from './types/enjaz.ts';

const EnjazAppContent: React.FC = () => {
  const {
    firebaseUser,
    authReady,
    profile,
    twoFactorPending,
    accountStatus,
    globalSettings,
    isAdmin,
    language,
  } = useAuth();
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300">
        <div className="text-center space-y-2">
          <div className="w-8 h-8 rounded-full border-2 border-teal-700 border-t-transparent animate-spin mx-auto" />
          <p className="text-xs font-medium">
            {language === 'ar' ? 'جارٍ تجهيز مساحة إنجاز...' : 'Loading Enjaz workspace...'}
          </p>
        </div>
      </div>
    );
  }

  const isLockedOut =
    !firebaseUser ||
    !firebaseUser.emailVerified ||
    twoFactorPending ||
    (accountStatus?.accountStatus === 'suspended' && !isAdmin) ||
    (globalSettings?.maintenanceMode && !isAdmin) ||
    !profile;

  if (isLockedOut) {
    return <AuthGate />;
  }

  const renderSection = () => {
    switch (activeSection) {
      case 'dashboard':
        return <DashboardPage onNavigate={setActiveSection} />;
      case 'habits':
        return <HabitsPage />;
      case 'tasks':
        return <TasksPage />;
      case 'goals':
        return <GoalsPage />;
      case 'calendar':
        return <CalendarPage />;
      case 'notifications':
        return <NotificationsPrayerPage />;
      case 'review':
        return <DailyReviewPage />;
      case 'notes':
        return <NotesPage />;
      case 'challenges':
        return <ChallengesPage />;
      case 'gamification':
        return <GamificationPage />;
      case 'analytics':
        return <AnalyticsPage />;
      case 'assistant':
        return <AssistantPage />;
      case 'settings':
        return <SettingsPage />;
      case 'admin':
        return <AdminPage />;
      default:
        return <DashboardPage onNavigate={setActiveSection} />;
    }
  };

  return (
    <AppShell activeSection={activeSection} onNavigate={setActiveSection}>
      {renderSection()}
    </AppShell>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <DataProvider>
          <EnjazAppContent />
        </DataProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
