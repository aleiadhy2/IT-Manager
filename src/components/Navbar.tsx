import React from 'react';
import {
  Bell,
  RefreshCw,
  Menu,
} from 'lucide-react';
import { db } from '../data/localDb';

interface NavbarProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  syncStats: { pending: number; syncing: number; synced: number; conflict: number; failed: number };
  onSyncNow: () => void;
  isSyncing: boolean;
  onOpenNotifications: () => void;
  unreadCount: number;
  onToggleSidebar?: () => void;
  onLogout?: () => void;
}

const TAB_TITLES: Record<string, string> = {
  dashboard: 'لوحة الإحصائيات والمؤشرات',
  tickets: 'تذاكر وبلاغات الصيانة',
  assets: 'سجل الأصول الرقمية والشبكية',
  inventory: 'إدارة المخزون والتراخيص',
  org_employees: 'سجل الموظفين والحسابات',
  settings: 'إعدادات النظام والحوكمة',
  form_builder: 'باني النماذج والقوالب',
  sync_dashboard: 'مركز المزامنة السحابية',
};

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  onSelectTab,
  syncStats,
  onSyncNow,
  isSyncing,
  onOpenNotifications,
  unreadCount,
  onToggleSidebar,
}) => {
  return (
    <header className="sticky top-0 z-30 w-full px-4 sm:px-6 py-3 transition-all duration-200">
      <div className="glass-card-t2 rounded-2xl px-4 sm:px-6 py-2.5 flex items-center justify-between gap-4 border border-white/70">
        {/* Right Zone: Sidebar Toggle & Section Title */}
        <div className="flex items-center gap-3 overflow-hidden">
          {onToggleSidebar && (
            <button
              onClick={onToggleSidebar}
              className="p-2 rounded-xl glass-button-t4 text-[#1A1A2E] hover:bg-white transition-all shrink-0"
              title="فتح / إغلاق القائمة الجانبية"
            >
              <Menu className="w-5 h-5 text-[#1A1A2E]" />
            </button>
          )}

          <div className="flex flex-col overflow-hidden">
            <span className="font-extrabold text-sm sm:text-base text-[#1A1A2E] tracking-tight leading-tight whitespace-nowrap overflow-hidden text-ellipsis">
              {TAB_TITLES[currentTab] || 'عمليات الدعم الفني'}
            </span>
            <span className="text-[10px] sm:text-[11px] text-[#8E8E93] font-medium truncate">
              نظام إدارة الأصول والصيانة الموحد
            </span>
          </div>
        </div>

        {/* Left Zone: Sync Status and Notifications */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {/* Sync Status Badge & Action */}
          <button
            onClick={onSyncNow}
            disabled={isSyncing}
            title={syncStats.pending > 0 ? `${syncStats.pending} عمليات بانتظار المزامنة` : 'جميع البيانات متزامنة'}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
              syncStats.pending > 0
                ? 'bg-amber-50/80 text-amber-900 border-amber-300 hover:bg-amber-100 shadow-sm'
                : syncStats.conflict > 0
                ? 'bg-rose-50/80 text-rose-900 border-rose-300 animate-pulse'
                : 'bg-emerald-50/80 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-[#4A90D9]' : ''}`} />
            <span className="hidden sm:inline">
              {isSyncing
                ? 'جاري المزامنة...'
                : syncStats.pending > 0
                ? `محفوظ محلياً (${syncStats.pending})`
                : syncStats.conflict > 0
                ? `تعارض (${syncStats.conflict})`
                : 'متزامن سحابياً'}
            </span>
          </button>

          {/* Notifications Button */}
          <button
            onClick={onOpenNotifications}
            className="relative p-2 rounded-xl glass-button-t4 text-[#4A4A5A] hover:text-[#1A1A2E] cursor-pointer"
            title="الإشعارات"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
