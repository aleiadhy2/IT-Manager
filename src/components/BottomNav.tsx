import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  Wrench,
  Server,
  Package,
  FileText,
} from 'lucide-react';
import { db } from '../data/localDb';
import { UserRole } from '../types';

interface BottomNavProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  isMobileSidebarOpen?: boolean;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  currentTab,
  onSelectTab,
  isMobileSidebarOpen = false,
}) => {
  const [, setDbRev] = useState(0);

  useEffect(() => {
    return db.subscribe(() => {
      setDbRev((r) => r + 1);
    });
  }, []);

  const currentUser = db.getCurrentUser();
  const currentRole: UserRole = currentUser?.role || 'system_admin';

  // Role permissions for quick access tabs
  const roleAllowedTabs: Record<string, string[]> = {
    system_admin: ['dashboard', 'tickets', 'assets', 'inventory', 'org_employees', 'official_requests', 'sync_dashboard', 'settings', 'form_builder'],
    network_engineer: ['dashboard', 'tickets', 'assets', 'sync_dashboard'],
    support_engineer: ['dashboard', 'tickets', 'assets', 'sync_dashboard'],
    specialist_employee: ['dashboard', 'tickets', 'assets'],
    approval_authority: ['dashboard', 'tickets', 'assets', 'sync_dashboard'],
  };

  const allowed = roleAllowedTabs[currentRole] || ['dashboard', 'tickets', 'assets'];

  // Master definition of the requested 5 quick buttons in order:
  // (البلاغات ، الاصول ، المخزون ، الطلبات ، الرئيسية)
  const navItems = [
    {
      id: 'dashboard',
      label: 'الرئيسية',
      icon: LayoutDashboard,
    },
    {
      id: 'tickets',
      label: 'البلاغات',
      icon: Wrench,
    },
    {
      id: 'assets',
      label: 'الأصول',
      icon: Server,
    },
    {
      id: 'inventory',
      label: 'المخزون',
      icon: Package,
    },
    {
      id: 'official_requests',
      label: 'الطلبات',
      icon: FileText,
    },
  ];

  // Filter only the buttons that the current user has permission to access
  const visibleItems = navItems.filter((item) => allowed.includes(item.id));

  // Compute live badges for alerts/counts
  const allTickets = db.getTickets();
  const myEmpId = currentUser?.employee_id || '';
  const myUserId = currentUser?.id || '';

  const relevantTickets = allTickets.filter((t) => {
    if (currentRole === 'system_admin' || currentRole === 'approval_authority') return true;
    if (currentRole === 'network_engineer' || currentRole === 'support_engineer') {
      const teamIds =
        Array.isArray(t.assigned_technician_ids) && t.assigned_technician_ids.length > 0
          ? t.assigned_technician_ids
          : t.assigned_technician_id
          ? [t.assigned_technician_id]
          : [];
      const isUnassigned = teamIds.length === 0;
      const isAssignedToMe = teamIds.some((id) => id === myEmpId || id === myUserId);
      return isUnassigned || isAssignedToMe;
    }
    if (currentRole === 'specialist_employee') {
      return t.requester_employee_id === myEmpId || t.requester_employee_id === myUserId;
    }
    return true;
  });

  const activeTicketsCount = relevantTickets.filter((t) => t.status !== 'completed' && t.status !== 'cancelled').length;
  const officialRequests = db.getOfficialRequests ? db.getOfficialRequests() : [];
  const pendingRequestsCount = officialRequests.filter((r) => r.status === 'تم التقديم' || r.status === 'مسودة').length;

  return (
    <aside
      dir="rtl"
      aria-label="شريط الوصول السريع السفلي"
      className={`fixed bottom-3 sm:bottom-4 left-1/2 -translate-x-1/2 z-30 w-[95%] max-w-lg transition-all duration-300 ${
        isMobileSidebarOpen
          ? 'opacity-0 pointer-events-none translate-y-12'
          : 'opacity-100 pointer-events-auto translate-y-0'
      }`}
    >
      <nav className="glass-card-t1 bg-white/92 backdrop-blur-xl border border-white/90 shadow-[0_10px_35px_rgba(31,38,135,0.18)] rounded-2xl sm:rounded-3xl p-1.5 sm:p-2 flex items-center justify-around gap-1">
        {visibleItems.map((item) => {
          const isActive = currentTab === item.id;
          const Icon = item.icon;

          let badgeCount = 0;
          if (item.id === 'tickets' && activeTicketsCount > 0) {
            badgeCount = activeTicketsCount;
          } else if (item.id === 'official_requests' && pendingRequestsCount > 0) {
            badgeCount = pendingRequestsCount;
          }

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`relative flex-1 flex flex-col items-center justify-center py-2 px-1.5 sm:px-2.5 rounded-xl sm:rounded-2xl transition-all duration-200 group active:scale-95 cursor-pointer ${
                isActive
                  ? 'bg-gradient-to-tr from-[#4A90D9] to-[#3B7EC2] text-white shadow-md shadow-[#4A90D9]/30 font-bold'
                  : 'text-[#4A4A5A] hover:text-[#1A1A2E] hover:bg-gray-100/70 font-semibold'
              }`}
            >
              {/* Icon Container with Badge */}
              <div className="relative flex items-center justify-center">
                <Icon
                  className={`w-5 h-5 transition-transform duration-200 group-hover:scale-110 ${
                    isActive ? 'text-white' : 'text-[#4A4A5A]'
                  }`}
                />
                {badgeCount > 0 && (
                  <span
                    className={`absolute -top-2 -right-2 px-1.5 py-0.2 min-w-4 text-[10px] font-mono font-extrabold rounded-full border flex items-center justify-center shadow-xs ${
                      isActive
                        ? 'bg-white text-[#4A90D9] border-white'
                        : 'bg-rose-500 text-white border-white'
                    }`}
                  >
                    {badgeCount > 99 ? '99+' : badgeCount}
                  </span>
                )}
              </div>

              {/* Label */}
              <span
                className={`text-[11px] mt-1 transition-colors leading-none tracking-tight ${
                  isActive ? 'text-white font-black' : 'text-[#4A4A5A]'
                }`}
              >
                {item.label}
              </span>

              {/* Active Dot Indicator */}
              {isActive && (
                <span className="w-1.5 h-1.5 rounded-full bg-white mt-1 shadow-xs animate-pulse" />
              )}
            </button>
          );
        })}
      </nav>
    </aside>
  );
};
