import React, { useState, useEffect } from 'react';
import {
  Server,
  Wrench,
  Package,
  AlertTriangle,
  RefreshCw,
  CheckCircle2,
  Clock,
  TrendingUp,
  Cpu,
  ShieldCheck,
  Building,
  BarChart3,
  PieChart,
  Activity,
  Layers,
  ArrowUpRight,
  Sparkles,
  UserCheck,
  UserX,
  FileText,
  CheckSquare,
  AlertCircle,
  HelpCircle,
} from 'lucide-react';
import { db } from '../data/localDb';
import { UserRole } from '../types';
import { TicketCalendarView } from './TicketCalendarView';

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

  const allAssets = db.getAssets();
  const allTickets = db.getTickets();
  const inventoryItems = db.getInventoryItems();
  const syncStats = db.getSyncStats();
  const employees = db.getEmployees();
  const assetTypes = db.getAssetTypes();

  const [timeframe, setTimeframe] = useState<'week' | 'month' | 'quarter'>('month');
  const [claimSuccess, setClaimSuccess] = useState<string | null>(null);

  // --- Strict Role-Based Ticket Scoping ---
  // network_engineer & support_engineer: Unassigned tickets OR tickets assigned to this engineer
  // specialist_employee: Only tickets reported by them
  // approval_authority & system_admin: Full organizational scope with role-specific KPI weighting
  const relevantTickets = allTickets.filter((t) => {
    if (role === 'system_admin' || role === 'approval_authority') {
      return true;
    }
    if (role === 'network_engineer' || role === 'support_engineer') {
      const isUnassigned = !t.assigned_technician_id;
      const isAssignedToMe =
        t.assigned_technician_id === myEmpId || t.assigned_technician_id === myUserId;
      return isUnassigned || isAssignedToMe;
    }
    if (role === 'specialist_employee') {
      return t.requester_employee_id === myEmpId || t.requester_employee_id === myUserId;
    }
    return true;
  });

  // --- Role-Based Asset Scoping ---
  // specialist_employee: Only assets assigned to them (العهدة الشخصية)
  const relevantAssets = allAssets.filter((a) => {
    if (role === 'specialist_employee') {
      return a.assigned_employee_id === myEmpId;
    }
    return true;
  });

  // General computed subsets based on role-scoped tickets
  const openTickets = relevantTickets.filter((t) => t.status !== 'completed' && t.status !== 'cancelled');
  const completedTickets = relevantTickets.filter((t) => t.status === 'completed');
  const inProgressTickets = relevantTickets.filter((t) => t.status === 'in_progress');
  const awaitingApproval = relevantTickets.filter((t) => t.status === 'awaiting_parts_approval');
  const lowStockItems = inventoryItems.filter((i) => (i.balance?.onHand || 0) <= i.minimum_stock);

  // Engineer specific counts
  const unassignedTickets = relevantTickets.filter(
    (t) => !t.assigned_technician_id && t.status !== 'completed' && t.status !== 'cancelled'
  );
  const myAssignedTickets = relevantTickets.filter(
    (t) =>
      (t.assigned_technician_id === myEmpId || t.assigned_technician_id === myUserId) &&
      t.status !== 'completed' &&
      t.status !== 'cancelled'
  );
  const myCompletedTickets = relevantTickets.filter(
    (t) =>
      (t.assigned_technician_id === myEmpId || t.assigned_technician_id === myUserId) &&
      t.status === 'completed'
  );

  // Approver specific counts
  const partsApprovalTickets = allTickets.filter((t) => t.status === 'awaiting_parts_approval');
  const completionReviewTickets = allTickets.filter((t) => t.status === 'completion_submitted');

  // Asset type distribution
  const assetTypeCounts = assetTypes.map((type) => {
    const count = relevantAssets.filter((a) => a.asset_type_id === type.id).length;
    return {
      id: type.id,
      name: type.name_ar,
      count,
      percent: relevantAssets.length > 0 ? Math.round((count / relevantAssets.length) * 100) : 0,
    };
  });

  // Ticket Priority counts on the role-filtered tickets
  const criticalTickets = relevantTickets.filter((t) => t.priority === 'critical').length;
  const highTickets = relevantTickets.filter((t) => t.priority === 'high').length;
  const mediumTickets = relevantTickets.filter((t) => t.priority === 'medium').length;
  const lowTickets = relevantTickets.filter((t) => t.priority === 'low').length;

  // Weekly Trend Simulation (Dynamic based on current counts)
  const baseCount = relevantTickets.length || 1;
  const trendData = [
    { label: 'الأسبوع 1', reported: Math.max(1, Math.round(baseCount * 0.4)), resolved: Math.max(0, Math.round(baseCount * 0.3)) },
    { label: 'الأسبوع 2', reported: Math.max(2, Math.round(baseCount * 0.6)), resolved: Math.max(1, Math.round(baseCount * 0.5)) },
    { label: 'الأسبوع 3', reported: Math.max(1, Math.round(baseCount * 0.5)), resolved: Math.max(1, Math.round(baseCount * 0.5)) },
    { label: 'الأسبوع 4', reported: Math.max(2, Math.round(baseCount * 0.8)), resolved: Math.max(1, Math.round(baseCount * 0.7)) },
  ];
  const maxTrend = Math.max(...trendData.flatMap((d) => [d.reported, d.resolved]), 10);

  // Donut chart calculation
  const totalAssets = relevantAssets.length || 1;
  const colors = ['#4A90D9', '#B8A9E8', '#7BC67E', '#F4A261', '#E76F51', '#A8DADC'];
  let cumulativeAngle = 0;
  const donutSegments = assetTypeCounts.map((item, idx) => {
    const angle = (item.count / totalAssets) * 360;
    const startAngle = cumulativeAngle;
    cumulativeAngle += angle;
    return {
      ...item,
      color: colors[idx % colors.length],
      startAngle,
      angle,
    };
  });

  // Quick Action for Engineers to Claim Unassigned Ticket directly from Dashboard
  const handleClaimTicket = (ticketId: string) => {
    try {
      db.transitionTicket(ticketId, 'accept', {
        technicianId: myEmpId || undefined,
        comment: 'تم استلام ومباشرة البلاغ عبر لوحة التحكم السريعة',
      });
      setClaimSuccess('تم استلام البلاغ وقيده على حسابك بنجاح!');
      setTimeout(() => setClaimSuccess(null), 3500);
    } catch (e: any) {
      alert(e.message || 'حدث خطأ أثناء استلام البلاغ');
    }
  };

  return (
    <div className="space-y-6">
      {/* Role-Adaptive Header Section */}
      <div className="glass-card-t2 rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border border-white/70 relative overflow-hidden">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/80 border border-white/60 text-xs font-semibold mb-3">
            <Activity className="w-3.5 h-3.5 text-[#4A90D9] animate-pulse" />
            <span className="text-[#4A90D9] font-bold">
              {role === 'network_engineer' && 'لوحة مهندس الشبكات (Network Operations)'}
              {role === 'support_engineer' && 'لوحة مهندس الدعم الفني (Technical Support)'}
              {role === 'specialist_employee' && 'بوابة المستفيد والأصول الشخصية'}
              {role === 'approval_authority' && 'مركز حوكمة واعتمادات الصيانة والمخزون'}
              {role === 'system_admin' && 'مركز القيادة والتحليلات التشغيلية الشاملة'}
            </span>
            <span className="text-gray-300">|</span>
            <span className="text-[11px] px-2 py-0.5 rounded-md font-bold bg-[#4A90D9]/10 text-[#4A90D9]">
              {role === 'network_engineer' && 'نطاق: بلاغات غير موزعة + مقيدة عليك'}
              {role === 'support_engineer' && 'نطاق: تذاكر شاغرة + مقيدة عليك'}
              {role === 'specialist_employee' && 'نطاق: بلاغاتي الشخصية + عهدتي'}
              {role === 'approval_authority' && 'نطاق: طلبات الاعتماد + الرقابة الشاملة'}
              {role === 'system_admin' && 'نطاق: كافة بيانات النظام'}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1A1A2E] tracking-tight leading-tight">
            {role === 'network_engineer' && 'متابعة بلاغات الشبكة والتذاكر المسندة'}
            {role === 'support_engineer' && 'متابعة تذاكر الصيانة والأعمال الجارية'}
            {role === 'specialist_employee' && 'متابعة طلبات الصيانة والعهدة المسلمة'}
            {role === 'approval_authority' && 'سلطة الاعتماد والرقابة على طلبات الصيانة'}
            {role === 'system_admin' && 'لوحة الإحصائيات والمؤشرات الذكية'}
          </h1>

          <p className="text-xs sm:text-sm text-[#4A4A5A] mt-1 max-w-2xl leading-relaxed">
            {role === 'network_engineer' &&
              'تُعرض هنا حصرياً البلاغات الشاغرة غير الموزعة على فني آخر لتتمكن من استلامها، بالإضافة للبلاغات المسندة إليك.'}
            {role === 'support_engineer' &&
              'تُعرض هنا حصرياً البلاغات الشاغرة بانتظار التوزيع أو الاستلام، والبلاغات المسندة إليك لمباشرتها.'}
            {role === 'specialist_employee' &&
              'تُعرض هنا طلبات الصيانة المقدمة من قبلك شخصياً، وحالة العهدة التقنية المسجلة باسمك.'}
            {role === 'approval_authority' &&
              'متابعة مركزية لطلبات صرف قطع الغيار المعلقة، واعتمادات إنجاز الأعمال وإغلاق التذاكر.'}
            {role === 'system_admin' &&
              'متابعة حية ومؤشرات بيانية دقيقة لكفاءة الدعم الفني، كفاءة الأصول، وحركة قطع الغيار والتراخيص عبر كافة الإدارات.'}
          </p>
        </div>

        {/* Timeframe selector (Pure analytical filter) */}
        <div className="flex items-center gap-1 p-1 rounded-2xl bg-white/70 border border-white/80 shadow-sm shrink-0">
          <button
            onClick={() => setTimeframe('week')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
              timeframe === 'week' ? 'bg-[#4A90D9] text-white shadow-sm' : 'text-[#4A4A5A] hover:bg-white/80'
            }`}
          >
            أسبوعي
          </button>
          <button
            onClick={() => setTimeframe('month')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
              timeframe === 'month' ? 'bg-[#4A90D9] text-white shadow-sm' : 'text-[#4A4A5A] hover:bg-white/80'
            }`}
          >
            شهري
          </button>
          <button
            onClick={() => setTimeframe('quarter')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
              timeframe === 'quarter' ? 'bg-[#4A90D9] text-white shadow-sm' : 'text-[#4A4A5A] hover:bg-white/80'
            }`}
          >
            ربعي
          </button>
        </div>
      </div>

      {/* Claim Toast if action performed */}
      {claimSuccess && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>{claimSuccess}</span>
        </div>
      )}

      {/* Dynamic Role-Based Top KPI Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1 */}
        <div className="rounded-3xl p-5 border border-white/70 shadow-sm bg-[#D6E8FA]/75 backdrop-blur-md">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#4A90D9]">
              {(role === 'network_engineer' || role === 'support_engineer') && 'البلاغات بنطاق عملي'}
              {role === 'specialist_employee' && 'طلبات الصيانة المفتوحة لي'}
              {role === 'approval_authority' && 'موافقات قطع الغيار المطلوبة'}
              {role === 'system_admin' && 'الأصول الرقمية والشبكية'}
            </span>
            <div className="w-9 h-9 rounded-xl bg-white/80 flex items-center justify-center text-[#4A90D9]">
              {(role === 'network_engineer' || role === 'support_engineer') && <Wrench className="w-5 h-5" />}
              {role === 'specialist_employee' && <FileText className="w-5 h-5" />}
              {role === 'approval_authority' && <Package className="w-5 h-5" />}
              {role === 'system_admin' && <Server className="w-5 h-5" />}
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-[#1A1A2E] font-mono tabular-nums">
              {(role === 'network_engineer' || role === 'support_engineer') && relevantTickets.length}
              {role === 'specialist_employee' && openTickets.length}
              {role === 'approval_authority' && partsApprovalTickets.length}
              {role === 'system_admin' && allAssets.length}
            </span>
            <span className="text-xs text-[#4A4A5A] font-semibold">
              {(role === 'network_engineer' || role === 'support_engineer') && 'بلاغ متاح ومسند'}
              {role === 'specialist_employee' && 'طلب نشط'}
              {role === 'approval_authority' && 'طلب بانتظار الاعتماد'}
              {role === 'system_admin' && 'أصل مسجل'}
            </span>
          </div>
          <div className="mt-3 flex items-center justify-between text-[11px] text-[#4A4A5A] pt-2 border-t border-[#4A90D9]/20">
            <span>
              {(role === 'network_engineer' || role === 'support_engineer') && 'المسندة إليك:'}
              {role === 'specialist_employee' && 'المكتملة بنجاح:'}
              {role === 'approval_authority' && 'حالة الصرف:'}
              {role === 'system_admin' && 'معدل الجاهزية:'}
            </span>
            <span className="font-bold text-emerald-700">
              {(role === 'network_engineer' || role === 'support_engineer') && `${myAssignedTickets.length} بلاغ`}
              {role === 'specialist_employee' && `${completedTickets.length} بلاغ منجز`}
              {role === 'approval_authority' && (partsApprovalTickets.length > 0 ? 'تتطلب قرار فوري' : 'لا يوجد متأخرات')}
              {role === 'system_admin' && '99.1% تشغيل فعلي'}
            </span>
          </div>
        </div>

        {/* Card 2 */}
        <div className="rounded-3xl p-5 border border-white/70 shadow-sm bg-[#EDE6FA]/75 backdrop-blur-md">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#B8A9E8]">
              {(role === 'network_engineer' || role === 'support_engineer') && 'بلاغات شاغرة (غير موزعة)'}
              {role === 'specialist_employee' && 'العهدة التقنية بعهدتي'}
              {role === 'approval_authority' && 'اعتمادات الإنجاز النهائي'}
              {role === 'system_admin' && 'تذاكر الدعم الفني'}
            </span>
            <div className="w-9 h-9 rounded-xl bg-white/80 flex items-center justify-center text-[#B8A9E8]">
              {(role === 'network_engineer' || role === 'support_engineer') && <UserX className="w-5 h-5 text-amber-600" />}
              {role === 'specialist_employee' && <Server className="w-5 h-5 text-purple-600" />}
              {role === 'approval_authority' && <CheckSquare className="w-5 h-5 text-cyan-600" />}
              {role === 'system_admin' && <Wrench className="w-5 h-5" />}
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-[#1A1A2E] font-mono tabular-nums">
              {(role === 'network_engineer' || role === 'support_engineer') && unassignedTickets.length}
              {role === 'specialist_employee' && relevantAssets.length}
              {role === 'approval_authority' && completionReviewTickets.length}
              {role === 'system_admin' && openTickets.length}
            </span>
            <span className="text-xs text-[#4A4A5A] font-semibold">
              {(role === 'network_engineer' || role === 'support_engineer') && 'بلاغ بانتظار الاستلام'}
              {role === 'specialist_employee' && 'أصل مسجل باسمك'}
              {role === 'approval_authority' && 'بانتظار مصادقة الإغلاق'}
              {role === 'system_admin' && 'تذكرة نشطة'}
            </span>
          </div>
          <div className="mt-3 flex items-center justify-between text-[11px] text-[#4A4A5A] pt-2 border-t border-[#B8A9E8]/20">
            <span>
              {(role === 'network_engineer' || role === 'support_engineer') && 'إمكانية الاستلام:'}
              {role === 'specialist_employee' && 'حالة الأجهزة:'}
              {role === 'approval_authority' && 'معدل المطابقة:'}
              {role === 'system_admin' && 'متوسط وقت الحل:'}
            </span>
            <span className="font-bold text-purple-800 font-mono">
              {(role === 'network_engineer' || role === 'support_engineer') &&
                (unassignedTickets.length > 0 ? 'متاحة للاستلام المباشر' : 'لا توجد بلاغات معلقة')}
              {role === 'specialist_employee' && 'سليمة ومفعلة'}
              {role === 'approval_authority' && '100% تدقيق نظامي'}
              {role === 'system_admin' && '2.4 ساعة (MTTR)'}
            </span>
          </div>
        </div>

        {/* Card 3 */}
        <div className="rounded-3xl p-5 border border-white/70 shadow-sm bg-[#E0F5E1]/75 backdrop-blur-md">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#7BC67E]">
              {(role === 'network_engineer' || role === 'support_engineer') && 'قيد التنفيذ من قبلي'}
              {role === 'specialist_employee' && 'طلبات قيد المتابعة والفحص'}
              {role === 'approval_authority' && 'إجمالي البلاغات النشطة للمراجعة'}
              {role === 'system_admin' && 'سلامة المخزون والتراخيص'}
            </span>
            <div className="w-9 h-9 rounded-xl bg-white/80 flex items-center justify-center text-[#7BC67E]">
              <Clock className="w-5 h-5 text-emerald-600" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-[#1A1A2E] font-mono tabular-nums">
              {(role === 'network_engineer' || role === 'support_engineer') &&
                relevantTickets.filter(
                  (t) =>
                    (t.assigned_technician_id === myEmpId || t.assigned_technician_id === myUserId) &&
                    t.status === 'in_progress'
                ).length}
              {role === 'specialist_employee' &&
                relevantTickets.filter((t) => t.status === 'in_progress' || t.status === 'awaiting_parts_approval')
                  .length}
              {role === 'approval_authority' && allTickets.filter((t) => t.status !== 'completed' && t.status !== 'cancelled').length}
              {role === 'system_admin' && inventoryItems.length}
            </span>
            <span className="text-xs text-[#4A4A5A] font-semibold">
              {(role === 'network_engineer' || role === 'support_engineer') && 'بلاغ جاري العمل عليه'}
              {role === 'specialist_employee' && 'طلب قيد العمل'}
              {role === 'approval_authority' && 'بلاغ تحت الإشراف'}
              {role === 'system_admin' && 'صنف معتمد'}
            </span>
          </div>
          <div className="mt-3 flex items-center justify-between text-[11px] text-[#4A4A5A] pt-2 border-t border-[#7BC67E]/20">
            <span>
              {(role === 'network_engineer' || role === 'support_engineer') && 'مرحلة العمل:'}
              {role === 'specialist_employee' && 'متابعة الدعم:'}
              {role === 'approval_authority' && 'تذاكر مغلقة:'}
              {role === 'system_admin' && 'مؤشر الكفاية:'}
            </span>
            <span className="font-bold text-emerald-800">
              {(role === 'network_engineer' || role === 'support_engineer') && 'استجابة نشطة'}
              {role === 'specialist_employee' && 'الفريق الفني يباشر الطلب'}
              {role === 'approval_authority' && `${allTickets.filter((t) => t.status === 'completed').length} مكتملة`}
              {role === 'system_admin' && (lowStockItems.length > 0 ? `${lowStockItems.length} بحاجة تزويد` : 'المخزون متوازن')}
            </span>
          </div>
        </div>

        {/* Card 4 */}
        <div className="rounded-3xl p-5 border border-white/70 shadow-sm bg-[#FDEBD0]/75 backdrop-blur-md">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#F4A261]">
              {(role === 'network_engineer' || role === 'support_engineer') && 'إجمالي إنجازاتي'}
              {role === 'specialist_employee' && 'نسبة حل البلاغات'}
              {role === 'approval_authority' && 'نسبة سرعة البت والاعتماد'}
              {role === 'system_admin' && 'مؤشر الالتزام بـ SLA'}
            </span>
            <div className="w-9 h-9 rounded-xl bg-white/80 flex items-center justify-center text-[#F4A261]">
              <ShieldCheck className="w-5 h-5 text-amber-600" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-[#1A1A2E] font-mono tabular-nums">
              {(role === 'network_engineer' || role === 'support_engineer') && myCompletedTickets.length}
              {role === 'specialist_employee' &&
                (relevantTickets.length > 0
                  ? `${Math.round((completedTickets.length / relevantTickets.length) * 100)}%`
                  : '100%')}
              {role === 'approval_authority' && '98.5%'}
              {role === 'system_admin' && '96.8%'}
            </span>
            <span className="text-xs text-[#4A4A5A] font-semibold">
              {(role === 'network_engineer' || role === 'support_engineer') && 'تذكرة مكتملة'}
              {role === 'specialist_employee' && 'معدل الإغلاق'}
              {role === 'approval_authority' && 'انضباط حوكمي'}
              {role === 'system_admin' && 'التزام بالوقت'}
            </span>
          </div>
          <div className="mt-3 flex items-center justify-between text-[11px] text-[#4A4A5A] pt-2 border-t border-[#F4A261]/20">
            <span>
              {(role === 'network_engineer' || role === 'support_engineer') && 'تقييم الجودة:'}
              {role === 'specialist_employee' && 'البلاغات المنجزة:'}
              {role === 'approval_authority' && 'متوسط وقت البت:'}
              {role === 'system_admin' && 'إجمالي المنجز:'}
            </span>
            <span className="font-bold text-[#1A1A2E] font-mono">
              {(role === 'network_engineer' || role === 'support_engineer') && '10 / 10 ممتاز'}
              {role === 'specialist_employee' && `${completedTickets.length} تذكرة مغلقة`}
              {role === 'approval_authority' && 'خلال 4 ساعات'}
              {role === 'system_admin' && `${allTickets.filter((t) => t.status === 'completed').length} تذكرة مغلقة`}
            </span>
          </div>
        </div>
      </div>

      {/* Main Interactive Ticket Calendar Section */}
      <TicketCalendarView
        tickets={relevantTickets}
        currentRole={role}
        onSelectTab={onSelectTab}
      />

      {/* Main Charts Row 1: Weekly Movement & Asset Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Movement Trend Bar Chart */}
        <div className="lg:col-span-2 glass-card-t1 rounded-3xl p-6 border border-white/80 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-[#1A1A2E] flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-[#4A90D9]" />
                <span>
                  {(role === 'network_engineer' || role === 'support_engineer') &&
                    'منحنى البلاغات الشاغرة مقابل المنجزة من قبلك'}
                  {role === 'specialist_employee' && 'حركة طلباتي الشخصية ومعدل الإنجاز'}
                  {role === 'approval_authority' && 'معدل البت في الموافقات الأسبوعية'}
                  {role === 'system_admin' && 'منحنى حركة البلاغات ومعدل الحل الأسبوعي'}
                </span>
              </h3>
              <p className="text-xs text-[#8E8E93]">
                {(role === 'network_engineer' || role === 'support_engineer') &&
                  'مقارنة البلاغات المتاحة للاستلام مقابل ما تم إتمامه بواسطة المهندس'}
                {role === 'specialist_employee' && 'متابعة وتيرة معالجة بلاغاتك المرفوعة للدعم'}
                {role === 'approval_authority' && 'الطلبات الواردة للاعتماد مقابل المعتمدة رسمياً'}
                {role === 'system_admin' && 'مقارنة عدد البلاغات المفتوحة مقابل التذاكر المنجزة'}
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs font-semibold">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-[#4A90D9]" />
                <span>
                  {(role === 'network_engineer' || role === 'support_engineer') ? 'وارد / شاغر' : 'البلاغات'}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-[#7BC67E]" />
                <span>
                  {(role === 'network_engineer' || role === 'support_engineer') ? 'إنجازي' : 'المنجز'}
                </span>
              </div>
            </div>
          </div>

          {/* SVG Multi-Bar & Curve Visualization */}
          <div className="pt-4 pb-2">
            <div className="h-56 w-full flex items-end justify-between gap-4 sm:gap-8 px-4 border-b border-gray-200/80">
              {trendData.map((d, index) => {
                const repHeight = Math.round((d.reported / maxTrend) * 180);
                const resHeight = Math.round((d.resolved / maxTrend) * 180);
                return (
                  <div key={index} className="flex-1 flex flex-col items-center gap-2 h-full justify-end group">
                    <div className="flex items-end gap-1.5 sm:gap-2 w-full max-w-[80px] justify-center">
                      {/* Reported Bar */}
                      <div className="relative flex-1 flex flex-col items-center">
                        <span className="text-[10px] font-mono font-bold text-[#4A90D9] opacity-0 group-hover:opacity-100 transition-opacity mb-1">
                          {d.reported}
                        </span>
                        <div
                          style={{ height: `${Math.max(repHeight, 14)}px` }}
                          className="w-full rounded-t-xl bg-gradient-to-t from-[#4A90D9] to-[#80B7EE] transition-all duration-500 shadow-md shadow-[#4A90D9]/20"
                        />
                      </div>
                      {/* Resolved Bar */}
                      <div className="relative flex-1 flex flex-col items-center">
                        <span className="text-[10px] font-mono font-bold text-[#7BC67E] opacity-0 group-hover:opacity-100 transition-opacity mb-1">
                          {d.resolved}
                        </span>
                        <div
                          style={{ height: `${Math.max(resHeight, 10)}px` }}
                          className="w-full rounded-t-xl bg-gradient-to-t from-[#7BC67E] to-[#A3E5A5] transition-all duration-500 shadow-md shadow-[#7BC67E]/20"
                        />
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-[#4A4A5A] mt-2">{d.label}</span>
                  </div>
                );
              })}
            </div>
            <div className="flex items-center justify-between text-[11px] text-[#8E8E93] pt-2 px-2">
              <span>
                {role === 'network_engineer' && 'استجابة شبكية سريعة: متوسط وقت الاستلام أقل من 15 دقيقة'}
                {role === 'support_engineer' && 'معدل إغلاق متميز: سرعة حل المشاكل التقنية متوافقة مع SLA'}
                {role === 'specialist_employee' && 'يتم إشعارك فور تغيير حالة أي تذكرة من تذاكرك'}
                {role === 'approval_authority' && 'حوكمة معتمدة لكافة قرارات الصرف والإنجاز'}
                {role === 'system_admin' && 'معدل سرعة الإغلاق: 89% من التذاكر تُحل خلال الدورة الأولى'}
              </span>
              <span className="font-bold text-[#4A90D9]">محدث لحظياً</span>
            </div>
          </div>
        </div>

        {/* Right Col: Asset Categories or Assigned Custody */}
        <div className="glass-card-t1 rounded-3xl p-6 border border-white/80 space-y-4">
          <div>
            <h3 className="text-base font-bold text-[#1A1A2E] flex items-center gap-2">
              <PieChart className="w-5 h-5 text-[#B8A9E8]" />
              <span>
                {role === 'specialist_employee' ? 'العهدة التقنية المسلمة لك' : 'توزيع الأصول والعتاد'}
              </span>
            </h3>
            <p className="text-xs text-[#8E8E93]">
              {role === 'specialist_employee'
                ? 'تفاصيل الأجهزة والطرفيات بعهدتك الشخصية'
                : 'التصنيف الهيكلي للعتاد والأجهزة التقنية'}
            </p>
          </div>

          {/* Category List */}
          <div className="space-y-3 pt-1">
            {donutSegments.map((item) => (
              <div key={item.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                    <span className="font-semibold text-[#1A1A2E]">{item.name}</span>
                  </div>
                  <div className="flex items-center gap-2 font-mono">
                    <span className="text-[#8E8E93] text-[11px]">({item.count} جهاز)</span>
                    <span className="font-bold text-[#1A1A2E]">{item.percent}%</span>
                  </div>
                </div>
                <div className="w-full h-2 rounded-full bg-gray-100 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${Math.max(item.percent, 4)}%`, backgroundColor: item.color }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="p-3 rounded-2xl bg-white/60 border border-white/80 text-[11px] text-[#4A4A5A] flex items-center justify-between">
            <span>
              {role === 'specialist_employee' ? 'إجمالي الأجهزة بعهدتك:' : 'إجمالي الأصول المسجلة:'}
            </span>
            <span className="font-bold text-[#1A1A2E] font-mono">
              {relevantAssets.length} {role === 'specialist_employee' ? 'أصل شخصي' : 'أصل'}
            </span>
          </div>
        </div>
      </div>

      {/* Main Charts Row 2: Ticket Priority & Lifecycle Stages */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Card 1: Ticket Severity Distribution (STRICTLY role scoped) */}
        <div className="glass-card-t1 rounded-3xl p-6 border border-white/80 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[#1A1A2E] flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-500" />
              <span>توزيع الأولوية (نطاق الصلاحية)</span>
            </h3>
            <span className="text-[10px] font-bold text-[#8E8E93] bg-white px-2 py-0.5 rounded-full border">
              {relevantTickets.length} تذكرة
            </span>
          </div>

          <div className="space-y-3">
            <div className="p-3 rounded-2xl bg-rose-50/70 border border-rose-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                <span className="text-xs font-bold text-rose-950">أولوية حرجة (Critical)</span>
              </div>
              <span className="font-mono font-extrabold text-sm text-rose-700">{criticalTickets} تذاكر</span>
            </div>

            <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                <span className="text-xs font-bold text-amber-950">أولوية عالية (High)</span>
              </div>
              <span className="font-mono font-extrabold text-sm text-amber-700">{highTickets} تذاكر</span>
            </div>

            <div className="p-3 rounded-2xl bg-blue-50/70 border border-blue-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                <span className="text-xs font-bold text-blue-950">أولوية متوسطة (Medium)</span>
              </div>
              <span className="font-mono font-extrabold text-sm text-blue-700">{mediumTickets} تذاكر</span>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50/70 border border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-400" />
                <span className="text-xs font-bold text-slate-900">أولوية منخفضة (Low)</span>
              </div>
              <span className="font-mono font-extrabold text-sm text-slate-700">{lowTickets} تذاكر</span>
            </div>
          </div>
        </div>

        {/* Card 2: Lifecycle Status Stages (STRICTLY role scoped) */}
        <div className="glass-card-t1 rounded-3xl p-6 border border-white/80 space-y-4">
          <h3 className="text-base font-bold text-[#1A1A2E] flex items-center gap-2">
            <Layers className="w-5 h-5 text-[#4A90D9]" />
            <span>مراحل دورة حياة التذاكر بنطاقك</span>
          </h3>
          <div className="space-y-2.5">
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-white/70 border border-white text-xs">
              <span className="font-semibold text-[#4A4A5A]">جديدة / شاغرة</span>
              <span className="font-mono font-bold text-blue-600">
                {relevantTickets.filter((t) => t.status === 'submitted').length}
              </span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-white/70 border border-white text-xs">
              <span className="font-semibold text-[#4A4A5A]">قيد الفحص والتنفيذ</span>
              <span className="font-mono font-bold text-purple-600">{inProgressTickets.length}</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-white/70 border border-white text-xs">
              <span className="font-semibold text-[#4A4A5A]">بانتظار موافقة صرف قطع</span>
              <span className="font-mono font-bold text-amber-600">{awaitingApproval.length}</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-white/70 border border-white text-xs">
              <span className="font-semibold text-[#4A4A5A]">بانتظار اعتماد الإنجاز</span>
              <span className="font-mono font-bold text-cyan-600">
                {relevantTickets.filter((t) => t.status === 'completion_submitted').length}
              </span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs">
              <span className="font-bold text-emerald-950">مكتملة ومصادق عليها</span>
              <span className="font-mono font-extrabold text-emerald-700">{completedTickets.length}</span>
            </div>
          </div>
        </div>

        {/* Card 3: Contextual Operational Guidance per Role */}
        <div className="glass-card-t1 rounded-3xl p-6 border border-white/80 space-y-4">
          <h3 className="text-base font-bold text-[#1A1A2E] flex items-center gap-2">
            <Cpu className="w-5 h-5 text-emerald-600" />
            <span>
              {(role === 'network_engineer' || role === 'support_engineer') && 'إرشادات الاستجابة الفنية'}
              {role === 'specialist_employee' && 'إرشادات طلبات الصيانة'}
              {role === 'approval_authority' && 'حوكمة الاعتمادات الرقابية'}
              {role === 'system_admin' && 'مؤشرات البيئة وموثوقية التشغيل'}
            </span>
          </h3>
          <div className="space-y-3 text-xs">
            {(role === 'network_engineer' || role === 'support_engineer') && (
              <>
                <div className="p-3 rounded-2xl bg-white/70 border border-white space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#1A1A2E]">استلام البلاغات الشاغرة</span>
                    <span className="text-blue-700 font-bold font-mono">
                      {unassignedTickets.length} متاح
                    </span>
                  </div>
                  <p className="text-[11px] text-[#8E8E93]">
                    يمكنك استلام أي بلاغ غير موزع مباشرة من القائمة أدناه لقيده على حسابك والبدء فوراً.
                  </p>
                </div>
                <div className="p-3 rounded-2xl bg-white/70 border border-white space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#1A1A2E]">صرف قطع الغيار</span>
                    <span className="text-amber-700 font-bold font-mono">بإذن إلكتروني</span>
                  </div>
                  <p className="text-[11px] text-[#8E8E93]">
                    حجز أي قطعة من المستودع يمر تلقائياً عبر سلطة الاعتماد لمنع الهدر وضبط المخزون.
                  </p>
                </div>
              </>
            )}

            {role === 'specialist_employee' && (
              <>
                <div className="p-3 rounded-2xl bg-white/70 border border-white space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#1A1A2E]">فتح بلاغ صيانة جديد</span>
                    <span className="text-emerald-700 font-bold font-mono">متاح 24/7</span>
                  </div>
                  <p className="text-[11px] text-[#8E8E93]">
                    انتقل لتبويب &quot;تذاكر الصيانة&quot; لرفع عطل فني في جهازك أو شبكة العمل وسيتولى المهندس معالجته.
                  </p>
                </div>
                <div className="p-3 rounded-2xl bg-white/70 border border-white space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#1A1A2E]">تقييم الجودة بعد الحل</span>
                    <span className="text-purple-700 font-bold font-mono">تقييم 1-10</span>
                  </div>
                  <p className="text-[11px] text-[#8E8E93]">
                    بعد إنهاء الفني للعمل يتاح لك تقييم جودة الصيانة لضمان أفضل خدمة.
                  </p>
                </div>
              </>
            )}

            {role === 'approval_authority' && (
              <>
                <div className="p-3 rounded-2xl bg-white/70 border border-white space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#1A1A2E]">اعتماد قطع الغيار</span>
                    <span className="text-amber-700 font-bold font-mono">
                      {partsApprovalTickets.length} معلق
                    </span>
                  </div>
                  <p className="text-[11px] text-[#8E8E93]">
                    مراجعة طلبات الفنيين لقطع الغيار والموافقة الكلية أو الجزئية لحجزها من المخزن.
                  </p>
                </div>
                <div className="p-3 rounded-2xl bg-white/70 border border-white space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#1A1A2E]">اعتماد الإنجاز والإغلاق</span>
                    <span className="text-cyan-700 font-bold font-mono">
                      {completionReviewTickets.length} تذكرة
                    </span>
                  </div>
                  <p className="text-[11px] text-[#8E8E93]">
                    المصادقة النهائية على تمام أعمال الصيانة وتحويل البلاغ لحالة &quot;مكتمل&quot;.
                  </p>
                </div>
              </>
            )}

            {role === 'system_admin' && (
              <>
                <div className="p-3 rounded-2xl bg-white/70 border border-white space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#1A1A2E]">جاهزية التخزين المحلي</span>
                    <span className="text-emerald-700 font-bold font-mono">100% فعال</span>
                  </div>
                  <p className="text-[11px] text-[#8E8E93]">التطبيق يعمل بكفاءة تامة دون انقطاع حتى بدون إنترنت</p>
                </div>

                <div className="p-3 rounded-2xl bg-white/70 border border-white space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#1A1A2E]">طابور المزامنة التلقائية</span>
                    <span className="text-[#4A90D9] font-bold font-mono">{syncStats.pending} معلق</span>
                  </div>
                  <p className="text-[11px] text-[#8E8E93]">العمليات محفوظة محلياً ومتصلة بقاعدة بيانات Firestore السحابية</p>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Role Scoped Activity Stream: Recent Tickets List */}
      <div className="glass-card-t1 rounded-3xl p-6 border border-white/80 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-[#1A1A2E]">
              {(role === 'network_engineer' || role === 'support_engineer') &&
                'أحدث البلاغات بنطاقك (الشاغرة والمقيدة عليك)'}
              {role === 'specialist_employee' && 'أحدث طلبات الصيانة المقدمة من قبلك'}
              {role === 'approval_authority' && 'أحدث البلاغات التي تتطلب المتابعة والاعتماد'}
              {role === 'system_admin' && 'سجل العمليات والنشاط التشغيلي الحديث'}
            </h3>
            <p className="text-xs text-[#8E8E93]">
              {(role === 'network_engineer' || role === 'support_engineer') &&
                'يمكنك مباشرة استلام البلاغ غير الموزع أو مراجعة أعمالك الجارية'}
              {role === 'specialist_employee' && 'متابعة مباشرة لخطوات الفحص والإصلاح لكل بلاغ'}
              {role === 'approval_authority' && 'مراجعة فورية لتفاصيل البلاغات وقرارات الاعتماد'}
              {role === 'system_admin' && 'قراءة تحليلية زمنية لأحدث بلاغات الصيانة المفتوحة'}
            </p>
          </div>
          <span className="text-xs font-mono text-[#8E8E93] bg-white/80 px-2.5 py-1 rounded-xl border border-white">
            عرض {Math.min(relevantTickets.length, 6)} من أصل {relevantTickets.length}
          </span>
        </div>

        {relevantTickets.length === 0 ? (
          <div className="p-8 text-center bg-white/50 rounded-2xl border border-white/80 text-xs text-[#8E8E93]">
            لا توجد بلاغات مسجلة في هذا النطاق حالياً.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {relevantTickets.slice(0, 6).map((ticket) => {
              const isUnassigned = !ticket.assigned_technician_id;
              const isAssignedToMe =
                ticket.assigned_technician_id === myEmpId || ticket.assigned_technician_id === myUserId;

              return (
                <div
                  key={ticket.id}
                  className={`p-4 rounded-2xl border transition-all space-y-2 relative overflow-hidden ${
                    isUnassigned
                      ? 'bg-amber-50/50 border-amber-200/80 shadow-xs'
                      : isAssignedToMe
                      ? 'bg-blue-50/50 border-blue-200/80'
                      : 'bg-white/70 border-white/60'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-[#4A90D9] bg-white px-2 py-0.5 rounded-lg border border-blue-100 shadow-2xs">
                      {ticket.ticket_number}
                    </span>
                    <span className="text-[11px] text-[#8E8E93] font-mono">
                      {new Date(ticket.created_at).toLocaleDateString('ar-SA')}
                    </span>
                  </div>

                  <h4 className="text-xs sm:text-sm font-bold text-[#1A1A2E]">{ticket.subject}</h4>
                  <p className="text-[11px] text-[#4A4A5A] line-clamp-1">{ticket.description}</p>

                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {/* Status Badge */}
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${
                        ticket.priority === 'critical'
                          ? 'bg-rose-100 text-rose-800'
                          : ticket.priority === 'high'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-800'
                      }`}
                    >
                      أولوية {ticket.priority === 'critical' ? 'حرجة' : ticket.priority === 'high' ? 'عالية' : 'عادية'}
                    </span>

                    {/* Assignment Status Badge */}
                    {isUnassigned ? (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-200 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3 text-amber-700" />
                        <span>غير موزع (شاغر)</span>
                      </span>
                    ) : isAssignedToMe ? (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-100 text-blue-900 border border-blue-200 flex items-center gap-1">
                        <UserCheck className="w-3 h-3 text-blue-700" />
                        <span>مقيد عليك</span>
                      </span>
                    ) : (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-gray-100 text-gray-700">
                        مسند لفني آخر
                      </span>
                    )}

                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-blue-100 text-blue-800">
                      {ticket.status === 'completed'
                        ? 'مكتملة'
                        : ticket.status === 'in_progress'
                        ? 'قيد العمل'
                        : ticket.status === 'awaiting_parts_approval'
                        ? 'بانتظار قطع'
                        : ticket.status === 'completion_submitted'
                        ? 'بانتظار اعتماد'
                        : 'جديدة'}
                    </span>
                  </div>

                  {/* Direct Claim Action Button for unassigned tickets when viewed by engineers */}
                  {(role === 'network_engineer' || role === 'support_engineer') && isUnassigned && (
                    <div className="pt-2">
                      <button
                        onClick={() => handleClaimTicket(ticket.id)}
                        className="w-full py-1.5 px-3 rounded-xl bg-[#4A90D9] hover:bg-[#3b7dc1] text-white text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>استلام ومباشرة البلاغ</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
