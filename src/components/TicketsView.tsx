import React, { useState, useEffect, useRef } from 'react';
import {
  Wrench,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  AlertCircle,
  RotateCcw,
  User,
  Package,
  Check,
  X,
  Send,
  History,
  AlertTriangle,
  Trash2,
  Edit3,
  UserCheck,
  Shield,
  Printer,
  Lock,
  XCircle,
  Monitor,
  Wifi,
  Laptop,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  Users,
  Eye,
  LayoutGrid,
  Table2,
  Tag,
  Archive,
  Activity,
  Inbox,
} from 'lucide-react';
import { db } from '../data/localDb';
import { MaintenanceTicket, TicketPriority } from '../types';
import { PrintablePartsRequestModal } from './PrintablePartsRequestModal';
import { useConfirm } from '../context/ConfirmContext';

const getCategoryMeta = (category?: string | null) => {
  const cat = category || '';
  if (cat.includes('شبك') || cat.includes('اتصال')) {
    return {
      name: 'شبكات واتصالات',
      textColor: 'text-cyan-700',
      softBg: 'bg-cyan-50 text-cyan-800 border-cyan-200',
      icon: Wifi,
    };
  }
  if (cat.includes('برمج') || cat.includes('نظم') || cat.includes('نظام')) {
    return {
      name: 'أنظمة وبرمجيات',
      textColor: 'text-violet-700',
      softBg: 'bg-violet-50 text-violet-800 border-violet-200',
      icon: Laptop,
    };
  }
  if (cat.includes('طابع') || cat.includes('ماسح') || cat.includes('مستلزم')) {
    return {
      name: 'طابعات ومستلزمات',
      textColor: 'text-amber-700',
      softBg: 'bg-amber-50 text-amber-800 border-amber-200',
      icon: Printer,
    };
  }
  return {
    name: category || 'أجهزة وطرفيات',
    textColor: 'text-sky-700',
    softBg: 'bg-sky-50 text-sky-800 border-sky-200',
    icon: Monitor,
  };
};

const getPriorityMeta = (priority?: string) => {
  switch (priority) {
    case 'critical':
      return {
        label: 'حرجة',
        textClass: 'text-rose-700',
        indicatorClass: 'bg-rose-600',
        surfaceClass: 'bg-rose-50 text-rose-800 border-rose-200',
      };
    case 'high':
      return {
        label: 'عالية',
        textClass: 'text-orange-700',
        indicatorClass: 'bg-orange-500',
        surfaceClass: 'bg-orange-50 text-orange-800 border-orange-200',
      };
    case 'medium':
      return {
        label: 'متوسطة',
        textClass: 'text-sky-700',
        indicatorClass: 'bg-sky-600',
        surfaceClass: 'bg-sky-50 text-sky-800 border-sky-200',
      };
    case 'low':
      return {
        label: 'منخفضة',
        textClass: 'text-slate-600',
        indicatorClass: 'bg-slate-400',
        surfaceClass: 'bg-slate-100 text-slate-700 border-slate-200',
      };
    default:
      return {
        label: priority || 'متوسطة',
        textClass: 'text-slate-600',
        indicatorClass: 'bg-slate-400',
        surfaceClass: 'bg-slate-100 text-slate-700 border-slate-200',
      };
  }
};

const getStatusMeta = (status: string, role?: string, rating?: number | null) => {
  switch (status) {
    case 'submitted':
      return { label: 'مقدمة', dot: 'bg-sky-600', textColor: 'text-sky-800' };
    case 'in_progress':
      return { label: 'قيد التنفيذ', dot: 'bg-blue-600', textColor: 'text-blue-800' };
    case 'awaiting_parts_approval':
      return { label: 'بانتظار القطع', dot: 'bg-amber-600', textColor: 'text-amber-800' };
    case 'parts_approved':
      return { label: 'اعتماد القطع', dot: 'bg-emerald-600', textColor: 'text-emerald-800' };
    case 'parts_partially_approved':
      return { label: 'قبول جزئي للقطع', dot: 'bg-indigo-600', textColor: 'text-indigo-800' };
    case 'parts_rejected':
      return { label: 'قطع معادة', dot: 'bg-rose-600', textColor: 'text-rose-800' };
    case 'completion_submitted':
      return { label: 'مراجعة الإنجاز', dot: 'bg-violet-600', textColor: 'text-violet-800' };
    case 'completed':
      return {
        label: role === 'system_admin' && rating != null ? `مكتمل (${rating}/10)` : 'مكتمل',
        dot: 'bg-emerald-600',
        textColor: 'text-emerald-800',
      };
    case 'returned_for_revision':
      return { label: 'معادة للمراجعة', dot: 'bg-orange-600', textColor: 'text-orange-800' };
    case 'cancelled':
      return { label: 'ملغاة', dot: 'bg-slate-500', textColor: 'text-slate-700' };
    default:
      return { label: status, dot: 'bg-slate-400', textColor: 'text-slate-700' };
  }
};

const formatTicketDate = (timestamp?: number | string) => {
  if (!timestamp) return '';
  const date = typeof timestamp === 'number' ? new Date(timestamp) : new Date(timestamp);
  if (isNaN(date.getTime())) return '';
  const now = new Date();
  const diffHours = (now.getTime() - date.getTime()) / (1000 * 60 * 60);
  if (diffHours < 1) return 'الآن';
  if (diffHours < 24) return `منذ ${Math.floor(diffHours)} س`;
  if (diffHours < 48) return 'أمس';
  return date.toLocaleDateString('ar-SA', { month: 'numeric', day: 'numeric' });
};

const LIFECYCLE_STEPS = [
  { key: 'submitted', label: 'تقديم البلاغ' },
  { key: 'in_progress', label: 'التنفيذ والصيانة' },
  { key: 'parts', label: 'قطع الغيار' },
  { key: 'completion_submitted', label: 'مراجعة الإنجاز' },
  { key: 'completed', label: 'مغلق ومكتمل' },
];

const getLifecycleStepIndex = (status: string): number => {
  switch (status) {
    case 'submitted':
      return 0;
    case 'in_progress':
    case 'returned_for_revision':
      return 1;
    case 'awaiting_parts_approval':
    case 'parts_approved':
    case 'parts_partially_approved':
    case 'parts_rejected':
      return 2;
    case 'completion_submitted':
      return 3;
    case 'completed':
      return 4;
    default:
      return 0;
  }
};

const getTicketProgressMeta = (
  ticket: MaintenanceTicket & { partRequests?: any[] },
  techCount: number
): { percent: number; unfilledWidthClass: string; textColorClass: string; stageLabel: string } => {
  const partReqs = ticket.partRequests || [];
  const hasApprovedParts = partReqs.some(
    (pr) => pr.status === 'approved' || pr.status === 'partially_approved'
  );
  const hasAnyActiveParts = partReqs.some((pr) => pr.status !== 'cancelled');
  const normalizedStatus = (ticket.status || 'submitted').trim().toLowerCase();

  switch (normalizedStatus) {
    case 'cancelled':
      return {
        percent: 0,
        unfilledWidthClass: 'w-full',
        textColorClass: 'text-slate-500',
        stageLabel: 'التذكرة ملغاة (0%)',
      };
    case 'completed':
      return {
        percent: 100,
        unfilledWidthClass: 'w-0',
        textColorClass: 'text-rose-700',
        stageLabel: 'تذكرة مكتملة (100%)',
      };
    case 'completion_submitted':
      return {
        percent: 92,
        unfilledWidthClass: 'w-[8%]',
        textColorClass: 'text-rose-700',
        stageLabel: 'مراجعة واعتماد الإنجاز (92%)',
      };
    case 'returned_for_revision':
      return {
        percent: 85,
        unfilledWidthClass: 'w-[15%]',
        textColorClass: 'text-orange-700',
        stageLabel: 'معادة للمراجعة قبل الإغلاق (85%)',
      };
    case 'parts_approved':
      return {
        percent: 80,
        unfilledWidthClass: 'w-[20%]',
        textColorClass: 'text-orange-700',
        stageLabel: 'تم اعتماد قطع الغيار (80%)',
      };
    case 'parts_partially_approved':
      return {
        percent: 75,
        unfilledWidthClass: 'w-[25%]',
        textColorClass: 'text-orange-700',
        stageLabel: 'اعتماد جزئي لقطع الغيار (75%)',
      };
    case 'awaiting_parts_approval':
      return {
        percent: 65,
        unfilledWidthClass: 'w-[35%]',
        textColorClass: 'text-amber-700',
        stageLabel: 'طلب قطع غيار بانتظار الاعتماد (65%)',
      };
    case 'parts_rejected':
      return {
        percent: 55,
        unfilledWidthClass: 'w-[45%]',
        textColorClass: 'text-amber-700',
        stageLabel: 'طلب قطع غيار معاد للمراجعة (55%)',
      };
    case 'in_progress':
      if (hasApprovedParts) {
        return {
          percent: 80,
          unfilledWidthClass: 'w-[20%]',
          textColorClass: 'text-orange-700',
          stageLabel: 'قيد التنفيذ بعد اعتماد القطع (80%)',
        };
      }
      if (hasAnyActiveParts) {
        return {
          percent: 65,
          unfilledWidthClass: 'w-[35%]',
          textColorClass: 'text-amber-700',
          stageLabel: 'قيد التنفيذ مع طلب قطع غيار (65%)',
        };
      }
      return {
        percent: 50,
        unfilledWidthClass: 'w-[50%]',
        textColorClass: 'text-amber-700',
        stageLabel: 'قيد التنفيذ والصيانة (50%)',
      };
    case 'submitted':
    default:
      if (techCount > 0) {
        return {
          percent: 35,
          unfilledWidthClass: 'w-[65%]',
          textColorClass: 'text-emerald-700',
          stageLabel: 'تم تعيين المهندس (35%)',
        };
      }
      if (hasApprovedParts) {
        return {
          percent: 25,
          unfilledWidthClass: 'w-[75%]',
          textColorClass: 'text-emerald-700',
          stageLabel: 'تم إنشاء التذكرة واعتماد قطع مسبقة (25%)',
        };
      }
      return {
        percent: 20,
        unfilledWidthClass: 'w-[80%]',
        textColorClass: 'text-emerald-700',
        stageLabel: 'بداية المسار — تم إنشاء التذكرة (20%)',
      };
  }
};

interface TicketsViewProps {
  onOpenNewTicketModal?: () => void;
}

