import React, { useState, useEffect } from 'react';
import {
  Wrench,
  Clock,
  ShieldCheck,
  BarChart3,
  Activity,
  Layers,
  FileText,
  CheckCircle2,
  Sparkles,
  Laptop,
  Printer,
  Wifi,
  Code2,
  ArrowUpRight,
  TrendingUp,
} from 'lucide-react';
import { db } from '../data/localDb';
import { UserRole, MaintenanceTicket } from '../types';

interface DashboardViewProps {
  onSelectTab?: (tab: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({ onSelectTab }) => {
  const [, setDbRev] = useState(0);

  useEffect(() => {
    return db.subscribe(() => {
      setDbRev((r) => r + 1);
    });
  }, []);

  const currentUser = db.getCurrentUser();
  const role: UserRole = currentUser?.role || 'system_admin';
  const myEmpId = currentUser?.employee_id || '';
  const myUserId = currentUser?.id || '';

  const allTickets = db.getTickets();
  const employees = db.getEmployees();
  const currentEmp = employees.find((e) => e.id === myEmpId || e.id === myUserId);

  const [timeframe, setTimeframe] = useState<'all' | 'month' | 'week'>('all');
  const [claimSuccess, setClaimSuccess] = useState<string | null>(null);

  // --- Strict Role-Based Ticket Scoping ---
  const relevantTickets = allTickets.filter((t) => {
    if (timeframe === 'week') {
      const oneWeekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
      if (t.created_at < oneWeekAgo) return false;
    } else if (timeframe === 'month') {
      const oneMonthAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
      if (t.created_at < oneMonthAgo) return false;
    }

    if (role === 'system_admin' || role === 'approval_authority') {
      return true;
    }
    if (role === 'network_engineer' || role === 'support_engineer') {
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
    if (role === 'specialist_employee') {
      return t.requester_employee_id === myEmpId || t.requester_employee_id === myUserId;
    }
    return true;
  });

  // Ticket status breakdown for Chart 1 (Column Bar Chart)
  const statusConfig = [
    {
      key: 'submitted',
      label: 'مقدمة',
      color: '#3B82F6',
      gradient: 'from-blue-500 to-blue-600',
      filterFn: (t: MaintenanceTicket) => t.status === 'submitted' || t.status === 'draft',
    },
    {
      key: 'in_progress',
      label: 'قيد التنفيذ',
      color: '#8B5CF6',
      gradient: 'from-purple-500 to-purple-600',
      filterFn: (t: MaintenanceTicket) => t.status === 'in_progress',
    },
    {
      key: 'awaiting_parts_approval',
      label: 'بانتظار قطع',
      color: '#F59E0B',
      gradient: 'from-amber-500 to-amber-600',
      filterFn: (t: MaintenanceTicket) => t.status === 'awaiting_parts_approval',
    },
    {
      key: 'completion_submitted',
      label: 'مراجعة الإنجاز',
      color: '#06B6D4',
      gradient: 'from-cyan-500 to-cyan-600',
      filterFn: (t: MaintenanceTicket) => t.status === 'completion_submitted',
    },
    {
      key: 'returned_for_revision',
      label: 'معادة',
      color: '#EF4444',
      gradient: 'from-rose-500 to-rose-600',
      filterFn: (t: MaintenanceTicket) => t.status === 'returned_for_revision',
    },
    {
      key: 'completed',
      label: 'مكتملة',
      color: '#10B981',
      gradient: 'from-emerald-500 to-emerald-600',
      filterFn: (t: MaintenanceTicket) => t.status === 'completed',
    },
  ];

  const columnChartData = statusConfig.map((sc) => {
    const count = relevantTickets.filter(sc.filterFn).length;
    const total = relevantTickets.length || 1;
    const percentage = Math.round((count / total) * 100);
    return { ...sc, count, percentage };
  });

  const maxStatusCount = Math.max(...columnChartData.map((d) => d.count), 4);

  // --- Chart 2: 6-Month Completed Tickets Comparison ---
  const get6MonthsCompletedData = () => {
    const now = new Date();
    const monthsData: { label: string; yearMonthKey: string; count: number }[] = [];

    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthLabel = d.toLocaleDateString('ar-SA', { month: 'short' });
      const yearMonthKey = `${d.getFullYear()}-${d.getMonth() + 1}`;

      const count = allTickets.filter((t) => {
        // Strictly completed tickets
        if (t.status !== 'completed') return false;

        // Scoping by role
        if (role === 'network_engineer' || role === 'support_engineer') {
          const teamIds =
            Array.isArray(t.assigned_technician_ids) && t.assigned_technician_ids.length > 0
              ? t.assigned_technician_ids
              : t.assigned_technician_id
              ? [t.assigned_technician_id]
              : [];
          const isAssignedToMe = teamIds.some((id) => id === myEmpId || id === myUserId);
          if (!isAssignedToMe) return false;
        } else if (role === 'specialist_employee') {
          const isMyTicket =
            t.requester_employee_id === myEmpId || t.requester_employee_id === myUserId;
          if (!isMyTicket) return false;
        }
        // Managers (system_admin & approval_authority) see ALL completed tickets

        const ticketTime = t.updated_at || t.created_at;
        const tDate = new Date(ticketTime);
        return (
          tDate.getFullYear() === d.getFullYear() && tDate.getMonth() === d.getMonth()
        );
      }).length;

      monthsData.push({
        label: monthLabel,
        yearMonthKey,
        count,
      });
    }

    return monthsData;
  };

  const sixMonthsCompletedData = get6MonthsCompletedData();
  const max6MonthCount = Math.max(...sixMonthsCompletedData.map((m) => m.count), 4);
  const total6MonthCompleted = sixMonthsCompletedData.reduce((acc, m) => acc + m.count, 0);

  // --- KPI Counts ---
  const totalScopedTickets = relevantTickets.length;
  const activeTickets = relevantTickets.filter(
    (t) => t.status !== 'completed' && t.status !== 'cancelled'
  );
  const completedTickets = relevantTickets.filter((t) => t.status === 'completed');
  const awaitingActionTickets = relevantTickets.filter(
    (t) =>
      t.status === 'awaiting_parts_approval' ||
      t.status === 'completion_submitted' ||
      t.status === 'submitted'
  );
  const completionRate =
    totalScopedTickets > 0 ? Math.round((completedTickets.length / totalScopedTickets) * 100) : 100;

  // --- Manager Categories Summary Data ---
  const isManager = role === 'system_admin' || role === 'approval_authority';

  const categoryConfigs = [
    {
      key: 'أجهزة وطرفيات',
      title: 'أجهزة وطرفيات',
      icon: Laptop,
      color: 'text-blue-600 dark:text-blue-400',
      bgLight: 'bg-blue-50/60 border-blue-200 dark:bg-blue-950/30 dark:border-blue-800',
      barGradient: 'from-blue-500 to-blue-600',
    },
    {
      key: 'طابعات ومستلزمات',
      title: 'طابعات ومستلزمات',
      icon: Printer,
      color: 'text-amber-600 dark:text-amber-400',
      bgLight: 'bg-amber-50/60 border-amber-200 dark:bg-amber-950/30 dark:border-amber-800',
      barGradient: 'from-amber-500 to-amber-600',
    },
    {
      key: 'شبكات واتصالات',
      title: 'شبكات واتصالات',
      icon: Wifi,
      color: 'text-purple-600 dark:text-purple-400',
      bgLight: 'bg-purple-50/60 border-purple-200 dark:bg-purple-950/30 dark:border-purple-800',
      barGradient: 'from-purple-500 to-purple-600',
    },
    {
      key: 'أنظمة وبرمجيات',
      title: 'أنظمة وبرمجيات',
      icon: Code2,
      color: 'text-emerald-600 dark:text-emerald-400',
      bgLight: 'bg-emerald-50/60 border-emerald-200 dark:bg-emerald-950/30 dark:border-emerald-800',
      barGradient: 'from-emerald-500 to-emerald-600',
    },
  ];

  const categoryCardsData = categoryConfigs.map((cfg) => {
    const catTickets = allTickets.filter((t) => (t.issue_category || '').includes(cfg.key));
    const catActive = catTickets.filter((t) => t.status !== 'completed' && t.status !== 'cancelled').length;
    const catCompleted = catTickets.filter((t) => t.status === 'completed').length;
    const totalCat = catTickets.length;
    const overallTotal = allTickets.length || 1;
    const sharePercent = Math.round((totalCat / overallTotal) * 100);
    const resolveRatio = totalCat > 0 ? Math.round((catCompleted / totalCat) * 100) : 0;

    return {
      ...cfg,
      totalCat,
      catActive,
      catCompleted,
      sharePercent,
      resolveRatio,
    };
  });

  // Claim ticket action
  const handleClaimTicket = (ticketId: string) => {
    try {
      db.transitionTicket(ticketId, 'accept', {
        technicianId: myEmpId || undefined,
        comment: 'تم استلام ومباشرة البلاغ عبر لوحة التحكم الرئيسية',
      });
      setClaimSuccess('تم استلام البلاغ وقيده على حسابك بنجاح');
      setTimeout(() => setClaimSuccess(null), 3000);
    } catch (e: any) {
      alert(e.message || 'حدث خطأ أثناء استلام البلاغ');
    }
  };

  const getRoleTitle = (r: UserRole) => {
    switch (r) {
      case 'system_admin':
        return 'مدير النظام (المشرف)';
      case 'approval_authority':
        return 'سلطة الاعتماد والحوكمة';
      case 'network_engineer':
        return 'مهندس الشبكات';
      case 'support_engineer':
        return 'مهندس الدعم الفني';
      case 'specialist_employee':
        return 'موظف متخصص';
      default:
        return 'مستخدم النظام';
    }
  };

  return (
    <div className="space-y-3">
      {/* Top Card: Name in Separate Row, Role & Timeframe directly underneath */}
      <div className="bg-white dark:bg-slate-900 rounded-xl p-3 px-4 border border-slate-200 dark:border-slate-800 shadow-2xs space-y-2">
        {/* Row 1: Separate row for Name & Role Title */}
        <div className="flex items-center justify-between">
          <h1 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <span>{getRoleTitle(role)}</span>
            {currentEmp?.full_name && (
              <span className="text-slate-500 dark:text-slate-400 font-normal text-xs">
                - {currentEmp.full_name}
              </span>
            )}
          </h1>
        </div>

        {/* Row 2: Role Badge and Timeframe Filter directly underneath */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
            الصلاحية: {getRoleTitle(role)}
          </span>

          {/* Timeframe Filter Tabs */}
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700">
            <button
              onClick={() => setTimeframe('all')}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                timeframe === 'all'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              الكل
            </button>
            <button
              onClick={() => setTimeframe('month')}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                timeframe === 'month'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              شهر
            </button>
            <button
              onClick={() => setTimeframe('week')}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                timeframe === 'week'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              أسبوع
            </button>
          </div>
        </div>
      </div>

      {/* Action Toast Notification */}
      {claimSuccess && (
        <div className="p-2.5 px-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span>{claimSuccess}</span>
        </div>
      )}

      {/* Row 1: Fixed 4 KPI Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Card 1: Total Scoped Tickets */}
        <div className="bg-white dark:bg-slate-900 rounded-xl p-3 border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              إجمالي التذاكر
            </span>
            <div className="p-1 rounded-md bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400">
              <FileText className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-bold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
              {totalScopedTickets}
            </span>
            <span className="text-[10px] text-slate-400 font-mono">تذكرة</span>
          </div>
        </div>

        {/* Card 2: Active Tickets */}
        <div className="bg-white dark:bg-slate-900 rounded-xl p-3 border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              التذاكر النشطة
            </span>
            <div className="p-1 rounded-md bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400">
              <Wrench className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-bold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
              {activeTickets.length}
            </span>
            <span className="text-[10px] text-purple-600 dark:text-purple-400 font-mono">قيد المعالجة</span>
          </div>
        </div>

        {/* Card 3: Awaiting Action */}
        <div className="bg-white dark:bg-slate-900 rounded-xl p-3 border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              بانتظار الإجراء
            </span>
            <div className="p-1 rounded-md bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-bold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
              {awaitingActionTickets.length}
            </span>
            <span className="text-[10px] text-amber-600 dark:text-amber-400 font-mono">اعتماد / مراجعة</span>
          </div>
        </div>

        {/* Card 4: Completion Rate */}
        <div className="bg-white dark:bg-slate-900 rounded-xl p-3 border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              معدل الإنجاز
            </span>
            <div className="p-1 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-bold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
              {completionRate}%
            </span>
            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-mono">
              {completedTickets.length} مكتملة
            </span>
          </div>
        </div>
      </div>

      {/* Row 2: Fixed 4-Column Layout (Chart 1 + Chart 2 or Categories) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Chart 1: Column Bar Chart Card (Status Breakdown - Spans 2 cols) */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-xl p-3.5 border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col justify-between space-y-2">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <BarChart3 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>توزيع التذاكر حسب الحالة (رسم بياني بالأعمدة)</span>
            </h2>
            <span className="text-[10px] text-slate-400 font-mono">{totalScopedTickets} تذكرة</span>
          </div>

          {/* Compact Column Chart 1 */}
          <div className="pt-2 pb-1">
            <div className="h-28 w-full flex items-end justify-between gap-1.5 px-2 border-b border-slate-200 dark:border-slate-800">
              {columnChartData.map((item) => {
                const barHeightPx = Math.round((item.count / maxStatusCount) * 85);
                const minHeight = item.count > 0 ? Math.max(barHeightPx, 14) : 5;

                return (
                  <div
                    key={item.key}
                    className="flex-1 flex flex-col items-center justify-end h-full gap-1 group cursor-pointer"
                  >
                    <span
                      className="text-[10px] font-bold font-mono tabular-nums opacity-90 group-hover:opacity-100"
                      style={{ color: item.color }}
                    >
                      {item.count}
                    </span>
                    <div className="w-full max-w-[34px] bg-slate-100 dark:bg-slate-800 rounded-t-md overflow-hidden flex items-end p-0.5">
                      <div
                        style={{ height: `${minHeight}px` }}
                        className={`w-full rounded-t-xs bg-gradient-to-t ${item.gradient} transition-all duration-300 shadow-xs`}
                      />
                    </div>
                    <span className="text-[10px] font-medium text-slate-600 dark:text-slate-400 truncate max-w-[48px] text-center pt-1">
                      {item.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Chart 2: NEW 6-Month Completed Tickets Comparison Chart (Spans 2 cols) */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-xl p-3.5 border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col justify-between space-y-2">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>مقارنة إنجاز العمليات المكتملة (آخر 6 أشهر)</span>
            </h2>
            <span className="text-[10px] font-mono font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-200">
              {role === 'system_admin' || role === 'approval_authority'
                ? 'إجمالي التذاكر المكتملة'
                : 'تذاكري المكتملة'}
            </span>
          </div>

          {/* Compact Column Chart 2 for 6-Month Completed Tickets */}
          <div className="pt-2 pb-1">
            <div className="h-28 w-full flex items-end justify-between gap-1.5 px-3 border-b border-slate-200 dark:border-slate-800">
              {sixMonthsCompletedData.map((monthItem) => {
                const barHeightPx = Math.round((monthItem.count / max6MonthCount) * 85);
                const minHeight = monthItem.count > 0 ? Math.max(barHeightPx, 14) : 5;

                return (
                  <div
                    key={monthItem.yearMonthKey}
                    className="flex-1 flex flex-col items-center justify-end h-full gap-1 group cursor-pointer"
                  >
                    <span className="text-[10px] font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                      {monthItem.count}
                    </span>
                    <div className="w-full max-w-[34px] bg-slate-100 dark:bg-slate-800 rounded-t-md overflow-hidden flex items-end p-0.5">
                      <div
                        style={{ height: `${minHeight}px` }}
                        className="w-full rounded-t-xs bg-gradient-to-t from-emerald-600 to-emerald-400 transition-all duration-300 shadow-xs"
                      />
                    </div>
                    <span className="text-[10px] font-medium text-slate-600 dark:text-slate-400 truncate max-w-[48px] text-center pt-1">
                      {monthItem.label}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1.5 px-1">
              <span>إجمالي المنجز في 6 أشهر: <strong className="font-mono text-slate-900 dark:text-slate-100">{total6MonthCompleted} تذكرة</strong></span>
              <span className="text-emerald-600 dark:text-emerald-400 font-bold">تحديث تلقائي</span>
            </div>
          </div>
        </div>
      </div>

      {/* Row 3: Manager Category Cards & Recent Active Tickets Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
        {isManager ? (
          <>
            {/* Category Card 1 & 2 */}
            <div className="bg-white dark:bg-slate-900 rounded-xl p-3 border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col justify-between space-y-2">
              <div className="flex items-center justify-between pb-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                  <Laptop className="w-3.5 h-3.5 text-blue-600" />
                  <span>أجهزة وطرفيات</span>
                </span>
                <span className="text-[10px] font-mono font-bold text-blue-600">
                  {categoryCardsData[0].totalCat} تذكرة
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400">
                <span>نشطة: <strong className="text-slate-900 dark:text-slate-100 font-mono">{categoryCardsData[0].catActive}</strong></span>
                <span>مكتملة: <strong className="text-emerald-600 font-mono">{categoryCardsData[0].catCompleted}</strong></span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div className="h-full rounded-full bg-blue-500" style={{ width: `${Math.max(categoryCardsData[0].resolveRatio, 5)}%` }} />
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between pb-1.5">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                    <Printer className="w-3.5 h-3.5 text-amber-600" />
                    <span>طابعات ومستلزمات</span>
                  </span>
                  <span className="text-[10px] font-mono font-bold text-amber-600">
                    {categoryCardsData[1].totalCat} تذكرة
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400">
                  <span>نشطة: <strong className="text-slate-900 dark:text-slate-100 font-mono">{categoryCardsData[1].catActive}</strong></span>
                  <span>مكتملة: <strong className="text-emerald-600 font-mono">{categoryCardsData[1].catCompleted}</strong></span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden mt-1">
                  <div className="h-full rounded-full bg-amber-500" style={{ width: `${Math.max(categoryCardsData[1].resolveRatio, 5)}%` }} />
                </div>
              </div>
            </div>

            {/* Category Card 3 & 4 */}
            <div className="bg-white dark:bg-slate-900 rounded-xl p-3 border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col justify-between space-y-2">
              <div className="flex items-center justify-between pb-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                  <Wifi className="w-3.5 h-3.5 text-purple-600" />
                  <span>شبكات واتصالات</span>
                </span>
                <span className="text-[10px] font-mono font-bold text-purple-600">
                  {categoryCardsData[2].totalCat} تذكرة
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400">
                <span>نشطة: <strong className="text-slate-900 dark:text-slate-100 font-mono">{categoryCardsData[2].catActive}</strong></span>
                <span>مكتملة: <strong className="text-emerald-600 font-mono">{categoryCardsData[2].catCompleted}</strong></span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div className="h-full rounded-full bg-purple-500" style={{ width: `${Math.max(categoryCardsData[2].resolveRatio, 5)}%` }} />
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between pb-1.5">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                    <Code2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>أنظمة وبرمجيات</span>
                  </span>
                  <span className="text-[10px] font-mono font-bold text-emerald-600">
                    {categoryCardsData[3].totalCat} تذكرة
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400">
                  <span>نشطة: <strong className="text-slate-900 dark:text-slate-100 font-mono">{categoryCardsData[3].catActive}</strong></span>
                  <span>مكتملة: <strong className="text-emerald-600 font-mono">{categoryCardsData[3].catCompleted}</strong></span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden mt-1">
                  <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.max(categoryCardsData[3].resolveRatio, 5)}%` }} />
                </div>
              </div>
            </div>
          </>
        ) : null}

        {/* Recent Active Tickets (Spans remaining cols) */}
        <div className={`${isManager ? 'lg:col-span-2' : 'lg:col-span-4'} bg-white dark:bg-slate-900 rounded-xl p-3 border border-slate-200 dark:border-slate-800 shadow-2xs space-y-2`}>
          <div className="flex items-center justify-between pb-1.5 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <h2 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                أحدث التذاكر المرفوعة بنطاق العمل
              </h2>
            </div>
            {onSelectTab && (
              <button
                onClick={() => onSelectTab('tickets')}
                className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-0.5 cursor-pointer"
              >
                <span>جميع التذاكر</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            )}
          </div>

          {relevantTickets.length === 0 ? (
            <div className="p-4 text-center text-xs text-slate-500">لا توجد بلاغات مسجلة حالياً.</div>
          ) : (
            <div className={`grid grid-cols-1 ${isManager ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-4'} gap-2`}>
              {relevantTickets.slice(0, isManager ? 2 : 4).map((ticket) => {
                const teamIds =
                  Array.isArray(ticket.assigned_technician_ids) && ticket.assigned_technician_ids.length > 0
                    ? ticket.assigned_technician_ids
                    : ticket.assigned_technician_id
                    ? [ticket.assigned_technician_id]
                    : [];
                const isUnassigned = teamIds.length === 0;
                const isAssignedToMe = teamIds.some((id) => id === myEmpId || id === myUserId);

                return (
                  <div
                    key={ticket.id}
                    className={`p-2.5 rounded-lg border transition-all flex flex-col justify-between space-y-2 ${
                      isUnassigned
                        ? 'bg-amber-50/40 dark:bg-amber-950/20 border-amber-200/70'
                        : isAssignedToMe
                        ? 'bg-blue-50/40 dark:bg-blue-950/20 border-blue-200/70'
                        : 'bg-slate-50/40 dark:bg-slate-800/40 border-slate-200/60 dark:border-slate-800'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[10px] font-bold text-blue-600 bg-blue-50 dark:bg-blue-950/60 px-1.5 py-0.5 rounded border border-blue-100">
                          {ticket.ticket_number}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {new Date(ticket.created_at).toLocaleDateString('ar-SA')}
                        </span>
                      </div>
                      <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                        {ticket.subject}
                      </h3>
                    </div>

                    <div className="flex items-center justify-between text-[10px] pt-1 border-t border-slate-200/60 dark:border-slate-800">
                      <span className="font-medium px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {ticket.priority === 'critical' ? 'حرجة' : ticket.priority === 'high' ? 'عالية' : 'عادية'}
                      </span>

                      {(role === 'network_engineer' || role === 'support_engineer') && isUnassigned ? (
                        <button
                          onClick={() => handleClaimTicket(ticket.id)}
                          className="py-0.5 px-2 rounded bg-blue-600 text-white font-bold cursor-pointer hover:bg-blue-700 transition-colors flex items-center gap-1"
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>استلام</span>
                        </button>
                      ) : (
                        <span className="font-medium px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300">
                          {ticket.status === 'completed' ? 'مكتملة' : 'نشطة'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
