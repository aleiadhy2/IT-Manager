import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ClipboardList,
  Package,
  PackageCheck,
  Award,
  Cpu,
  FileText,
  User,
  Wrench,
  Building2,
  Calendar,
  Layers,
  Inbox,
  CheckCircle2,
  FileSpreadsheet,
} from 'lucide-react';
import { db } from '../data/localDb';
import { MaintenanceTicket } from '../types';
import {
  ActiveFilterChip,
  FilterOptionItem,
  ReportFilterDialogShell,
  ReportPdfExportControl,
  ReportSummaryRow,
  ReportWorkspaceHeader,
  STATUS_OPTIONS,
  SmartFilterField,
  SummaryCardSpec,
  formatDateArabic,
  getPriorityLabel,
  getStatusLabel,
  getStatusStyle,
  getTicketTechIds,
  sanitizeFileSegment,
} from './reports/ReportShared';
import {
  AssetOperationsReportWorkspace,
  EngineersPerformanceReportWorkspace,
  InventoryReportWorkspace,
  PartsDispenseReportWorkspace,
} from './reports/ExtraReports';

type ActiveReportType =
  | null
  | 'tickets_report'
  | 'inventory_report'
  | 'parts_dispense_report'
  | 'engineers_performance_report'
  | 'asset_operations_report';

interface ReportCardConfig {
  id: Exclude<ActiveReportType, null>;
  title: string;
  description: string;
  gradientClass: string;
  borderClass: string;
  titleHoverClass: string;
  iconColorClass: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number; 'aria-hidden'?: boolean }>;
}

const REPORT_HUB_CARDS: ReportCardConfig[] = [
  {
    id: 'tickets_report',
    title: 'تقرير التذاكر والبلاغات',
    description: 'استعلام وتصفية تذاكر وبلاغات الصيانة وتصديرها بصيغة PDF.',
    gradientClass: 'from-white to-[#CFE3FF] hover:from-white hover:to-[#BED8FF]',
    borderClass: 'border-sky-200/90 hover:border-[#4A90D9]',
    titleHoverClass: 'group-hover:text-[#1D4ED8]',
    iconColorClass: 'text-[#3B82F6]',
    icon: ClipboardList,
  },
  {
    id: 'inventory_report',
    title: 'قطع الغيار والمخزون',
    description: 'جرد أرصدة قطع الغيار والمخزون والحد الأدنى والنواقص.',
    gradientClass: 'from-white to-[#D1FAE5] hover:from-white hover:to-[#BEF5D9]',
    borderClass: 'border-emerald-200/90 hover:border-emerald-500',
    titleHoverClass: 'group-hover:text-emerald-700',
    iconColorClass: 'text-emerald-500',
    icon: Package,
  },
  {
    id: 'parts_dispense_report',
    title: 'عمليات صرف قطع الغيار',
    description: 'متابعة حركات وطلبات صرف قطع الغيار للتذاكر والمستفيدين.',
    gradientClass: 'from-white to-[#FEF3C7] hover:from-white hover:to-[#FDE68A]/80',
    borderClass: 'border-amber-200/90 hover:border-amber-500',
    titleHoverClass: 'group-hover:text-amber-700',
    iconColorClass: 'text-amber-500',
    icon: PackageCheck,
  },
  {
    id: 'engineers_performance_report',
    title: 'إنجاز المهندسين',
    description: 'قياس أداء المهندسين ومعدلات الإنجاز وتقييمات الجودة.',
    gradientClass: 'from-white to-[#E0E7FF] hover:from-white hover:to-[#C7D2FE]',
    borderClass: 'border-indigo-200/90 hover:border-indigo-500',
    titleHoverClass: 'group-hover:text-indigo-700',
    iconColorClass: 'text-indigo-500',
    icon: Award,
  },
  {
    id: 'asset_operations_report',
    title: 'العمليات على جهاز محدد',
    description: 'سجل كامل بعمليات الصيانة وقطع الغيار المرتبطة بجهاز محدد.',
    gradientClass: 'from-white to-[#FCE7F3] hover:from-white hover:to-[#FBCFE8]',
    borderClass: 'border-rose-200/90 hover:border-rose-500',
    titleHoverClass: 'group-hover:text-rose-700',
    iconColorClass: 'text-rose-500',
    icon: Cpu,
  },
];