export const TicketsView: React.FC<TicketsViewProps> = () => {
  const { confirmDialog } = useConfirm();
  const [dbRevision, setDbRevision] = useState(0);

  useEffect(() => {
    const unsub = db.subscribe(() => {
      setDbRevision((prev) => prev + 1);
    });
    return unsub;
  }, []);

  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterPriority, setFilterPriority] = useState<string>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [showFilterPanel, setShowFilterPanel] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTicket, setSelectedTicket] = useState<
    | (MaintenanceTicket & {
        requester?: any;
        technician?: any;
        technicians?: any[];
        asset?: any;
        partRequests?: any[];
      })
    | null
  >(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingTicket, setEditingTicket] = useState<MaintenanceTicket | null>(null);

  // Edit ticket form state
  const [editSubject, setEditSubject] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editPriority, setEditPriority] = useState<TicketPriority>('medium');
  const [editCategory, setEditCategory] = useState('أجهزة وطرفيات');
  const [editAssetId, setEditAssetId] = useState('');
  const [editTechnicianId, setEditTechnicianId] = useState('');
  const [editTechnicianIds, setEditTechnicianIds] = useState<string[]>([]);
  const [showEditTeamMembers, setShowEditTeamMembers] = useState(false);

  // Transition form state
  const [actionComment, setActionComment] = useState('');
  const [completionRating, setCompletionRating] = useState<number>(10);
  const [returnReason, setReturnReason] = useState('');
  const [requestPartItem, setRequestPartItem] = useState('');
  const [requestPartQty, setRequestPartQty] = useState(1);
  const [partLines, setPartLines] = useState<{ itemId: string; requestedQty: number }[]>([]);
  const [pendingEditLines, setPendingEditLines] = useState<{ itemId: string; requestedQty: number }[]>([]);
  const [pendingAddItem, setPendingAddItem] = useState<string>('');
  const [pendingAddQty, setPendingAddQty] = useState<number>(1);
  const [adminApprovalLines, setAdminApprovalLines] = useState<Record<string, number>>({});
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Printable A4 modal state
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [printHighlightLines, setPrintHighlightLines] = useState<{ itemId: string; requestedQty: number }[]>([]);

  // New Ticket form state
  const [newSubject, setNewSubject] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newPriority, setNewPriority] = useState<TicketPriority>('medium');
  const [newCategory, setNewCategory] = useState('أجهزة وطرفيات');
  const [newAssetId, setNewAssetId] = useState('');
  const [engineerScope, setEngineerScope] = useState<'all_scope' | 'my_assigned' | 'unassigned'>('all_scope');
  const [ticketOwnerId, setTicketOwnerId] = useState<string>('');
  const [createError, setCreateError] = useState<string | null>(null);
  const [ownerSearchQuery, setOwnerSearchQuery] = useState('');
  const [ownerDropdownOpen, setOwnerDropdownOpen] = useState(false);
  const ownerDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (ownerDropdownRef.current && !ownerDropdownRef.current.contains(event.target as Node)) {
        setOwnerDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);
  const [assignSearchOpen, setAssignSearchOpen] = useState(false);
  const [assignSearchQuery, setAssignSearchQuery] = useState('');
  const [isTeamAssignMode, setIsTeamAssignMode] = useState(false);
  const [draftTeamIds, setDraftTeamIds] = useState<string[]>([]);
  const [editTechSearch, setEditTechSearch] = useState('');

  const currentUser = db.getCurrentUser();
  const tickets = db.getTickets();
  const assets = db.getAssets();
  const employees = db.getEmployees();
  const orgUnits = db.getOrgUnits();
  const inventoryItems = db.getInventoryItems();

  const userRole = currentUser?.role || 'system_admin';
  const myEmpId = currentUser?.employee_id || '';
  const myUserId = currentUser?.id || '';
  const currentUserEmployee = employees.find(
    (e) =>
      e.id === myEmpId ||
      e.id === myUserId ||
      e.user?.id === myUserId ||
      (myEmpId && e.user?.employee_id === myEmpId)
  );

  const ROLE_TITLES_SET = new Set([
    'system_admin',
    'network_engineer',
    'support_engineer',
    'specialist_employee',
    'approval_authority',
    'مدير النظام (المشرف العام)',
    'مدير النظام (المشرف)',
    'مدير النظام',
    'مهندس شبكات',
    'مهندس دعم فني',
    'أخصائي مستفيد',
    'سلطة الاعتماد والموافقة',
  ]);
  const roleMatchedEmployee = !currentUserEmployee
    ? employees.find((e) => e.user?.role === userRole && !ROLE_TITLES_SET.has((e.full_name || '').trim()))
    : undefined;
  const actualReporterDisplayName =
    currentUserEmployee?.full_name ||
    (currentUser?.employee?.full_name && !ROLE_TITLES_SET.has(currentUser.employee.full_name.trim())
      ? currentUser.employee.full_name
      : undefined) ||
    roleMatchedEmployee?.full_name ||
    currentUser?.employee?.full_name ||
    'المستخدم الحالي';

  const isEngineerOrTechnician = (emp: any): boolean => {
    const role = emp.user?.role;
    if (role === 'network_engineer' || role === 'support_engineer') return true;
    const pos = emp.position?.name?.toLowerCase() || '';
    if (pos.includes('مهندس') || pos.includes('فني') || pos.includes('صيانة') || pos.includes('دعم')) return true;
    return false;
  };

  const qualifiedEngineers = employees.filter(isEngineerOrTechnician);

  useEffect(() => {
    if (showCreateModal) {
      setCreateError(null);
      if (userRole === 'specialist_employee') {
        setTicketOwnerId(currentUserEmployee?.id || myEmpId || employees[0]?.id || '');
      } else {
        const hasValidOwner = employees.some((e) => e.id === ticketOwnerId);
        if (!hasValidOwner) {
          setTicketOwnerId(currentUserEmployee?.id || employees[0]?.id || '');
        }
      }
    }
  }, [showCreateModal, userRole, myEmpId, currentUserEmployee?.id]);

  const selectedOwner =
    employees.find((e) => e.id === ticketOwnerId) ||
    (userRole === 'specialist_employee' ? currentUserEmployee : employees[0]) ||
    currentUserEmployee;
  const ownerUnitId = selectedOwner?.organizational_unit_id || '';
  const ownerUnit = orgUnits.find((u) => u.id === ownerUnitId);

  const ownerRelatedUnitIds = new Set<string>();
  if (ownerUnitId) {
    ownerRelatedUnitIds.add(ownerUnitId);
    let added = true;
    while (added) {
      added = false;
      for (const u of orgUnits) {
        if (!ownerRelatedUnitIds.has(u.id) && u.parent_unit_id && ownerRelatedUnitIds.has(u.parent_unit_id)) {
          ownerRelatedUnitIds.add(u.id);
          added = true;
        }
      }
    }
  }

  const availableAssetsForOwner = selectedOwner
    ? assets.filter((asset) => {
        if (asset.assigned_employee_id === selectedOwner.id) return true;
        if (ownerRelatedUnitIds.size > 0 && asset.organizational_unit_id && ownerRelatedUnitIds.has(asset.organizational_unit_id)) {
          return true;
        }
        if (ownerRelatedUnitIds.size > 0 && asset.assigned_employee_id) {
          const assignedColleague = employees.find((e) => e.id === asset.assigned_employee_id);
          if (assignedColleague?.organizational_unit_id && ownerRelatedUnitIds.has(assignedColleague.organizational_unit_id)) {
            return true;
          }
        }
        return false;
      })
    : [];

  const canUserEditTicket = (t: MaintenanceTicket | null): boolean => {
    if (!t || t.status === 'completed') return false;
    if (userRole === 'network_engineer' || userRole === 'support_engineer') {
      return false;
    }
    if (userRole === 'system_admin') return true;
    if (userRole === 'specialist_employee') {
      const isMine = t.requester_employee_id === myEmpId || t.requester_employee_id === myUserId;
      return isMine && !t.assigned_technician_id && t.status === 'submitted';
    }
    return false;
  };

  const isCurrentEmployeeId = (empId?: string | null): boolean => {
    if (!empId) return false;
    if (empId === myEmpId || empId === myUserId) return true;
    if (currentUser?.employee_id && empId === currentUser.employee_id) return true;
    return employees.some(
      (emp) =>
        emp.id === empId &&
        (emp.id === myEmpId || emp.id === myUserId || emp.user?.id === myUserId)
    );
  };

  const getTicketTechIdsList = (t: MaintenanceTicket): string[] => {
    if (Array.isArray(t.assigned_technician_ids)) {
      return t.assigned_technician_ids.filter(Boolean);
    }
    return t.assigned_technician_id ? [t.assigned_technician_id] : [];
  };

  const isUserInTicketTeam = (t: MaintenanceTicket): boolean => {
    return getTicketTechIdsList(t).some((id) => isCurrentEmployeeId(id));
  };

  const isUserTicketLeader = (t: MaintenanceTicket): boolean => {
    const ids = getTicketTechIdsList(t);
    return ids.length > 0 && isCurrentEmployeeId(ids[0]);
  };

  const isAssignedTechnician = Boolean(
    (userRole === 'network_engineer' || userRole === 'support_engineer') &&
      selectedTicket &&
      isUserTicketLeader(selectedTicket)
  );

  const isTeamMemberReadOnly = Boolean(
    (userRole === 'network_engineer' || userRole === 'support_engineer') &&
      selectedTicket &&
      isUserInTicketTeam(selectedTicket) &&
      !isUserTicketLeader(selectedTicket)
  );

  useEffect(() => {
    if (selectedTicket) {
      const fresh = db.getTicketById(selectedTicket.id);
      if (fresh) {
        setSelectedTicket(fresh);
      }
    }
  }, [dbRevision]);

  useEffect(() => {
    if (selectedTicket && selectedTicket.status === 'awaiting_parts_approval') {
      const initialQtys: Record<string, number> = {};
      const pendingLinesInit: { itemId: string; requestedQty: number }[] = [];
      const pendingReq = selectedTicket.partRequests?.find((pr: any) => pr.status === 'pending');
      pendingReq?.lines?.forEach((line: any) => {
        initialQtys[line.inventory_item_id] = line.quantity_approved ?? line.quantity_requested;
        pendingLinesInit.push({
          itemId: line.inventory_item_id,
          requestedQty: line.quantity_requested,
        });
      });
      setAdminApprovalLines(initialQtys);
      setPendingEditLines(pendingLinesInit);
      setPendingAddItem('');
      setPendingAddQty(1);
    } else {
      setPendingEditLines([]);
    }
  }, [selectedTicket?.id, selectedTicket?.status, dbRevision]);

  const scopedTickets = tickets.filter((t) => {
    if (userRole === 'network_engineer' || userRole === 'support_engineer') {
      const techIds = getTicketTechIdsList(t);
      const isUnassigned = techIds.length === 0;
      const isAssignedToMe = isUserInTicketTeam(t);
      if (!isUnassigned && !isAssignedToMe) return false;
      if (engineerScope === 'my_assigned' && !isAssignedToMe) return false;
      if (engineerScope === 'unassigned' && !isUnassigned) return false;
    } else if (userRole === 'specialist_employee') {
      const isMine = t.requester_employee_id === myEmpId || t.requester_employee_id === myUserId;
      if (!isMine) return false;
    }
    return true;
  });

  const filteredTickets = scopedTickets.filter((t) => {
    if (filterStatus === 'completed') {
      if (t.status !== 'completed') return false;
    } else if (filterStatus === 'vacant') {
      if (t.status === 'completed' || t.status === 'cancelled' || getTicketTechIdsList(t).length > 0) {
        return false;
      }
    } else if (filterStatus === 'active_work') {
      if (!['in_progress', 'awaiting_parts_approval', 'parts_approved', 'parts_partially_approved', 'parts_rejected', 'completion_submitted', 'returned_for_revision'].includes(t.status)) {
        return false;
      }
    } else {
      if (t.status === 'completed') return false;
      if (filterStatus !== 'all' && t.status !== filterStatus) return false;
    }

    if (filterCategory !== 'all' && t.issue_category !== filterCategory) return false;
    if (filterPriority !== 'all' && t.priority !== filterPriority) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchNum = t.ticket_number.toLowerCase().includes(q);
      const matchSubj = t.subject.toLowerCase().includes(q);
      const matchReq = t.requester?.full_name?.toLowerCase().includes(q);
      const matchTech = t.technician?.full_name?.toLowerCase().includes(q);
      const matchAsset = t.asset?.asset_tag?.toLowerCase().includes(q) || t.asset?.display_name?.toLowerCase().includes(q);
      if (!matchNum && !matchSubj && !matchReq && !matchTech && !matchAsset) return false;
    }
    return true;
  });

  const summaryMetrics = {
    active: scopedTickets.filter((t) => t.status !== 'completed' && t.status !== 'cancelled').length,
    vacant: scopedTickets.filter(
      (t) => t.status !== 'completed' && t.status !== 'cancelled' && getTicketTechIdsList(t).length === 0
    ).length,
    inWork: scopedTickets.filter((t) =>
      ['in_progress', 'awaiting_parts_approval', 'parts_approved', 'parts_partially_approved', 'parts_rejected', 'completion_submitted', 'returned_for_revision'].includes(t.status)
    ).length,
    completed: scopedTickets.filter((t) => t.status === 'completed').length,
  };

  const handleCreateTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubject.trim()) return;
    setCreateError(null);

    try {
      const chosenAsset = assets.find((a) => a.id === newAssetId);
      const colleague = employees.find((e) => e.id === chosenAsset?.assigned_employee_id);

      const effectiveRequesterId =
        userRole === 'specialist_employee' && colleague && colleague.id !== selectedOwner?.id
          ? colleague.id
          : selectedOwner?.id || ticketOwnerId || myEmpId || employees[0]?.id || 'emp-001';

      const isEngineerCreator =
        userRole === 'network_engineer' || userRole === 'support_engineer';
      const autoAssignedTechId = isEngineerCreator
        ? currentUserEmployee?.id || myEmpId || myUserId || null
        : null;

      db.saveTicket({
        subject: newSubject.trim(),
        description: newDescription.trim(),
        priority: newPriority,
        issue_category: newCategory,
        asset_id: newAssetId || null,
        requester_employee_id: effectiveRequesterId,
        actual_reporter_name: actualReporterDisplayName,
        assigned_technician_id: autoAssignedTechId,
        assigned_technician_ids: autoAssignedTechId ? [autoAssignedTechId] : [],
      });
      setShowCreateModal(false);
      setNewSubject('');
      setNewDescription('');
      setNewAssetId('');
      setOwnerSearchQuery('');
      setOwnerDropdownOpen(false);
      setCreateError(null);
    } catch (err: any) {
      setCreateError(err.message || 'خطأ أثناء إنشاء التذكرة');
    }
  };

  const openEditTicketModal = (t: MaintenanceTicket) => {
    const existingIds = getTicketTechIdsList(t);
    setEditingTicket(t);
    setEditSubject(t.subject);
    setEditDescription(t.description || '');
    setEditPriority(t.priority);
    setEditCategory(t.issue_category || 'أجهزة وطرفيات');
    setEditAssetId(t.asset_id || '');
    setEditTechnicianId(existingIds[0] || '');
    setEditTechnicianIds(existingIds);
    setShowEditTeamMembers(existingIds.length > 1);
  };

  const handleAssignEngineer = (techIdOrIds: string | string[] | null) => {
    if (!selectedTicket) return;
    const ids = Array.isArray(techIdOrIds)
      ? techIdOrIds.filter(Boolean)
      : techIdOrIds
      ? [techIdOrIds]
      : [];
    const leaderTech = ids[0] ? employees.find((e) => e.id === ids[0]) : null;
    const isUnassign = ids.length === 0;

    const executeAssign = () => {
      setActionError(null);
      setActionSuccess(null);
      try {
        const updated = db.assignTicket(selectedTicket.id, techIdOrIds);
        setSelectedTicket(updated);
        if (ids.length > 1 && leaderTech) {
          setActionSuccess(
            `تم تعيين فريق من ${ids.length} مهندسين (قائد الفريق: ${leaderTech.full_name}) مع بقاء الحالة (مقدمة) لحين قبول القائد!`
          );
        } else if (leaderTech) {
          setActionSuccess(
            `تم تعيين المهندس (${leaderTech.full_name}) للتذكرة مع بقاء الحالة (مقدمة) لحين قبول المهندس!`
          );
        } else {
          setActionSuccess('تم إلغاء التعيين وإعادة حالة التذكرة إلى (مقدمة) مع إلغاء أي طلبات قطع غير معتمدة!');
        }
        setTimeout(() => setActionSuccess(null), 4000);
      } catch (err: any) {
        setActionError(err.message || 'حدث خطأ أثناء تعيين المهندس');
      }
    };

    confirmDialog({
      title: isUnassign ? 'تأكيد إلغاء التعيين' : 'تأكيد تعيين المهندس',
      message: isUnassign
        ? `هل أنت متأكد من إلغاء تعيين المهندس/الفريق للتذكرة (${selectedTicket.ticket_number}) وإعادة حالتها إلى "مقدمة"؟`
        : ids.length > 1 && leaderTech
        ? `هل أنت متأكد من تعيين فريق من ${ids.length} مهندسين (القائد: ${leaderTech.full_name}) للتذكرة (${selectedTicket.ticket_number})؟`
        : `هل أنت متأكد من تعيين المهندس (${leaderTech?.full_name || ''}) للتذكرة (${selectedTicket.ticket_number})؟`,
      confirmText: isUnassign ? 'نعم، إلغاء التعيين' : 'نعم، تأكيد التعيين',
      variant: isUnassign ? 'danger' : 'info',
      onConfirm: executeAssign,
    });
  };

  const handleUpdateTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTicket || !editSubject.trim()) return;

    const finalIds = editTechnicianId
      ? userRole === 'system_admin'
        ? [editTechnicianId, ...editTechnicianIds.filter((id) => id && id !== editTechnicianId)]
        : [editTechnicianId]
      : [];

    confirmDialog({
      title: 'تأكيد تعديل التذكرة',
      message: `هل أنت متأكد من حفظ التعديلات على التذكرة (${editingTicket.ticket_number})؟`,
      confirmText: 'نعم، حفظ التعديلات',
      variant: 'warning',
      onConfirm: () => {
        try {
          const updated = db.saveTicket({
            id: editingTicket.id,
            subject: editSubject.trim(),
            description: editDescription.trim(),
            priority: editPriority,
            issue_category: editCategory,
            asset_id: editAssetId || null,
            assigned_technician_id: finalIds[0] || null,
            assigned_technician_ids: finalIds,
          });

          const fresh = db.getTicketById(updated.id);
          if (fresh) {
            if (selectedTicket && selectedTicket.id === fresh.id) {
              setSelectedTicket(fresh);
            }
          }
          setEditingTicket(null);
          setActionSuccess('تم حفظ وتحديث بيانات البلاغ بنجاح!');
          setTimeout(() => setActionSuccess(null), 3000);
        } catch (err: any) {
          setActionError(err.message || 'خطأ أثناء تعديل التذكرة');
        }
      },
    });
  };

  const handleDeleteTicket = (id: string) => {
    confirmDialog({
      title: 'تأكيد حذف التذكرة',
      message: 'هل أنت متأكد من حذف هذه التذكرة نهائياً؟',
      onConfirm: () => {
        try {
          db.deleteTicket(id);
          if (selectedTicket && selectedTicket.id === id) {
            setSelectedTicket(null);
          }
        } catch (err: any) {
          console.error('Error deleting ticket:', err);
        }
      },
    });
  };

  const handleTransition = (
    action:
      | 'accept'
      | 'request_parts'
      | 'approve_parts'
      | 'partial_approve_parts'
      | 'reject_parts'
      | 'submit_completion'
      | 'approve_completion'
      | 'return_for_revision'
      | 'cancel'
      | 'resubmit',
    overridePartLines?: { itemId: string; requestedQty: number }[],
    onAfterSuccess?: () => void
  ) => {
    if (!selectedTicket) return;
    const effectivePartLines = overridePartLines ?? partLines;

    const executeTransition = () => {
      setActionError(null);
      setActionSuccess(null);
      try {
        db.transitionTicket(selectedTicket.id, action, {
          comment: actionComment,
          rating: completionRating,
          returnReason: returnReason,
          completionSummary: actionComment,
          partLines: effectivePartLines.length > 0 ? effectivePartLines : undefined,
        });
        const fresh = db.getTicketById(selectedTicket.id);
        if (fresh) {
          setSelectedTicket(fresh);
        }
        setActionSuccess('تم تحديث حالة التذكرة وحفظها بنجاح!');
        setActionComment('');
        setReturnReason('');
        setPartLines([]);
        onAfterSuccess?.();
        setTimeout(() => setActionSuccess(null), 3000);
      } catch (err: any) {
        setActionError(err.message || 'حدث خطأ أثناء تغيير الحالة');
      }
    };

    const confirmMeta: Record<
      string,
      { title: string; message: string; confirmText: string; variant: 'info' | 'success' | 'warning' | 'danger' }
    > = {
      accept: {
        title: 'تأكيد استلام ومباشرة البلاغ',
        message: `هل تريد قبول التذكرة (${selectedTicket.ticket_number}) والبدء في تنفيذها؟`,
        confirmText: 'نعم، بدء التنفيذ',
        variant: 'info',
      },
      request_parts: {
        title: 'تأكيد إرسال طلب قطع الغيار',
        message: `هل أنت متأكد من إرسال طلب قطع الغيار للتذكرة (${selectedTicket.ticket_number}) للاعتماد؟`,
        confirmText: 'نعم، إرسال الطلب',
        variant: 'info',
      },
      submit_completion: {
        title: 'تأكيد رفع تقرير الإنجاز',
        message: `هل أنت متأكد من إنهاء العمل ورفع تقرير الإنجاز للتذكرة (${selectedTicket.ticket_number}) للمراجعة والاعتماد؟`,
        confirmText: 'نعم، رفع الإنجاز',
        variant: 'success',
      },
      approve_completion: {
        title: 'تأكيد اعتماد الإنجاز وإغلاق البلاغ',
        message: `هل أنت متأكد من اعتماد إنجاز التذكرة (${selectedTicket.ticket_number}) بتقييم (${completionRating}/10) وإغلاقها نهائياً؟`,
        confirmText: 'نعم، اعتماد وإغلاق',
        variant: 'success',
      },
      return_for_revision: {
        title: 'تأكيد إعادة التذكرة للمراجعة',
        message: `هل أنت متأكد من إعادة التذكرة (${selectedTicket.ticket_number}) للمهندس لاستكمال الملاحظات؟`,
        confirmText: 'نعم، إعادة للمراجعة',
        variant: 'warning',
      },
      resubmit: {
        title: 'تأكيد استئناف العمل',
        message: `هل تريد استئناف العمل على التذكرة (${selectedTicket.ticket_number}) بعد معالجة الملاحظات؟`,
        confirmText: 'نعم، استئناف العمل',
        variant: 'info',
      },
    };

    if (confirmMeta[action]) {
      confirmDialog({
        ...confirmMeta[action],
        onConfirm: executeTransition,
      });
      return;
    }

    executeTransition();
  };

  const handleAdminApproveParts = () => {
    if (!selectedTicket) return;
    setActionError(null);
    setActionSuccess(null);

    const pendingReq = selectedTicket.partRequests?.find((pr: any) => pr.status === 'pending');
    if (!pendingReq || !pendingReq.lines || pendingReq.lines.length === 0) {
      setActionError('لا يوجد طلب قطع غيار معلق لهذه التذكرة');
      return;
    }

    const payloadLines = pendingReq.lines.map((line: any) => {
      const val = adminApprovalLines[line.inventory_item_id];
      const approvedQty = val !== undefined ? Math.max(0, Number(val)) : line.quantity_requested;
      return {
        itemId: line.inventory_item_id,
        requestedQty: line.quantity_requested,
        approvedQty: approvedQty,
      };
    });

    const isPartial = payloadLines.some((l: any) => l.approvedQty < l.requestedQty);
    const action = isPartial ? 'partial_approve_parts' : 'approve_parts';

    confirmDialog({
      title: isPartial ? 'تأكيد الاعتماد الجزئي للقطع' : 'تأكيد اعتماد صرف قطع الغيار',
      message: isPartial
        ? `سيتم اعتماد الصرف الجزئي للكميات المحددة وحجزها للتذكرة (${selectedTicket.ticket_number}). هل تريد المتابعة؟`
        : `سيتم اعتماد كامل قطع الغيار المطلوبة وحجزها للتذكرة (${selectedTicket.ticket_number}). هل تريد المتابعة؟`,
      confirmText: 'نعم، اعتماد الصرف',
      variant: 'success',
      onConfirm: () => {
        try {
          db.transitionTicket(selectedTicket.id, action, {
            comment: actionComment.trim() || (isPartial ? 'تم القبول الجزئي لكميات قطع الغيار المحددة' : 'تم اعتماد كامل قطع الغيار'),
            partLines: payloadLines,
          });

          const fresh = db.getTicketById(selectedTicket.id);
          if (fresh) setSelectedTicket(fresh);

          setActionSuccess(isPartial ? 'تم اعتماد الصرف الجزئي وحجز القطع بنجاح!' : 'تم اعتماد كامل قطع الغيار وحجزها بنجاح!');
          setActionComment('');
          setTimeout(() => setActionSuccess(null), 3500);
        } catch (err: any) {
          setActionError(err.message || 'خطأ أثناء اعتماد قطع الغيار');
        }
      },
    });
  };

  const handleAdminRejectParts = () => {
    if (!selectedTicket) return;
    setActionError(null);
    setActionSuccess(null);

    const reason = returnReason.trim() || actionComment.trim();
    if (!reason) {
      setActionError('يرجى تدوين سبب إرجاع أو رفض الطلب للمهندس في حقل الملاحظات أدناه قبل الإرجاع');
      return;
    }

    confirmDialog({
      title: 'تأكيد إرجاع طلب قطع الغيار',
      message: `هل أنت متأكد من رفض/إرجاع طلب قطع الغيار للتذكرة (${selectedTicket.ticket_number}) للمهندس؟\nالسبب: ${reason}`,
      confirmText: 'نعم، إرجاع الطلب',
      variant: 'warning',
      onConfirm: () => {
        try {
          db.transitionTicket(selectedTicket.id, 'reject_parts', {
            returnReason: reason,
            comment: reason,
          });

          const fresh = db.getTicketById(selectedTicket.id);
          if (fresh) setSelectedTicket(fresh);

          setActionSuccess('تم إرجاع طلب قطع الغيار للمهندس للمراجعة والتعديل بنجاح!');
          setReturnReason('');
          setActionComment('');
          setTimeout(() => setActionSuccess(null), 3500);
        } catch (err: any) {
          setActionError(err.message || 'خطأ أثناء إرجاع طلب قطع الغيار');
        }
      },
    });
  };

  const ticketHistory = selectedTicket ? db.getTicketHistories(selectedTicket.id) : [];

  const getStatusCount = (statusId: string) => {
    return scopedTickets.filter((t) => {
      if (statusId === 'all') return t.status !== 'completed';
      return t.status === statusId;
    }).length;
  };

  const activeFiltersCount =
    (filterStatus !== 'all' ? 1 : 0) +
    (filterPriority !== 'all' ? 1 : 0) +
    (filterCategory !== 'all' ? 1 : 0);

  const openTicketDetails = (ticket: any) => {
    setSelectedTicket(ticket);
    setAssignSearchOpen(false);
    setIsTeamAssignMode(false);
    setDraftTeamIds([]);
    setActionError(null);
    setActionSuccess(null);
  };

  return (
    <div className="space-y-4 sm:space-y-5 pb-36 sm:pb-28 relative">
      {/* ===================================================================== */}
      {/* ENTERPRISE PAGE HEADER (1 Dominant Action + Clean Hierarchy)          */}
      {/* ===================================================================== */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F172A] tracking-tight">
            تذاكر وبلاغات الصيانة
          </h2>
          <p className="text-xs sm:text-sm text-[#475569]">
            إدارة ومتابعة طلبات الصيانة، فحص الأجهزة، وتعيين فرق المهندسين
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
          {/* Desktop View Mode Toggle */}
          <div className="hidden md:flex items-center bg-white/90 border border-slate-200 rounded-xl p-1 shadow-2xs">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'cards'
                  ? 'bg-[#0F172A] text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
              title="عرض البطاقات"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>بطاقات</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'table'
                  ? 'bg-[#0F172A] text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
              title="عرض الجدول المتقدم"
            >
              <Table2 className="w-3.5 h-3.5" />
              <span>جدول</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="hidden sm:inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#4A90D9] hover:bg-[#3A7BC8] text-white text-xs sm:text-sm font-bold shadow-sm transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A90D9] focus-visible:ring-offset-2"
          >
            <Plus className="w-4 h-4" />
            <span>تقديم بلاغ جديد</span>
          </button>
        </div>
      </header>

      {/* ===================================================================== */}
      {/* 4-COLUMN INTERACTIVE KPI SUMMARY STRIP (Single-Elevation, Tabular)    */}
      {/* ===================================================================== */}
      <section aria-label="ملخص البلاغات" className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => setFilterStatus('all')}
          className={`text-right p-3.5 sm:p-4 rounded-2xl bg-white/95 border transition-all duration-150 cursor-pointer flex items-center justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A90D9] ${
            filterStatus === 'all'
              ? 'border-[#4A90D9] ring-1 ring-[#4A90D9]/30 shadow-sm'
              : 'border-slate-200/90 hover:border-slate-300'
          }`}
        >
          <div className="min-w-0">
            <span className="text-[11px] sm:text-xs font-semibold text-slate-600 block truncate">
              البلاغات النشطة
            </span>
            <span className="text-xl sm:text-2xl font-extrabold text-[#0F172A] font-mono tabular-nums mt-0.5 block">
              {summaryMetrics.active}
            </span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-sky-50 border border-sky-200/80 text-sky-700 flex items-center justify-center shrink-0">
            <Inbox className="w-4 h-4" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setFilterStatus(filterStatus === 'vacant' ? 'all' : 'vacant')}
          className={`text-right p-3.5 sm:p-4 rounded-2xl bg-white/95 border transition-all duration-150 cursor-pointer flex items-center justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A90D9] ${
            filterStatus === 'vacant'
              ? 'border-amber-500 ring-1 ring-amber-500/30 shadow-sm'
              : 'border-slate-200/90 hover:border-slate-300'
          }`}
        >
          <div className="min-w-0">
            <span className="text-[11px] sm:text-xs font-semibold text-slate-600 block truncate">
              شاغرة (بانتظار التعيين)
            </span>
            <span className={`text-xl sm:text-2xl font-extrabold font-mono tabular-nums mt-0.5 block ${summaryMetrics.vacant > 0 ? 'text-amber-700' : 'text-[#0F172A]'}`}>
              {summaryMetrics.vacant}
            </span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200/80 text-amber-700 flex items-center justify-center shrink-0">
            <Clock className="w-4 h-4" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setFilterStatus(filterStatus === 'active_work' ? 'all' : 'active_work')}
          className={`text-right p-3.5 sm:p-4 rounded-2xl bg-white/95 border transition-all duration-150 cursor-pointer flex items-center justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A90D9] ${
            filterStatus === 'active_work'
              ? 'border-blue-600 ring-1 ring-blue-600/30 shadow-sm'
              : 'border-slate-200/90 hover:border-slate-300'
          }`}
        >
          <div className="min-w-0">
            <span className="text-[11px] sm:text-xs font-semibold text-slate-600 block truncate">
              قيد التنفيذ والمتابعة
            </span>
            <span className="text-xl sm:text-2xl font-extrabold text-blue-700 font-mono tabular-nums mt-0.5 block">
              {summaryMetrics.inWork}
            </span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-200/80 text-blue-700 flex items-center justify-center shrink-0">
            <Activity className="w-4 h-4" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setFilterStatus(filterStatus === 'completed' ? 'all' : 'completed')}
          className={`text-right p-3.5 sm:p-4 rounded-2xl bg-white/95 border transition-all duration-150 cursor-pointer flex items-center justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A90D9] ${
            filterStatus === 'completed'
              ? 'border-emerald-600 ring-1 ring-emerald-600/30 shadow-sm'
              : 'border-slate-200/90 hover:border-slate-300'
          }`}
        >
          <div className="min-w-0">
            <span className="text-[11px] sm:text-xs font-semibold text-slate-600 block truncate">
              الأرشيف المكتمل
            </span>
            <span className="text-xl sm:text-2xl font-extrabold text-emerald-700 font-mono tabular-nums mt-0.5 block">
              {summaryMetrics.completed}
            </span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200/80 text-emerald-700 flex items-center justify-center shrink-0">
            <Archive className="w-4 h-4" />
          </div>
        </button>
      </section>

      {/* ===================================================================== */}
      {/* ROLE-SPECIFIC SCOPE BAR (Clean, Static, Zero Pulsing Dots)            */}
      {/* ===================================================================== */}
      {(userRole === 'network_engineer' || userRole === 'support_engineer') && (
        <div className="p-3 sm:px-4 sm:py-3 rounded-2xl bg-white/95 border border-slate-200/90 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            <Wrench className="w-4 h-4 text-[#4A90D9] shrink-0" />
            <span>نطاق المهندس: البلاغات غير الموزعة (الشاغرة) والبلاغات المقيدة عليك أو ضمن فريقك</span>
          </div>

          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl w-full sm:w-auto overflow-x-auto">
            {[
              { id: 'all_scope', label: 'الكل بنطاقي' },
              { id: 'my_assigned', label: 'المقيدة علي' },
              { id: 'unassigned', label: 'الشاغرة فقط' },
            ].map((scope) => (
              <button
                key={scope.id}
                type="button"
                onClick={() => setEngineerScope(scope.id as any)}
                className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg text-xs font-bold transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                  engineerScope === scope.id
                    ? 'bg-white text-[#0F172A] shadow-2xs'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                {scope.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {userRole === 'specialist_employee' && (
        <div className="px-4 py-3 rounded-2xl bg-white/95 border border-slate-200/90 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-slate-700">
          <div className="flex items-center gap-2 font-semibold">
            <User className="w-4 h-4 text-[#4A90D9] shrink-0" />
            <span>عرض المستفيد: تظهر هنا بلاغات الصيانة المرفوعة من حسابك الشخصي فقط</span>
          </div>
          <span className="font-mono tabular-nums text-xs font-bold text-[#0F172A]">
            {filteredTickets.length} {filteredTickets.length === 1 ? 'بلاغ' : 'بلاغات'}
          </span>
        </div>
      )}

      {/* ===================================================================== */}
      {/* UNIFIED SEARCH, SEGMENTED STATUS STRIP & ADVANCED FILTERS             */}
      {/* ===================================================================== */}
      <div className="bg-white/95 rounded-2xl p-3.5 sm:p-4 border border-slate-200/90 space-y-3">
        {/* Top Row: Search + Filter Drawer Trigger + Mobile View Toggle */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="ابحث برقم التذكرة، الموضوع، الموظف، المهندس، أو رمز الأصل..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pr-10 pl-9 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#4A90D9] focus:border-[#4A90D9] focus:bg-white transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-0.5 cursor-pointer"
                aria-label="مسح البحث"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowFilterPanel(!showFilterPanel)}
            className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold border transition-colors duration-150 cursor-pointer shrink-0 whitespace-nowrap ${
              showFilterPanel || filterCategory !== 'all' || filterPriority !== 'all'
                ? 'bg-[#0F172A] text-white border-[#0F172A]'
                : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>تصفية متقدمة</span>
            {(filterCategory !== 'all' || filterPriority !== 'all') && (
              <span className="font-mono tabular-nums text-[11px] bg-white/20 px-1.5 py-0.2 rounded">
                {(filterCategory !== 'all' ? 1 : 0) + (filterPriority !== 'all' ? 1 : 0)}
              </span>
            )}
            {showFilterPanel ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Always-Visible Horizontal Segmented Status Tabs (Quick One-Tap Filtering) */}
        <div className="flex items-center gap-1 p-1 bg-slate-100/90 rounded-xl overflow-x-auto">
          {[
            { id: 'all', label: 'النشطة' },
            { id: 'submitted', label: 'مقدمة' },
            { id: 'in_progress', label: 'قيد التنفيذ' },
            { id: 'awaiting_parts_approval', label: 'بانتظار القطع' },
            { id: 'completion_submitted', label: 'مراجعة الإنجاز' },
            { id: 'returned_for_revision', label: 'معادة' },
            { id: 'completed', label: 'المكتملة' },
          ].map((tab) => {
            const count = getStatusCount(tab.id);
            const active = filterStatus === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterStatus(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors duration-150 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? tab.id === 'completed'
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'bg-white text-[#0F172A] shadow-2xs'
                    : 'text-slate-600 hover:text-[#0F172A] hover:bg-white/50'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`font-mono tabular-nums text-[11px] ${
                    active ? (tab.id === 'completed' ? 'text-emerald-100' : 'text-slate-500') : 'text-slate-400'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Collapsible Category & Priority Filters */}
        {showFilterPanel && (
          <div className="pt-3 border-t border-slate-100 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <div>
                <span className="text-[11px] font-bold text-slate-600 block mb-1.5">التصنيف الفني:</span>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'all', label: 'الكل' },
                    { id: 'أجهزة وطرفيات', label: 'أجهزة وطرفيات' },
                    { id: 'شبكات واتصالات', label: 'شبكات واتصالات' },
                    { id: 'أنظمة وبرمجيات', label: 'أنظمة وبرمجيات' },
                    { id: 'طابعات ومستلزمات', label: 'طابعات ومستلزمات' },
                  ].map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setFilterCategory(cat.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer border ${
                        filterCategory === cat.id
                          ? 'bg-[#0F172A] text-white border-[#0F172A]'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="text-[11px] font-bold text-slate-600 block mb-1.5">درجة الأولوية:</span>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'all', label: 'الكل' },
                    { id: 'critical', label: 'حرجة' },
                    { id: 'high', label: 'عالية' },
                    { id: 'medium', label: 'متوسطة' },
                    { id: 'low', label: 'منخفضة' },
                  ].map((pri) => (
                    <button
                      key={pri.id}
                      type="button"
                      onClick={() => setFilterPriority(pri.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer border ${
                        filterPriority === pri.id
                          ? 'bg-[#0F172A] text-white border-[#0F172A]'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      {pri.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {activeFiltersCount > 0 && (
              <div className="flex items-center justify-end pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setFilterStatus('all');
                    setFilterPriority('all');
                    setFilterCategory('all');
                    setSearchQuery('');
                  }}
                  className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
                >
                  إعادة ضبط جميع الفلاتر
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ===================================================================== */}
      {/* TICKETS VIEW: CLEAN ENTERPRISE CARDS OR HIGH-DENSITY TABLE             */}
      {/* ===================================================================== */}
      {filteredTickets.length > 0 && viewMode === 'table' && (
        <div className="hidden md:block bg-white/95 rounded-2xl border border-slate-200/90 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/90 text-slate-600">
                  <th className="py-3 px-4 font-bold whitespace-nowrap">رقم التذكرة</th>
                  <th className="py-3 px-4 font-bold">الموضوع والتفاصيل</th>
                  <th className="py-3 px-4 font-bold whitespace-nowrap">التصنيف</th>
                  <th className="py-3 px-4 font-bold whitespace-nowrap">صاحب البلاغ</th>
                  <th className="py-3 px-4 font-bold whitespace-nowrap">المهندس / الفريق</th>
                  <th className="py-3 px-4 font-bold whitespace-nowrap">الأولوية</th>
                  <th className="py-3 px-4 font-bold whitespace-nowrap">الحالة</th>
                  <th className="py-3 px-4 font-bold whitespace-nowrap">التاريخ</th>
                  <th className="py-3 px-4 font-bold text-center whitespace-nowrap">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTickets.map((ticket) => {
                  const techIds = getTicketTechIdsList(ticket);
                  const isUnassigned = techIds.length === 0;
                  const teamSize = ticket.technicians?.length || techIds.length;
                  const catMeta = getCategoryMeta(ticket.issue_category);
                  const priorityMeta = getPriorityMeta(ticket.priority);
                  const statusMeta = getStatusMeta(ticket.status, userRole, ticket.completion_rating);
                  const CategoryIcon = catMeta.icon;

                  return (
                    <tr
                      key={ticket.id}
                      onClick={() => openTicketDetails(ticket)}
                      className="hover:bg-slate-50/90 transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-4 font-mono tabular-nums font-bold text-[#0F172A] whitespace-nowrap">
                        {ticket.ticket_number}
                      </td>
                      <td className="py-3 px-4 max-w-[280px]">
                        <div className="font-bold text-[#0F172A] truncate">{ticket.subject}</div>
                        {ticket.asset && (
                          <div className="text-[11px] text-slate-500 font-mono truncate mt-0.5">
                            {ticket.asset.display_name} · {ticket.asset.asset_tag}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-slate-700">
                        <span className="inline-flex items-center gap-1.5 font-medium">
                          <CategoryIcon className={`w-3.5 h-3.5 ${catMeta.textColor}`} />
                          <span>{catMeta.name}</span>
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-slate-700 font-medium">
                        {ticket.requester?.full_name || 'غير محدد'}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {isUnassigned ? (
                          <span className="text-amber-700 font-bold">شاغر</span>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded-md bg-blue-600 text-white font-bold text-[11px]">
                              {ticket.technician?.full_name || 'معين'}
                            </span>
                            {teamSize > 1 && (
                              <span className="font-mono tabular-nums text-[11px] font-bold text-slate-600">
                                +{teamSize - 1}
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1.5 font-bold ${priorityMeta.textClass}`}>
                          <span className={`w-2 h-2 rounded-full ${priorityMeta.indicatorClass}`} />
                          <span>{priorityMeta.label}</span>
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1.5 font-bold ${statusMeta.textColor}`}>
                          <span className={`w-2 h-2 rounded-full ${statusMeta.dot}`} />
                          <span>{statusMeta.label}</span>
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap font-mono tabular-nums text-slate-500">
                        {formatTicketDate(ticket.created_at)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-center">
                        <div className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                          {canUserEditTicket(ticket) && (
                            <button
                              type="button"
                              onClick={() => openEditTicketModal(ticket)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
                              title="تعديل البلاغ"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {userRole === 'system_admin' && (
                            <button
                              type="button"
                              onClick={() => handleDeleteTicket(ticket.id)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                              title="حذف البلاغ"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Cards Grid (Always used on mobile/tablet, and default on desktop) */}
      {filteredTickets.length > 0 && (
        <div
          className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 ${
            viewMode === 'table' ? 'md:hidden' : ''
          }`}
        >
          {filteredTickets.map((ticket) => {
            const isSavedLocallyOnly = ticket.server_version === 0;
            const techIds = getTicketTechIdsList(ticket);
            const isUnassigned = techIds.length === 0;
            const teamSize = ticket.technicians?.length || techIds.length;
            const isCardReadOnlyMember =
              (userRole === 'network_engineer' || userRole === 'support_engineer') &&
              isUserInTicketTeam(ticket) &&
              !isUserTicketLeader(ticket);
            const catMeta = getCategoryMeta(ticket.issue_category);
            const priorityMeta = getPriorityMeta(ticket.priority);
            const statusMeta = getStatusMeta(ticket.status, userRole, ticket.completion_rating);
            const CategoryIcon = catMeta.icon;
            const progressMeta = getTicketProgressMeta(ticket, techIds.length);

            return (
              <article
                key={ticket.id}
                onClick={() => openTicketDetails(ticket)}
                className="group relative overflow-hidden bg-white/95 hover:bg-white rounded-2xl p-4 pb-6 border border-slate-200/90 hover:border-[#4A90D9]/70 hover:shadow-md transition-all duration-150 cursor-pointer flex flex-col justify-between gap-3"
              >
                <div className="space-y-2.5">
                  {/* Top Metadata Line (Zero-Pill, Unboxed Clean Typography) */}
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono tabular-nums font-bold text-[#0F172A] shrink-0">
                        {ticket.ticket_number}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className={`inline-flex items-center gap-1 font-bold shrink-0 ${priorityMeta.textClass}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${priorityMeta.indicatorClass}`} />
                        <span>{priorityMeta.label}</span>
                      </span>
                      {isSavedLocallyOnly && (
                        <>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span className="font-semibold text-amber-700 shrink-0">محلي</span>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className={`w-2 h-2 rounded-full ${statusMeta.dot}`} />
                      <span className={`font-bold ${statusMeta.textColor}`}>{statusMeta.label}</span>
                    </div>
                  </div>

                  {/* Primary Title & Excerpt */}
                  <div>
                    <h3 className="text-sm font-extrabold text-[#0F172A] group-hover:text-[#4A90D9] transition-colors line-clamp-1 leading-snug">
                      {ticket.subject}
                    </h3>
                    {ticket.description && (
                      <p className="text-xs text-slate-600 line-clamp-2 mt-1 leading-relaxed">
                        {ticket.description}
                      </p>
                    )}
                  </div>

                  {/* Unboxed Typographic Context Line: Category · Requester · Asset */}
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-600 pt-1">
                    <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                      <CategoryIcon className={`w-3.5 h-3.5 ${catMeta.textColor} shrink-0`} />
                      <span>{catMeta.name}</span>
                    </span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 truncate max-w-[140px]" title={ticket.requester?.full_name}>
                      <User className="w-3 h-3 text-slate-400 shrink-0" />
                      <span className="truncate font-medium">{ticket.requester?.full_name || 'غير محدد'}</span>
                    </span>
                    {ticket.asset && (
                      <>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span
                          className="inline-flex items-center gap-1 font-mono tabular-nums text-slate-600 truncate max-w-[110px]"
                          title={ticket.asset.display_name}
                        >
                          <Tag className="w-3 h-3 text-slate-400 shrink-0" />
                          <span className="truncate">{ticket.asset.asset_tag}</span>
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Card Footer: Team Assignment (Leader in Blue) + Date + Actions */}
                <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {isUnassigned ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700">
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        <span>شاغر (بانتظار التعيين)</span>
                      </span>
                    ) : (
                      <>
                        <span
                          title={teamSize > 1 ? `قائد الفريق: ${ticket.technician?.full_name || ''}` : ticket.technician?.full_name}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-white bg-blue-600 px-2 py-0.5 rounded-md max-w-[130px] truncate"
                        >
                          <Wrench className="w-3 h-3 shrink-0" />
                          <span className="truncate">{ticket.technician?.full_name || 'معين'}</span>
                        </span>
                        {teamSize > 1 && (
                          <span
                            title={`فريق عمل مكون من ${teamSize} مهندسين`}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700 font-mono tabular-nums"
                          >
                            <Users className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            <span>+{teamSize - 1}</span>
                          </span>
                        )}
                        {isCardReadOnlyMember && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500">
                            <Eye className="w-3 h-3 shrink-0" />
                            <span>قراءة فقط</span>
                          </span>
                        )}
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <span className="text-[11px] text-slate-400 font-mono tabular-nums ml-1">
                      {formatTicketDate(ticket.created_at)}
                    </span>
                    {canUserEditTicket(ticket) && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditTicketModal(ticket);
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
                        title="تعديل البلاغ"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {userRole === 'system_admin' && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteTicket(ticket.id);
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                        title="حذف البلاغ"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Bottom-left Small Progress Percentage aligned parallel to the bottom bar */}
                <span
                  aria-hidden="true"
                  className={`absolute bottom-[6px] left-3.5 z-10 text-[10px] font-mono tabular-nums font-bold leading-none pointer-events-none select-none ${progressMeta.textColorClass}`}
                >
                  {progressMeta.percent}%
                </span>

                {/* Smart Bottom Inner Progress Strip (Right -> Left, Green -> Yellow -> Orange -> Red) */}
                <div
                  role="progressbar"
                  aria-label="نسبة إنجاز التذكرة"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={progressMeta.percent}
                  title={progressMeta.stageLabel}
                  className="absolute bottom-0 inset-x-0 z-10 h-[4px] bg-slate-200/80 pointer-events-none"
                >
                  <div className="relative w-full h-full bg-[linear-gradient(to_left,#16a34a_0%,#eab308_35%,#f97316_70%,#dc2626_100%)]">
                    <div
                      className={`absolute inset-y-0 left-0 bg-slate-200/90 transition-all duration-300 ${progressMeta.unfilledWidthClass}`}
                    />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Empty State with Primary Action */}
      {filteredTickets.length === 0 && (
        <div className="bg-white/95 rounded-2xl border border-slate-200/90 p-10 sm:p-14 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
            <Wrench className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-extrabold text-[#0F172A]">لا توجد تذاكر صيانة مطابقة</h3>
            <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto">
              جرّب تغيير فلاتر البحث أو الحالة الحالية، أو ابدأ برفع بلاغ صيانة جديد.
            </p>
          </div>
          <div className="pt-2 flex items-center justify-center gap-2">
            {activeFiltersCount > 0 || searchQuery ? (
              <button
                type="button"
                onClick={() => {
                  setFilterStatus('all');
                  setFilterPriority('all');
                  setFilterCategory('all');
                  setSearchQuery('');
                }}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
              >
                مسح الفلاتر
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="px-4 py-2 rounded-xl bg-[#4A90D9] hover:bg-[#3A7BC8] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>تقديم بلاغ جديد</span>
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 1. TICKET RECEIPT & DETAILS MODAL                                         */}
      {/* ========================================================================= */}
      {selectedTicket && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden">
          <div className="rounded-t-3xl sm:rounded-2xl max-w-2xl w-full max-h-[92vh] sm:max-h-[90vh] flex flex-col border border-slate-200 shadow-2xl overflow-hidden bg-white">
            {/* Modal Header */}
            <div className="shrink-0 px-4 py-3.5 sm:px-6 sm:py-4 border-b border-slate-200 bg-white">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 flex-wrap text-xs">
                  <span className="font-mono tabular-nums text-xs sm:text-sm font-extrabold text-[#4A90D9]">
                    {selectedTicket.ticket_number}
                  </span>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  {(() => {
                    const st = getStatusMeta(selectedTicket.status, userRole, selectedTicket.completion_rating);
                    return (
                      <span className={`inline-flex items-center gap-1.5 font-bold ${st.textColor}`}>
                        <span className={`w-2 h-2 rounded-full ${st.dot}`} />
                        <span>{st.label}</span>
                      </span>
                    );
                  })()}
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  {(() => {
                    const pri = getPriorityMeta(selectedTicket.priority);
                    return <span className={`font-bold ${pri.textClass}`}>الأولوية: {pri.label}</span>;
                  })()}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setPrintHighlightLines([]);
                      setShowPrintModal(true);
                    }}
                    className="px-2.5 sm:px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                    title="استعراض وطباعة استمارة صرف قطع الغيار (A4)"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span className="hidden xs:inline">استمارة A4</span>
                  </button>

                  {canUserEditTicket(selectedTicket) && (
                    <button
                      type="button"
                      onClick={() => openEditTicketModal(selectedTicket)}
                      className="px-2.5 sm:px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span className="hidden xs:inline">تعديل</span>
                    </button>
                  )}

                  {userRole === 'system_admin' && (
                    <button
                      type="button"
                      onClick={() => handleDeleteTicket(selectedTicket.id)}
                      className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-bold transition-colors cursor-pointer"
                      title="حذف التذكرة"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedTicket(null)}
                    className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 transition-colors cursor-pointer"
                    title="إغلاق"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <h2 className="text-base sm:text-lg font-extrabold text-[#0F172A] mt-2 leading-snug break-words">
                {selectedTicket.subject}
              </h2>

              {/* Visual Workflow Stepper */}
              {selectedTicket.status !== 'cancelled' && (
                <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-1 overflow-x-auto">
                  {LIFECYCLE_STEPS.map((step, i) => {
                    const currentIdx = getLifecycleStepIndex(selectedTicket.status);
                    const isDone = i < currentIdx || selectedTicket.status === 'completed';
                    const isCurrent = i === currentIdx && selectedTicket.status !== 'completed';
                    return (
                      <div key={step.key} className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`w-5 h-5 rounded-full text-[10px] font-mono font-bold flex items-center justify-center ${
                            isDone
                              ? 'bg-emerald-600 text-white'
                              : isCurrent
                              ? 'bg-[#4A90D9] text-white'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {isDone ? <Check className="w-3 h-3" /> : i + 1}
                        </span>
                        <span
                          className={`text-[11px] font-semibold whitespace-nowrap ${
                            isCurrent ? 'text-[#0F172A] font-bold' : isDone ? 'text-emerald-700' : 'text-slate-400'
                          }`}
                        >
                          {step.label}
                        </span>
                        {i < LIFECYCLE_STEPS.length - 1 && (
                          <span className="w-4 h-px bg-slate-200 mx-1 hidden sm:inline-block" aria-hidden="true" />
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Scrollable Modal Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 text-xs bg-slate-50/40">
              {actionError && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{actionError}</span>
                </div>
              )}
              {actionSuccess && (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{actionSuccess}</span>
                </div>
              )}

              {/* ENGINEER ASSIGNMENT & TEAM CARD (1st selection = Blue Team Leader) */}
              <div
                className={`p-4 rounded-xl border ${
                  selectedTicket.assigned_technician_id
                    ? 'bg-blue-50/60 border-blue-200'
                    : 'bg-amber-50/70 border-amber-200'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                      selectedTicket.assigned_technician_id
                        ? 'bg-blue-600 text-white'
                        : 'bg-amber-600 text-white'
                    }`}
                  >
                    {selectedTicket.assigned_technician_id ? (
                      (selectedTicket.technicians?.length || 0) > 1 ? (
                        <Users className="w-4 h-4" />
                      ) : (
                        <UserCheck className="w-4 h-4" />
                      )
                    ) : (
                      <Wrench className="w-4 h-4" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <span className="text-[11px] font-bold text-slate-600 block">
                      {(selectedTicket.technicians?.length || 0) > 1
                        ? `فريق الصيانة المعين (${selectedTicket.technicians?.length} مهندسين):`
                        : 'المهندس المعين واستلام البلاغ:'}
                    </span>

                    {selectedTicket.assigned_technician_id &&
                    (selectedTicket.technicians?.length || selectedTicket.technician) ? (
                      <div className="mt-1.5 flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0 space-y-1.5">
                          {(selectedTicket.technicians && selectedTicket.technicians.length > 0
                            ? selectedTicket.technicians
                            : selectedTicket.technician
                            ? [selectedTicket.technician]
                            : []
                          ).map((tech: any, idx: number) => (
                            <div
                              key={tech.id}
                              className={`flex items-center justify-between gap-2 flex-wrap px-3 py-2 rounded-lg border ${
                                idx === 0
                                  ? 'bg-blue-600 text-white border-blue-700'
                                  : 'bg-white text-slate-800 border-slate-200'
                              }`}
                            >
                              <span className="font-bold text-xs truncate">{tech.full_name}</span>
                              <span
                                className={`text-[10px] font-semibold shrink-0 ${
                                  idx === 0 ? 'text-blue-100' : 'text-slate-500'
                                }`}
                              >
                                {idx === 0
                                  ? (selectedTicket.technicians?.length || 0) > 1
                                    ? 'قائد الفريق (مخوّل بالتعديل)'
                                    : 'معين ومقيد عليه'
                                  : 'عضو فريق · قراءة فقط'}
                              </span>
                            </div>
                          ))}
                        </div>

                        {userRole === 'system_admin' && (
                          <button
                            type="button"
                            onClick={() => {
                              setAssignSearchOpen(false);
                              setIsTeamAssignMode(false);
                              setDraftTeamIds([]);
                              handleAssignEngineer(null);
                            }}
                            className="shrink-0 px-3.5 py-2 rounded-lg bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                            title="إلغاء تعيين المهندس/الفريق وإعادة الحالة إلى مقدمة"
                          >
                            إلغاء التعيين
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="mt-1.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <span className="font-extrabold text-sm text-amber-900">
                          بلاغ شاغر (لم يُعين مهندس بعد)
                        </span>

                        {/* Actions for Engineer Claim & Admin Assignment when unassigned */}
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                          {(userRole === 'network_engineer' || userRole === 'support_engineer') && (
                            <button
                              type="button"
                              onClick={() => handleAssignEngineer(myEmpId)}
                              className="w-full sm:w-auto px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <Wrench className="w-3.5 h-3.5" />
                              <span>استلام البلاغ باسمي الآن</span>
                            </button>
                          )}

                          {(userRole === 'system_admin' || userRole === 'approval_authority') &&
                            selectedTicket.status !== 'completed' &&
                            selectedTicket.status !== 'cancelled' && (
                              <div className="relative flex items-center gap-1.5 w-full sm:w-auto">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const nextOpen = !assignSearchOpen;
                                    setAssignSearchOpen(nextOpen);
                                    setAssignSearchQuery('');
                                    if (!nextOpen) {
                                      setIsTeamAssignMode(false);
                                      setDraftTeamIds([]);
                                    }
                                  }}
                                  className="w-full sm:w-auto px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:border-[#4A90D9] text-xs font-bold text-[#0F172A] flex items-center justify-between sm:justify-start gap-1.5 transition-colors cursor-pointer"
                                >
                                  <UserCheck className="w-3.5 h-3.5 text-[#4A90D9]" />
                                  <span>
                                    {userRole === 'system_admin'
                                      ? 'تعيين مهندس أو فريق...'
                                      : 'تعيين مهندس أو فني...'}
                                  </span>
                                </button>

                                {assignSearchOpen && (
                                  <div className="absolute right-0 sm:left-0 sm:right-auto top-full mt-1.5 w-80 bg-white rounded-xl shadow-2xl border border-slate-200 p-3 z-50 space-y-2.5">
                            {userRole === 'system_admin' && (
                              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 text-[11px] font-bold">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setIsTeamAssignMode(false);
                                    setDraftTeamIds([]);
                                  }}
                                  className={`py-1.5 px-2 rounded-md transition-colors cursor-pointer ${
                                    !isTeamAssignMode
                                      ? 'bg-white text-[#0F172A] shadow-2xs'
                                      : 'text-slate-600 hover:text-slate-900'
                                  }`}
                                >
                                  تعيين فردي
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setIsTeamAssignMode(true);
                                    setDraftTeamIds([]);
                                  }}
                                  className={`py-1.5 px-2 rounded-md transition-colors flex items-center justify-center gap-1 cursor-pointer ${
                                    isTeamAssignMode
                                      ? 'bg-blue-600 text-white'
                                      : 'text-slate-600 hover:text-slate-900'
                                  }`}
                                >
                                  <Users className="w-3 h-3" />
                                  <span>تعيين فريق عمل</span>
                                </button>
                              </div>
                            )}

                            {isTeamAssignMode && userRole === 'system_admin' && (
                              <div className="text-[11px] bg-blue-50 border border-blue-200 text-blue-900 px-2.5 py-1.5 rounded-lg leading-relaxed">
                                <span className="font-bold">الاختيار الأول (باللون الأزرق)</span> يكون تلقائياً{' '}
                                <span className="font-extrabold">قائد الفريق</span> والمخوّل الوحيد بالتعديل، وبقية الأعضاء{' '}
                                <span className="font-bold">للقراءة فقط</span>.
                              </div>
                            )}

                            <div className="relative">
                              <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-2.5" />
                              <input
                                type="text"
                                autoFocus
                                placeholder="بحث بالاسم أو التخصص..."
                                value={assignSearchQuery}
                                onChange={(e) => setAssignSearchQuery(e.target.value)}
                                className="w-full pr-8 pl-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#4A90D9]"
                              />
                            </div>

                            <div className="max-h-48 overflow-y-auto space-y-1 text-xs">
                              {qualifiedEngineers
                                .filter(
                                  (emp) =>
                                    emp.full_name.toLowerCase().includes(assignSearchQuery.toLowerCase()) ||
                                    (emp.position?.name &&
                                      emp.position.name.toLowerCase().includes(assignSearchQuery.toLowerCase()))
                                )
                                .map((emp) => {
                                  const selectedIndex = draftTeamIds.indexOf(emp.id);
                                  const isSelected = selectedIndex !== -1;
                                  const isLeaderSelection = selectedIndex === 0;

                                  return (
                                    <button
                                      key={emp.id}
                                      type="button"
                                      onClick={() => {
                                        if (!isTeamAssignMode || userRole !== 'system_admin') {
                                          handleAssignEngineer(emp.id);
                                          setAssignSearchOpen(false);
                                          return;
                                        }
                                        setDraftTeamIds((prev) =>
                                          prev.includes(emp.id)
                                            ? prev.filter((id) => id !== emp.id)
                                            : [...prev, emp.id]
                                        );
                                      }}
                                      className={`w-full text-right p-2 rounded-lg flex items-center justify-between transition-colors cursor-pointer border ${
                                        isTeamAssignMode && isLeaderSelection
                                          ? 'bg-blue-600 text-white border-blue-700 font-bold'
                                          : isTeamAssignMode && isSelected
                                          ? 'bg-slate-100 text-slate-900 border-slate-300 font-semibold'
                                          : 'border-transparent hover:bg-slate-50 text-slate-800 font-medium'
                                      }`}
                                    >
                                      <div className="min-w-0">
                                        <span className="block truncate">{emp.full_name}</span>
                                        <span
                                          className={`text-[10px] block truncate ${
                                            isTeamAssignMode && isLeaderSelection ? 'text-blue-100' : 'text-slate-500'
                                          }`}
                                        >
                                          {emp.position?.name ||
                                            (emp.user?.role === 'network_engineer' ? 'مهندس شبكات' : 'مهندس دعم فني')}
                                        </span>
                                      </div>

                                      {isTeamAssignMode && isSelected && (
                                        <span
                                          className={`text-[10px] font-bold px-2 py-0.5 rounded-md shrink-0 ${
                                            isLeaderSelection
                                              ? 'bg-white text-blue-700'
                                              : 'bg-slate-200 text-slate-700'
                                          }`}
                                        >
                                          {isLeaderSelection ? '1 · قائد الفريق' : `${selectedIndex + 1} · قراءة فقط`}
                                        </span>
                                      )}
                                    </button>
                                  );
                                })}
                              {qualifiedEngineers.length === 0 && (
                                <p className="text-[11px] text-slate-400 p-2 text-center">
                                  لا يوجد موظفون بصلاحية مهندس أو فني مسجلين
                                </p>
                              )}
                            </div>

                            {isTeamAssignMode && userRole === 'system_admin' && (
                              <div className="pt-2 border-t border-slate-100 space-y-2">
                                {draftTeamIds.length > 0 && (
                                  <div className="flex flex-wrap gap-1">
                                    {draftTeamIds.map((id, idx) => {
                                      const emp = employees.find((e) => e.id === id);
                                      return (
                                        <span
                                          key={id}
                                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                            idx === 0
                                              ? 'bg-blue-600 text-white'
                                              : 'bg-slate-100 text-slate-700 border border-slate-200'
                                          }`}
                                        >
                                          <span>
                                            {idx === 0 ? `قائد: ${emp?.full_name?.split(' ')[0]}` : emp?.full_name?.split(' ')[0]}
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() => setDraftTeamIds((prev) => prev.filter((x) => x !== id))}
                                            className="hover:opacity-75 cursor-pointer"
                                          >
                                            <X className="w-3 h-3" />
                                          </button>
                                        </span>
                                      );
                                    })}
                                  </div>
                                )}
                                <button
                                  type="button"
                                  disabled={draftTeamIds.length === 0}
                                  onClick={() => {
                                    if (draftTeamIds.length === 0) return;
                                    handleAssignEngineer(draftTeamIds);
                                    setAssignSearchOpen(false);
                                    setIsTeamAssignMode(false);
                                    setDraftTeamIds([]);
                                  }}
                                  className={`w-full py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                                    draftTeamIds.length > 0
                                      ? 'bg-blue-600 hover:bg-blue-700 text-white'
                                      : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                                  }`}
                                >
                                  {draftTeamIds.length > 1
                                    ? `اعتماد الفريق (${draftTeamIds.length} مهندسين)`
                                    : draftTeamIds.length === 1
                                    ? 'اعتماد تعيين المهندس'
                                    : 'اختر قائد الفريق أولاً'}
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Read-Only Team Member Notice */}
              {isTeamMemberReadOnly && (
                <div className="p-3.5 rounded-xl bg-slate-100 border border-slate-300 text-slate-800 text-xs flex items-start gap-2.5">
                  <Eye className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" />
                  <div className="space-y-0.5 leading-relaxed">
                    <span className="font-extrabold block text-[#0F172A]">
                      تذكرة للقراءة فقط (عضو في فريق الصيانة)
                    </span>
                    <p className="text-[11px] text-slate-700">
                      أنت معيّن ضمن فريق هذه التذكرة للاطلاع والمتابعة فقط؛ صلاحية تعديل الحالة وطلب قطع الغيار وإنهاء الصيانة مقتصرة على قائد الفريق{' '}
                      <span className="font-bold text-blue-700">
                        ({selectedTicket.technician?.full_name || 'قائد الفريق'})
                      </span>
                      .
                    </p>
                  </div>
                </div>
              )}

              {/* Structured Info Sheet (Clean Hairline Dividers, Zero Card Nesting) */}
              <div className="bg-white rounded-xl border border-slate-200 divide-y sm:divide-y-0 sm:grid sm:grid-cols-2">
                <div className="p-3.5 sm:border-b sm:border-l border-slate-100">
                  <span className="text-slate-500 block text-[11px] font-semibold">صاحب البلاغ</span>
                  <span className="font-bold text-[#0F172A] text-xs sm:text-sm block mt-0.5 truncate">
                    {selectedTicket.requester?.full_name || 'غير معروف'}
                  </span>
                  {selectedTicket.actual_reporter_name &&
                    selectedTicket.actual_reporter_name !== selectedTicket.requester?.full_name && (
                      <span className="text-[11px] text-blue-700 block mt-0.5 font-medium">
                        مقدم البلاغ الفعلي: {selectedTicket.actual_reporter_name}
                      </span>
                    )}
                </div>

                <div className="p-3.5 sm:border-b border-slate-100">
                  <span className="text-slate-500 block text-[11px] font-semibold">الأصل المرتبط</span>
                  <span className="font-bold text-[#0F172A] text-xs sm:text-sm block mt-0.5 truncate">
                    {selectedTicket.asset?.display_name || 'بدون أصل محدد'}
                  </span>
                  {selectedTicket.asset?.asset_tag && (
                    <span className="text-[11px] text-blue-700 font-mono block mt-0.5 font-medium">
                      الكود: {selectedTicket.asset.asset_tag}
                    </span>
                  )}
                </div>

                <div className="p-3.5 sm:border-l border-slate-100">
                  <span className="text-slate-500 block text-[11px] font-semibold">التصنيف والأولوية</span>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="font-bold text-[#0F172A] text-xs">{selectedTicket.issue_category}</span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className={`font-bold text-xs ${getPriorityMeta(selectedTicket.priority).textClass}`}>
                      {getPriorityMeta(selectedTicket.priority).label}
                    </span>
                  </div>
                </div>

                <div className="p-3.5">
                  <span className="text-slate-500 block text-[11px] font-semibold">تاريخ التقديم</span>
                  <span className="font-mono tabular-nums font-bold text-[#0F172A] text-xs block mt-0.5">
                    {new Date(selectedTicket.created_at).toLocaleDateString('ar-SA')} ·{' '}
                    {new Date(selectedTicket.created_at).toLocaleTimeString('ar-SA', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              </div>

              {/* Description */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-1.5">
                <span className="text-xs font-extrabold text-[#0F172A] block">تفاصيل ووصف العطل</span>
                <p className="text-xs text-slate-700 leading-relaxed break-words whitespace-pre-wrap">
                  {selectedTicket.description || 'لا يوجد وصف مدخل'}
                </p>
              </div>

              {/* If returned for revision */}
              {selectedTicket.return_reason && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs space-y-1">
                  <span className="font-bold flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-rose-600" />
                    <span>ملاحظات الإعادة للمراجعة:</span>
                  </span>
                  <p className="text-xs leading-relaxed">{selectedTicket.return_reason}</p>
                </div>
              )}

              {/* Previously Approved Parts (Visible even when vacant/submitted or reassigned) */}
              {selectedTicket.status !== 'parts_approved' &&
                selectedTicket.status !== 'parts_partially_approved' &&
                (() => {
                  const approvedReqs = (selectedTicket.partRequests || []).filter(
                    (pr: any) =>
                      (pr.status === 'approved' || pr.status === 'partially_approved') &&
                      pr.lines &&
                      pr.lines.length > 0
                  );
                  if (approvedReqs.length === 0) return null;

                  return (
                    <div className="p-4 rounded-xl bg-emerald-50/80 border border-emerald-200 text-emerald-950 text-xs space-y-2.5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          <div>
                            <span className="font-extrabold block">قطع الغيار المعتمدة لهذه التذكرة</span>
                            {userRole !== 'specialist_employee' && (
                              <span className="text-[11px] text-emerald-700">
                                معتمدة مسبقاً ومحجوزة للتنفيذ على هذه التذكرة
                              </span>
                            )}
                          </div>
                        </div>

                        {userRole !== 'specialist_employee' && (
                          <button
                            type="button"
                            onClick={() => {
                              setPrintHighlightLines([]);
                              setShowPrintModal(true);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-bold flex items-center gap-1.5 transition-colors self-start sm:self-auto cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>طباعة استمارة الصرف (A5)</span>
                          </button>
                        )}
                      </div>

                      <div className="space-y-1.5 pt-2 border-t border-emerald-200/80">
                        {approvedReqs.map((pr: any) => (
                          <div key={pr.id} className="space-y-1">
                            {pr.lines?.map((line: any) => {
                              const inv = inventoryItems.find((i) => i.id === line.inventory_item_id);
                              return (
                                <div
                                  key={line.id}
                                  className="flex items-center justify-between p-2.5 rounded-lg bg-white border border-emerald-200 text-xs"
                                >
                                  <div className="flex items-center gap-2">
                                    <Package className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                    <span className="font-bold text-slate-800">{inv?.name_ar || 'صنف'}</span>
                                  </div>
                                  <span className="font-mono tabular-nums font-bold text-emerald-800">
                                    الكمية المعتمدة: {line.quantity_approved ?? line.quantity_requested}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}

              {/* State Machine Transition Actions */}
              <div
                className={`rounded-xl space-y-3.5 ${
                  userRole === 'specialist_employee' ? 'p-0 bg-transparent border-0' : 'p-4 bg-white border border-slate-200'
                }`}
              >
                {userRole !== 'specialist_employee' && (
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                    <h4 className="text-xs font-extrabold text-[#0F172A]">إجراءات متابعة وتنفيذ البلاغ</h4>
                    <span className="text-[11px] font-mono text-slate-500">{currentUser?.role}</span>
                  </div>
                )}

                {/* Action: Accept */}
                {selectedTicket.status === 'submitted' && (
                  <div className="space-y-2.5">
                    {(userRole === 'network_engineer' || userRole === 'support_engineer') &&
                    (!selectedTicket.assigned_technician_id || isAssignedTechnician) ? (
                      <button
                        type="button"
                        onClick={() => handleTransition('accept')}
                        className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#4A90D9] text-white text-xs font-bold hover:bg-[#3A7BC8] transition-colors cursor-pointer"
                      >
                        قبول التذكرة وبدء الصيانة
                      </button>
                    ) : (
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs flex items-center gap-2 text-amber-900">
                        <Lock className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>
                          {isTeamMemberReadOnly
                            ? `أنت عضو في فريق الصيانة (قراءة فقط)؛ قبول التذكرة وتغيير حالتها إلى (قيد التنفيذ) مقتصر حصرياً على قائد الفريق (${selectedTicket.technician?.full_name || 'قائد الفريق'}).`
                            : selectedTicket.assigned_technician_id
                            ? `التذكرة معينة للمهندس (${selectedTicket.technician?.full_name || 'المهندس المعين'}) وبانتظار قبوله لها؛ تغيير الحالة إلى (قيد التنفيذ) مقتصر على المهندس فقط.`
                            : 'بانتظار تعيين مهندس أو قبول التذكرة من أحد المهندسين؛ تغيير الحالة إلى (قيد التنفيذ) مقتصر على المهندس فقط.'}
                        </span>
                      </div>
                    )}

                    {userRole === 'system_admin' && (
                      <button
                        type="button"
                        onClick={() => {
                          confirmDialog({
                            title: 'تأكيد إلغاء التذكرة',
                            message: `هل أنت متأكد من إلغاء التذكرة (${selectedTicket.ticket_number})؟`,
                            onConfirm: () => {
                              handleTransition('cancel');
                            },
                          });
                        }}
                        className="w-full sm:w-auto px-4 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition-colors cursor-pointer"
                      >
                        إلغاء التذكرة
                      </button>
                    )}
                  </div>
                )}

                {/* In Progress or Parts Rejected */}
                {(selectedTicket.status === 'in_progress' || selectedTicket.status === 'parts_rejected') && (
                  <div className="space-y-3.5">
                    {selectedTicket.status === 'parts_rejected' && (
                      <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs space-y-1.5">
                        <div className="flex items-center gap-1.5 font-bold">
                          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                          <span>تم إرجاع طلب قطع الغيار من مدير النظام للمراجعة:</span>
                        </div>
                        <p className="text-xs leading-relaxed bg-white p-2.5 rounded-lg border border-rose-200 font-medium">
                          {selectedTicket.return_reason || 'يرجى مراجعة وتعديل كميات أو أصناف قطع الغيار وإعادة إرسال الطلب.'}
                        </p>
                      </div>
                    )}

                    {isAssignedTechnician ? (
                      <>
                        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                          <div className="flex items-center justify-between flex-wrap gap-1">
                            <span className="text-xs font-bold text-[#0F172A]">
                              تحديد وطلب قطع الغيار المطلوبة من المخزون
                            </span>
                            <span className="text-[11px] text-slate-500">متاح للتعديل قبل الإرسال للمدير</span>
                          </div>

                          <div className="flex flex-col sm:flex-row gap-2">
                            <select
                              value={requestPartItem}
                              onChange={(e) => setRequestPartItem(e.target.value)}
                              className="w-full flex-1 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#4A90D9]"
                            >
                              <option value="">اختر قطعة الغيار من المخزون...</option>
                              {inventoryItems.map((item) => (
                                <option key={item.id} value={item.id}>
                                  {item.name_ar} (المتاح: {(item.balance?.onHand || 0) - (item.balance?.reserved || 0)})
                                </option>
                              ))}
                            </select>

                            <div className="flex items-center gap-2">
                              <input
                                type="number"
                                min="1"
                                value={requestPartQty}
                                onFocus={(e) => e.target.select()}
                                onChange={(e) => setRequestPartQty(Math.max(1, Number(e.target.value)))}
                                className="w-20 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-center font-mono font-bold"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  if (!requestPartItem) return;
                                  const existingIdx = partLines.findIndex((p) => p.itemId === requestPartItem);
                                  if (existingIdx !== -1) {
                                    const copy = [...partLines];
                                    copy[existingIdx].requestedQty += requestPartQty;
                                    setPartLines(copy);
                                  } else {
                                    setPartLines([...partLines, { itemId: requestPartItem, requestedQty: requestPartQty }]);
                                  }
                                  setRequestPartItem('');
                                  setRequestPartQty(1);
                                }}
                                className="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-[#0F172A] text-white text-xs font-bold hover:bg-slate-800 transition-colors cursor-pointer"
                              >
                                إضافة
                              </button>
                            </div>
                          </div>

                          {partLines.length > 0 && (
                            <div className="space-y-1.5 pt-2">
                              <span className="text-[11px] font-bold text-slate-700 block">
                                القطع المضافة لطلب الصرف ({partLines.length}):
                              </span>
                              {partLines.map((pl, idx) => {
                                const invItem = inventoryItems.find((i) => i.id === pl.itemId);
                                const available = (invItem?.balance?.onHand || 0) - (invItem?.balance?.reserved || 0);
                                return (
                                  <div
                                    key={idx}
                                    className="flex items-center justify-between text-xs bg-white p-2.5 rounded-lg border border-slate-200"
                                  >
                                    <div className="space-y-0.5">
                                      <span className="font-semibold text-[#0F172A] block">
                                        {invItem?.name_ar || 'صنف غير معروف'}
                                      </span>
                                      <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                                        المتاح بالمخزون: {available}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <span className="font-bold font-mono tabular-nums text-blue-700">
                                        الكمية: {pl.requestedQty}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => setPartLines(partLines.filter((_, i) => i !== idx))}
                                        className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                        title="إزالة الصنف من القائمة"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                              <button
                                type="button"
                                onClick={() => {
                                  const mergedMap = new Map<string, number>();
                                  partLines.forEach((p) => {
                                    mergedMap.set(p.itemId, (mergedMap.get(p.itemId) || 0) + p.requestedQty);
                                  });
                                  if (requestPartItem) {
                                    mergedMap.set(
                                      requestPartItem,
                                      (mergedMap.get(requestPartItem) || 0) + Math.max(1, requestPartQty)
                                    );
                                  }
                                  const mergedLines = Array.from(mergedMap.entries()).map(([itemId, requestedQty]) => ({
                                    itemId,
                                    requestedQty,
                                  }));
                                  if (mergedLines.length === 0) return;

                                  handleTransition('request_parts', mergedLines, () => {
                                    setRequestPartItem('');
                                    setRequestPartQty(1);
                                    setPrintHighlightLines([]);
                                    setShowPrintModal(true);
                                  });
                                }}
                                className="mt-2 w-full py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer"
                              >
                                <Send className="w-4 h-4" />
                                <span>إرسال طلب قطع الغيار للمدير للاعتماد (مع فتح استمارة A4 للطباعة)</span>
                              </button>
                            </div>
                          )}
                        </div>

                        <div className="space-y-2 pt-2 border-t border-slate-100">
                          <label className="text-xs font-bold text-slate-700 block">
                            ملخص الأعمال المنجزة (في حال انتهاء الصيانة بدون طلب قطع إضافية)
                          </label>
                          <textarea
                            placeholder="اكتب ملخص ما تم إنجازه لإغلاق البلاغ..."
                            value={actionComment}
                            onChange={(e) => setActionComment(e.target.value)}
                            className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#4A90D9] focus:bg-white"
                            rows={2}
                          />
                          <button
                            type="button"
                            onClick={() => handleTransition('submit_completion')}
                            className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Check className="w-4 h-4" />
                            <span>تقديم إشعار انتهاء الصيانة للمراجعة</span>
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs flex items-center gap-2 text-amber-900">
                        <Lock className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>
                          {isTeamMemberReadOnly
                            ? `هذا القسم للقراءة فقط: إجراءات التنفيذ وطلب قطع الغيار وتقديم إشعار الانتهاء متاحة حصرياً لقائد الفريق (${selectedTicket.technician?.full_name || 'قائد الفريق'}).`
                            : 'إجراءات التنفيذ وطلب قطع الغيار وتقديم إشعار الانتهاء متاحة حصرياً للمهندس أو قائد الفريق المعين على التذكرة.'}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {/* Parts Approved / Partially Approved */}
                {(selectedTicket.status === 'parts_approved' || selectedTicket.status === 'parts_partially_approved') && (
                  <div className="space-y-3">
                    {userRole === 'specialist_employee' ? (
                      <div className="space-y-1.5">
                        {selectedTicket.partRequests
                          ?.filter((pr: any) => pr.status === 'approved' || pr.status === 'partially_approved')
                          .map((pr: any) => (
                            <div key={pr.id} className="space-y-1.5">
                              {pr.lines?.map((line: any) => {
                                const inv = inventoryItems.find((i) => i.id === line.inventory_item_id);
                                return (
                                  <div
                                    key={line.id}
                                    className="flex items-center justify-between p-3 rounded-xl bg-white border border-emerald-200 text-xs"
                                  >
                                    <div className="flex items-center gap-2">
                                      <Package className="w-4 h-4 text-emerald-600" />
                                      <span className="font-bold text-slate-800">{inv?.name_ar || 'صنف'}</span>
                                    </div>
                                    <span className="font-mono tabular-nums font-bold text-emerald-800">
                                      الكمية: {line.quantity_approved ?? line.quantity_requested}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          ))}
                      </div>
                    ) : (
                      <>
                        <div className="p-4 rounded-xl bg-emerald-50/80 border border-emerald-200 text-emerald-950 text-xs space-y-2.5">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                              <div>
                                <span className="font-extrabold block">
                                  {selectedTicket.status === 'parts_approved'
                                    ? 'تم اعتماد كامل قطع الغيار وحجزها بالمخزون'
                                    : 'تم اعتماد قبول جزئي لقطع الغيار وحجزها بالمخزون'}
                                </span>
                                <span className="text-[11px] text-emerald-700">
                                  تم قفل تعديل طلب القطع بعد اعتماد الصرف من قبل المدير
                                </span>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                setPrintHighlightLines([]);
                                setShowPrintModal(true);
                              }}
                              className="px-3 py-1.5 rounded-lg bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-bold flex items-center gap-1.5 transition-colors self-start sm:self-auto cursor-pointer"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              <span>طباعة استمارة الصرف (A4)</span>
                            </button>
                          </div>

                          <div className="space-y-1.5 pt-2 border-t border-emerald-200/80">
                            <span className="text-[11px] font-bold text-emerald-900 block">
                              الأصناف والكميات المعتمدة للصيانة:
                            </span>
                            {selectedTicket.partRequests
                              ?.filter((pr: any) => pr.status === 'approved' || pr.status === 'partially_approved')
                              .map((pr: any) => (
                                <div key={pr.id} className="space-y-1">
                                  {pr.lines?.map((line: any) => {
                                    const inv = inventoryItems.find((i) => i.id === line.inventory_item_id);
                                    return (
                                      <div
                                        key={line.id}
                                        className="flex items-center justify-between p-2 rounded-lg bg-white border border-emerald-200 text-xs"
                                      >
                                        <span className="font-bold text-slate-800">{inv?.name_ar || 'صنف'}</span>
                                        <span className="font-mono tabular-nums font-bold text-emerald-800">
                                          الكمية المعتمدة: {line.quantity_approved ?? line.quantity_requested}
                                        </span>
                                      </div>
                                    );
                                  })}
                                </div>
                              ))}
                          </div>
                        </div>

                        {isAssignedTechnician ? (
                          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                            <label className="text-xs font-bold text-slate-800 block">
                              ملخص الأعمال المنجزة للإغلاق (بعد استخدام القطع المعتمدة)
                            </label>
                            <textarea
                              placeholder="دوّن تفاصيل ما تم تركيبه وإصلاحه..."
                              value={actionComment}
                              onChange={(e) => setActionComment(e.target.value)}
                              className="w-full p-3 rounded-xl bg-white border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#4A90D9]"
                              rows={2}
                            />
                            <button
                              type="button"
                              onClick={() => handleTransition('submit_completion')}
                              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <Check className="w-4 h-4" />
                              <span>اكتمال العملية كمنجزة</span>
                            </button>
                          </div>
                        ) : (
                          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs flex items-center gap-2 text-amber-900">
                            <Lock className="w-4 h-4 text-amber-600 shrink-0" />
                            <span>
                              {isTeamMemberReadOnly
                                ? `للقراءة فقط: زر "اكتمال العملية كمنجزة" متاح حصرياً لقائد الفريق (${selectedTicket.technician?.full_name || 'قائد الفريق'}).`
                                : 'زر "اكتمال العملية كمنجزة" متاح حصرياً للمهندس أو قائد الفريق المرتبط بالعملية.'}
                            </span>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}

                {/* Parts Approval Section */}
                {selectedTicket.status === 'awaiting_parts_approval' && (
                  <div className="space-y-3.5">
                    {userRole !== 'system_admin' ? (
                      <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Clock className="w-5 h-5 text-amber-600 shrink-0" />
                            <span className="font-extrabold text-amber-950 text-xs sm:text-sm">
                              طلب قطع الغيار بإنتظار اعتماد المدير
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              setPrintHighlightLines([]);
                              setShowPrintModal(true);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold flex items-center gap-1.5 transition-colors self-start sm:self-auto cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>طباعة استمارة الطلب (A4)</span>
                          </button>
                        </div>

                        <div className="space-y-2.5 pt-2 border-t border-amber-200/70">
                          <div className="flex items-center justify-between flex-wrap gap-1">
                            <span className="text-[11px] font-bold text-amber-900 block">
                              القطع المطلوبة للصيانة من المخزون ({pendingEditLines.length} أصناف):
                            </span>
                            {isAssignedTechnician && (
                              <span className="text-[10px] font-semibold text-amber-800 bg-white/80 px-2 py-0.5 rounded-md border border-amber-200">
                                متاح للتعديل والإضافة قبل اعتماد المدير
                              </span>
                            )}
                          </div>

                          {isAssignedTechnician ? (
                            <div className="space-y-2.5">
                              {/* Add new item to pending request */}
                              <div className="flex flex-col sm:flex-row gap-2">
                                <select
                                  value={pendingAddItem}
                                  onChange={(e) => setPendingAddItem(e.target.value)}
                                  className="w-full flex-1 px-3 py-2 rounded-xl bg-white border border-amber-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#4A90D9]"
                                >
                                  <option value="">إضافة صنف جديد للطلب المعلق...</option>
                                  {inventoryItems.map((item) => (
                                    <option key={item.id} value={item.id}>
                                      {item.name_ar} (المتاح: {(item.balance?.onHand || 0) - (item.balance?.reserved || 0)})
                                    </option>
                                  ))}
                                </select>

                                <div className="flex items-center gap-2">
                                  <input
                                    type="number"
                                    min="1"
                                    value={pendingAddQty}
                                    onFocus={(e) => e.target.select()}
                                    onChange={(e) => setPendingAddQty(Math.max(1, Number(e.target.value)))}
                                    className="w-20 px-3 py-2 rounded-xl bg-white border border-amber-200 text-xs text-center font-mono font-bold"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (!pendingAddItem) return;
                                      const existingIdx = pendingEditLines.findIndex(
                                        (p) => p.itemId === pendingAddItem
                                      );
                                      if (existingIdx !== -1) {
                                        const copy = [...pendingEditLines];
                                        copy[existingIdx] = {
                                          ...copy[existingIdx],
                                          requestedQty: copy[existingIdx].requestedQty + pendingAddQty,
                                        };
                                        setPendingEditLines(copy);
                                      } else {
                                        setPendingEditLines([
                                          ...pendingEditLines,
                                          { itemId: pendingAddItem, requestedQty: pendingAddQty },
                                        ]);
                                      }
                                      setPendingAddItem('');
                                      setPendingAddQty(1);
                                    }}
                                    className="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-[#0F172A] text-white text-xs font-bold hover:bg-slate-800 transition-colors cursor-pointer"
                                  >
                                    إضافة
                                  </button>
                                </div>
                              </div>

                              {/* Editable list of pending items */}
                              <div className="space-y-1.5">
                                {pendingEditLines.map((pl, idx) => {
                                  const invItem = inventoryItems.find((i) => i.id === pl.itemId);
                                  const available =
                                    (invItem?.balance?.onHand || 0) - (invItem?.balance?.reserved || 0);
                                  return (
                                    <div
                                      key={`${pl.itemId}-${idx}`}
                                      className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-white border border-amber-200 text-xs"
                                    >
                                      <div className="min-w-0 flex-1">
                                        <span className="font-bold text-[#0F172A] block truncate">
                                          {invItem?.name_ar || 'صنف غير محدد'}
                                        </span>
                                        <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                                          الرصيد المتاح: {available} قطعة
                                        </span>
                                      </div>

                                      <div className="flex items-center gap-2 shrink-0">
                                        <label className="text-[11px] text-slate-600 font-semibold">
                                          الكمية:
                                        </label>
                                        <input
                                          type="number"
                                          min="1"
                                          value={pl.requestedQty}
                                          onChange={(e) => {
                                            const val = Math.max(1, Number(e.target.value) || 1);
                                            const copy = [...pendingEditLines];
                                            copy[idx] = { ...copy[idx], requestedQty: val };
                                            setPendingEditLines(copy);
                                          }}
                                          className="w-16 px-2 py-1 rounded-lg bg-slate-50 border border-slate-200 text-xs text-center font-mono font-bold text-blue-700"
                                        />
                                        <button
                                          type="button"
                                          disabled={pendingEditLines.length <= 1}
                                          onClick={() =>
                                            setPendingEditLines(pendingEditLines.filter((_, i) => i !== idx))
                                          }
                                          className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                                          title={
                                            pendingEditLines.length <= 1
                                              ? 'يجب الإبقاء على صنف واحد على الأقل'
                                              : 'إزالة الصنف من الطلب'
                                          }
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>

                              <button
                                type="button"
                                onClick={() => {
                                  const mergedMap = new Map<string, number>();
                                  pendingEditLines.forEach((p) => {
                                    mergedMap.set(p.itemId, (mergedMap.get(p.itemId) || 0) + p.requestedQty);
                                  });
                                  if (pendingAddItem) {
                                    mergedMap.set(
                                      pendingAddItem,
                                      (mergedMap.get(pendingAddItem) || 0) + Math.max(1, pendingAddQty)
                                    );
                                  }
                                  const finalLines = Array.from(mergedMap.entries()).map(
                                    ([itemId, requestedQty]) => ({ itemId, requestedQty })
                                  );
                                  if (finalLines.length === 0) return;

                                  confirmDialog({
                                    title: 'تأكيد تحديث طلب قطع الغيار',
                                    message: `هل أنت متأكد من حفظ التعديلات على طلب قطع الغيار المعلق للتذكرة (${selectedTicket.ticket_number})؟ (${finalLines.length} أصناف)\nسينعكس التحديث مباشرة على طلب الاعتماد وتقرير الطباعة A4.`,
                                    confirmText: 'نعم، حفظ التعديلات',
                                    variant: 'warning',
                                    onConfirm: () => {
                                      setActionError(null);
                                      setActionSuccess(null);
                                      try {
                                        const updated = db.updatePendingPartRequest(
                                          selectedTicket.id,
                                          finalLines
                                        );
                                        setSelectedTicket(updated);
                                        setPendingAddItem('');
                                        setPendingAddQty(1);
                                        setPrintHighlightLines([]);
                                        setActionSuccess('تم تحديث أصناف طلب قطع الغيار المعلق وانعكاسها على التقرير بنجاح!');
                                        setTimeout(() => setActionSuccess(null), 3500);
                                      } catch (err: any) {
                                        setActionError(err.message || 'خطأ أثناء تعديل طلب قطع الغيار');
                                      }
                                    },
                                  });
                                }}
                                className="w-full py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>حفظ وتحديث أصناف الطلب المعلق</span>
                              </button>
                            </div>
                          ) : (
                            selectedTicket.partRequests
                              ?.filter((pr: any) => pr.status === 'pending')
                              .map((pr: any) => (
                                <div key={pr.id} className="space-y-1.5">
                                  {pr.lines?.map((line: any) => {
                                    const invItem = inventoryItems.find(
                                      (i) => i.id === line.inventory_item_id
                                    );
                                    const available =
                                      (invItem?.balance?.onHand || 0) - (invItem?.balance?.reserved || 0);
                                    return (
                                      <div
                                        key={line.id}
                                        className="flex items-center justify-between p-2.5 rounded-lg bg-white border border-amber-200 text-xs"
                                      >
                                        <div>
                                          <span className="font-bold text-[#0F172A] block">
                                            {invItem?.name_ar || 'صنف غير محدد'}
                                          </span>
                                          <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                                            الرصيد المتاح: {available} قطعة
                                          </span>
                                        </div>
                                        <span className="font-mono tabular-nums font-bold text-blue-700">
                                          المطلوب: {line.quantity_requested}
                                        </span>
                                      </div>
                                    );
                                  })}
                                </div>
                              ))
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
                        <div className="flex items-center gap-2 pb-2 border-b border-slate-200">
                          <Shield className="w-5 h-5 text-indigo-600 shrink-0" />
                          <div>
                            <h5 className="font-extrabold text-sm text-[#0F172A]">
                              اعتماد أو إرجاع طلب قطع الغيار (صلاحية مدير النظام)
                            </h5>
                            <p className="text-[11px] text-slate-600">
                              يمكنك تعديل الكمية المعتمدة لكل صنف لقبول جزئي، بينما اختيار الأصناف وإلغائها مقصور على المهندس فقط.
                            </p>
                          </div>
                        </div>

                        <div className="space-y-2.5">
                          <span className="text-xs font-bold text-[#0F172A] block">
                            قائمة الأصناف المطلوبة وتحديد الكميات المصروفة:
                          </span>
                          {selectedTicket.partRequests
                            ?.filter((pr: any) => pr.status === 'pending')
                            .map((pr: any) => (
                              <div key={pr.id} className="space-y-2">
                                {pr.lines?.map((line: any) => {
                                  const invItem = inventoryItems.find((i) => i.id === line.inventory_item_id);
                                  const available = (invItem?.balance?.onHand || 0) - (invItem?.balance?.reserved || 0);
                                  const currentApproved =
                                    adminApprovalLines[line.inventory_item_id] !== undefined
                                      ? adminApprovalLines[line.inventory_item_id]
                                      : line.quantity_requested;
                                  const isPartial = currentApproved < line.quantity_requested && currentApproved > 0;
                                  const isZero = currentApproved === 0;

                                  return (
                                    <div
                                      key={line.id}
                                      className={`p-3 rounded-xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
                                        isZero
                                          ? 'bg-rose-50/70 border-rose-200'
                                          : isPartial
                                          ? 'bg-amber-50/70 border-amber-200'
                                          : 'bg-white border-slate-200'
                                      }`}
                                    >
                                      <div className="space-y-1">
                                        <div className="flex items-center gap-2 flex-wrap">
                                          <span className="font-extrabold text-[#0F172A] text-xs">
                                            {invItem?.name_ar || 'صنف غير محدد'}
                                          </span>
                                          <span
                                            className={`text-[11px] font-bold ${
                                              isZero ? 'text-rose-700' : isPartial ? 'text-amber-700' : 'text-emerald-700'
                                            }`}
                                          >
                                            · {isZero ? 'مستبعد (0)' : isPartial ? 'قبول جزئي' : 'اعتماد كامل'}
                                          </span>
                                        </div>
                                        <div className="flex items-center gap-2 text-[11px] text-slate-600 font-mono tabular-nums">
                                          <span>المطلوب: {line.quantity_requested}</span>
                                          <span>·</span>
                                          <span className={available < line.quantity_requested ? 'text-rose-600 font-bold' : 'text-emerald-700 font-bold'}>
                                            المتاح: {available}
                                          </span>
                                        </div>
                                      </div>

                                      <div className="flex items-center gap-2 self-end sm:self-auto">
                                        <span className="text-[11px] font-semibold text-slate-600">المعتمد:</span>
                                        <input
                                          type="number"
                                          min="0"
                                          max={line.quantity_requested}
                                          value={currentApproved}
                                          onFocus={(e) => e.target.select()}
                                          onChange={(e) => {
                                            const val = Math.max(
                                              0,
                                              Math.min(line.quantity_requested, Number(e.target.value) || 0)
                                            );
                                            setAdminApprovalLines((prev) => ({
                                              ...prev,
                                              [line.inventory_item_id]: val,
                                            }));
                                          }}
                                          className="w-20 px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 font-mono tabular-nums font-bold text-center text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                                        />
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setAdminApprovalLines((prev) => ({
                                              ...prev,
                                              [line.inventory_item_id]: line.quantity_requested,
                                            }));
                                          }}
                                          className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-700 transition-colors cursor-pointer"
                                          title="إعادة تعيين لكامل الكمية المطلوبة"
                                        >
                                          الكل
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            ))}
                        </div>

                        <div className="space-y-1.5 pt-1">
                          <label className="text-xs font-bold text-[#0F172A] block">
                            ملاحظات الاعتماد أو سبب الإرجاع للمهندس
                          </label>
                          <textarea
                            placeholder="اكتب ملاحظاتك هنا (إلزامية في حال الرغبة بإرجاع الطلب لتعديل الأصناف أو الكميات)..."
                            value={returnReason || actionComment}
                            onChange={(e) => {
                              setReturnReason(e.target.value);
                              setActionComment(e.target.value);
                            }}
                            className="w-full p-3 rounded-xl bg-white border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            rows={2}
                          />
                        </div>

                        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                          <button
                            type="button"
                            onClick={handleAdminApproveParts}
                            className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer"
                          >
                            <Check className="w-4 h-4" />
                            <span>اعتماد الصرف (بالكميات المحددة) وحجز القطع</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleAdminRejectParts}
                            className="py-2.5 px-4 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer"
                          >
                            <RotateCcw className="w-4 h-4 text-rose-600" />
                            <span>إرجاع الطلب للمهندس</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Completion Review & Rating */}
                {userRole === 'system_admin' && selectedTicket.status === 'completion_submitted' && (
                  <div className="space-y-3">
                    <span className="text-xs font-bold text-[#0F172A] block">
                      اعتماد الإنجاز وإغلاق التذكرة (يتطلب تقييماً من 0 إلى 10):
                    </span>
                    <div className="flex items-center gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
                      <span className="text-xs font-semibold text-slate-600">تقييم الجودة:</span>
                      <input
                        type="range"
                        min="0"
                        max="10"
                        value={completionRating}
                        onChange={(e) => setCompletionRating(Number(e.target.value))}
                        className="flex-1 h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-[#4A90D9]"
                      />
                      <span className="font-extrabold font-mono tabular-nums text-sm px-3 py-1 bg-white rounded-lg border border-slate-200">
                        {completionRating} / 10
                      </span>
                    </div>

                    <div className="space-y-2 pt-1">
                      <input
                        type="text"
                        placeholder="في حال الإرجاع: اكتب سبب الإرجاع الإلزامي..."
                        value={returnReason}
                        onChange={(e) => setReturnReason(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl bg-white border border-slate-200 text-xs focus:ring-2 focus:ring-[#4A90D9] focus:outline-none"
                      />
                      <div className="flex flex-col sm:flex-row gap-2">
                        <button
                          type="button"
                          onClick={() => handleTransition('approve_completion')}
                          className="flex-1 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-colors cursor-pointer"
                        >
                          اعتماد الإنجاز وإغلاق البلاغ
                        </button>
                        <button
                          type="button"
                          onClick={() => handleTransition('return_for_revision')}
                          className="flex-1 py-2.5 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 transition-colors cursor-pointer"
                        >
                          إعادة للمراجعة
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Resubmit if returned */}
                {selectedTicket.status === 'returned_for_revision' &&
                  (isAssignedTechnician ? (
                    <button
                      type="button"
                      onClick={() => handleTransition('resubmit')}
                      className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#4A90D9] text-white text-xs font-bold hover:bg-[#3A7BC8] transition-colors cursor-pointer"
                    >
                      استئناف العمل ومعالجة الملاحظات
                    </button>
                  ) : (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs flex items-center gap-2 text-amber-900">
                      <Lock className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>
                        {isTeamMemberReadOnly
                          ? `للقراءة فقط: بانتظار قيام قائد الفريق (${selectedTicket.technician?.full_name || 'قائد الفريق'}) باستئناف العمل ومعالجة الملاحظات.`
                          : 'بانتظار قيام المهندس المعين باستئناف العمل ومعالجة الملاحظات (تغيير الحالة إلى قيد التنفيذ مقتصر على المهندس فقط).'}
                      </span>
                    </div>
                  ))}

                {/* Manager Direct Cancel */}
                {userRole === 'system_admin' &&
                  selectedTicket.status !== 'completed' &&
                  selectedTicket.status !== 'cancelled' && (
                    <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-rose-50/70 border border-rose-200">
                      <div className="text-xs">
                        <span className="font-extrabold text-rose-950 flex items-center gap-1.5">
                          <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                          <span>صلاحية مدير النظام: إلغاء العملية مباشرة</span>
                        </span>
                        <p className="text-[11px] text-rose-800 mt-0.5">
                          يوقف العملية فوراً ويحرر قطع الغيار المحجوزة تلقائياً.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          confirmDialog({
                            title: 'إلغاء العملية مباشرة',
                            message: `هل أنت متأكد من رغبتك في إلغاء العملية (${selectedTicket.ticket_number}) مباشرة؟ سيتم إيقافها وإلغاء حجز القطع فوراً.`,
                            onConfirm: () => {
                              handleTransition('cancel');
                            },
                          });
                        }}
                        className="shrink-0 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <XCircle className="w-4 h-4" />
                        <span>إلغاء العملية مباشرة</span>
                      </button>
                    </div>
                  )}
              </div>

              {/* Ticket Status History Timeline (System Admin) */}
              {userRole === 'system_admin' && (
                <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2.5">
                  <h4 className="text-xs font-extrabold text-[#0F172A] flex items-center gap-1.5">
                    <History className="w-4 h-4 text-slate-500" />
                    <span>سجل تتبع الحالات والعمليات</span>
                  </h4>
                  <div className="max-h-40 overflow-y-auto divide-y divide-slate-100">
                    {ticketHistory.map((h) => (
                      <div
                        key={h.id}
                        className="text-[11px] py-2 flex items-start sm:items-center justify-between gap-2"
                      >
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-[#0F172A]">{h.action}</span>
                            <span className="text-slate-500 text-[10px]">
                              ({h.from_status || 'البداية'} → {h.to_status})
                            </span>
                          </div>
                          {h.comment && <p className="text-slate-600 mt-0.5 text-[10px]">{h.comment}</p>}
                        </div>
                        <span className="font-mono tabular-nums text-slate-400 text-[10px] shrink-0">
                          {new Date(h.created_at).toLocaleTimeString('ar-SA', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="shrink-0 px-4 py-3 sm:px-6 sm:py-3.5 border-t border-slate-200 bg-white flex items-center justify-end">
              <button
                type="button"
                onClick={() => setSelectedTicket(null)}
                className="w-full sm:w-auto px-5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 transition-colors cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. EDIT TICKET MODAL                                                      */}
      {/* ========================================================================= */}
      {editingTicket && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden">
          <form
            onSubmit={handleUpdateTicket}
            className="rounded-t-3xl sm:rounded-2xl max-w-lg w-full max-h-[92vh] sm:max-h-[88vh] flex flex-col border border-slate-200 shadow-2xl overflow-hidden bg-white"
          >
            <div className="shrink-0 px-4 py-3.5 sm:px-6 sm:py-4 border-b border-slate-200 bg-white flex items-center justify-between">
              <div>
                <span className="font-mono tabular-nums text-xs font-extrabold text-[#4A90D9] block">
                  {editingTicket.ticket_number}
                </span>
                <h3 className="text-base sm:text-lg font-extrabold text-[#0F172A]">تعديل بيانات البلاغ</h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingTicket(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3.5 text-xs">
              <div>
                <label className="text-xs font-bold text-[#0F172A] block mb-1">موضوع العطل / البلاغ *</label>
                <input
                  type="text"
                  required
                  value={editSubject}
                  onChange={(e) => setEditSubject(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:ring-2 focus:ring-[#4A90D9] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-[#0F172A] block mb-1">تفاصيل وملاحظات العطل</label>
                <textarea
                  rows={3}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:ring-2 focus:ring-[#4A90D9] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-[#0F172A] block mb-1">درجة الأولوية</label>
                  <select
                    value={editPriority}
                    onChange={(e) => setEditPriority(e.target.value as TicketPriority)}
                    className="w-full px-3 py-2.5 rounded-xl bg-white border border-slate-200 text-xs focus:ring-2 focus:ring-[#4A90D9] focus:outline-none"
                  >
                    <option value="low">منخفضة</option>
                    <option value="medium">متوسطة</option>
                    <option value="high">عالية</option>
                    <option value="critical">حرجة</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-[#0F172A] block mb-1">التصنيف</label>
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-white border border-slate-200 text-xs focus:ring-2 focus:ring-[#4A90D9] focus:outline-none"
                  >
                    <option value="أجهزة وطرفيات">أجهزة وطرفيات</option>
                    <option value="شبكات واتصالات">شبكات واتصالات</option>
                    <option value="أنظمة وبرمجيات">أنظمة وبرمجيات</option>
                    <option value="طابعات ومستلزمات">طابعات ومستلزمات</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-[#0F172A] block mb-1">الأصل التقني المرتبط</label>
                  <select
                    value={editAssetId}
                    onChange={(e) => setEditAssetId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-white border border-slate-200 text-xs focus:ring-2 focus:ring-[#4A90D9] focus:outline-none"
                  >
                    <option value="">-- بدون أصل --</option>
                    {assets.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.display_name} ({a.asset_tag})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-[#0F172A] block mb-1 flex items-center justify-between">
                    <span>تعيين مهندس الصيانة</span>
                    {editTechnicianId && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-600 text-white">
                        قائد الفريق
                      </span>
                    )}
                  </label>
                  <div className="space-y-2">
                    {!editingTicket.assigned_technician_id && (
                      <input
                        type="text"
                        placeholder="بحث في قائمة المهندسين والفنيين..."
                        value={editTechSearch}
                        onChange={(e) => setEditTechSearch(e.target.value)}
                        className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                      />
                    )}
                    <select
                      value={editTechnicianId}
                      onChange={(e) => {
                        const val = e.target.value;
                        setEditTechnicianId(val);
                        if (!val) {
                          setEditTechnicianIds([]);
                          setShowEditTeamMembers(false);
                        } else {
                          setEditTechnicianIds((prev) => [val, ...prev.filter((id) => id && id !== val)]);
                        }
                      }}
                      className={`w-full px-3 py-2 rounded-xl text-xs font-semibold focus:outline-none transition-colors ${
                        editTechnicianId
                          ? 'bg-blue-50 border-2 border-blue-500 text-blue-950 focus:ring-2 focus:ring-blue-500'
                          : 'bg-white border border-slate-200 focus:ring-2 focus:ring-[#4A90D9]'
                      }`}
                    >
                      <option value="">-- غير معين (شاغر / إلغاء التعيين) --</option>
                      {qualifiedEngineers
                        .filter((emp) => {
                          if (editingTicket.assigned_technician_id) {
                            return emp.id === editingTicket.assigned_technician_id;
                          }
                          return (
                            emp.full_name.toLowerCase().includes(editTechSearch.toLowerCase()) ||
                            (emp.position?.name &&
                              emp.position.name.toLowerCase().includes(editTechSearch.toLowerCase()))
                          );
                        })
                        .map((emp) => (
                          <option key={emp.id} value={emp.id}>
                            {emp.full_name} {emp.position ? `(${emp.position.name})` : ''}
                          </option>
                        ))}
                    </select>

                    {userRole === 'system_admin' && !editingTicket.assigned_technician_id && editTechnicianId && (
                      <div className="space-y-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => setShowEditTeamMembers(!showEditTeamMembers)}
                          className="text-[11px] font-bold text-blue-700 hover:text-blue-900 flex items-center gap-1 cursor-pointer"
                        >
                          <Users className="w-3.5 h-3.5" />
                          <span>
                            {showEditTeamMembers
                              ? 'إخفاء اختيار أعضاء الفريق الإضافيين'
                              : `إضافة أعضاء فريق مع القائد (اختياري${
                                  editTechnicianIds.length > 1 ? ` - ${editTechnicianIds.length - 1} محدد` : ''
                                })`}
                          </span>
                        </button>

                        {showEditTeamMembers && (
                          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 max-h-36 overflow-y-auto">
                            <span className="text-[10px] text-slate-500 block">
                              قائد الفريق باللون الأزرق (مخوّل بالتعديل)، والأعضاء الإضافيون للقراءة فقط:
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {qualifiedEngineers
                                .filter((emp) => emp.id !== editTechnicianId)
                                .map((emp) => {
                                  const isMember = editTechnicianIds.includes(emp.id);
                                  return (
                                    <button
                                      key={emp.id}
                                      type="button"
                                      onClick={() => {
                                        setEditTechnicianIds((prev) =>
                                          prev.includes(emp.id)
                                            ? prev.filter((id) => id !== emp.id)
                                            : [editTechnicianId, ...prev.filter((id) => id && id !== editTechnicianId), emp.id]
                                        );
                                      }}
                                      className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer ${
                                        isMember
                                          ? 'bg-[#0F172A] text-white border-[#0F172A]'
                                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                                      }`}
                                    >
                                      {isMember ? `✓ ${emp.full_name}` : `+ ${emp.full_name}`}
                                    </button>
                                  );
                                })}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {editingTicket.assigned_technician_id && (
                      <div className="space-y-1">
                        {editTechnicianIds.length > 1 && (
                          <div className="flex flex-wrap gap-1">
                            {editTechnicianIds.map((id, idx) => {
                              const emp = employees.find((e) => e.id === id);
                              if (!emp) return null;
                              return (
                                <span
                                  key={id}
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                    idx === 0
                                      ? 'bg-blue-600 text-white'
                                      : 'bg-slate-100 text-slate-700 border border-slate-200'
                                  }`}
                                >
                                  {idx === 0 ? `قائد: ${emp.full_name}` : `${emp.full_name} (قراءة فقط)`}
                                </span>
                              );
                            })}
                          </div>
                        )}
                        <span className="text-[10px] text-amber-700 block">
                          إلغاء التعيين يعيد حالة التذكرة إلى (مقدمة) لتصبح شاغرة من جديد.
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="shrink-0 p-3.5 sm:p-4 border-t border-slate-200 bg-white flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setEditingTicket(null)}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                إلغاء
              </button>
              <div className="flex flex-col sm:flex-row items-center gap-2 w-full sm:w-auto">
                {currentUser?.role === 'system_admin' && (
                  <button
                    type="button"
                    onClick={() => {
                      handleDeleteTicket(editingTicket.id);
                      setEditingTicket(null);
                    }}
                    className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>حذف التذكرة</span>
                  </button>
                )}
                <button
                  type="submit"
                  className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-[#4A90D9] text-white text-xs font-bold hover:bg-[#3A7BC8] transition-colors cursor-pointer"
                >
                  حفظ التعديلات
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. CREATE NEW TICKET MODAL                                                */}
      {/* ========================================================================= */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden">
          <form
            onSubmit={handleCreateTicket}
            className="rounded-t-3xl sm:rounded-2xl max-w-xl sm:max-w-2xl w-full max-h-[92vh] sm:max-h-[90vh] flex flex-col border border-slate-200 shadow-2xl overflow-hidden bg-white"
          >
            <div className="shrink-0 px-4 py-3.5 sm:px-6 sm:py-4 border-b border-slate-200 bg-white flex items-center justify-between">
              <div className="flex items-baseline gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-extrabold text-[#0F172A]">فتح بلاغ صيانة جديد</h3>
                <span className="text-xs sm:text-sm font-bold text-[#4A90D9]">[تذكرة صيانة]</span>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 text-xs">
              {createError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                  <span>{createError}</span>
                </div>
              )}

              {/* Requester / Owner & Actual Submitter Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div>
                  <label className="text-xs font-bold text-[#0F172A] block mb-1">اسم صاحب البلاغ *</label>
                  {userRole === 'system_admin' || userRole === 'network_engineer' || userRole === 'support_engineer' ? (
                    <div className="relative" ref={ownerDropdownRef}>
                      {(() => {
                        const activeOwner = selectedOwner || employees.find((e) => e.id === ticketOwnerId);
                        const activeOwnerUnit = activeOwner
                          ? orgUnits.find((u) => u.id === activeOwner.organizational_unit_id)
                          : undefined;
                        const filteredOwners = employees.filter((emp) => {
                          const q = ownerSearchQuery.trim().toLowerCase();
                          if (!q) return true;
                          const unitName = orgUnits.find((u) => u.id === emp.organizational_unit_id)?.name || '';
                          return (
                            emp.full_name.toLowerCase().includes(q) ||
                            (emp.employee_code || '').toLowerCase().includes(q) ||
                            (emp.phone_number || '').toLowerCase().includes(q) ||
                            unitName.toLowerCase().includes(q)
                          );
                        });

                        return (
                          <>
                            <button
                              type="button"
                              onClick={() => setOwnerDropdownOpen((prev) => !prev)}
                              className="w-full px-3 py-2.5 rounded-lg bg-white border border-slate-200 text-xs font-bold text-[#0F172A] flex items-center justify-between gap-2 text-right hover:border-blue-300 focus:ring-2 focus:ring-[#4A90D9] focus:outline-none cursor-pointer transition-all"
                            >
                              <span className="truncate">
                                {activeOwner
                                  ? `${activeOwner.full_name}${activeOwnerUnit ? ` (${activeOwnerUnit.name})` : ''}`
                                  : '-- اختر صاحب البلاغ --'}
                              </span>
                              <ChevronDown
                                className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                                  ownerDropdownOpen ? 'rotate-180' : ''
                                }`}
                              />
                            </button>

                            {ownerDropdownOpen && (
                              <div className="absolute right-0 left-0 top-full mt-1 z-40 bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden">
                                <div className="p-2 border-b border-slate-100 bg-slate-50">
                                  <div className="relative">
                                    <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                    <input
                                      type="text"
                                      autoFocus
                                      placeholder="ابحث بالاسم أو الكود أو الوحدة..."
                                      value={ownerSearchQuery}
                                      onChange={(e) => setOwnerSearchQuery(e.target.value)}
                                      className="w-full pr-8 pl-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs focus:ring-1 focus:ring-[#4A90D9] focus:outline-none"
                                    />
                                  </div>
                                </div>

                                <div className="max-h-48 overflow-y-auto divide-y divide-slate-50">
                                  {filteredOwners.length === 0 ? (
                                    <div className="px-3 py-3 text-center text-[11px] text-slate-400">
                                      لا توجد نتائج مطابقة للبحث
                                    </div>
                                  ) : (
                                    filteredOwners.map((emp) => {
                                      const unit = orgUnits.find((u) => u.id === emp.organizational_unit_id);
                                      const isSelected = (activeOwner?.id || ticketOwnerId) === emp.id;
                                      return (
                                        <button
                                          key={emp.id}
                                          type="button"
                                          onClick={() => {
                                            setTicketOwnerId(emp.id);
                                            setNewAssetId('');
                                            setOwnerDropdownOpen(false);
                                            setOwnerSearchQuery('');
                                          }}
                                          className={`w-full text-right px-3 py-2 text-xs hover:bg-blue-50/70 transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                                            isSelected ? 'bg-blue-50 text-[#4A90D9] font-bold' : 'text-[#0F172A]'
                                          }`}
                                        >
                                          <span className="truncate">
                                            {emp.full_name}
                                            {emp.employee_code ? ` (${emp.employee_code})` : ''}
                                          </span>
                                          {unit && (
                                            <span className="text-[10px] text-slate-400 shrink-0 truncate max-w-[120px]">
                                              {unit.name}
                                            </span>
                                          )}
                                        </button>
                                      );
                                    })
                                  )}
                                </div>
                              </div>
                            )}
                          </>
                        );
                      })()}
                    </div>
                  ) : (
                    <div>
                      <select
                        value={selectedOwner?.id || ticketOwnerId}
                        disabled
                        className="w-full px-3 py-2.5 rounded-lg bg-slate-100 border border-slate-200 text-xs font-bold text-[#0F172A] cursor-not-allowed"
                      >
                        <option value={currentUserEmployee?.id || myEmpId}>
                          {actualReporterDisplayName} (
                          {orgUnits.find((u) => u.id === currentUserEmployee?.organizational_unit_id)?.name || 'مختص'})
                        </option>
                      </select>
                      <span className="text-[10px] text-slate-500 mt-1 block">يظهر اسمك تلقائياً كصاحب البلاغ</span>
                    </div>
                  )}
                </div>

                <div>
                  <label className="text-xs font-bold text-[#0F172A] block mb-1">اسم مقدم البلاغ (الفعلي)</label>
                  <input
                    type="text"
                    readOnly
                    value={actualReporterDisplayName}
                    className="w-full px-3 py-2.5 rounded-lg bg-slate-100 border border-slate-200 text-xs font-bold text-[#0F172A] cursor-default"
                  />
                  <span className="text-[10px] text-sky-700 mt-1 block">المستخدم الفعلي القائم بتسجيل البلاغ</span>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-[#0F172A] block mb-1">موضوع العطل / البلاغ *</label>
                <input
                  type="text"
                  required
                  placeholder="مثال: عطل في إقلاع حاسوب العمليات"
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:ring-2 focus:ring-[#4A90D9] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-[#0F172A] block mb-1">وصف العطل بالتفصيل</label>
                <textarea
                  rows={3}
                  placeholder="أدخل الأعراض والملاحظات الفنية..."
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:ring-2 focus:ring-[#4A90D9] focus:bg-white focus:outline-none"
                />
              </div>

              {/* Priority & Category: Single-line visible color-coded button rows */}
              <div className="space-y-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="flex flex-nowrap items-center gap-2 min-w-0">
                  <span className="text-[11px] sm:text-xs font-bold text-[#0F172A] shrink-0 whitespace-nowrap w-20 sm:w-24">
                    درجة الأولوية
                  </span>
                  <div className="flex flex-nowrap items-center gap-1.5 flex-1 min-w-0 overflow-x-auto py-0.5">
                    {(
                      [
                        {
                          value: 'low',
                          label: 'منخفضة',
                          dot: 'bg-slate-400',
                          activeClass: 'bg-slate-700 text-white border-slate-700',
                          inactiveClass: 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100',
                        },
                        {
                          value: 'medium',
                          label: 'متوسطة',
                          dot: 'bg-sky-600',
                          activeClass: 'bg-sky-600 text-white border-sky-600',
                          inactiveClass: 'bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100',
                        },
                        {
                          value: 'high',
                          label: 'عالية',
                          dot: 'bg-orange-500',
                          activeClass: 'bg-orange-500 text-white border-orange-500',
                          inactiveClass: 'bg-orange-50 text-orange-800 border-orange-200 hover:bg-orange-100',
                        },
                        {
                          value: 'critical',
                          label: 'حرجة',
                          dot: 'bg-rose-600',
                          activeClass: 'bg-rose-600 text-white border-rose-600',
                          inactiveClass: 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100',
                        },
                      ] as const
                    ).map((opt) => {
                      const isActive = newPriority === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setNewPriority(opt.value)}
                          className={`shrink-0 sm:flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] sm:text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                            isActive ? opt.activeClass : opt.inactiveClass
                          }`}
                        >
                          <span className={`w-2 h-2 rounded-full shrink-0 ${isActive ? 'bg-white' : opt.dot}`} />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-nowrap items-center gap-2 min-w-0">
                  <span className="text-[11px] sm:text-xs font-bold text-[#0F172A] shrink-0 whitespace-nowrap w-20 sm:w-24">
                    التصنيف
                  </span>
                  <div className="flex flex-nowrap items-center gap-1.5 flex-1 min-w-0 overflow-x-auto py-0.5">
                    {(
                      [
                        {
                          value: 'أجهزة وطرفيات',
                          icon: Monitor,
                          activeClass: 'bg-sky-600 text-white border-sky-600',
                          inactiveClass: 'bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100',
                        },
                        {
                          value: 'شبكات واتصالات',
                          icon: Wifi,
                          activeClass: 'bg-cyan-600 text-white border-cyan-600',
                          inactiveClass: 'bg-cyan-50 text-cyan-800 border-cyan-200 hover:bg-cyan-100',
                        },
                        {
                          value: 'أنظمة وبرمجيات',
                          icon: Laptop,
                          activeClass: 'bg-violet-600 text-white border-violet-600',
                          inactiveClass: 'bg-violet-50 text-violet-800 border-violet-200 hover:bg-violet-100',
                        },
                        {
                          value: 'طابعات ومستلزمات',
                          icon: Printer,
                          activeClass: 'bg-amber-600 text-white border-amber-600',
                          inactiveClass: 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100',
                        },
                      ] as const
                    ).map((opt) => {
                      const IconComp = opt.icon;
                      const isActive = newCategory === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setNewCategory(opt.value)}
                          className={`shrink-0 sm:flex-1 flex items-center justify-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg border text-[10px] sm:text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                            isActive ? opt.activeClass : opt.inactiveClass
                          }`}
                        >
                          <IconComp className="w-3 h-3 shrink-0" />
                          <span>{opt.value}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 flex-wrap mb-1">
                  <label className="text-xs font-bold text-[#0F172A]">
                    الجهاز المقدم الطلب لأجله (دائرة / إدارة / قسم صاحب البلاغ)
                  </label>
                  {selectedOwner && (
                    <span className="text-[11px] font-bold text-[#4A90D9]">
                      {ownerUnit ? `أجهزة ${ownerUnit.name}` : `أجهزة ${selectedOwner.full_name}`} (
                      {availableAssetsForOwner.length} جهاز)
                    </span>
                  )}
                </div>
                <select
                  value={newAssetId}
                  onChange={(e) => setNewAssetId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-white border border-slate-200 text-xs focus:ring-2 focus:ring-[#4A90D9] focus:outline-none"
                >
                  <option value="">-- بدون ارتباط بأصل محدد --</option>
                  {availableAssetsForOwner.map((a) => {
                    const assignedColleague = employees.find((e) => e.id === a.assigned_employee_id);
                    const assetUnit = orgUnits.find((u) => u.id === a.organizational_unit_id);
                    const isColleague = assignedColleague && assignedColleague.id !== selectedOwner?.id;
                    return (
                      <option key={a.id} value={a.id}>
                        {a.display_name} ({a.asset_tag})
                        {isColleague ? ` - [الموظف: ${assignedColleague.full_name}]` : ''}
                        {!assignedColleague && assetUnit ? ` - [${assetUnit.name}]` : ''}
                      </option>
                    );
                  })}
                </select>

                {(() => {
                  const chosenAsset = assets.find((a) => a.id === newAssetId);
                  const assignedColleague = employees.find((e) => e.id === chosenAsset?.assigned_employee_id);
                  if (chosenAsset && assignedColleague && assignedColleague.id !== selectedOwner?.id) {
                    return (
                      <div className="mt-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold">جهاز ضمن وحدة صاحب البلاغ:</span>
                          <span className="block text-[11px] mt-0.5">
                            الجهاز المختار مخصص للموظف (<strong>{assignedColleague.full_name}</strong>) في نفس
                            دائرة/إدارة/قسم صاحب البلاغ، وسيتم تسجيل اسمك كمقدم البلاغ الفعلي ({actualReporterDisplayName}).
                          </span>
                        </div>
                      </div>
                    );
                  }
                  return null;
                })()}
              </div>

              {/* Action buttons placed at the end of the scrollable form (not pinned/fixed) in a single row */}
              <div className="pt-3 mt-2 border-t border-slate-200 flex flex-row items-center gap-2.5">
                <button
                  type="submit"
                  className="flex-1 py-2.5 px-4 rounded-xl bg-[#4A90D9] text-white text-xs font-bold hover:bg-[#3A7BC8] transition-colors cursor-pointer"
                >
                  إنشاء البلاغ
                </button>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Printable Parts Request Modal (A4 Portrait PDF & High-Res JPG Export) */}
      <PrintablePartsRequestModal
        isOpen={showPrintModal}
        onClose={() => setShowPrintModal(false)}
        ticket={selectedTicket}
        inventoryItems={inventoryItems}
        highlightLines={printHighlightLines.length > 0 ? printHighlightLines : undefined}
      />

      {/* FLOATING ACTION BUTTON (FAB) - Clean Single Elevated Action */}
      <div className="fixed bottom-24 sm:bottom-28 left-6 sm:left-10 z-40 sm:hidden">
        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-2 px-4 py-3 rounded-full bg-[#4A90D9] hover:bg-[#3A7BC8] text-white font-bold text-xs shadow-lg shadow-[#4A90D9]/30 transition-colors duration-150 cursor-pointer border border-white/30"
          title="تقديم بلاغ صيانة جديد"
        >
          <Plus className="w-4 h-4 text-white" />
          <span>تقديم بلاغ جديد</span>
        </button>
      </div>
    </div>
  );
};
