/**
 * Official Requests Management View (إدارة الطلبات الرسمية)
 * System Admin screen for managing official requests and sub-items.
 */

import React, { useState } from 'react';
import {
  FileText,
  Plus,
  Search,
  CheckCircle2,
  AlertTriangle,
  X,
  Edit2,
  Trash2,
  Layers,
  Calendar,
  User,
  Tag,
  Lock,
} from 'lucide-react';
import { db } from '../data/localDb';
import { OfficialRequest, OfficialRequestStatus, OfficialRequestType, Employee } from '../types';
import { useConfirm } from '../context/ConfirmContext';

export const OfficialRequestsView: React.FC = () => {
  const { confirmDialog } = useConfirm();
  const currentUser = db.getCurrentUser();
  const employees = db.getEmployees();
  const masterItems = db.getItemCatalogs().filter((i) => i.is_active);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [showModal, setShowModal] = useState(false);
  const [editingRequest, setEditingRequest] = useState<OfficialRequest | null>(null);

  // Form State
  const [reqNumber, setReqNumber] = useState(`REQ-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`);
  const [reqDate, setReqDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [submittedToId, setSubmittedToId] = useState<string>(employees[0]?.id || '');
  const [reqType, setReqType] = useState<OfficialRequestType>('قطع غيار');
  const [reqStatus, setReqStatus] = useState<OfficialRequestStatus>('تم التقديم');
  const [statusNotes, setStatusNotes] = useState('');
  const [generalNotes, setGeneralNotes] = useState('');

  // Sub-items / Lines
  const [lines, setLines] = useState<{ id: string; item_description: string; quantity: number; notes: string }[]>([
    { id: '1', item_description: '', quantity: 1, notes: '' },
  ]);

  const requests = db.getOfficialRequests();

  const filteredRequests = requests.filter((req) => {
    if (statusFilter !== 'all' && req.status !== statusFilter) return false;
    if (typeFilter !== 'all' && req.request_type !== typeFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchNum = req.request_number.toLowerCase().includes(q);
      const matchNotes = (req.general_notes || '').toLowerCase().includes(q);
      if (!matchNum && !matchNotes) return false;
    }
    return true;
  });

  const handleAddLine = () => {
    setLines([...lines, { id: Date.now().toString(), item_description: '', quantity: 1, notes: '' }]);
  };

  const handleRemoveLine = (id: string) => {
    if (lines.length === 1) return;
    setLines(lines.filter((l) => l.id !== id));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqNumber.trim() || lines.some((l) => !l.item_description.trim())) {
      alert('يرجى التأكد من إدخال رقم الطلب ووصف العناصر الفرعية بشكل صحيح');
      return;
    }

    const saveRequest = () => {
      try {
        db.saveOfficialRequest(
          {
            id: editingRequest ? editingRequest.id : undefined,
            request_number: reqNumber.trim(),
            request_date: new Date(reqDate).getTime(),
            submitted_to_employee_id: submittedToId,
            request_type: reqType,
            status: reqStatus,
            status_notes: statusNotes.trim() || null,
            general_notes: generalNotes.trim() || null,
          },
          lines.map((l) => ({
            item_description: l.item_description.trim(),
            quantity: l.quantity,
            notes: l.notes.trim() || undefined,
          }))
        );

        setShowModal(false);
        setEditingRequest(null);
        resetForm();
      } catch (err: any) {
        alert(err.message || 'خطأ أثناء حفظ الطلب الرسمي');
      }
    };

    if (editingRequest) {
      confirmDialog({
        title: 'تأكيد تعديل الطلب الرسمي',
        message: `هل أنت متأكد من حفظ التعديلات على الطلب الرسمي رقم "${reqNumber.trim()}" (الحالة: ${reqStatus})؟`,
        confirmText: 'نعم، حفظ التعديلات',
        variant: 'warning',
        onConfirm: saveRequest,
      });
      return;
    }

    saveRequest();
  };

  const resetForm = () => {
    setReqNumber(`REQ-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`);
    setReqDate(new Date().toISOString().split('T')[0]);
    setSubmittedToId(employees[0]?.id || '');
    setReqType('قطع غيار');
    setReqStatus('تم التقديم');
    setStatusNotes('');
    setGeneralNotes('');
    setLines([{ id: '1', item_description: '', quantity: 1, notes: '' }]);
  };

  const openEdit = (req: OfficialRequest) => {
    if (req.status === 'اعتماد' || req.status === 'مكتمل') {
      return;
    }
    setEditingRequest(req);
    setReqNumber(req.request_number);
    setReqDate(new Date(req.request_date).toISOString().split('T')[0]);
    setSubmittedToId(req.submitted_to_employee_id);
    setReqType(req.request_type);
    setReqStatus(req.status);
    setStatusNotes(req.status_notes || '');
    setGeneralNotes(req.general_notes || '');
    setLines(
      req.lines && req.lines.length > 0
        ? req.lines.map((l) => ({ id: l.id, item_description: l.item_description, quantity: l.quantity, notes: l.notes || '' }))
        : [{ id: '1', item_description: '', quantity: 1, notes: '' }]
    );
    setShowModal(true);
  };

  const handleDeleteRequest = (req: OfficialRequest) => {
    confirmDialog({
      title: 'تأكيد حذف الطلب الرسمي',
      message: `هل أنت متأكد من رغبتك في حذف الطلب رقم "${req.request_number}" من نوع (${req.request_type})؟\n(ملاحظة: هذا الإجراء لا يمكن التراجع عنه)`,
      onConfirm: () => {
        try {
          db.deleteOfficialRequest(req.id);
        } catch (e: any) {
          console.error('Error deleting request:', e);
        }
      },
    });
  };

  const getStatusBadge = (status: OfficialRequestStatus) => {
    switch (status) {
      case 'اعتماد':
        return <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-200">اعتماد</span>;
      case 'مكتمل':
        return <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-teal-100 text-teal-800 border border-teal-200">مكتمل</span>;
      case 'تم التقديم':
        return <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-blue-100 text-blue-800 border border-blue-200">تم التقديم</span>;
      case 'مسودة':
        return <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-amber-100 text-amber-800 border border-amber-200">مسودة</span>;
      case 'ارجاع':
        return <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-rose-100 text-rose-800 border border-rose-200">ارجاع</span>;
      case 'مؤجل':
        return <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-purple-100 text-purple-800 border border-purple-200">مؤجل</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="glass-card-t2 rounded-3xl p-6 sm:p-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border border-white/80 shadow-sm">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#1A1A2E] tracking-tight">
            سجل ومتابعة الطلبات الرسمية وإدارتها
          </h2>
          <p className="text-xs sm:text-sm text-[#4A4A5A] mt-1">
            إضافة وتعديل الطلبات الرسمية، متابعة الحالات (اعتماد، ارجاع، مؤجل)، وتفاصيل العناصر الفرعية بدقة
          </p>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="glass-card-t1 rounded-2xl p-4 border border-white/80 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:max-w-md">
          <Search className="w-4 h-4 text-[#8E8E93] absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="البحث برقم الطلب أو الملاحظات..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pr-9 pl-4 py-2 rounded-xl bg-white/70 border border-white/60 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
          />
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end text-xs">
          <div className="flex items-center gap-2">
            <span className="font-bold text-[#8E8E93]">الحالة:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-white border border-gray-200 font-bold text-[#1A1A2E] cursor-pointer"
            >
              <option value="all">كافة الحالات</option>
              <option value="مسودة">مسودة</option>
              <option value="تم التقديم">تم التقديم</option>
              <option value="اعتماد">اعتماد</option>
              <option value="ارجاع">ارجاع</option>
              <option value="مؤجل">مؤجل</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-bold text-[#8E8E93]">النوع:</span>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-white border border-gray-200 font-bold text-[#1A1A2E] cursor-pointer"
            >
              <option value="all">كافة الأنواع</option>
              <option value="قطع غيار">قطع غيار</option>
              <option value="برمجيات">برمجيات</option>
              <option value="أجهزة">أجهزة</option>
              <option value="أخرى">أخرى</option>
            </select>
          </div>
        </div>
      </div>

      {/* Requests Table */}
      <div className="glass-card-t1 rounded-3xl border border-white/80 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="bg-white/80 border-b border-gray-100 text-[11px] font-extrabold text-[#8E8E93] uppercase tracking-wider">
                <th className="py-3 px-4">رقم الطلب والنوع</th>
                <th className="py-3 px-4">التاريخ</th>
                <th className="py-3 px-4">مقدم إلى</th>
                <th className="py-3 px-4">حالة الطلب وملاحظاتها</th>
                <th className="py-3 px-4">العناصر الفرعية</th>
                <th className="py-3 px-4 text-center">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100/80 text-xs">
              {filteredRequests.map((req) => {
                const submittedEmp = employees.find((e) => e.id === req.submitted_to_employee_id);
                return (
                  <tr key={req.id} className="hover:bg-purple-50/40 transition-colors">
                    <td className="py-3 px-4">
                      <span className="font-mono font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded text-xs block w-max">
                        {req.request_number}
                      </span>
                      <span className="text-[#1A1A2E] font-bold mt-1 block">{req.request_type}</span>
                    </td>
                    <td className="py-3 px-4 font-mono text-[#4A4A5A]">
                      {new Date(req.request_date).toLocaleDateString('ar-SA')}
                    </td>
                    <td className="py-3 px-4 font-semibold text-[#1A1A2E]">
                      {submittedEmp?.full_name || 'غير محدد'}
                    </td>
                    <td className="py-3 px-4">
                      <div className="space-y-1">
                        {getStatusBadge(req.status)}
                        {req.status_notes && (
                          <span className="text-[10px] text-[#4A4A5A] block line-clamp-1">
                            {req.status_notes}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-mono font-bold bg-white px-2.5 py-1 rounded-xl border border-gray-200 text-[#1A1A2E]">
                        {req.lines?.length || 0} عناصر
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      {req.status === 'اعتماد' || req.status === 'مكتمل' ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-100 text-gray-700 border border-gray-200 text-xs font-bold">
                          <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>{req.status === 'اعتماد' ? 'معتمد ومقفل' : 'مكتمل ومقفل'}</span>
                        </span>
                      ) : (
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => openEdit(req)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white hover:bg-purple-600 text-[#1A1A2E] hover:text-white border border-gray-200 hover:border-purple-600 font-bold text-xs shadow-sm transition-all cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5 text-purple-600 group-hover:text-white" />
                            <span>تعديل</span>
                          </button>
                          <button
                            onClick={() => handleDeleteRequest(req)}
                            className="p-1.5 rounded-xl bg-white hover:bg-rose-50 text-rose-500 border border-gray-200 hover:border-rose-200 shadow-sm transition-all cursor-pointer"
                            title="حذف"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {filteredRequests.length === 0 && (
          <div className="p-12 text-center space-y-3">
            <FileText className="w-12 h-12 text-[#8E8E93] mx-auto opacity-50" />
            <h3 className="text-base font-bold text-[#1A1A2E]">لا توجد طلبات رسمية مطابقة</h3>
            <p className="text-xs text-[#4A4A5A]">قم بإضافة طلب رسمي جديد باستخدام الزر أعلاه.</p>
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-md flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="glass-card-t1 rounded-3xl max-w-4xl w-full p-6 sm:p-8 space-y-5 border border-white shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-lg font-extrabold text-[#1A1A2E] flex items-center gap-2">
                <FileText className="w-6 h-6 text-purple-600 bg-purple-100 p-1 rounded-xl" />
                <span>{editingRequest ? 'تعديل الطلب الرسمي' : 'إضافة طلب رسمي جديد'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="w-8 h-8 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-[#1A1A2E] block mb-1">رقم الطلب *</label>
                  <input
                    type="text"
                    required
                    value={reqNumber}
                    onChange={(e) => setReqNumber(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 font-mono font-bold text-[#1A1A2E]"
                  />
                </div>
                <div>
                  <label className="font-bold text-[#1A1A2E] block mb-1">التاريخ *</label>
                  <input
                    type="date"
                    required
                    value={reqDate}
                    onChange={(e) => setReqDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-[#1A1A2E] block mb-1">مقدم إلى (الموظف) *</label>
                  <select
                    value={submittedToId}
                    onChange={(e) => setSubmittedToId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 font-semibold cursor-pointer"
                  >
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>{emp.full_name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-[#1A1A2E] block mb-1">نوع الطلب *</label>
                  <select
                    value={reqType}
                    onChange={(e) => setReqType(e.target.value as OfficialRequestType)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 font-semibold cursor-pointer"
                  >
                    <option value="قطع غيار">قطع غيار</option>
                    <option value="برمجيات">برمجيات</option>
                    <option value="أجهزة">أجهزة</option>
                    <option value="أخرى">أخرى</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-[#1A1A2E] block mb-1">حالة الطلب *</label>
                  <select
                    value={reqStatus}
                    onChange={(e) => setReqStatus(e.target.value as OfficialRequestStatus)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 font-semibold cursor-pointer"
                  >
                    <option value="مسودة">مسودة</option>
                    <option value="تم التقديم">تم التقديم</option>
                    <option value="اعتماد">اعتماد</option>
                    <option value="ارجاع">ارجاع</option>
                    <option value="مؤجل">مؤجل</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-[#1A1A2E] block mb-1">ملاحظات الحالة</label>
                  <input
                    type="text"
                    value={statusNotes}
                    onChange={(e) => setStatusNotes(e.target.value)}
                    placeholder="ملاحظات حول حالة الطلب..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-[#1A1A2E] block mb-1">ملاحظات عامة</label>
                <input
                  type="text"
                  value={generalNotes}
                  onChange={(e) => setGeneralNotes(e.target.value)}
                  placeholder="ملاحظات عامة إضافية على الطلب الرسمي..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200"
                />
              </div>

              {/* Sub-items / Lines Table */}
              <div className="space-y-3 pt-3 border-t border-gray-200">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Layers className="w-5 h-5 text-purple-600" />
                    <span className="font-bold text-[#1A1A2E] text-sm">
                      العناصر الفرعية (تفاصيل الطلب)
                    </span>
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-800 font-bold">
                      {lines.length} عناصر
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddLine}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-sm transition-all cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>إضافة عنصر فرعي</span>
                  </button>
                </div>

                <div className="border border-gray-200 rounded-2xl overflow-hidden bg-white shadow-xs">
                  <div className="overflow-x-auto">
                    <table className="w-full text-right text-xs">
                      <thead className="bg-gray-50 border-b border-gray-200 text-[#4A4A5A] font-bold">
                        <tr>
                          <th className="p-3 w-10 text-center">#</th>
                          <th className="p-3 min-w-[180px]">اختر من دليل القطع الموحد</th>
                          <th className="p-3 min-w-[200px]">أو وصف الصنف / القطعة *</th>
                          <th className="p-3 w-24 text-center">الكمية</th>
                          <th className="p-3 min-w-[160px]">ملاحظات العنصر</th>
                          <th className="p-3 w-12 text-center">حذف</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 font-medium">
                        {lines.map((line, idx) => (
                          <tr key={line.id} className="hover:bg-purple-50/20 transition-colors">
                            <td className="p-3 text-center font-mono font-bold text-gray-400">{idx + 1}</td>
                            <td className="p-3">
                              <select
                                value={masterItems.some((mi) => mi.name === line.item_description) ? line.item_description : ''}
                                onChange={(e) => {
                                  if (e.target.value) {
                                    const updated = [...lines];
                                    updated[idx].item_description = e.target.value;
                                    setLines(updated);
                                  }
                                }}
                                className="w-full px-3 py-2 rounded-xl bg-purple-50/60 border border-purple-200 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-500 cursor-pointer"
                              >
                                <option value="">-- اختيار من تهيئة القطع --</option>
                                {masterItems.map((mi) => (
                                  <option key={mi.id} value={mi.name}>
                                    {mi.name} ({mi.item_type})
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="p-3">
                              <input
                                type="text"
                                required
                                placeholder="ادخل مسمى أو وصف القطعة المطلوب..."
                                value={line.item_description}
                                onChange={(e) => {
                                  const updated = [...lines];
                                  updated[idx].item_description = e.target.value;
                                  setLines(updated);
                                }}
                                className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-500"
                              />
                            </td>
                            <td className="p-3">
                              <input
                                type="number"
                                min={1}
                                value={line.quantity}
                                onFocus={(e) => e.target.select()}
                                onChange={(e) => {
                                  const updated = [...lines];
                                  updated[idx].quantity = parseInt(e.target.value) || 1;
                                  setLines(updated);
                                }}
                                className="w-full px-2 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs font-mono font-bold text-center focus:outline-none focus:ring-2 focus:ring-purple-500"
                              />
                            </td>
                            <td className="p-3">
                              <input
                                type="text"
                                placeholder="ملاحظات تفصيلية..."
                                value={line.notes}
                                onChange={(e) => {
                                  const updated = [...lines];
                                  updated[idx].notes = e.target.value;
                                  setLines(updated);
                                }}
                                className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-purple-500"
                              />
                            </td>
                            <td className="p-3 text-center">
                              {lines.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveLine(line.id)}
                                  className="p-1.5 rounded-xl hover:bg-rose-50 text-rose-500 transition-colors cursor-pointer"
                                  title="حذف العنصر"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Summary Footer */}
                  <div className="bg-purple-50/60 p-3 border-t border-gray-200 flex items-center justify-between text-xs font-bold text-[#1A1A2E]">
                    <span>عدد البنود الفرعية: <span className="font-mono text-purple-700">{lines.length}</span></span>
                    <span>إجمالي الكمية المطلوبة: <span className="font-mono text-purple-700">{lines.reduce((acc, l) => acc + (l.quantity || 0), 0)}</span> قطعة/وحدة</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-4 border-t border-gray-100">
              <button
                type="submit"
                className="flex-1 py-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-md shadow-purple-500/20 cursor-pointer"
              >
                {editingRequest ? 'حفظ التعديلات' : 'حفظ وإضافة الطلب'}
              </button>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-5 py-3 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </form>
        </div>
      )}

      {/* FLOATING ACTION BUTTON (FAB) - للطلبات الرسمية (مرفوع لمنع التداخل) */}
      <div className="fixed bottom-24 sm:bottom-28 left-6 sm:left-10 z-40">
        <button
          type="button"
          onClick={() => {
            setEditingRequest(null);
            setReqNumber(`REQ-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`);
            setReqDate(new Date().toISOString().split('T')[0]);
            setSubmittedToId(employees[0]?.id || '');
            setReqType('قطع غيار');
            setReqStatus('تم التقديم');
            setStatusNotes('');
            setGeneralNotes('');
            setLines([{ id: '1', item_description: '', quantity: 1, notes: '' }]);
            setShowModal(true);
          }}
          className="flex items-center gap-2 px-4 py-3.5 rounded-full bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-bold text-xs sm:text-sm shadow-xl shadow-purple-600/35 hover:shadow-purple-600/50 hover:scale-105 active:scale-95 transition-all duration-200 cursor-pointer border border-white/40 backdrop-blur-md group"
          title="تقديم طلب رسمي جديد"
        >
          <div className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center group-hover:rotate-90 transition-transform duration-200">
            <Plus className="w-4 h-4 text-white" />
          </div>
          <span className="font-bold">تقديم طلب رسمي</span>
        </button>
      </div>
    </div>
  );
};
