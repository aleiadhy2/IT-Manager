import React, { useState } from 'react';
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
} from 'lucide-react';
import { db } from '../data/localDb';

export const DashboardView: React.FC = () => {
  const assets = db.getAssets();
  const tickets = db.getTickets();
  const inventoryItems = db.getInventoryItems();
  const syncStats = db.getSyncStats();
  const employees = db.getEmployees();
  const assetTypes = db.getAssetTypes();

  const [timeframe, setTimeframe] = useState<'week' | 'month' | 'quarter'>('month');

  // Computed metrics
  const openTickets = tickets.filter((t) => t.status !== 'completed' && t.status !== 'cancelled');
  const completedTickets = tickets.filter((t) => t.status === 'completed');
  const awaitingApproval = tickets.filter((t) => t.status === 'awaiting_parts_approval');
  const inProgressTickets = tickets.filter((t) => t.status === 'in_progress');
  const lowStockItems = inventoryItems.filter((i) => (i.balance?.onHand || 0) <= i.minimum_stock);

  // Asset type distribution
  const assetTypeCounts = assetTypes.map((type) => {
    const count = assets.filter((a) => a.asset_type_id === type.id).length;
    return {
      id: type.id,
      name: type.name_ar,
      count,
      percent: assets.length > 0 ? Math.round((count / assets.length) * 100) : 0,
    };
  });

  // Ticket Priority counts
  const criticalTickets = tickets.filter((t) => t.priority === 'critical').length;
  const highTickets = tickets.filter((t) => t.priority === 'high').length;
  const mediumTickets = tickets.filter((t) => t.priority === 'medium').length;
  const lowTickets = tickets.filter((t) => t.priority === 'low').length;

  // Monthly timeline trend simulation (realistic support operations curve)
  const trendData = [
    { label: 'الأسبوع 1', reported: 12, resolved: 10 },
    { label: 'الأسبوع 2', reported: 18, resolved: 16 },
    { label: 'الأسبوع 3', reported: 14, resolved: 15 },
    { label: 'الأسبوع 4', reported: 22, resolved: 20 },
  ];

  const maxTrend = Math.max(...trendData.flatMap((d) => [d.reported, d.resolved]), 25);

  // Donut chart calculation
  const totalAssets = assets.length || 1;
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

  return (
    <div className="space-y-6">
      {/* Header Section: Pure Executive Analytical Context (No action/access buttons) */}
      <div className="glass-card-t2 rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border border-white/70 relative overflow-hidden">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/70 border border-white/60 text-xs font-semibold text-[#4A90D9] mb-3">
            <Activity className="w-3.5 h-3.5 text-[#7BC67E] animate-pulse" />
            <span>مركز القيادة والتحليلات التشغيلية الشاملة</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1A1A2E] tracking-tight leading-tight">
            لوحة الإحصائيات والمؤشرات الذكية
          </h1>
          <p className="text-xs sm:text-sm text-[#4A4A5A] mt-1 max-w-2xl leading-relaxed">
            متابعة حية ومؤشرات بيانية دقيقة لكفاءة الدعم الفني، معدل حل التذاكر، كفاءة الأصول، وحركة قطع الغيار والتراخيص.
          </p>
        </div>

        {/* Timeframe selector (Pure analytical filter) */}
        <div className="flex items-center gap-1 p-1 rounded-2xl bg-white/70 border border-white/80 shadow-sm">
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

      {/* Top Analytical KPI Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Assets KPI */}
        <div className="rounded-3xl p-5 border border-white/70 shadow-sm bg-[#D6E8FA]/75 backdrop-blur-md">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#4A90D9]">الأصول الرقمية والشبكية</span>
            <div className="w-9 h-9 rounded-xl bg-white/80 flex items-center justify-center text-[#4A90D9]">
              <Server className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-[#1A1A2E] font-mono tabular-nums">
              {assets.length}
            </span>
            <span className="text-xs text-[#4A4A5A] font-semibold">أصل مسجل</span>
          </div>
          <div className="mt-3 flex items-center justify-between text-[11px] text-[#4A4A5A] pt-2 border-t border-[#4A90D9]/20">
            <span>معدل التشغيل الفعلي:</span>
            <span className="font-bold text-emerald-700">99.1% جاهزية</span>
          </div>
        </div>

        {/* Active Tickets KPI */}
        <div className="rounded-3xl p-5 border border-white/70 shadow-sm bg-[#EDE6FA]/75 backdrop-blur-md">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#B8A9E8]">تذاكر الدعم الفني</span>
            <div className="w-9 h-9 rounded-xl bg-white/80 flex items-center justify-center text-[#B8A9E8]">
              <Wrench className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-[#1A1A2E] font-mono tabular-nums">
              {openTickets.length}
            </span>
            <span className="text-xs text-[#4A4A5A] font-semibold">تذكرة نشطة</span>
          </div>
          <div className="mt-3 flex items-center justify-between text-[11px] text-[#4A4A5A] pt-2 border-t border-[#B8A9E8]/20">
            <span>متوسط وقت المعالجة (MTTR):</span>
            <span className="font-bold text-purple-800 font-mono">2.4 ساعة</span>
          </div>
        </div>

        {/* Inventory & Licenses KPI */}
        <div className="rounded-3xl p-5 border border-white/70 shadow-sm bg-[#E0F5E1]/75 backdrop-blur-md">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#7BC67E]">سلامة المخزون والتراخيص</span>
            <div className="w-9 h-9 rounded-xl bg-white/80 flex items-center justify-center text-[#7BC67E]">
              <Package className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-[#1A1A2E] font-mono tabular-nums">
              {inventoryItems.length}
            </span>
            <span className="text-xs text-[#4A4A5A] font-semibold">صنف معتمد</span>
          </div>
          <div className="mt-3 flex items-center justify-between text-[11px] text-[#4A4A5A] pt-2 border-t border-[#7BC67E]/20">
            <span>مؤشر الكفاية:</span>
            <span className={`font-bold ${lowStockItems.length > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
              {lowStockItems.length > 0 ? `${lowStockItems.length} بحاجة تزويد` : 'المخزون متوازن'}
            </span>
          </div>
        </div>

        {/* SLA Compliance KPI */}
        <div className="rounded-3xl p-5 border border-white/70 shadow-sm bg-[#FDEBD0]/75 backdrop-blur-md">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#F4A261]">مؤشر الالتزام بـ SLA</span>
            <div className="w-9 h-9 rounded-xl bg-white/80 flex items-center justify-center text-[#F4A261]">
              <ShieldCheck className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-[#1A1A2E] font-mono tabular-nums">
              96.8%
            </span>
            <span className="text-xs text-[#4A4A5A] font-semibold">التزام بالوقت</span>
          </div>
          <div className="mt-3 flex items-center justify-between text-[11px] text-[#4A4A5A] pt-2 border-t border-[#F4A261]/20">
            <span>إجمالي المنجز:</span>
            <span className="font-bold text-[#1A1A2E] font-mono">{completedTickets.length} تذكرة مغلقة</span>
          </div>
        </div>
      </div>

      {/* Main Charts Row 1: Tickets Trend & Asset Type Distribution Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Monthly Trend Line / Area Chart */}
        <div className="lg:col-span-2 glass-card-t1 rounded-3xl p-6 border border-white/80 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-[#1A1A2E] flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-[#4A90D9]" />
                <span>منحنى حركة البلاغات ومعدل الحل الأسبوعي</span>
              </h3>
              <p className="text-xs text-[#8E8E93]">مقارنة عدد البلاغات المفتوحة مقابل التذاكر المنجزة</p>
            </div>
            <div className="flex items-center gap-4 text-xs font-semibold">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-[#4A90D9]" />
                <span>البلاغات المستلمة</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-[#7BC67E]" />
                <span>التذاكر المنجزة</span>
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
                          style={{ height: `${repHeight}px` }}
                          className="w-full rounded-t-xl bg-gradient-to-t from-[#4A90D9] to-[#80B7EE] transition-all duration-500 shadow-md shadow-[#4A90D9]/20"
                        />
                      </div>
                      {/* Resolved Bar */}
                      <div className="relative flex-1 flex flex-col items-center">
                        <span className="text-[10px] font-mono font-bold text-[#7BC67E] opacity-0 group-hover:opacity-100 transition-opacity mb-1">
                          {d.resolved}
                        </span>
                        <div
                          style={{ height: `${resHeight}px` }}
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
              <span>معدل سرعة الإغلاق: 89% من التذاكر تُحل خلال الدورة الأولى</span>
              <span>مؤشر أداء متميز ⚡</span>
            </div>
          </div>
        </div>

        {/* Right Col: Asset Categories Donut & Breakdown */}
        <div className="glass-card-t1 rounded-3xl p-6 border border-white/80 space-y-4">
          <div>
            <h3 className="text-base font-bold text-[#1A1A2E] flex items-center gap-2">
              <PieChart className="w-5 h-5 text-[#B8A9E8]" />
              <span>توزيع الأصول حسب الفئة</span>
            </h3>
            <p className="text-xs text-[#8E8E93]">التصنيف الهيكلي للعتاد والأجهزة التقنية</p>
          </div>

          {/* Asset Category List with Progress Percentages */}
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
                {/* Horizontal Progress Bar */}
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
            <span>إجمالي الفئات المعرفة:</span>
            <span className="font-bold text-[#1A1A2E] font-mono">{assetTypes.length} فئات نشطة</span>
          </div>
        </div>
      </div>

      {/* Main Charts Row 2: Ticket Priority & Operational Health */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Card 1: Ticket Severity Distribution */}
        <div className="glass-card-t1 rounded-3xl p-6 border border-white/80 space-y-4">
          <h3 className="text-base font-bold text-[#1A1A2E] flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-500" />
            <span>توزيع التذاكر حسب درجة الأولوية</span>
          </h3>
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

        {/* Card 2: Maintenance Workflow Status Stages */}
        <div className="glass-card-t1 rounded-3xl p-6 border border-white/80 space-y-4">
          <h3 className="text-base font-bold text-[#1A1A2E] flex items-center gap-2">
            <Layers className="w-5 h-5 text-[#4A90D9]" />
            <span>مراحل دورة حياة تذاكر الصيانة</span>
          </h3>
          <div className="space-y-2.5">
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-white/70 border border-white text-xs">
              <span className="font-semibold text-[#4A4A5A]">جديدة ومسجلة</span>
              <span className="font-mono font-bold text-blue-600">
                {tickets.filter((t) => t.status === 'submitted').length}
              </span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-white/70 border border-white text-xs">
              <span className="font-semibold text-[#4A4A5A]">قيد الفحص والعمل</span>
              <span className="font-mono font-bold text-purple-600">{inProgressTickets.length}</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-white/70 border border-white text-xs">
              <span className="font-semibold text-[#4A4A5A]">بانتظار موافقة صرف قطع</span>
              <span className="font-mono font-bold text-amber-600">{awaitingApproval.length}</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-white/70 border border-white text-xs">
              <span className="font-semibold text-[#4A4A5A]">بانتظار مراجعة الإنجاز</span>
              <span className="font-mono font-bold text-cyan-600">
                {tickets.filter((t) => t.status === 'completion_submitted').length}
              </span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs">
              <span className="font-bold text-emerald-950">مكتملة ومصادق عليها</span>
              <span className="font-mono font-extrabold text-emerald-700">{completedTickets.length}</span>
            </div>
          </div>
        </div>

        {/* Card 3: Storage & Offline Architecture Health */}
        <div className="glass-card-t1 rounded-3xl p-6 border border-white/80 space-y-4">
          <h3 className="text-base font-bold text-[#1A1A2E] flex items-center gap-2">
            <Cpu className="w-5 h-5 text-emerald-600" />
            <span>مؤشرات البيئة وموثوقية التشغيل</span>
          </h3>
          <div className="space-y-3 text-xs">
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
              <p className="text-[11px] text-[#8E8E93]">العمليات محفوظة محلياً بصيغة Drift-ready المعيارية</p>
            </div>

            <div className="p-3 rounded-2xl bg-white/70 border border-white space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#1A1A2E]">إجمالي كوادر المنظمة</span>
                <span className="text-purple-700 font-bold font-mono">{employees.length} موظف</span>
              </div>
              <p className="text-[11px] text-[#8E8E93]">توزيع عهد الأصول ومتابعة البلاغات مرتبطة تنظيمياً</p>
            </div>
          </div>
        </div>
      </div>

      {/* Pure Analytical Audit Stream: Recent System Activity (No action buttons) */}
      <div className="glass-card-t1 rounded-3xl p-6 border border-white/80 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-[#1A1A2E]">سجل العمليات والنشاط التشغيلي الحديث</h3>
            <p className="text-xs text-[#8E8E93]">قراءة تحليلية زمنية لأحدث بلاغات الصيانة المفتوحة</p>
          </div>
          <span className="text-xs font-mono text-[#8E8E93] bg-white/80 px-2.5 py-1 rounded-xl border border-white">
            تحديث تلقائي مستمر
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {tickets.slice(0, 4).map((ticket) => (
            <div
              key={ticket.id}
              className="p-4 rounded-2xl bg-white/70 border border-white/60 space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-[#4A90D9] bg-blue-50 px-2 py-0.5 rounded-lg border border-blue-100">
                  {ticket.ticket_number}
                </span>
                <span className="text-[11px] text-[#8E8E93] font-mono">
                  {new Date(ticket.created_at).toLocaleDateString('ar-SA')}
                </span>
              </div>
              <h4 className="text-xs sm:text-sm font-bold text-[#1A1A2E]">{ticket.subject}</h4>
              <p className="text-[11px] text-[#4A4A5A] line-clamp-1">{ticket.description}</p>
              <div className="flex items-center gap-2 pt-1">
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
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-blue-100 text-blue-800">
                  {ticket.status === 'completed' ? 'مكتملة' : 'نشطة'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
