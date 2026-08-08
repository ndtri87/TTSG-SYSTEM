import React, { useState, useMemo } from 'react';
import {
  Plus,
  Search,
  Filter,
  Download,
  Upload,
  Eye,
  Edit3,
  Trash2,
  X,
  FileSpreadsheet,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Send,
  Building,
  User,
  Phone,
  MessageSquare,
  Sparkles,
  Calendar,
  Layers,
  ChevronDown
} from 'lucide-react';
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp
} from 'firebase/firestore';
import { db, handleDbError } from '../lib/db';
import { CRMFeedback, CRMPatientType, CRMPriority, CRMStatus, OperationType } from '../types';
import { Button, Badge } from './UI';
import { useToast } from './Toast';
import { cn } from '../lib/utils';

const CHANNELS = [
  'Google review',
  'Hộp thư góp ý',
  'Nhân viên Bệnh viện',
  'Tại Bệnh viện',
  'Khảo sát',
  'Điện thoại CS',
  'Tổng đài',
  'Zalo',
  'Facebook'
];

const DEPARTMENTS = [
  '1. Khoa VIP',
  '2. Khoa Nhi',
  '3. Khoa khám bệnh',
  '4. Khoa Sản',
  '5. Khoa Xét nghiệm',
  '6. Khoa CĐHA',
  '7. Khoa Cấp cứu',
  '9. Khoa Nội',
  '10. Khoa Ngoại',
  '11. Khoa lọc thận',
  '12. Khoa YHCT',
  '13. Khoa Dược',
  '15. Phòng Hành chính',
  '16. Phòng Kế toán - thu ngân',
  '17. Bảo vệ',
  '18. Vệ sinh',
  '19. Đơn vị nội soi tiêu hóa'
];

const MAIN_TOPICS = [
  '1. Chờ - Khám',
  '1. Chờ - CLS',
  '1. Chờ - Thanh toán',
  '1. Chờ - Lấy thuốc',
  '1. Chờ - Khác',
  '2. Chất lượng - Cấp cứu',
  '2. Chất lượng - Khám nội',
  '2. Chất lượng - Khám ngoại',
  '2. Chất lượng - Khám sản',
  '2. Chất lượng - Khám Nhi',
  '2. Chất lượng - Khám Mắt',
  '2. Chất lượng - Khám YHCT',
  '2. Chất lượng - Nội trú',
  '2. Chất lượng - CĐHA',
  '2. Chất lượng - Xét nghiệm',
  '2. Chất lượng - Căntin',
  '2. Chất lượng - Vệ sinh',
  '2. Chất lượng - Thiếu thuốc',
  '2. Chất lượng - Chung',
  '3. CSVC - Tiện ích cung cấp',
  '3. CSVC - Khu vực nội trú',
  '3. CSVC - Khu vực Toilet',
  '3. CSVC - Cổng vào',
  '3. CSVC - Khác',
  '3. CSVC - Chung',
  '5. Giá - Gửi xe',
  '5. Giá - Khám',
  '5. Giá - Nội trú',
  '5. Giá - Thắc mắc',
  '5. Giá - Chung',
  '6. Nhân viên - Điều dưỡng',
  '6. Nhân viên - Thu ngân, hóa đơn',
  '6. Nhân viên - Bác sĩ',
  '6. Nhân viên - Lao công',
  '6. Nhân viên - Khác',
  '6. Nhân viên - Chung',
  '7. Quy trình - CLS',
  '7. Quy trình - Cấp giấy nghỉ BHXH',
  '7. Quy trình - Nhập viện',
  '7. Quy trình - Thanh toán',
  '7. Quy trình - Cấp thuốc',
  '7. Quy trình - Cấp cứu',
  '7. Quy trình - Nội trú',
  '7. Quy trình - Đăng ký',
  '7. Quy trình - Khác',
  '7. Quy trình - Bảo lãnh VP',
  '7. Quy trình - Khám',
  '7. Quy trình - Chung',
  '8. Thắc mắc - dịch vụ',
  '8. Thắc mắc khác',
  '8. Thắc mắc - Quy trình',
  '8. Thắc mắc - điều trị',
  '9. Góp ý khác'
];

const PRIORITIES: CRMPriority[] = [
  '1 - Cần phản hồi ngay',
  '2 - Giải quyết trong ngày',
  '3 - Hẹn giải quyết (chưa xác nhận thời gian)',
  '4 - Ghi nhận',
  '5 - Ghi nhận'
];

const STATUSES: CRMStatus[] = [
  '1 - Đã giải quyết',
  '2 - Chưa giải quyết (Bệnh viện)',
  '3 - Chưa giải quyết (Khách hàng)',
  '4 - Thông tin sai',
  '5 - Khách hàng kết thúc',
  '6 - Ghi nhận'
];

const CS_STAFF_LIST = [
  'Dung',
  'Trân',
  'Diễm',
  'Thu',
  'Tâm',
  'Tỷ',
  'Thoa',
  'Mai',
  'Bích',
  'Thanh Trúc',
  'Lê Hạnh'
];

interface CSFeedbackCRUDProps {
  feedbacks: CRMFeedback[];
  currentUserName?: string;
}

