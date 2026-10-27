import React, { useState, useMemo } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronRight,
  ChevronLeft,
  Filter,
  Tag,
  Clock,
  CheckCircle2,
  AlertTriangle,
  User,
  Wrench,
  Laptop,
  Network,
  Cpu,
  Layers,
  Sparkles,
  Eye,
  X,
  ArrowUpRight,
} from 'lucide-react';
import { MaintenanceTicket, TicketPriority, TicketStatus, UserRole } from '../types';

export const STATUS_CONFIG: Record<
  TicketStatus,
  {
    label: string;
    dotColor: string;
    badgeClass: string;
    chipBg: string;
    chipBorder: string;
    chipText: string;
  }
> = {
  submitted: {
    label: 'جديدة',
    dotColor: 'bg-blue-500',
    badgeClass: 'bg-blue-50 text-blue-800 border-blue-200',
    chipBg: 'bg-blue-50/90',
    chipBorder: 'border-blue-200',
    chipText: 'text-blue-900',
  },
  in_progress: {
    label: 'قيد المعالجة',
    dotColor: 'bg-purple-500',
    badgeClass: 'bg-purple-50 text-purple-800 border-purple-200',
    chipBg: 'bg-purple-50/90',
    chipBorder: 'border-purple-200',
    chipText: 'text-purple-900',
  },
  awaiting_parts_approval: {
    label: 'بانتظار قطع الغيار',
    dotColor: 'bg-amber-500',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    chipBg: 'bg-amber-50/90',
    chipBorder: 'border-amber-200',
    chipText: 'text-amber-900',
  },
  parts_approved: {
    label: 'اعتماد صرف قطع الغيار',
    dotColor: 'bg-teal-500',
    badgeClass: 'bg-teal-50 text-teal-800 border-teal-200',
    chipBg: 'bg-teal-50/90',
    chipBorder: 'border-teal-200',
    chipText: 'text-teal-900',
  },
  parts_partially_approved: {
    label: 'قبول جزئي للقطع',
    dotColor: 'bg-cyan-500',
    badgeClass: 'bg-cyan-50 text-cyan-800 border-cyan-200',
    chipBg: 'bg-cyan-50/90',
    chipBorder: 'border-cyan-200',
    chipText: 'text-cyan-900',
  },
  parts_rejected: {
    label: 'معاد للمراجعة',
    dotColor: 'bg-rose-500',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
    chipBg: 'bg-rose-50/90',
    chipBorder: 'border-rose-200',
    chipText: 'text-rose-900',
  },
  returned_for_revision: {
    label: 'معاد للتعديل',
    dotColor: 'bg-orange-500',
    badgeClass: 'bg-orange-50 text-orange-800 border-orange-200',
    chipBg: 'bg-orange-50/90',
    chipBorder: 'border-orange-200',
    chipText: 'text-orange-900',
  },
  completion_submitted: {
    label: 'بانتظار اعتماد الإنجاز',
    dotColor: 'bg-indigo-500',
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    chipBg: 'bg-indigo-50/90',
    chipBorder: 'border-indigo-200',
    chipText: 'text-indigo-900',
  },
  completed: {
    label: 'مكتملة ومغلقة',
    dotColor: 'bg-emerald-500',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    chipBg: 'bg-emerald-50/90',
    chipBorder: 'border-emerald-200',
    chipText: 'text-emerald-900',
  },
  cancelled: {
    label: 'ملغية',
    dotColor: 'bg-gray-400',
    badgeClass: 'bg-gray-100 text-gray-700 border-gray-200',
    chipBg: 'bg-gray-50/90',
    chipBorder: 'border-gray-200',
    chipText: 'text-gray-700',
  },
  draft: {
    label: 'مسودة',
    dotColor: 'bg-gray-400',
    badgeClass: 'bg-gray-100 text-gray-600 border-gray-200',
    chipBg: 'bg-gray-50',
    chipBorder: 'border-gray-200',
    chipText: 'text-gray-600',
  },
};

const ARABIC_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

const WEEK_DAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

