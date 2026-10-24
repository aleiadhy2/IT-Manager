import React, { useState } from 'react';
import {
  LayoutDashboard,
  Wrench,
  Server,
  Package,
  Building2,
  Users,
  Database,
  Settings,
  ChevronRight,
  ChevronLeft,
  X,
  ShieldCheck,
  LogOut,
  ChevronUp,
  CheckCircle2,
  FileText,
} from 'lucide-react';
import { db } from '../data/localDb';
import { UserRole } from '../types';

const ROLE_LABELS: Record<UserRole, { label: string; badgeColor: string }> = {
  system_admin: { label: 'مدير النظام (Admin)', badgeColor: 'bg-purple-100 text-purple-800 border-purple-200' },
  network_engineer: { label: 'مهندس شبكات', badgeColor: 'bg-blue-100 text-blue-800 border-blue-200' },
  support_engineer: { label: 'مهندس دعم فني', badgeColor: 'bg-cyan-100 text-cyan-800 border-cyan-200' },
  specialist_employee: { label: 'أخصائي مستفيد', badgeColor: 'bg-amber-100 text-amber-800 border-amber-200' },
  approval_authority: { label: 'سلطة الاعتماد', badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
};

interface SidebarProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  isOpen: boolean;
  onToggle: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  syncPendingCount: number;
  onLogout?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onSelectTab,
  isOpen,
  onToggle,
  isMobileOpen,
  onCloseMobile,
  syncPendingCount,
  onLogout,
}) => {
  const currentUser = db.getCurrentUser();
  const currentRole: UserRole = currentUser?.role || 'system_admin';

  // Role-based visibility and tailored section names
  const rolePermissions: Record<UserRole, { allowed: string[]; labels: Record<string, string> }> = {
    system_admin: {
      allowed: ['dashboard', 'tickets', 'assets', 'inventory', 'org_employees', 'official_requests', 'sync_dashboard', 'settings'],
      labels: {
        dashboard: 'لوحة الإحصائيات الشاملة',
        tickets: 'تذاكر الصيانة',
        assets: 'الأصول التقنية',
        inventory: 'المخزون والتراخيص',
        org_employees: 'سجل الموظفين',
        official_requests: 'إدارة الطلبات الرسمية',
        sync_dashboard: 'المزامنة السحابية',
        settings: 'الإعدادات والقوالب',
      },
    },
    network_engineer: {
      allowed: ['dashboard', 'tickets', 'assets', 'sync_dashboard'],
      labels: {
        dashboard: 'لوحة مهندس الشبكات',
        tickets: 'تذاكر وبلاغات الشبكة',
        assets: 'سجل الأصول والشبكات',
        sync_dashboard: 'المزامنة السحابية',
      },
    },
    support_engineer: {
      allowed: ['dashboard', 'tickets', 'assets', 'sync_dashboard'],
      labels: {
        dashboard: 'لوحة مهندس الدعم',
        tickets: 'تذاكر الدعم الفني',
        assets: 'سجل الأصول التقنية',
        sync_dashboard: 'المزامنة السحابية',
      },
    },
    specialist_employee: {
      allowed: ['dashboard', 'tickets', 'assets'],
      labels: {
        dashboard: 'بوابة المستفيد',
        tickets: 'بلاغاتي ومتابعة الصيانة',
        assets:
          currentUser?.can_create_assets || currentUser?.can_edit_existing_assets
            ? 'إدارة الأصول والعهدة'
            : 'عهدتي التقنية الشخصية',
      },
    },
    approval_authority: {
      allowed: ['dashboard', 'tickets', 'assets', 'sync_dashboard'],
      labels: {
        dashboard: 'لوحة سلطة الاعتماد',
        tickets: 'تذاكر وطلبات الاعتماد',
        assets: 'أصول المنظمة',
        sync_dashboard: 'المزامنة السحابية',
      },
    },
  };

  const currentConfig = rolePermissions[currentRole] || rolePermissions.system_admin;

  const rawMenuItems = [
    { id: 'dashboard', label: currentConfig.labels.dashboard || 'لوحة الإحصائيات', icon: LayoutDashboard },
    { id: 'tickets', label: currentConfig.labels.tickets || 'تذاكر الصيانة', icon: Wrench },
    { id: 'assets', label: currentConfig.labels.assets || 'الأصول التقنية', icon: Server },
    { id: 'inventory', label: currentConfig.labels.inventory || 'المخزون والتراخيص', icon: Package },
    { id: 'org_employees', label: currentConfig.labels.org_employees || 'الموظفين', icon: Users },
    { id: 'official_requests', label: currentConfig.labels.official_requests || 'إدارة الطلبات الرسمية', icon: FileText, adminOnly: true },
    { id: 'sync_dashboard', label: currentConfig.labels.sync_dashboard || 'المزامنة السحابية', icon: Database, badge: syncPendingCount },
    { id: 'settings', label: currentConfig.labels.settings || 'الإعدادات والقوالب', icon: Settings, adminOnly: true },
  ];

  const menuItems = rawMenuItems.filter((item) => currentConfig.allowed.includes(item.id));

  return (
    <>
      {/* Mobile Backdrop */}
      {isMobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-black/30 backdrop-blur-sm lg:hidden transition-opacity duration-300 ease-in-out"
        />
      )}

      {/* Sidebar Container (Desktop & Mobile) - Positioned on the RIGHT in RTL */}
      <aside
        className={`fixed lg:sticky top-0 right-0 z-40 h-screen transition-all duration-300 ease-in-out flex flex-col justify-between glass-card-t1 border-l border-white/70 shadow-2xl lg:shadow-none bg-white/80 backdrop-blur-xl ${
          isOpen ? 'lg:w-64' : 'lg:w-20'
        } ${
          isMobileOpen
            ? 'translate-x-0 w-72'
            : 'translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Top Header / Branding in Sidebar */}
        <div className="p-4 border-b border-gray-100/70 flex items-center justify-between">
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#4A90D9] to-[#B8A9E8] flex items-center justify-center text-white shadow-md shadow-[#4A90D9]/25 shrink-0">
              <Server className="w-5 h-5" />
            </div>
            {(isOpen || isMobileOpen) && (
              <div className="flex flex-col overflow-hidden animate-in fade-in duration-200">
                <span className="font-extrabold text-sm text-[#1A1A2E] leading-tight truncate">
                  الدعم الفني والأصول
                </span>
                <span className="text-[10px] text-[#8E8E93] font-mono truncate">
                  IT Support System
                </span>
              </div>
            )}
          </div>

          {/* Mobile Close Button */}
          <button
            onClick={onCloseMobile}
            className="p-1.5 rounded-xl glass-button-t4 text-[#4A4A5A] lg:hidden hover:text-black"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Desktop Toggle Button */}
          <button
            onClick={onToggle}
            className="hidden lg:flex p-1.5 rounded-xl glass-button-t4 text-[#4A4A5A] hover:text-[#1A1A2E] transition-transform duration-200"
            title={isOpen ? 'طي القائمة الجانبية' : 'توسيع القائمة الجانبية'}
          >
            {isOpen ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* Navigation Items List */}
        <div className="flex-1 py-4 px-3 space-y-1.5 overflow-y-auto">
          <div className={`px-2 pb-2 text-[10px] font-bold text-[#8E8E93] uppercase tracking-wider ${!isOpen && 'lg:hidden'}`}>
            القائمة الرئيسية
          </div>

          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onSelectTab(item.id);
                  onCloseMobile();
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl text-xs sm:text-sm font-bold transition-all duration-200 group relative ${
                  isActive
                    ? 'bg-[#4A90D9] text-white shadow-lg shadow-[#4A90D9]/25 font-extrabold'
                    : 'text-[#4A4A5A] hover:bg-white/80 hover:text-[#1A1A2E]'
                } ${!isOpen && 'lg:justify-center lg:px-2'}`}
                title={!isOpen ? item.label : undefined}
              >
                <div
                  className={`p-1.5 rounded-xl transition-colors shrink-0 ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-white/60 text-[#4A90D9] group-hover:bg-[#4A90D9]/10'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>

                {(isOpen || isMobileOpen) && (
                  <span className="flex-1 text-right truncate">{item.label}</span>
                )}

                {item.badge && item.badge > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                      isActive
                        ? 'bg-white text-[#4A90D9]'
                        : 'bg-amber-500 text-white shadow-sm'
                    } ${!isOpen && 'lg:hidden'}`}
                  >
                    {item.badge}
                  </span>
                )}

                {item.adminOnly && (isOpen || isMobileOpen) && (
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-semibold ${
                    isActive ? 'bg-white/20 text-white' : 'bg-purple-100 text-purple-700'
                  }`}>
                    إدارة
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Sidebar Footer: Logged-in User Role & Logout */}
        <div className="p-3 border-t border-gray-100/70 bg-white/40">
          {(isOpen || isMobileOpen) ? (
            <div className="space-y-3">
              {/* User Info Card */}
              <div className="p-3 rounded-2xl bg-white/80 border border-white/90 shadow-xs space-y-2">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center shrink-0 shadow-inner">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div className="flex flex-col overflow-hidden">
                    <span className="text-xs font-bold text-[#1A1A2E] truncate">
                      {currentUser?.employee?.full_name || 'مهندس النظام'}
                    </span>
                    <span className="text-[11px] text-purple-700 font-extrabold truncate">
                      {currentUser ? ROLE_LABELS[currentUser.role]?.label : 'الصلاحية'}
                    </span>
                  </div>
                </div>

                {/* Quick Role Tester in Sidebar */}
                <div className="pt-1.5 border-t border-gray-100 flex items-center justify-between gap-1.5">
                  <span className="text-[10px] text-gray-500 font-bold shrink-0">اختبار الصلاحية:</span>
                  <select
                    value={currentUser?.role || 'system_admin'}
                    onChange={(e) => db.setCurrentUserRole(e.target.value as any)}
                    className="bg-amber-50/80 border border-amber-200 text-amber-900 rounded-lg text-[11px] font-bold px-2 py-1 w-full focus:outline-none cursor-pointer"
                  >
                    <option value="system_admin">👑 مدير النظام (Admin)</option>
                    <option value="network_engineer">🌐 مهندس شبكات (Network)</option>
                    <option value="support_engineer">🛠️ مهندس دعم فني (Support)</option>
                    <option value="specialist_employee">👤 أخصائي مستفيد (Employee)</option>
                    <option value="approval_authority">🛡️ سلطة الاعتماد (Approver)</option>
                  </select>
                </div>
              </div>

              {/* Logout Button */}
              {onLogout && (
                <button
                  onClick={onLogout}
                  className="w-full px-4 py-2.5 rounded-2xl bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>تسجيل الخروج</span>
                </button>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3">
              <button
                onClick={onLogout}
                className="w-10 h-10 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center shadow-xs transition-all cursor-pointer"
                title="تسجيل الخروج"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
};
