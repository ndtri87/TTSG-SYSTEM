import React, { useState } from 'react';
import { 
  Database, 
  Trash2, 
  Upload, 
  RefreshCw, 
  CheckCircle2, 
  AlertTriangle, 
  FileSpreadsheet, 
  Info,
  Download
} from 'lucide-react';
import { 
  collection, 
  getDocs, 
  writeBatch, 
  doc, 
  serverTimestamp,
  addDoc
} from 'firebase/firestore';
import { db } from '../../lib/db';
import { useToast } from '../Toast';
import { Button } from '../UI';
import { cn } from '../../lib/utils';
import { INITIAL_CRM_DATA } from '../../data/initialCrmData';
import {
  INITIAL_ACCOUNTS,
  INITIAL_CONTACTS,
  INITIAL_LEADS,
  INITIAL_OPPORTUNITIES,
  INITIAL_EMAILS,
  INITIAL_MEETINGS,
  INITIAL_CALLS,
  INITIAL_TASKS,
  INITIAL_KNOWLEDGE_BASE
} from '../../data/espoCrmInitialData';

export const DataManagementView: React.FC = () => {
  const { showToast } = useToast();
  const [isProcessing, setIsProcessing] = useState(false);
  const [csvData, setCsvData] = useState<any[]>([]);
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [fileName, setFileName] = useState<string>('');

  // Thuật toán parse CSV chuẩn hỗ trợ dấu nháy kép bọc và dấu xuống dòng trong ô dữ liệu
  const parseCSV = (text: string): string[][] => {
    const lines: string[][] = [];
    let row: string[] = [];
    let inQuotes = false;
    let currentValue = '';

    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      const nextChar = text[i + 1];

      if (inQuotes) {
        if (char === '"') {
          if (nextChar === '"') {
            currentValue += '"';
            i++; // Bỏ qua dấu nháy kép tiếp theo
          } else {
            inQuotes = false;
          }
        } else {
          currentValue += char;
        }
      } else {
        if (char === '"') {
          inQuotes = true;
        } else if (char === ',') {
          row.push(currentValue.trim());
          currentValue = '';
        } else if (char === '\n' || char === '\r') {
          if (char === '\r' && nextChar === '\n') {
            i++; // Bỏ qua \n
          }
          row.push(currentValue.trim());
          lines.push(row);
          row = [];
          currentValue = '';
        } else {
          currentValue += char;
        }
      }
    }
    if (row.length > 0 || currentValue !== '') {
      row.push(currentValue.trim());
      lines.push(row);
    }
    return lines;
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (!text) {
        showToast('Không đọc được nội dung tệp!', 'error');
        return;
      }

      try {
        const rows = parseCSV(text);
        if (rows.length < 2) {
          showToast('Tệp CSV phải có ít nhất 1 dòng tiêu đề và 1 dòng dữ liệu!', 'warning');
          return;
        }

        // Dòng tiêu đề đầu tiên
        const headers = rows[0].map(h => h.replace(/^\uFEFF/, '').trim()); // xóa BOM nếu có
        setCsvHeaders(headers);

        const dataRows = rows.slice(1).filter(row => row.length > 0 && row.some(cell => cell.trim() !== ''));
        setCsvData(dataRows);
        showToast(`Đã tải lên thành công: ${dataRows.length} dòng dữ liệu!`, 'success');
      } catch (err) {
        console.error(err);
        showToast('Lỗi khi phân tích tệp CSV!', 'error');
      }
    };
    reader.readAsText(file, 'UTF-8');
  };

  const [showConfirmLoad, setShowConfirmLoad] = useState(false);
  const [showConfirmClearFeedbacks, setShowConfirmClearFeedbacks] = useState(false);
  const [showConfirmClearAll, setShowConfirmClearAll] = useState(false);

  // Thực hiện nạp dữ liệu mẫu
  const executeLoadSampleData = async () => {
    setIsProcessing(true);
    try {
      const batch = writeBatch(db);

      // Feedbacks
      INITIAL_CRM_DATA.forEach((item) => {
        const docRef = doc(db, 'crm_feedbacks', `fb_${item.codeNumber || Math.random().toString(36).substring(2, 9)}`);
        batch.set(docRef, { ...item, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      });

      // Accounts
      INITIAL_ACCOUNTS.forEach((item, idx) => {
        const docRef = doc(db, 'crm_accounts', `acc_${idx + 1}`);
        batch.set(docRef, { ...item, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      });

      // Contacts
      INITIAL_CONTACTS.forEach((item, idx) => {
        const docRef = doc(db, 'crm_contacts', `ct_${idx + 1}`);
        batch.set(docRef, { ...item, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      });

      // Leads
      INITIAL_LEADS.forEach((item, idx) => {
        const docRef = doc(db, 'crm_leads', `lead_${idx + 1}`);
        batch.set(docRef, { ...item, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      });

      // Opportunities
      INITIAL_OPPORTUNITIES.forEach((item, idx) => {
        const docRef = doc(db, 'crm_opportunities', `opp_${idx + 1}`);
        batch.set(docRef, { ...item, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      });

      // Emails
      INITIAL_EMAILS.forEach((item, idx) => {
        const docRef = doc(db, 'crm_emails', `em_${idx + 1}`);
        batch.set(docRef, { ...item, createdAt: serverTimestamp() });
      });

      // Meetings
      INITIAL_MEETINGS.forEach((item, idx) => {
        const docRef = doc(db, 'crm_meetings', `mt_${idx + 1}`);
        batch.set(docRef, { ...item, createdAt: serverTimestamp() });
      });

      // Calls
      INITIAL_CALLS.forEach((item, idx) => {
        const docRef = doc(db, 'crm_calls', `cl_${idx + 1}`);
        batch.set(docRef, { ...item, createdAt: serverTimestamp() });
      });

      // Tasks
      INITIAL_TASKS.forEach((item, idx) => {
        const docRef = doc(db, 'crm_tasks', `tk_${idx + 1}`);
        batch.set(docRef, { ...item, createdAt: serverTimestamp() });
      });

      // KB
      INITIAL_KNOWLEDGE_BASE.forEach((item, idx) => {
        const docRef = doc(db, 'crm_kb', `kb_${idx + 1}`);
        batch.set(docRef, { ...item });
      });

      await batch.commit();
      showToast('Nạp toàn bộ dữ liệu mẫu CRM thành công!', 'success');
      setShowConfirmLoad(false);
    } catch (err) {
      console.error(err);
      showToast('Lỗi khi nạp dữ liệu mẫu!', 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  // Xóa toàn bộ dữ liệu phản ánh (Cases / Feedbacks)
  const executeClearFeedbacks = async () => {
    setIsProcessing(true);
    try {
      const querySnapshot = await getDocs(collection(db, 'crm_feedbacks'));
      const docs = querySnapshot.docs;
      
      for (let i = 0; i < docs.length; i += 500) {
        const batch = writeBatch(db);
        const chunk = docs.slice(i, i + 500);
        chunk.forEach((d) => {
          batch.delete(doc(db, 'crm_feedbacks', d.id));
        });
        await batch.commit();
      }
      
      showToast('Đã xóa toàn bộ danh sách Phản ánh Khách hàng thành công!', 'success');
      setShowConfirmClearFeedbacks(false);
    } catch (err) {
      console.error(err);
      showToast('Lỗi khi xóa dữ liệu phản ánh!', 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  // Xóa toàn bộ dữ liệu CRM
  const executeClearAllCRMData = async () => {
    setIsProcessing(true);
    try {
      const collectionsToClear = [
        'crm_feedbacks',
        'crm_accounts',
        'crm_contacts',
        'crm_leads',
        'crm_opportunities',
        'crm_emails',
        'crm_meetings',
        'crm_calls',
        'crm_tasks',
        'crm_kb'
      ];

      for (const colName of collectionsToClear) {
        const querySnapshot = await getDocs(collection(db, colName));
        const docs = querySnapshot.docs;
        
        for (let i = 0; i < docs.length; i += 500) {
          const batch = writeBatch(db);
          const chunk = docs.slice(i, i + 500);
          chunk.forEach((d) => {
            batch.delete(doc(db, colName, d.id));
          });
          await batch.commit();
        }
      }

      showToast('Đã xóa sạch hoàn toàn tất cả dữ liệu CRM thành công!', 'success');
      setShowConfirmClearAll(false);
    } catch (err) {
      console.error(err);
      showToast('Lỗi khi dọn dẹp toàn bộ dữ liệu CRM!', 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  // Thực hiện Import CSV dữ liệu phản ánh
  const handleImportCSVData = async () => {
    if (csvData.length === 0) {
      showToast('Không có dữ liệu CSV nào để nhập!', 'warning');
      return;
    }

    setIsProcessing(true);
    try {
      // Tìm mã số STT lớn nhất hiện có để tự động tăng codeNumber
      const feedbacksSnapshot = await getDocs(collection(db, 'crm_feedbacks'));
      let maxCodeNumber = 0;
      feedbacksSnapshot.docs.forEach((doc) => {
        const num = doc.data().codeNumber;
        if (typeof num === 'number' && num > maxCodeNumber) {
          maxCodeNumber = num;
        }
      });

      const batch = writeBatch(db);
      let importedCount = 0;

      // Hàm chuẩn hóa chuỗi tiếng Việt không dấu, loại bỏ khoảng trắng và xuống dòng để so khớp chính xác
      const cleanStr = (str: string): string => {
        return str
          .normalize('NFC')
          .toLowerCase()
          .replace(/[\s\r\n\t_]/g, '')
          .replace(/[àáạảãâầấậẩẫăằắặẳẵ]/g, 'a')
          .replace(/[èéẹẻẽêềếệểễ]/g, 'e')
          .replace(/[ìíịỉĩ]/g, 'i')
          .replace(/[òóọỏõôồốộổỗơờớợởỡ]/g, 'o')
          .replace(/[ùúụủũưừứựửữ]/g, 'u')
          .replace(/[ỳýỵỷỹ]/g, 'y')
          .replace(/đ/g, 'd');
      };

      // Map headers của file CSV lên các trường CRMFeedback với fallback chỉ số cột tuyệt đối
      // THỜI GIAN TIẾP NHẬN, NỘI TRÚ/ NGOẠI TRÚ, TÊN KHÁCH HÀNG, KÊNH TIẾP NHẬN, ĐIỆN THOẠI, NỘI DUNG, CHỦ ĐỀ CHÍNH, KHOA LIÊN QUAN, BÁC SĨ/ NHÂN VIÊN LIÊN QUAN, ƯU TIÊN, NV TIẾP NHẬN BAN ĐẦU, CS XÁC MINH & GIẢI QUYẾT, TÊN CS, NGÀY CHUYỂN KHOA, KẾT QUẢ, GHI CHÚ
      const getHeaderIdx = (patterns: string[], fallbackIdx: number): number => {
        const cleanedPatterns = patterns.map(p => cleanStr(p));
        const idx = csvHeaders.findIndex(header => {
          const cleanedHeader = cleanStr(header);
          return cleanedPatterns.some(p => cleanedHeader.includes(p));
        });
        return idx !== -1 ? idx : fallbackIdx;
      };

      const idxReceiveDate = getHeaderIdx(['thoigiantiepnhan', 'ngaytiepnhan', 'thời gian', 'date'], 0);
      const idxPatientType = getHeaderIdx(['noitru', 'ngoaitru', 'loại bn', 'loaibn'], 1);
      const idxCustomerName = getHeaderIdx(['tenkhachhang', 'khachhang', 'customer', 'tenkh'], 2);
      const idxChannel = getHeaderIdx(['kenhtiepnhan', 'kenh', 'channel'], 3);
      const idxPhone = getHeaderIdx(['dienthoai', 'sdt', 'phone'], 4);
      const idxContent = getHeaderIdx(['noidung', 'content'], 5);
      const idxTopic = getHeaderIdx(['chude', 'topic'], 6);
      const idxDepartment = getHeaderIdx(['khoalienquan', 'khoa', 'department'], 7);
      const idxRelatedStaff = getHeaderIdx(['bacsi', 'nhanvien', 'staff', 'related'], 8);
      const idxPriority = getHeaderIdx(['uutien', 'priority'], 9);
      const idxInitialHandler = getHeaderIdx(['nvtiepnhan', 'nguoitiepnhan', 'handler'], 10);
      const idxResolution = getHeaderIdx(['xacminh', 'giaiquyet', 'resolution'], 11);
      const idxResolverName = getHeaderIdx(['tencs', 'resolver'], 12);
      const idxTransferDate = getHeaderIdx(['chuyenkhoa', 'ngaychuyen', 'transfer'], 13);
      const idxStatus = getHeaderIdx(['ketqua', 'status'], 14);
      const idxNotes = getHeaderIdx(['ghichu', 'notes'], 15);

      csvData.forEach((row, index) => {
        const getVal = (idx: number, fallback: string = ''): string => {
          if (idx === -1 || idx >= row.length) return fallback;
          return row[idx] ? row[idx].trim() : fallback;
        };

        const codeNumber = maxCodeNumber + index + 1;
        const receiveDateVal = getVal(idxReceiveDate, new Date().toLocaleDateString('vi-VN'));
        const patientTypeVal = getVal(idxPatientType, 'Ngoại trú');
        const customerNameVal = getVal(idxCustomerName, '');
        const channelVal = getVal(idxChannel, 'Tại Bệnh viện');
        const phoneVal = getVal(idxPhone, '');
        const contentVal = getVal(idxContent, '');
        const topicVal = getVal(idxTopic, '2. Chất lượng - Chung');
        const departmentVal = getVal(idxDepartment, '3. Khoa khám bệnh');
        const relatedStaffVal = getVal(idxRelatedStaff, '');
        const priorityVal = getVal(idxPriority, '2 - Giải quyết trong ngày');
        const initialHandlerVal = getVal(idxInitialHandler, 'CSKH');
        const resolutionVal = getVal(idxResolution, '');
        const resolverNameVal = getVal(idxResolverName, 'Dung');
        const transferDateVal = getVal(idxTransferDate, '');
        const statusVal = getVal(idxStatus, '2 - Chưa giải quyết (Bệnh viện)');
        const notesVal = getVal(idxNotes, '');

        // Bỏ qua dòng trống không có tên khách hàng hoặc không có nội dung phản ánh
        if (!customerNameVal && !contentVal) return;

        const docRef = doc(db, 'crm_feedbacks', `fb_import_${Date.now()}_${index}`);
        batch.set(docRef, {
          codeNumber,
          receiveDate: receiveDateVal,
          patientType: patientTypeVal,
          customerName: customerNameVal,
          channel: channelVal,
          phone: phoneVal,
          content: contentVal,
          mainTopic: topicVal,
          department: departmentVal,
          relatedStaff: relatedStaffVal,
          priority: priorityVal,
          initialHandler: initialHandlerVal,
          resolutionDetail: resolutionVal,
          resolverName: resolverNameVal,
          transferDate: transferDateVal,
          status: statusVal,
          notes: notesVal,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });

        importedCount++;
      });

      if (importedCount > 0) {
        await batch.commit();
        showToast(`Đã nhập thành công ${importedCount} phiếu phản ánh từ file CSV!`, 'success');
        setCsvData([]);
        setFileName('');
      } else {
        showToast('Không có dòng dữ liệu hợp lệ để nhập!', 'warning');
      }
    } catch (err) {
      console.error(err);
      showToast('Lỗi khi nhập dữ liệu phản ánh từ CSV!', 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  // Tải file CSV mẫu chuẩn
  const handleDownloadTemplate = () => {
    const headers = [
      'THỜI GIAN TIẾP NHẬN',
      'NỘI TRÚ/ NGOẠI TRÚ',
      'TÊN KHÁCH HÀNG',
      'KÊNH TIẾP NHẬN',
      'ĐIỆN THOẠI',
      'NỘI DUNG',
      'CHỦ ĐỀ CHÍNH',
      'KHOA LIÊN QUAN',
      'BÁC SĨ/ NHÂN VIÊN LIÊN QUAN',
      'ƯU TIÊN',
      'NV TIẾP NHẬN BAN ĐẦU',
      'CS XÁC MINH & GIẢI QUYẾT',
      'TÊN CS',
      'NGÀY CHUYỂN KHOA',
      'KẾT QUẢ',
      'GHI CHÚ'
    ];

    const sampleRow = [
      '18/09/2025',
      'Cấp cứu',
      'Mai Quỳnh Lê',
      'Google review',
      '0936831663',
      'Gia đình tôi có người lớn tuổi cần cấp cứu nhưng 3-4 nhân viên y tế chỉ đứng nhìn không hỗ trợ...',
      '2. Chất lượng - Cấp cứu',
      '7. Khoa Cấp cứu',
      'BS Lộc',
      '1 - Cần phản hồi ngay',
      'Hạnh Lê',
      'CS đã thăm hỏi động viên người nhà và báo cáo CMO giải quyết',
      'Dung',
      '',
      '1 - Đã giải quyết',
      'Ghi nhận ý kiến rút kinh nghiệm khoa Cấp cứu'
    ];

    const csvContent = '\uFEFF' + [headers.join(','), sampleRow.map(r => `"${r.replace(/"/g, '""')}"`).join(',')].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'Bieu_Mau_Import_Phan_Anh.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Tải biểu mẫu CSV thành công!', 'success');
  };

  return (
    <div className="space-y-4 font-sans text-xs">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        
        {/* KHU VỰC NẠP / XÓA DỮ LIỆU */}
        <div className="bg-white p-4 rounded-none border border-zinc-200 shadow-2xs space-y-4">
          <div className="flex items-center gap-2 border-b border-zinc-100 pb-2">
            <Database className="w-5 h-5 text-zinc-700" />
            <h3 className="font-extrabold text-sm text-zinc-800 uppercase">Hệ thống Quản lý Dữ liệu</h3>
          </div>

          <p className="text-zinc-600 leading-relaxed">
            Dưới đây là các công cụ quản lý dữ liệu hệ thống CRM. Bạn có thể nạp dữ liệu mẫu ban đầu để trải nghiệm hoặc thực hiện xóa sạch dữ liệu hệ thống để làm mới.
          </p>

          <div className="space-y-3 pt-2">
            
            {/* 1. NẠP DỮ LIỆU MẪU */}
            <div className="p-3 bg-zinc-50 border border-zinc-200 rounded space-y-2">
              <h4 className="font-bold text-zinc-800 text-[11px] uppercase">1. Nạp dữ liệu mẫu ban đầu</h4>
              <p className="text-[10px] text-zinc-500">Khôi phục đầy đủ dữ liệu mẫu của hệ thống bao gồm Tài khoản, Cuộc hẹn, Cuộc gọi, Nhiệm vụ, Ý kiến phản ánh, Cẩm nang hướng dẫn KB.</p>
              
              {!showConfirmLoad ? (
                <Button
                  onClick={() => setShowConfirmLoad(true)}
                  disabled={isProcessing}
                  className="w-full bg-zinc-800 hover:bg-zinc-700 text-white font-bold h-8 text-[11px] rounded-xs cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Nạp dữ liệu mẫu CRM
                </Button>
              ) : (
                <div className="bg-amber-50 border border-amber-200 p-2.5 rounded text-[10px] space-y-2 animate-fade-in">
                  <p className="text-amber-800 font-bold leading-normal">
                    ⚠️ Bạn có chắc chắn muốn nạp toàn bộ dữ liệu mẫu CRM? Dữ liệu hiện tại sẽ được giữ nguyên và dữ liệu mẫu sẽ được thêm vào.
                  </p>
                  <div className="flex gap-2 justify-end">
                    <button
                      onClick={() => setShowConfirmLoad(false)}
                      disabled={isProcessing}
                      className="px-2.5 py-1 bg-zinc-200 hover:bg-zinc-300 text-zinc-700 font-bold rounded-xs cursor-pointer text-[10px]"
                    >
                      Hủy bỏ
                    </button>
                    <button
                      onClick={executeLoadSampleData}
                      disabled={isProcessing}
                      className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xs cursor-pointer flex items-center gap-1 text-[10px]"
                    >
                      {isProcessing && <RefreshCw className="w-3 h-3 animate-spin" />}
                      Xác nhận Nạp
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* 2. XÓA SẠCH PHẢN ÁNH */}
            <div className="p-3 bg-rose-50/50 border border-rose-200 rounded space-y-2">
              <h4 className="font-bold text-rose-800 text-[11px] uppercase">2. Xóa dữ liệu phản ánh hiện tại</h4>
              <p className="text-[10px] text-rose-600 font-medium">Chỉ xóa toàn bộ phiếu CSKH Góp ý & Phản ánh của Khách hàng hiện đang có trên Firestore (Collection: crm_feedbacks).</p>
              
              {!showConfirmClearFeedbacks ? (
                <Button
                  onClick={() => setShowConfirmClearFeedbacks(true)}
                  disabled={isProcessing}
                  variant="outline"
                  className="w-full border-rose-300 text-rose-700 hover:bg-rose-100/50 font-bold h-8 text-[11px] rounded-xs cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Xóa sạch phản ánh khách hàng
                </Button>
              ) : (
                <div className="bg-red-50 border border-red-200 p-2.5 rounded text-[10px] space-y-2 animate-fade-in">
                  <p className="text-red-800 font-bold leading-normal">
                    🚨 CẢNH BÁO NGUY HIỂM: Bạn có chắc chắn muốn xóa toàn bộ danh sách "CS Góp ý & Phản ánh khách hàng" trên hệ thống? Thao tác này KHÔNG thể hoàn tác!
                  </p>
                  <div className="flex gap-2 justify-end">
                    <button
                      onClick={() => setShowConfirmClearFeedbacks(false)}
                      disabled={isProcessing}
                      className="px-2.5 py-1 bg-zinc-200 hover:bg-zinc-300 text-zinc-700 font-bold rounded-xs cursor-pointer text-[10px]"
                    >
                      Quay lại
                    </button>
                    <button
                      onClick={executeClearFeedbacks}
                      disabled={isProcessing}
                      className="px-2.5 py-1 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xs cursor-pointer flex items-center gap-1 text-[10px]"
                    >
                      {isProcessing && <RefreshCw className="w-3 h-3 animate-spin" />}
                      Thực hiện xóa
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* 3. DỌN SẠCH TOÀN BỘ CRM */}
            <div className="p-3 bg-red-50/50 border border-red-300 rounded space-y-2">
              <h4 className="font-bold text-red-800 text-[11px] uppercase">3. Dọn sạch toàn bộ dữ liệu CRM</h4>
              <p className="text-[10px] text-red-600 font-semibold">Xóa sạch HOÀN TOÀN tất cả các phân hệ CRM trên cơ sở dữ liệu để chuẩn bị cho việc sử dụng thực tế của Bệnh viện.</p>
              
              {!showConfirmClearAll ? (
                <Button
                  onClick={() => setShowConfirmClearAll(true)}
                  disabled={isProcessing}
                  className="w-full bg-red-600 hover:bg-red-700 text-white font-bold h-8 text-[11px] rounded-xs cursor-pointer flex items-center justify-center gap-1.5 shadow-xs"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Dọn sạch toàn bộ dữ liệu CRM
                </Button>
              ) : (
                <div className="bg-red-900 border border-red-950 p-2.5 rounded text-[10px] space-y-2 text-white animate-fade-in">
                  <p className="font-bold leading-normal">
                    🔥 CẢNH BÁO CỰC KỲ NGUY HIỂM: Bạn có chắc chắn muốn xóa TOÀN BỘ dữ liệu CRM bao gồm: Phản ánh, Tài khoản, Sổ liên lạc, Cơ hội, Cuộc gọi, Nhiệm vụ, Sự cố, Hướng dẫn KB? Thao tác này sẽ dọn dẹp sạch sẽ hoàn toàn hệ thống!
                  </p>
                  <div className="flex gap-2 justify-end">
                    <button
                      onClick={() => setShowConfirmClearAll(false)}
                      disabled={isProcessing}
                      className="px-2.5 py-1 bg-red-800 hover:bg-red-750 text-white font-bold rounded-xs cursor-pointer text-[10px]"
                    >
                      Hủy bỏ
                    </button>
                    <button
                      onClick={executeClearAllCRMData}
                      disabled={isProcessing}
                      className="px-2.5 py-1 bg-white text-red-950 font-black rounded-xs cursor-pointer flex items-center gap-1 text-[10px]"
                    >
                      {isProcessing && <RefreshCw className="w-3 h-3 animate-spin text-red-900" />}
                      Xác nhận xóa sạch hệ thống
                    </button>
                  </div>
                </div>
              )}
            </div>

          </div>
        </div>

        {/* KHU VỰC IMPORT CSV CHUẨN THEO BIỂU MẪU */}
        <div className="bg-white p-4 rounded-none border border-zinc-200 shadow-2xs space-y-4">
          <div className="flex items-center gap-2 border-b border-zinc-100 pb-2">
            <Upload className="w-5 h-5 text-zinc-700" />
            <h3 className="font-extrabold text-sm text-zinc-800 uppercase">Nhập dữ liệu (Import CSV)</h3>
          </div>

          <div className="p-3 bg-amber-50/50 border border-amber-200 text-amber-900 rounded space-y-1 text-[11px]">
            <div className="flex items-center gap-1 text-amber-800 font-bold">
              <Info className="w-4 h-4 shrink-0" />
              <span>YÊU CẦU CẤU TRÚC FILE IMPORT:</span>
            </div>
            <p className="font-medium">Hệ thống hỗ trợ tải tệp CSV có 16 cột thông tin đúng theo thứ tự và định dạng mà bạn đã cung cấp. Vui lòng tải Biểu mẫu để kiểm tra cấu trúc cột.</p>
            <button
              onClick={handleDownloadTemplate}
              className="mt-1 text-amber-900 hover:text-amber-950 font-bold underline flex items-center gap-1 text-[10px] cursor-pointer"
            >
              <Download className="w-3 h-3" /> Tải về Biểu mẫu CSV chuẩn
            </button>
          </div>

          <div className="space-y-3">
            <label className="block text-zinc-700 font-bold">Chọn tệp CSV từ máy tính:</label>
            <div className="border-2 border-dashed border-zinc-300 rounded-none p-5 text-center hover:border-zinc-500 transition relative">
              <input
                type="file"
                accept=".csv"
                onChange={handleFileUpload}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
              <FileSpreadsheet className="w-8 h-8 text-zinc-400 mx-auto mb-2" />
              {fileName ? (
                <div className="space-y-1">
                  <p className="text-zinc-800 font-bold">{fileName}</p>
                  <p className="text-[10px] text-emerald-600 font-bold">✓ Đã nạp thành công {csvData.length} dòng dữ liệu</p>
                </div>
              ) : (
                <div className="space-y-0.5 text-zinc-500">
                  <p className="font-bold text-zinc-700 text-xs">Kéo thả hoặc nhấp để chọn tệp .CSV</p>
                  <p className="text-[10px]">Định dạng mã hóa khuyên dùng là UTF-8</p>
                </div>
              )}
            </div>

            {csvData.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] border-b pb-1">
                  <span className="font-bold text-zinc-700">Xem trước dữ liệu hàng đầu:</span>
                  <span className="font-mono text-zinc-500">Tổng cộng: {csvData.length} dòng</span>
                </div>
                <div className="max-h-36 overflow-y-auto border border-zinc-200 rounded p-1 bg-zinc-50 font-mono text-[9px] text-zinc-600 space-y-1.5 custom-scrollbar">
                  {csvData.slice(0, 3).map((row, idx) => (
                    <div key={idx} className="p-1.5 bg-white border rounded">
                      <strong className="text-zinc-800 font-bold">Dòng #{idx + 1}:</strong> {row.slice(0, 5).join(' | ')} ...
                    </div>
                  ))}
                  {csvData.length > 3 && (
                    <p className="text-center text-[9px] text-zinc-400 font-bold pt-1">... và {csvData.length - 3} dòng khác</p>
                  )}
                </div>

                <div className="pt-2">
                  <Button
                    onClick={handleImportCSVData}
                    disabled={isProcessing}
                    className="w-full bg-zinc-900 hover:bg-zinc-800 text-white font-black h-9 text-xs rounded-xs cursor-pointer flex items-center justify-center gap-2 shadow"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Bắt đầu Import {csvData.length} Dòng vào hệ thống
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};