interface TicketCalendarViewProps {
  tickets: (MaintenanceTicket & {
    requester?: any;
    technician?: any;
    asset?: any;
  })[];
  currentRole: UserRole;
  onSelectTab?: (tab: string) => void;
}

export const TicketCalendarView: React.FC<TicketCalendarViewProps> = ({
  tickets,
  currentRole,
  onSelectTab,
}) => {
  const today = new Date();
  const [currentYear, setCurrentYear] = useState<number>(today.getFullYear());
  const [currentMonth, setCurrentMonth] = useState<number>(today.getMonth());

  // Interactive filters by Ticket Category (نوع التذكرة) and Status
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');

  // Day inspection modal
  const [activeDayModal, setActiveDayModal] = useState<{
    date: Date;
    dayTickets: typeof tickets;
  } | null>(null);

  // Available categories derived dynamically from tickets + base standard categories
  const categories = useMemo(() => {
    const defaultCats = ['أجهزة وطرفيات', 'شبكات وربط', 'أنظمة وبرمجيات', 'أخرى'];
    const customCats = tickets
      .map((t) => t.issue_category)
      .filter((c): c is string => Boolean(c && !defaultCats.includes(c)));
    return ['all', ...defaultCats, ...Array.from(new Set(customCats))];
  }, [tickets]);

  // Navigate to previous month (In RTL, clicking right is previous or intuitive arrows)
  const handlePrevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear((y) => y - 1);
    } else {
      setCurrentMonth((m) => m - 1);
    }
  };

  // Navigate to next month
  const handleNextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear((y) => y + 1);
    } else {
      setCurrentMonth((m) => m + 1);
    }
  };

  // Jump to today
  const handleGoToday = () => {
    const now = new Date();
    setCurrentYear(now.getFullYear());
    setCurrentMonth(now.getMonth());
  };

  // Filtered tickets based on category and status
  const filteredTickets = useMemo(() => {
    return tickets.filter((t) => {
      if (selectedCategory !== 'all') {
        const cat = t.issue_category || 'أخرى';
        if (cat !== selectedCategory) return false;
      }
      if (selectedStatus !== 'all') {
        if (t.status !== selectedStatus) return false;
      }
      return true;
    });
  }, [tickets, selectedCategory, selectedStatus]);

  // Calendar matrix calculation
  const calendarDays = useMemo(() => {
    const firstDayIndex = new Date(currentYear, currentMonth, 1).getDay(); // 0 is Sunday
    const daysInCurrentMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(currentYear, currentMonth, 0).getDate();

    const days = [];

    // Previous month padding days
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const dayNum = daysInPrevMonth - i;
      const prevDate = new Date(currentYear, currentMonth - 1, dayNum);
      days.push({
        date: prevDate,
        dayNum,
        isCurrentMonth: false,
        isToday: false,
      });
    }

    // Current month days
    for (let dayNum = 1; dayNum <= daysInCurrentMonth; dayNum++) {
      const date = new Date(currentYear, currentMonth, dayNum);
      const isToday =
        today.getDate() === dayNum &&
        today.getMonth() === currentMonth &&
        today.getFullYear() === currentYear;

      days.push({
        date,
        dayNum,
        isCurrentMonth: true,
        isToday,
      });
    }

    // Next month padding days to complete grid (multiples of 7)
    const remaining = (7 - (days.length % 7)) % 7;
    for (let i = 1; i <= remaining; i++) {
      const nextDate = new Date(currentYear, currentMonth + 1, i);
      days.push({
        date: nextDate,
        dayNum: i,
        isCurrentMonth: false,
        isToday: false,
      });
    }

    return days;
  }, [currentYear, currentMonth, today]);

  // Count tickets for current month
  const currentMonthTicketsCount = useMemo(() => {
    return filteredTickets.filter((t) => {
      const d = new Date(t.created_at);
      return d.getFullYear() === currentYear && d.getMonth() === currentMonth;
    }).length;
  }, [filteredTickets, currentYear, currentMonth]);

  const getCategoryIcon = (category?: string | null) => {
    switch (category) {
      case 'شبكات وربط':
        return Network;
      case 'أنظمة وبرمجيات':
        return Cpu;
      default:
        return Laptop;
    }
  };

  return (
    <div className="glass-card-t1 rounded-3xl p-5 sm:p-7 border border-white/80 space-y-5 shadow-sm">
      {/* Calendar Top Header: Title, Scope Info, Month Navigation */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-gray-100 pb-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-xs font-bold text-[#4A90D9] mb-1.5">
            <CalendarIcon className="w-3.5 h-3.5" />
            <span>مخطط تقويم البلاغات التشغيلي (Interactive Maintenance Calendar)</span>
          </div>
          <h2 className="text-lg sm:text-xl font-extrabold text-[#1A1A2E] flex items-center gap-2">
            <span>تقويم البلاغات حسب التاريخ والنوع والحالة</span>
            <span className="text-xs font-mono font-bold text-[#4A90D9] bg-blue-50 px-2.5 py-0.5 rounded-xl border border-blue-100">
              {currentMonthTicketsCount} بلاغ هذا الشهر
            </span>
          </h2>
          <p className="text-xs text-[#8E8E93] mt-0.5">
            {currentRole === 'specialist_employee' &&
              'تظهر البلاغات الخاصة بك وتتبع سير معالجتها تاريخياً بحسب كل يوم.'}
            {(currentRole === 'network_engineer' || currentRole === 'support_engineer') &&
              'متابعة زمنية لكافة البلاغات المسندة إليك والشاغرة المتاحة للاستلام بحسب تاريخ إنشائها.'}
            {(currentRole === 'system_admin' || currentRole === 'approval_authority') &&
              'نظرة شمولية على دورة حياة البلاغات وتوزيعها الزمني عبر الأيام مع التمييز اللوني للحالات.'}
          </p>
        </div>

        {/* Month Navigation & Today Jump */}
        <div className="flex items-center gap-2 self-start lg:self-auto">
          <div className="flex items-center gap-1 bg-white/90 p-1 rounded-2xl border border-gray-200 shadow-2xs">
            {/* Previous Month in RTL: Arrow points Right */}
            <button
              type="button"
              onClick={handlePrevMonth}
              title="الشهر السابق"
              className="p-2 rounded-xl hover:bg-gray-100 text-[#4A4A5A] transition-all active:scale-95 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            {/* Current Month & Year Display */}
            <div className="px-3 py-1 text-center min-w-[130px]">
              <span className="text-sm font-extrabold text-[#1A1A2E] block leading-tight font-sans">
                {ARABIC_MONTHS[currentMonth]} {currentYear}
              </span>
            </div>

            {/* Next Month in RTL: Arrow points Left */}
            <button
              type="button"
              onClick={handleNextMonth}
              title="الشهر القادم"
              className="p-2 rounded-xl hover:bg-gray-100 text-[#4A4A5A] transition-all active:scale-95 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleGoToday}
            className="px-3.5 py-2 rounded-xl bg-white border border-gray-200 hover:bg-gray-50 text-xs font-bold text-[#1A1A2E] shadow-2xs active:scale-95 transition-all cursor-pointer"
          >
            اليوم
          </button>
        </div>
      </div>

      {/* Filter Row: Category (نوع التذكرة) + Status Pills */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 text-xs bg-white/60 p-3 rounded-2xl border border-white">
        {/* Category Pills (نوع التذكرة) */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="font-bold text-[#1A1A2E] flex items-center gap-1 shrink-0 text-[11px]">
            <Tag className="w-3.5 h-3.5 text-[#4A90D9]" />
            <span>نوع التذكرة:</span>
          </span>
          {categories.map((cat) => {
            const isCatActive = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-2.5 py-1 rounded-xl font-bold transition-all text-[11px] cursor-pointer ${
                  isCatActive
                    ? 'bg-[#4A90D9] text-white shadow-xs shadow-[#4A90D9]/30'
                    : 'bg-white hover:bg-gray-100 text-[#4A4A5A] border border-gray-200/80'
                }`}
              >
                {cat === 'all' ? 'كافة الأنواع' : cat}
              </button>
            );
          })}
        </div>

        {/* Status Dropdown/Filter */}
        <div className="flex items-center gap-2 shrink-0">
          <span className="font-bold text-[#1A1A2E] flex items-center gap-1 text-[11px]">
            <Filter className="w-3.5 h-3.5 text-[#B8A9E8]" />
            <span>الحالة:</span>
          </span>
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-white border border-gray-200 text-xs font-bold text-[#1A1A2E] shadow-2xs focus:ring-2 focus:ring-[#4A90D9] focus:outline-none cursor-pointer"
          >
            <option value="all">كافة الحالات</option>
            <option value="submitted">جديدة (مقدمة)</option>
            <option value="in_progress">قيد المعالجة</option>
            <option value="awaiting_parts_approval">بانتظار قطع الغيار</option>
            <option value="parts_approved">معتمد صرف قطع الغيار</option>
            <option value="completion_submitted">بانتظار اعتماد الإنجاز</option>
            <option value="completed">مكتملة ومغلقة</option>
            <option value="returned_for_revision">معادة للمراجعة</option>
            <option value="cancelled">ملغية</option>
          </select>
        </div>
      </div>

      {/* Status Legend (مفتاح الألوان التمييزية للحالات) */}
      <div className="flex items-center gap-2 sm:gap-3 flex-wrap p-2.5 rounded-2xl bg-gray-50/70 border border-gray-100 text-[11px]">
        <span className="font-bold text-[#1A1A2E] shrink-0">دليل ألوان الحالات:</span>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-blue-500 shrink-0" />
          <span className="text-gray-700 font-semibold">جديدة</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-purple-500 shrink-0" />
          <span className="text-gray-700 font-semibold">قيد المعالجة</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0" />
          <span className="text-gray-700 font-semibold">بانتظار قطع</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-teal-500 shrink-0" />
          <span className="text-gray-700 font-semibold">اعتماد الصرف</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 shrink-0" />
          <span className="text-gray-700 font-semibold">بانتظار الإغلاق</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
          <span className="text-gray-700 font-semibold">مكتملة</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0" />
          <span className="text-gray-700 font-semibold">معاد / مرفوض</span>
        </div>
      </div>

      {/* Main Calendar Grid (7 columns - Sunday through Saturday) */}
      <div className="border border-gray-200/90 rounded-2xl overflow-hidden bg-white shadow-2xs">
        {/* Days of the Week Bar */}
        <div className="grid grid-cols-7 bg-gradient-to-r from-gray-50 via-blue-50/30 to-purple-50/30 border-b border-gray-200 text-center font-bold text-xs text-[#1A1A2E] py-2.5">
          {WEEK_DAYS.map((dayName, idx) => (
            <div key={idx} className="tracking-tight">
              {dayName}
            </div>
          ))}
        </div>

        {/* 35 or 42 Day Cells */}
        <div className="grid grid-cols-7 divide-x divide-y divide-gray-200/80 divide-x-reverse">
          {calendarDays.map((cell, idx) => {
            // Tickets for this specific day
            const dayTickets = filteredTickets.filter((t) => {
              const d = new Date(t.created_at);
              return (
                d.getFullYear() === cell.date.getFullYear() &&
                d.getMonth() === cell.date.getMonth() &&
                d.getDate() === cell.date.getDate()
              );
            });

            const hasTickets = dayTickets.length > 0;

            return (
              <div
                key={idx}
                onClick={() => {
                  if (hasTickets) {
                    setActiveDayModal({ date: cell.date, dayTickets });
                  }
                }}
                className={`min-h-[90px] sm:min-h-[115px] p-1.5 sm:p-2 transition-all flex flex-col justify-between group ${
                  cell.isCurrentMonth ? 'bg-white' : 'bg-gray-50/50 text-gray-400'
                } ${
                  hasTickets ? 'cursor-pointer hover:bg-blue-50/40 hover:shadow-inner' : ''
                } ${cell.isToday ? 'ring-2 ring-inset ring-[#4A90D9]/50 bg-blue-50/20' : ''}`}
              >
                {/* Cell Header: Date Number + Today Pill + Total Count */}
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span
                    className={`inline-flex items-center justify-center font-mono font-bold text-xs rounded-lg w-6 h-6 ${
                      cell.isToday
                        ? 'bg-[#4A90D9] text-white shadow-xs font-black'
                        : cell.isCurrentMonth
                        ? 'text-[#1A1A2E]'
                        : 'text-gray-400'
                    }`}
                  >
                    {cell.dayNum}
                  </span>

                  {hasTickets && (
                    <span className="font-mono text-[10px] font-extrabold px-1.5 py-0.2 rounded-full bg-blue-100 text-[#4A90D9]">
                      {dayTickets.length}
                    </span>
                  )}
                </div>

                {/* Tickets preview chips inside cell */}
                <div className="space-y-1 flex-1 overflow-hidden">
                  {dayTickets.slice(0, 2).map((ticket) => {
                    const statusMeta = STATUS_CONFIG[ticket.status] || STATUS_CONFIG.submitted;
                    const CatIcon = getCategoryIcon(ticket.issue_category);

                    return (
                      <div
                        key={ticket.id}
                        title={`${ticket.ticket_number}: ${ticket.subject} (${statusMeta.label})`}
                        className={`text-[10px] p-1 rounded-lg border font-medium flex items-center justify-between gap-1 shadow-2xs truncate transition-all ${statusMeta.chipBg} ${statusMeta.chipBorder} ${statusMeta.chipText}`}
                      >
                        <div className="flex items-center gap-1 min-w-0">
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusMeta.dotColor}`}
                          />
                          <span className="truncate font-semibold">{ticket.subject}</span>
                        </div>
                        <CatIcon className="w-2.5 h-2.5 opacity-60 shrink-0 hidden sm:block" />
                      </div>
                    );
                  })}

                  {dayTickets.length > 2 && (
                    <div className="text-[10px] text-center font-bold text-[#4A90D9] bg-blue-50/80 rounded py-0.5">
                      +{dayTickets.length - 2} المزيد...
                    </div>
                  )}
                </div>

                {/* Day status indicator bar at cell bottom */}
                {hasTickets && (
                  <div className="mt-1 flex items-center gap-0.5 h-1 rounded-full overflow-hidden">
                    {dayTickets.map((t, tIdx) => {
                      const dot = STATUS_CONFIG[t.status]?.dotColor || 'bg-blue-500';
                      return <span key={tIdx} className={`flex-1 h-full ${dot}`} />;
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* DAY TICKETS DETAILS MODAL (Opens on clicking any calendar cell with tickets) */}
      {activeDayModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200">
          <div
            dir="rtl"
            className="bg-white rounded-3xl max-w-xl w-full max-h-[88vh] flex flex-col shadow-2xl overflow-hidden border border-gray-200 my-auto animate-in zoom-in-95 duration-200"
          >
            {/* Modal Header */}
            <div className="shrink-0 px-5 py-4 border-b border-gray-100 flex items-center justify-between bg-gradient-to-r from-gray-50 via-blue-50/40 to-white">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-[#4A90D9] text-white flex items-center justify-center shadow-sm">
                  <CalendarIcon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm sm:text-base text-[#1A1A2E] leading-tight">
                    بلاغات يوم {WEEK_DAYS[activeDayModal.date.getDay()]}{' '}
                    {activeDayModal.date.getDate()} {ARABIC_MONTHS[activeDayModal.date.getMonth()]}{' '}
                    {activeDayModal.date.getFullYear()}
                  </h3>
                  <span className="text-[11px] text-[#8E8E93]">
                    إجمالي {activeDayModal.dayTickets.length} بلاغات مسجلة في هذا اليوم
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveDayModal(null)}
                className="p-1.5 rounded-xl hover:bg-gray-100 text-gray-500 active:scale-95 transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Tickets List */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 bg-gray-50/50">
              {activeDayModal.dayTickets.map((t) => {
                const statusMeta = STATUS_CONFIG[t.status] || STATUS_CONFIG.submitted;
                const CatIcon = getCategoryIcon(t.issue_category);

                return (
                  <div
                    key={t.id}
                    className="p-4 rounded-2xl bg-white border border-gray-200/90 shadow-2xs space-y-2.5 transition-all hover:border-[#4A90D9]/50"
                  >
                    {/* Top Row: Ticket Number, Priority, Status Badge */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-extrabold text-[#4A90D9] bg-blue-50 px-2.5 py-0.5 rounded-lg border border-blue-200">
                          {t.ticket_number}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                            t.priority === 'critical'
                              ? 'bg-rose-100 text-rose-800'
                              : t.priority === 'high'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-100 text-slate-800'
                          }`}
                        >
                          أولوية {t.priority === 'critical' ? 'حرجة' : t.priority === 'high' ? 'عالية' : 'عادية'}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span
                          className={`text-[11px] font-bold px-2.5 py-1 rounded-xl border flex items-center gap-1.5 ${statusMeta.badgeClass}`}
                        >
                          <span className={`w-2 h-2 rounded-full ${statusMeta.dotColor}`} />
                          <span>{statusMeta.label}</span>
                        </span>
                      </div>
                    </div>

                    {/* Subject & Description */}
                    <div>
                      <h4 className="text-xs sm:text-sm font-extrabold text-[#1A1A2E] leading-snug">
                        {t.subject}
                      </h4>
                      {t.description && (
                        <p className="text-xs text-[#4A4A5A] mt-1 leading-relaxed">
                          {t.description}
                        </p>
                      )}
                    </div>

                    {/* Meta Row: Category, Asset, Technician */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-gray-100 text-[11px] text-[#4A4A5A]">
                      <div className="flex items-center gap-1.5">
                        <CatIcon className="w-3.5 h-3.5 text-[#4A90D9]" />
                        <span className="text-[#8E8E93]">النوع:</span>
                        <span className="font-bold text-[#1A1A2E]">
                          {t.issue_category || 'أجهزة وطرفيات'}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-gray-400" />
                        <span className="text-[#8E8E93]">وقت البلاغ:</span>
                        <span className="font-mono text-[#1A1A2E]">
                          {new Date(t.created_at).toLocaleTimeString('ar-SA', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>

                      {t.asset?.display_name && (
                        <div className="flex items-center gap-1.5 col-span-1 sm:col-span-2">
                          <Laptop className="w-3.5 h-3.5 text-[#7BC67E]" />
                          <span className="text-[#8E8E93]">الأصل المستهدف:</span>
                          <span className="font-bold text-[#1A1A2E]">
                            {t.asset.display_name} ({t.asset.asset_tag})
                          </span>
                        </div>
                      )}

                      {t.technician?.full_name && (
                        <div className="flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-blue-600" />
                          <span className="text-[#8E8E93]">المهندس المكلف:</span>
                          <span className="font-bold text-[#1A1A2E]">
                            {t.technician.full_name}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Modal Footer */}
            <div className="shrink-0 p-3.5 bg-white border-t border-gray-100 flex items-center justify-between gap-2">
              <span className="text-xs text-[#8E8E93]">
                انقر على &quot;الانتقال للبلاغات&quot; لمباشرة أو مراجعة أي بلاغ بالتفصيل
              </span>

              <div className="flex items-center gap-2">
                {onSelectTab && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveDayModal(null);
                      onSelectTab('tickets');
                    }}
                    className="px-4 py-2 rounded-xl bg-[#4A90D9] hover:bg-[#3B7EC2] text-white text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm active:scale-95 cursor-pointer"
                  >
                    <span>الانتقال لتبويب البلاغات</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveDayModal(null)}
                  className="px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-[#1A1A2E] text-xs font-bold transition-all cursor-pointer"
                >
                  إغلاق
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
