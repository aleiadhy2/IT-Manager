import React, { useState } from 'react';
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
} from 'lucide-react';
import { db } from '../data/localDb';
import { MaintenanceTicket, TicketPriority, TicketStatus } from '../types';

interface TicketsViewProps {
  onOpenNewTicketModal?: () => void;
}

export const TicketsView: React.FC<TicketsViewProps> = () => {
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

  const currentUser = db.getCurrentUser();
  const tickets = db.getTickets();
  const assets = db.getAssets();
  const employees = db.getEmployees();
  const inventoryItems = db.getInventoryItems();

  const filteredTickets = tickets.filter((t) => {
    if (filterStatus !== 'all' && t.status !== filterStatus) return false;
    if (filterPriority !== 'all' && t.priority !== filterPriority) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchNum = t.ticket_number.toLowerCase().includes(q);
      const matchSubj = t.subject.toLowerCase().includes(q);
      const matchReq = t.requester?.full_name.toLowerCase().includes(q);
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
      if (selectedTicket && selectedTicket.id === updated.id) {
        setSelectedTicket(updated);
      }
      setEditingTicket(null);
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
    action: 'accept' | 'request_parts' | 'approve_parts' | 'partial_approve_parts' | 'reject_parts' | 'submit_completion' | 'approve_completion' | 'return_for_revision' | 'cancel' | 'resubmit'
  ) => {
    if (!selectedTicket) return;
    setActionError(null);
    setActionSuccess(null);

    try {
      const updated = db.transitionTicket(selectedTicket.id, action, {
        comment: actionComment,
        rating: completionRating,
        returnReason: returnReason,
        completionSummary: actionComment,
        partLines: partLines.length > 0 ? partLines : undefined,
      });
      setSelectedTicket(updated);
      setActionSuccess('تم تحديث حالة التذكرة وحفظها محلياً بنجاح!');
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
    <div className="space-y-6">
      {/* Top Bar with Title and Create Button */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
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
          className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#4A90D9] hover:bg-[#3b7dc1] text-white text-xs sm:text-sm font-bold shadow-md shadow-[#4A90D9]/20 transition-all active:scale-95"
        >
          <Plus className="w-4 h-4" />
          <span>فتح بلاغ صيانة جديد</span>
        </button>
      </div>

      {/* Filters & Search Row */}
      <div className="glass-card-t1 rounded-2xl p-4 border border-white/80 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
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
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-white/60 rounded-xl border border-white/50">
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
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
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
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredTickets.map((ticket) => {
          const isSavedLocallyOnly = ticket.server_version === 0;

          return (
            <div
              key={ticket.id}
              onClick={() => setSelectedTicket(ticket)}
              className="glass-card-t2 hover:bg-white/95 rounded-3xl p-5 border border-white/70 shadow-sm hover:shadow-md transition-all cursor-pointer flex flex-col justify-between space-y-4 group"
            >
              <div className="space-y-3">
                {/* Header: Ticket Number, Sync Chip, Priority */}
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-extrabold text-[#4A90D9] bg-[#D6E8FA]/70 px-2.5 py-1 rounded-xl border border-[#4A90D9]/20">
                    {ticket.ticket_number}
                  </span>

                  <div className="flex items-center gap-1.5">
                    {/* Local vs Synced Badge (Section 11 requirement) */}
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                        isSavedLocallyOnly
                          ? 'bg-amber-100/80 text-amber-900 border-amber-300'
                          : 'bg-emerald-100/80 text-emerald-800 border-emerald-300'
                      }`}
                    >
                      {isSavedLocallyOnly ? 'محفوظ محلياً' : 'متزامن'}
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
                  <h3 className="text-sm sm:text-base font-bold text-[#1A1A2E] group-hover:text-[#4A90D9] transition-colors">
                    {ticket.subject}
                  </h3>
                  <p className="text-xs text-[#4A4A5A] line-clamp-2 mt-1 leading-relaxed">
                    {ticket.description}
                  </p>
                </div>

                {/* Requester & Asset Meta */}
                <div className="pt-2 border-t border-white/40 space-y-1.5 text-[11px] text-[#4A4A5A]">
                  <div className="flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-[#8E8E93]" />
                    <span className="font-medium">مقدم الطلب:</span>
                    <span className="font-semibold text-[#1A1A2E]">{ticket.requester?.full_name}</span>
                  </div>
                  {ticket.asset && (
                    <div className="flex items-center gap-1.5">
                      <Tag className="w-3.5 h-3.5 text-[#8E8E93]" />
                      <span className="font-medium">الأصل التقني:</span>
                      <span className="font-semibold text-[#1A1A2E]">{ticket.asset.display_name} ({ticket.asset.asset_tag})</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Status Footer */}
              <div className="flex items-center justify-between pt-2 border-t border-white/60">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`w-2 h-2 rounded-full ${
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
                      ? 'بانتظار قطع الغيار'
                      : ticket.status === 'parts_approved'
                      ? 'تم اعتماد القطع'
                      : ticket.status === 'completion_submitted'
                      ? 'بانتظار الاعتماد'
                      : ticket.status === 'completed'
                      ? `مكتمل (${ticket.completion_rating}/10)`
                      : ticket.status === 'returned_for_revision'
                      ? 'معاد للمراجعة'
                      : ticket.status}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-mono text-[#8E8E93] ml-2">
                    {new Date(ticket.created_at).toLocaleDateString('ar-SA')}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      openEditTicketModal(ticket);
                    }}
                    className="px-2 py-1 rounded-lg glass-button-t4 text-[11px] font-bold text-[#4A90D9] hover:bg-blue-50"
                  >
                    تعديل
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteTicket(ticket.id);
                    }}
                    className="px-2 py-1 rounded-lg glass-button-t4 text-[11px] font-bold text-rose-600 hover:bg-rose-50"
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
        <div className="glass-card-t1 rounded-3xl p-12 text-center space-y-3">
          <Wrench className="w-12 h-12 text-[#8E8E93] mx-auto opacity-50" />
          <h3 className="text-base font-bold text-[#1A1A2E]">لا توجد تذاكر صيانة مطابقة</h3>
          <p className="text-xs text-[#4A4A5A]">جرّب تغيير فلاتر البحث أو أنشئ بلاغ صيانة جديد.</p>
        </div>
      )}

      {/* TICKET DETAILS & STATE MACHINE TRANSITION MODAL */}
      {selectedTicket && (
        <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="glass-card-t1 rounded-3xl max-w-2xl w-full p-6 sm:p-8 space-y-6 border border-white shadow-2xl animate-in fade-in duration-200">
            {/* Modal Header */}
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-extrabold text-[#4A90D9] bg-blue-50 px-3 py-1 rounded-xl border border-blue-200">
                    {selectedTicket.ticket_number}
                  </span>
                  <span className="text-xs font-bold px-3 py-1 rounded-xl bg-purple-100 text-purple-800">
                    الحالة: {selectedTicket.status}
                  </span>
                </div>
                <h2 className="text-lg sm:text-xl font-bold text-[#1A1A2E] mt-2">
                  {selectedTicket.subject}
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => openEditTicketModal(selectedTicket)}
                  className="px-3 py-1.5 rounded-xl glass-button-t4 text-xs font-bold text-[#4A90D9] hover:bg-blue-50"
                >
                  تعديل البيانات
                </button>
                <button
                  onClick={() => handleDeleteTicket(selectedTicket.id)}
                  className="px-3 py-1.5 rounded-xl glass-button-t4 text-xs font-bold text-rose-600 hover:bg-rose-50"
                >
                  حذف
                </button>
                <button
                  onClick={() => setSelectedTicket(null)}
                  className="p-2 rounded-xl hover:bg-black/5 text-[#8E8E93]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Notifications / Alerts within transition */}
            {actionError && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{actionError}</span>
              </div>
            )}
            {actionSuccess && (
              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{actionSuccess}</span>
              </div>
            )}

            {/* Ticket Info details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-white/60 border border-white/80 text-xs">
              <div>
                <span className="text-[#8E8E93] block">مقدم البلاغ:</span>
                <span className="font-bold text-[#1A1A2E]">{selectedTicket.requester?.full_name}</span>
              </div>
              <div>
                <span className="text-[#8E8E93] block">الأولوية والتصنيف:</span>
                <span className="font-bold text-[#1A1A2E]">{selectedTicket.priority} · {selectedTicket.issue_category}</span>
              </div>
              <div>
                <span className="text-[#8E8E93] block">المهندس المعين:</span>
                <span className="font-bold text-[#1A1A2E]">{selectedTicket.technician?.full_name || 'لم يُعين بعد'}</span>
              </div>
              <div>
                <span className="text-[#8E8E93] block">الأصل المرتبط:</span>
                <span className="font-bold text-[#1A1A2E]">{selectedTicket.asset?.display_name || 'غير محدد'}</span>
              </div>
            </div>

            {/* Description */}
            <div className="space-y-1">
              <span className="text-xs font-bold text-[#1A1A2E]">تفاصيل البلاغ:</span>
              <p className="text-xs text-[#4A4A5A] p-3 rounded-xl bg-white/50 border border-white/40 leading-relaxed">
                {selectedTicket.description}
              </p>
            </div>

            {/* If returned for revision */}
            {selectedTicket.return_reason && (
              <div className="p-3.5 rounded-2xl bg-rose-50/80 border border-rose-200 text-rose-900 text-xs space-y-1">
                <span className="font-bold block">ملاحظات الإعادة للمراجعة:</span>
                <p>{selectedTicket.return_reason}</p>
              </div>
            )}

            {/* State Machine Transition Actions (Protected by RBAC) */}
            <div className="p-4 rounded-2xl bg-[#EDE6FA]/50 border border-[#B8A9E8]/40 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-[#1A1A2E]">إجراءات التحول وآلة الحالة (State Machine)</h4>
                <span className="text-[11px] font-mono text-[#8E8E93]">الدور الحالي: {currentUser?.role}</span>
              </div>

              {/* Action: Accept (for technician) */}
              {selectedTicket.status === 'submitted' && (
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => handleTransition('accept')}
                    className="px-4 py-2 rounded-xl bg-[#4A90D9] text-white text-xs font-bold hover:bg-[#3b7dc1]"
                  >
                    قبول التذكرة وبدء الصيانة
                  </button>
                  <button
                    onClick={() => handleTransition('cancel')}
                    className="px-4 py-2 rounded-xl glass-button-t4 text-rose-700 text-xs font-bold"
                  >
                    إلغاء التذكرة
                  </button>
                </div>
              )}

              {/* Action: Request parts / Submit completion (if in progress) */}
              {(selectedTicket.status === 'in_progress' || selectedTicket.status === 'parts_approved' || selectedTicket.status === 'parts_rejected') && (
                <div className="space-y-3">
                  {/* Part request subsection */}
                  <div className="p-3 rounded-xl bg-white/70 border border-white/60 space-y-2">
                    <span className="text-xs font-bold text-[#1A1A2E] block">طلب قطع غيار من المخزون:</span>
                    <div className="flex gap-2">
                      <select
                        value={requestPartItem}
                        onChange={(e) => setRequestPartItem(e.target.value)}
                        className="flex-1 px-3 py-1.5 rounded-lg bg-white border border-gray-200 text-xs"
                      >
                        <option value="">اختر قطعة الغيار من المخزون...</option>
                        {inventoryItems.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name_ar} (المتاح: {(item.balance?.onHand || 0) - (item.balance?.reserved || 0)})
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min="1"
                        value={requestPartQty}
                        onChange={(e) => setRequestPartQty(Number(e.target.value))}
                        className="w-20 px-3 py-1.5 rounded-lg bg-white border border-gray-200 text-xs text-center"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!requestPartItem) return;
                          setPartLines([...partLines, { itemId: requestPartItem, requestedQty: requestPartQty }]);
                          setRequestPartItem('');
                          setRequestPartQty(1);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-gray-900 text-white text-xs font-bold"
                      >
                        إضافة
                      </button>
                    </div>

                    {partLines.length > 0 && (
                      <div className="space-y-1 pt-2">
                        {partLines.map((pl, idx) => (
                          <div key={idx} className="flex items-center justify-between text-xs bg-white p-2 rounded-lg border">
                            <span>{inventoryItems.find((i) => i.id === pl.itemId)?.name_ar}</span>
                            <span className="font-bold">الكمية: {pl.requestedQty}</span>
                          </div>
                        ))}
                        <button
                          onClick={() => handleTransition('request_parts')}
                          className="mt-2 w-full py-2 rounded-xl bg-amber-500 text-white text-xs font-bold hover:bg-amber-600"
                        >
                          إرسال طلب قطع الغيار للمطابقة والاعتماد
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Submit completion */}
                  <div className="space-y-2 pt-2">
                    <textarea
                      placeholder="ملخص الأعمال المنجزة للإغلاق..."
                      value={actionComment}
                      onChange={(e) => setActionComment(e.target.value)}
                      className="w-full p-2.5 rounded-xl bg-white/80 border border-white text-xs focus:outline-none"
                      rows={2}
                    />
                    <button
                      onClick={() => handleTransition('submit_completion')}
                      className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
                    >
                      تقديم إشعار انتهاء الصيانة للمراجعة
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

                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => handleTransition('approve_parts')}
                      className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
                    >
                      اعتماد الصرف بالكامل وحجز القطع
                    </button>
                    <button
                      onClick={() => handleTransition('reject_parts')}
                      className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700"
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
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-semibold text-[#4A4A5A]">تقييم الجودة:</span>
                    <input
                      type="range"
                      min="0"
                      max="10"
                      value={completionRating}
                      onChange={(e) => setCompletionRating(Number(e.target.value))}
                      className="flex-1"
                    />
                    <span className="font-bold font-mono text-sm px-3 py-1 bg-white rounded-lg border">
                      {completionRating} / 10
                    </span>
                  </div>

                  <div className="space-y-2 pt-2">
                    <input
                      type="text"
                      placeholder="في حال الإرجاع: اكتب سبب الإرجاع الإلزامي..."
                      value={returnReason}
                      onChange={(e) => setReturnReason(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs"
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleTransition('approve_completion')}
                        className="flex-1 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
                      >
                        اعتماد الإنجاز وإغلاق البلاغ
                      </button>
                      <button
                        onClick={() => handleTransition('return_for_revision')}
                        className="flex-1 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700"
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
                  className="px-4 py-2 rounded-xl bg-[#4A90D9] text-white text-xs font-bold"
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
              <div className="max-h-36 overflow-y-auto space-y-2 p-2 rounded-2xl bg-white/50 border border-white/60">
                {ticketHistory.map((h) => (
                  <div key={h.id} className="text-[11px] p-2 rounded-xl bg-white/80 border border-white/80 flex items-center justify-between">
                    <div>
                      <span className="font-bold text-[#1A1A2E]">{h.action}</span>
                      <span className="text-[#8E8E93] mr-2">({h.from_status || 'البداية'} → {h.to_status})</span>
                      {h.comment && <p className="text-gray-600 mt-0.5">{h.comment}</p>}
                    </div>
                    <span className="font-mono text-[#8E8E93] text-[10px]">
                      {new Date(h.created_at).toLocaleTimeString('ar-SA')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CREATE NEW TICKET MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateTicket}
            className="glass-card-t1 rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-4 border border-white shadow-2xl animate-in zoom-in-95 duration-150"
          >
            <div className="flex items-center justify-between border-b pb-3 border-gray-100">
              <h3 className="text-base sm:text-lg font-bold text-[#1A1A2E]">فتح بلاغ صيانة جديد</h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-[#1A1A2E] block mb-1">موضوع العطل / البلاغ *</label>
                <input
                  type="text"
                  required
                  placeholder="مثال: عطل في إقلاع حاسوب العمليات"
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs focus:ring-2 focus:ring-[#4A90D9] focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-[#1A1A2E] block mb-1">وصف العطل بالتفصيل</label>
                <textarea
                  rows={3}
                  placeholder="أدخل الأعراض والملاحظات الفنية..."
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs focus:ring-2 focus:ring-[#4A90D9] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-[#1A1A2E] block mb-1">درجة الأولوية</label>
                  <select
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value as TicketPriority)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs"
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
                    className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs"
                  >
                    <option value="أجهزة وطرفيات">أجهزة وطرفيات</option>
                    <option value="شبكات واتصالات">شبكات واتصالات</option>
                    <option value="أنظمة وبرمجيات">أنظمة وبرمجيات</option>
                    <option value="طابعات ومستلزمات">طابعات ومستلزمات</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-[#1A1A2E] block mb-1">الأصل التقني المرتبط (اختياري)</label>
                <select
                  value={newAssetId}
                  onChange={(e) => setNewAssetId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs"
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

            <div className="flex gap-2 pt-3 border-t border-gray-100">
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-[#4A90D9] text-white text-xs font-bold hover:bg-[#3b7dc1]"
              >
                إنشاء البلاغ محلياً
              </button>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2.5 rounded-xl glass-button-t4 text-xs font-semibold"
              >
                إلغاء
              </button>
            </div>
          </form>
        </div>
      )}

      {/* EDIT TICKET MODAL */}
      {editingTicket && (
        <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleUpdateTicket}
            className="glass-card-t1 rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-4 border border-white shadow-2xl animate-in zoom-in-95 duration-150"
          >
            <div className="flex items-center justify-between border-b pb-3 border-gray-100">
              <div>
                <span className="font-mono text-xs font-bold text-[#4A90D9] block">{editingTicket.ticket_number}</span>
                <h3 className="text-base sm:text-lg font-bold text-[#1A1A2E]">تعديل بيانات البلاغ</h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingTicket(null)}
                className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-[#1A1A2E] block mb-1">موضوع العطل / البلاغ *</label>
                <input
                  type="text"
                  required
                  value={editSubject}
                  onChange={(e) => setEditSubject(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs focus:ring-2 focus:ring-[#4A90D9] focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-[#1A1A2E] block mb-1">تفاصيل وملاحظات العطل</label>
                <textarea
                  rows={3}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs focus:ring-2 focus:ring-[#4A90D9] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-[#1A1A2E] block mb-1">درجة الأولوية</label>
                  <select
                    value={editPriority}
                    onChange={(e) => setEditPriority(e.target.value as TicketPriority)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs"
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
                    className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs"
                  >
                    <option value="أجهزة وطرفيات">أجهزة وطرفيات</option>
                    <option value="شبكات واتصالات">شبكات واتصالات</option>
                    <option value="أنظمة وبرمجيات">أنظمة وبرمجيات</option>
                    <option value="طابعات ومستلزمات">طابعات ومستلزمات</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-[#1A1A2E] block mb-1">الأصل التقني المرتبط</label>
                  <select
                    value={editAssetId}
                    onChange={(e) => setEditAssetId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs"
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
                  <label className="text-xs font-bold text-[#1A1A2E] block mb-1">المهندس المعين</label>
                  <select
                    value={editTechnicianId}
                    onChange={(e) => setEditTechnicianId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs"
                  >
                    <option value="">-- غير معين --</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.full_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-3 border-t border-gray-100">
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-[#4A90D9] text-white text-xs font-bold hover:bg-[#3b7dc1]"
              >
                حفظ التعديلات
              </button>
              {currentUser?.role === 'system_admin' && (
                <button
                  type="button"
                  onClick={() => {
                    handleDeleteTicket(editingTicket.id);
                    setEditingTicket(null);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-bold flex items-center gap-1.5 transition-all"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>حذف التذكرة</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setEditingTicket(null)}
                className="px-4 py-2.5 rounded-xl glass-button-t4 text-xs font-semibold"
              >
                إلغاء
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