export const ReportsView: React.FC = () => {
  const [dbRevision, setDbRevision] = useState(0);
  const [activeReport, setActiveReport] = useState<ActiveReportType>(null);

  // Committed Tickets Report Filters (Hidden by default, edited via Popup Dialog)
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterEngineerId, setFilterEngineerId] = useState<string>('all');
  const [filterEmployeeId, setFilterEmployeeId] = useState<string>('all');
  const [filterUnitId, setFilterUnitId] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');

  // Popup Filter Dialog & Draft State
  const [showFiltersDialog, setShowFiltersDialog] = useState(false);
  const [draftStatus, setDraftStatus] = useState<string>('all');
  const [draftEngineerId, setDraftEngineerId] = useState<string>('all');
  const [draftEmployeeId, setDraftEmployeeId] = useState<string>('all');
  const [draftUnitId, setDraftUnitId] = useState<string>('all');
  const [draftDateFrom, setDraftDateFrom] = useState<string>('');
  const [draftDateTo, setDraftDateTo] = useState<string>('');
  const [openDropdownKey, setOpenDropdownKey] = useState<
    null | 'status' | 'engineer' | 'employee' | 'unit'
  >(null);

  const [exportStatus, setExportStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const pdfPagesContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsub = db.subscribe(() => {
      setDbRevision((r) => r + 1);
    });
    return unsub;
  }, []);

  const currentUser = db.getCurrentUser();
  const userRole = currentUser?.role || 'system_admin';
  const myEmpId = currentUser?.employee_id || '';
  const myUserId = currentUser?.id || '';

  const tickets = db.getTickets();
  const employees = db.getEmployees();
  const orgUnits = db.getOrgUnits();

  const currentExporterName =
    currentUser?.employee?.full_name ||
    employees.find((e) => e.id === myEmpId || e.id === myUserId)?.full_name ||
    'مدير النظام';

  // Engineers list for filter dropdown
  const engineersList = useMemo(() => {
    const assignedIds = new Set<string>();
    tickets.forEach((t) => {
      getTicketTechIds(t).forEach((id) => assignedIds.add(id));
    });

    return employees.filter((emp) => {
      const role = emp.user?.role;
      const pos = emp.position?.name?.toLowerCase() || '';
      return (
        role === 'network_engineer' ||
        role === 'support_engineer' ||
        pos.includes('مهندس') ||
        pos.includes('فني') ||
        pos.includes('صيانة') ||
        pos.includes('دعم') ||
        assignedIds.has(emp.id)
      );
    });
  }, [employees, tickets, dbRevision]);

  const selectedUnitAndChildrenIds = useMemo(() => {
    if (filterUnitId === 'all') return null;
    const set = new Set<string>([filterUnitId]);
    let added = true;
    while (added) {
      added = false;
      for (const u of orgUnits) {
        if (!set.has(u.id) && u.parent_unit_id && set.has(u.parent_unit_id)) {
          set.add(u.id);
          added = true;
        }
      }
    }
    return set;
  }, [filterUnitId, orgUnits]);

  const filteredTickets = useMemo(() => {
    const fromMs = dateFrom ? new Date(`${dateFrom}T00:00:00`).getTime() : null;
    const toMs = dateTo ? new Date(`${dateTo}T23:59:59.999`).getTime() : null;

    return tickets
      .filter((t) => {
        if (userRole === 'network_engineer' || userRole === 'support_engineer') {
          const techIds = getTicketTechIds(t);
          const isUnassigned = techIds.length === 0;
          const isMine = techIds.some((id) => id === myEmpId || id === myUserId);
          if (!isUnassigned && !isMine) return false;
        } else if (userRole === 'specialist_employee') {
          if (t.requester_employee_id !== myEmpId && t.requester_employee_id !== myUserId) {
            return false;
          }
        }

        if (filterStatus !== 'all' && t.status !== filterStatus) return false;
        if (filterEngineerId !== 'all' && !getTicketTechIds(t).includes(filterEngineerId)) {
          return false;
        }
        if (filterEmployeeId !== 'all' && t.requester_employee_id !== filterEmployeeId) {
          return false;
        }
        if (selectedUnitAndChildrenIds) {
          const reqUnitId = t.requester?.organizational_unit_id;
          const assetUnitId = t.asset?.organizational_unit_id;
          if (
            !(reqUnitId && selectedUnitAndChildrenIds.has(reqUnitId)) &&
            !(assetUnitId && selectedUnitAndChildrenIds.has(assetUnitId))
          ) {
            return false;
          }
        }
        if (fromMs !== null && t.created_at < fromMs) return false;
        if (toMs !== null && t.created_at > toMs) return false;
        return true;
      })
      .sort((a, b) => b.created_at - a.created_at);
  }, [
    tickets,
    userRole,
    myEmpId,
    myUserId,
    filterStatus,
    filterEngineerId,
    filterEmployeeId,
    selectedUnitAndChildrenIds,
    dateFrom,
    dateTo,
    dbRevision,
  ]);

  const activeFiltersSummary = useMemo<ActiveFilterChip[]>(() => {
    const items: ActiveFilterChip[] = [];
    if (filterStatus !== 'all') {
      items.push({ key: 'status', label: 'الحالة', value: getStatusLabel(filterStatus) });
    }
    if (filterEngineerId !== 'all') {
      const eng = employees.find((e) => e.id === filterEngineerId);
      if (eng) items.push({ key: 'engineer', label: 'المهندس', value: eng.full_name });
    }
    if (filterEmployeeId !== 'all') {
      const emp = employees.find((e) => e.id === filterEmployeeId);
      if (emp) items.push({ key: 'employee', label: 'الموظف', value: emp.full_name });
    }
    if (filterUnitId !== 'all') {
      const unit = orgUnits.find((u) => u.id === filterUnitId);
      if (unit) items.push({ key: 'unit', label: 'الإدارة', value: unit.name });
    }
    if (dateFrom && dateTo) {
      items.push({ key: 'period', label: 'الفترة', value: `من ${dateFrom} إلى ${dateTo}` });
    } else if (dateFrom) {
      items.push({ key: 'from', label: 'من', value: dateFrom });
    } else if (dateTo) {
      items.push({ key: 'to', label: 'إلى', value: dateTo });
    }
    return items;
  }, [
    filterStatus,
    filterEngineerId,
    filterEmployeeId,
    filterUnitId,
    dateFrom,
    dateTo,
    employees,
    orgUnits,
  ]);

  const smartPdfFileName = useMemo(() => {
    const baseName = 'تقرير_التذاكر_والبلاغات';
    if (activeFiltersSummary.length === 0) return `${baseName}.pdf`;
    const filterParts = activeFiltersSummary.map((item) =>
      sanitizeFileSegment(`${item.label}-${item.value}`)
    );
    return `${baseName}_${filterParts.join('_')}.pdf`;
  }, [activeFiltersSummary]);

  const hasActiveFilters = activeFiltersSummary.length > 0;

  const resetFilters = () => {
    setFilterStatus('all');
    setFilterEngineerId('all');
    setFilterEmployeeId('all');
    setFilterUnitId('all');
    setDateFrom('');
    setDateTo('');
  };

  const openFiltersDialog = () => {
    setDraftStatus(filterStatus);
    setDraftEngineerId(filterEngineerId);
    setDraftEmployeeId(filterEmployeeId);
    setDraftUnitId(filterUnitId);
    setDraftDateFrom(dateFrom);
    setDraftDateTo(dateTo);
    setOpenDropdownKey(null);
    setShowFiltersDialog(true);
  };

  const resetDraftFilters = () => {
    setDraftStatus('all');
    setDraftEngineerId('all');
    setDraftEmployeeId('all');
    setDraftUnitId('all');
    setDraftDateFrom('');
    setDraftDateTo('');
    setOpenDropdownKey(null);
  };

  const applyDraftFilters = () => {
    setFilterStatus(draftStatus);
    setFilterEngineerId(draftEngineerId);
    setFilterEmployeeId(draftEmployeeId);
    setFilterUnitId(draftUnitId);
    setDateFrom(draftDateFrom);
    setDateTo(draftDateTo);
    setOpenDropdownKey(null);
    setShowFiltersDialog(false);
  };

  const clearSingleActiveFilter = (key: string) => {
    if (key === 'status') setFilterStatus('all');
    else if (key === 'engineer') setFilterEngineerId('all');
    else if (key === 'employee') setFilterEmployeeId('all');
    else if (key === 'unit') setFilterUnitId('all');
    else if (key === 'period') {
      setDateFrom('');
      setDateTo('');
    } else if (key === 'from') setDateFrom('');
    else if (key === 'to') setDateTo('');
  };

  const engineerFilterOptions = useMemo<FilterOptionItem[]>(
    () => [
      { id: 'all', label: 'الكل' },
      ...engineersList.map((eng) => ({
        id: eng.id,
        label: eng.full_name,
        sublabel: eng.position?.name || undefined,
      })),
    ],
    [engineersList]
  );

  const employeeFilterOptions = useMemo<FilterOptionItem[]>(
    () => [
      { id: 'all', label: 'الكل' },
      ...employees.map((emp) => ({
        id: emp.id,
        label: emp.full_name,
        sublabel: emp.position?.name || undefined,
      })),
    ],
    [employees]
  );

  const orgUnitFilterOptions = useMemo<FilterOptionItem[]>(
    () => [
      { id: 'all', label: 'الكل' },
      ...orgUnits.map((unit) => ({
        id: unit.id,
        label: unit.name,
      })),
    ],
    [orgUnits]
  );

  const draftMatchedCount = useMemo(() => {
    const fromMs = draftDateFrom ? new Date(`${draftDateFrom}T00:00:00`).getTime() : null;
    const toMs = draftDateTo ? new Date(`${draftDateTo}T23:59:59.999`).getTime() : null;

    let draftUnitSet: Set<string> | null = null;
    if (draftUnitId !== 'all') {
      draftUnitSet = new Set<string>([draftUnitId]);
      let added = true;
      while (added) {
        added = false;
        for (const u of orgUnits) {
          if (!draftUnitSet.has(u.id) && u.parent_unit_id && draftUnitSet.has(u.parent_unit_id)) {
            draftUnitSet.add(u.id);
            added = true;
          }
        }
      }
    }

    return tickets.filter((t) => {
      if (userRole === 'network_engineer' || userRole === 'support_engineer') {
        const techIds = getTicketTechIds(t);
        const isUnassigned = techIds.length === 0;
        const isMine = techIds.some((id) => id === myEmpId || id === myUserId);
        if (!isUnassigned && !isMine) return false;
      } else if (userRole === 'specialist_employee') {
        if (t.requester_employee_id !== myEmpId && t.requester_employee_id !== myUserId) {
          return false;
        }
      }
      if (draftStatus !== 'all' && t.status !== draftStatus) return false;
      if (draftEngineerId !== 'all' && !getTicketTechIds(t).includes(draftEngineerId)) {
        return false;
      }
      if (draftEmployeeId !== 'all' && t.requester_employee_id !== draftEmployeeId) {
        return false;
      }
      if (draftUnitSet) {
        const reqUnitId = t.requester?.organizational_unit_id;
        const assetUnitId = t.asset?.organizational_unit_id;
        if (
          !(reqUnitId && draftUnitSet.has(reqUnitId)) &&
          !(assetUnitId && draftUnitSet.has(assetUnitId))
        ) {
          return false;
        }
      }
      if (fromMs !== null && t.created_at < fromMs) return false;
      if (toMs !== null && t.created_at > toMs) return false;
      return true;
    }).length;
  }, [
    tickets,
    orgUnits,
    userRole,
    myEmpId,
    myUserId,
    draftStatus,
    draftEngineerId,
    draftEmployeeId,
    draftUnitId,
    draftDateFrom,
    draftDateTo,
    dbRevision,
  ]);

  useEffect(() => {
    if (!showFiltersDialog) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (openDropdownKey !== null) {
          setOpenDropdownKey(null);
        } else {
          setShowFiltersDialog(false);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showFiltersDialog, openDropdownKey]);

  const reportStats = useMemo(() => {
    const total = filteredTickets.length;
    const completed = filteredTickets.filter((t) => t.status === 'completed').length;
    const inWork = filteredTickets.filter((t) =>
      [
        'in_progress',
        'awaiting_parts_approval',
        'parts_approved',
        'parts_partially_approved',
        'parts_rejected',
        'completion_submitted',
        'returned_for_revision',
      ].includes(t.status)
    ).length;
    const submitted = filteredTickets.filter((t) => t.status === 'submitted').length;
    return { total, completed, inWork, submitted };
  }, [filteredTickets]);

  const ticketsSummaryCards: SummaryCardSpec[] = [
    {
      key: 'total',
      label: 'إجمالي التذاكر',
      mobileLabel: 'الإجمالي',
      value: reportStats.total,
      gradientClass: 'from-white to-[#DCE6F5]',
      borderClass: 'border-slate-200/90',
      labelColorClass: 'text-slate-800',
      valueColorClass: 'text-[#0F172A]',
      iconColorClass: 'text-slate-500',
      icon: FileSpreadsheet,
    },
    {
      key: 'submitted',
      label: 'مقدمة',
      value: reportStats.submitted,
      gradientClass: 'from-white to-[#CFE3FF]',
      borderClass: 'border-sky-200/90',
      labelColorClass: 'text-sky-900',
      valueColorClass: 'text-sky-700',
      iconColorClass: 'text-[#3B82F6]',
      icon: Inbox,
    },
    {
      key: 'inwork',
      label: 'قيد العمل والمتابعة',
      mobileLabel: 'قيد العمل',
      value: reportStats.inWork,
      gradientClass: 'from-white to-[#DBEAFE]',
      borderClass: 'border-blue-200/90',
      labelColorClass: 'text-blue-900',
      valueColorClass: 'text-blue-700',
      iconColorClass: 'text-blue-500',
      icon: Wrench,
    },
    {
      key: 'completed',
      label: 'مكتملة',
      value: reportStats.completed,
      gradientClass: 'from-white to-[#D1FAE5]',
      borderClass: 'border-emerald-200/90',
      labelColorClass: 'text-emerald-900',
      valueColorClass: 'text-emerald-700',
      iconColorClass: 'text-emerald-500',
      icon: CheckCircle2,
    },
  ];

  const ROWS_PER_PAGE = 14;
  const paginatedTicketPages = useMemo(() => {
    if (filteredTickets.length === 0) return [[]];
    const pages: typeof filteredTickets[] = [];
    for (let i = 0; i < filteredTickets.length; i += ROWS_PER_PAGE) {
      pages.push(filteredTickets.slice(i, i + ROWS_PER_PAGE));
    }
    return pages;
  }, [filteredTickets]);

  const getEmployeeUnitName = (empUnitId?: string | null): string => {
    if (!empUnitId) return 'غير محدد';
    return orgUnits.find((u) => u.id === empUnitId)?.name || 'غير محدد';
  };

  const getTeamNamesDisplay = (
    t: MaintenanceTicket & { technicians?: any[]; technician?: any }
  ): string => {
    if (Array.isArray(t.technicians) && t.technicians.length > 0) {
      return t.technicians
        .map((tech: any) => tech.full_name)
        .filter(Boolean)
        .join('، ');
    }
    const ids = getTicketTechIds(t);
    if (ids.length > 0) {
      return ids
        .map((id) => employees.find((e) => e.id === id)?.full_name)
        .filter(Boolean)
        .join('، ');
    }
    return t.technician?.full_name || 'شاغر';
  };

  const currentRole = db.getCurrentUser()?.role;
  if (currentRole !== 'system_admin') {
    return (
      <div className="glass-card-t1 rounded-3xl p-8 text-center space-y-2 border border-rose-200 bg-rose-50/70">
        <h2 className="text-base font-extrabold text-rose-800">صلاحية غير متوفرة</h2>
        <p className="text-xs sm:text-sm font-semibold text-rose-700">
          جميع التقارير حصرية لصلاحية مدير النظام فقط.
        </p>
      </div>
    );
  }

  /* ========================================================================= */
  /* HUB VIEW: ALL 5 REPORT CARDS GRID                                         */
  /* ========================================================================= */
  if (activeReport === null) {
    return (
      <div className="space-y-6 pb-28 sm:pb-24">
        <header className="space-y-1">
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F172A] tracking-tight">
            التقارير
          </h2>
          <p className="text-xs sm:text-sm text-[#475569]">
            اختر التقرير المطلوب لاستعراض البيانات وتصفيتها وتصديرها بصيغة PDF
          </p>
        </header>

        <section
          aria-label="قائمة التقارير المتاحة"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
        >
          {REPORT_HUB_CARDS.map((card) => {
            const IconComp = card.icon;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => {
                  setExportStatus(null);
                  setActiveReport(card.id);
                }}
                className={`group relative overflow-hidden bg-gradient-to-l ${card.gradientClass} rounded-2xl px-5 py-3.5 sm:px-5 sm:py-4 border ${card.borderClass} shadow-[0_10px_26px_-6px_rgba(15,23,42,0.18)] hover:shadow-[0_14px_30px_-6px_rgba(37,99,235,0.24)] transition-all duration-200 cursor-pointer flex items-center justify-between gap-3 text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A90D9]`}
              >
                <div className="relative z-10 min-w-0 flex-1 pl-20 sm:pl-24 space-y-1">
                  <h3
                    className={`text-base sm:text-lg font-extrabold text-[#0F172A] ${card.titleHoverClass} transition-colors leading-snug`}
                  >
                    {card.title}
                  </h3>
                  <p className="text-xs text-slate-600 leading-snug">{card.description}</p>
                </div>

                <IconComp
                  className={`pointer-events-none absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 -rotate-12 group-hover:-rotate-6 w-28 h-28 sm:w-32 sm:h-32 ${card.iconColorClass} opacity-[0.52] group-hover:opacity-65 transition-all duration-200`}
                  strokeWidth={1.5}
                  aria-hidden={true}
                />
              </button>
            );
          })}
        </section>
      </div>
    );
  }

  /* ========================================================================= */
  /* ROUTING TO NEW REPORTS 2 - 5                                              */
  /* ========================================================================= */
  if (activeReport === 'inventory_report') {
    return (
      <InventoryReportWorkspace
        dbRevision={dbRevision}
        currentExporterName={currentExporterName}
        onBack={() => setActiveReport(null)}
      />
    );
  }

  if (activeReport === 'parts_dispense_report') {
    return (
      <PartsDispenseReportWorkspace
        dbRevision={dbRevision}
        currentExporterName={currentExporterName}
        onBack={() => setActiveReport(null)}
      />
    );
  }

  if (activeReport === 'engineers_performance_report') {
    return (
      <EngineersPerformanceReportWorkspace
        dbRevision={dbRevision}
        currentExporterName={currentExporterName}
        onBack={() => setActiveReport(null)}
      />
    );
  }

  if (activeReport === 'asset_operations_report') {
    return (
      <AssetOperationsReportWorkspace
        dbRevision={dbRevision}
        currentExporterName={currentExporterName}
        onBack={() => setActiveReport(null)}
      />
    );
  }

  /* ========================================================================= */
  /* REPORT 1: TICKETS & MAINTENANCE REPORT WORKSPACE                          */
  /* ========================================================================= */
  return (
    <div className="space-y-4 sm:space-y-5 pb-36 sm:pb-28 relative">
      <ReportWorkspaceHeader
        title="تقرير التذاكر والبلاغات"
        subtitle="استعلام مباشر للتذاكر مع إمكانية التصفية والحفظ بصيغة PDF"
        onBack={() => setActiveReport(null)}
        hasActiveFilters={hasActiveFilters}
        activeFiltersSummary={activeFiltersSummary}
        onResetFilters={resetFilters}
        onClearSingleFilter={clearSingleActiveFilter}
        onOpenFiltersDialog={openFiltersDialog}
        exportStatus={exportStatus}
        onDismissExportStatus={() => setExportStatus(null)}
      />

      <ReportSummaryRow cards={ticketsSummaryCards} />

      <section
        aria-label="نتائج الاستعلام"
        className="bg-white/95 rounded-2xl border border-slate-200/90 overflow-hidden shadow-xs"
      >
        <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#0F172A]">
            <FileText className="w-4 h-4 text-[#4A90D9]" />
            <span>نتائج استعلام التذاكر والبلاغات</span>
          </div>
          <span className="text-[11px] text-slate-500 font-mono tabular-nums">
            {filteredTickets.length} سجل
          </span>
        </div>

        {filteredTickets.length === 0 ? (
          <div className="p-10 text-center space-y-2.5">
            <p className="text-sm font-extrabold text-[#0F172A]">
              لا توجد تذاكر مطابقة لمعايير البحث
            </p>
            <p className="text-xs text-slate-500">
              جرّب تعديل الفلاتر المحددة أو إعادة ضبطها لعرض جميع البلاغات المتاحة.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
              >
                عرض جميع التذاكر
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto bg-slate-50/70 px-2.5 py-1.5">
              <table className="w-full text-right border-separate border-spacing-y-1.5 text-[11px]">
                <thead>
                  <tr className="text-slate-600">
                    <th className="py-1.5 px-2.5 font-bold whitespace-nowrap">#</th>
                    <th className="py-1.5 px-2.5 font-bold whitespace-nowrap">رقم التذكرة</th>
                    <th className="py-1.5 px-3 font-bold">الموضوع والجهاز</th>
                    <th className="py-1.5 px-2.5 font-bold whitespace-nowrap">الموظف</th>
                    <th className="py-1.5 px-2.5 font-bold whitespace-nowrap">الإدارة / الدائرة</th>
                    <th className="py-1.5 px-2.5 font-bold">المهندس / الفريق</th>
                    <th className="py-1.5 px-2.5 font-bold whitespace-nowrap">الأولوية</th>
                    <th className="py-1.5 px-2.5 font-bold whitespace-nowrap">الحالة</th>
                    <th className="py-1.5 px-2.5 font-bold whitespace-nowrap">التاريخ</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTickets.map((ticket, index) => {
                    const teamText = getTeamNamesDisplay(ticket);
                    return (
                      <tr
                        key={ticket.id}
                        className="bg-white hover:bg-sky-50/40 shadow-2xs transition-colors"
                      >
                        <td className="py-1.5 px-2.5 font-mono tabular-nums text-slate-400 leading-tight border-y border-r border-slate-200/80 rounded-r-xl">
                          {index + 1}
                        </td>
                        <td className="py-1.5 px-2.5 font-mono tabular-nums font-bold text-[#0F172A] whitespace-nowrap leading-tight border-y border-slate-200/80">
                          {ticket.ticket_number}
                        </td>
                        <td
                          className="py-1.5 px-3 max-w-[260px] leading-tight border-y border-slate-200/80"
                          title={
                            ticket.asset
                              ? `${ticket.subject} — ${ticket.asset.display_name} (${ticket.asset.asset_tag})`
                              : ticket.subject
                          }
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="font-bold text-[#0F172A] truncate">
                              {ticket.subject}
                            </span>
                            {ticket.asset && (
                              <span className="text-[10px] text-slate-400 font-mono truncate shrink-0 max-w-[110px]">
                                · {ticket.asset.asset_tag || ticket.asset.display_name}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-1.5 px-2.5 text-slate-700 font-medium whitespace-nowrap leading-tight border-y border-slate-200/80">
                          {ticket.requester?.full_name || 'غير محدد'}
                        </td>
                        <td className="py-1.5 px-2.5 text-slate-600 whitespace-nowrap leading-tight border-y border-slate-200/80">
                          {getEmployeeUnitName(
                            ticket.requester?.organizational_unit_id ||
                              ticket.asset?.organizational_unit_id
                          )}
                        </td>
                        <td
                          className="py-1.5 px-2.5 text-slate-700 max-w-[180px] leading-tight border-y border-slate-200/80"
                          title={teamText}
                        >
                          <span className="truncate block font-medium">{teamText}</span>
                        </td>
                        <td className="py-1.5 px-2.5 font-semibold text-slate-700 whitespace-nowrap leading-tight border-y border-slate-200/80">
                          {getPriorityLabel(ticket.priority)}
                        </td>
                        <td
                          className={`py-1.5 px-2.5 font-bold whitespace-nowrap leading-tight border-y border-slate-200/80 ${getStatusStyle(
                            ticket.status
                          )}`}
                        >
                          {getStatusLabel(ticket.status)}
                        </td>
                        <td className="py-1.5 px-2.5 font-mono tabular-nums text-slate-500 whitespace-nowrap leading-tight border-y border-l border-slate-200/80 rounded-l-xl">
                          {formatDateArabic(ticket.created_at)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="md:hidden p-2.5 space-y-2 bg-slate-50/70">
              {filteredTickets.map((ticket) => (
                <div
                  key={ticket.id}
                  className="bg-white rounded-xl border border-slate-200/80 px-3.5 py-2 space-y-1 shadow-2xs"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] leading-tight">
                    <span className="font-mono tabular-nums font-bold text-[#0F172A]">
                      {ticket.ticket_number}
                    </span>
                    <span className={`font-bold ${getStatusStyle(ticket.status)}`}>
                      {getStatusLabel(ticket.status)}
                    </span>
                  </div>
                  <div className="text-xs font-extrabold text-[#0F172A] truncate leading-snug">
                    {ticket.subject}
                  </div>
                  <div className="text-[10.5px] text-slate-600 flex items-center justify-between gap-2 leading-tight">
                    <span className="truncate">
                      {ticket.requester?.full_name || 'غير محدد'} ·{' '}
                      {getEmployeeUnitName(
                        ticket.requester?.organizational_unit_id ||
                          ticket.asset?.organizational_unit_id
                      )}
                    </span>
                    <span className="font-mono tabular-nums text-slate-400 shrink-0">
                      {formatDateArabic(ticket.created_at)}
                    </span>
                  </div>
                  <div className="text-[10.5px] text-slate-500 truncate leading-tight">
                    المهندس: {getTeamNamesDisplay(ticket)}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      <ReportFilterDialogShell
        isOpen={showFiltersDialog}
        title="تصفية تقرير التذاكر والبلاغات"
        subtitle="حدد المعايير المطلوبة لعرض التذاكر وتصديرها"
        matchedCount={draftMatchedCount}
        onClose={() => {
          setOpenDropdownKey(null);
          setShowFiltersDialog(false);
        }}
        onResetDraft={resetDraftFilters}
        onApply={applyDraftFilters}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <SmartFilterField
            id="dialog-filter-status"
            label="الحالة"
            icon={<Layers className="w-3.5 h-3.5 text-slate-400" />}
            value={draftStatus}
            onChange={setDraftStatus}
            options={STATUS_OPTIONS}
            isOpen={openDropdownKey === 'status'}
            onToggleOpen={() =>
              setOpenDropdownKey((prev) => (prev === 'status' ? null : 'status'))
            }
            onClose={() => setOpenDropdownKey(null)}
          />

          <SmartFilterField
            id="dialog-filter-engineer"
            label="المهندس"
            icon={<Wrench className="w-3.5 h-3.5 text-slate-400" />}
            value={draftEngineerId}
            onChange={setDraftEngineerId}
            options={engineerFilterOptions}
            isOpen={openDropdownKey === 'engineer'}
            onToggleOpen={() =>
              setOpenDropdownKey((prev) => (prev === 'engineer' ? null : 'engineer'))
            }
            onClose={() => setOpenDropdownKey(null)}
          />

          <SmartFilterField
            id="dialog-filter-employee"
            label="الموظف (صاحب البلاغ)"
            icon={<User className="w-3.5 h-3.5 text-slate-400" />}
            value={draftEmployeeId}
            onChange={setDraftEmployeeId}
            options={employeeFilterOptions}
            isOpen={openDropdownKey === 'employee'}
            onToggleOpen={() =>
              setOpenDropdownKey((prev) => (prev === 'employee' ? null : 'employee'))
            }
            onClose={() => setOpenDropdownKey(null)}
            dropUpOnMobile
          />

          <SmartFilterField
            id="dialog-filter-unit"
            label="الإدارة أو الدائرة"
            icon={<Building2 className="w-3.5 h-3.5 text-slate-400" />}
            value={draftUnitId}
            onChange={setDraftUnitId}
            options={orgUnitFilterOptions}
            isOpen={openDropdownKey === 'unit'}
            onToggleOpen={() =>
              setOpenDropdownKey((prev) => (prev === 'unit' ? null : 'unit'))
            }
            onClose={() => setOpenDropdownKey(null)}
            dropUpOnMobile
          />
        </div>

        <div className="pt-1 border-t border-slate-100">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="dialog-filter-from"
                  className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]"
                >
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>من تاريخ</span>
                </label>
                {draftDateFrom && (
                  <button
                    type="button"
                    onClick={() => setDraftDateFrom('')}
                    className="text-[10px] font-bold text-rose-600 hover:text-rose-700 cursor-pointer"
                  >
                    مسح
                  </button>
                )}
              </div>
              <input
                id="dialog-filter-from"
                type="date"
                value={draftDateFrom}
                onChange={(e) => setDraftDateFrom(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#4A90D9] focus:bg-white cursor-pointer"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="dialog-filter-to"
                  className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]"
                >
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>إلى تاريخ</span>
                </label>
                {draftDateTo && (
                  <button
                    type="button"
                    onClick={() => setDraftDateTo('')}
                    className="text-[10px] font-bold text-rose-600 hover:text-rose-700 cursor-pointer"
                  >
                    مسح
                  </button>
                )}
              </div>
              <input
                id="dialog-filter-to"
                type="date"
                value={draftDateTo}
                onChange={(e) => setDraftDateTo(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#4A90D9] focus:bg-white cursor-pointer"
              />
            </div>
          </div>
        </div>
      </ReportFilterDialogShell>

      <ReportPdfExportControl
        disabled={filteredTickets.length === 0}
        recordCount={filteredTickets.length}
        smartPdfFileName={smartPdfFileName}
        pdfPagesContainerRef={pdfPagesContainerRef}
        onStatusChange={setExportStatus}
      />

      <div
        ref={pdfPagesContainerRef}
        aria-hidden="true"
        className="fixed -left-[10000px] top-0 pointer-events-none select-none"
      >
        {paginatedTicketPages.map((pageRows, pageIdx) => (
          <div
            key={pageIdx}
            data-pdf-page="true"
            dir="rtl"
            className="w-[794px] h-[1123px] bg-white text-slate-900 p-8 flex flex-col justify-between font-sans"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b-2 border-slate-800">
                <div>
                  <p className="text-[11px] font-bold text-slate-600">
                    المحكمة العليا — الإدارة العامة لتقنية المعلومات
                  </p>
                  <h1 className="text-lg font-extrabold text-slate-900 mt-0.5">
                    تقرير التذاكر والبلاغات
                  </h1>
                </div>
                <div className="text-left text-[11px] text-slate-600 space-y-0.5">
                  <div>
                    تاريخ الإصدار:{' '}
                    <span className="font-mono font-bold text-slate-900">
                      {new Date().toLocaleDateString('ar-SA')}
                    </span>
                  </div>
                  <div>
                    أعدّه: <span className="font-bold text-slate-900">{currentExporterName}</span>
                  </div>
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="font-extrabold text-slate-800">معايير الاستعلام:</span>
                {activeFiltersSummary.length === 0 ? (
                  <span className="text-slate-600">كافة التذاكر والبلاغات (بدون فلاتر)</span>
                ) : (
                  activeFiltersSummary.map((f) => (
                    <span key={f.key} className="text-slate-700">
                      <span className="font-bold">{f.label}:</span> {f.value}
                    </span>
                  ))
                )}
              </div>

              {pageIdx === 0 && (
                <div className="grid grid-cols-4 gap-2 text-center text-[11px]">
                  <div className="p-2 rounded-lg border border-slate-200 bg-slate-50">
                    <span className="text-slate-500 block">إجمالي النتائج</span>
                    <span className="text-sm font-extrabold font-mono text-slate-900">
                      {reportStats.total}
                    </span>
                  </div>
                  <div className="p-2 rounded-lg border border-slate-200 bg-slate-50">
                    <span className="text-slate-500 block">مقدمة</span>
                    <span className="text-sm font-extrabold font-mono text-sky-700">
                      {reportStats.submitted}
                    </span>
                  </div>
                  <div className="p-2 rounded-lg border border-slate-200 bg-slate-50">
                    <span className="text-slate-500 block">قيد العمل</span>
                    <span className="text-sm font-extrabold font-mono text-blue-700">
                      {reportStats.inWork}
                    </span>
                  </div>
                  <div className="p-2 rounded-lg border border-slate-200 bg-slate-50">
                    <span className="text-slate-500 block">مكتملة</span>
                    <span className="text-sm font-extrabold font-mono text-emerald-700">
                      {reportStats.completed}
                    </span>
                  </div>
                </div>
              )}

              <table className="w-full text-right border-collapse text-[10px] border border-slate-300">
                <thead>
                  <tr className="bg-slate-800 text-white">
                    <th className="py-2 px-2 border border-slate-700">#</th>
                    <th className="py-2 px-2 border border-slate-700">رقم التذكرة</th>
                    <th className="py-2 px-2 border border-slate-700">الموضوع</th>
                    <th className="py-2 px-2 border border-slate-700">الموظف</th>
                    <th className="py-2 px-2 border border-slate-700">الإدارة / الدائرة</th>
                    <th className="py-2 px-2 border border-slate-700">المهندس / الفريق</th>
                    <th className="py-2 px-2 border border-slate-700">الحالة</th>
                    <th className="py-2 px-2 border border-slate-700">التاريخ</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((ticket, rowIdx) => {
                    const globalIdx = pageIdx * ROWS_PER_PAGE + rowIdx + 1;
                    return (
                      <tr key={ticket.id} className={rowIdx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                        <td className="py-2 px-2 border border-slate-200 font-mono">{globalIdx}</td>
                        <td className="py-2 px-2 border border-slate-200 font-mono font-bold whitespace-nowrap">
                          {ticket.ticket_number}
                        </td>
                        <td className="py-2 px-2 border border-slate-200 font-bold max-w-[160px]">
                          {ticket.subject}
                        </td>
                        <td className="py-2 px-2 border border-slate-200">
                          {ticket.requester?.full_name || 'غير محدد'}
                        </td>
                        <td className="py-2 px-2 border border-slate-200">
                          {getEmployeeUnitName(
                            ticket.requester?.organizational_unit_id ||
                              ticket.asset?.organizational_unit_id
                          )}
                        </td>
                        <td className="py-2 px-2 border border-slate-200">
                          {getTeamNamesDisplay(ticket)}
                        </td>
                        <td className="py-2 px-2 border border-slate-200 font-bold whitespace-nowrap">
                          {getStatusLabel(ticket.status)}
                        </td>
                        <td className="py-2 px-2 border border-slate-200 font-mono whitespace-nowrap">
                          {formatDateArabic(ticket.created_at)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-500">
              <span>نظام إدارة الأصول والدعم الفني — تقارير الصيانة</span>
              <span className="font-mono">
                صفحة {pageIdx + 1} من {paginatedTicketPages.length}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
