/**
 * IT Tech Support Operations - Master Application Entry
 * Project: it_tech_supported
 * Conformant with: Visual Identity & Design System and Master Plan
 */

import React, { useEffect, useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { Navbar } from './components/Navbar';
import { DashboardView } from './components/DashboardView';
import { TicketsView } from './components/TicketsView';
import { AssetsView } from './components/AssetsView';
import { InventoryView } from './components/InventoryView';
import { OrgEmployeesView } from './components/OrgEmployeesView';
import { OfficialRequestsView } from './components/OfficialRequestsView';
import { SettingsView } from './components/SettingsView';
import { SyncDashboardView } from './components/SyncDashboardView';
import { NotificationDrawer } from './components/NotificationDrawer';
import { BackButton } from './components/BackButton';
import { LoginView } from './components/LoginView';
import { SplashScreen } from './components/SplashScreen';
import { BottomNav } from './components/BottomNav';
import { db } from './data/localDb';
import { CheckCircle2, AlertTriangle } from 'lucide-react';

export default function App() {
  const [showSplash, setShowSplash] = useState<boolean>(true);
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);
  const [, setDbVersion] = useState(0);
  const [currentTab, setCurrentTab] = useState<string>('dashboard');
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [isNotificationDrawerOpen, setIsNotificationDrawerOpen] = useState<boolean>(false);
  const [syncToast, setSyncToast] = useState<{ message: string; type: 'success' | 'warn' } | null>(null);

  // Show splash screen for exactly 5 seconds on cold start / app launch
  useEffect(() => {
    const timer = setTimeout(() => {
      setShowSplash(false);
    }, 5000);
    return () => clearTimeout(timer);
  }, []);

  // Sidebar responsive & animation states
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(true);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);

  // Subscribe to local database reactive streams (drift/bloc equivalent in React)
  useEffect(() => {
    const unsubscribe = db.subscribe(() => {
      setDbVersion((v) => v + 1);
    });
    return () => unsubscribe();
  }, []);

  // Enforce role-based tab access control
  const currentUser = db.getCurrentUser();
  const currentRole = currentUser?.role || 'system_admin';

  useEffect(() => {
    const roleAllowedTabs: Record<string, string[]> = {
      system_admin: ['dashboard', 'tickets', 'assets', 'inventory', 'org_employees', 'official_requests', 'sync_dashboard', 'settings', 'form_builder'],
      network_engineer: ['dashboard', 'tickets', 'assets', 'sync_dashboard'],
      support_engineer: ['dashboard', 'tickets', 'assets', 'sync_dashboard'],
      specialist_employee: ['dashboard', 'tickets', 'assets'],
      approval_authority: ['dashboard', 'tickets', 'assets', 'sync_dashboard'],
    };
    const allowed = roleAllowedTabs[currentRole] || ['dashboard'];
    if (!allowed.includes(currentTab)) {
      setCurrentTab('dashboard');
    }
  }, [currentRole, currentTab]);

  const syncStats = db.getSyncStats();
  const unreadNotifications = db.getNotifications().filter((n) => !n.is_read).length;

  const handleSyncNow = async () => {
    if (isSyncing) return;
    setIsSyncing(true);
    try {
      const result = await db.syncNow();
      if (!result.success && result.error) {
        setSyncToast({
          message: `خطأ في المزامنة: ${result.error}`,
          type: 'warn',
        });
      } else if (result.conflicts > 0) {
        setSyncToast({
          message: `تم رفع ${result.pushed} عملية وسحب ${result.pulled} سجل مع وجود ${result.conflicts} تعارض بحاجة إلى فض يدوي`,
          type: 'warn',
        });
      } else {
        setSyncToast({
          message: `تمت المزامنة بنجاح! تم رفع ${result.pushed} عملية وسحب وتحديث ${result.pulled} سجل من السيرفر.`,
          type: 'success',
        });
      }
    } catch (e: any) {
      setSyncToast({
        message: 'تعذر الاتصال بالخادم، تم الإبقاء على العمليات في الطابور المحلي بأمان',
        type: 'warn',
      });
    } finally {
      setIsSyncing(false);
      setTimeout(() => setSyncToast(null), 4000);
    }
  };

  const handleLoginSuccess = () => {
    setIsLoggedIn(true);
    // If the logged-in user has unsynced local operations, push them before pulling from server
    const pendingCount = db.getSyncStats().pending;
    if (pendingCount > 0 && db.isOnline()) {
      db.syncNow().catch((err) => {
        console.warn('Auto sync on login error:', err);
      });
    } else {
      db.syncFromServerToPhone().catch((err) => {
        console.warn('Auto sync on login error:', err);
      });
    }
  };

  const handleLogout = () => {
    db.logout();
    setIsLoggedIn(false);
  };

  // 5-second application startup splash screen
  if (showSplash) {
    return <SplashScreen onFinish={() => setShowSplash(false)} />;
  }

  // If user is not logged in, render the professional LoginView
  if (!isLoggedIn) {
    return <LoginView onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <div className="min-h-screen flex flex-row bg-gradient-to-br from-[#E8F0FE] via-[#F0E6FA] to-[#FDE8F0] selection:bg-[#4A90D9]/20">
      {/* Right-sided Collapsible Sidebar (In RTL, the first element is placed on the Right) */}
      <Sidebar
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        isOpen={isSidebarOpen}
        onToggle={() => setIsSidebarOpen(!isSidebarOpen)}
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        syncPendingCount={syncStats.pending}
        onLogout={handleLogout}
      />

      {/* Main Content Area (To the left of the sidebar) */}
      <div className="flex-1 flex flex-col min-w-0 transition-all duration-300">
        {/* Top Navbar */}
        <Navbar
          currentTab={currentTab}
          onSelectTab={setCurrentTab}
          syncStats={syncStats}
          onSyncNow={handleSyncNow}
          isSyncing={isSyncing}
          onOpenNotifications={() => setIsNotificationDrawerOpen(true)}
          unreadCount={unreadNotifications}
          onToggleSidebar={() => {
            if (window.innerWidth < 1024) {
              setIsMobileSidebarOpen(!isMobileSidebarOpen);
            } else {
              setIsSidebarOpen(!isSidebarOpen);
            }
          }}
          onLogout={handleLogout}
        />

        {/* Viewport Content */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-4 sm:py-6 pb-28 sm:pb-32 relative">
          {/* Back Button on all sub-screens (in document flow above page header to prevent overlapping titles) */}
          {currentTab !== 'dashboard' && !isMobileSidebarOpen && (
            <div className="mb-3 sm:mb-4 flex items-center justify-start">
              <BackButton onClick={() => setCurrentTab('dashboard')} />
            </div>
          )}

          {currentTab === 'dashboard' && <DashboardView onSelectTab={setCurrentTab} />}

          {currentTab === 'tickets' && <TicketsView />}

          {currentTab === 'assets' && <AssetsView />}

          {currentTab === 'inventory' && <InventoryView />}

          {currentTab === 'org_employees' && <OrgEmployeesView />}

          {currentTab === 'official_requests' && <OfficialRequestsView />}

          {(currentTab === 'settings' || currentTab === 'form_builder') && (
            <SettingsView />
          )}

          {currentTab === 'sync_dashboard' && (
            <SyncDashboardView onSyncNow={handleSyncNow} isSyncing={isSyncing} />
          )}
        </main>

        {/* Quiet Footer */}
        <footer className="mt-8 border-t border-white/40 py-5 px-4 sm:px-6 text-center text-xs text-[#8E8E93]">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="font-bold text-[#1A1A2E]">نظام عمليات الدعم الفني وإدارة الأصول</span>
              <span className="font-mono text-[11px] bg-white/60 px-2 py-0.5 rounded-md border border-white">
                it_tech_supported
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span>العمل بنمط عدم الاتصال أولاً (Offline-First)</span>
              <span>·</span>
              <span>المزامنة اليدوية ثنائية الاتجاه</span>
            </div>
          </div>
        </footer>
      </div>

      {/* Floating Bottom Quick Access Navigation Bar (Role-filtered & hides when mobile sidebar opens) */}
      <BottomNav
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        isMobileSidebarOpen={isMobileSidebarOpen}
      />

      {/* Sync Toast Notification */}
      {syncToast && (
        <div className="fixed bottom-6 left-6 z-50 animate-in slide-in-from-bottom-3 duration-200">
          <div
            className={`px-4 py-3 rounded-2xl shadow-xl flex items-center gap-3 border ${
              syncToast.type === 'success'
                ? 'bg-emerald-600 text-white border-emerald-400'
                : 'bg-amber-600 text-white border-amber-400'
            }`}
          >
            {syncToast.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 shrink-0" />
            ) : (
              <AlertTriangle className="w-5 h-5 shrink-0" />
            )}
            <span className="text-xs sm:text-sm font-bold">{syncToast.message}</span>
          </div>
        </div>
      )}

      {/* In-App Notifications Drawer */}
      <NotificationDrawer
        isOpen={isNotificationDrawerOpen}
        onClose={() => setIsNotificationDrawerOpen(false)}
        onSelectTicket={() => {
          setCurrentTab('tickets');
        }}
      />
    </div>
  );
}
