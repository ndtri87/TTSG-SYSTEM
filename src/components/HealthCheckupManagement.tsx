import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  FileText, 
  Upload, 
  Search, 
  Download, 
  RefreshCw, 
  AlertTriangle, 
  Eye, 
  Plus, 
  Database, 
  BarChart2, 
  Sparkles, 
  UserCheck, 
  Activity, 
  Link2, 
  Trash2, 
  User, 
  Edit3,
  FileSpreadsheet,
  CheckCircle,
  X,
  FileCheck,
  FolderOpen,
  Loader2,
  Code,
  Copy,
  Check
} from 'lucide-react';
import { 
  collection, 
  query, 
  orderBy, 
  onSnapshot, 
  doc, 
  setDoc, 
  deleteDoc, 
  serverTimestamp,
  getDocs
} from 'firebase/firestore';
import { db } from '../lib/db';
import { UserProfile, HealthCheckupRecord } from '../types';
import { useToast } from './Toast';
import { Button, Card, Badge, Modal, ConfirmModal } from './UI';
import { useDatabase } from './FirebaseProvider';
import { isSuperAdmin } from '../lib/permissions';
import { SYT_GRID_SPEC, SYTColumnDef, exportSYTMultiSheetExcel } from '../lib/sytDataGridSpec';

// Helper to safely convert ANY value (string, number, boolean, object, array) to a plain string
export const safeVal = (val: any, defaultStr: string = ''): string => {
  if (val === null || val === undefined) return defaultStr;
  if (typeof val === 'string') return val;
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  if (typeof val === 'object') {
    if (Array.isArray(val)) {
      const parts = val.map(v => safeVal(v)).filter(Boolean);
      return parts.join(', ') || defaultStr;
    }
    const entries = Object.entries(val)
      .map(([k, v]) => {
        if (v === null || v === undefined || v === false || v === 'Không' || v === 'false') return null;
        if (v === true || v === 'Có') return k;
        if (typeof v === 'object') return `${k}: ${safeVal(v)}`;
        return `${k}: ${v}`;
      })
      .filter(Boolean);
    return entries.length > 0 ? entries.join('; ') : defaultStr;
  }
  return String(val);
};

// Default empty record template
const createEmptyRecord = (newId: string): HealthCheckupRecord => ({
  id: newId,
  trangThai: 'Hợp lệ',
  ngayKham: new Date().toISOString().split('T')[0],
  doiTuongKham: 'Khám sức khỏe định kỳ theo TT25',
  diaDiemKham: 'Bệnh viện Tâm Trí Sài Gòn',
  soCCCD: '',
  hoTen: '',
  ngaySinh: '1990-01-01',
  gioiTinh: 'Nam',
  danToc: 'Kinh',
  nhomMau: 'O',
  yeuToNhomMau: 'Rh+',
  bhyt: '',
  sdt: '',
  choOHienTai: '',
  phuongXa: '',
  lyDoKSK: 'Khám sức khỏe định kỳ',
  ngheNghiep: '',
  noiCongTac: '',
  noiCongTacXaPhuong: '',
  hinhThucChiTra: 'Người sử dụng lao động chi trả',
  hinhThucNhaNuocHoTro: 'Không',
  nguonKhac: '',
  tienSuGiaDinh: 'Chưa phát hiện bất thường',
  tienSuKhac: '',
  tienSuBenh5Nam: 'Không',
  tienSuThanKinh: 'Không',
  tienSuMat: 'Không',
  tienSuTai: 'Không',
  tienSuTimMach: 'Không',
  tienSuPhauThuatTim: 'Không',
  tienSuTangHuyetAp: 'Không',
  tienSuKhoTho: 'Không',
  tienSuPhoi: 'Không',
  tienSuThan: 'Không',
  tienSuRuouBia: 'Không',
  tienSuDaiThaoDuong: 'Không',
  tienSuTamThan: 'Không',
  tienSuMatYThuc: 'Không',
  tienSuNgatChongMat: 'Không',
  tienSuTieuHoa: 'Không',
  tienSuRoiLoanGiacNgu: 'Không',
  tienSuTaiBien: 'Không',
  tienSuCotSong: 'Không',
  tienSuRuouBiaLienTuc: 'Không',
  tienSuMaTuy: 'Không',
  tienSuBenhKhac: '',
  dangDieuTriBenh: 'Không',
  chiTietDieuTri: '',
  tienSuThaiSan: 'Không',
  chiTietThaiSan: '',
  chieuCao: '165',
  canNang: '60',
  nhipTho: '18',
  mach: '75',
  huyetApTT: '120',
  huyetApTTr: '80',
  phanLoaiTheLuc: 'Loại I',

  tuanHoan: { batThuong: 'Chưa phát hiện bất thường', soBo: '', xacDinh: '', phanLoai: 'Loại I' },
  hoHap: { batThuong: 'Chưa phát hiện bất thường', soBo: '', xacDinh: '', phanLoai: 'Loại I' },
  tieuHoa: { batThuong: 'Chưa phát hiện bất thường', soBo: '', xacDinh: '', phanLoai: 'Loại I' },
  thanTietNieu: { batThuong: 'Chưa phát hiện bất thường', soBo: '', xacDinh: '', phanLoai: 'Loại I' },
  noiTiet: { batThuong: 'Chưa phát hiện bất thường', soBo: '', xacDinh: '', phanLoai: 'Loại I' },
  coXuongKhop: { batThuong: 'Chưa phát hiện bất thường', soBo: '', xacDinh: '', phanLoai: 'Loại I' },
  thanKinh: { batThuong: 'Chưa phát hiện bất thường', soBo: '', xacDinh: '', phanLoai: 'Loại I' },
  ngoaiKhoa: { batThuong: 'Chưa phát hiện bất thường', soBo: '', xacDinh: '', phanLoai: 'Loại I' },
  daLieu: { batThuong: 'Chưa phát hiện bất thường', soBo: '', xacDinh: '', phanLoai: 'Loại I' },
  sanKhoa: { batThuong: 'Không', soBo: '', xacDinh: '', phanLoai: 'Loại I' },
  phuKhoa: { batThuong: 'Chưa phát hiện bất thường', soBo: '', xacDinh: '', phanLoai: 'Loại I' },
  mat: { batThuong: 'Chưa phát hiện bất thường', soBo: '', xacDinh: '', phanLoai: 'Loại I' },
  taiMuiHong: { batThuong: 'Chưa phát hiện bất thường', soBo: '', xacDinh: '', phanLoai: 'Loại I' },
  rangHamMat: { batThuong: 'Chưa phát hiện bất thường', soBo: '', xacDinh: '', phanLoai: 'Loại I' },

  thiLuc: { khongKinhMP: '10/10', khongKinhMT: '10/10', kinhLoMP: '', kinhLoMT: '', coKinhMP: '', coKinhMT: '' },
  khucXa: { mpDoCau: '', mpDoTru: '', mpTruc: '', mtDoCau: '', mtDoTru: '', mtTruc: '' },

  phieuKham: 'PK-2026-0001',
  soLuongHC: '4.50',
  huyetSacTo: '14.0',
  hematocrit: '40.0',
  mcv: '85.0',
  mch: '30.0',
  mchc: '35.0',
  rdw: '13.0',
  soLuongBachCau: '6.50',
  bachCauTrungTinh: '3.50',
  bachCauLympho: '2.00',
  bachCauDonNhan: '0.50',
  bachCauAiToan: '0.15',
  bachCauAiKiem: '0.02',
  soLuongTieuCau: '250',
  duongMau: '5.2',
  ure: '4.8',
  creatinin: '65.0',
  asatGOT: '18.0',
  alatGPT: '19.0',
  tiTrong: '1.015',
  pH: '6.5',
  bachCauNT: 'Âm tính',
  hongCauNT: 'Âm tính',
  nitrit: 'Âm tính',
  proteinNT: 'Âm tính',
  glucoseNT: 'Âm tính',
  theCetonic: 'Âm tính',
  bilirubinNT: 'Âm tính',
  urobilinogen: 'Âm tính',
  nuocTieuKhac: '',

  kqXQuangTimPhoi: 'X-quang ngực thẳng: Chưa ghi nhận bất thường',
  canLamSangKhac: 'Tất cả bình thường',
  chiTietCanLamSangKhac: '',
  xnCoTuCung: '',
  xnHPV: '',
  xquangNhu: '',
  sieuAmVu: '',

  ketLuanICD: 'Đủ sức khỏe làm việc',
  phanLoaiSucKhoe: 'Loại I',
  yeuToNguyCoDeNghi: 'Duy trì chế độ ăn uống, sinh hoạt điều độ',
  elabBarcode: '',
  mabn: ''
});

// Sample Data option
const SAMPLE_RECORDS: HealthCheckupRecord[] = [
  {
    ...createEmptyRecord('KSK-2026-001'),
    trangThai: 'Hợp lệ',
    ngayKham: '2026-08-01',
    soCCCD: '079180018079',
    hoTen: 'NGUYỄN THỊ THỦY TRANG',
    ngaySinh: '1980-09-29',
    gioiTinh: 'Nữ',
    bhyt: 'DN479180018079',
    sdt: '0982051880',
    choOHienTai: '10/30 Prosper Plaza, P. Tân Thới Nhất, Q12',
    lyDoKSK: 'Khám sức khỏe định kỳ',
    ngheNghiep: 'Giáo viên mầm non',
    noiCongTac: 'Trường mầm non Hoa Hồng',
    chieuCao: '154',
    canNang: '64',
    mach: '89',
    huyetApTT: '120',
    huyetApTTr: '60',
    phanLoaiTheLuc: 'Loại II',
    noiTiet: { batThuong: 'Có', soBo: '', xacDinh: 'E05.8 - Nhiễm độc giáp khác', phanLoai: 'Loại II' },
    phuKhoa: { batThuong: 'Có', soBo: '', xacDinh: 'C82.8 - Viêm cổ tử cung', phanLoai: 'Loại II' },
    mat: { batThuong: 'Có', soBo: '', xacDinh: 'H52.6 - Rối loạn khúc xạ khác', phanLoai: 'Loại II' },
    soLuongHC: '4.40',
    huyetSacTo: '13.9',
    soLuongBachCau: '9.18',
    soLuongTieuCau: '393',
    duongMau: '6.66',
    creatinin: '46.4',
    ketLuanICD: 'E05.8 - Nhiễm độc giáp khác; H52.6 - Rối loạn khúc xạ; C82.8',
    phanLoaiSucKhoe: 'Loại II',
    yeuToNguyCoDeNghi: 'Tái khám chuyên khoa Nội tiết & Mắt sau 3 tháng.',
    elabBarcode: '0108261984',
    mabn: '19011869'
  },
  {
    ...createEmptyRecord('KSK-2026-002'),
    trangThai: 'Hợp lệ',
    ngayKham: '2026-08-01',
    soCCCD: '079168022435',
    hoTen: 'BÙI THỊ THU NGUYỆT',
    ngaySinh: '1968-01-01',
    gioiTinh: 'Nữ',
    bhyt: 'DN479168022435',
    sdt: '0903123456',
    choOHienTai: '124 ĐHT 06, Phường Đông Hưng Thuận, TP.HCM',
    lyDoKSK: 'Khám cấp cứu / Tăng huyết áp',
    ngheNghiep: 'Nội công',
    noiCongTac: 'Tự do',
    chieuCao: '158',
    canNang: '58',
    mach: '78',
    huyetApTT: '150',
    huyetApTTr: '90',
    phanLoaiTheLuc: 'Loại III',
    tuanHoan: { batThuong: 'Có', soBo: 'Tăng huyết áp', xacDinh: 'I10 - Tăng huyết áp vô căn', phanLoai: 'Loại III' },
    soLuongHC: '4.72',
    huyetSacTo: '16.3',
    soLuongBachCau: '6.26',
    soLuongTieuCau: '209',
    duongMau: '5.1',
    creatinin: '75.9',
    ketLuanICD: 'I10 - Bệnh tăng huyết áp vô căn (nguyên phát)',
    phanLoaiSucKhoe: 'Loại III',
    yeuToNguyCoDeNghi: 'Duy trì điều trị Tăng huyết áp. Tái khám định kỳ theo hẹn.',
    elabBarcode: '0108261968',
    mabn: '22024353'
  }
];

