import React, { useState, useEffect } from 'react';
import {
  Wrench,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  AlertCircle,
  RotateCcw,
  Star,
  User,
  Building,
  Package,
  Check,
  X,
  Send,
  History,
  Tag,
  AlertTriangle,
  Trash2,
  Edit3,
  UserCheck,
  UserPlus,
  ArrowRight,
  Shield,
  Layers,
  Sparkles,
  Printer,
  Lock,
  XCircle,
} from 'lucide-react';
import { db } from '../data/localDb';
import { MaintenanceTicket, TicketPriority, TicketStatus } from '../types';
import { PrintablePartsRequestModal } from './PrintablePartsRequestModal';

interface TicketsViewProps {
  onOpenNewTicketModal?: () => void;
}

export const TicketsView: React.FC<TicketsViewProps> = () => {
  // DB revision trigger for real-time reactivity
  const [dbRevision, setDbRevision] = useState(0);

  useEffect(() => {
    const unsub = db.subscribe(() => {
      setDbRevision((prev) => prev + 1);
    });
    return unsub;
  }, []);

  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterPriority, setFilterPriority] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTicket, setSelectedTicket] = useState<
    | (MaintenanceTicket & {
        requester?: any;
        technician?: any;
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

  // Transition form state
  const [actionComment, setActionComment] = useState('');
  const [completionRating, setCompletionRating] = useState<number>(10);
  const [returnReason, setReturnReason] = useState('');
  const [requestPartItem, setRequestPartItem] = useState('');
  const [requestPartQty, setRequestPartQty] = useState(1);
  const [partLines, setPartLines] = useState<{ itemId: string; requestedQty: number }[]>([]);
  const [adminApprovalLines, setAdminApprovalLines] = useState<Record<string, number>>({});
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Printable A5 modal state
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
  const [ownerSearchQuery, setOwnerSearchQuery] = useState('');
  const [isOwnerDropdownOpen, setIsOwnerDropdownOpen] = useState(false);
  const [assignSearchOpen, setAssignSearchOpen] = useState(false);
  const [assignSearchQuery, setAssignSearchQuery] = useState('');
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
  const currentUserEmployee = employees.find((e) => e.id === myEmpId || e.user?.id === myUserId);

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
      if (userRole === 'specialist_employee') {
        setTicketOwnerId(myEmpId || employees[0]?.id || '');
      } else if (!ticketOwnerId) {
        setTicketOwnerId(myEmpId || employees[0]?.id || '');
      }
    }
  }, [showCreateModal, userRole, myEmpId]);

  const selectedOwner = employees.find((e) => e.id === ticketOwnerId) || currentUserEmployee;
  const ownerUnitId = selectedOwner?.organizational_unit_id;
  const ownerUnit = orgUnits.find((u) => u.id === ownerUnitId);

  // Devices linked to the administration or judicial circle of the owner only
  const availableAssetsForOwner = assets.filter((asset) => {
    if (!ownerUnitId) {
      return asset.assigned_employee_id === selectedOwner?.id;
    }
    if (asset.organizational_unit_id === ownerUnitId) return true;
    if (asset.assigned_employee_id === selectedOwner?.id) return true;
    const assignedColleague = employees.find((e) => e.id === asset.assigned_employee_id);
    if (assignedColleague && assignedColleague.organizational_unit_id === ownerUnitId) return true;
    return false;
  });

  // Strict role permissions for editing the ticket itself:
  // 1. Engineers & technicians are NEVER allowed to edit the ticket itself
  // 2. The specialist employee (requester) cannot edit after ticket has been accepted or assigned
  // 3. System admin can edit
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

  // Check if current user is the engineer or technician assigned/linked to the selected ticket
  const isAssignedTechnician = Boolean(
    (userRole === 'network_engineer' || userRole === 'support_engineer') &&
      selectedTicket &&
      (selectedTicket.assigned_technician_id === myEmpId ||
        selectedTicket.assigned_technician_id === myUserId ||
        (currentUser?.employee_id && selectedTicket.assigned_technician_id === currentUser.employee_id) ||
        employees.some(
          (emp) =>
            emp.id === selectedTicket.assigned_technician_id &&
            (emp.id === myEmpId || emp.id === myUserId || emp.user?.id === myUserId)
        ))
  );

  // Synchronize active open ticket modal reactively when DB changes
  useEffect(() => {
    if (selectedTicket) {
      const fresh = db.getTicketById(selectedTicket.id);
      if (fresh) {
        setSelectedTicket(fresh);
      }
    }
  }, [dbRevision]);

  // Synchronize admin approval quantities when viewing a ticket awaiting parts approval
  useEffect(() => {
    if (selectedTicket && selectedTicket.status === 'awaiting_parts_approval') {
      const initialQtys: Record<string, number> = {};
      const pendingReq = selectedTicket.partRequests?.find((pr: any) => pr.status === 'pending');
      pendingReq?.lines?.forEach((line: any) => {
        initialQtys[line.inventory_item_id] = line.quantity_approved ?? line.quantity_requested;
      });
      setAdminApprovalLines(initialQtys);
    }
  }, [selectedTicket?.id, selectedTicket?.status, dbRevision]);

  const filteredTickets = tickets.filter((t) => {
    // 1. Strict Role Scoping
    if (userRole === 'network_engineer' || userRole === 'support_engineer') {
      const isUnassigned = !t.assigned_technician_id;
      const isAssignedToMe = t.assigned_technician_id === myEmpId || t.assigned_technician_id === myUserId;
      if (!isUnassigned && !isAssignedToMe) return false;

      // Engineer sub-filter
      if (engineerScope === 'my_assigned' && !isAssignedToMe) return false;
      if (engineerScope === 'unassigned' && !isUnassigned) return false;
    } else if (userRole === 'specialist_employee') {
      const isMine = t.requester_employee_id === myEmpId || t.requester_employee_id === myUserId;
      if (!isMine) return false;
    }

    // 2. Status: By default, completed tickets are hidden from the main view and only visible when 'completed' filter is explicitly selected
    if (filterStatus === 'completed') {
      if (t.status !== 'completed') return false;
    } else {
      if (t.status === 'completed') return false;
      if (filterStatus !== 'all' && t.status !== filterStatus) return false;
    }

    // 3. Priority & Search
    if (filterPriority !== 'all' && t.priority !== filterPriority) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchNum = t.ticket_number.toLowerCase().includes(q);
      const matchSubj = t.subject.toLowerCase().includes(q);
      const matchReq = t.requester?.full_name?.toLowerCase().includes(q);
      if (!matchNum && !matchSubj && !matchReq) return false;
    }
    return true;
  });

  const handleCreateTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubject.trim()) return;

    try {
      const chosenAsset = assets.find((a) => a.id === newAssetId);
      const colleague = employees.find((e) => e.id === chosenAsset?.assigned_employee_id);
      
      // If a colleague's device was selected, colleague is requester, otherwise selected ticketOwnerId
      const effectiveRequesterId = (colleague && colleague.id !== myEmpId)
        ? colleague.id
        : (ticketOwnerId || myEmpId || employees[0]?.id || 'emp-001');

      const actualReporterName = currentUserEmployee?.full_name || currentUser?.employee?.full_name || 'مقدم البلاغ';

      db.saveTicket({
        subject: newSubject.trim(),
        description: newDescription.trim(),
        priority: newPriority,
        issue_category: newCategory,
        asset_id: newAssetId || null,
        requester_employee_id: effectiveRequesterId,
        actual_reporter_name: actualReporterName,
      });
      setShowCreateModal(false);
      setNewSubject('');
      setNewDescription('');
      setNewAssetId('');
      setOwnerSearchQuery('');
    } catch (err: any) {
      alert(err.message || 'خطأ أثناء إنشاء التذكرة');
    }
  };

  const openEditTicketModal = (t: MaintenanceTicket) => {
    setEditingTicket(t);
    setEditSubject(t.subject);
    setEditDescription(t.description || '');
    setEditPriority(t.priority);
    setEditCategory(t.issue_category || 'أجهزة وطرفيات');
    setEditAssetId(t.asset_id || '');
    setEditTechnicianId(t.assigned_technician_id || '');
  };

  // Immediate reactive assignment handler
  const handleAssignEngineer = (techId: string | null) => {
    if (!selectedTicket) return;
    setActionError(null);
    setActionSuccess(null);
    try {
      const updated = db.assignTicket(selectedTicket.id, techId);
      // Immediately set the fully-hydrated ticket with technician populated
      setSelectedTicket(updated);
      const tech = techId ? employees.find((e) => e.id === techId) : null;
      setActionSuccess(tech ? `تم تعيين المهندس (${tech.full_name}) وتحديث البلاغ فوراً!` : 'تم إلغاء تعيين المهندس بنجاح!');
      setTimeout(() => setActionSuccess(null), 3500);
    } catch (err: any) {
      setActionError(err.message || 'حدث خطأ أثناء تعيين المهندس');
    }
  };

  const handleUpdateTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTicket || !editSubject.trim()) return;

    try {
      const updated = db.saveTicket({
        id: editingTicket.id,
        subject: editSubject.trim(),
        description: editDescription.trim(),
        priority: editPriority,
        issue_category: editCategory,
        asset_id: editAssetId || null,
        assigned_technician_id: editTechnicianId || null,
      });

      // Hydrate with populated relation fields immediately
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
      alert(err.message || 'خطأ أثناء تعديل التذكرة');
    }
  };

  const handleDeleteTicket = (id: string) => {
    if (confirm('هل أنت متأكد من حذف هذه التذكرة نهائياً؟')) {
      try {
        db.deleteTicket(id);
        if (selectedTicket && selectedTicket.id === id) {
          setSelectedTicket(null);
        }
      } catch (err: any) {
        alert(err.message || 'خطأ أثناء حذف التذكرة');
      }
    }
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
      | 'resubmit'
  ) => {
    if (!selectedTicket) return;
    setActionError(null);
    setActionSuccess(null);

    try {
      db.transitionTicket(selectedTicket.id, action, {
        comment: actionComment,
        rating: completionRating,
        returnReason: returnReason,
        completionSummary: actionComment,
        partLines: partLines.length > 0 ? partLines : undefined,
      });
      // Retrieve the fully hydrated ticket with populated relations
      const fresh = db.getTicketById(selectedTicket.id);
      if (fresh) {
        setSelectedTicket(fresh);
      }
      setActionSuccess('تم تحديث حالة التذكرة وحفظها بنجاح!');
      setActionComment('');
      setReturnReason('');
      setPartLines([]);
      setTimeout(() => setActionSuccess(null), 3000);
    } catch (err: any) {
      setActionError(err.message || 'حدث خطأ أثناء تغيير الحالة');
    }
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
  };

  const ticketHistory = selectedTicket ? db.getTicketHistories(selectedTicket.id) : [];

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Top Bar with Title and Create Button */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#1A1A2E] tracking-tight">
            تذاكر وبلاغات الصيانة
          </h2>
          <p className="text-xs sm:text-sm text-[#4A4A5A]">
            دورة حياة متكاملة تشمل القبول، حجز قطع الغيار، الاعتماد، وتقييم جودة الإنجاز
          </p>
        </div>

        <button
          onClick={() => setShowCreateModal(true)}
          className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-[#4A90D9] hover:bg-[#3b7dc1] text-white text-xs sm:text-sm font-bold shadow-md shadow-[#4A90D9]/20 transition-all active:scale-95"
        >
          <Plus className="w-4 h-4" />
          <span>فتح بلاغ صيانة جديد</span>
        </button>
      </div>

      {/* Role-Specific Filter Scope Banner */}
      {(userRole === 'network_engineer' || userRole === 'support_engineer') && (
        <div className="glass-card-t2 p-3 sm:p-3.5 rounded-2xl border border-blue-200/90 bg-gradient-to-r from-blue-50/90 to-cyan-50/90 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-600 animate-pulse shrink-0" />
            <span className="text-xs font-bold text-blue-950">
              نطاق المهندس: البلاغات غير الموزعة (متاحة للاستلام) + البلاغات المقيدة عليك
            </span>
          </div>

          <div className="flex items-center gap-1 bg-white/80 p-1 rounded-xl border border-blue-200/80 shadow-2xs w-full sm:w-auto overflow-x-auto">
            <button
              onClick={() => setEngineerScope('all_scope')}
              className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                engineerScope === 'all_scope'
                  ? 'bg-[#4A90D9] text-white shadow-xs'
                  : 'text-blue-900 hover:bg-blue-100/60'
              }`}
            >
              الكل بنطاقي
            </button>
            <button
              onClick={() => setEngineerScope('my_assigned')}
              className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                engineerScope === 'my_assigned'
                  ? 'bg-[#4A90D9] text-white shadow-xs'
                  : 'text-blue-900 hover:bg-blue-100/60'
              }`}
            >
              المقيدة علي
            </button>
            <button
              onClick={() => setEngineerScope('unassigned')}
              className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                engineerScope === 'unassigned'
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'text-amber-900 hover:bg-amber-100/60'
              }`}
            >
              الشاغرة (غير الموزعة)
            </button>
          </div>
        </div>
      )}

      {userRole === 'specialist_employee' && (
        <div className="glass-card-t2 p-3 sm:p-3.5 rounded-2xl border border-amber-200/90 bg-gradient-to-r from-amber-50/90 to-orange-50/90 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-3 shadow-xs text-xs font-bold text-amber-950">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0" />
            <span>عرض المستفيد: تظهر هنا حصرياً بلاغات الصيانة المرفوعة من قبلك شخصياً</span>
          </div>
          <span className="text-[11px] font-mono bg-white/80 px-2.5 py-0.5 rounded-lg border border-amber-200">
            {filteredTickets.length} بلاغ شخصي
          </span>
        </div>
      )}

      {/* Filters & Search Row */}
      <div className="glass-card-t1 rounded-2xl p-3 sm:p-4 border border-white/80 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Search Input */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#8E8E93] absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="البحث برقم البلاغ، اسم الموظف، أو موضوع العطل..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pr-9 pl-4 py-2 rounded-xl bg-white/70 border border-white/60 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#4A90D9]"
          />
        </div>

        {/* Status Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-white/60 rounded-xl border border-white/50 overflow-x-auto">
          {[
            { id: 'all', label: 'النشطة (الكل)' },
            { id: 'submitted', label: 'مقدمة' },
            { id: 'in_progress', label: 'قيد التنفيذ' },
            { id: 'awaiting_parts_approval', label: 'قطع الغيار' },
            { id: 'completion_submitted', label: 'مراجعة الإنجاز' },
            { id: 'returned_for_revision', label: 'معادة' },
            { id: 'completed', label: 'المكتملة (الأرشيف)' },
          ].map((tab) => {
            const count = tickets.filter((t) => {
              // Role scoping
              if (userRole === 'network_engineer' || userRole === 'support_engineer') {
                const isUnassigned = !t.assigned_technician_id;
                const isAssignedToMe = t.assigned_technician_id === myEmpId || t.assigned_technician_id === myUserId;
                if (!isUnassigned && !isAssignedToMe) return false;
                if (engineerScope === 'my_assigned' && !isAssignedToMe) return false;
                if (engineerScope === 'unassigned' && !isUnassigned) return false;
              } else if (userRole === 'specialist_employee') {
                const isMine = t.requester_employee_id === myEmpId || t.requester_employee_id === myUserId;
                if (!isMine) return false;
              }
              if (tab.id === 'all') return t.status !== 'completed';
              return t.status === tab.id;
            }).length;

            return (
              <button
                key={tab.id}
                onClick={() => setFilterStatus(tab.id)}
                className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap flex items-center gap-1.5 ${
                  filterStatus === tab.id
                    ? tab.id === 'completed'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'bg-[#4A90D9] text-white shadow-sm'
                    : tab.id === 'completed'
                    ? 'text-emerald-700 hover:bg-emerald-50'
                    : 'text-[#4A4A5A] hover:text-[#1A1A2E]'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                    filterStatus === tab.id
                      ? 'bg-white/30 text-white font-bold'
                      : tab.id === 'completed'
                      ? 'bg-emerald-100 text-emerald-800 font-bold'
                      : 'bg-gray-200/70 text-gray-700'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tickets List */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        {filteredTickets.map((ticket) => {
          const isSavedLocallyOnly = ticket.server_version === 0;
          const isUnassigned = !ticket.assigned_technician_id;

          return (
            <div
              key={ticket.id}
              onClick={() => setSelectedTicket(ticket)}
              className="glass-card-t2 hover:bg-white/95 rounded-2xl sm:rounded-3xl p-4 sm:p-5 border border-white/70 shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col justify-between space-y-3 sm:space-y-4 group active:scale-[0.99]"
            >
              <div className="space-y-2.5 sm:space-y-3">
                {/* Header: Ticket Number, Sync Chip, Priority */}
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-extrabold text-[#4A90D9] bg-[#D6E8FA]/70 px-2.5 py-1 rounded-xl border border-[#4A90D9]/20">
                    {ticket.ticket_number}
                  </span>

                  <div className="flex items-center gap-1.5 flex-wrap justify-end">
                    {/* Unassigned badge */}
                    {isUnassigned ? (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                        <span>غير موزع</span>
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100/80 text-blue-900 border border-blue-200">
                        {ticket.technician?.full_name?.split(' ')[0] || 'مهندس معين'}
                      </span>
                    )}

                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                        isSavedLocallyOnly
                          ? 'bg-amber-100/80 text-amber-900 border-amber-300'
                          : 'bg-emerald-100/80 text-emerald-800 border-emerald-300'
                      }`}
                    >
                      {isSavedLocallyOnly ? 'محلي' : 'متزامن'}
                    </span>

                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        ticket.priority === 'critical'
                          ? 'bg-rose-100 text-rose-800'
                          : ticket.priority === 'high'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-800'
                      }`}
                    >
                      {ticket.priority === 'critical' ? 'حرجة' : ticket.priority === 'high' ? 'عالية' : 'متوسطة'}
                    </span>
                  </div>
                </div>

                {/* Subject & Description */}
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-[#1A1A2E] group-hover:text-[#4A90D9] transition-colors line-clamp-1">
                    {ticket.subject}
                  </h3>
                  <p className="text-xs text-[#4A4A5A] line-clamp-2 mt-1 leading-relaxed">
                    {ticket.description}
                  </p>
                </div>

                {/* Requester & Asset Meta */}
                <div className="pt-2 border-t border-white/40 space-y-1.5 text-[11px] text-[#4A4A5A]">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <User className="w-3.5 h-3.5 text-[#8E8E93] shrink-0" />
                    <span className="font-medium">صاحب البلاغ:</span>
                    <span className="font-semibold text-[#1A1A2E] truncate">{ticket.requester?.full_name}</span>
                    {ticket.actual_reporter_name && ticket.actual_reporter_name !== ticket.requester?.full_name && (
                      <span className="text-[10px] text-blue-600 font-medium">
                        (مقدمه: {ticket.actual_reporter_name})
                      </span>
                    )}
                  </div>
                  {ticket.asset && (
                    <div className="flex items-center gap-1.5">
                      <Tag className="w-3.5 h-3.5 text-[#8E8E93] shrink-0" />
                      <span className="font-medium">الأصل:</span>
                      <span className="font-semibold text-[#1A1A2E] truncate">
                        {ticket.asset.display_name} ({ticket.asset.asset_tag})
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Status Footer */}
              <div className="flex items-center justify-between pt-2 border-t border-white/60">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      ticket.status === 'completed'
                        ? 'bg-emerald-500'
                        : ticket.status === 'awaiting_parts_approval'
                        ? 'bg-amber-500'
                        : ticket.status === 'parts_rejected'
                        ? 'bg-rose-500'
                        : ticket.status === 'parts_partially_approved'
                        ? 'bg-indigo-500'
                        : 'bg-blue-500'
                    }`}
                  />
                  <span className="text-xs font-bold text-[#1A1A2E]">
                    {ticket.status === 'submitted'
                      ? 'تم التقديم'
                      : ticket.status === 'in_progress'
                      ? 'قيد التنفيذ'
                      : ticket.status === 'awaiting_parts_approval'
                      ? 'بانتظار اعتماد القطع'
                      : ticket.status === 'parts_approved'
                      ? 'اعتماد كامل للقطع'
                      : ticket.status === 'parts_partially_approved'
                      ? 'قبول جزئي للقطع'
                      : ticket.status === 'parts_rejected'
                      ? 'قطع معادة للمراجعة'
                      : ticket.status === 'completion_submitted'
                      ? 'مراجعة الإنجاز'
                      : ticket.status === 'completed'
                      ? userRole === 'system_admin' && ticket.completion_rating != null
                        ? `مكتمل (${ticket.completion_rating}/10)`
                        : 'مكتمل'
                      : ticket.status === 'returned_for_revision'
                      ? 'معاد للمراجعة'
                      : ticket.status}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  {canUserEditTicket(ticket) && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        openEditTicketModal(ticket);
                      }}
                      className="px-2.5 py-1 rounded-lg glass-button-t4 text-[11px] font-bold text-[#4A90D9] hover:bg-blue-50"
                    >
                      تعديل
                    </button>
                  )}
                  {userRole === 'system_admin' && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteTicket(ticket.id);
                      }}
                      className="px-2.5 py-1 rounded-lg glass-button-t4 text-[11px] font-bold text-rose-600 hover:bg-rose-50"
                    >
                      حذف
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {filteredTickets.length === 0 && (
        <div className="glass-card-t1 rounded-3xl p-8 sm:p-12 text-center space-y-3">
          <Wrench className="w-12 h-12 text-[#8E8E93] mx-auto opacity-50" />
          <h3 className="text-base font-bold text-[#1A1A2E]">لا توجد تذاكر صيانة مطابقة</h3>
          <p className="text-xs text-[#4A4A5A]">جرّب تغيير فلاتر البحث أو أنشئ بلاغ صيانة جديد.</p>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 1. TICKET RECEIPT & DETAILS MODAL (Adaptive Mobile-First Dialog)           */}
      {/* ========================================================================= */}
      {selectedTicket && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden animate-in fade-in duration-150">
          <div className="glass-card-t1 rounded-t-3xl sm:rounded-3xl max-w-2xl w-full max-h-[92vh] sm:max-h-[88vh] flex flex-col border border-white/80 shadow-2xl overflow-hidden bg-white/95 sm:bg-white/90 backdrop-blur-xl animate-in slide-in-from-bottom-4 sm:slide-in-from-bottom-0 sm:zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="shrink-0 px-4 py-3 sm:px-6 sm:py-4 border-b border-gray-100/90 bg-white/90 backdrop-blur-md">
              {/* Top row: Badges and Quick Actions */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-mono text-xs sm:text-sm font-extrabold text-[#4A90D9] bg-blue-50 px-2.5 py-1 rounded-xl border border-blue-200 shadow-2xs">
                    {selectedTicket.ticket_number}
                  </span>
                  <span
                    className={`text-xs font-bold px-2.5 py-1 rounded-xl border ${
                      selectedTicket.status === 'completed'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : selectedTicket.status === 'awaiting_parts_approval'
                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                        : selectedTicket.status === 'parts_rejected'
                        ? 'bg-rose-50 text-rose-800 border-rose-200'
                        : selectedTicket.status === 'parts_partially_approved'
                        ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                        : selectedTicket.status === 'parts_approved'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : 'bg-purple-50 text-purple-800 border-purple-200'
                    }`}
                  >
                    الحالة:{' '}
                    {selectedTicket.status === 'submitted'
                      ? 'مقدمة'
                      : selectedTicket.status === 'in_progress'
                      ? 'قيد التنفيذ'
                      : selectedTicket.status === 'awaiting_parts_approval'
                      ? 'بانتظار اعتماد القطع'
                      : selectedTicket.status === 'parts_approved'
                      ? 'اعتماد كامل للقطع'
                      : selectedTicket.status === 'parts_partially_approved'
                      ? 'قبول جزئي للقطع'
                      : selectedTicket.status === 'parts_rejected'
                      ? 'قطع معادة للمراجعة'
                      : selectedTicket.status === 'completion_submitted'
                      ? 'مراجعة الإنجاز'
                      : selectedTicket.status === 'completed'
                      ? userRole === 'system_admin' && selectedTicket.completion_rating != null
                        ? `مكتمل (${selectedTicket.completion_rating}/10)`
                        : 'مكتمل'
                      : selectedTicket.status === 'returned_for_revision'
                      ? 'معادة للمراجعة'
                      : selectedTicket.status}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => {
                      setPrintHighlightLines([]);
                      setShowPrintModal(true);
                    }}
                    className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-bold flex items-center gap-1 transition-all"
                    title="استعراض وطباعة استمارة صرف قطع الغيار (A5)"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span className="hidden xs:inline">استمارة A5</span>
                  </button>

                  {canUserEditTicket(selectedTicket) && (
                    <button
                      onClick={() => openEditTicketModal(selectedTicket)}
                      className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#4A90D9] border border-blue-200 text-xs font-bold flex items-center gap-1 transition-all"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span className="hidden xs:inline">تعديل</span>
                    </button>
                  )}

                  {userRole === 'system_admin' && (
                    <button
                      onClick={() => handleDeleteTicket(selectedTicket.id)}
                      className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-bold transition-all"
                      title="حذف التذكرة"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    onClick={() => setSelectedTicket(null)}
                    className="p-1.5 sm:p-2 rounded-xl hover:bg-gray-100 text-gray-500 active:scale-95 transition-all"
                    title="إغلاق"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Subject Title */}
              <h2 className="text-base sm:text-lg font-black text-[#1A1A2E] mt-2.5 leading-snug break-words">
                {selectedTicket.subject}
              </h2>
            </div>

            {/* Scrollable Modal Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 sm:space-y-5 text-xs">
              {/* Notifications / Alerts */}
              {actionError && (
                <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2 animate-in fade-in">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{actionError}</span>
                </div>
              )}
              {actionSuccess && (
                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2 animate-in fade-in">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{actionSuccess}</span>
                </div>
              )}

              {/* ========================================================================= */}
              {/* ENGINEER ASSIGNMENT & CLAIM CARD (Instant reactive updates)                */}
              {/* ========================================================================= */}
              <div
                className={`p-3.5 sm:p-4 rounded-2xl border transition-all ${
                  selectedTicket.assigned_technician_id
                    ? 'bg-gradient-to-r from-blue-50/90 to-indigo-50/90 border-blue-200/90 shadow-2xs'
                    : 'bg-gradient-to-r from-amber-50/90 to-orange-50/90 border-amber-300 shadow-2xs'
                }`}
              >
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        selectedTicket.assigned_technician_id
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'bg-amber-500 text-white shadow-xs'
                      }`}
                    >
                      {selectedTicket.assigned_technician_id ? (
                        <UserCheck className="w-5 h-5" />
                      ) : (
                        <Wrench className="w-5 h-5" />
                      )}
                    </div>

                    <div>
                      <span className="text-[11px] font-bold text-gray-500 block">
                        المهندس المعين واستلام البلاغ:
                      </span>
                      {selectedTicket.assigned_technician_id && selectedTicket.technician ? (
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="font-extrabold text-sm text-[#1A1A2E]">
                            {selectedTicket.technician.full_name}
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-blue-100 text-blue-900 border border-blue-200">
                            معين ومقيد عليه
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="font-extrabold text-sm text-amber-900">
                            بلاغ شاغر (لم يُعين مهندس بعد)
                          </span>
                          <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Actions for Engineer Claim & Admin Assignment */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
                    {/* Quick Claim Button for Engineers */}
                    {(userRole === 'network_engineer' || userRole === 'support_engineer') &&
                      !selectedTicket.assigned_technician_id && (
                        <button
                          onClick={() => handleAssignEngineer(myEmpId)}
                          className="w-full sm:w-auto px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs font-bold shadow-md shadow-blue-500/20 active:scale-95 transition-all flex items-center justify-center gap-1.5"
                        >
                          <Wrench className="w-3.5 h-3.5" />
                          <span>استلام البلاغ باسمي الآن</span>
                        </button>
                      )}

                    {/* Quick Searchable Engineer Assignment for Admins / Managers */}
                    {(userRole === 'system_admin' || userRole === 'approval_authority') && (
                      <div className="relative flex items-center gap-1.5 w-full sm:w-auto">
                        <button
                          type="button"
                          onClick={() => {
                            setAssignSearchOpen(!assignSearchOpen);
                            setAssignSearchQuery('');
                          }}
                          className="w-full sm:w-auto px-3 py-1.5 rounded-xl bg-white border border-gray-300 hover:border-[#4A90D9] text-xs font-bold text-[#1A1A2E] shadow-2xs flex items-center justify-between sm:justify-start gap-1.5 transition-all"
                        >
                          <UserCheck className="w-3.5 h-3.5 text-[#4A90D9]" />
                          <span>
                            {selectedTicket.assigned_technician_id
                              ? `تعيين: ${employees.find((e) => e.id === selectedTicket.assigned_technician_id)?.full_name || 'مهندس معين'}`
                              : 'تعيين مهندس أو فني...'}
                          </span>
                        </button>

                        {/* Unassign button if already assigned and user is admin */}
                        {userRole === 'system_admin' && selectedTicket.assigned_technician_id && (
                          <button
                            type="button"
                            onClick={() => handleAssignEngineer(null)}
                            className="px-2.5 py-1.5 rounded-xl bg-white/90 hover:bg-rose-50 text-rose-600 border border-gray-200 text-xs font-bold transition-all"
                            title="إلغاء التعيين"
                          >
                            إلغاء التعيين
                          </button>
                        )}

                        {assignSearchOpen && (
                          <div className="absolute right-0 top-full mt-1.5 w-72 bg-white rounded-2xl shadow-2xl border border-gray-200 p-2.5 z-50 space-y-2 animate-in fade-in duration-100">
                            <div className="relative">
                              <Search className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-2.5" />
                              <input
                                type="text"
                                autoFocus
                                placeholder="بحث بالاسم أو التخصص..."
                                value={assignSearchQuery}
                                onChange={(e) => setAssignSearchQuery(e.target.value)}
                                className="w-full pr-8 pl-2.5 py-1.5 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#4A90D9]"
                              />
                            </div>
                            <div className="max-h-48 overflow-y-auto space-y-1 text-xs">
                              {selectedTicket.assigned_technician_id && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    handleAssignEngineer(null);
                                    setAssignSearchOpen(false);
                                  }}
                                  className="w-full text-right p-2 rounded-xl text-rose-600 hover:bg-rose-50 font-bold flex items-center justify-between"
                                >
                                  <span>-- شاغر (إلغاء التعيين) --</span>
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {qualifiedEngineers
                                .filter((emp) =>
                                  emp.full_name.toLowerCase().includes(assignSearchQuery.toLowerCase()) ||
                                  (emp.position?.name && emp.position.name.toLowerCase().includes(assignSearchQuery.toLowerCase()))
                                )
                                .map((emp) => {
                                  const isCurrent = selectedTicket.assigned_technician_id === emp.id;
                                  return (
                                    <button
                                      key={emp.id}
                                      type="button"
                                      onClick={() => {
                                        handleAssignEngineer(emp.id);
                                        setAssignSearchOpen(false);
                                      }}
                                      className={`w-full text-right p-2 rounded-xl flex items-center justify-between transition-all ${
                                        isCurrent
                                          ? 'bg-blue-50 text-[#4A90D9] font-bold'
                                          : 'hover:bg-gray-50 text-gray-800 font-medium'
                                      }`}
                                    >
                                      <div>
                                        <span className="block">{emp.full_name}</span>
                                        <span className="text-[10px] text-gray-400">
                                          {emp.position?.name || (emp.user?.role === 'network_engineer' ? 'مهندس شبكات' : 'مهندس دعم فني')}
                                        </span>
                                      </div>
                                      {isCurrent && <Check className="w-3.5 h-3.5 text-[#4A90D9]" />}
                                    </button>
                                  );
                                })}
                              {qualifiedEngineers.length === 0 && (
                                <p className="text-[11px] text-gray-400 p-2 text-center">
                                  لا يوجد موظفون بصلاحية مهندس أو فني مسجلين
                                </p>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Ticket Information Grid (Responsive 1-col on mobile, 2-col on desktop) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 p-3.5 sm:p-4 rounded-2xl bg-white/70 border border-white/80 text-xs shadow-2xs">
                <div className="p-2.5 rounded-xl bg-gray-50/70 border border-gray-100">
                  <span className="text-[#8E8E93] block text-[11px] font-semibold">صاحب البلاغ:</span>
                  <span className="font-extrabold text-[#1A1A2E] text-xs sm:text-sm block mt-0.5 truncate">
                    {selectedTicket.requester?.full_name || 'غير معروف'}
                  </span>
                  {selectedTicket.actual_reporter_name && selectedTicket.actual_reporter_name !== selectedTicket.requester?.full_name && (
                    <span className="text-[10px] text-blue-700 block mt-0.5 font-medium">
                      مقدم البلاغ الفعلي: {selectedTicket.actual_reporter_name}
                    </span>
                  )}
                </div>

                <div className="p-2.5 rounded-xl bg-gray-50/70 border border-gray-100">
                  <span className="text-[#8E8E93] block text-[11px] font-semibold">الأصل المرتبط:</span>
                  <span className="font-extrabold text-[#1A1A2E] text-xs sm:text-sm block mt-0.5 truncate">
                    {selectedTicket.asset?.display_name
                      ? `${selectedTicket.asset.display_name} (${selectedTicket.asset.asset_tag})`
                      : 'بدون أصل محدد'}
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-gray-50/70 border border-gray-100">
                  <span className="text-[#8E8E93] block text-[11px] font-semibold">الأولوية والتصنيف:</span>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        selectedTicket.priority === 'critical'
                          ? 'bg-rose-100 text-rose-800'
                          : selectedTicket.priority === 'high'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-800'
                      }`}
                    >
                      {selectedTicket.priority === 'critical' ? 'حرجة' : selectedTicket.priority === 'high' ? 'عالية' : 'متوسطة'}
                    </span>
                    <span className="font-bold text-[#1A1A2E] text-xs truncate">
                      {selectedTicket.issue_category}
                    </span>
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-gray-50/70 border border-gray-100">
                  <span className="text-[#8E8E93] block text-[11px] font-semibold">تاريخ التقديم:</span>
                  <span className="font-mono font-bold text-[#1A1A2E] text-xs block mt-0.5">
                    {new Date(selectedTicket.created_at).toLocaleDateString('ar-SA')} -{' '}
                    {new Date(selectedTicket.created_at).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              </div>

              {/* Description */}
              <div className="space-y-1.5">
                <span className="text-xs font-bold text-[#1A1A2E] block">تفاصيل ووصف العطل:</span>
                <p className="text-xs text-[#4A4A5A] p-3.5 rounded-2xl bg-white/70 border border-white/80 leading-relaxed break-words whitespace-pre-wrap">
                  {selectedTicket.description || 'لا يوجد وصف مدخل'}
                </p>
              </div>

              {/* If returned for revision */}
              {selectedTicket.return_reason && (
                <div className="p-3.5 rounded-2xl bg-rose-50/90 border border-rose-200 text-rose-900 text-xs space-y-1 animate-in fade-in">
                  <span className="font-bold block flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-rose-600" />
                    <span>ملاحظات الإعادة للمراجعة:</span>
                  </span>
                  <p className="text-xs leading-relaxed">{selectedTicket.return_reason}</p>
                </div>
              )}

              {/* State Machine Transition Actions (Protected by RBAC) */}
              <div className={`rounded-2xl space-y-3.5 ${userRole === 'specialist_employee' ? 'p-0 bg-transparent border-0' : 'p-4 bg-[#EDE6FA]/50 border border-[#B8A9E8]/40'}`}>
                {userRole !== 'specialist_employee' && (
                  <div className="flex flex-col xs:flex-row items-start xs:items-center justify-between gap-1">
                    <h4 className="text-xs font-extrabold text-[#1A1A2E]">
                      إجراءات دورة حياة البلاغ (State Machine)
                    </h4>
                    <span className="text-[11px] font-mono text-[#4A4A5A]">
                      الدور: {currentUser?.role}
                    </span>
                  </div>
                )}

                {/* Action: Accept (for technician) */}
                {selectedTicket.status === 'submitted' && (
                  <div className="flex flex-col sm:flex-row gap-2">
                    <button
                      onClick={() => handleTransition('accept')}
                      className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-[#4A90D9] text-white text-xs font-bold hover:bg-[#3b7dc1] active:scale-95 transition-all shadow-xs"
                    >
                      قبول التذكرة وبدء الصيانة
                    </button>
                    {/* Manager Cancel Button */}
                    {userRole === 'system_admin' && (
                      <button
                        onClick={() => {
                          if (confirm(`هل أنت متأكد من إلغاء التذكرة (${selectedTicket.ticket_number})؟`)) {
                            handleTransition('cancel');
                          }
                        }}
                        className="w-full sm:w-auto px-4 py-2.5 rounded-xl glass-button-t4 text-rose-700 text-xs font-bold active:scale-95 transition-all"
                      >
                        إلغاء التذكرة
                      </button>
                    )}
                  </div>
                )}

                {/* ========================================================================= */}
                {/* 1. In Progress or Rejected: Engineer CAN modify parts and repair details   */}
                {/* ========================================================================= */}
                {(selectedTicket.status === 'in_progress' || selectedTicket.status === 'parts_rejected') && (
                  <div className="space-y-3">
                    {/* Notice if parts request was rejected / returned by admin */}
                    {selectedTicket.status === 'parts_rejected' && (
                      <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs space-y-1.5 animate-in fade-in">
                        <div className="flex items-center gap-1.5 font-bold">
                          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                          <span>تم إرجاع طلب قطع الغيار من مدير النظام للمراجعة:</span>
                        </div>
                        <p className="text-xs leading-relaxed bg-white/80 p-2.5 rounded-xl border border-rose-200 font-medium">
                          {selectedTicket.return_reason || 'يرجى مراجعة وتعديل كميات أو أصناف قطع الغيار وإعادة إرسال الطلب.'}
                        </p>
                      </div>
                    )}

                    {/* Part request subsection: Active & Editable */}
                    <div className="p-3.5 rounded-2xl bg-white/80 border border-white/70 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#1A1A2E] block">
                          تحديد وطلب قطع الغيار المطلوبة من المخزون:
                        </span>
                        <span className="text-[11px] text-gray-500">
                          (متاح للتعديل قبل إرسال الطلب للمدير)
                        </span>
                      </div>
                      
                      {/* Responsive Part Add Form */}
                      <div className="flex flex-col sm:flex-row gap-2">
                        <select
                          value={requestPartItem}
                          onChange={(e) => setRequestPartItem(e.target.value)}
                          className="w-full flex-1 px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#4A90D9]"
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
                            className="w-20 px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs text-center font-bold"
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
                            className="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-gray-900 text-white text-xs font-bold active:scale-95 transition-all hover:bg-black"
                          >
                            إضافة
                          </button>
                        </div>
                      </div>

                      {/* Part lines list with delete capability */}
                      {partLines.length > 0 && (
                        <div className="space-y-1.5 pt-2">
                          <span className="text-[11px] font-bold text-gray-700 block">
                            القطع المضافة لطلب الصرف ({partLines.length}):
                          </span>
                          {partLines.map((pl, idx) => {
                            const invItem = inventoryItems.find((i) => i.id === pl.itemId);
                            const available = (invItem?.balance?.onHand || 0) - (invItem?.balance?.reserved || 0);
                            return (
                              <div
                                key={idx}
                                className="flex items-center justify-between text-xs bg-white p-2.5 rounded-xl border border-gray-200 shadow-2xs"
                              >
                                <div className="space-y-0.5">
                                  <span className="font-semibold text-[#1A1A2E] block">
                                    {invItem?.name_ar || 'صنف غير معروف'}
                                  </span>
                                  <span className="text-[10px] text-gray-500 font-mono">
                                    المتاح بالمخزون: {available}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="font-bold font-mono text-blue-700 bg-blue-50 px-2 py-0.5 rounded-lg border border-blue-200">
                                    الكمية: {pl.requestedQty}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setPartLines(partLines.filter((_, i) => i !== idx))}
                                    className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-all"
                                    title="إزالة الصنف من القائمة"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                          <button
                            onClick={() => {
                              const linesCopy = [...partLines];
                              handleTransition('request_parts');
                              setPrintHighlightLines(linesCopy);
                              setShowPrintModal(true);
                            }}
                            className="mt-2 w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold active:scale-95 transition-all shadow-xs flex items-center justify-center gap-2"
                          >
                            <Send className="w-4 h-4" />
                            <span>إرسال طلب قطع الغيار للمدير للاعتماد (مع فتح استمارة A5 للطباعة)</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Submit completion if no parts needed */}
                    <div className="space-y-2 pt-1 border-t border-gray-200/60">
                      <label className="text-xs font-bold text-gray-700 block">
                        ملخص الأعمال المنجزة (في حال انتهاء الصيانة بدون طلب قطع إضافية):
                      </label>
                      <textarea
                        placeholder="اكتب ملخص ما تم إنجازه لإغلاق البلاغ..."
                        value={actionComment}
                        onChange={(e) => setActionComment(e.target.value)}
                        className="w-full p-3 rounded-xl bg-white/90 border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#4A90D9]"
                        rows={2}
                      />
                      <button
                        onClick={() => handleTransition('submit_completion')}
                        className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 active:scale-95 transition-all shadow-xs flex items-center justify-center gap-1.5"
                      >
                        <Check className="w-4 h-4" />
                        <span>تقديم إشعار انتهاء الصيانة للمراجعة</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* ========================================================================= */}
                {/* 2. Parts Approved / Partially Approved: Parts Editing is LOCKED for Tech  */}
                {/* ========================================================================= */}
                {(selectedTicket.status === 'parts_approved' || selectedTicket.status === 'parts_partially_approved') && (
                  <div className="space-y-3 animate-in fade-in">
                    {userRole === 'specialist_employee' ? (
                      /* Specialist Employee: Show ONLY the dispensed parts */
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
                                    className="flex items-center justify-between p-3 rounded-2xl bg-white border border-emerald-200 text-xs shadow-2xs"
                                  >
                                    <div className="flex items-center gap-2">
                                      <Package className="w-4 h-4 text-emerald-600" />
                                      <span className="font-bold text-gray-800">{inv?.name_ar || 'صنف'}</span>
                                    </div>
                                    <span className="font-mono font-bold text-emerald-800 bg-emerald-100 px-3 py-1 rounded-xl">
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
                        {/* Locked notice */}
                        <div className="p-3.5 rounded-2xl bg-emerald-50/90 border border-emerald-200 text-emerald-950 text-xs space-y-2 shadow-2xs">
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
                                  (تم قفل تعديل طلب القطع بعد اعتماد الصرف من قبل المدير)
                                </span>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                setPrintHighlightLines([]);
                                setShowPrintModal(true);
                              }}
                              className="px-3 py-1.5 rounded-xl bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-bold flex items-center gap-1.5 transition-all shadow-2xs self-start sm:self-auto"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              <span>طباعة استمارة الصرف (A5)</span>
                            </button>
                          </div>

                          {/* Display approved parts list (Read-Only) */}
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
                                        className="flex items-center justify-between p-2 rounded-xl bg-white border border-emerald-200 text-xs"
                                      >
                                        <span className="font-bold text-gray-800">{inv?.name_ar || 'صنف'}</span>
                                        <span className="font-mono font-bold text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-lg">
                                          الكمية المعتمدة: {line.quantity_approved ?? line.quantity_requested}
                                        </span>
                                      </div>
                                    );
                                  })}
                                </div>
                              ))}
                          </div>
                        </div>

                        {/* Submit completion after work done with approved parts */}
                        {isAssignedTechnician ? (
                          <div className="p-3.5 rounded-2xl bg-white/80 border border-white/70 space-y-2">
                            <label className="text-xs font-bold text-gray-800 block">
                              ملخص الأعمال المنجزة للإغلاق (بعد استخدام القطع المعتمدة):
                            </label>
                            <textarea
                              placeholder="دوّن تفاصيل ما تم تركيبه وإصلاحه..."
                              value={actionComment}
                              onChange={(e) => setActionComment(e.target.value)}
                              className="w-full p-3 rounded-xl bg-white border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#4A90D9]"
                              rows={2}
                            />
                            <button
                              onClick={() => handleTransition('submit_completion')}
                              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 active:scale-95 transition-all shadow-xs flex items-center justify-center gap-1.5"
                            >
                              <Check className="w-4 h-4" />
                              <span>اكتمال العملية كمنجزة</span>
                            </button>
                          </div>
                        ) : (
                          <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200 text-xs flex items-center gap-2 text-amber-900">
                            <Lock className="w-4 h-4 text-amber-600 shrink-0" />
                            <span>
                              زر &quot;اكتمال العملية كمنجزة&quot; متاح حصرياً للمهندس أو الفني المرتبط بالعملية.
                            </span>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}

                {/* ========================================================================= */}
                {/* 3. Action: Parts Approval Section (Strict System Admin Exclusive RBAC)      */}
                {/* ========================================================================= */}
                {selectedTicket.status === 'awaiting_parts_approval' && (
                  <div className="space-y-3.5 animate-in fade-in">
                    {/* Role Gate: If NOT System Admin -> Exact text requested: 'طلب قطع الغيار بإنتظار اعتماد المدير' */}
                    {userRole !== 'system_admin' ? (
                      <div className="p-4 rounded-2xl bg-amber-50/90 border border-amber-200/90 text-xs space-y-3 shadow-2xs">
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
                            className="px-3 py-1.5 rounded-xl bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold flex items-center gap-1.5 transition-all shadow-2xs self-start sm:self-auto"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>طباعة استمارة الطلب (A5)</span>
                          </button>
                        </div>

                        {/* Read-only listing for technician / employee */}
                        <div className="space-y-2 pt-2 border-t border-amber-200/70">
                          <span className="text-[11px] font-bold text-amber-900 block">
                            القطع المطلوبة للصيانة من المخزون:
                          </span>
                          {selectedTicket.partRequests
                            ?.filter((pr: any) => pr.status === 'pending')
                            .map((pr: any) => (
                              <div key={pr.id} className="space-y-1.5">
                                {pr.lines?.map((line: any) => {
                                  const invItem = inventoryItems.find((i) => i.id === line.inventory_item_id);
                                  const available = (invItem?.balance?.onHand || 0) - (invItem?.balance?.reserved || 0);
                                  return (
                                    <div
                                      key={line.id}
                                      className="flex items-center justify-between p-2.5 rounded-xl bg-white border border-amber-200 text-xs shadow-2xs"
                                    >
                                      <div>
                                        <span className="font-bold text-[#1A1A2E] block">
                                          {invItem?.name_ar || 'صنف غير محدد'}
                                        </span>
                                        <span className="text-[10px] text-gray-500 font-mono">
                                          الرصيد المتاح بالمخزون: {available} قطعة
                                        </span>
                                      </div>
                                      <div className="text-right">
                                        <span className="text-[10px] text-gray-500 block">الكمية المطلوبة</span>
                                        <span className="font-mono font-bold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-lg border border-blue-200">
                                          {line.quantity_requested}
                                        </span>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            ))}
                        </div>
                      </div>
                    ) : (
                      /* System Admin Exclusive Workspace: Item quantities modification and full/partial approval */
                      <div className="p-4 rounded-2xl bg-white/95 border border-indigo-200 shadow-md space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-gray-100">
                          <div className="flex items-center gap-2">
                            <Shield className="w-5 h-5 text-indigo-600 shrink-0" />
                            <div>
                              <h5 className="font-extrabold text-sm text-[#1A1A2E]">
                                اعتماد أو إرجاع طلب قطع الغيار (صلاحية مدير النظام)
                              </h5>
                              <p className="text-[11px] text-[#4A4A5A]">
                                يمكنك تعديل الكمية المعتمدة لكل صنف لقبول جزئي، بينما اختيار الأصناف وإلغائها مقصور على المهندس فقط.
                              </p>
                            </div>
                          </div>
                          <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200 self-start sm:self-auto font-mono">
                            System Admin Only
                          </span>
                        </div>

                        {/* Items Quantity Modification Table */}
                        <div className="space-y-2.5">
                          <span className="text-xs font-bold text-[#1A1A2E] block">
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
                                      className={`p-3 rounded-2xl border transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
                                        isZero
                                          ? 'bg-rose-50/60 border-rose-200'
                                          : isPartial
                                          ? 'bg-amber-50/60 border-amber-200'
                                          : 'bg-emerald-50/50 border-emerald-200'
                                      }`}
                                    >
                                      <div className="space-y-1">
                                        <div className="flex items-center gap-2 flex-wrap">
                                          <span className="font-extrabold text-[#1A1A2E] text-xs">
                                            {invItem?.name_ar || 'صنف غير محدد'}
                                          </span>
                                          <span
                                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                              isZero
                                                ? 'bg-rose-100 text-rose-800'
                                                : isPartial
                                                ? 'bg-amber-100 text-amber-800'
                                                : 'bg-emerald-100 text-emerald-800'
                                            }`}
                                          >
                                            {isZero ? 'مستبعد (0)' : isPartial ? 'قبول جزئي' : 'اعتماد كامل'}
                                          </span>
                                        </div>
                                        <div className="flex items-center gap-3 text-[11px] text-gray-500 font-mono">
                                          <span>الكمية المطلوبة: <b className="text-gray-900">{line.quantity_requested}</b></span>
                                          <span>•</span>
                                          <span>المتاح بالمخزون: <b className={available < line.quantity_requested ? 'text-rose-600' : 'text-emerald-700'}>{available}</b></span>
                                        </div>
                                      </div>

                                      {/* Quantity Modification Input */}
                                      <div className="flex items-center gap-2 self-end sm:self-auto">
                                        <span className="text-[11px] font-semibold text-gray-600">الكمية المعتمدة:</span>
                                        <input
                                          type="number"
                                          min="0"
                                          max={line.quantity_requested}
                                          value={currentApproved}
                                          onFocus={(e) => e.target.select()}
                                          onChange={(e) => {
                                            const val = Math.max(0, Math.min(line.quantity_requested, Number(e.target.value) || 0));
                                            setAdminApprovalLines((prev) => ({
                                              ...prev,
                                              [line.inventory_item_id]: val,
                                            }));
                                          }}
                                          className="w-20 px-2.5 py-1.5 rounded-xl bg-white border border-gray-300 font-mono font-bold text-center text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-none shadow-2xs"
                                        />
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setAdminApprovalLines((prev) => ({
                                              ...prev,
                                              [line.inventory_item_id]: line.quantity_requested,
                                            }));
                                          }}
                                          className="px-2 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-[10px] font-bold text-gray-700 transition-all"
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

                        {/* Admin comment or return reason */}
                        <div className="space-y-1.5 pt-1">
                          <label className="text-xs font-bold text-[#1A1A2E] block">
                            ملاحظات الاعتماد أو سبب الإرجاع للمهندس:
                          </label>
                          <textarea
                            placeholder="اكتب ملاحظاتك هنا (إلزامية في حال الرغبة بإرجاع الطلب لتعديل الأصناف أو الكميات)..."
                            value={returnReason || actionComment}
                            onChange={(e) => {
                              setReturnReason(e.target.value);
                              setActionComment(e.target.value);
                            }}
                            className="w-full p-3 rounded-xl bg-gray-50/80 border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white"
                            rows={2}
                          />
                        </div>

                        {/* Action Buttons for System Admin */}
                        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                          <button
                            type="button"
                            onClick={handleAdminApproveParts}
                            className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-600/20 active:scale-95 transition-all flex items-center justify-center gap-2"
                          >
                            <Check className="w-4 h-4" />
                            <span>اعتماد الصرف (بالكميات المحددة) وحجز القطع</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleAdminRejectParts}
                            className="py-2.5 px-4 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold active:scale-95 transition-all flex items-center justify-center gap-2"
                          >
                            <RotateCcw className="w-4 h-4 text-rose-600" />
                            <span>إرجاع طلب قطع الغيار للمهندس للمراجعة</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Action: Completion Review & Rating - Restricted to System Admin only */}
                {userRole === 'system_admin' && selectedTicket.status === 'completion_submitted' && (
                  <div className="space-y-3">
                    <span className="text-xs font-bold text-[#1A1A2E] block">
                      اعتماد الإنجاز وإغلاق التذكرة (يتطلب تقييماً من 0 إلى 10):
                    </span>
                    <div className="flex items-center gap-3 bg-white/70 p-3 rounded-xl border border-white">
                      <span className="text-xs font-semibold text-[#4A4A5A]">تقييم الجودة:</span>
                      <input
                        type="range"
                        min="0"
                        max="10"
                        value={completionRating}
                        onChange={(e) => setCompletionRating(Number(e.target.value))}
                        className="flex-1 h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-[#4A90D9]"
                      />
                      <span className="font-extrabold font-mono text-sm px-3 py-1 bg-white rounded-lg border shadow-2xs">
                        {completionRating} / 10
                      </span>
                    </div>

                    <div className="space-y-2 pt-1">
                      <input
                        type="text"
                        placeholder="في حال الإرجاع: اكتب سبب الإرجاع الإلزامي..."
                        value={returnReason}
                        onChange={(e) => setReturnReason(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl bg-white border border-gray-200 text-xs focus:ring-2 focus:ring-[#4A90D9] focus:outline-none"
                      />
                      <div className="flex flex-col sm:flex-row gap-2">
                        <button
                          onClick={() => handleTransition('approve_completion')}
                          className="flex-1 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 active:scale-95 transition-all shadow-xs"
                        >
                          اعتماد الإنجاز وإغلاق البلاغ
                        </button>
                        <button
                          onClick={() => handleTransition('return_for_revision')}
                          className="flex-1 py-2.5 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 active:scale-95 transition-all shadow-xs"
                        >
                          إعادة للمراجعة
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Action: Resubmit if returned */}
                {selectedTicket.status === 'returned_for_revision' && (
                  <button
                    onClick={() => handleTransition('resubmit')}
                    className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-[#4A90D9] text-white text-xs font-bold active:scale-95 transition-all shadow-xs"
                  >
                    استئناف العمل ومعالجة الملاحظات
                  </button>
                )}

                {/* Manager Direct Cancel Action (Exclusive to System Admin at any active stage) */}
                {userRole === 'system_admin' &&
                  selectedTicket.status !== 'completed' &&
                  selectedTicket.status !== 'cancelled' && (
                    <div className="pt-2 border-t border-rose-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-2xl bg-rose-50/80 border border-rose-200">
                      <div className="text-xs">
                        <span className="font-extrabold text-rose-950 flex items-center gap-1.5">
                          <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                          صلاحية مدير النظام: إلغاء العملية مباشرة
                        </span>
                        <p className="text-[11px] text-rose-800 mt-0.5">
                          يمكن لمدير النظام إلغاء هذه العملية مباشرة في أي وقت وتحرير قطع الغيار المحجوزة تلقائياً.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            confirm(
                              `هل أنت متأكد من رغبتك في إلغاء العملية (${selectedTicket.ticket_number}) مباشرة؟ سيتم إيقافها وإلغاء حجز القطع فوراً.`
                            )
                          ) {
                            handleTransition('cancel');
                          }
                        }}
                        className="shrink-0 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold active:scale-95 transition-all shadow-xs flex items-center justify-center gap-1.5"
                      >
                        <XCircle className="w-4 h-4" />
                        <span>إلغاء العملية مباشرة</span>
                      </button>
                    </div>
                  )}
              </div>

              {/* Ticket Status History Timeline (Audit Trail) - Restricted to System Admin only */}
              {userRole === 'system_admin' && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-[#1A1A2E] flex items-center gap-1.5">
                    <History className="w-4 h-4 text-[#8E8E93]" />
                    <span>سجل تتبع الحالات والعمليات</span>
                  </h4>
                  <div className="max-h-36 overflow-y-auto space-y-1.5 p-2 rounded-2xl bg-white/50 border border-white/60">
                    {ticketHistory.map((h) => (
                      <div
                        key={h.id}
                        className="text-[11px] p-2.5 rounded-xl bg-white/90 border border-gray-100 flex items-start sm:items-center justify-between gap-2"
                      >
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-extrabold text-[#1A1A2E]">{h.action}</span>
                            <span className="text-[#8E8E93] text-[10px]">
                              ({h.from_status || 'البداية'} → {h.to_status})
                            </span>
                          </div>
                          {h.comment && <p className="text-gray-600 mt-0.5 text-[10px]">{h.comment}</p>}
                        </div>
                        <span className="font-mono text-[#8E8E93] text-[10px] shrink-0">
                          {new Date(h.created_at).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="shrink-0 px-4 py-3 sm:px-6 sm:py-3.5 border-t border-gray-100/90 bg-white/90 flex items-center justify-end">
              <button
                type="button"
                onClick={() => setSelectedTicket(null)}
                className="w-full sm:w-auto px-5 py-2 rounded-xl glass-button-t4 text-xs font-bold hover:bg-gray-100 transition-all"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. EDIT TICKET MODAL (Adaptive Mobile-First Dialog)                        */}
      {/* ========================================================================= */}
      {editingTicket && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden animate-in fade-in duration-150">
          <form
            onSubmit={handleUpdateTicket}
            className="glass-card-t1 rounded-t-3xl sm:rounded-3xl max-w-lg w-full max-h-[92vh] sm:max-h-[88vh] flex flex-col border border-white/80 shadow-2xl overflow-hidden bg-white/95 sm:bg-white/90 backdrop-blur-xl animate-in slide-in-from-bottom-4 sm:slide-in-from-bottom-0 sm:zoom-in-95 duration-200"
          >
            {/* Header */}
            <div className="shrink-0 px-4 py-3 sm:px-6 sm:py-4 border-b border-gray-100/90 bg-white/90 flex items-center justify-between">
              <div>
                <span className="font-mono text-xs font-extrabold text-[#4A90D9] block">
                  {editingTicket.ticket_number}
                </span>
                <h3 className="text-base sm:text-lg font-black text-[#1A1A2E]">تعديل بيانات البلاغ</h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingTicket(null)}
                className="p-1.5 rounded-xl hover:bg-gray-100 text-gray-500 active:scale-95 transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Form Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3.5 text-xs">
              <div>
                <label className="text-xs font-bold text-[#1A1A2E] block mb-1">
                  موضوع العطل / البلاغ *
                </label>
                <input
                  type="text"
                  required
                  value={editSubject}
                  onChange={(e) => setEditSubject(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-white border border-gray-200 text-xs focus:ring-2 focus:ring-[#4A90D9] focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-[#1A1A2E] block mb-1">
                  تفاصيل وملاحظات العطل
                </label>
                <textarea
                  rows={3}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-white border border-gray-200 text-xs focus:ring-2 focus:ring-[#4A90D9] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-[#1A1A2E] block mb-1">درجة الأولوية</label>
                  <select
                    value={editPriority}
                    onChange={(e) => setEditPriority(e.target.value as TicketPriority)}
                    className="w-full px-3 py-2.5 rounded-xl bg-white border border-gray-200 text-xs focus:ring-2 focus:ring-[#4A90D9] focus:outline-none"
                  >
                    <option value="low">منخفضة</option>
                    <option value="medium">متوسطة</option>
                    <option value="high">عالية</option>
                    <option value="critical">حرجة</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-[#1A1A2E] block mb-1">التصنيف</label>
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-white border border-gray-200 text-xs focus:ring-2 focus:ring-[#4A90D9] focus:outline-none"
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
                  <label className="text-xs font-bold text-[#1A1A2E] block mb-1">الأصل التقني المرتبط</label>
                  <select
                    value={editAssetId}
                    onChange={(e) => setEditAssetId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-white border border-gray-200 text-xs focus:ring-2 focus:ring-[#4A90D9] focus:outline-none"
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
                  <label className="text-xs font-bold text-[#1A1A2E] block mb-1">
                    تعيين مهندس الصيانة (مهندسون وفنيون فقط)
                  </label>
                  <div className="space-y-1.5">
                    <input
                      type="text"
                      placeholder="بحث في قائمة المهندسين والفنيين..."
                      value={editTechSearch}
                      onChange={(e) => setEditTechSearch(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg bg-gray-50 border border-gray-200 text-xs"
                    />
                    <select
                      value={editTechnicianId}
                      onChange={(e) => setEditTechnicianId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs font-semibold focus:ring-2 focus:ring-[#4A90D9] focus:outline-none"
                    >
                      <option value="">-- غير معين (شاغر) --</option>
                      {qualifiedEngineers
                        .filter((emp) =>
                          emp.full_name.toLowerCase().includes(editTechSearch.toLowerCase()) ||
                          (emp.position?.name && emp.position.name.toLowerCase().includes(editTechSearch.toLowerCase()))
                        )
                        .map((emp) => (
                          <option key={emp.id} value={emp.id}>
                            {emp.full_name} {emp.position ? `(${emp.position.name})` : ''}
                          </option>
                        ))}
                    </select>
                  </div>
                </div>
              </div>
            </div>

            {/* Responsive Footer */}
            <div className="shrink-0 p-3 sm:p-4 border-t border-gray-100/90 bg-white/90 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setEditingTicket(null)}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl glass-button-t4 text-xs font-semibold"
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
                    className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-all"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>حذف التذكرة</span>
                  </button>
                )}
                <button
                  type="submit"
                  className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-[#4A90D9] text-white text-xs font-bold hover:bg-[#3b7dc1] shadow-md shadow-[#4A90D9]/20 transition-all active:scale-95"
                >
                  حفظ التعديلات
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. CREATE NEW TICKET MODAL (Adaptive Mobile-First Dialog)                  */}
      {/* ========================================================================= */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden animate-in fade-in duration-150">
          <form
            onSubmit={handleCreateTicket}
            className="glass-card-t1 rounded-t-3xl sm:rounded-3xl max-w-lg w-full max-h-[92vh] sm:max-h-[88vh] flex flex-col border border-white/80 shadow-2xl overflow-hidden bg-white/95 sm:bg-white/90 backdrop-blur-xl animate-in slide-in-from-bottom-4 sm:slide-in-from-bottom-0 sm:zoom-in-95 duration-200"
          >
            <div className="shrink-0 px-4 py-3 sm:px-6 sm:py-4 border-b border-gray-100/90 bg-white/90 flex items-center justify-between">
              <h3 className="text-base sm:text-lg font-black text-[#1A1A2E]">فتح بلاغ صيانة جديد</h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 rounded-xl hover:bg-gray-100 text-gray-500 active:scale-95 transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3.5 text-xs">
              {/* Requester / Owner & Actual Submitter Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-2xl bg-blue-50/50 border border-blue-100">
                <div>
                  <label className="text-xs font-bold text-[#1A1A2E] block mb-1">
                    اسم صاحب البلاغ *
                  </label>
                  {(userRole === 'system_admin' || userRole === 'network_engineer' || userRole === 'support_engineer') ? (
                    <div className="space-y-1">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-2.5" />
                        <input
                          type="text"
                          placeholder="بحث عن موظف بالاسم أو الرقم..."
                          value={ownerSearchQuery}
                          onChange={(e) => setOwnerSearchQuery(e.target.value)}
                          className="w-full pr-8 pl-2.5 py-1.5 rounded-xl bg-white border border-gray-200 text-xs focus:ring-1 focus:ring-[#4A90D9] focus:outline-none"
                        />
                      </div>
                      <select
                        value={ticketOwnerId}
                        onChange={(e) => {
                          setTicketOwnerId(e.target.value);
                          setNewAssetId('');
                        }}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs font-bold text-[#1A1A2E] focus:ring-2 focus:ring-[#4A90D9] focus:outline-none cursor-pointer"
                      >
                        {employees
                          .filter((emp) =>
                            emp.full_name.toLowerCase().includes(ownerSearchQuery.toLowerCase()) ||
                            emp.employee_code.toLowerCase().includes(ownerSearchQuery.toLowerCase())
                          )
                          .map((emp) => {
                            const unit = orgUnits.find((u) => u.id === emp.organizational_unit_id);
                            return (
                              <option key={emp.id} value={emp.id}>
                                {emp.full_name} {unit ? `(${unit.name})` : ''}
                              </option>
                            );
                          })}
                      </select>
                    </div>
                  ) : (
                    <div>
                      <select
                        value={ticketOwnerId}
                        disabled
                        className="w-full px-3 py-2.5 rounded-xl bg-gray-100/90 border border-gray-200 text-xs font-bold text-[#1A1A2E] cursor-not-allowed"
                      >
                        <option value={currentUserEmployee?.id || myEmpId}>
                          {currentUserEmployee?.full_name || currentUser?.employee?.full_name || 'مختص'} ({orgUnits.find((u) => u.id === currentUserEmployee?.organizational_unit_id)?.name || 'مختص'})
                        </option>
                      </select>
                      <span className="text-[10px] text-gray-400 mt-0.5 block">يظهر اسمك تلقائياً كصاحب البلاغ</span>
                    </div>
                  )}
                </div>

                <div>
                  <label className="text-xs font-bold text-[#1A1A2E] block mb-1">
                    اسم مقدم البلاغ (الفعلي)
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={currentUserEmployee?.full_name || currentUser?.employee?.full_name || 'المستخدم الحالي'}
                    className="w-full px-3 py-2.5 rounded-xl bg-gray-100/90 border border-gray-200 text-xs font-bold text-[#1A1A2E] cursor-default"
                  />
                  <span className="text-[10px] text-blue-600 mt-0.5 block">المستخدم الفعلي القائم بتسجيل البلاغ</span>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-[#1A1A2E] block mb-1">
                  موضوع العطل / البلاغ *
                </label>
                <input
                  type="text"
                  required
                  placeholder="مثال: عطل في إقلاع حاسوب العمليات"
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-white border border-gray-200 text-xs focus:ring-2 focus:ring-[#4A90D9] focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-[#1A1A2E] block mb-1">
                  وصف العطل بالتفصيل
                </label>
                <textarea
                  rows={3}
                  placeholder="أدخل الأعراض والملاحظات الفنية..."
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-white border border-gray-200 text-xs focus:ring-2 focus:ring-[#4A90D9] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-[#1A1A2E] block mb-1">درجة الأولوية</label>
                  <select
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value as TicketPriority)}
                    className="w-full px-3 py-2.5 rounded-xl bg-white border border-gray-200 text-xs focus:ring-2 focus:ring-[#4A90D9] focus:outline-none"
                  >
                    <option value="low">منخفضة</option>
                    <option value="medium">متوسطة</option>
                    <option value="high">عالية</option>
                    <option value="critical">حرجة</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-[#1A1A2E] block mb-1">التصنيف</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-white border border-gray-200 text-xs focus:ring-2 focus:ring-[#4A90D9] focus:outline-none"
                  >
                    <option value="أجهزة وطرفيات">أجهزة وطرفيات</option>
                    <option value="شبكات واتصالات">شبكات واتصالات</option>
                    <option value="أنظمة وبرمجيات">أنظمة وبرمجيات</option>
                    <option value="طابعات ومستلزمات">طابعات ومستلزمات</option>
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-[#1A1A2E]">
                    الجهاز المقدم البلاغ لأجله (المرتبط بإدارة أو دائرة صاحب البلاغ)
                  </label>
                  {ownerUnit && (
                    <span className="text-[10px] font-bold text-[#4A90D9] bg-blue-50 px-2 py-0.5 rounded-lg border border-blue-100">
                      أجهزة {ownerUnit.name} ({availableAssetsForOwner.length} جهاز)
                    </span>
                  )}
                </div>
                <select
                  value={newAssetId}
                  onChange={(e) => setNewAssetId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-white border border-gray-200 text-xs focus:ring-2 focus:ring-[#4A90D9] focus:outline-none"
                >
                  <option value="">-- بدون ارتباط بأصل محدد --</option>
                  {availableAssetsForOwner.map((a) => {
                    const assignedColleague = employees.find((e) => e.id === a.assigned_employee_id);
                    const isColleague = assignedColleague && assignedColleague.id !== selectedOwner?.id;
                    return (
                      <option key={a.id} value={a.id}>
                        {a.display_name} ({a.asset_tag}) {isColleague ? ` - [خاص بالزميل: ${assignedColleague.full_name}]` : ''}
                      </option>
                    );
                  })}
                </select>

                {/* Colleague device notice if colleague asset selected */}
                {(() => {
                  const chosenAsset = assets.find((a) => a.id === newAssetId);
                  const assignedColleague = employees.find((e) => e.id === chosenAsset?.assigned_employee_id);
                  if (chosenAsset && assignedColleague && assignedColleague.id !== (currentUserEmployee?.id || myEmpId)) {
                    return (
                      <div className="mt-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold">تقديم بلاغ لجهاز زميل:</span>
                          <span className="block text-[11px] mt-0.5">
                            تم اختيار جهاز الزميل (<strong>{assignedColleague.full_name}</strong>)، وسيتم تسجيل اسمك كمقدم البلاغ الفعلي ({currentUserEmployee?.full_name || currentUser?.employee?.full_name || 'مقدم البلاغ'}).
                          </span>
                        </div>
                      </div>
                    );
                  }
                  return null;
                })()}
              </div>
            </div>

            <div className="shrink-0 p-3 sm:p-4 border-t border-gray-100/90 bg-white/90 flex flex-col-reverse sm:flex-row gap-2">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl glass-button-t4 text-xs font-semibold"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="w-full sm:flex-1 py-2.5 rounded-xl bg-[#4A90D9] text-white text-xs font-bold hover:bg-[#3b7dc1] active:scale-95 transition-all shadow-md shadow-[#4A90D9]/20"
              >
                إنشاء البلاغ محلياً
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Printable Parts Request Modal (A5 Portrait PDF & High-Res JPG Export) */}
      <PrintablePartsRequestModal
        isOpen={showPrintModal}
        onClose={() => setShowPrintModal(false)}
        ticket={selectedTicket}
        inventoryItems={inventoryItems}
        highlightLines={printHighlightLines.length > 0 ? printHighlightLines : undefined}
      />
    </div>
  );
};
