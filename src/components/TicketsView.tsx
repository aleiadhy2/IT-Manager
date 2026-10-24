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
} from 'lucide-react';
import { db } from '../data/localDb';
import { MaintenanceTicket, TicketPriority, TicketStatus } from '../types';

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
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // New Ticket form state
  const [newSubject, setNewSubject] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newPriority, setNewPriority] = useState<TicketPriority>('medium');
  const [newCategory, setNewCategory] = useState('أجهزة وطرفيات');
  const [newAssetId, setNewAssetId] = useState('');
  const [engineerScope, setEngineerScope] = useState<'all_scope' | 'my_assigned' | 'unassigned'>('all_scope');

  const currentUser = db.getCurrentUser();
  const tickets = db.getTickets();
  const assets = db.getAssets();
  const employees = db.getEmployees();
  const inventoryItems = db.getInventoryItems();

  const userRole = currentUser?.role || 'system_admin';
  const myEmpId = currentUser?.employee_id || '';
  const myUserId = currentUser?.id || '';

  // Synchronize active open ticket modal reactively when DB changes
  useEffect(() => {
    if (selectedTicket) {
      const fresh = db.getTicketById(selectedTicket.id);
      if (fresh) {
        setSelectedTicket(fresh);
      }
    }
  }, [dbRevision]);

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

    // 2. Status & Priority & Search
    if (filterStatus !== 'all' && t.status !== filterStatus) return false;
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
      db.saveTicket({
        subject: newSubject.trim(),
        description: newDescription.trim(),
        priority: newPriority,
        issue_category: newCategory,
        asset_id: newAssetId || null,
        requester_employee_id: currentUser?.employee_id || employees[0]?.id || 'emp-001',
      });
      setShowCreateModal(false);
      setNewSubject('');
      setNewDescription('');
      setNewAssetId('');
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
            { id: 'all', label: 'الكل' },
            { id: 'submitted', label: 'مقدمة' },
            { id: 'in_progress', label: 'قيد التنفيذ' },
            { id: 'awaiting_parts_approval', label: 'قطع الغيار' },
            { id: 'completion_submitted', label: 'مراجعة الإنجاز' },
            { id: 'completed', label: 'مكتملة' },
            { id: 'returned_for_revision', label: 'معادة' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilterStatus(tab.id)}
              className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                filterStatus === tab.id
                  ? 'bg-[#4A90D9] text-white shadow-sm'
                  : 'text-[#4A4A5A] hover:text-[#1A1A2E]'
              }`}
            >
              {tab.label}
            </button>
          ))}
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
                  <div className="flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-[#8E8E93] shrink-0" />
                    <span className="font-medium">مقدم الطلب:</span>
                    <span className="font-semibold text-[#1A1A2E] truncate">{ticket.requester?.full_name}</span>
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
                        : 'bg-blue-500'
                    }`}
                  />
                  <span className="text-xs font-bold text-[#1A1A2E]">
                    {ticket.status === 'submitted'
                      ? 'تم التقديم'
                      : ticket.status === 'in_progress'
                      ? 'قيد التنفيذ'
                      : ticket.status === 'awaiting_parts_approval'
                      ? 'قطع الغيار'
                      : ticket.status === 'parts_approved'
                      ? 'اعتماد القطع'
                      : ticket.status === 'completion_submitted'
                      ? 'مراجعة الإنجاز'
                      : ticket.status === 'completed'
                      ? `مكتمل (${ticket.completion_rating}/10)`
                      : ticket.status === 'returned_for_revision'
                      ? 'معاد للمراجعة'
                      : ticket.status}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      openEditTicketModal(ticket);
                    }}
                    className="px-2.5 py-1 rounded-lg glass-button-t4 text-[11px] font-bold text-[#4A90D9] hover:bg-blue-50"
                  >
                    تعديل
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteTicket(ticket.id);
                    }}
                    className="px-2.5 py-1 rounded-lg glass-button-t4 text-[11px] font-bold text-rose-600 hover:bg-rose-50"
                  >
                    حذف
                  </button>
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
                        : 'bg-purple-50 text-purple-800 border-purple-200'
                    }`}
                  >
                    الحالة: {selectedTicket.status === 'submitted' ? 'مقدمة' : selectedTicket.status === 'in_progress' ? 'قيد التنفيذ' : selectedTicket.status === 'awaiting_parts_approval' ? 'قطع الغيار' : selectedTicket.status === 'completed' ? 'مكتملة' : selectedTicket.status}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => openEditTicketModal(selectedTicket)}
                    className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#4A90D9] border border-blue-200 text-xs font-bold flex items-center gap-1 transition-all"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span className="hidden xs:inline">تعديل</span>
                  </button>
                  <button
                    onClick={() => handleDeleteTicket(selectedTicket.id)}
                    className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-bold transition-all"
                    title="حذف التذكرة"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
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

                    {/* Quick Inline Reassign Dropdown for Admins / Managers */}
                    {(userRole === 'system_admin' || userRole === 'approval_authority') && (
                      <div className="flex items-center gap-1.5 w-full sm:w-auto">
                        <select
                          value={selectedTicket.assigned_technician_id || ''}
                          onChange={(e) => handleAssignEngineer(e.target.value || null)}
                          className="w-full sm:w-auto px-3 py-1.5 rounded-xl bg-white border border-gray-300 text-xs font-bold text-[#1A1A2E] shadow-2xs focus:ring-2 focus:ring-[#4A90D9] focus:outline-none"
                        >
                          <option value="">-- تعيين مهندس مباشرة --</option>
                          {employees.map((emp) => (
                            <option key={emp.id} value={emp.id}>
                              {emp.full_name} {emp.position ? `(${emp.position.name})` : ''}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {/* Unassign button if already assigned and user is admin */}
                    {userRole === 'system_admin' && selectedTicket.assigned_technician_id && (
                      <button
                        onClick={() => handleAssignEngineer(null)}
                        className="px-2.5 py-1.5 rounded-xl bg-white/90 hover:bg-rose-50 text-rose-600 border border-gray-200 text-xs font-bold transition-all"
                        title="إلغاء التعيين"
                      >
                        إلغاء التعيين
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Ticket Information Grid (Responsive 1-col on mobile, 2-col on desktop) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 p-3.5 sm:p-4 rounded-2xl bg-white/70 border border-white/80 text-xs shadow-2xs">
                <div className="p-2.5 rounded-xl bg-gray-50/70 border border-gray-100">
                  <span className="text-[#8E8E93] block text-[11px] font-semibold">مقدم البلاغ:</span>
                  <span className="font-extrabold text-[#1A1A2E] text-xs sm:text-sm block mt-0.5 truncate">
                    {selectedTicket.requester?.full_name || 'غير معروف'}
                  </span>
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
              <div className="p-4 rounded-2xl bg-[#EDE6FA]/50 border border-[#B8A9E8]/40 space-y-3.5">
                <div className="flex flex-col xs:flex-row items-start xs:items-center justify-between gap-1">
                  <h4 className="text-xs font-extrabold text-[#1A1A2E]">
                    إجراءات دورة حياة البلاغ (State Machine)
                  </h4>
                  <span className="text-[11px] font-mono text-[#4A4A5A]">
                    الدور: {currentUser?.role}
                  </span>
                </div>

                {/* Action: Accept (for technician) */}
                {selectedTicket.status === 'submitted' && (
                  <div className="flex flex-col sm:flex-row gap-2">
                    <button
                      onClick={() => handleTransition('accept')}
                      className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-[#4A90D9] text-white text-xs font-bold hover:bg-[#3b7dc1] active:scale-95 transition-all shadow-xs"
                    >
                      قبول التذكرة وبدء الصيانة
                    </button>
                    <button
                      onClick={() => handleTransition('cancel')}
                      className="w-full sm:w-auto px-4 py-2.5 rounded-xl glass-button-t4 text-rose-700 text-xs font-bold active:scale-95 transition-all"
                    >
                      إلغاء التذكرة
                    </button>
                  </div>
                )}

                {/* Action: Request parts / Submit completion (if in progress) */}
                {(selectedTicket.status === 'in_progress' ||
                  selectedTicket.status === 'parts_approved' ||
                  selectedTicket.status === 'parts_rejected') && (
                  <div className="space-y-3">
                    {/* Part request subsection */}
                    <div className="p-3 rounded-xl bg-white/80 border border-white/70 space-y-2">
                      <span className="text-xs font-bold text-[#1A1A2E] block">طلب قطع غيار من المخزون:</span>
                      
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
                            onChange={(e) => setRequestPartQty(Number(e.target.value))}
                            className="w-20 px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs text-center font-bold"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (!requestPartItem) return;
                              setPartLines([...partLines, { itemId: requestPartItem, requestedQty: requestPartQty }]);
                              setRequestPartItem('');
                              setRequestPartQty(1);
                            }}
                            className="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-gray-900 text-white text-xs font-bold active:scale-95 transition-all"
                          >
                            إضافة
                          </button>
                        </div>
                      </div>

                      {partLines.length > 0 && (
                        <div className="space-y-1.5 pt-2">
                          {partLines.map((pl, idx) => (
                            <div
                              key={idx}
                              className="flex items-center justify-between text-xs bg-white p-2.5 rounded-xl border border-gray-200"
                            >
                              <span className="font-semibold text-[#1A1A2E]">
                                {inventoryItems.find((i) => i.id === pl.itemId)?.name_ar}
                              </span>
                              <span className="font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-lg">
                                الكمية: {pl.requestedQty}
                              </span>
                            </div>
                          ))}
                          <button
                            onClick={() => handleTransition('request_parts')}
                            className="mt-2 w-full py-2.5 rounded-xl bg-amber-500 text-white text-xs font-bold hover:bg-amber-600 active:scale-95 transition-all shadow-xs"
                          >
                            إرسال طلب قطع الغيار للمطابقة والاعتماد
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Submit completion */}
                    <div className="space-y-2 pt-1">
                      <textarea
                        placeholder="ملخص الأعمال المنجزة للإغلاق..."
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

                {/* Action: Approval Authority Review of parts */}
                {selectedTicket.status === 'awaiting_parts_approval' && (
                  <div className="space-y-3">
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs space-y-2">
                      <span className="font-bold text-amber-900 block">طلب قطع الغيار بانتظار الاعتماد:</span>
                      {selectedTicket.partRequests?.map((pr) => (
                        <div key={pr.id} className="space-y-1">
                          {pr.lines?.map((line: any) => (
                            <div key={line.id} className="flex justify-between font-semibold">
                              <span>{inventoryItems.find((i) => i.id === line.inventory_item_id)?.name_ar}</span>
                              <span>الكمية المطلوبة: {line.quantity_requested}</span>
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <button
                        onClick={() => handleTransition('approve_parts')}
                        className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 active:scale-95 transition-all shadow-xs"
                      >
                        اعتماد الصرف بالكامل وحجز القطع
                      </button>
                      <button
                        onClick={() => handleTransition('reject_parts')}
                        className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 active:scale-95 transition-all shadow-xs"
                      >
                        رفض طلب الصرف
                      </button>
                    </div>
                  </div>
                )}

                {/* Action: Completion Review & Rating (Approval Authority) */}
                {selectedTicket.status === 'completion_submitted' && (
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
              </div>

              {/* Ticket Status History Timeline (Audit Trail) */}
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
                    المهندس المعين (تحديث فوري)
                  </label>
                  <select
                    value={editTechnicianId}
                    onChange={(e) => setEditTechnicianId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-white border border-gray-200 text-xs font-semibold focus:ring-2 focus:ring-[#4A90D9] focus:outline-none"
                  >
                    <option value="">-- غير معين (شاغر) --</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.full_name} {emp.position ? `(${emp.position.name})` : ''}
                      </option>
                    ))}
                  </select>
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
                <label className="text-xs font-bold text-[#1A1A2E] block mb-1">
                  الأصل التقني المرتبط (اختياري)
                </label>
                <select
                  value={newAssetId}
                  onChange={(e) => setNewAssetId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-white border border-gray-200 text-xs focus:ring-2 focus:ring-[#4A90D9] focus:outline-none"
                >
                  <option value="">-- بدون ارتباط بأصل محدد --</option>
                  {assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.display_name} ({a.asset_tag})
                    </option>
                  ))}
                </select>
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
    </div>
  );
};