export const HealthCheckupManagement: React.FC<{ currentUser: UserProfile }> = ({ currentUser }) => {
  const { showToast } = useToast();
  const { profile, hasPermission } = useDatabase();
  const userProfile = profile || currentUser;
  const isAdmin = isSuperAdmin(userProfile);

  const canEditRecords = isAdmin || hasPermission('health_checkup_records_edit');
  const canDeleteRecords = isAdmin || hasPermission('health_checkup_records_delete');
  const canEditOcr = isAdmin || hasPermission('health_checkup_ocr_edit');
  const canEditReports = isAdmin || hasPermission('health_checkup_reports_edit');
  const canEditConfig = isAdmin || hasPermission('health_checkup_config_edit');
  const canDeleteConfig = isAdmin || hasPermission('health_checkup_config_delete');

  const [activeTab, setActiveTab] = useState<'datagrid' | 'import' | 'report'>('datagrid');

  // Firestore Sync State
  const [records, setRecords] = useState<HealthCheckupRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Search & Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [healthCategoryFilter, setHealthCategoryFilter] = useState<string>('all');
  
  // Selected Record View & Edit
  const [selectedRecord, setSelectedRecord] = useState<HealthCheckupRecord | null>(null);
  const [editingRecord, setEditingRecord] = useState<HealthCheckupRecord | null>(null);
  const [editActiveTab, setEditActiveTab] = useState<'hanhChinh' | 'tienSu' | 'theLuc' | 'lamSang' | 'eLab' | 'cdha'>('hanhChinh');

  // Import / Upload State
  const [pdfText, setPdfText] = useState('');
  const [uploadedPdfFiles, setUploadedPdfFiles] = useState<{ name: string; size: number; pages: number }[]>([]);
  
  const [elabCsvText, setElabCsvText] = useState('');
  const [uploadedCsvFile, setUploadedCsvFile] = useState<{ name: string; size: number; rowsCount: number } | null>(null);
  const [copiedJson, setCopiedJson] = useState(false);
  const [processWarnings, setProcessWarnings] = useState<string[]>([]);
  
  const [isProcessing, setIsProcessing] = useState(false);
  const [isOcrProcessingKsk, setIsOcrProcessingKsk] = useState(false);
  const [isOcrProcessingLab, setIsOcrProcessingLab] = useState(false);

  // Delete modal states
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [isClearAllConfirmOpen, setIsClearAllConfirmOpen] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);

  // Row selection state for export and bulk actions
  const [selectedRowIds, setSelectedRowIds] = useState<string[]>([]);

  // Inline editing state for DataGrid cells
  const [inlineEditCell, setInlineEditCell] = useState<{ recordId: string; sytCode: string } | null>(null);
  const [inlineEditValue, setInlineEditValue] = useState<string>('');

  // Level 1 Group Info with dynamic column ranges and start indices
  const l1GroupInfo = useMemo(() => {
    const groups: { name: string; startIndex: number; endIndex: number; count: number }[] = [];
    SYT_GRID_SPEC.forEach((col, idx) => {
      const last = groups[groups.length - 1];
      if (last && last.name === col.l1Group) {
        last.endIndex = idx;
        last.count += 1;
      } else {
        groups.push({
          name: col.l1Group,
          startIndex: idx,
          endIndex: idx,
          count: 1
        });
      }
    });
    return groups;
  }, []);

  // Level 1 Group Spans
  const l1GroupSpans = useMemo(() => {
    const res: { name: string; span: number }[] = [];
    SYT_GRID_SPEC.forEach(col => {
      const last = res[res.length - 1];
      if (last && last.name === col.l1Group) {
        last.span += 1;
      } else {
        res.push({ name: col.l1Group, span: 1 });
      }
    });
    return res;
  }, []);

  // Level 2 Subgroup Spans
  const l2SubgroupSpans = useMemo(() => {
    const res: { name: string; span: number; l1Group: string }[] = [];
    SYT_GRID_SPEC.forEach(col => {
      const last = res[res.length - 1];
      const subgroupName = col.l2Subgroup || '';
      if (last && last.name === subgroupName && last.l1Group === col.l1Group) {
        last.span += 1;
      } else {
        res.push({ name: subgroupName, span: 1, l1Group: col.l1Group });
      }
    });
    return res;
  }, []);

  // Handle Save Inline Edit Cell
  const handleSaveInlineCell = async (record: HealthCheckupRecord, col: SYTColumnDef, newValue: string) => {
    try {
      const updatedRecord = col.setValue(record, newValue);
      await setDoc(doc(db, 'kham_suc_khoe_records', record.id), {
        ...updatedRecord,
        updatedAt: serverTimestamp()
      });
      setInlineEditCell(null);
      showToast(`Đã lưu [${col.l3Header}] = "${newValue}"!`, 'success');
    } catch (err) {
      console.error(err);
      showToast('Lỗi khi lưu chỉnh sửa trực tiếp!', 'error');
    }
  };

  // File Input & Table Scroll Sync Refs
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const csvInputRef = useRef<HTMLInputElement>(null);
  const topScrollRef = useRef<HTMLDivElement>(null);
  const tableScrollRef = useRef<HTMLDivElement>(null);
  const [tableScrollWidth, setTableScrollWidth] = useState(3600);

  // Sync horizontal scroll positions between top bar and table
  const handleTopScroll = () => {
    if (topScrollRef.current && tableScrollRef.current) {
      tableScrollRef.current.scrollLeft = topScrollRef.current.scrollLeft;
    }
  };

  const handleTableScroll = () => {
    if (topScrollRef.current && tableScrollRef.current) {
      topScrollRef.current.scrollLeft = tableScrollRef.current.scrollLeft;
    }
  };

  // Keep scrollbar width in sync with real table scroll width
  useEffect(() => {
    if (tableScrollRef.current) {
      const sw = tableScrollRef.current.scrollWidth;
      if (sw > 0) setTableScrollWidth(sw);
    }
  }, [records, activeTab]);

  // Precise smooth scroll to column group using native scrollIntoView on target column header
  const scrollToColumnGroup = (colIndex: number) => {
    if (tableScrollRef.current) {
      const container = tableScrollRef.current;
      if (colIndex === 0) {
        container.scrollTo({ left: 0, behavior: 'smooth' });
        if (topScrollRef.current) topScrollRef.current.scrollTo({ left: 0, behavior: 'smooth' });
        return;
      }
      const targetTh = document.getElementById(`col-header-${colIndex}`);
      if (targetTh) {
        targetTh.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'start' });
      }
    }
  };

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Realtime Sync with Firestore collection `kham_suc_khoe_records`
  useEffect(() => {
    const q = query(collection(db, 'kham_suc_khoe_records'), orderBy('ngayKham', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const loaded: HealthCheckupRecord[] = snapshot.docs.map(d => ({
        id: d.id,
        ...d.data()
      } as HealthCheckupRecord));
      setRecords(loaded);
      setIsLoading(false);
    }, (error) => {
      console.error('Firestore listener error:', error);
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Clear all records from Firestore
  const handleClearAllRecords = async () => {
    try {
      const querySnapshot = await getDocs(collection(db, 'kham_suc_khoe_records'));
      const deletePromises = querySnapshot.docs.map(d => deleteDoc(doc(db, 'kham_suc_khoe_records', d.id)));
      await Promise.all(deletePromises);
      setIsClearAllConfirmOpen(false);
      showToast('Đã xóa sạch dữ liệu khám sức khỏe!', 'success');
    } catch (err) {
      console.error(err);
      showToast('Lỗi khi xóa dữ liệu!', 'error');
    }
  };

  // Seed sample data on demand
  const handleSeedSampleData = async () => {
    setIsSeeding(true);
    try {
      for (const rec of SAMPLE_RECORDS) {
        await setDoc(doc(db, 'kham_suc_khoe_records', rec.id), {
          ...rec,
          createdAt: serverTimestamp()
        });
      }
      showToast('Nạp 2 hồ sơ mẫu thành công!', 'success');
    } catch (err) {
      console.error(err);
      showToast('Lỗi khi nạp dữ liệu mẫu!', 'error');
    } finally {
      setIsSeeding(false);
    }
  };

  // Filtered Records
  const filteredRecords = useMemo(() => {
    return records.filter(r => {
      const matchSearch = 
        (r.hoTen || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (r.soCCCD || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (r.elabBarcode || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (r.mabn || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (r.choOHienTai || '').toLowerCase().includes(searchTerm.toLowerCase());
      
      const matchStatus = statusFilter === 'all' || r.trangThai === statusFilter;
      const matchHealth = healthCategoryFilter === 'all' || r.phanLoaiSucKhoe === healthCategoryFilter;

      return matchSearch && matchStatus && matchHealth;
    });
  }, [records, searchTerm, statusFilter, healthCategoryFilter]);

  // Selection Checkers & Handlers
  const isAllSelected = useMemo(() => {
    if (filteredRecords.length === 0) return false;
    return filteredRecords.every(r => selectedRowIds.includes(r.id));
  }, [filteredRecords, selectedRowIds]);

  const isSomeSelected = useMemo(() => {
    if (filteredRecords.length === 0) return false;
    return filteredRecords.some(r => selectedRowIds.includes(r.id)) && !isAllSelected;
  }, [filteredRecords, selectedRowIds, isAllSelected]);

  const handleToggleSelectRow = (id: string) => {
    setSelectedRowIds(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      const filteredIds = new Set(filteredRecords.map(r => r.id));
      setSelectedRowIds(prev => prev.filter(id => !filteredIds.has(id)));
    } else {
      const filteredIds = filteredRecords.map(r => r.id);
      setSelectedRowIds(prev => Array.from(new Set([...prev, ...filteredIds])));
    }
  };

  const handleClearSelection = () => {
    setSelectedRowIds([]);
  };

  // Paginated Data
  const paginatedRecords = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredRecords.slice(start, start + itemsPerPage);
  }, [filteredRecords, currentPage]);

  const totalPages = Math.ceil(filteredRecords.length / itemsPerPage) || 1;

  // Measure table width for top scrollbar sync
  useEffect(() => {
    const updateWidth = () => {
      if (tableScrollRef.current) {
        setTableScrollWidth(tableScrollRef.current.scrollWidth || 3600);
      }
    };
    updateWidth();
    const timer = setTimeout(updateWidth, 250);
    return () => clearTimeout(timer);
  }, [paginatedRecords, activeTab, records]);

  // Handle Single Record Delete
  const handleDeleteRecord = async () => {
    if (!deleteTargetId) return;
    try {
      await deleteDoc(doc(db, 'kham_suc_khoe_records', deleteTargetId));
      showToast('Đã xóa hồ sơ khám sức khỏe!', 'success');
      setDeleteTargetId(null);
      if (selectedRecord?.id === deleteTargetId) setSelectedRecord(null);
      if (editingRecord?.id === deleteTargetId) setEditingRecord(null);
    } catch (err) {
      showToast('Lỗi khi xóa hồ sơ!', 'error');
    }
  };

  // Helper to run PDF OCR with exponential retry and quota limit protection
  const fetchOcrWithRetry = async (
    url: string,
    bodyData: { fileData: string; fileName: string; mimeType: string },
    maxRetries = 3
  ): Promise<any> => {
    let attempt = 1;
    while (attempt <= maxRetries) {
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(bodyData)
        });

        let data: any = {};
        try {
          data = await res.json();
        } catch (jsonErr) {
          console.error('Failed to parse JSON response:', jsonErr);
          data = { error: `Phản hồi lỗi hệ thống từ máy chủ (HTTP ${res.status}).` };
        }

        if (res.ok && data.success) {
          return data;
        }

        const errMsg = String(data.error || '').toLowerCase();
        const isTransient = res.status === 429 || res.status === 503 ||
          errMsg.includes('429') || errMsg.includes('503') ||
          errMsg.includes('quá tải') || errMsg.includes('overload') ||
          errMsg.includes('quota') || errMsg.includes('hạn ngạch') ||
          errMsg.includes('limit') || errMsg.includes('unavailable') ||
          errMsg.includes('high demand') || errMsg.includes('resource exhausted');

        if (isTransient && attempt < maxRetries) {
          const waitTime = attempt * 4000 + Math.random() * 2000;
          showToast(`[Hạn ngạch AI] File "${bodyData.fileName}" bị quá tải (429/503). Sẽ tự động thử lại sau ${(waitTime / 1000).toFixed(1)} giây (Lần ${attempt}/${maxRetries})...`, 'info');
          await new Promise((r) => setTimeout(r, waitTime));
          attempt++;
        } else {
          return data;
        }
      } catch (err: any) {
        if (attempt < maxRetries) {
          const waitTime = attempt * 4000;
          await new Promise((r) => setTimeout(r, waitTime));
          attempt++;
        } else {
          return { error: err.message || 'Lỗi kết nối mạng hoặc máy chủ' };
        }
      }
    }
  };

  // Handle PDF File Upload with Real Gemini AI OCR
  const handlePdfFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    setIsOcrProcessingKsk(true);
    const file = files[0]; // ONLY TAKE THE FIRST FILE, single patient!
    const pageEstimate = Math.max(1, Math.round(file.size / 35000));
    
    // Clear previous values to strictly enforce single patient
    setUploadedPdfFiles([{
      name: file.name,
      size: file.size,
      pages: pageEstimate
    }]);
    setPdfText('');

    showToast(`Đang gửi file "${file.name}" tới AI Gemini OCR để xử lý...`, 'info');

    try {
      // Read file as Base64 Data URL
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = (err) => reject(err);
        reader.readAsDataURL(file);
      });

      const mimeType = file.type || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');

      // Call server Gemini OCR endpoint with automatic retry
      const data = await fetchOcrWithRetry('/api/ocr/process-pdf', {
        fileData: base64Data,
        fileName: file.name,
        mimeType: mimeType
      });

      if (data.success && data.text) {
        const text = data.text;
        // Smart check: if user uploaded Lab PDF into KSK upload box by mistake
        if (text.includes('PHIẾU KẾT QUẢ XÉT NGHIỆM') || (text.includes('XN Chi tiết') && !text.includes('phanLoaiSucKhoe'))) {
          showToast(`Phát hiện file "${file.name}" là PHIẾU KẾT QUẢ XÉT NGHIỆM. Đã tự động nạp vào Khung 2 (eLab Xét nghiệm)!`, 'info');
          setElabCsvText(text); // Overwrite!
          setUploadedCsvFile({
            name: file.name,
            size: file.size,
            rowsCount: 1
          });
          setUploadedPdfFiles([]);
          setPdfText('');
        } else {
          setPdfText(text);
          showToast(`Đã hoàn tất AI OCR cho file Giấy KSK!`, 'success');
        }
      } else {
        setPdfText(
          `--- [LỖI OCR FILE: ${file.name}] ---\n` +
          `Không thể trích xuất văn bản qua AI Gemini: ${data.error || 'Lỗi không xác định'}`
        );
        showToast(`Lỗi OCR file Giấy KSK!`, 'error');
      }
    } catch (err: any) {
      console.error('Error uploading PDF for OCR:', err);
      setPdfText(
        `--- [LỖI TẢI FILE: ${file.name}] ---\n` +
        `Lỗi đọc file hoặc kết nối máy chủ: ${err.message}`
      );
      showToast(`Lỗi tải file Giấy KSK!`, 'error');
    }
    setIsOcrProcessingKsk(false);
  };

  // Safe CSV line splitter without catastrophic regex backtracking
  const parseCsvLine = (line: string): string[] => {
    const result: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"') {
        inQuotes = !inQuotes;
      } else if (c === ',' && !inQuotes) {
        result.push(cur.trim().replace(/^"|"$/g, ''));
        cur = '';
      } else {
        cur += c;
      }
    }
    result.push(cur.trim().replace(/^"|"$/g, ''));
    return result;
  };

  // Handle eLab CSV / Lab Result PDF File Upload (Supports Multiple Files per Patient)
  const handleCsvFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const fileArray = Array.from(files);

    setIsOcrProcessingLab(true);
    showToast(`Đang xử lý ${fileArray.length} file kết quả xét nghiệm...`, 'info');

    let newLabTexts: string[] = [];
    let kskRedirectedText = '';
    let successCount = 0;
    let totalAddedSize = 0;

    for (const file of fileArray) {
      totalAddedSize += file.size;
      try {
        if (file.name.toLowerCase().endsWith('.pdf') || file.type.startsWith('image/')) {
          // Call AI OCR for Lab PDF / Image with automatic retry
          const reader = new FileReader();
          const base64Promise = new Promise<string>((resolve) => {
            reader.onload = (e) => {
              const res = e.target?.result as string;
              resolve(res.split(',')[1]);
            };
            reader.readAsDataURL(file);
          });
          const base64Data = await base64Promise;
          const mimeType = file.type || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');

          const data = await fetchOcrWithRetry('/api/ocr/process-lab-pdf', {
            fileData: base64Data,
            fileName: file.name,
            mimeType: mimeType
          });

          if (data.success && data.text) {
            const text = data.text;
            // Smart check: if user uploaded KSK PDF into Lab upload box by mistake
            if (text.includes('phanLoaiSucKhoe') || text.includes('Giấy Khám Sức Khỏe') || text.includes('tienSuGiaDinh')) {
              showToast(`Phát hiện file "${file.name}" là GIẤY KHÁM SỨC KHỎE. Đã tự động nạp vào Khung 1 (Giấy KSK Scan)!`, 'info');
              kskRedirectedText += (kskRedirectedText ? '\n\n' : '') + text;
              setUploadedPdfFiles([{ name: file.name, size: file.size, pages: 1 }]);
            } else {
              newLabTexts.push(text);
              successCount++;
            }
          } else {
            showToast(`Lỗi quét AI OCR file "${file.name}": ${data.error || 'Vui lòng thử lại'}`, 'error');
          }
        } else {
          // Text / CSV reading
          const reader = new FileReader();
          const textPromise = new Promise<string>((resolve) => {
            reader.onload = (e) => resolve(e.target?.result as string || '');
            reader.readAsText(file);
          });
          const content = await textPromise;
          newLabTexts.push(content);
          successCount++;
        }
      } catch (err: any) {
        console.error(`Lỗi nạp file xét nghiệm ${file.name}:`, err);
        showToast(`Có lỗi khi xử lý file "${file.name}": ${err.message}`, 'error');
      }
    }

    if (kskRedirectedText) {
      setPdfText(kskRedirectedText);
    }

    if (newLabTexts.length > 0) {
      const combinedNew = newLabTexts.join('\n\n---\n\n');
      setElabCsvText(prev => (prev ? prev + '\n\n---\n\n' : '') + combinedNew);
      const newNames = fileArray.map(f => f.name).join(', ');
      setUploadedCsvFile(prev => ({
        name: prev ? `${prev.name}, ${newNames}` : newNames,
        size: (prev?.size || 0) + totalAddedSize,
        rowsCount: (prev?.rowsCount || 0) + successCount
      }));
      showToast(`Đã hoàn tất nạp & gộp ${successCount} file kết quả xét nghiệm!`, 'success');
    }

    setIsOcrProcessingLab(false);
  };

  // Remove Vietnamese diacritics for accurate fuzzy matching
  const removeVietnameseTones = (str: string): string => {
    if (!str) return '';
    return str
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toUpperCase()
      .trim();
  };

  // Helper to parse multi-patient objects from OCR text (JSON or Structured text blocks)
  const parseMultiPatientOcr = (rawOcrText: string): any[] => {
    if (!rawOcrText || !rawOcrText.trim()) return [];

    // 1. Try extracting JSON from ```json ... ``` codeblock, or matching array/object structures
    try {
      let jsonString = '';
      const blockMatch = rawOcrText.match(/```json\s*([\s\S]*?)\s*```/);
      if (blockMatch && blockMatch[1]) {
        jsonString = blockMatch[1].trim();
      } else {
        // Try to match balanced brackets [] or {}
        const arrayMatch = rawOcrText.match(/(\[\s*\{[\s\S]*\}\s*\])/);
        if (arrayMatch && arrayMatch[1]) {
          jsonString = arrayMatch[1].trim();
        } else {
          const objectMatch = rawOcrText.match(/(\{\s*"[\s\S]*"\s*:\s*[\s\S]*\})/);
          if (objectMatch && objectMatch[1]) {
            jsonString = objectMatch[1].trim();
          }
        }
      }

      if (jsonString) {
        const parsed = JSON.parse(jsonString);
        if (Array.isArray(parsed)) {
          return parsed;
        } else if (parsed && typeof parsed === 'object') {
          return [parsed];
        }
      }
    } catch (e) {
      console.warn('Could not parse JSON directly, trying raw content parse:', e);
      // Try parsing the raw text directly in case it is just a pure JSON string without backticks
      try {
        const cleanRawText = rawOcrText.trim();
        if (cleanRawText.startsWith('{') || cleanRawText.startsWith('[')) {
          const parsed = JSON.parse(cleanRawText);
          if (Array.isArray(parsed)) return parsed;
          if (parsed && typeof parsed === 'object') return [parsed];
        }
      } catch (e2) {
        console.warn('Raw JSON parse failed as well:', e2);
      }
    }

    // 2. Fallback text block parser for multi-patient records
    const patientBlocks = rawOcrText.split(/--- ĐÃ TRÍCH XUẤT VĂN BẢN OCR:|\[Sở Y Tế - Giấy Khám Sức Khỏe/i).filter(b => b.trim().length > 20);
    const results: any[] = [];

    patientBlocks.forEach((block) => {
      const hoTenMatch = block.match(/(?:Họ tên|Họ và tên|• Họ tên)[:\s]+([^\n|•]+)/i);
      const cccdMatch = block.match(/(?:CCCD|CMND)[:\s]+([0-9A-Z]+)/i);
      const ngaySinhMatch = block.match(/(?:Ngày sinh|Năm sinh)[:\s]+([0-9]{2}\/[0-9]{2}\/[0-9]{4}|[0-9]{4})/i);
      const gioiTinhMatch = block.match(/(?:Giới tính)[:\s]+(Nam|Nữ)/i);
      const sdtMatch = block.match(/(?:SĐT|Số điện thoại)[:\s]+([0-9]{10,11})/i);
      const addressMatch = block.match(/(?:Địa chỉ)[:\s]+([^\n|•]+)/i);
      const noiCongTacMatch = block.match(/(?:Đơn vị|Công tác|Trường)[:\s]+([^\n|•]+)/i);
      const tienSuGiaDinhMatch = block.match(/(?:Tiền sử gia đình)[:\s]+([^\n|•]+)/i);
      const tienSuBenhMatch = block.match(/(?:Tiền sử bệnh|Tiền sử bản thân)[:\s]+([^\n|•]+)/i);
      const tienSuKhacMatch = block.match(/(?:Tiền sử dị ứng|Dị ứng|Đặc biệt)[:\s]+([^\n|•]+)/i);
      const chieuCaoMatch = block.match(/(?:Chiều cao)[:\s]+([0-9]+)/i);
      const canNangMatch = block.match(/(?:Cân nặng)[:\s]+([0-9]+)/i);
      const machMatch = block.match(/(?:Mạch)[:\s]+([0-9]+)/i);
      const huyetApMatch = block.match(/(?:Huyết áp)[:\s]+([0-9]{2,3})\/([0-9]{2,3})/i);
      const matMatch = block.match(/(?:Mắt)[:\s]+([^\n|•]+)/i);
      const tmhMatch = block.match(/(?:Tai Mũi Họng|TMH)[:\s]+([^\n|•]+)/i);
      const rhmMatch = block.match(/(?:Răng Hàm Mặt|RHM)[:\s]+([^\n|•]+)/i);
      const noiKhoaMatch = block.match(/(?:Nội khoa)[:\s]+([^\n|•]+)/i);
      const ngoaiKhoaMatch = block.match(/(?:Ngoại khoa)[:\s]+([^\n|•]+)/i);
      const daLieuMatch = block.match(/(?:Da liễu)[:\s]+([^\n|•]+)/i);
      const phuKhoaMatch = block.match(/(?:Phụ khoa|Sản khoa)[:\s]+([^\n|•]+)/i);
      const xquangMatch = block.match(/(?:X-quang|X quang)[:\s]+([^\n|•]+)/i);
      const sieuAmMatch = block.match(/(?:Siêu âm)[:\s]+([^\n|•]+)/i);
      const ecgMatch = block.match(/(?:Điện tâm đồ|ECG)[:\s]+([^\n|•]+)/i);
      const ketLuanMatch = block.match(/(?:Kết luận|Chẩn đoán)[:\s]+([^\n|•]+)/i);
      const phanLoaiMatch = block.match(/(?:Phân loại|Loại)[:\s]+(Loại [I|II|III|IV|V]{1,3})/i);

      if (hoTenMatch && hoTenMatch[1]) {
        results.push({
          hoTen: hoTenMatch[1].trim(),
          soCCCD: cccdMatch ? cccdMatch[1].trim() : '',
          ngaySinh: ngaySinhMatch ? ngaySinhMatch[1].trim() : '',
          gioiTinh: gioiTinhMatch ? gioiTinhMatch[1].trim() : 'Nam',
          sdt: sdtMatch ? sdtMatch[1].trim() : '',
          choOHienTai: addressMatch ? addressMatch[1].trim() : '',
          noiCongTac: noiCongTacMatch ? noiCongTacMatch[1].trim() : '',
          tienSuGiaDinh: tienSuGiaDinhMatch ? tienSuGiaDinhMatch[1].trim() : 'Bình thường, chưa ghi nhận dị tật bẩm sinh',
          tienSuBenh: tienSuBenhMatch ? tienSuBenhMatch[1].trim() : 'Chưa phát hiện bệnh lý mãn tính',
          tienSuBietEx: tienSuKhacMatch ? tienSuKhacMatch[1].trim() : 'Không',
          chieuCao: chieuCaoMatch ? chieuCaoMatch[1] : '165',
          canNang: canNangMatch ? canNangMatch[1] : '60',
          mach: machMatch ? machMatch[1] : '75',
          huyetApTT: huyetApMatch ? huyetApMatch[1] : '120',
          huyetApTTr: huyetApMatch ? huyetApMatch[2] : '80',
          mat: matMatch ? matMatch[1].trim() : 'Chưa phát hiện bất thường',
          taiMuiHong: tmhMatch ? tmhMatch[1].trim() : 'Chưa phát hiện bất thường',
          rangHamMat: rhmMatch ? rhmMatch[1].trim() : 'Chưa phát hiện bất thường',
          noiKhoa: noiKhoaMatch ? noiKhoaMatch[1].trim() : 'Bình thường',
          ngoaiKhoa: ngoaiKhoaMatch ? ngoaiKhoaMatch[1].trim() : 'Chưa phát hiện bất thường',
          daLieu: daLieuMatch ? daLieuMatch[1].trim() : 'Chưa phát hiện bất thường',
          phuKhoa: phuKhoaMatch ? phuKhoaMatch[1].trim() : 'Chưa phát hiện bất thường',
          xQuang: xquangMatch ? xquangMatch[1].trim() : 'Bình thường, chưa phát hiện tổn thương phổi',
          sieuAm: sieuAmMatch ? sieuAmMatch[1].trim() : '',
          dienTim: ecgMatch ? ecgMatch[1].trim() : '',
          ketLuanICD: ketLuanMatch ? ketLuanMatch[1].trim() : 'Đủ sức khỏe làm việc',
          phanLoaiSucKhoe: phanLoaiMatch ? phanLoaiMatch[1] : 'Loại I'
        });
      }
    });

    return results;
  };

  // Flexible lab value extractor for varying key names in eLab strings
  const getLabVal = (labMap: Record<string, string>, keys: string[], defaultVal: string = ''): string => {
    if (!labMap) return defaultVal;
    for (const k of keys) {
      if (labMap[k]) return labMap[k];
      const foundEntry = Object.entries(labMap).find(([mapKey]) => 
        mapKey.toLowerCase().includes(k.toLowerCase())
      );
      if (foundEntry && foundEntry[1]) return foundEntry[1];
    }
    return defaultVal;
  };

  // Single-patient eLab / PDF Lab Result Parser
  const parseLabPdfFormat = (text: string) => {
    if (!text || !text.trim()) return null;

    // Check if text looks like a lab result report or has lab test parameters
    const isLabText = /PHIẾU KẾT QUẢ|XÉT NGHIỆM|XN Hóa sinh|XN Huyết học|XN Nước tiểu|XN Chi tiết|Mã y tế|Số bệnh phẩm|Bệnh nhân|Glucose|Creatinin|Urea|AST|ALT|RBC|WBC|PLT|HGB|GOT|GPT|Cholesterol|Triglyceride|HDL|LDL/i.test(text);
    if (!isLabText && !text.includes(':')) {
      return null;
    }

    // Extract patient header
    const nameMatch = text.match(/(?:Bệnh nhân|Họ tên|Họ và tên|Tên BN|Khách hàng)[:\s]*([^\n\r]+?)(?:\s+Năm Sinh|\s+Nơi lấy mẫu|\s+Giới tính|\s+Mã|\n|$)/i);
    const rawName = nameMatch ? nameMatch[1].trim() : '';
    const name = rawName.replace(/^[:\s\-]+/, '').trim();

    const yobMatch = text.match(/(?:Năm Sinh|Ngày sinh|Năm sinh)[:\s]*(\d{4})/i);
    const yob = yobMatch ? yobMatch[1] : '';

    const sexMatch = text.match(/(?:Giới tính)[:\s]*(Nam|Nữ)/i);
    const sex = sexMatch ? sexMatch[1] : '';

    const maYTeMatch = text.match(/(?:Mã y tế|Mã BN|Mã bệnh nhân|Mã Y Tế)[:\s]*([^\n\r]+?)(?:\s+Số phiếu|\s+Số bệnh phẩm|\n|$)/i);
    const barcodeMatch = text.match(/(?:Số bệnh phẩm|Barcode|Mã vạch)[:\s]*([\d\-]+)/i);
    const mabn = maYTeMatch ? maYTeMatch[1].trim() : (barcodeMatch ? barcodeMatch[1].trim() : '');

    const addressMatch = text.match(/(?:Địa chỉ|Đơn vị)[:\s]*([^\n\r]+?)(?:\s+BS chỉ định|\s+Khoa|\n|$)/i);
    const address = addressMatch ? addressMatch[1].trim() : '';

    const labMap: Record<string, string> = {};

    // Parse test result rows
    const lines = text.split('\n');
    lines.forEach(line => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('Bệnh nhân') || trimmed.startsWith('Năm Sinh') || trimmed.startsWith('Số phiếu') || trimmed.startsWith('PHIẾU KẾT QUẢ') || trimmed.startsWith('Ghi chú') || trimmed.startsWith('Ngày ') || trimmed.startsWith('XN Chi tiết')) return;

      const matchVal = trimmed.match(/^([A-Za-z0-9\%\-\_\(\)\[\]\/\s\u00C0-\u1EF9]+?)\t+([\d\.]+|NEGATIVE|POSITIVE|[A-Z0-9\+\-]+)/i)
        || trimmed.match(/^([A-Za-z0-9\%\-\_\(\)\[\]\/\s\u00C0-\u1EF9]+?)\s{2,}([\d\.]+|NEGATIVE|POSITIVE|[A-Z0-9\+\-]+)/i)
        || trimmed.match(/^([A-Za-z0-9\%\-\_\(\)\[\]\/\s\u00C0-\u1EF9]+?):\s*([\d\.]+|NEGATIVE|POSITIVE|[A-Z0-9\+\-]+)/i);

      if (matchVal) {
        const testName = matchVal[1].trim();
        const testVal = matchVal[2].trim();
        if (testName && testVal && !testName.includes('TÊN XÉT NGHIỆM') && !testName.includes('XN Hóa sinh') && !testName.includes('XN Huyết học') && !testName.includes('XN Nước tiểu')) {
          labMap[testName] = testVal;
        }
      }
    });

    return {
      patientInfo: {
        mabn: mabn || '',
        hoTen: name || 'BỆNH NHÂN XÉT NGHIỆM',
        namSinh: yob || '',
        gioiTinh: sex || '',
        diaChi: address || '',
        maSoBhyt: '',
        loaiDoiTuong: 'Khám sức khỏe',
        phongKham: '',
        chanDoan: '',
        bacSiChiDinh: '',
        ngayKham: new Date().toLocaleDateString('vi-VN')
      },
      labMap,
      soLuongChiSo: Object.keys(labMap).length,
      rawLineSample: `Phiếu kết quả XN PDF (${name || 'Bệnh nhân'} - ${Object.keys(labMap).length} chỉ số)`
    };
  };

  // Single-patient eLab Row Parser for Tab/CSV pasted line or PDF Lab Result
  const parseSingleElabRow = (rawInput: string) => {
    if (!rawInput || !rawInput.trim()) return null;

    // Check if input is a PDF Lab Result format
    const labPdfObj = parseLabPdfFormat(rawInput);
    if (labPdfObj) return labPdfObj;

    const lines = rawInput.trim().split('\n').filter(l => l.trim().length > 0);
    const dataLines = lines.filter(l => !l.toLowerCase().includes('patient name') && !l.toLowerCase().includes('bar code id'));
    const targetLine = dataLines[0] || lines[0];

    if (!targetLine) return null;

    let parts: string[] = [];
    if (targetLine.includes('\t')) {
      parts = targetLine.split('\t').map(s => s.trim());
    } else if (targetLine.includes('|')) {
      parts = targetLine.split('|').map(s => s.trim());
    } else {
      parts = parseCsvLine(targetLine);
    }

    const mabn = parts[0] || '';
    const hoTen = parts[1] || '';
    const namSinh = parts[2] || '';
    const gioiTinh = parts[3] || '';
    const diaChi = parts[4] || '';
    const maSoBhyt = parts[6] || '';
    const loaiDoiTuong = parts[7] || '';
    const phongKham = parts[8] || '';

    let chanDoan = '';
    let bacSi = '';
    let rawLabStr = '';
    let ngayKham = '';

    parts.forEach((p, idx) => {
      if (p.includes(':') && (p.includes(';') || p.includes('Định lượng') || p.includes('Đo hoạt độ') || p.includes('Điện giải đồ'))) {
        rawLabStr = p;
      } else if (p.toLowerCase().includes('bệnh') || p.toLowerCase().includes('huyết áp') || (p.includes(';') && idx > 5 && idx < 15)) {
        if (!chanDoan) chanDoan = p;
      } else if (p.match(/\d{1,2}\/\d{1,2}\/\d{4}/)) {
        if (!ngayKham) ngayKham = p;
      } else if (idx === 14 && p.length > 2 && !p.includes(':')) {
        bacSi = p;
      }
    });

    if (!rawLabStr) {
      const labMatch = targetLine.match(/((?:[A-Za-z0-9\(\)\[\]\/\-\:\,\.\s]+:\s*[\d\.]+\s*;?\s*)+)/i);
      if (labMatch) rawLabStr = labMatch[1];
    }

    const labMap: Record<string, string> = {};
    if (rawLabStr) {
      rawLabStr.split(';').forEach(item => {
        const p = item.split(':');
        if (p.length >= 2) {
          const k = p[0].trim();
          const v = p.slice(1).join(':').trim();
          if (k && v) {
            labMap[k] = v;
          }
        }
      });
    }

    return {
      patientInfo: {
        mabn: mabn || '',
        hoTen: hoTen || '',
        namSinh: namSinh || '',
        gioiTinh: gioiTinh || '',
        diaChi: diaChi || '',
        maSoBhyt: maSoBhyt || '',
        loaiDoiTuong: loaiDoiTuong || '',
        phongKham: phongKham || '',
        chanDoan: chanDoan || '',
        bacSiChiDinh: bacSi || '',
        ngayKham: ngayKham || ''
      },
      labMap,
      soLuongChiSo: Object.keys(labMap).length,
      rawLineSample: targetLine.length > 100 ? targetLine.slice(0, 100) + '...' : targetLine
    };
  };

  // Group and merge multiple lab test result rows/PDFs belonging to the same patient
  const groupAndMergeElabRows = (rows: any[]) => {
    if (!rows || rows.length <= 1) return rows;

    const mergedRows: any[] = [];

    for (const row of rows) {
      const normName = removeVietnameseTones(row.name || '').trim().toLowerCase();
      const normMabn = (row.mabn || row.barcode || '').trim().toLowerCase();

      const existing = mergedRows.find(item => {
        const itemNormName = removeVietnameseTones(item.name || '').trim().toLowerCase();
        const itemNormMabn = (item.mabn || item.barcode || '').trim().toLowerCase();

        // 1. Match by Mã BN / Barcode
        if (normMabn && itemNormMabn && normMabn === itemNormMabn) {
          return true;
        }
        // 2. Match by Full Name (and YOB if available)
        if (normName && itemNormName && normName !== 'benh nhan xet nghiem' && itemNormName !== 'benh nhan xet nghiem') {
          if (normName === itemNormName) {
            if (!row.yob || !item.yob || row.yob === item.yob) {
              return true;
            }
          }
        }
        // 3. Fallback: If one is generic 'BỆNH NHÂN XÉT NGHIỆM' or empty and there is only 1 named patient so far
        if ((!normName || normName === 'benh nhan xet nghiem') && itemNormName && itemNormName !== 'benh nhan xet nghiem') {
          return true;
        }
        if (normName && normName !== 'benh nhan xet nghiem' && (!itemNormName || itemNormName === 'benh nhan xet nghiem')) {
          return true;
        }
        return false;
      });

      if (existing) {
        // Merge lab test parameters
        existing.labMap = { ...existing.labMap, ...row.labMap };
        if ((!existing.name || existing.name === 'BỆNH NHÂN XÉT NGHIỆM') && row.name && row.name !== 'BỆNH NHÂN XÉT NGHIỆM') {
          existing.name = row.name;
        }
        if (!existing.mabn && row.mabn) existing.mabn = row.mabn;
        if (!existing.barcode && row.barcode) existing.barcode = row.barcode;
        if (!existing.yob && row.yob) existing.yob = row.yob;
        if (!existing.sex && row.sex) existing.sex = row.sex;
        if (!existing.address && row.address) existing.address = row.address;
      } else {
        mergedRows.push({
          ...row,
          labMap: { ...row.labMap },
          used: false
        });
      }
    }

    return mergedRows;
  };

  // Parser for eLab CSV Output & PDF Lab Result Text
  const parseElabCsv = (csvContent: string) => {
    if (!csvContent || !csvContent.trim()) return [];

    // Support multi-patient or multi-page PDF Lab Result blocks separated by '---'
    const pdfBlocks = csvContent.split(/\n\n---\n\n|\n---\n/);
    const parsedPdfLabRows: any[] = [];

    for (const block of pdfBlocks) {
      const labPdfObj = parseLabPdfFormat(block);
      if (labPdfObj) {
        parsedPdfLabRows.push({
          barcode: labPdfObj.patientInfo.mabn,
          name: labPdfObj.patientInfo.hoTen,
          yob: labPdfObj.patientInfo.namSinh,
          sex: labPdfObj.patientInfo.gioiTinh,
          address: labPdfObj.patientInfo.diaChi,
          mabn: labPdfObj.patientInfo.mabn,
          labMap: labPdfObj.labMap,
          used: false
        });
      }
    }

    if (parsedPdfLabRows.length > 0) {
      return groupAndMergeElabRows(parsedPdfLabRows);
    }

    const lines = csvContent.trim().split('\n').filter(l => l.trim().length > 0);
    const dataLines = lines.filter(l => !l.toLowerCase().includes('patient name') && !l.toLowerCase().includes('bar code id'));

    // Check if user pasted a single patient row (like from Excel or tab-separated export)
    if (dataLines.length === 1 || lines.length <= 2) {
      const single = parseSingleElabRow(csvContent);
      if (single) {
        return [{
          barcode: single.patientInfo.mabn,
          name: single.patientInfo.hoTen,
          yob: single.patientInfo.namSinh,
          sex: single.patientInfo.gioiTinh,
          address: single.patientInfo.diaChi,
          mabn: single.patientInfo.mabn,
          labMap: single.labMap,
          used: false
        }];
      }
    }

    const parsedData: any[] = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.toLowerCase().includes('patient name') || line.toLowerCase().includes('bar code id')) continue;

      let cleanRow: string[] = [];
      if (line.includes('\t')) {
        cleanRow = line.split('\t').map(s => s.trim());
      } else if (line.includes('|')) {
        cleanRow = line.split('|').map(s => s.trim());
      } else {
        cleanRow = parseCsvLine(line);
      }

      if (cleanRow.length < 2) continue;

      const barcode = cleanRow[0] || '';
      const name = cleanRow[1] || '';
      const yob = cleanRow[2] || '';
      const sex = cleanRow[3] || '';
      const address = cleanRow[4] || '';
      const mabn = cleanRow[0] || cleanRow[5] || '';

      let ketQuaStr = '';
      cleanRow.forEach(p => {
        if (p.includes(':') && (p.includes(';') || p.includes('Định lượng') || p.includes('Đo hoạt độ') || p.includes('Điện giải đồ'))) {
          ketQuaStr = p;
        }
      });
      if (!ketQuaStr) ketQuaStr = cleanRow[12] || cleanRow[6] || '';

      const labMap: Record<string, string> = {};
      if (ketQuaStr) {
        ketQuaStr.split(';').forEach(item => {
          const parts = item.split(':');
          if (parts.length >= 2) {
            labMap[parts[0].trim()] = parts.slice(1).join(':').trim();
          }
        });
      }

      parsedData.push({
        barcode,
        name,
        yob,
        sex,
        address,
        mabn,
        labMap,
        used: false
      });
    }
    return groupAndMergeElabRows(parsedData);
  };

  // Computed Mismatch Check between PDF OCR Patients and eLab Rows
  const currentOcrPatients = parseMultiPatientOcr(pdfText);
  const currentElabRows = parseElabCsv(elabCsvText);

  const primaryPdfPatientName = currentOcrPatients[0]?.hoTen || '';
  const primaryElabPatientName = currentElabRows[0]?.name || '';

  const hasPdfInput = currentOcrPatients.length > 0 && primaryPdfPatientName.trim().length > 0;
  const hasElabInput = currentElabRows.length > 0 && primaryElabPatientName.trim().length > 0;

  // Strict Mismatch: Both inputs exist, but NO eLab row matches ANY PDF patient
  const isStrictElabMismatch = hasPdfInput && hasElabInput && !currentElabRows.some(e =>
    currentOcrPatients.some(p => {
      const pName = removeVietnameseTones(p.hoTen);
      const eName = removeVietnameseTones(e.name);
      return (
        (p.mabn && e.mabn && p.mabn === e.mabn) ||
        (p.soCCCD && e.mabn && p.soCCCD === e.mabn) ||
        (pName && eName && pName === eName)
      );
    })
  );

  // AI Multi/Single-Patient OCR + eLab CSV Auto-Merger with Multi-Key Matching Engine
  const handleRunAiDataProcess = () => {
    if (isStrictElabMismatch) {
      showToast(`KHÔNG THỂ GHÉP NỐI: Bệnh nhân eLab (${primaryElabPatientName}) KHÔNG khớp với PDF KSK (${primaryPdfPatientName})!`, 'error');
      setProcessWarnings([
        `⛔ KHÓA NÚT GHÉP NỐI: Dữ liệu eLab của bệnh nhân '${primaryElabPatientName}' KHÔNG trùng khớp với '${primaryPdfPatientName}' trên Giấy KSK Scan. Hệ thống từ chối ghép nối để đảm bảo tính chính xác tuyệt đối!`
      ]);
      return;
    }
    setIsProcessing(true);
    setProcessWarnings([]);
    setTimeout(async () => {
      try {
        const ocrPatients = parseMultiPatientOcr(pdfText);
        const elabRows = parseElabCsv(elabCsvText);

        const ocrPatient = ocrPatients[0] || null;
        const elabPatient = elabRows[0] || null;

        if (!ocrPatient && !elabPatient) {
          showToast('Vui lòng tải lên ít nhất Giấy KSK hoặc Kết quả xét nghiệm!', 'warning');
          setIsProcessing(false);
          return;
        }

        const warnings: string[] = [];
        let recordSeq = records.length + 1;
        const recordId = `KSK-2026-${String(recordSeq).padStart(3, '0')}`;

        // Build one single record
        const ocr = ocrPatient || {};
        const matchedElab = elabPatient;
        const labMap = matchedElab ? matchedElab.labMap : {};

        // Helper to safe-cast string fields
        const safeVal = (val: any, defaultVal: string = '') => {
          return (val && String(val).trim()) ? String(val).trim() : defaultVal;
        };

        const getVal = (keys: string[], defaultIfMatched: string) => {
          if (!matchedElab) return '';
          return getLabVal(labMap, keys, defaultIfMatched);
        };

        const mergedRecord: HealthCheckupRecord = {
          ...createEmptyRecord(recordId),
          trangThai: (ocrPatient && elabPatient) ? 'Hợp lệ' : 'Thiếu thông tin',
          loiDetails: (ocrPatient && elabPatient)
            ? ''
            : (!ocrPatient ? 'Chưa có Giấy KSK Scan' : 'Chưa có kết quả xét nghiệm eLab tương ứng'),
          ngayKham: new Date().toISOString().split('T')[0],
          hoTen: ocr.hoTen || (matchedElab ? matchedElab.name : 'Chưa xác định'),
          soCCCD: ocr.soCCCD || '',
          ngaySinh: ocr.ngaySinh || (matchedElab && matchedElab.yob ? `${matchedElab.yob}-01-01` : '1990-01-01'),
          gioiTinh: ocr.gioiTinh || (matchedElab ? matchedElab.sex : 'Nam'),
          sdt: ocr.sdt || '',
          choOHienTai: ocr.choOHienTai || (matchedElab ? matchedElab.address : 'TP. Hồ Chí Minh'),
          noiCongTac: ocr.noiCongTac || '',
          lyDoKSK: ocr.lyDoKSK || 'Khám sức khỏe định kỳ',
          ngheNghiep: ocr.ngheNghiep || '',
          quocTich: ocr.quocTich || 'Việt Nam',
          tonGiao: ocr.tonGiao || 'Không',

          // Tiền sử bệnh bản thân & gia đình
          tienSuGiaDinh: safeVal(ocr.tienSuGiaDinh, 'Bình thường, chưa ghi nhận bệnh lý di truyền/truyền nhiễm'),
          tienSuBanThan: safeVal(ocr.tienSuBenh || ocr.tienSuBanThan, 'Chưa phát hiện bệnh lý mãn tính'),
          tienSuBenh5Nam: safeVal(ocr.tienSuBenh5Nam, 'Không'),
          tienSuDiUng: safeVal(ocr.tienSuDiUng || ocr.tienSuBietEx, 'Không'),
          tienSuKhac: safeVal(ocr.tienSuKhac || ocr.tienSuBietEx, ''),
          tienSuThanKinh: safeVal(ocr.tienSuThanKinh, 'Không'),
          tienSuMat: safeVal(ocr.tienSuMat, 'Không'),
          tienSuTai: safeVal(ocr.tienSuTai, 'Không'),
          tienSuTimMach: safeVal(ocr.tienSuTimMach, 'Không'),
          tienSuPhauThuatTim: safeVal(ocr.tienSuPhauThuatTim, 'Không'),
          tienSuTangHuyetAp: safeVal(ocr.tienSuTangHuyetAp, 'Không'),
          tienSuKhoTho: safeVal(ocr.tienSuKhoTho, 'Không'),
          tienSuPhoi: safeVal(ocr.tienSuPhoi, 'Không'),
          tienSuThan: safeVal(ocr.tienSuThan, 'Không'),
          tienSuRuouBia: safeVal(ocr.tienSuRuouBia, 'Không'),
          tienSuDaiThaoDuong: safeVal(ocr.tienSuDaiThaoDuong, 'Không'),
          tienSuTamThan: safeVal(ocr.tienSuTamThan, 'Không'),
          tienSuMatYThuc: safeVal(ocr.tienSuMatYThuc, 'Không'),
          tienSuNgatChongMat: safeVal(ocr.tienSuNgatChongMat, 'Không'),
          tienSuTieuHoa: safeVal(ocr.tienSuTieuHoa, 'Không'),
          tienSuRoiLoanGiacNgu: safeVal(ocr.tienSuRoiLoanGiacNgu, 'Không'),
          tienSuTaiBien: safeVal(ocr.tienSuTaiBien, 'Không'),
          tienSuCotSong: safeVal(ocr.tienSuCotSong, 'Không'),
          tienSuRuouBiaLienTuc: safeVal(ocr.tienSuRuouBiaLienTuc, 'Không'),
          tienSuMaTuy: safeVal(ocr.tienSuMaTuy, 'Không'),
          tienSuBenhKhac: safeVal(ocr.tienSuBenhKhac, ''),
          dangDieuTriBenh: safeVal(ocr.dangDieuTriBenh, 'Không'),
          chiTietDieuTri: safeVal(ocr.chiTietDieuTri, ''),
          tienSuThaiSan: safeVal(ocr.tienSuThaiSan, 'Không'),
          chiTietThaiSan: safeVal(ocr.chiTietThaiSan, ''),

          // Thể lực
          chieuCao: ocr.chieuCao || '165',
          canNang: ocr.canNang || '60',
          bmi: ocr.bmi || (ocr.chieuCao && ocr.canNang ? (Number(ocr.canNang) / Math.pow(Number(ocr.chieuCao)/100, 2)).toFixed(1) : ''),
          mach: ocr.mach || '75',
          huyetApTT: ocr.huyetApTT || '120',
          huyetApTTr: ocr.huyetApTTr || '80',
          nhipTho: ocr.nhipTho || '18',
          phanLoaiTheLuc: ocr.phanLoaiTheLuc || 'Loại I',

          // Lâm sàng chuyên khoa
          tuanHoan: typeof ocr.tuanHoan === 'object' ? { ...createEmptyRecord('').tuanHoan, ...ocr.tuanHoan } : { ...createEmptyRecord('').tuanHoan, xacDinh: ocr.tuanHoan || 'Chưa phát hiện bất thường' },
          hoHap: typeof ocr.hoHap === 'object' ? { ...createEmptyRecord('').hoHap, ...ocr.hoHap } : { ...createEmptyRecord('').hoHap, xacDinh: ocr.hoHap || 'Chưa phát hiện bất thường' },
          tieuHoa: typeof ocr.tieuHoa === 'object' ? { ...createEmptyRecord('').tieuHoa, ...ocr.tieuHoa } : { ...createEmptyRecord('').tieuHoa, xacDinh: ocr.tieuHoa || 'Chưa phát hiện bất thường' },
          thanTietNieu: typeof ocr.thanTietNieu === 'object' ? { ...createEmptyRecord('').thanTietNieu, ...ocr.thanTietNieu } : { ...createEmptyRecord('').thanTietNieu, xacDinh: ocr.thanTietNieu || 'Chưa phát hiện bất thường' },
          noiTiet: typeof ocr.noiTiet === 'object' ? { ...createEmptyRecord('').noiTiet, ...ocr.noiTiet } : { ...createEmptyRecord('').noiTiet, xacDinh: ocr.noiTiet || 'Chưa phát hiện bất thường' },
          coXuongKhop: typeof ocr.coXuongKhop === 'object' ? { ...createEmptyRecord('').coXuongKhop, ...ocr.coXuongKhop } : { ...createEmptyRecord('').coXuongKhop, xacDinh: ocr.coXuongKhop || 'Chưa phát hiện bất thường' },
          thanKinh: typeof ocr.thanKinh === 'object' ? { ...createEmptyRecord('').thanKinh, ...ocr.thanKinh } : { ...createEmptyRecord('').thanKinh, xacDinh: ocr.thanKinh || 'Chưa phát hiện bất thường' },
          ngoaiKhoa: typeof ocr.ngoaiKhoa === 'object' ? { ...createEmptyRecord('').ngoaiKhoa, ...ocr.ngoaiKhoa } : { ...createEmptyRecord('').ngoaiKhoa, xacDinh: ocr.ngoaiKhoa || 'Chưa phát hiện bất thường' },
          daLieu: typeof ocr.daLieu === 'object' ? { ...createEmptyRecord('').daLieu, ...ocr.daLieu } : { ...createEmptyRecord('').daLieu, xacDinh: ocr.daLieu || 'Chưa phát hiện bất thường' },
          sanKhoa: typeof ocr.sanKhoa === 'object' ? { ...createEmptyRecord('').sanKhoa, ...ocr.sanKhoa } : { ...createEmptyRecord('').sanKhoa, xacDinh: ocr.sanKhoa || 'Không' },
          phuKhoa: typeof ocr.phuKhoa === 'object' ? { ...createEmptyRecord('').phuKhoa, ...ocr.phuKhoa } : { ...createEmptyRecord('').phuKhoa, xacDinh: ocr.phuKhoa || 'Chưa phát hiện bất thường' },
          mat: typeof ocr.mat === 'object' ? { ...createEmptyRecord('').mat, ...ocr.mat } : { ...createEmptyRecord('').mat, xacDinh: ocr.mat || 'Chưa phát hiện bất thường' },
          taiMuiHong: typeof ocr.taiMuiHong === 'object' ? { ...createEmptyRecord('').taiMuiHong, ...ocr.taiMuiHong } : { ...createEmptyRecord('').taiMuiHong, xacDinh: ocr.taiMuiHong || 'Chưa phát hiện bất thường' },
          rangHamMat: typeof ocr.rangHamMat === 'object' ? { ...createEmptyRecord('').rangHamMat, ...ocr.rangHamMat } : { ...createEmptyRecord('').rangHamMat, xacDinh: ocr.rangHamMat || 'Chưa phát hiện bất thường' },

          // Thị lực & Khúc xạ
          thiLuc: typeof ocr.thiLuc === 'object' ? { ...createEmptyRecord('').thiLuc, ...ocr.thiLuc } : createEmptyRecord('').thiLuc,
          khucXa: typeof ocr.khucXa === 'object' ? { ...createEmptyRecord('').khucXa, ...ocr.khucXa } : createEmptyRecord('').khucXa,

          // Chẩn đoán hình ảnh & Khác
          kqXQuangTimPhoi: ocr.kqXQuangTimPhoi || ocr.xQuang || 'Bình thường, chưa phát hiện tổn thương phổi',
          canLamSangKhac: ocr.canLamSangKhac || (ocr.sieuAm ? `Siêu âm: ${ocr.sieuAm}` : ''),
          chiTietCanLamSangKhac: ocr.chiTietCanLamSangKhac || (ocr.dienTim ? `Điện tâm đồ: ${ocr.dienTim}` : ''),

          // Kết luận
          ketLuanICD: ocr.ketLuanICD || 'Đủ sức khỏe làm việc',
          phanLoaiSucKhoe: ocr.phanLoaiSucKhoe || 'Loại I',
          yeuToNguyCoDeNghi: ocr.yeuToNguyCoDeNghi || ocr.tuVanBasi || 'Khám sức khỏe định kỳ',

          // Laboratory test parameters from eLab CSV (only if matched!)
          soLuongHC: getVal(['RBC', 'Hồng cầu'], '4.50'),
          huyetSacTo: getVal(['HGB', 'Huyết sắc tố'], '14.2'),
          hct: getVal(['HCT'], '42.0'),
          mcv: getVal(['MCV'], '88.0'),
          mch: getVal(['MCH'], '29.5'),
          mchc: getVal(['MCHC'], '335'),
          rdwSd: getVal(['RDW-SD'], '39.0'),
          rdwCv: getVal(['RDW-CV'], '12.5'),
          soLuongBachCau: getVal(['WBC', 'Bạch cầu'], '6.50'),
          neut: getVal(['NEUT'], '3.50'),
          lymph: getVal(['LYMPH'], '2.10'),
          mono: getVal(['MONO'], '0.45'),
          eo: getVal(['EO'], '0.15'),
          baso: getVal(['BASO'], '0.03'),
          soLuongTieuCau: getVal(['PLT', 'Tiểu cầu'], '220'),
          pdw: getVal(['PDW'], '11.5'),
          mpv: getVal(['MPV'], '8.8'),
          pLcr: getVal(['P-LCR'], '18.5'),
          pct: getVal(['PCT'], '0.20'),
          duongMau: getVal(['Glucose', 'Đường máu'], '5.2'),
          creatinin: getVal(['Creatinin', 'Định lượng Creatinin'], '75.9'),
          urea: getVal(['Urea', 'Ure'], '4.2'),
          asatGOT: getVal(['AST', 'GOT', 'Đo hoạt độ AST'], '18.9'),
          alatGPT: getVal(['ALT', 'GPT', 'Đo hoạt độ ALT'], '16.4'),
          na: getVal(['Na', 'Natri'], '140'),
          k: getVal(['K', 'Kali'], '3.53'),
          cl: getVal(['Cl', 'Clo'], '100'),
          elabBarcode: matchedElab ? matchedElab.barcode : 'N/A',
          mabn: matchedElab ? matchedElab.mabn : (ocr.mabn || 'N/A')
        };

        setProcessWarnings(warnings);

        // Write the single merged record to Firestore
        await setDoc(doc(db, 'kham_suc_khoe_records', mergedRecord.id), {
          ...mergedRecord,
          createdAt: serverTimestamp()
        });

        setIsProcessing(false);
        showToast(`Đã ghép nối thành công hồ sơ KSK cho bệnh nhân ${mergedRecord.hoTen}!`, 'success');
        setActiveTab('datagrid');
      } catch (err) {
        console.error('Lỗi ghép nối dữ liệu:', err);
        setIsProcessing(false);
        showToast('Lỗi khi ghép nối dữ liệu KSK!', 'error');
      }
    }, 1000);
  };

  // Save Edit Record
  const handleSaveEditRecord = async () => {
    if (!editingRecord) return;
    try {
      await setDoc(doc(db, 'kham_suc_khoe_records', editingRecord.id), {
        ...editingRecord,
        updatedAt: serverTimestamp()
      });

      showToast('Đã lưu tất cả thông tin hồ sơ KSK!', 'success');
      setEditingRecord(null);
    } catch (err) {
      console.error(err);
      showToast('Lỗi khi lưu thay đổi!', 'error');
    }
  };

  // Complete 169 Column Definitions for Thông tư 25
  const TT25_COLUMNS_169: string[] = [
    '[1] Trạng thái', '[2] Lỗi chi tiết', '[3] Barcode / Mã BN eLab', '[4] Ngày khám*', '[5] Đối tượng khám*',
    '[6] Địa điểm khám*', '[7] Số CMND/CCCD*', '[8] Họ và tên*', '[9] Ngày sinh*', '[10] Giới tính*',
    '[11] Dân tộc', '[12] Quốc tịch', '[13] Tôn giáo', '[14] Nhóm máu', '[15] Yếu tố nhóm máu (Rh)',
    '[16] Bảo hiểm y tế', '[17] Số ĐT thoại*', '[18] Chỗ ở hiện tại*', '[19] Tỉnh/Thành phố', '[20] Quận/Huyện',
    '[21] Phường/Xã*', '[22] Thường trú', '[23] Lý do khám sức khỏe', '[24] Nghề Nghiệp', '[25] Nơi công tác',
    '[26] Nơi công tác xã phường', '[27] Người báo tin / Liên hệ', '[28] SĐT người liên hệ', '[29] Mối quan hệ', '[30] Hình thức chi trả KSK*',
    '[31] Hình thức nhà nước hỗ trợ*', '[32] Nguồn khác (nếu có)', '[33] Chiều Cao (cm)*', '[34] Cân nặng (kg)*', '[35] Chỉ số BMI',
    '[36] Nhịp Thở (lần/phút)*', '[37] Mạch (lần/phút)*', '[38] Huyết áp TT (mmHg)*', '[39] Huyết áp TTr (mmHg)*', '[40] Vòng ngực',
    '[41] Vòng bụng', '[42] Phân Loại thể lực', '[43] Tiền sử bệnh gia đình', '[44] Tiền sử bệnh bản thân', '[45] Tiền sử dị ứng',
    '[46] Tiền sử phẫu thuật', '[47] Mắt - Thị lực MP không kính', '[48] Mắt - Thị lực MT không kính', '[49] Mắt - Thị lực MP có kính', '[50] Mắt - Thị lực MT có kính',
    '[51] Mắt - Bệnh về mắt', '[52] Mắt - Chẩn Đoán Xác Định', '[53] Mắt - Phân loại', '[54] Tai Mũi Họng - TP nói thường', '[55] Tai Mũi Họng - TT nói thường',
    '[56] Tai Mũi Họng - TP nói thầm', '[57] Tai Mũi Họng - TT nói thầm', '[58] Tai Mũi Họng - Bệnh về TMH', '[59] Tai Mũi Họng - Chẩn đoán', '[60] Tai Mũi Họng - Phân loại',
    '[61] Răng Hàm Mặt - Hàm trên', '[62] Răng Hàm Mặt - Hàm dưới', '[63] Răng Hàm Mặt - Bệnh RHM', '[64] Răng Hàm Mặt - Chẩn đoán', '[65] Răng Hàm Mặt - Phân loại',
    '[66] Da Liễu - Bệnh ngoài da', '[67] Da Liễu - Chẩn đoán', '[68] Da Liễu - Phân loại', '[69] Nội Khoa - Tuần hoàn', '[70] Nội Khoa - Phân loại tuần hoàn',
    '[71] Nội Khoa - Hô hấp', '[72] Nội Khoa - Phân loại hô hấp', '[73] Nội Khoa - Tiêu hóa', '[74] Nội Khoa - Phân loại tiêu hóa', '[75] Nội Khoa - Thận - Tiết niệu',
    '[76] Nội Khoa - Phân loại thận - tiết niệu', '[77] Nội Khoa - Cơ - Xương - Khớp', '[78] Nội Khoa - Phân loại cơ xương khớp', '[79] Nội Khoa - Thần kinh', '[80] Nội Khoa - Phân loại thần kinh',
    '[81] Nội Khoa - Tâm thần', '[82] Nội Khoa - Phân loại tâm thần', '[83] Nội Tiết - Lâm sàng', '[84] Nội Tiết - Chẩn Đoán Xác Định', '[85] Nội Tiết - Phân loại',
    '[86] Ngoại Khoa - Khám lâm sàng', '[87] Ngoại Khoa - Chẩn đoán', '[88] Ngoại Khoa - Phân loại', '[89] Phụ Khoa - Sản phụ khoa', '[90] Phụ Khoa - Chẩn Đoán Xác Định',
    '[91] Phụ Khoa - Phân loại', '[92] Xét nghiệm RBC (Hồng cầu)', '[93] Xét nghiệm HGB (Huyết sắc tố)', '[94] Xét nghiệm HCT (Dung tích HC)', '[95] Xét nghiệm MCV',
    '[96] Xét nghiệm MCH', '[97] Xét nghiệm MCHC', '[98] Xét nghiệm RDW-SD', '[99] Xét nghiệm RDW-CV', '[100] Xét nghiệm WBC (Bạch cầu)',
    '[101] Xét nghiệm NEUT', '[102] Xét nghiệm LYMPH', '[103] Xét nghiệm MONO', '[104] Xét nghiệm EO', '[105] Xét nghiệm BASO',
    '[106] Xét nghiệm PLT (Tiểu cầu)', '[107] Xét nghiệm PDW', '[108] Xét nghiệm MPV', '[109] Xét nghiệm P-LCR', '[110] Xét nghiệm PCT',
    '[111] Glucose máu (Đường máu)', '[112] Creatinin máu', '[113] Urea máu', '[114] ASAT (GOT)', '[115] ALAT (GPT)',
    '[116] GGT', '[117] Cholesterol toàn phần', '[118] Triglycerid', '[119] HDL-Cholesterol', '[120] LDL-Cholesterol',
    '[121] Acid Uric', '[122] Điện giải đồ - Na+', '[123] Điện giải đồ - K+', '[124] Điện giải đồ - Cl-', '[125] Nước tiểu - Protein',
    '[126] Nước tiểu - Glucose', '[127] Nước tiểu - Leukocytes', '[128] Nước tiểu - Nitrite', '[129] Nước tiểu - Urobilinogen', '[130] Nước tiểu - Bilirubin',
    '[131] Nước tiểu - Ketone', '[132] Nước tiểu - pH', '[133] Nước tiểu - Tỷ trọng (SG)', '[134] Nước tiểu - Erythrocytes', '[135] HBsAg (Viêm gan B)',
    '[136] Anti-HCV (Viêm gan C)', '[137] Anti-HIV', '[138] Giang mai (VDRL / RPR)', '[139] X-Quang Tim Phổi thẳng', '[140] X-Quang Phân loại',
    '[141] Siêu âm ổ bụng tổng quát', '[142] Siêu âm tuyến giáp', '[143] Siêu âm tuyến vú', '[144] Điện tâm đồ (ECG)', '[145] Điện tâm đồ - Phân loại',
    '[146] Nội soi dạ dày', '[147] Đo mật độ xương (DEXA)', '[148] Đo chức năng hô hấp', '[149] Xét nghiệm PAP Smear', '[150] Xét nghiệm HPV',
    '[151] Tầm soát ung thư AFP', '[152] Tầm soát ung thư CEA', '[153] Tầm soát ung thư CA 125', '[154] Tầm soát ung thư CA 15-3', '[155] Tầm soát ung thư PSA',
    '[156] Tầm soát ung thư Cyfra 21-1', '[157] Chẩn đoán bệnh chính (ICD-10)', '[158] Chẩn đoán bệnh kèm theo (ICD-10)', '[159] Bệnh nghề nghiệp', '[160] Phân loại sức khỏe tổng thể*',
    '[161] Bác sĩ kết luận', '[162] Ngày ký kết luận', '[163] Đề nghị / Khuyên bảo', '[164] Hạn tái khám KSK', '[165] Cơ sở y tế thực hiện',
    '[166] Mã cơ sở KCB', '[167] Nguồn dữ liệu', '[168] Ngày khởi tạo hệ thống', '[169] Ghi chú tổng hợp'
  ];

  // Helper mapping 169 column indices to HealthCheckupRecord field values
  const getRecordValueForColumn = (r: HealthCheckupRecord, colIdx: number): string => {
    let res: any = '';
    switch (colIdx) {
      case 0: res = r.trangThai || 'Hợp lệ'; break;
      case 1: res = r.loiDetails || ''; break;
      case 2: res = r.elabBarcode || r.mabn || 'N/A'; break;
      case 3: res = r.ngayKham || ''; break;
      case 4: res = r.doiTuongKham || 'Khám KSK định kỳ'; break;
      case 5: res = r.diaDiemKham || 'Bệnh viện'; break;
      case 6: res = r.soCCCD || ''; break;
      case 7: res = r.hoTen || ''; break;
      case 8: res = r.ngaySinh || ''; break;
      case 9: res = r.gioiTinh || 'Nam'; break;
      case 10: res = r.danToc || 'Kinh'; break;
      case 11: res = r.quocTich || 'Việt Nam'; break;
      case 12: res = r.tonGiao || 'Không'; break;
      case 13: res = r.nhomMau || 'O'; break;
      case 14: res = r.yeuToNhomMau || 'Rh(+)'; break;
      case 15: res = r.bhyt || ''; break;
      case 16: res = r.sdt || ''; break;
      case 17: res = r.choOHienTai || ''; break;
      case 18: res = r.tinhThanh || 'TP. Hồ Chí Minh'; break;
      case 19: res = r.quanHuyen || 'Quận 12'; break;
      case 20: res = r.phuongXa || 'Tân Thới Hiệp'; break;
      case 21: res = r.thuongTru || r.choOHienTai || ''; break;
      case 22: res = r.lyDoKSK || 'Khám sức khỏe định kỳ'; break;
      case 23: res = r.ngheNghiep || 'Lao động tự do'; break;
      case 24: res = r.noiCongTac || ''; break;
      case 25: res = r.noiCongTacXaPhuong || ''; break;
      case 26: res = r.nguoiBaoTin || ''; break;
      case 27: res = r.sdtNguoiBaoTin || ''; break;
      case 28: res = r.moiQuanHeNguoiBaoTin || ''; break;
      case 29: res = r.hinhThucChiTra || 'Tự chi trả'; break;
      case 30: res = r.hinhThucNhaNuocHoTro || 'Không'; break;
      case 31: res = r.nguonKhac || ''; break;
      case 32: res = r.chieuCao || ''; break;
      case 33: res = r.canNang || ''; break;
      case 34: res = r.bmi || (r.chieuCao && r.canNang ? (Number(r.canNang) / Math.pow(Number(r.chieuCao) / 100, 2)).toFixed(1) : ''); break;
      case 35: res = r.nhipTho || '18'; break;
      case 36: res = r.mach || '75'; break;
      case 37: res = r.huyetApTT || '120'; break;
      case 38: res = r.huyetApTTr || '80'; break;
      case 39: res = r.vongNguc || ''; break;
      case 40: res = r.vongBung || ''; break;
      case 41: res = r.phanLoaiTheLuc || 'Loại I'; break;
      case 42: res = r.tienSuGiaDinh || 'Bình thường'; break;
      case 43: res = r.tienSuBanThan || 'Chưa phát hiện bệnh lý'; break;
      case 44: res = r.tienSuDiUng || 'Không'; break;
      case 45: res = r.tienSuPhauThuat || 'Không'; break;
      case 46: res = r.mat?.mpKhongKinh || '10/10'; break;
      case 47: res = r.mat?.mtKhongKinh || '10/10'; break;
      case 48: res = r.mat?.mpCoKinh || ''; break;
      case 49: res = r.mat?.mtCoKinh || ''; break;
      case 50: res = r.mat?.benhVemat || 'Không'; break;
      case 51: res = typeof r.mat === 'string' ? r.mat : (r.mat?.xacDinh || 'Bình thường'); break;
      case 52: res = r.mat?.phanLoai || 'Loại I'; break;
      case 53: res = r.taiMuiHong?.tpNoiThuong || '5m'; break;
      case 54: res = r.taiMuiHong?.ttNoiThuong || '5m'; break;
      case 55: res = r.taiMuiHong?.tpNoiTham || '0.5m'; break;
      case 56: res = r.taiMuiHong?.ttNoiTham || '0.5m'; break;
      case 57: res = r.taiMuiHong?.benhTMH || 'Không'; break;
      case 58: res = typeof r.taiMuiHong === 'string' ? r.taiMuiHong : (r.taiMuiHong?.xacDinh || 'Bình thường'); break;
      case 59: res = r.taiMuiHong?.phanLoai || 'Loại I'; break;
      case 60: res = r.rangHamMat?.hamTren || 'Bình thường'; break;
      case 61: res = r.rangHamMat?.hamDuoi || 'Bình thường'; break;
      case 62: res = r.rangHamMat?.benhRHM || 'Không'; break;
      case 63: res = typeof r.rangHamMat === 'string' ? r.rangHamMat : (r.rangHamMat?.xacDinh || 'Bình thường'); break;
      case 64: res = r.rangHamMat?.phanLoai || 'Loại I'; break;
      case 65: res = r.daLieu?.benhNgoaiDa || 'Không'; break;
      case 66: res = typeof r.daLieu === 'string' ? r.daLieu : (r.daLieu?.xacDinh || 'Bình thường'); break;
      case 67: res = r.daLieu?.phanLoai || 'Loại I'; break;
      case 68: res = typeof r.noiKhoa === 'string' ? r.noiKhoa : (r.noiKhoa?.tuanHoan || 'Bình thường'); break;
      case 69: res = r.noiKhoa?.plTuanHoan || 'Loại I'; break;
      case 70: res = r.noiKhoa?.hoHap || 'Bình thường'; break;
      case 71: res = r.noiKhoa?.plHoHap || 'Loại I'; break;
      case 72: res = r.noiKhoa?.tieuHoa || 'Bình thường'; break;
      case 73: res = r.noiKhoa?.plTieuHoa || 'Loại I'; break;
      case 74: res = r.noiKhoa?.thanTietNieu || 'Bình thường'; break;
      case 75: res = r.noiKhoa?.plThanTietNieu || 'Loại I'; break;
      case 76: res = r.noiKhoa?.coXuongKhop || 'Bình thường'; break;
      case 77: res = r.noiKhoa?.plCoXuongKhop || 'Loại I'; break;
      case 78: res = r.noiKhoa?.thanKinh || 'Bình thường'; break;
      case 79: res = r.noiKhoa?.plThanKinh || 'Loại I'; break;
      case 80: res = r.noiKhoa?.tamThan || 'Bình thường'; break;
      case 81: res = r.noiKhoa?.plTamThan || 'Loại I'; break;
      case 82: res = r.noiTiet?.lamSang || 'Bình thường'; break;
      case 83: res = typeof r.noiTiet === 'string' ? r.noiTiet : (r.noiTiet?.xacDinh || 'Chưa phát hiện bất thường'); break;
      case 84: res = r.noiTiet?.phanLoai || 'Loại I'; break;
      case 85: res = r.ngoaiKhoa?.lamSang || 'Bình thường'; break;
      case 86: res = typeof r.ngoaiKhoa === 'string' ? r.ngoaiKhoa : (r.ngoaiKhoa?.xacDinh || 'Chưa phát hiện bất thường'); break;
      case 87: res = r.ngoaiKhoa?.phanLoai || 'Loại I'; break;
      case 88: res = r.phuKhoa?.lamSang || 'Bình thường'; break;
      case 89: res = typeof r.phuKhoa === 'string' ? r.phuKhoa : (r.phuKhoa?.xacDinh || 'Chưa phát hiện bất thường'); break;
      case 90: res = r.phuKhoa?.phanLoai || 'Loại I'; break;
      case 91: res = r.soLuongHC || ''; break;
      case 92: res = r.huyetSacTo || ''; break;
      case 93: res = r.hct || ''; break;
      case 94: res = r.mcv || ''; break;
      case 95: res = r.mch || ''; break;
      case 96: res = r.mchc || ''; break;
      case 97: res = r.rdwSd || ''; break;
      case 98: res = r.rdwCv || ''; break;
      case 99: res = r.soLuongBachCau || ''; break;
      case 100: res = r.neut || ''; break;
      case 101: res = r.lymph || ''; break;
      case 102: res = r.mono || ''; break;
      case 103: res = r.eo || ''; break;
      case 104: res = r.baso || ''; break;
      case 105: res = r.soLuongTieuCau || ''; break;
      case 106: res = r.pdw || ''; break;
      case 107: res = r.mpv || ''; break;
      case 108: res = r.pLcr || ''; break;
      case 109: res = r.pct || ''; break;
      case 110: res = r.duongMau || ''; break;
      case 111: res = r.creatinin || ''; break;
      case 112: res = r.urea || ''; break;
      case 113: res = r.asatGOT || ''; break;
      case 114: res = r.alatGPT || ''; break;
      case 115: res = r.ggt || ''; break;
      case 116: res = r.cholesterol || ''; break;
      case 117: res = r.triglycerid || ''; break;
      case 118: res = r.hdl || ''; break;
      case 119: res = r.ldl || ''; break;
      case 120: res = r.acidUric || ''; break;
      case 121: res = r.na || ''; break;
      case 122: res = r.k || ''; break;
      case 123: res = r.cl || ''; break;
      case 124: res = r.proteinNieu || ''; break;
      case 125: res = r.glucoseNieu || ''; break;
      case 126: res = r.leukocytes || ''; break;
      case 127: res = r.nitrite || ''; break;
      case 128: res = r.urobilinogen || ''; break;
      case 129: res = r.bilirubin || ''; break;
      case 130: res = r.ketone || ''; break;
      case 131: res = r.phNieu || ''; break;
      case 132: res = r.sgNieu || ''; break;
      case 133: res = r.erythrocytes || ''; break;
      case 134: res = r.hbsAg || 'Âm tính'; break;
      case 135: res = r.antiHcv || 'Âm tính'; break;
      case 136: res = r.antiHiv || 'Âm tính'; break;
      case 137: res = r.giangMai || 'Âm tính'; break;
      case 138: res = r.kqXQuangTimPhoi || 'Bình thường'; break;
      case 139: res = r.plXQuang || 'Loại I'; break;
      case 140: res = r.sieuAmObung || 'Bình thường'; break;
      case 141: res = r.sieuAmTuyenGiap || 'Bình thường'; break;
      case 142: res = r.sieuAmTuyenVu || 'Bình thường'; break;
      case 143: res = r.ecg || 'Nhịp xoang đều'; break;
      case 144: res = r.plEcg || 'Loại I'; break;
      case 145: res = r.noiSoiDaDay || ''; break;
      case 146: res = r.matDoXuong || ''; break;
      case 147: res = r.chucNangHoHap || ''; break;
      case 148: res = r.papSmear || ''; break;
      case 149: res = r.hpv || ''; break;
      case 150: res = r.afp || ''; break;
      case 151: res = r.cea || ''; break;
      case 152: res = r.ca125 || ''; break;
      case 153: res = r.ca153 || ''; break;
      case 154: res = r.psa || ''; break;
      case 155: res = r.cyfra211 || ''; break;
      case 156: res = r.ketLuanICD || 'Đủ sức khỏe làm việc'; break;
      case 157: res = r.benhKemTheoICD || ''; break;
      case 158: res = r.benhNgheNghiep || ''; break;
      case 159: res = r.phanLoaiSucKhoe || 'Loại I'; break;
      case 160: res = r.bacSiKetLuan || 'BS. Nguyễn Văn B'; break;
      case 161: res = r.ngayKyKetLuan || r.ngayKham; break;
      case 162: res = r.yeuToNguyCoDeNghi || 'Tăng cường vận động'; break;
      case 163: res = r.hanTaiKham || '12 tháng'; break;
      case 164: res = r.tenCoSoKCB || 'Bệnh viện Đa khoa TMMC'; break;
      case 165: res = r.maCoSoKCB || '79001'; break;
      case 166: res = r.nguonDuLieu || 'AI OCR + eLab AutoMatch'; break;
      case 167: res = r.ngayKhoiTao || r.ngayKham; break;
      case 168: res = r.ghiChuTongHop || ''; break;
      default: res = '';
    }
    return safeVal(res, '');
  };

  // Export Excel sheet "Thông tin hành chính"
  const handleExportExcel = async () => {
    let recordsToExport = records;

    if (selectedRowIds.length > 0) {
      recordsToExport = records.filter(r => selectedRowIds.includes(r.id));
    } else if (filteredRecords.length > 0) {
      recordsToExport = filteredRecords;
    }

    if (recordsToExport.length === 0) {
      showToast('Không có dữ liệu để xuất!', 'warning');
      return;
    }
    try {
      await exportSYTMultiSheetExcel(recordsToExport);
      const msg = selectedRowIds.length > 0 
        ? `Đã xuất file Excel cho ${recordsToExport.length} hồ sơ đã chọn!`
        : `Đã xuất file Excel cho ${recordsToExport.length} hồ sơ trong danh sách!`;
      showToast(msg, 'success');
    } catch (err: any) {
      console.error(err);
      showToast('Lỗi xuất file Excel: ' + (err?.message || 'Không xác định'), 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* --- HEADER TITLE & SUB-NAV BAR --- */}
      <div className="bg-white rounded-none p-5 border border-zinc-200/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-none bg-tmmc-light/10 text-tmmc-light flex items-center justify-center font-bold shrink-0">
              <Activity className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-black text-zinc-900 tracking-tight">PHÂN HỆ KHÁM SỨC KHỎE THÔNG TƯ 25</h1>
              <p className="text-xs text-zinc-500 mt-0.5">Quản lý hồ sơ KSK Sở Y Tế (173 Cột), trích xuất OCR PDF Scan & ghép nối dữ liệu eLab CSV</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
          <Button
            variant={activeTab === 'datagrid' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('datagrid')}
            className="text-xs rounded-none h-10 font-bold flex items-center gap-2 shrink-0"
          >
            <Database className="w-4 h-4" />
            DataGrid 173 Cột ({records.length})
          </Button>

          <Button
            variant={activeTab === 'import' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('import')}
            className="text-xs rounded-none h-10 font-bold flex items-center gap-2 shrink-0 bg-emerald-600 hover:bg-emerald-700 text-white border-transparent"
          >
            <Upload className="w-4 h-4" />
            Nhập PDF Scan & eLab CSV
          </Button>

          <Button
            variant={activeTab === 'report' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('report')}
            className="text-xs rounded-none h-10 font-bold flex items-center gap-2 shrink-0"
          >
            <BarChart2 className="w-4 h-4" />
            Thống kê
          </Button>
        </div>
      </div>

      {/* --- TAB 1: DATAGRID 173 CỘT THÔNG TƯ 25 --- */}
      {activeTab === 'datagrid' && (
        <div className="space-y-4">
          {/* Action & Filter Toolbar */}
          <div className="bg-white rounded-none p-4 border border-zinc-200/80 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex flex-1 items-center gap-3 w-full md:w-auto flex-wrap">
              <div className="relative flex-1 min-w-[240px] max-w-md">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                <input
                  type="text"
                  placeholder="Tìm theo CCCD, Họ tên, Mã BN, Barcode eLab..."
                  className="w-full pl-10 pr-4 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-medium focus:outline-none focus:ring-2 focus:ring-tmmc-light/20 focus:bg-white"
                  value={searchTerm}
                  onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                />
              </div>

              <select
                className="px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-medium text-zinc-700 focus:outline-none focus:ring-2 focus:ring-tmmc-light/20"
                value={statusFilter}
                onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}
              >
                <option value="all">Tất cả trạng thái</option>
                <option value="Hợp lệ">Hợp lệ</option>
                <option value="Thiếu thông tin">Thiếu thông tin</option>
                <option value="Lỗi ghép nối">Lỗi ghép nối</option>
              </select>

              <select
                className="px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-medium text-zinc-700 focus:outline-none focus:ring-2 focus:ring-tmmc-light/20"
                value={healthCategoryFilter}
                onChange={(e) => { setHealthCategoryFilter(e.target.value); setCurrentPage(1); }}
              >
                <option value="all">Tất cả phân loại SK</option>
                <option value="Loại I">Loại I (Rất khỏe)</option>
                <option value="Loại II">Loại II (Khỏe)</option>
                <option value="Loại III">Loại III (Trung bình)</option>
                <option value="Loại IV">Loại IV (Yếu)</option>
                <option value="Loại V">Loại V (Rất yếu)</option>
              </select>
            </div>

            <div className="flex items-center gap-2 w-full md:w-auto justify-end flex-wrap">
              {selectedRowIds.length > 0 && (
                <div className="flex items-center gap-2 bg-blue-50 border border-blue-200 px-3 py-1.5 rounded-none text-xs font-semibold text-blue-900 shadow-xs">
                  <CheckCircle className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>Đã chọn <strong>{selectedRowIds.length}</strong> / {filteredRecords.length} hồ sơ</span>
                  <button
                    type="button"
                    onClick={handleClearSelection}
                    className="ml-1 text-[11px] text-zinc-500 hover:text-rose-600 underline font-medium transition-colors"
                  >
                    Bỏ chọn
                  </button>
                </div>
              )}

              {canEditRecords && (
                <Button
                  variant="outline"
                  onClick={() => {
                    const newId = `KSK-2026-${String(records.length + 1).padStart(3, '0')}`;
                    setEditingRecord(createEmptyRecord(newId));
                  }}
                  className="text-xs rounded-none h-9 font-bold flex items-center gap-2 bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Thêm hồ sơ KSK
                </Button>
              )}

              {canEditRecords && records.length === 0 && (
                <Button
                  variant="outline"
                  disabled={isSeeding}
                  onClick={handleSeedSampleData}
                  className="text-xs rounded-none h-9 font-bold flex items-center gap-2 bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSeeding ? 'animate-spin' : ''}`} />
                  Nạp 2 hồ sơ mẫu
                </Button>
              )}

              {canDeleteRecords && records.length > 0 && (
                <Button
                  variant="outline"
                  onClick={() => setIsClearAllConfirmOpen(true)}
                  className="text-xs rounded-none h-9 font-bold flex items-center gap-2 bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100"
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                  Xóa dữ liệu
                </Button>
              )}

              <Button
                variant="outline"
                onClick={handleExportExcel}
                className={`text-xs rounded-none h-9 font-bold flex items-center gap-2 transition-all ${
                  selectedRowIds.length > 0
                    ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700 shadow-sm'
                    : 'border-zinc-200 text-zinc-700 hover:bg-zinc-100'
                }`}
              >
                <Download className={`w-3.5 h-3.5 ${selectedRowIds.length > 0 ? 'text-white' : 'text-emerald-600'}`} />
                {selectedRowIds.length > 0 
                  ? `Xuất Excel (${selectedRowIds.length} đã chọn)`
                  : `Xuất Excel 173 Cột (${filteredRecords.length})`
                }
              </Button>
            </div>
          </div>

          {/* Top Quick Jump Navigation & Scrollbar Sync Bar */}
          <div className="bg-zinc-900 text-white p-3 rounded-none shadow-sm border border-zinc-800 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold px-1">
              <span className="flex items-center gap-1.5 text-tmmc-light">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                Thanh điều hướng nhanh 173 Cột (Thanh cuộn đồng bộ ở trên + Nhảy nhóm cột)
              </span>
              <span className="text-[11px] text-zinc-400 hidden sm:inline">Dễ dàng cuộn ngang ngay trên đầu bảng khi có nhiều dòng</span>
            </div>

            {/* Quick Jump Section Buttons */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs custom-scrollbar">
              {l1GroupInfo.map((grp, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => scrollToColumnGroup(grp.startIndex)}
                  className="px-2.5 py-1.5 bg-zinc-800 hover:bg-zinc-700 active:bg-zinc-600 text-zinc-100 rounded-none whitespace-nowrap text-[11px] transition-all border border-zinc-700/80 font-bold flex items-center gap-1.5 shadow-sm hover:border-amber-400/60"
                  title={`Nhảy nhanh tới nhóm: ${grp.name} (Từ cột ${grp.startIndex + 1} đến ${grp.endIndex + 1})`}
                >
                  <span className="truncate max-w-[180px]">{grp.name}</span>
                  <span className="text-[10px] text-amber-300 font-mono bg-zinc-950/90 px-1.5 py-0.5 rounded border border-amber-500/30">
                    [Cột {grp.startIndex + 1}–{grp.endIndex + 1}]
                  </span>
                </button>
              ))}
            </div>

            {/* Synchronized Top Horizontal Scrollbar */}
            <div
              ref={topScrollRef}
              onScroll={handleTopScroll}
              className="overflow-x-auto custom-scrollbar h-2.5 bg-zinc-800 rounded-none border border-zinc-700/80 cursor-pointer"
              title="Cuộn ngang ngay tại đây"
            >
              <div style={{ width: `${tableScrollWidth}px`, height: '1px' }} />
            </div>
          </div>

          {/* Large Table Container - Clean Natural Layout */}
          <div className="bg-white rounded-none border border-zinc-200/80 shadow-sm overflow-hidden">
            <div
              ref={tableScrollRef}
              onScroll={handleTableScroll}
              className="overflow-x-auto max-h-[620px] custom-scrollbar"
            >
              <table className="w-full text-left border-collapse min-w-max table-auto">
                <thead className="sticky top-0 bg-zinc-100 z-30 border-b border-zinc-300 text-[11px] font-bold text-zinc-700 uppercase tracking-wider">
                  {/* TẦNG 1: NHÓM LỚN (LEVEL 1) */}
                  <tr className="bg-zinc-900 text-white border-b border-zinc-800 text-[10px] font-extrabold uppercase tracking-wider">
                    <th rowSpan={4} className="py-2 px-3 w-16 text-center border-r border-zinc-700 bg-zinc-950 font-black">
                      <div className="flex flex-col items-center justify-center gap-1 select-none">
                        <input
                          type="checkbox"
                          checked={isAllSelected}
                          ref={(el) => {
                            if (el) el.indeterminate = isSomeSelected;
                          }}
                          onChange={handleToggleSelectAll}
                          className="w-4 h-4 rounded text-blue-600 border-zinc-600 bg-zinc-800 focus:ring-blue-500 cursor-pointer"
                          title={isAllSelected ? "Bỏ chọn tất cả" : "Chọn tất cả trong danh sách lọc"}
                        />
                        <span className="text-[9px] text-zinc-400 font-normal">Tất cả</span>
                      </div>
                    </th>
                    <th rowSpan={4} className="py-2 px-3 w-28 text-center border-r border-zinc-700 bg-zinc-950 font-black">Thao tác</th>
                    {l1GroupSpans.map((g, idx) => (
                      <th
                        key={idx}
                        colSpan={g.span}
                        className={`py-1.5 px-3 border-r border-zinc-800 text-center text-[10px] font-black uppercase tracking-wider ${
                          idx % 2 === 0 ? 'bg-zinc-900 text-amber-300' : 'bg-zinc-850 text-cyan-300'
                        }`}
                      >
                        {g.name}
                      </th>
                    ))}
                  </tr>

                  {/* TẦNG 2: SUB-GROUP (LEVEL 2) */}
                  <tr className="bg-zinc-800 text-zinc-100 border-b border-zinc-700 text-[10px] font-bold">
                    {l2SubgroupSpans.map((g, idx) => (
                      <th
                        key={idx}
                        colSpan={g.span}
                        className="py-1 px-2.5 border-r border-zinc-700 text-center font-bold text-zinc-200 whitespace-nowrap"
                      >
                        {g.name}
                      </th>
                    ))}
                  </tr>

                  {/* TẦNG 3: TÊN TRƯỜNG TIẾNG VIỆT (LEVEL 3) */}
                  <tr className="bg-zinc-100 text-zinc-800 border-b border-zinc-300 text-[11px] font-bold">
                    {SYT_GRID_SPEC.map((col, idx) => (
                      <th
                        key={idx}
                        id={`col-header-${idx}`}
                        className={`py-2 px-3 border-r border-zinc-300 whitespace-nowrap text-left text-[11px] font-bold ${
                          col.sytCode === 'stt' || col.sytCode === 'ho_ten' ? 'bg-amber-100/90 text-amber-950 font-extrabold' : ''
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="inline-flex items-center justify-center px-1.5 py-0.5 text-[9.5px] font-mono font-black bg-blue-100 text-blue-900 border border-blue-300 rounded shrink-0 shadow-xs">
                            Cột {idx + 1}
                          </span>
                          <span>{col.l3Header}</span>
                        </div>
                      </th>
                    ))}
                  </tr>

                  {/* TẦNG 4: MÃ BIẾN SỞ Y TẾ (SNAKE_CASE) & QUY ƯỚC (LEVEL 4) */}
                  <tr className="bg-zinc-200/90 text-zinc-600 border-b border-zinc-400 text-[9.5px] font-mono">
                    {SYT_GRID_SPEC.map((col, idx) => (
                      <th
                        key={idx}
                        className="py-1 px-3 border-r border-zinc-300 whitespace-nowrap text-left font-mono font-semibold text-blue-900"
                        title={`[Cột ${idx + 1}] ${col.l3Header}: ${col.l4Guidance}`}
                      >
                        <div className="flex items-center gap-1">
                          <span className="text-zinc-500 font-mono text-[8.5px]">[{idx + 1}]</span>
                          <span>{col.sytCode}</span>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-zinc-200 text-xs font-medium text-zinc-800">
                  {isLoading ? (
                    <tr>
                      <td colSpan={SYT_GRID_SPEC.length + 2} className="py-12 text-center text-zinc-400">
                        <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-tmmc-light" />
                        Đang tải danh sách hồ sơ khám sức khỏe...
                      </td>
                    </tr>
                  ) : paginatedRecords.length === 0 ? (
                    <tr>
                      <td colSpan={SYT_GRID_SPEC.length + 2} className="py-12 text-center text-zinc-400">
                        Chưa có dữ liệu. Bấm "Thêm hồ sơ KSK" hoặc "Nạp 2 hồ sơ mẫu" để bắt đầu.
                      </td>
                    </tr>
                  ) : (
                    paginatedRecords.map((r, idx) => {
                      const isSelected = selectedRowIds.includes(r.id);
                      return (
                        <tr key={r.id} className={`transition-colors ${isSelected ? 'bg-blue-50/90 font-medium' : 'hover:bg-blue-50/40'}`}>
                          <td className="py-2 px-3 text-center border-r border-zinc-200 bg-white/90 text-zinc-600 font-mono whitespace-nowrap">
                            <div className="flex items-center justify-center gap-2 select-none">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => handleToggleSelectRow(r.id)}
                                className="w-4 h-4 rounded text-blue-600 border-zinc-300 focus:ring-blue-500 cursor-pointer"
                              />
                              <span className="text-xs font-semibold text-zinc-700">{(currentPage - 1) * itemsPerPage + idx + 1}</span>
                            </div>
                          </td>
                        <td className="py-2 px-3 border-r border-zinc-200 bg-white text-center whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => setSelectedRecord(r)}
                              className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-none transition-colors"
                              title="Xem chi tiết 173+ cột SYT"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            {canEditRecords && (
                              <button
                                type="button"
                                onClick={() => setEditingRecord({ ...r })}
                                className="p-1.5 text-amber-600 hover:bg-amber-50 rounded-none transition-colors"
                                title="Sửa tất cả trường thông tin"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                            )}
                            {canDeleteRecords && (
                              <button
                                type="button"
                                onClick={() => setDeleteTargetId(r.id)}
                                className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-none transition-colors"
                                title="Xóa hồ sơ"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>

                        {SYT_GRID_SPEC.map((col, colIdx) => {
                          const val = col.getValue(r);
                          const isEditingThisCell = inlineEditCell?.recordId === r.id && inlineEditCell?.sytCode === col.sytCode;

                          if (isEditingThisCell) {
                            return (
                              <td key={colIdx} className="py-1 px-1 border-r border-zinc-300 bg-amber-50">
                                <div className="flex items-center gap-1">
                                  <input
                                    type="text"
                                    autoFocus
                                    className="w-full px-2 py-1 text-xs border border-amber-400 rounded bg-white font-medium focus:outline-none focus:ring-1 focus:ring-amber-500"
                                    value={inlineEditValue}
                                    onChange={(e) => setInlineEditValue(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') handleSaveInlineCell(r, col, inlineEditValue);
                                      if (e.key === 'Escape') setInlineEditCell(null);
                                    }}
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleSaveInlineCell(r, col, inlineEditValue)}
                                    className="p-1 bg-emerald-600 text-white rounded hover:bg-emerald-700"
                                    title="Lưu"
                                  >
                                    <Check className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setInlineEditCell(null)}
                                    className="p-1 bg-zinc-200 text-zinc-700 rounded hover:bg-zinc-300"
                                    title="Hủy"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </div>
                              </td>
                            );
                          }

                          if (col.sytCode === 'trang_thai_ho_so') {
                            return (
                              <td key={colIdx} className="py-2 px-3 border-r border-zinc-200 whitespace-nowrap">
                                <Badge
                                  variant={r.trangThai === 'Hợp lệ' ? 'success' : r.trangThai === 'Thiếu thông tin' ? 'warning' : 'error'}
                                  className="text-[10px] px-2 py-0.5 rounded-full cursor-pointer"
                                  onClick={() => {
                                    if (canEditRecords) {
                                      setInlineEditCell({ recordId: r.id, sytCode: col.sytCode });
                                      setInlineEditValue(val);
                                    }
                                  }}
                                >
                                  {r.trangThai || 'Hợp lệ'}
                                </Badge>
                              </td>
                            );
                          }

                          return (
                            <td
                              key={colIdx}
                              onClick={() => {
                                if (canEditRecords) {
                                  setInlineEditCell({ recordId: r.id, sytCode: col.sytCode });
                                  setInlineEditValue(val);
                                }
                              }}
                              className={`py-2 px-3 border-r border-zinc-200 whitespace-nowrap truncate max-w-[260px] cursor-pointer hover:bg-amber-50/60 transition-colors ${
                                col.sytCode === 'ho_ten' ? 'font-black text-zinc-900 bg-amber-50/30' :
                                col.sytCode === 'dinh_danh_ca_nhan' || col.sytCode === 'ma_so_bhyt' ? 'font-mono text-zinc-700 font-semibold' : ''
                              }`}
                              title={`[Click để sửa] ${col.l3Header}: ${val || '(trống)'}`}
                            >
                              {val || <span className="text-zinc-300 italic">-</span>}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })
                )}
                </tbody>
              </table>
            </div>

            {/* Pagination controls */}
            <div className="p-4 border-t border-zinc-200 bg-zinc-50 flex items-center justify-between">
              <span className="text-xs text-zinc-500 font-medium">
                Hiển thị {paginatedRecords.length} / {filteredRecords.length} hồ sơ
              </span>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                  className="text-xs h-8 px-3 rounded-none border-zinc-200"
                >
                  Trang trước
                </Button>
                <span className="text-xs font-bold text-zinc-700 px-2">
                  Trang {currentPage} / {totalPages}
                </span>
                <Button
                  variant="outline"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                  className="text-xs h-8 px-3 rounded-none border-zinc-200"
                >
                  Trang sau
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* --- TAB 2: IMPORT & AI GHÉP NỐI (PDF SCAN + ELAB CSV) --- */}
      {activeTab === 'import' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Form PDF Handwritten Scan Upload */}
          <div className="bg-white rounded-none p-6 border border-zinc-200/80 shadow-sm space-y-4">
            <div className="flex items-center gap-3 border-b border-zinc-100 pb-4">
              <div className="w-9 h-9 rounded-none bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-zinc-900">1. Giấy Khám Sức Khỏe Scan / OCR (PDF Nhiều Trang)</h2>
                <p className="text-xs text-zinc-500">Mẫu 03 - Thông tư 25/2026/TT-BYT (Kèm kết quả khám viết tay)</p>
              </div>
            </div>

            {/* Real File Picker Dropzone for PDF */}
            <input
              type="file"
              ref={pdfInputRef}
              accept=".pdf,image/*"
              multiple
              className="hidden"
              onChange={(e) => handlePdfFileUpload(e.target.files)}
            />

            <div
              onClick={() => !isOcrProcessingKsk && pdfInputRef.current?.click()}
              className={`border-2 border-dashed border-blue-200 bg-blue-50/30 hover:bg-blue-50 hover:border-blue-400 transition-all rounded-none p-6 text-center cursor-pointer space-y-2 ${isOcrProcessingKsk ? 'opacity-70 pointer-events-none' : ''}`}
            >
              <div className="w-12 h-12 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center mx-auto">
                {isOcrProcessingKsk ? (
                  <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
                ) : (
                  <FolderOpen className="w-6 h-6" />
                )}
              </div>
              <div>
                <p className="text-xs font-bold text-blue-900">
                  {isOcrProcessingKsk ? 'Đang gọi AI Gemini OCR quét Giấy KSK Scan...' : 'Bấm vào đây để chọn File PDF Scan (Nhiều trang)'}
                </p>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  {isOcrProcessingKsk ? 'Hệ thống đang trích xuất văn bản trực tiếp qua Gemini AI...' : 'Hỗ trợ PDF nhiều trang, ảnh chụp Giấy KSK mẫu 03'}
                </p>
              </div>
            </div>

            {/* List of uploaded PDF Files */}
            {uploadedPdfFiles.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold text-zinc-700">Các file PDF đã chọn ({uploadedPdfFiles.length}):</p>
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {uploadedPdfFiles.map((f, i) => (
                    <div key={i} className="flex items-center justify-between p-2.5 bg-zinc-50 border border-zinc-200 rounded-none text-xs">
                      <div className="flex items-center gap-2 truncate">
                        <FileCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span className="font-bold text-zinc-800 truncate">{f.name}</span>
                      </div>
                      <div className="flex items-center gap-2 text-zinc-500 font-mono text-[11px] shrink-0">
                        <span>{(f.size / 1024).toFixed(0)} KB</span>
                        <Badge variant="outline" className="text-[10px] bg-blue-50 text-blue-700 border-blue-200">
                          ~{f.pages} trang
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2">
              <label className="block text-xs font-bold text-zinc-700">Nội dung text trích xuất từ PDF Scan (Có thể chỉnh sửa):</label>
              <textarea
                rows={5}
                placeholder="Nội dung OCR từ Giấy KSK mẫu 03 sẽ tự động điền vào đây khi chọn file PDF..."
                className="w-full p-3 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-mono focus:outline-none focus:ring-2 focus:ring-tmmc-light/20"
                value={pdfText}
                onChange={(e) => setPdfText(e.target.value)}
              />
            </div>
          </div>

          {/* Form eLab CSV or PDF Lab Results Entry */}
          <div className="bg-white rounded-none p-6 border border-zinc-200/80 shadow-sm space-y-4">
            <div className="flex items-center gap-3 border-b border-zinc-100 pb-4">
              <div className="w-9 h-9 rounded-none bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-zinc-900">2. File PDF Kết Quả Xét Nghiệm / eLab CSV</h2>
                <p className="text-xs text-zinc-500">Nhập nhiều file PDF Phiếu Kết Quả (Hóa sinh, Huyết học, Nước tiểu) hoặc CSV eLab</p>
              </div>
            </div>

            {/* Real File Picker Dropzone for PDF & CSV */}
            <input
              type="file"
              ref={csvInputRef}
              accept=".pdf,.csv,.txt,image/*"
              multiple
              className="hidden"
              onChange={(e) => handleCsvFileUpload(e.target.files)}
            />

            <div
              onClick={() => !isOcrProcessingLab && csvInputRef.current?.click()}
              className={`border-2 border-dashed border-emerald-200 bg-emerald-50/30 hover:bg-emerald-50 hover:border-emerald-400 transition-all rounded-none p-6 text-center cursor-pointer space-y-2 ${isOcrProcessingLab ? 'opacity-70 pointer-events-none' : ''}`}
            >
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                {isOcrProcessingLab ? (
                  <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
                ) : (
                  <FileSpreadsheet className="w-6 h-6" />
                )}
              </div>
              <div>
                <p className="text-xs font-bold text-emerald-900">
                  {isOcrProcessingLab ? 'Đang gọi AI Gemini OCR quét File Xét Nghiệm...' : 'Bấm vào đây để chọn các File PDF Kết quả XN hoặc CSV eLab'}
                </p>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  {isOcrProcessingLab ? 'Đang trích xuất tất cả chỉ số Hóa sinh, Huyết học, Nước tiểu...' : 'Tự động nhận diện nhiều file PDF (Hóa sinh, Huyết học, Nước tiểu...) hoặc CSV từ máy tính'}
                </p>
              </div>
            </div>

            {/* Uploaded CSV/PDF Badge */}
            {uploadedCsvFile && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-none flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 max-w-[70%]">
                  <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="font-bold text-emerald-900 truncate">{uploadedCsvFile.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="success" className="text-[10px]">
                    {uploadedCsvFile.rowsCount} file / nguồn xét nghiệm
                  </Badge>
                  <button
                    type="button"
                    onClick={() => {
                      setElabCsvText('');
                      setUploadedCsvFile(null);
                      showToast('Đã xóa tất cả file kết quả xét nghiệm', 'info');
                    }}
                    className="p-1 hover:bg-emerald-100 rounded text-emerald-700 hover:text-emerald-900 text-[11px] underline cursor-pointer"
                  >
                    Xóa các file XN
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <label className="block text-xs font-bold text-zinc-700">Dữ liệu Kết Quả Xét Nghiệm (PDF Text / CSV):</label>
              </div>

              <textarea
                rows={5}
                placeholder="Nội dung PDF Phiếu kết quả xét nghiệm (Hóa sinh, Huyết học, Nước tiểu...) hoặc CSV eLab sẽ hiển thị tại đây..."
                className="w-full p-3 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                value={elabCsvText}
                onChange={(e) => setElabCsvText(e.target.value)}
              />
            </div>

            {/* Display Structured eLab JSON View */}
            {elabCsvText.trim().length > 0 && (() => {
              const parsedObj = parseSingleElabRow(elabCsvText);
              if (!parsedObj) return null;

              const pdfPatients = parseMultiPatientOcr(pdfText);
              const pdfPatientName = pdfPatients[0]?.hoTen || '';
              const elabPatientName = parsedObj.patientInfo.hoTen || '';

              const isNameMatched = pdfPatientName && elabPatientName && (
                removeVietnameseTones(pdfPatientName) === removeVietnameseTones(elabPatientName)
              );
              const isMismatch = pdfPatientName && elabPatientName && !isNameMatched;

              return (
                <div className="bg-zinc-950 text-zinc-100 rounded-none p-4 border border-zinc-800 space-y-3 shadow-md">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-2.5">
                    <div className="flex items-center gap-2">
                      <Code className="w-4 h-4 text-emerald-400" />
                      <span className="text-xs font-bold text-emerald-400">Dữ liệu eLab Bóc Tách Theo Định Dạng JSON</span>
                      <Badge variant="success" className="text-[10px] bg-emerald-950 text-emerald-300 border-emerald-800">
                        {parsedObj.soLuongChiSo} Chỉ số XN
                      </Badge>
                      {isNameMatched && (
                        <span className="px-2 py-0.5 bg-emerald-900/90 text-emerald-300 border border-emerald-700 rounded text-[10px] font-bold flex items-center gap-1">
                          <Check className="w-3 h-3" /> Trùng khớp với PDF ({pdfPatientName})
                        </span>
                      )}
                      {isMismatch && (
                        <span className="px-2 py-0.5 bg-rose-950 text-rose-300 border border-rose-800 rounded text-[10px] font-bold flex items-center gap-1 animate-pulse">
                          <AlertTriangle className="w-3 h-3 text-rose-400" /> Khác đối tượng: eLab ({elabPatientName}) ≠ PDF ({pdfPatientName})
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(JSON.stringify(parsedObj, null, 2));
                        setCopiedJson(true);
                        setTimeout(() => setCopiedJson(false), 2000);
                      }}
                      className="px-2.5 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-none text-[11px] font-medium flex items-center gap-1.5 transition-colors border border-zinc-700 cursor-pointer"
                    >
                      {copiedJson ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          Đã sao chép
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Sao chép JSON
                        </>
                      )}
                    </button>
                  </div>

                  {/* Live warning banner inside eLab JSON box if mismatch */}
                  {isMismatch && (
                    <div className="p-3.5 bg-rose-950 border-2 border-rose-600/90 rounded-none text-rose-100 text-xs leading-relaxed flex items-start gap-3 shadow-md">
                      <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5 animate-bounce" />
                      <div>
                        <p className="font-extrabold text-rose-300 text-sm flex items-center gap-2">
                          <span>ĐÃ KHÓA TIẾN TRÌNH GHÉP NỐI (KHÔNG CÙNG BỆNH NHÂN)</span>
                          <span className="px-2 py-0.5 bg-rose-900 border border-rose-700 rounded text-[10px] text-rose-200 uppercase font-bold">Bị Chặn</span>
                        </p>
                        <p className="text-xs text-rose-200 mt-1">
                          Tên bệnh nhân eLab là <strong className="text-amber-300 underline font-bold">{elabPatientName}</strong> nhưng PDF KSK Scan là <strong className="text-sky-300 underline font-bold">{pdfPatientName}</strong>.
                        </p>
                        <p className="text-[11px] text-rose-300 font-semibold mt-1.5 flex items-center gap-1">
                          <X className="w-3.5 h-3.5 text-rose-400 shrink-0" /> Hệ thống ngắt hoàn toàn tiến trình ghép nối. Vui lòng nhập đúng dữ liệu eLab của {pdfPatientName}!
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Formatted JSON View */}
                  <pre className="p-3 bg-black/70 rounded-none text-[11px] font-mono text-emerald-300 overflow-x-auto max-h-56 leading-relaxed border border-zinc-800/80">
                    {JSON.stringify(parsedObj, null, 2)}
                  </pre>

                  {/* Extracted Parameter Chips */}
                  {Object.keys(parsedObj.labMap).length > 0 && (
                    <div className="pt-1">
                      <p className="text-[11px] font-semibold text-zinc-400 mb-1.5">Trích xuất nhanh chỉ số xét nghiệm eLab:</p>
                      <div className="flex flex-wrap gap-1.5">
                        {Object.entries(parsedObj.labMap).map(([k, v], idx) => (
                          <div key={idx} className="px-2 py-1 bg-zinc-900 border border-zinc-700 rounded-none text-[11px] flex items-center gap-1.5 font-mono">
                            <span className="text-zinc-400">{k}:</span>
                            <span className="font-bold text-amber-300">{v}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>

          {/* Process Warnings Banner */}
          {processWarnings.length > 0 && (
            <div className="lg:col-span-2 bg-amber-50 border-2 border-amber-300 rounded-none p-4 shadow-sm space-y-2">
              <div className="flex items-center gap-2 text-amber-900 font-bold text-sm border-b border-amber-200 pb-2">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 animate-bounce" />
                <span>Thông Báo Cảnh Báo Đối Soát Dữ Liệu AI</span>
              </div>
              <div className="space-y-2 text-xs text-amber-900 font-medium">
                {processWarnings.map((warn, idx) => (
                  <div key={idx} className="p-3 bg-white/90 rounded-none border border-amber-200 flex items-start gap-2.5 shadow-xs">
                    <span className="text-amber-600 font-black text-sm shrink-0">!</span>
                    <p className="leading-relaxed">{warn}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Process & Action Banner */}
          <div className="lg:col-span-2 bg-gradient-to-r from-tmmc-dark via-sky-900 to-indigo-900 rounded-none p-6 text-white shadow-lg flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-none bg-white/10 backdrop-blur-md flex items-center justify-center text-sky-300">
                <Sparkles className="w-6 h-6 animate-pulse" />
              </div>
              <div>
                <h3 className="text-lg font-black tracking-tight">AI Ghép Nối Dữ Liệu KSK PDF Scan + eLab (1 Bệnh Nhân)</h3>
                <p className="text-xs text-sky-200 mt-1 max-w-xl">
                  Hệ thống tự động trích xuất Giấy KSK Scan PDF, ghép nối tức thì với dữ liệu eLab JSON của bệnh nhân để tạo hồ sơ 173 cột chuẩn Thông tư 25.
                </p>
              </div>
            </div>

            <div className="flex flex-col items-end gap-2 shrink-0">
              <Button
                disabled={isProcessing || isStrictElabMismatch || !canEditOcr}
                onClick={handleRunAiDataProcess}
                className={`h-12 px-8 font-bold shadow-lg text-sm flex items-center gap-2 shrink-0 border-none transition-all rounded-none ${
                  !canEditOcr
                    ? 'bg-zinc-800 text-zinc-400 border border-zinc-700 cursor-not-allowed opacity-80'
                    : isStrictElabMismatch 
                    ? 'bg-zinc-800 text-zinc-400 border border-zinc-700 cursor-not-allowed opacity-80' 
                    : 'bg-emerald-500 hover:bg-emerald-600 text-white cursor-pointer'
                }`}
              >
                {isProcessing ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Đang xử lý ghép nối...
                  </>
                ) : !canEditOcr ? (
                  <>
                    <X className="w-4 h-4 text-zinc-400" />
                    Không Có Quyền Ghép Nối
                  </>
                ) : isStrictElabMismatch ? (
                  <>
                    <X className="w-4 h-4 text-rose-400" />
                    Đã Khóa - Bệnh Nhân Không Khớp
                  </>
                ) : (
                  <>
                    <Link2 className="w-4 h-4" />
                    Tiến hành Ghép Nối 173 Cột (1 Bệnh Nhân)
                  </>
                )}
              </Button>
              {!canEditOcr && (
                <span className="text-[11px] text-amber-300 font-medium flex items-center gap-1 bg-amber-950/80 border border-amber-800 px-2.5 py-1 rounded-none">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" /> Yêu cầu quyền 'Thực hiện Ghép nối' (health_checkup_ocr_edit)
                </span>
              )}
              {canEditOcr && isStrictElabMismatch && (
                <span className="text-[11px] text-rose-300 font-medium flex items-center gap-1 bg-rose-950/80 border border-rose-800 px-2.5 py-1 rounded-none">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" /> Vui lòng nạp eLab đúng bệnh nhân ({primaryPdfPatientName}) để mở khóa!
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* --- TAB 3: BÁO CÁO THỐNG KÊ --- */}
      {activeTab === 'report' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="p-5 border-zinc-200/80 bg-white">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Tổng số Hồ sơ KSK</p>
                  <h3 className="text-2xl font-black text-zinc-900 mt-1">{records.length}</h3>
                </div>
                <div className="w-10 h-10 rounded-none bg-blue-50 text-blue-600 flex items-center justify-center">
                  <Database className="w-5 h-5" />
                </div>
              </div>
            </Card>

            <Card className="p-5 border-zinc-200/80 bg-white">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-zinc-400 uppercase tracking-wider">SK Loại I & II</p>
                  <h3 className="text-2xl font-black text-emerald-600 mt-1">
                    {records.filter(r => r.phanLoaiSucKhoe === 'Loại I' || r.phanLoaiSucKhoe === 'Loại II').length}
                  </h3>
                </div>
                <div className="w-10 h-10 rounded-none bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <UserCheck className="w-5 h-5" />
                </div>
              </div>
            </Card>

            <Card className="p-5 border-zinc-200/80 bg-white">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-zinc-400 uppercase tracking-wider">SK Loại III, IV & V</p>
                  <h3 className="text-2xl font-black text-amber-600 mt-1">
                    {records.filter(r => r.phanLoaiSucKhoe === 'Loại III' || r.phanLoaiSucKhoe === 'Loại IV' || r.phanLoaiSucKhoe === 'Loại V').length}
                  </h3>
                </div>
                <div className="w-10 h-10 rounded-none bg-amber-50 text-amber-600 flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5" />
                </div>
              </div>
            </Card>

            <Card className="p-5 border-zinc-200/80 bg-white">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Tỷ lệ eLab Đã Ghép</p>
                  <h3 className="text-2xl font-black text-indigo-600 mt-1">
                    {records.length > 0 ? '100%' : '0%'}
                  </h3>
                </div>
                <div className="w-10 h-10 rounded-none bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <Link2 className="w-5 h-5" />
                </div>
              </div>
            </Card>
          </div>

          <div className="bg-white rounded-none p-6 border border-zinc-200/80 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-zinc-900">Phân Phối Phân Loại Sức Khỏe (Thông tư 25)</h3>
            <div className="space-y-3">
              {['Loại I', 'Loại II', 'Loại III', 'Loại IV', 'Loại V'].map((type) => {
                const count = records.filter(r => r.phanLoaiSucKhoe === type).length;
                const percent = records.length > 0 ? Math.round((count / records.length) * 100) : 0;
                return (
                  <div key={type} className="space-y-1">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-zinc-700">{type}</span>
                      <span className="text-zinc-500">{count} hồ sơ ({percent}%)</span>
                    </div>
                    <div className="w-full h-3 bg-zinc-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          type === 'Loại I' ? 'bg-emerald-500' :
                          type === 'Loại II' ? 'bg-blue-500' :
                          type === 'Loại III' ? 'bg-amber-500' : 'bg-rose-500'
                        }`}
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* --- MODAL EDIT ALL FIELDS (173 COLUMNS EDITABLE) --- */}
      {editingRecord && (
        <Modal
          isOpen={!!editingRecord}
          onClose={() => setEditingRecord(null)}
          title={`Sửa Trường Thông Tin KSK - ${editingRecord.hoTen || 'Hồ sơ mới'}`}
          size="xl"
        >
          <div className="space-y-5 max-h-[75vh] overflow-y-auto pr-2 custom-scrollbar">
            {/* Nav Sub-tabs for Edit Sections */}
            <div className="flex items-center gap-2 border-b border-zinc-200 pb-2 overflow-x-auto">
              <button
                onClick={() => setEditActiveTab('hanhChinh')}
                className={`px-3 py-1.5 rounded-none text-xs font-bold shrink-0 ${editActiveTab === 'hanhChinh' ? 'bg-blue-600 text-white' : 'bg-zinc-100 text-zinc-600'}`}
              >
                1. Hành chính
              </button>
              <button
                onClick={() => setEditActiveTab('tienSu')}
                className={`px-3 py-1.5 rounded-none text-xs font-bold shrink-0 ${editActiveTab === 'tienSu' ? 'bg-blue-600 text-white' : 'bg-zinc-100 text-zinc-600'}`}
              >
                2. Tiền sử
              </button>
              <button
                onClick={() => setEditActiveTab('theLuc')}
                className={`px-3 py-1.5 rounded-none text-xs font-bold shrink-0 ${editActiveTab === 'theLuc' ? 'bg-blue-600 text-white' : 'bg-zinc-100 text-zinc-600'}`}
              >
                3. Thể lực
              </button>
              <button
                onClick={() => setEditActiveTab('lamSang')}
                className={`px-3 py-1.5 rounded-none text-xs font-bold shrink-0 ${editActiveTab === 'lamSang' ? 'bg-blue-600 text-white' : 'bg-zinc-100 text-zinc-600'}`}
              >
                4. Lâm sàng chuyên khoa
              </button>
              <button
                onClick={() => setEditActiveTab('eLab')}
                className={`px-3 py-1.5 rounded-none text-xs font-bold shrink-0 ${editActiveTab === 'eLab' ? 'bg-blue-600 text-white' : 'bg-zinc-100 text-zinc-600'}`}
              >
                5. Xét nghiệm eLab
              </button>
              <button
                onClick={() => setEditActiveTab('cdha')}
                className={`px-3 py-1.5 rounded-none text-xs font-bold shrink-0 ${editActiveTab === 'cdha' ? 'bg-blue-600 text-white' : 'bg-zinc-100 text-zinc-600'}`}
              >
                6. CĐHA & Kết luận
              </button>
            </div>

            {/* Dynamic 173 Column Editor by Group Tab */}
            {(() => {
              let filterFn = (col: typeof SYT_GRID_SPEC[0]) => col.id >= 1 && col.id <= 24;
              if (editActiveTab === 'tienSu') filterFn = (col) => col.id >= 25 && col.id <= 52;
              if (editActiveTab === 'theLuc') filterFn = (col) => col.id >= 53 && col.id <= 59;
              if (editActiveTab === 'lamSang') filterFn = (col) => col.id >= 60 && col.id <= 133;
              if (editActiveTab === 'eLab') filterFn = (col) => col.id >= 134 && col.id <= 171;
              if (editActiveTab === 'cdha') filterFn = (col) => col.id >= 172 && col.id <= 173;

              const currentCols = SYT_GRID_SPEC.filter(filterFn);

              return (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  {currentCols.map((col) => (
                    <div key={col.id} className="p-2.5 bg-zinc-50 border border-zinc-200/90 rounded-none space-y-1">
                      <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-zinc-800">
                        <span className="truncate" title={`Cột ${col.id}: ${col.l3Header}`}>
                          <span className="text-blue-700 font-mono mr-1">[{col.id}]</span>
                          {col.l3Header}
                        </span>
                        <span className="text-[9.5px] font-mono text-zinc-500 shrink-0 bg-white px-1.5 py-0.5 rounded border border-zinc-200">
                          {col.sytCode}
                        </span>
                      </div>
                      <input
                        type="text"
                        value={col.getValue(editingRecord)}
                        onChange={(e) => {
                          const updated = { ...editingRecord };
                          col.setValue(updated, e.target.value);
                          setEditingRecord(updated);
                        }}
                        placeholder={col.l4Guidance}
                        className="w-full px-2.5 py-1.5 bg-white border border-zinc-300 rounded-none text-xs font-medium text-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                      />
                      {col.l4Guidance && (
                        <p className="text-[10px] text-zinc-400 truncate" title={col.l4Guidance}>
                          Quy ước: {col.l4Guidance}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              );
            })()}

            <div className="pt-4 border-t border-zinc-200 flex items-center justify-end gap-2">
              <Button variant="outline" onClick={() => setEditingRecord(null)}>
                Hủy bỏ
              </Button>
              <Button variant="primary" onClick={handleSaveEditRecord} className="bg-emerald-600 hover:bg-emerald-700">
                Lưu toàn bộ thay đổi
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* --- MODAL VIEW RECORD DETAILS --- */}
      {selectedRecord && (
        <Modal
          isOpen={!!selectedRecord}
          onClose={() => setSelectedRecord(null)}
          title={`Chi Tiết Hồ Sơ KSK 173 Cột - ${selectedRecord.hoTen}`}
          size="xl"
        >
          <div className="space-y-6 max-h-[75vh] overflow-y-auto pr-2 custom-scrollbar">
            {/* 1. Hành chính */}
            <div className="bg-zinc-50 rounded-none p-4 border border-zinc-200 space-y-3">
              <h4 className="text-xs font-black text-tmmc-dark uppercase tracking-wider flex items-center gap-2">
                <User className="w-4 h-4 text-tmmc-light" />
                I. Thông Tin Hành Chính & Chi Trả
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div><span className="text-zinc-400">Họ và tên:</span> <p className="font-bold text-zinc-900">{selectedRecord.hoTen}</p></div>
                <div><span className="text-zinc-400">Số CCCD:</span> <p className="font-mono font-bold text-zinc-800">{selectedRecord.soCCCD}</p></div>
                <div><span className="text-zinc-400">Ngày sinh:</span> <p className="font-mono text-zinc-800">{selectedRecord.ngaySinh} ({selectedRecord.gioiTinh})</p></div>
                <div><span className="text-zinc-400">Số điện thoại:</span> <p className="font-mono text-zinc-800">{selectedRecord.sdt}</p></div>
                <div><span className="text-zinc-400">Thẻ BHYT:</span> <p className="font-mono text-zinc-800">{selectedRecord.bhyt}</p></div>
                <div><span className="text-zinc-400">Nghề nghiệp:</span> <p className="font-medium text-zinc-800">{selectedRecord.ngheNghiep}</p></div>
                <div className="col-span-2"><span className="text-zinc-400">Chỗ ở hiện tại:</span> <p className="font-medium text-zinc-800">{selectedRecord.choOHienTai}</p></div>
                <div><span className="text-zinc-400">Hình thức chi trả:</span> <p className="font-medium text-zinc-800">{selectedRecord.hinhThucChiTra}</p></div>
              </div>
            </div>

            {/* 2. Thể lực */}
            <div className="bg-blue-50/50 rounded-none p-4 border border-blue-200/80 space-y-3">
              <h4 className="text-xs font-black text-blue-900 uppercase tracking-wider flex items-center gap-2">
                <Activity className="w-4 h-4 text-blue-600" />
                II. Kết Quả Khám Thể Lực
              </h4>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 text-xs text-center">
                <div className="bg-white p-2 rounded-none border border-blue-100"><span className="text-zinc-400 block text-[10px]">Chiều cao</span><span className="font-bold font-mono text-blue-900">{selectedRecord.chieuCao} cm</span></div>
                <div className="bg-white p-2 rounded-none border border-blue-100"><span className="text-zinc-400 block text-[10px]">Cân nặng</span><span className="font-bold font-mono text-blue-900">{selectedRecord.canNang} kg</span></div>
                <div className="bg-white p-2 rounded-none border border-blue-100"><span className="text-zinc-400 block text-[10px]">Mạch</span><span className="font-bold font-mono text-blue-900">{selectedRecord.mach} l/p</span></div>
                <div className="bg-white p-2 rounded-none border border-blue-100"><span className="text-zinc-400 block text-[10px]">Huyết áp</span><span className="font-bold font-mono text-blue-900">{selectedRecord.huyetApTT}/{selectedRecord.huyetApTTr}</span></div>
                <div className="bg-white p-2 rounded-none border border-blue-100"><span className="text-zinc-400 block text-[10px]">Nhịp thở</span><span className="font-bold font-mono text-blue-900">{selectedRecord.nhipTho} l/p</span></div>
                <div className="bg-white p-2 rounded-none border border-blue-100"><span className="text-zinc-400 block text-[10px]">Thể lực</span><span className="font-black text-blue-700">{selectedRecord.phanLoaiTheLuc}</span></div>
              </div>
            </div>

            {/* 3. Xét nghiệm eLab */}
            <div className="bg-amber-50/50 rounded-none p-4 border border-amber-200/80 space-y-3">
              <h4 className="text-xs font-black text-amber-900 uppercase tracking-wider flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-amber-600" />
                III. Kết Quả Xét Nghiệm eLab
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
                <div><span className="text-zinc-500 block text-[10px]">RBC (Hồng cầu):</span> <span className="font-bold text-zinc-900">{selectedRecord.soLuongHC} M/µL</span></div>
                <div><span className="text-zinc-500 block text-[10px]">HGB (Huyết sắc tố):</span> <span className="font-bold text-zinc-900">{selectedRecord.huyetSacTo} g/dL</span></div>
                <div><span className="text-zinc-500 block text-[10px]">WBC (Bạch cầu):</span> <span className="font-bold text-zinc-900">{selectedRecord.soLuongBachCau} K/µL</span></div>
                <div><span className="text-zinc-500 block text-[10px]">PLT (Tiểu cầu):</span> <span className="font-bold text-zinc-900">{selectedRecord.soLuongTieuCau} K/µL</span></div>
                <div><span className="text-zinc-500 block text-[10px]">Glucose máu:</span> <span className="font-bold text-zinc-900">{selectedRecord.duongMau} mmol/L</span></div>
                <div><span className="text-zinc-500 block text-[10px]">Creatinin:</span> <span className="font-bold text-zinc-900">{selectedRecord.creatinin} µmol/L</span></div>
                <div><span className="text-zinc-500 block text-[10px]">AST (GOT):</span> <span className="font-bold text-zinc-900">{selectedRecord.asatGOT} U/L</span></div>
                <div><span className="text-zinc-500 block text-[10px]">ALT (GPT):</span> <span className="font-bold text-zinc-900">{selectedRecord.alatGPT} U/L</span></div>
              </div>
            </div>

            {/* 4. Kết luận */}
            <div className="bg-indigo-50/50 rounded-none p-4 border border-indigo-200/80 space-y-2">
              <h4 className="text-xs font-black text-indigo-900 uppercase tracking-wider">IV. Kết Luận & Phân Loại Sức Khỏe</h4>
              <p className="text-xs"><span className="font-bold text-indigo-950">Chẩn đoán / ICD:</span> {selectedRecord.ketLuanICD}</p>
              <p className="text-xs"><span className="font-bold text-indigo-950">Phân loại sức khỏe:</span> <span className="font-black text-indigo-700">{selectedRecord.phanLoaiSucKhoe}</span></p>
              <p className="text-xs"><span className="font-bold text-indigo-950">Đề nghị / Lời khuyên bác sĩ:</span> {selectedRecord.yeuToNguyCoDeNghi}</p>
            </div>
          </div>
        </Modal>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTargetId && (
        <ConfirmModal
          isOpen={!!deleteTargetId}
          onClose={() => setDeleteTargetId(null)}
          onConfirm={handleDeleteRecord}
          title="Xác nhận xóa hồ sơ KSK"
          message="Bạn có chắc chắn muốn xóa hồ sơ khám sức khỏe này khỏi hệ thống không? Thao tác này không thể hoàn tác."
          confirmText="Xóa vĩnh viễn"
          variant="danger"
        />
      )}

      {/* Clear All Confirmation Modal */}
      {isClearAllConfirmOpen && (
        <ConfirmModal
          isOpen={isClearAllConfirmOpen}
          onClose={() => setIsClearAllConfirmOpen(false)}
          onConfirm={handleClearAllRecords}
          title="Xác nhận xóa sạch toàn bộ dữ liệu"
          message="Thao tác này sẽ xóa toàn bộ danh sách hồ sơ khám sức khỏe khỏi cơ sở dữ liệu Firestore. Bạn có chắc chắn không?"
          confirmText="Xóa sạch dữ liệu"
          variant="danger"
        />
      )}
    </div>
  );
};
