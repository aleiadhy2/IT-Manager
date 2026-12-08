import React, { useRef, useState } from 'react';
import {
  Printer,
  Download,
  Image as ImageIcon,
  X,
  FileText,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { toJpeg } from 'html-to-image';
import { jsPDF } from 'jspdf';
import { db } from '../data/localDb';
import { MaintenanceTicket, InventoryItem, TicketStatus } from '../types';

interface PrintablePartsRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  ticket:
    | (MaintenanceTicket & {
        requester?: any;
        technician?: any;
        technicians?: any[];
        asset?: any;
        partRequests?: any[];
      })
    | null;
  inventoryItems: InventoryItem[];
  highlightLines?: { itemId: string; requestedQty: number }[];
}

export const PrintablePartsRequestModal: React.FC<PrintablePartsRequestModalProps> = ({
  isOpen,
  onClose,
  ticket,
  inventoryItems,
  highlightLines,
}) => {
  const printSheetRef = useRef<HTMLDivElement>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isExportingJpg, setIsExportingJpg] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  if (!isOpen || !ticket) return null;

  const currentUser = db.getCurrentUser();
  const allEmployees = db.getEmployees();
  const exporterName =
    currentUser?.employee?.full_name ||
    allEmployees.find((e) => e.id === currentUser?.employee_id || e.id === currentUser?.id)?.full_name ||
    'مدير النظام';

  // Team member names in assignment order (Leader placed first, without any role/title suffixes)
  const orderedTeamNames: string[] = (() => {
    if (Array.isArray(ticket.technicians) && ticket.technicians.length > 0) {
      return ticket.technicians.map((t: any) => t?.full_name).filter(Boolean);
    }
    if (Array.isArray(ticket.assigned_technician_ids) && ticket.assigned_technician_ids.length > 0) {
      return ticket.assigned_technician_ids
        .map((id) => allEmployees.find((e) => e.id === id)?.full_name)
        .filter((n): n is string => Boolean(n));
    }
    return ticket.technician?.full_name ? [ticket.technician.full_name] : [];
  })();

  // Format parts list with: name, quantityRequested, quantityApproved
  // Ignore cancelled requests; preserve previously approved requests and active pending requests
  let partsToDisplay: {
    name: string;
    quantityRequested: number;
    quantityApproved: number | string;
  }[] = [];

  const activeReqs = (ticket.partRequests || []).filter((pr: any) => pr.status !== 'cancelled');
  const validReqs = activeReqs.filter(
    (pr: any) => pr.status === 'approved' || pr.status === 'partially_approved' || pr.status === 'pending'
  );
  const reqsForReport =
    validReqs.length > 0
      ? validReqs
      : ticket.status === 'parts_rejected' && activeReqs.length > 0
      ? [activeReqs[activeReqs.length - 1]]
      : [];

  if (reqsForReport.length > 0) {
    partsToDisplay = reqsForReport.flatMap((req: any) =>
      (req.lines || []).map((l: any) => {
        const inv = inventoryItems.find((i) => i.id === l.inventory_item_id);
        return {
          name: inv?.name_ar || l.inventory_item_id,
          quantityRequested: l.quantity_requested,
          quantityApproved:
            l.quantity_approved !== null && l.quantity_approved !== undefined
              ? l.quantity_approved
              : 'بانتظار الاعتماد',
        };
      })
    );
  } else if (highlightLines && highlightLines.length > 0) {
    partsToDisplay = highlightLines.map((line) => {
      const inv = inventoryItems.find((i) => i.id === line.itemId);
      return {
        name: inv?.name_ar || line.itemId,
        quantityRequested: line.requestedQty,
        quantityApproved: 'بانتظار الاعتماد',
      };
    });
  }

  const getStatusLabel = (status: TicketStatus): string => {
    switch (status) {
      case 'submitted':
        return 'مقدمة';
      case 'in_progress':
        return 'قيد التنفيذ';
      case 'awaiting_parts_approval':
        return 'بانتظار اعتماد المدير';
      case 'parts_approved':
        return 'اعتماد صرف قطع الغيار';
      case 'parts_partially_approved':
        return 'قبول جزئي';
      case 'parts_rejected':
        return 'معاد للمراجعة';
      case 'completion_submitted':
        return 'بانتظار اعتماد الإنجاز';
      case 'completed':
        return 'مكتملة';
      case 'cancelled':
        return 'ملغية';
      case 'returned_for_revision':
        return 'معادة للتعديل';
      default:
        return status;
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = async () => {
    if (!printSheetRef.current) return;
    setIsExportingPdf(true);
    setExportNotice(null);

    try {
      // Use html-to-image with skipFonts: true to prevent cross-origin SecurityError
      const imgData = await toJpeg(printSheetRef.current, {
        quality: 0.98,
        pixelRatio: 2,
        backgroundColor: '#ffffff',
        skipFonts: true,
      });

      // Standard A5 portrait dimensions in millimeters: 148mm × 210mm
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a5',
      });

      pdf.addImage(imgData, 'JPEG', 0, 0, 148, 210, undefined, 'FAST');
      pdf.save(`تقرير-عملية-${ticket.ticket_number}.pdf`);
      setExportNotice('تم تحميل ملف PDF بنجاح بحجم A5!');
      setTimeout(() => setExportNotice(null), 3500);
    } catch (err: any) {
      console.error('PDF export error:', err);
      alert('حدث خطأ أثناء تصدير ملف PDF، يرجى المحاولة مرة أخرى.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadJpg = async () => {
    if (!printSheetRef.current) return;
    setIsExportingJpg(true);
    setExportNotice(null);

    try {
      const imgData = await toJpeg(printSheetRef.current, {
        quality: 0.95,
        pixelRatio: 2,
        backgroundColor: '#ffffff',
        skipFonts: true,
      });

      const link = document.createElement('a');
      link.download = `تقرير-عملية-${ticket.ticket_number}.jpg`;
      link.href = imgData;
      link.click();
      setExportNotice('تم حفظ الصورة عالية الجودة (JPG) بنجاح في جهازك!');
      setTimeout(() => setExportNotice(null), 3500);
    } catch (err: any) {
      console.error('JPG export error:', err);
      alert('حدث خطأ أثناء حفظ الصورة، يرجى المحاولة مرة أخرى.');
    } finally {
      setIsExportingJpg(false);
    }
  };

  const formattedDate = new Date(ticket.created_at).toLocaleDateString('ar-SA');
  const formattedTime = new Date(ticket.created_at).toLocaleTimeString('ar-SA', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 overflow-y-auto animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl max-w-xl w-full max-h-[96vh] flex flex-col shadow-2xl overflow-hidden border border-gray-200 my-auto">
        {/* Modal Top Bar */}
        <div className="shrink-0 px-4 py-3 sm:px-6 sm:py-3.5 border-b border-gray-100 flex items-center justify-between bg-gradient-to-r from-gray-50 to-blue-50/50">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-extrabold text-sm sm:text-base text-gray-900 leading-tight">
                تقرير عملية الصيانة - تفاصيل العملية (A5 طولي)
              </h3>
              <p className="text-[11px] text-gray-500">جاهز للطباعة أو الحفظ كملف PDF وصورة عالية الجودة</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-gray-200 text-gray-500 active:scale-95 transition-all"
            title="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Action Toolbar */}
        <div className="shrink-0 p-3 bg-gray-50/90 border-b border-gray-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              onClick={handlePrint}
              className="px-3 py-1.5 rounded-xl bg-gray-900 hover:bg-black text-white font-bold flex items-center gap-1.5 shadow-xs active:scale-95 transition-all"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>طباعة فورية</span>
            </button>

            <button
              onClick={handleDownloadPdf}
              disabled={isExportingPdf}
              className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold flex items-center gap-1.5 shadow-xs active:scale-95 transition-all disabled:opacity-50"
            >
              {isExportingPdf ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
              <span>حفظ كـ PDF (A5)</span>
            </button>

            <button
              onClick={handleDownloadJpg}
              disabled={isExportingJpg}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1.5 shadow-xs active:scale-95 transition-all disabled:opacity-50"
            >
              {isExportingJpg ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImageIcon className="w-3.5 h-3.5" />}
              <span>حفظ كصورة JPG</span>
            </button>
          </div>

          <span className="text-[11px] text-gray-500 font-mono font-medium">مقاس: A5 Portrait (148 × 210 mm)</span>
        </div>

        {/* Notice */}
        {exportNotice && (
          <div className="shrink-0 px-4 py-2 bg-emerald-50 border-b border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{exportNotice}</span>
          </div>
        )}

        {/* Scrollable Preview Area Containing the Exact A5 Printable Sheet */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-5 bg-gray-100 flex justify-center items-start">
          {/* Printable A5 Sheet Container (Font scaled down by ~25% across report) */}
          <div
            id="printable-a5-sheet"
            ref={printSheetRef}
            dir="rtl"
            className="bg-white text-gray-900 border border-gray-300 shadow-lg p-4 sm:p-5 w-full max-w-[480px] sm:max-w-[500px] flex flex-col justify-between space-y-2.5 rounded-xl text-right font-sans relative text-[9px]"
            style={{
              minHeight: '640px',
              boxSizing: 'border-box',
            }}
          >
            <div>
              {/* Header: System Name, Sub-agency, Single-Line Ticket Number, and Report Title */}
              <div className="border-b border-gray-900 pb-2 flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  {/* Sub-agency */}
                  <h2 className="text-[8.5px] font-bold text-gray-600 whitespace-nowrap">
                    الادارة العامة لتقنية المعلومات
                  </h2>
                  {/* System Name strictly in a single line */}
                  <h1 className="font-black text-[10.5px] sm:text-[11.5px] text-gray-900 tracking-tight whitespace-nowrap leading-tight mt-0.5">
                    نظام ادارة عمليات الصيانة والدعم الفني
                  </h1>
                  {/* Report Title */}
                  <div className="text-[10.5px] font-black text-blue-900 mt-1 whitespace-nowrap">
                    تفاصيل العملية
                  </div>
                </div>

                <div className="text-left font-mono space-y-0.5 shrink-0">
                  {/* Ticket number strictly in a single line with smaller font and softened background opacity */}
                  <div className="bg-gray-800/70 text-white text-[8px] font-bold px-1.5 py-0.5 rounded inline-block whitespace-nowrap shadow-2xs">
                    {ticket.ticket_number}
                  </div>
                  <div className="text-[7.5px] text-gray-600 whitespace-nowrap">
                    {formattedDate} - {formattedTime}
                  </div>
                </div>
              </div>

              {/* Information Grid */}
              <div className="mt-2 space-y-1.5">
                {/* 1. Ticket Subject in its own separate line */}
                <div className="p-1.5 bg-gray-50 border border-gray-200 rounded-md">
                  <span className="text-gray-500 text-[8px] block">موضوع البلاغ:</span>
                  <span className="font-extrabold text-gray-900 text-[9.5px] block truncate">
                    {ticket.subject}
                  </span>
                </div>

                {/* 2. Target Asset + Holder together in a single line with medium-opacity vertical divider */}
                <div className="grid grid-cols-[1.5fr_0.5fr] p-1.5 bg-gray-50 border border-gray-200 rounded-md text-[8.5px]">
                  <div className="pl-2 border-l border-gray-400/50">
                    <span className="text-gray-500 text-[8px] block">الأصل المستهدف:</span>
                    <span className="font-bold text-gray-900 text-[9px] block whitespace-pre-wrap break-words leading-snug">
                      {ticket.asset?.display_name
                        ? `${ticket.asset.display_name} (${ticket.asset.asset_tag})`
                        : 'بدون أصل محدد'}
                    </span>
                  </div>

                  <div className="pr-2">
                    <span className="text-gray-500 text-[8px] block">الحائز للأصل:</span>
                    <span className="font-extrabold text-blue-900 text-[9px] block truncate">
                      {ticket.requester?.full_name || 'موظف مختص'}
                    </span>
                  </div>
                </div>

                {/* 3. Assigned Engineer + Current Status together in a single line with medium-opacity vertical divider */}
                <div className="grid grid-cols-2 p-1.5 bg-gray-50 border border-gray-200 rounded-md text-[8.5px]">
                  <div className="pl-2 border-l border-gray-400/50">
                    <span className="text-gray-500 text-[8px] block">
                      {orderedTeamNames.length > 1 ? 'فريق الصيانة:' : 'المهندس المسؤول:'}
                    </span>
                    <span className="font-extrabold text-gray-900 text-[9px] block leading-snug break-words">
                      {orderedTeamNames.length > 0 ? orderedTeamNames.join('، ') : 'غير معين بعد'}
                    </span>
                  </div>

                  <div className="pr-2">
                    <span className="text-gray-500 text-[8px] block">حالة البلاغ الحالية:</span>
                    <span className="font-bold text-indigo-900 text-[9px] block truncate">
                      {getStatusLabel(ticket.status)}
                    </span>
                  </div>
                </div>

                {/* 4. Issue Description in a separate line with multiline support */}
                <div className="p-1.5 bg-gray-50 border border-gray-200 rounded-md">
                  <span className="text-gray-500 text-[8px] block mb-0.5">وصف العطل وسبب الصيانة:</span>
                  <p className="text-[8.5px] text-gray-800 leading-relaxed font-medium whitespace-pre-wrap break-words">
                    {ticket.description || 'لا يوجد وصف مدخل'}
                  </p>
                </div>
              </div>

              {/* Parts Table: Only shown when there is at least one part item */}
              {partsToDisplay.length > 0 && (
                <div className="mt-2 space-y-1">
                  <div className="flex items-center justify-between text-[9px]">
                    <h4 className="font-black text-gray-900 whitespace-nowrap">
                      جدول قطع الغيار
                    </h4>
                    <span className="text-[8px] font-bold text-gray-500">
                      عدد الأصناف: {partsToDisplay.length}
                    </span>
                  </div>

                  <div className="border border-gray-300 rounded-md overflow-hidden">
                    <table className="w-full text-right border-collapse text-[8.5px]">
                      <thead className="bg-gray-100 text-gray-700 font-bold border-b border-gray-300 text-[8px]">
                        <tr>
                          <th className="p-1 border-l border-gray-300 w-6 text-center">م</th>
                          <th className="p-1 border-l border-gray-300">اسم القطعة</th>
                          <th className="p-1 text-center w-12 border-l border-gray-300">الكمية المطلوبة</th>
                          <th className="p-1 text-center w-12" style={{ backgroundColor: 'rgba(162, 210, 255, 0.4)' }}>الكمية المعتمدة</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200">
                        {partsToDisplay.map((part, idx) => (
                          <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50/60'}>
                            <td className="p-1 text-center font-mono border-l border-gray-200 text-[8px]">
                              {idx + 1}
                            </td>
                            <td className="p-1 font-bold text-gray-900 border-l border-gray-200">
                              {part.name}
                            </td>
                            <td className="p-1 text-center font-mono font-bold text-blue-800 border-l border-gray-200 w-12">
                              {part.quantityRequested}
                            </td>
                            <td className="p-1 text-center font-mono font-bold text-sky-950 w-12" style={{ backgroundColor: 'rgba(162, 210, 255, 0.4)' }}>
                              {part.quantityApproved}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Maintenance Operation Report section with multiline support */}
              <div className="mt-2 p-2 bg-gray-50 border border-gray-200 rounded-md space-y-1">
                <span className="text-[9px] font-extrabold text-gray-900 block">
                  تقرير عملية الصيانة:
                </span>
                <p className="text-[8.5px] text-gray-800 leading-relaxed font-medium whitespace-pre-wrap break-words min-h-[46px] bg-white p-1.5 rounded border border-gray-200">
                  {ticket.completion_summary ||
                    ticket.manager_notes ||
                    'تم فحص وتشغيل الجهاز واستبدال القطع الفنية وفق المعايير المطلوبة.'}
                </p>
              </div>
            </div>

            {/* Footer: Signatures completely removed; contains only page number + light small exporter notice */}
            <div className="pt-2 border-t border-gray-200 flex items-center justify-between text-[8px] text-gray-400 font-sans">
              <span>الصفحة 1 من 1</span>
              <span className="font-light text-gray-400">
                تم تصدير التقرير عبر ({exporterName})
              </span>
            </div>
          </div>
        </div>

        {/* Modal Bottom Actions */}
        <div className="shrink-0 p-3 bg-white border-t border-gray-100 flex items-center justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs active:scale-95 transition-all"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
};