export const CSFeedbackCRUD: React.FC<CSFeedbackCRUDProps> = ({
  feedbacks,
  currentUserName = 'CSKH'
}) => {
  const { showToast } = useToast();

  // Filter States
  const [searchTerm, setSearchTerm] = useState('');
  const [filterPatientType, setFilterPatientType] = useState('all');
  const [filterChannel, setFilterChannel] = useState('all');
  const [filterDepartment, setFilterDepartment] = useState('all');
  const [filterTopic, setFilterTopic] = useState('all');
  const [filterPriority, setFilterPriority] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterCS, setFilterCS] = useState('all');

  // Modals
  const [showAddEditModal, setShowAddEditModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [editingItem, setEditingItem] = useState<CRMFeedback | null>(null);
  const [viewingItem, setViewingItem] = useState<CRMFeedback | null>(null);

  // Form State with ALL 17 Fields (removed gui)
  const [formData, setFormData] = useState<Omit<CRMFeedback, 'id'>>({
    codeNumber: 0,
    receiveDate: new Date().toLocaleDateString('vi-VN'),
    patientType: 'Ngoại trú',
    customerName: '',
    patientCode: '',
    channel: 'Tại Bệnh viện',
    phone: '',
    content: '',
    mainTopic: '2. Chất lượng - Chung',
    department: '3. Khoa khám bệnh',
    relatedStaff: '',
    priority: '2 - Giải quyết trong ngày',
    initialHandler: currentUserName,
    resolutionDetail: '',
    resolverName: 'Dung',
    transferDate: '',
    status: '2 - Chưa giải quyết (Bệnh viện)',
    notes: ''
  });

  // Filtered List
  const filteredList = useMemo(() => {
    return feedbacks.filter((item) => {
      const matchSearch =
        searchTerm === '' ||
        item.customerName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.phone?.includes(searchTerm) ||
        item.patientCode?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.content?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.relatedStaff?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        String(item.codeNumber).includes(searchTerm);

      const matchPatientType = filterPatientType === 'all' || item.patientType === filterPatientType;
      const matchChannel = filterChannel === 'all' || item.channel === filterChannel;
      const matchDepartment = filterDepartment === 'all' || item.department === filterDepartment;
      const matchTopic = filterTopic === 'all' || item.mainTopic === filterTopic;
      const matchPriority = filterPriority === 'all' || item.priority === filterPriority;
      const matchStatus = filterStatus === 'all' || item.status === filterStatus;
      const matchCS = filterCS === 'all' || item.resolverName === filterCS;

      return (
        matchSearch &&
        matchPatientType &&
        matchChannel &&
        matchDepartment &&
        matchTopic &&
        matchPriority &&
        matchStatus &&
        matchCS
      );
    });
  }, [
    feedbacks,
    searchTerm,
    filterPatientType,
    filterChannel,
    filterDepartment,
    filterTopic,
    filterPriority,
    filterStatus,
    filterCS
  ]);

  // Statistics
  const stats = useMemo(() => {
    const total = feedbacks.length;
    const resolved = feedbacks.filter((f) => f.status === '1 - Đã giải quyết').length;
    const pendingHospital = feedbacks.filter((f) => f.status === '2 - Chưa giải quyết (Bệnh viện)').length;
    const pendingClient = feedbacks.filter((f) => f.status === '3 - Chưa giải quyết (Khách hàng)').length;
    const urgent = feedbacks.filter((f) => f.priority === '1 - Cần phản hồi ngay').length;
    return { total, resolved, pendingHospital, pendingClient, urgent };
  }, [feedbacks]);

  // Open Create Modal
  const handleOpenCreate = () => {
    const nextCode = feedbacks.length > 0 ? Math.max(...feedbacks.map((f) => f.codeNumber || 0)) + 1 : 1;
    setEditingItem(null);
    setFormData({
      codeNumber: nextCode,
      receiveDate: new Date().toLocaleDateString('vi-VN'),
      patientType: 'Ngoại trú',
      customerName: '',
      patientCode: '',
      channel: 'Tại Bệnh viện',
      phone: '',
      content: '',
      mainTopic: '2. Chất lượng - Chung',
      department: '3. Khoa khám bệnh',
      relatedStaff: '',
      priority: '2 - Giải quyết trong ngày',
      initialHandler: currentUserName,
      resolutionDetail: '',
      resolverName: 'Dung',
      transferDate: '',
      status: '2 - Chưa giải quyết (Bệnh viện)',
      notes: ''
    });
    setShowAddEditModal(true);
  };

  // Open Edit Modal
  const handleOpenEdit = (item: CRMFeedback) => {
    setEditingItem(item);
    setFormData({
      codeNumber: item.codeNumber || 0,
      receiveDate: item.receiveDate || new Date().toLocaleDateString('vi-VN'),
      patientType: item.patientType || 'Ngoại trú',
      customerName: item.customerName || '',
      patientCode: item.patientCode || '',
      channel: item.channel || 'Tại Bệnh viện',
      phone: item.phone || '',
      content: item.content || '',
      mainTopic: item.mainTopic || '2. Chất lượng - Chung',
      department: item.department || '3. Khoa khám bệnh',
      relatedStaff: item.relatedStaff || '',
      priority: item.priority || '2 - Giải quyết trong ngày',
      initialHandler: item.initialHandler || currentUserName,
      resolutionDetail: item.resolutionDetail || '',
      resolverName: item.resolverName || 'Dung',
      transferDate: item.transferDate || '',
      status: item.status || '2 - Chưa giải quyết (Bệnh viện)',
      notes: item.notes || ''
    });
    setShowAddEditModal(true);
  };

  // Save Record
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.customerName.trim() || !formData.content.trim()) {
      showToast('Vui lòng nhập Tên khách hàng và Nội dung phản ánh!', 'warning');
      return;
    }

    try {
      if (editingItem) {
        await updateDoc(doc(db, 'crm_feedbacks', editingItem.id), {
          ...formData,
          updatedAt: serverTimestamp()
        });
        showToast(`Đã cập nhật phản ánh #${formData.codeNumber} thành công!`, 'success');
      } else {
        await addDoc(collection(db, 'crm_feedbacks'), {
          ...formData,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
        showToast(`Đã tạo phản ánh CSKH mới thành công!`, 'success');
      }
      setShowAddEditModal(false);
    } catch (err) {
      handleDbError(err, OperationType.WRITE, 'crm_feedbacks');
      showToast('Lỗi khi lưu phiếu phản ánh CSKH', 'error');
    }
  };

  // Delete Record
  const handleDelete = async (id: string, code?: number, name?: string) => {
    if (!window.confirm(`Bạn có chắc muốn xóa phiếu phản ánh #${code || ''} của "${name || 'Khách hàng'}"?`)) return;
    try {
      await deleteDoc(doc(db, 'crm_feedbacks', id));
      showToast('Đã xóa phiếu phản ánh!', 'info');
    } catch (err) {
      handleDbError(err, OperationType.DELETE, 'crm_feedbacks');
    }
  };

  // Export CSV
  const handleExportCSV = () => {
    if (filteredList.length === 0) {
      showToast('Không có dữ liệu để xuất CSV', 'warning');
      return;
    }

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

    const rows = filteredList.map((item) => [
      `"${item.receiveDate || ''}"`,
      `"${item.patientType || ''}"`,
      `"${item.customerName || ''}"`,
      `"${item.channel || ''}"`,
      `"${item.phone || ''}"`,
      `"${(item.content || '').replace(/"/g, '""')}"`,
      `"${item.mainTopic || ''}"`,
      `"${item.department || ''}"`,
      `"${item.relatedStaff || ''}"`,
      `"${item.priority || ''}"`,
      `"${item.initialHandler || ''}"`,
      `"${(item.resolutionDetail || '').replace(/"/g, '""')}"`,
      `"${item.resolverName || ''}"`,
      `"${item.transferDate || ''}"`,
      `"${item.status || ''}"`,
      `"${(item.notes || '').replace(/"/g, '""')}"`
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `DS_GOP_Y_CSKH_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Đã xuất tập tin CSV thành công!', 'success');
  };

  return (
    <div className="space-y-3 font-sans text-xs">
      {/* STATS HEADER CARDS */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        <div className="bg-white p-3 rounded-none border border-zinc-200 shadow-2xs flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Tổng phiếu tiếp nhận</p>
            <p className="text-xl font-black text-zinc-900">{stats.total}</p>
          </div>
          <div className="w-8 h-8 rounded bg-zinc-100 text-zinc-800 flex items-center justify-center font-bold">
            <FileSpreadsheet className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white p-3 rounded-none border border-emerald-200 bg-emerald-50/30 shadow-2xs flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider">Đã giải quyết</p>
            <p className="text-xl font-black text-emerald-900">{stats.resolved}</p>
          </div>
          <div className="w-8 h-8 rounded bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
            <CheckCircle2 className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white p-3 rounded-none border border-amber-200 bg-amber-50/30 shadow-2xs flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold text-amber-700 uppercase tracking-wider">Chưa giải quyết (BV)</p>
            <p className="text-xl font-black text-amber-900">{stats.pendingHospital}</p>
          </div>
          <div className="w-8 h-8 rounded bg-amber-100 text-amber-800 flex items-center justify-center font-bold">
            <Clock className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white p-3 rounded-none border border-blue-200 bg-blue-50/30 shadow-2xs flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold text-blue-700 uppercase tracking-wider">Chờ KH phản hồi</p>
            <p className="text-xl font-black text-blue-900">{stats.pendingClient}</p>
          </div>
          <div className="w-8 h-8 rounded bg-blue-100 text-blue-800 flex items-center justify-center font-bold">
            <User className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white p-3 rounded-none border border-rose-200 bg-rose-50/30 shadow-2xs flex items-center justify-between col-span-2 sm:col-span-1">
          <div>
            <p className="text-[10px] font-bold text-rose-700 uppercase tracking-wider">Cần phản hồi ngay</p>
            <p className="text-xl font-black text-rose-900">{stats.urgent}</p>
          </div>
          <div className="w-8 h-8 rounded bg-rose-100 text-rose-800 flex items-center justify-center font-bold">
            <AlertTriangle className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* FILTER & TOOLBAR BOARD */}
      <div className="bg-white p-3 rounded-none border border-zinc-200 shadow-xs space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 bg-rose-600 inline-block rounded-xs"></span>
            <h2 className="font-extrabold text-sm text-zinc-900 uppercase tracking-tight flex items-center gap-1.5">
              QUẢN LÝ CS GÓP Ý & PHẢN ÁNH KHÁCH HÀNG
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <Button
              onClick={handleExportCSV}
              variant="outline"
              className="h-8 px-3 text-xs font-bold gap-1.5 cursor-pointer border-zinc-300 hover:bg-zinc-100"
            >
              <Download className="w-3.5 h-3.5 text-zinc-700" /> Xuất Excel / CSV
            </Button>
            <Button
              onClick={handleOpenCreate}
              className="h-8 px-3.5 bg-zinc-900 hover:bg-zinc-800 text-white font-bold text-xs rounded-xs gap-1.5 cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" /> Thêm mới
            </Button>
          </div>
        </div>

        {/* SEARCH & DETAILED FILTER DROPDOWNS BAR */}
        <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-9 gap-2 pt-2 border-t border-zinc-100">
          <div className="sm:col-span-2 lg:col-span-2 relative">
            <input
              type="text"
              placeholder="Tìm theo Tên KH, SĐT, MBN, Nội dung, Mã..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 bg-zinc-50 border border-zinc-200 rounded text-xs outline-none focus:bg-white focus:border-zinc-400 font-medium"
            />
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-2.5" />
          </div>

          <select
            value={filterPatientType}
            onChange={(e) => setFilterPatientType(e.target.value)}
            className="p-1.5 bg-zinc-50 border border-zinc-200 rounded text-xs outline-none font-semibold text-zinc-700"
          >
            <option value="all">-- Loại BN (Tất cả) --</option>
            <option value="Ngoại trú">Ngoại trú</option>
            <option value="Nội trú">Nội trú</option>
            <option value="Cấp cứu">Cấp cứu</option>
          </select>

          <select
            value={filterChannel}
            onChange={(e) => setFilterChannel(e.target.value)}
            className="p-1.5 bg-zinc-50 border border-zinc-200 rounded text-xs outline-none font-semibold text-zinc-700"
          >
            <option value="all">-- Kênh tiếp nhận --</option>
            {CHANNELS.map((ch) => (
              <option key={ch} value={ch}>
                {ch}
              </option>
            ))}
          </select>

          <select
            value={filterDepartment}
            onChange={(e) => setFilterDepartment(e.target.value)}
            className="p-1.5 bg-zinc-50 border border-zinc-200 rounded text-xs outline-none font-semibold text-zinc-700"
          >
            <option value="all">-- Khoa liên quan --</option>
            {DEPARTMENTS.map((dp) => (
              <option key={dp} value={dp}>
                {dp}
              </option>
            ))}
          </select>

          <select
            value={filterPriority}
            onChange={(e) => setFilterPriority(e.target.value)}
            className="p-1.5 bg-zinc-50 border border-zinc-200 rounded text-xs outline-none font-semibold text-zinc-700"
          >
            <option value="all">-- Mức ưu tiên --</option>
            {PRIORITIES.map((pr) => (
              <option key={pr} value={pr}>
                {pr}
              </option>
            ))}
          </select>

          <select
            value={filterCS}
            onChange={(e) => setFilterCS(e.target.value)}
            className="p-1.5 bg-zinc-50 border border-zinc-200 rounded text-xs outline-none font-semibold text-zinc-700"
          >
            <option value="all">-- Tên CS phụ trách --</option>
            {CS_STAFF_LIST.map((cs) => (
              <option key={cs} value={cs}>
                {cs}
              </option>
            ))}
          </select>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="p-1.5 bg-zinc-50 border border-zinc-200 rounded text-xs outline-none font-semibold text-zinc-700"
          >
            <option value="all">-- Kết quả xử lý --</option>
            {STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

        </div>
      </div>

      {/* FULL DATA TABLE WITH ALL 17 SHEET COLUMNS */}
      <div className="bg-white rounded-none border border-zinc-200 shadow-xs overflow-hidden">
        <div className="p-2.5 bg-zinc-50 border-b border-zinc-200 flex items-center justify-between text-xs font-bold text-zinc-700">
          <span>Danh sách kết quả ({filteredList.length} / {feedbacks.length} phiếu)</span>
          {(filterPatientType !== 'all' || filterChannel !== 'all' || filterDepartment !== 'all' || filterPriority !== 'all' || filterStatus !== 'all' || filterCS !== 'all' || searchTerm) && (
            <button
              onClick={() => {
                setSearchTerm('');
                setFilterPatientType('all');
                setFilterChannel('all');
                setFilterDepartment('all');
                setFilterTopic('all');
                setFilterPriority('all');
                setFilterStatus('all');
                setFilterCS('all');
              }}
              className="text-rose-600 hover:underline cursor-pointer font-bold text-[11px]"
            >
              🔄 Xóa bộ lọc
            </button>
          )}
        </div>

        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse text-xs whitespace-nowrap min-w-[1800px]">
            <thead>
              <tr className="bg-zinc-100 border-b border-zinc-200 text-zinc-600 font-extrabold uppercase text-[10px]">
                <th className="p-2.5 w-12 text-center font-mono sticky left-0 bg-zinc-100 z-10 border-r border-zinc-200">STT</th>
                <th className="p-2.5 w-28">NGÀY TIẾP NHẬN</th>
                <th className="p-2.5 w-28">LOẠI BN</th>
                <th className="p-2.5 min-w-[180px] font-bold">TÊN KHÁCH HÀNG</th>
                <th className="p-2.5 w-28">SỐ ĐIỆN THOẠI</th>
                <th className="p-2.5 w-32">KÊNH TIẾP NHẬN</th>
                <th className="p-2.5 min-w-[280px]">NỘI DUNG PHẢN ÁNH</th>
                <th className="p-2.5 min-w-[160px]">CHỦ ĐỀ CHÍNH</th>
                <th className="p-2.5 min-w-[150px]">KHOA LIÊN QUAN</th>
                <th className="p-2.5 min-w-[150px]">BÁC SĨ / NV LIÊN QUAN</th>
                <th className="p-2.5 min-w-[140px]">MỨC ƯU TIÊN</th>
                <th className="p-2.5 min-w-[140px]">NV TIẾP NHẬN BĐ</th>
                <th className="p-2.5 min-w-[240px]">CS XÁC MINH & GIẢI QUYẾT</th>
                <th className="p-2.5 w-24">TÊN CS</th>
                <th className="p-2.5 w-28">NGÀY CHUYỂN</th>
                <th className="p-2.5 min-w-[160px]">KẾT QUẢ XỬ LÝ</th>
                <th className="p-2.5 min-w-[180px]">GHI CHÚ (KHOA)</th>
                <th className="p-2.5 w-24 text-right sticky right-0 bg-zinc-100 z-10 border-l border-zinc-200">THAO TÁC</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 font-medium">
              {filteredList.length === 0 ? (
                <tr>
                  <td colSpan={18} className="p-8 text-center text-zinc-400 font-bold">
                    Không tìm thấy phản ánh góp ý nào phù hợp với bộ lọc.
                  </td>
                </tr>
              ) : (
                filteredList.map((fb, idx) => (
                  <tr key={fb.id} className="hover:bg-amber-50/30 transition border-b border-zinc-100">
                    {/* STT */}
                    <td className="p-2.5 text-center font-mono font-bold text-zinc-500 sticky left-0 bg-white z-10 border-r border-zinc-200">
                      #{fb.codeNumber || idx + 1}
                    </td>

                    {/* 2. THỜI GIAN TIẾP NHẬN */}
                    <td className="p-2.5 font-mono text-zinc-600 font-semibold">{fb.receiveDate || '-'}</td>

                    {/* 3. NỘI TRÚ / NGOẠI TRÚ */}
                    <td className="p-2.5">
                      <span
                        className={cn(
                          'px-2 py-0.5 rounded text-[10px] font-extrabold',
                          fb.patientType === 'Cấp cứu'
                            ? 'bg-rose-100 text-rose-800 border border-rose-200'
                            : fb.patientType === 'Nội trú'
                            ? 'bg-indigo-100 text-indigo-800 border border-indigo-200'
                            : 'bg-sky-100 text-sky-800 border border-sky-200'
                        )}
                      >
                        {fb.patientType}
                      </span>
                    </td>

                    {/* 4. TÊN KHÁCH HÀNG */}
                    <td className="p-2.5 font-bold text-zinc-900">{fb.customerName}</td>

                    {/* 6. ĐIỆN THOẠI */}
                    <td className="p-2.5 font-mono text-zinc-700 font-semibold">{fb.phone || '-'}</td>

                    {/* 5. KÊNH TIẾP NHẬN */}
                    <td className="p-2.5">
                      <span className="px-2 py-0.5 rounded bg-zinc-100 text-zinc-800 font-semibold border border-zinc-200 text-[10px]">
                        {fb.channel}
                      </span>
                    </td>

                    {/* 7. NỘI DUNG */}
                    <td className="p-2.5 max-w-xs truncate text-zinc-800" title={fb.content}>
                      {fb.content}
                    </td>

                    {/* 8. CHỦ ĐỀ CHÍNH */}
                    <td className="p-2.5 font-semibold text-zinc-700">{fb.mainTopic || '-'}</td>

                    {/* 9. KHOA LIÊN QUAN */}
                    <td className="p-2.5 font-bold text-zinc-800">{fb.department || '-'}</td>

                    {/* 10. BÁC SĨ/ NHÂN VIÊN LIÊN QUAN */}
                    <td className="p-2.5 text-zinc-600">{fb.relatedStaff || '-'}</td>

                    {/* 11. ƯU TIÊN */}
                    <td className="p-2.5">
                      <span
                        className={cn(
                          'px-2 py-0.5 rounded text-[10px] font-bold',
                          fb.priority?.includes('1')
                            ? 'bg-rose-500 text-white'
                            : fb.priority?.includes('2')
                            ? 'bg-amber-100 text-amber-800 border border-amber-300'
                            : 'bg-zinc-100 text-zinc-700'
                        )}
                      >
                        {fb.priority || '-'}
                      </span>
                    </td>

                    {/* 12. NV TIẾP NHẬN BAN ĐẦU */}
                    <td className="p-2.5 text-zinc-600">{fb.initialHandler || '-'}</td>

                    {/* 13. CS XÁC MINH & GIẢI QUYẾT */}
                    <td className="p-2.5 max-w-xs truncate text-emerald-900 font-medium" title={fb.resolutionDetail}>
                      {fb.resolutionDetail || '-'}
                    </td>

                    {/* 14. TÊN CS */}
                    <td className="p-2.5 font-black text-amber-700">{fb.resolverName || '-'}</td>

                    {/* 15. NGÀY CHUYỂN KHOA */}
                    <td className="p-2.5 font-mono text-zinc-500">{fb.transferDate || '-'}</td>

                    {/* 16. KẾT QUẢ */}
                    <td className="p-2.5">
                      <span
                        className={cn(
                          'px-2 py-0.5 rounded text-[10px] font-extrabold',
                          fb.status?.includes('1')
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : fb.status?.includes('2')
                            ? 'bg-amber-100 text-amber-800 border border-amber-300'
                            : fb.status?.includes('3')
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-zinc-100 text-zinc-700'
                        )}
                      >
                        {fb.status}
                      </span>
                    </td>

                    {/* 17. GHI CHÚ */}
                    <td className="p-2.5 text-zinc-500 max-w-xs truncate" title={fb.notes}>
                      {fb.notes || '-'}
                    </td>

                    {/* THAO TÁC */}
                    <td className="p-2.5 text-right sticky right-0 bg-white z-10 border-l border-zinc-200">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => {
                            setViewingItem(fb);
                            setShowDetailModal(true);
                          }}
                          className="p-1 hover:bg-zinc-100 text-zinc-600 rounded cursor-pointer"
                          title="Xem chi tiết"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleOpenEdit(fb)}
                          className="p-1 hover:bg-amber-100 text-amber-700 rounded cursor-pointer"
                          title="Chỉnh sửa"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(fb.id, fb.codeNumber, fb.customerName)}
                          className="p-1 hover:bg-rose-100 text-rose-600 rounded cursor-pointer"
                          title="Xóa phiếu"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ➕ MODAL ADD / EDIT WITH ALL 17 FIELDS */}
      {showAddEditModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-none max-w-3xl w-full p-5 shadow-2xl space-y-3 border border-zinc-200 max-h-[90vh] overflow-y-auto custom-scrollbar">
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="font-extrabold text-sm text-zinc-900 flex items-center gap-1.5 uppercase">
                <Edit3 className="w-4 h-4 text-amber-600" />
                {editingItem ? `Sửa phiếu phản ánh #${formData.codeNumber}` : 'Tạo mới phiếu phản ánh CSKH'}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddEditModal(false)}
                className="p-1 hover:bg-zinc-100 rounded text-zinc-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 text-xs">
              {/* PHÂN NHÓM 1: THÔNG TIN TIẾP NHẬN BAN ĐẦU */}
              <div className="p-3 bg-zinc-50 rounded border border-zinc-200 space-y-2">
                <h4 className="font-black text-zinc-800 uppercase text-[11px] flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-zinc-600" /> 1. THÔNG TIN BỆNH NHÂN & TIẾP NHẬN
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-zinc-700 mb-1">THỜI GIAN TIẾP NHẬN</label>
                    <input
                      type="text"
                      value={formData.receiveDate}
                      onChange={(e) => setFormData({ ...formData, receiveDate: e.target.value })}
                      placeholder="DD/MM/YYYY"
                      className="w-full p-2 border border-zinc-200 rounded font-mono font-bold"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-zinc-700 mb-1">LOẠI BN (NỘI/NGOẠI TRÚ)</label>
                    <select
                      value={formData.patientType}
                      onChange={(e) => setFormData({ ...formData, patientType: e.target.value as CRMPatientType })}
                      className="w-full p-2 border border-zinc-200 rounded font-bold"
                    >
                      <option value="Ngoại trú">Ngoại trú</option>
                      <option value="Nội trú">Nội trú</option>
                      <option value="Cấp cứu">Cấp cứu</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="block font-bold text-zinc-700 mb-1">TÊN KHÁCH HÀNG *</label>
                    <input
                      type="text"
                      required
                      placeholder="Nhập tên bệnh nhân / MBN..."
                      value={formData.customerName}
                      onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                      className="w-full p-2 border border-zinc-200 rounded font-bold"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-zinc-700 mb-1">SỐ ĐIỆN THOẠI</label>
                    <input
                      type="text"
                      placeholder="Nhập SĐT..."
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      className="w-full p-2 border border-zinc-200 rounded font-mono"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-zinc-700 mb-1">KÊNH TIẾP NHẬN</label>
                    <select
                      value={formData.channel}
                      onChange={(e) => setFormData({ ...formData, channel: e.target.value })}
                      className="w-full p-2 border border-zinc-200 rounded font-semibold"
                    >
                      {CHANNELS.map((ch) => (
                        <option key={ch} value={ch}>
                          {ch}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* PHÂN NHÓM 2: NỘI DUNG & KHOA BÁC SĨ LIÊN QUAN */}
              <div className="p-3 bg-zinc-50 rounded border border-zinc-200 space-y-2">
                <h4 className="font-black text-zinc-800 uppercase text-[11px] flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5 text-zinc-600" /> 2. NỘI DUNG PHẢN ÁNH & KHOA BÁC SĨ
                </h4>

                <div>
                  <label className="block font-bold text-zinc-700 mb-1">NỘI DUNG PHẢN ÁNH / GÓP Ý *</label>
                  <textarea
                    rows={3}
                    required
                    placeholder="Nội dung chi tiết góp ý của khách hàng..."
                    value={formData.content}
                    onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                    className="w-full p-2 border border-zinc-200 rounded font-medium"
                  ></textarea>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="block font-bold text-zinc-700 mb-1">CHỦ ĐỀ CHÍNH</label>
                    <select
                      value={formData.mainTopic}
                      onChange={(e) => setFormData({ ...formData, mainTopic: e.target.value })}
                      className="w-full p-2 border border-zinc-200 rounded font-semibold"
                    >
                      {MAIN_TOPICS.map((tp) => (
                        <option key={tp} value={tp}>
                          {tp}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-zinc-700 mb-1">KHOA LIÊN QUAN</label>
                    <select
                      value={formData.department}
                      onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                      className="w-full p-2 border border-zinc-200 rounded font-bold"
                    >
                      {DEPARTMENTS.map((dp) => (
                        <option key={dp} value={dp}>
                          {dp}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-zinc-700 mb-1">BÁC SĨ / NV LIÊN QUAN</label>
                    <input
                      type="text"
                      placeholder="VD: BS Vương Hữu Định, KTV Tiến..."
                      value={formData.relatedStaff || ''}
                      onChange={(e) => setFormData({ ...formData, relatedStaff: e.target.value })}
                      className="w-full p-2 border border-zinc-200 rounded font-semibold"
                    />
                  </div>
                </div>
              </div>

              {/* PHÂN NHÓM 3: MỨC ĐỘ & NV PHÂN CÔNG */}
              <div className="p-3 bg-zinc-50 rounded border border-zinc-200 space-y-2">
                <h4 className="font-black text-zinc-800 uppercase text-[11px] flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-zinc-600" /> 3. ƯU TIÊN & CHUYÊN VIÊN PHỤ TRÁCH
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <div>
                    <label className="block font-bold text-zinc-700 mb-1">MỨC ĐỘ ƯU TIÊN</label>
                    <select
                      value={formData.priority}
                      onChange={(e) => setFormData({ ...formData, priority: e.target.value as CRMPriority })}
                      className="w-full p-2 border border-zinc-200 rounded font-bold text-rose-700"
                    >
                      {PRIORITIES.map((pr) => (
                        <option key={pr} value={pr}>
                          {pr}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-zinc-700 mb-1">NV TIẾP NHẬN BĐ</label>
                    <input
                      type="text"
                      placeholder="Họ tên NV..."
                      value={formData.initialHandler || ''}
                      onChange={(e) => setFormData({ ...formData, initialHandler: e.target.value })}
                      className="w-full p-2 border border-zinc-200 rounded"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-zinc-700 mb-1">TÊN CS PHỤ TRÁCH</label>
                    <select
                      value={formData.resolverName || 'Dung'}
                      onChange={(e) => setFormData({ ...formData, resolverName: e.target.value })}
                      className="w-full p-2 border border-zinc-200 rounded font-bold text-amber-800"
                    >
                      {CS_STAFF_LIST.map((cs) => (
                        <option key={cs} value={cs}>
                          {cs}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-zinc-700 mb-1">NGÀY CHUYỂN KHOA</label>
                    <input
                      type="text"
                      placeholder="DD/MM/YYYY"
                      value={formData.transferDate || ''}
                      onChange={(e) => setFormData({ ...formData, transferDate: e.target.value })}
                      className="w-full p-2 border border-zinc-200 rounded font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* PHÂN NHÓM 4: XÁC MINH, KẾT QUẢ & GHI CHÚ */}
              <div className="p-3 bg-zinc-50 rounded border border-zinc-200 space-y-2">
                <h4 className="font-black text-zinc-800 uppercase text-[11px] flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-zinc-600" /> 4. XÁC MINH, KẾT QUẢ & GHI CHÚ
                </h4>

                <div>
                  <label className="block font-bold text-zinc-700 mb-1">CS XÁC MINH & GIẢI QUYẾT</label>
                  <textarea
                    rows={2}
                    placeholder="Chi tiết phương án hỗ trợ và kết quả trao đổi với bệnh nhân..."
                    value={formData.resolutionDetail || ''}
                    onChange={(e) => setFormData({ ...formData, resolutionDetail: e.target.value })}
                    className="w-full p-2 border border-zinc-200 rounded font-medium"
                  ></textarea>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-zinc-700 mb-1">KẾT QUẢ XỬ LÝ *</label>
                    <select
                      value={formData.status}
                      onChange={(e) => setFormData({ ...formData, status: e.target.value as CRMStatus })}
                      className="w-full p-2 border border-zinc-200 rounded font-extrabold text-emerald-800"
                    >
                      {STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-zinc-700 mb-1">GHI CHÚ (KHOA ĐÃ GIẢI QUYẾT)</label>
                    <input
                      type="text"
                      placeholder="Ghi chú kết quả..."
                      value={formData.notes || ''}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                      className="w-full p-2 border border-zinc-200 rounded font-medium"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t">
                <Button type="button" variant="outline" onClick={() => setShowAddEditModal(false)} className="cursor-pointer">
                  Hủy
                </Button>
                <Button type="submit" className="bg-zinc-900 text-white hover:bg-zinc-800 font-bold cursor-pointer">
                  Lưu Phiếu CSKH
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 👁️ DETAIL VIEW MODAL */}
      {showDetailModal && viewingItem && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-none max-w-xl w-full p-5 shadow-2xl space-y-3 border border-zinc-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-2">
              <div>
                <span className="font-mono text-xs text-zinc-400 font-bold">Phiếu CSKH #{viewingItem.codeNumber || ''}</span>
                <h3 className="font-black text-base text-zinc-900">{viewingItem.customerName}</h3>
              </div>
              <button
                onClick={() => setShowDetailModal(false)}
                className="p-1 hover:bg-zinc-100 rounded text-zinc-400 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2 p-2.5 bg-zinc-50 rounded border border-zinc-200">
                <div>
                  <span className="text-zinc-500 font-bold">Thời gian tiếp nhận:</span>{' '}
                  <span className="font-mono font-bold text-zinc-800">{viewingItem.receiveDate || '-'}</span>
                </div>
                <div>
                  <span className="text-zinc-500 font-bold">Loại bệnh nhân:</span>{' '}
                  <span className="font-bold text-indigo-700">{viewingItem.patientType}</span>
                </div>
                <div>
                  <span className="text-zinc-500 font-bold">Điện thoại:</span>{' '}
                  <span className="font-mono text-zinc-800">{viewingItem.phone || '-'}</span>
                </div>
                <div>
                  <span className="text-zinc-500 font-bold">Kênh tiếp nhận:</span>{' '}
                  <span className="font-bold text-zinc-800">{viewingItem.channel}</span>
                </div>
              </div>

              <div className="p-3 bg-zinc-50 rounded border border-zinc-200 space-y-1">
                <span className="font-black text-zinc-700 uppercase text-[10px]">Nội dung phản ánh:</span>
                <p className="font-medium text-zinc-800 whitespace-pre-wrap leading-relaxed">{viewingItem.content}</p>
              </div>

              <div className="grid grid-cols-2 gap-2 p-2.5 bg-zinc-50 rounded border border-zinc-200">
                <div>
                  <span className="text-zinc-500 font-bold">Chủ đề chính:</span>{' '}
                  <span className="font-semibold text-zinc-800">{viewingItem.mainTopic}</span>
                </div>
                <div>
                  <span className="text-zinc-500 font-bold">Khoa liên quan:</span>{' '}
                  <span className="font-bold text-zinc-900">{viewingItem.department}</span>
                </div>
                <div>
                  <span className="text-zinc-500 font-bold">Bác sĩ / NV liên quan:</span>{' '}
                  <span className="font-semibold text-zinc-800">{viewingItem.relatedStaff || 'Chưa có'}</span>
                </div>
                <div>
                  <span className="text-zinc-500 font-bold">Mức ưu tiên:</span>{' '}
                  <span className="font-bold text-rose-700">{viewingItem.priority}</span>
                </div>
              </div>

              <div className="p-3 bg-emerald-50 rounded border border-emerald-200 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-black text-emerald-800 uppercase text-[10px]">CS xác minh & giải quyết:</span>
                  <span className="font-bold text-emerald-900 text-[11px]">CS: {viewingItem.resolverName || 'Chưa phân công'}</span>
                </div>
                <p className="font-medium text-emerald-900 whitespace-pre-wrap leading-relaxed">
                  {viewingItem.resolutionDetail || 'Chưa cập nhật chi tiết xử lý.'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 p-2.5 bg-zinc-50 rounded border border-zinc-200">
                <div className="col-span-2">
                  <span className="text-zinc-500 font-bold">Ngày chuyển khoa:</span>{' '}
                  <span className="font-mono text-zinc-800">{viewingItem.transferDate || '-'}</span>
                </div>
                <div className="col-span-2">
                  <span className="text-zinc-500 font-bold">Kết quả xử lý:</span>{' '}
                  <span className="font-black text-emerald-800">{viewingItem.status}</span>
                </div>
                {viewingItem.notes && (
                  <div className="col-span-2">
                    <span className="text-zinc-500 font-bold">Ghi chú khoa:</span>{' '}
                    <span className="font-medium text-zinc-800">{viewingItem.notes}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t">
              <Button variant="outline" onClick={() => setShowDetailModal(false)} className="cursor-pointer">
                Đóng
              </Button>
              <Button
                onClick={() => {
                  setShowDetailModal(false);
                  handleOpenEdit(viewingItem);
                }}
                className="bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer"
              >
                Chỉnh Sửa
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
