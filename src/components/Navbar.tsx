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
    <header className="sticky top-0 z-30 w-full px-2 sm:px-6 py-2 sm:py-3 transition-all duration-200">
      <div className="glass-card-t2 rounded-2xl px-3 sm:px-6 py-2 sm:py-2.5 flex items-center justify-between gap-2 sm:gap-4 border border-white/70 shadow-xs">
        {/* Right Zone: Sidebar Toggle & Section Title */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink-0 xs:shrink">
          {onToggleSidebar && (
            <button
              onClick={onToggleSidebar}
              className="p-2 sm:p-2.5 rounded-xl bg-white/80 hover:bg-white text-[#1A1A2E] border border-gray-200/70 shadow-xs hover:shadow transition-all shrink-0 active:scale-95 flex items-center justify-center cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#4A90D9]/30"
              title="فتح / إغلاق القائمة الجانبية"
              aria-label="القائمة الجانبية"
            >
              <Menu className="w-5 h-5 text-[#1A1A2E]" />
            </button>
          )}

          <div className="flex flex-col min-w-0">
            <span className="font-extrabold text-xs sm:text-base text-[#1A1A2E] tracking-tight leading-tight whitespace-nowrap overflow-hidden text-ellipsis max-w-[85px] xs:max-w-[130px] sm:max-w-[200px] md:max-w-none">
              {TAB_TITLES[currentTab] || 'عمليات الدعم الفني'}
            </span>
            <span className="text-[10px] sm:text-[11px] text-[#8E8E93] font-medium truncate hidden md:block">
              نظام إدارة الأصول والصيانة الموحد
            </span>
          </div>
        </div>

        {/* Center Zone: Role Switcher Dropdown (Temporary for Testing RBAC) */}
        <div className="flex items-center gap-1.5 sm:gap-2 bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-300/80 rounded-xl sm:rounded-2xl px-2 py-1 sm:px-3 sm:py-1.5 shadow-xs shrink min-w-0">
          <div className="flex flex-col min-w-0">
            <span className="text-[9px] font-extrabold text-amber-800 leading-none hidden sm:flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-ping" />
              تبديل الصلاحية (مؤقت للاختبار)
            </span>
            <div className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 sm:hidden shrink-0" />
              <select
                value={db.getCurrentUser()?.role || 'system_admin'}
                onChange={(e) => db.setCurrentUserRole(e.target.value as any)}
                className="bg-transparent font-extrabold text-[11px] sm:text-xs text-[#1A1A2E] focus:outline-none cursor-pointer pr-0 sm:pr-1 py-0.5 max-w-[105px] xs:max-w-[130px] sm:max-w-[170px] md:max-w-none truncate"
                title="اختر الصلاحية لاختبار تغير الشاشات والإحصائيات"
              >
                <option value="system_admin">👑 مدير النظام (Admin)</option>
                <option value="network_engineer">🌐 مهندس شبكات (Network)</option>
                <option value="support_engineer">🛠️ مهندس دعم (Support)</option>
                <option value="specialist_employee">👤 أخصائي مستفيد (Employee)</option>
                <option value="approval_authority">🛡️ سلطة الاعتماد (Approver)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Left Zone: Sync Status and Notifications */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          {/* Sync Status Badge & Action */}
          <button
            onClick={onSyncNow}
            disabled={isSyncing}
            title={syncStats.pending > 0 ? `${syncStats.pending} عمليات بانتظار المزامنة` : 'جميع البيانات متزامنة'}
            className={`flex items-center gap-1.5 px-2 sm:px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all shrink-0 ${
              syncStats.pending > 0
                ? 'bg-amber-50/80 text-amber-900 border-amber-300 hover:bg-amber-100 shadow-sm'
                : syncStats.conflict > 0
                ? 'bg-rose-50/80 text-rose-900 border-rose-300 animate-pulse'
                : 'bg-emerald-50/80 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${isSyncing ? 'animate-spin text-[#4A90D9]' : ''}`} />
            <span className="hidden md:inline">
              {isSyncing
                ? 'جاري المزامنة...'
                : syncStats.pending > 0
                ? `محفوظ محلياً (${syncStats.pending})`
                : syncStats.conflict > 0
                ? `تعارض (${syncStats.conflict})`
                : 'متزامن سحابياً'}
            </span>
            {syncStats.pending > 0 && (
              <span className="md:hidden text-[10px] font-bold bg-amber-500 text-white rounded-full px-1.5 py-0.2 shrink-0">
                {syncStats.pending}
              </span>
            )}
          </button>

          {/* Notifications Button */}
          <button
            onClick={onOpenNotifications}
            className="relative p-2 rounded-xl glass-button-t4 text-[#4A4A5A] hover:text-[#1A1A2E] cursor-pointer shrink-0"
            title="الإشعارات"
            aria-label="الإشعارات"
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
