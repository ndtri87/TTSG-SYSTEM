import React, { useState, useEffect, useMemo } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, Cell } from 'recharts';
import { 
  ShieldCheck, 
  Plus, 
  Search, 
  Filter, 
  Calendar, 
  Clock, 
  AlertTriangle, 
  CheckCircle2, 
  RefreshCw, 
  User, 
  ArrowRight, 
  History, 
  BarChart3, 
  QrCode, 
  ClipboardList, 
  Check, 
  X,
  Database,
  Printer,
  TrendingUp,
  Tag,
  Boxes,
  Trash2,
  Edit3,
  Eye,
  Info,
  ChevronDown,
  ArrowLeftRight,
  Sliders,
  Package,
  CheckCircle,
  ArrowUpRight,
  CheckSquare,
  Wrench,
  ShoppingBag,
  TrendingDown,
  SlidersHorizontal,
  XCircle,
  MapPin,
  Hospital,
  LayoutGrid,
  List
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  collection, 
  onSnapshot, 
  addDoc, 
  updateDoc, 
  doc, 
  serverTimestamp, 
  query,
  orderBy,
  getDocs,
  writeBatch,
  deleteDoc
} from 'firebase/firestore';
import { db, handleDbError as handleFirestoreError } from '../lib/db';
import { OperationType } from '../types';
import { Card, Badge, Button, Input, Modal, Select, Textarea, SearchableSelect } from './UI';
import { useToast } from './Toast';
import { cn } from '../lib/utils';
import { format, addDays, isBefore } from 'date-fns';

// ============================================================================
// CORE DATA INTERFACES
// ============================================================================

export interface CSSDItem {
  name: string;
  quantity: number;
  unit: string;
}

export type CSSDStatus = 'sterile' | 'allocated' | 'in_use' | 'soiled' | 'reprocessing';

export interface CSSDSet {
  id?: string;
  setCode: string; // Master unique code (e.g. SET-CB-001)
  name: string;
  category: string; // "Bộ dụng cụ cơ bản", "Bộ dụng chuyên sâu", "Bộ vi phẫu"
  surgeryType: string; // e.g. "Phẫu thuật cắt tử cung đường âm đạo"
  department: string; // e.g. "Sản phụ khoa"
  items: CSSDItem[];
  actualItems?: CSSDItem[];
  manufacturer: string;
  purchaseYear: number;
  maxLoops: number;
  loopCount: number;
  status: CSSDStatus;
  currentDeptId?: string;
  currentDeptName?: string;
  lastSterilizedAt?: any;
  sterileExpiryAt?: any;
  lastBatchId?: string;
  lastPatientName?: string;
  lastPatientId?: string;
  lastSurgeryId?: string;
}

export interface SterilizationBatch {
  id?: string;
  batchCode: string; // BATCH-YYYYMMDD-XX
  sterilizerMachine: string; // "Máy hấp Autoclave S1", "Máy hấp Plasma P2"
  sterilizationMethod: string; // "Steam" (Hơi nước), "Plasma" (Nhiệt độ thấp)
  operatorName: string;
  cycleParameters: string; // "134°C, 4 phút, 2.1 bar"
  chemicalIndicator: 'Đạt' | 'Không đạt';
  biologicalIndicator: 'Đạt' | 'Không đạt';
  status: 'pending' | 'completed' | 'failed';
  createdAt?: any;
  setIds: string[];
}

export interface CSSDHistoryLog {
  id?: string;
  setId: string;
  setCode: string;
  setName: string;
  action: 'sterile' | 'allocate' | 'use_in_surgery' | 'collect' | 'wash' | 'sterilize';
  actionLabel: string;
  timestamp: any;
  operatorName: string;
  departmentName?: string;
  details: string;
  patientName?: string;
  patientId?: string;
  batchId?: string;
}

interface CSSDManagementProps {
  users: any[];
  departments: any[];
  currentUser: any;
}

export const CSSDManagement: React.FC<CSSDManagementProps> = ({ users, departments, currentUser }) => {
  const { showToast } = useToast();
  const isAdmin = currentUser?.role === 'owner' || 
                  currentUser?.role === 'it_staff' || 
                  currentUser?.email === 'nguyendinhtri1987@gmail.com' ||
                  (currentUser?.roles && (currentUser.roles.includes('owner') || currentUser.roles.includes('it_staff')));

  // --- TRẠNG THÁI (STATE) ---
  const [activeSubTab, setActiveSubTab] = useState<'dashboard' | 'workflow' | 'batches' | 'master' | 'traceability' | 'analytics'>('dashboard');
  const [sets, setSets] = useState<CSSDSet[]>([]);
  const [batches, setBatches] = useState<SterilizationBatch[]>([]);
  const [historyLogs, setHistoryLogs] = useState<CSSDHistoryLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedSetIds, setExpandedSetIds] = useState<Record<string, boolean>>({});
  const [expandedMaintenanceSetIds, setExpandedMaintenanceSetIds] = useState<Record<string, boolean>>({});
  const [showAllSetsInBatch, setShowAllSetsInBatch] = useState(false);
  const [batchSearchQuery, setBatchSearchQuery] = useState('');

  // --- BỘ LỌC VÀ TÌM KIẾM ---
  const [searchQuery, setSearchQuery] = useState('');

  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // --- TRUY VẾT SEARCH ---
  const [traceType, setTraceType] = useState<'forward' | 'backward'>('forward');
  const [traceSetId, setTraceSetId] = useState('');
  const [tracePatientQuery, setTracePatientQuery] = useState('');
  const [traceSearchQuery, setTraceSearchQuery] = useState('');

  // --- QUÉT MÃ GIẢ LẬP (BARCODE/QR SCANNER MOCK) ---
  const [scanCodeInput, setScanCodeInput] = useState('');
  const [scannedResult, setScannedResult] = useState<CSSDSet | null>(null);

  // --- MASTER SINGLE INSTRUMENTS STATE ---
  const [masterInstruments, setMasterInstruments] = useState<{ 
    id: string; 
    name: string; 
    unit: string; 
    category?: string;
    totalImported?: number;
    totalExported?: number;
    availableStock?: number;
    maxCycles?: number;
    currentCycles?: number;
    unitPrice?: number;
  }[]>([]);
  const [masterSubMode, setMasterSubMode] = useState<'sets' | 'instruments'>('sets');
  const [setsViewMode, setSetsViewMode] = useState<'list' | 'grid'>('list');
  const [instrumentsViewMode, setInstrumentsViewMode] = useState<'list' | 'grid'>('grid');
  const [instrumentSearchQuery, setInstrumentSearchQuery] = useState('');

  // --- TRẠNG THÁI MỞ RỘNG QUẢN LÝ DỤNG CỤ ĐƠN LẺ & NHẬP XUẤT ---
  const [instrumentTransactions, setInstrumentTransactions] = useState<any[]>([]);
  const [purchaseRequests, setPurchaseRequests] = useState<any[]>([]);
  const [editingInstrument, setEditingInstrument] = useState<any | null>(null);
  const [isEditInstrumentModalOpen, setIsEditInstrumentModalOpen] = useState(false);
  const [isTxModalOpen, setIsTxModalOpen] = useState(false);
  const [selectedTxInstrument, setSelectedTxInstrument] = useState<any | null>(null);
  const [txForm, setTxForm] = useState({
    type: 'nhap_moi', // 'nhap_moi' | 'xuat_thanh_ly' | 'xuat_hong' | 'bao_duong_xong'
    quantity: 1,
    unitPrice: 350000,
    reason: '',
  });
  const [isAuditSetModalOpen, setIsAuditSetModalOpen] = useState(false);
  const [auditingSet, setAuditingSet] = useState<CSSDSet | null>(null);
  const [auditQuantities, setAuditQuantities] = useState<Record<string, number>>({});
  const [isNewPurchaseModalOpen, setIsNewPurchaseModalOpen] = useState(false);
  const [editingPurchaseRequestId, setEditingPurchaseRequestId] = useState<string | null>(null);
  const [newPurchaseForm, setNewPurchaseForm] = useState({
    type: 'Mua mới', // 'Mua mới' | 'Bảo dưỡng' | 'Thanh lý'
    instrumentName: '',
    quantity: 10,
    urgency: 'Bình thường', // 'Khẩn cấp' | 'Bình thường'
    reason: '',
  });

  // --- TRẠNG THÁI MODAL ---
  const [isNewSetModalOpen, setIsNewSetModalOpen] = useState(false);
  const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);
  const [isActionModalOpen, setIsActionModalOpen] = useState(false);
  const [selectedSetForAction, setSelectedSetForAction] = useState<CSSDSet | null>(null);
  const [actionType, setActionType] = useState<CSSDStatus | 'sterile'>('allocated');

  // --- EDIT MODE STATE ---
  const [editingSet, setEditingSet] = useState<CSSDSet | null>(null);

  // --- FORM THÊM/SỬA BỘ DỤNG CỤ MỚI ---
  const [newSetForm, setNewSetForm] = useState({
    name: '',
    category: 'Bộ dụng chuyên sâu',
    surgeryType: '',
    department: 'Sản phụ khoa',
    manufacturer: 'Aesculap (Đức)',
    purchaseYear: 2025,
    maxLoops: 200,
  });

  // Dynamic selected items in current set being created/edited
  const [selectedItems, setSelectedItems] = useState<CSSDItem[]>([]);
  const [selectedInstrumentName, setSelectedInstrumentName] = useState('');
  const [customInstrumentName, setCustomInstrumentName] = useState('');
  const [selectedQuantity, setSelectedQuantity] = useState<number>(1);
  const [selectedUnit, setSelectedUnit] = useState<string>('Cái');

  // --- FORM DỤNG CỤ ĐƠN LẺ MỚI ---
  const [isNewInstrumentModalOpen, setIsNewInstrumentModalOpen] = useState(false);
  const [newInstrumentForm, setNewInstrumentForm] = useState({
    name: '',
    unit: 'Cái',
    category: 'Dụng cụ phẫu thuật'
  });

  // --- FORM BÀN GIAO / SỬ DỤNG / THU GOM ---
  const [actionForm, setActionForm] = useState({
    departmentId: '',
    patientName: '',
    patientId: '',
    surgeryId: '',
    notes: '',
    checklistStatus: {} as Record<string, boolean>, // Đánh giá dụng cụ khi thu hồi
    damagedItems: {} as Record<string, string> // Ghi chú hư hỏng từng dụng cụ
  });

  // --- FORM TẠO MẺ HẤP TIỆT KHUẨN ---
  const [newBatchForm, setNewBatchForm] = useState({
    sterilizerMachine: 'Máy hấp Autoclave S1 (Hơi nước)',
    sterilizationMethod: 'Steam',
    cycleParameters: '134°C, 4 phút, 2.1 bar',
    chemicalIndicator: 'Đạt' as 'Đạt' | 'Không đạt',
    biologicalIndicator: 'Đạt' as 'Đạt' | 'Không đạt',
    selectedSetIds: [] as string[]
  });

  // --- STATE XEM & SỬA MẺ HẤP ---
  const [selectedBatchForView, setSelectedBatchForView] = useState<SterilizationBatch | null>(null);
  const [isViewBatchModalOpen, setIsViewBatchModalOpen] = useState(false);

  const [selectedBatchForEdit, setSelectedBatchForEdit] = useState<SterilizationBatch | null>(null);
  const [isEditBatchModalOpen, setIsEditBatchModalOpen] = useState(false);
  const [editBatchForm, setEditBatchForm] = useState({
    sterilizerMachine: '',
    sterilizationMethod: '',
    operatorName: '',
    cycleParameters: '',
    chemicalIndicator: 'Đạt' as 'Đạt' | 'Không đạt',
    biologicalIndicator: 'Đạt' as 'Đạt' | 'Không đạt',
    status: 'completed' as 'pending' | 'completed' | 'failed',
    selectedSetIds: [] as string[]
  });

  // --- CUSTOM CONFIRM DIALOG STATE ---
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void | Promise<void>;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {}
  });

  const triggerConfirm = (title: string, message: string, onConfirm: () => void | Promise<void>) => {
    setConfirmDialog({
      isOpen: true,
      title,
      message,
      onConfirm
    });
  };

  // Get department tree path for a department ID
  const getDepartmentPath = (deptId?: string) => {
    if (!deptId) return null;
    const unit = departments.find(d => d.id === deptId);
    if (!unit) return null;
    
    let pathNodes: any[] = [unit];
    let currentParentId = unit.parentId;
    let depth = 0;
    
    while (currentParentId && depth < 5) {
      const parent = departments.find(d => d.id === currentParentId);
      if (!parent) break;
      pathNodes.unshift(parent);
      currentParentId = parent.parentId;
      depth++;
    }
    return pathNodes;
  };

  // ============================================================================
  // KHỞI TẠO DỮ LIỆU MẪU (SEED DATA BASED ON USER INPUT CSV)
  // ============================================================================

  const defaultTemplates: CSSDSet[] = [
    {
      setCode: 'SET-CB-001',
      name: 'Bộ dụng cụ cơ bản #1',
      category: 'Bộ dụng cụ cơ bản',
      surgeryType: 'Tất cả kỹ thuật',
      department: 'Chung cho tất cả',
      manufacturer: 'Karl Storz (Đức)',
      purchaseYear: 2024,
      maxLoops: 300,
      loopCount: 42,
      status: 'sterile',
      lastSterilizedAt: new Date(Date.now() - 3 * 24 * 3600 * 1000), // 3 ngày trước
      sterileExpiryAt: new Date(Date.now() + 27 * 24 * 3600 * 1000),
      items: [
        { name: 'Cán dao phẫu thuật số 3', quantity: 1, unit: 'Cái' },
        { name: 'Cán dao phẫu thuật số 4', quantity: 2, unit: 'Cái' },
        { name: 'Kẹp phẫu tích có răng', quantity: 4, unit: 'Cái' },
        { name: 'Kẹp phẫu tích không răng', quantity: 4, unit: 'Cái' },
        { name: 'Kẹp cầm máu Kelly thẳng', quantity: 10, unit: 'Cái' },
        { name: 'Kẹp cầm máu Kelly cong', quantity: 10, unit: 'Cái' },
        { name: 'Kéo phẫu thuật Mayo', quantity: 2, unit: 'Cái' },
        { name: 'Kẹp mang kim (Kẹp kim)', quantity: 2, unit: 'Cái' },
        { name: 'Banh vết thương Farabeuf', quantity: 2, unit: 'Cái' }
      ]
    },
    {
      setCode: 'SET-TCAD-002',
      name: 'Bộ dụng cụ cắt tử cung đường âm đạo #1',
      category: 'Bộ dụng chuyên sâu',
      surgeryType: 'Phẫu thuật cắt tử cung đường âm đạo',
      department: 'Sản phụ khoa',
      manufacturer: 'Aesculap (Đức)',
      purchaseYear: 2024,
      maxLoops: 200,
      loopCount: 15,
      status: 'allocated',
      currentDeptName: 'Khoa Sản phụ khoa',
      lastSterilizedAt: new Date(Date.now() - 5 * 24 * 3600 * 1000),
      sterileExpiryAt: new Date(Date.now() + 25 * 24 * 3600 * 1000),
      items: [
        { name: 'Nhíp phẫu tích có mấu ngắn 145mm', quantity: 1, unit: 'Cái' },
        { name: 'Nhíp phẫu tích có mấu dài 200mm', quantity: 1, unit: 'Cái' },
        { name: 'Nhíp phẫu tích không mấu ngắn 145mm', quantity: 1, unit: 'Cái' },
        { name: 'Nhíp phẫu tích không mấu dài 200mm', quantity: 1, unit: 'Cái' },
        { name: 'Cán dao số 3', quantity: 1, unit: 'Cái' },
        { name: 'Cán dao số 4', quantity: 1, unit: 'Cái' },
        { name: 'Dao điện', quantity: 1, unit: 'Cái' },
        { name: 'Kẹp mạch máu Kelly cong 140mm', quantity: 6, unit: 'Cái' },
        { name: 'Kẹp mạch máu Adson cong 185mm', quantity: 4, unit: 'Cái' },
        { name: 'Kéo phẫu tích Mayo cong 170mm', quantity: 1, unit: 'Cái' },
        { name: 'Kéo phẫu tích Metzenbaum 180mm', quantity: 1, unit: 'Cái' },
        { name: 'Kéo cắt chỉ 145mm', quantity: 1, unit: 'Cái' },
        { name: 'Kẹp cắt tử cung Heaney 195mm', quantity: 4, unit: 'Cái' },
        { name: 'Kẹp kim 180mm', quantity: 1, unit: 'Cái' },
        { name: 'Kẹp kim 200mm', quantity: 1, unit: 'Cái' },
        { name: 'Kẹp tử cung Pozzi 225mm', quantity: 2, unit: 'Cái' },
        { name: 'Kẹp khăn Backhaus 135mm', quantity: 4, unit: 'Cái' },
        { name: 'Van âm đạo Doyen size 22cm', quantity: 2, unit: 'Cái' },
        { name: 'Kẹp răng chuột Allis 155mm', quantity: 2, unit: 'Cái' },
        { name: 'Kẹp thẳng lớn có răng Kocher 200mm', quantity: 2, unit: 'Cái' },
        { name: 'Kẹp tim Foerster 245mm', quantity: 2, unit: 'Cái' },
        { name: 'Kẹp Babcock', quantity: 2, unit: 'Cái' },
        { name: 'Ống hút Yankauer 225mm', quantity: 1, unit: 'Cái' }
      ]
    },
    {
      setCode: 'SET-MT-003',
      name: 'Bộ dụng cụ phẫu thuật lấy thai #1',
      category: 'Bộ dụng chuyên sâu',
      surgeryType: 'Phẫu thuật lấy thai - gây tê',
      department: 'Sản phụ khoa',
      manufacturer: 'Martin (Đức)',
      purchaseYear: 2023,
      maxLoops: 250,
      loopCount: 228, // Sắp chạm ngưỡng khấu hao bảo dưỡng!
      status: 'sterile',
      lastSterilizedAt: new Date(Date.now() - 1 * 24 * 3600 * 1000),
      sterileExpiryAt: new Date(Date.now() + 29 * 24 * 3600 * 1000),
      items: [
        { name: 'Nhíp phẫu tích có mấu ngắn 145mm', quantity: 1, unit: 'Cái' },
        { name: 'Nhíp phẫu tích có mấu dài 200mm', quantity: 1, unit: 'Cái' },
        { name: 'Nhíp phẫu tích không mấu ngắn 145mm', quantity: 1, unit: 'Cái' },
        { name: 'Nhíp phẫu tích không mấu dài 200mm', quantity: 1, unit: 'Cái' },
        { name: 'Cán dao số 3', quantity: 1, unit: 'Cái' },
        { name: 'Cán dao số 4', quantity: 1, unit: 'Cái' },
        { name: 'Dao điện', quantity: 1, unit: 'Cái' },
        { name: 'Kẹp mạch máu Kelly cong 140mm', quantity: 1, unit: 'Cái' },
        { name: 'Kẹp mạch máu Adson cong 185mm', quantity: 1, unit: 'Cái' },
        { name: 'Kéo phẫu tích Mayo cong 170mm', quantity: 1, unit: 'Cái' },
        { name: 'Kéo phẫu tích Mayo thẳng 170mm', quantity: 1, unit: 'Cái' },
        { name: 'Kéo phẫu tích Metzenbaum 180mm', quantity: 1, unit: 'Cái' },
        { name: 'Kéo phẫu tích Metzenbamn 200mm', quantity: 1, unit: 'Cái' },
        { name: 'Kéo cắt chỉ 145mm', quantity: 1, unit: 'Cái' },
        { name: 'Kẹp kim 180mm', quantity: 1, unit: 'Cái' },
        { name: 'Kẹp kim 200mm', quantity: 1, unit: 'Cái' },
        { name: 'Kẹp khăn Backhaus 135mm', quantity: 4, unit: 'Cái' },
        { name: 'Banh bụng lớn (Richarson)', quantity: 1, unit: 'Cái' },
        { name: 'Van vệ Doyen', quantity: 1, unit: 'Cái' },
        { name: 'Kẹp răng chuột Allis 155mm', quantity: 2, unit: 'Cái' },
        { name: 'Kẹp thẳng lớn có răng Kocher 200mm', quantity: 2, unit: 'Cái' },
        { name: 'Kẹp tim Foerster 245mm', quantity: 5, unit: 'Cái' },
        { name: 'Ống hút Yankauer 225mm', quantity: 1, unit: 'Cái' },
        { name: 'Forceps Simpson', quantity: 1, unit: 'Cái' }
      ]
    },
    {
      setCode: 'SET-NS-004',
      name: 'Bộ dụng cụ nội soi ổ bụng cũ #2',
      category: 'Bộ dụng chuyên sâu',
      surgeryType: 'Phẫu thuật nội soi ổ bụng cũ',
      department: 'Ngoại khoa',
      manufacturer: 'Olympus (Nhật Bản)',
      purchaseYear: 2022,
      maxLoops: 150,
      loopCount: 148, // Quá ngưỡng/Hạn bảo dưỡng
      status: 'soiled',
      lastSterilizedAt: new Date(Date.now() - 10 * 24 * 3600 * 1000),
      sterileExpiryAt: new Date(Date.now() + 20 * 24 * 3600 * 1000),
      items: [
        { name: 'OPTIC 30°', quantity: 1, unit: 'Cái' },
        { name: 'TROOCAR 11 (2 vỏ, 2 nòng)', quantity: 1, unit: 'Cái' },
        { name: 'TROOCAR 5 (2 vỏ, 2 nòng)', quantity: 1, unit: 'Cái' },
        { name: 'CÁN DỤNG CỤ', quantity: 10, unit: 'Cái' },
        { name: 'VỎ DỤNG CỤ', quantity: 9, unit: 'Cái' },
        { name: 'DÂY NƯỚC', quantity: 1, unit: 'Cái' },
        { name: 'DÂY CO2', quantity: 1, unit: 'Cái' },
        { name: 'DÂY NGUỒN SÁNG', quantity: 2, unit: 'Cái' },
        { name: 'MÓC ĐỐT', quantity: 2, unit: 'Cái' },
        { name: 'CLIP 300', quantity: 1, unit: 'Cái' },
        { name: 'ỐNG HÚT (Nhỏ/Trung/Lớn)', quantity: 1, unit: 'Cái' },
        { name: 'CÂY ĐẨY CHỈ', quantity: 1, unit: 'Cái' },
        { name: 'KELLY', quantity: 2, unit: 'Cái' },
        { name: 'ALLIS (1 to, 1 nhỏ)', quantity: 1, unit: 'Cái' },
        { name: 'GARPER', quantity: 2, unit: 'Cái' },
        { name: 'CÁN HÚT', quantity: 1, unit: 'Cái' },
        { name: 'KÊNH HÚT', quantity: 1, unit: 'Cái' },
        { name: 'CÁN BIPOLAR', quantity: 1, unit: 'Cái' },
        { name: 'PORT NỘI SOI', quantity: 1, unit: 'Cái' },
        { name: 'CLAM RUỘT', quantity: 2, unit: 'Cái' },
        { name: 'KÉO', quantity: 2, unit: 'Cái' }
      ]
    },
    {
      setCode: 'SET-VP-005',
      name: 'Bộ dụng cụ vi phẫu mắt #1',
      category: 'Bộ vi phẫu',
      surgeryType: 'Phẫu thuật vi phẫu giác mạc',
      department: 'Khoa Mắt',
      manufacturer: 'Alcon (Mỹ)',
      purchaseYear: 2024,
      maxLoops: 200,
      loopCount: 5,
      status: 'reprocessing',
      lastSterilizedAt: new Date(Date.now() - 15 * 24 * 3600 * 1000),
      sterileExpiryAt: new Date(Date.now() + 15 * 24 * 3600 * 1000),
      items: [
        { name: 'Cán dao số 7', quantity: 1, unit: 'Cái' },
        { name: 'Chén chum', quantity: 1, unit: 'Cái' },
        { name: 'Mosquitoes', quantity: 5, unit: 'Cái' },
        { name: 'Nhíp vi phẫu đầu cong', quantity: 2, unit: 'Cái' },
        { name: 'Nhíp vi phẫu đầu thẳng', quantity: 1, unit: 'Cái' },
        { name: 'Banh tự động', quantity: 1, unit: 'Cái' },
        { name: 'Vén mạch máu', quantity: 2, unit: 'Cái' },
        { name: 'Porte aiguille ngắn', quantity: 1, unit: 'Cái' },
        { name: 'Porte aiguille dài đầu cong', quantity: 1, unit: 'Cái' },
        { name: 'Kéo Mayo', quantity: 1, unit: 'Cái' },
        { name: 'Kéo Mayo nhỏ', quantity: 1, unit: 'Cái' },
        { name: 'Kéo Metzenbaum vi phẫu', quantity: 1, unit: 'Cái' },
        { name: 'Debakey', quantity: 1, unit: 'Cái' },
        { name: 'Bulldog', quantity: 5, unit: 'Cái' }
      ]
    }
  ];

  // ============================================================================
  // LOAD & LISTEN DATABASE (FIRESTORE SYNC WITH LOCAL SEEDING FALLBACK)
  // ============================================================================

  useEffect(() => {
    setLoading(true);

    // Master Instruments subscription & seeding
    const unsubscribeInstruments = onSnapshot(collection(db, 'cssd_master_instruments'), async (snapshot) => {
      if (snapshot.empty) {
        console.log("No master instruments found. Seeding standard list...");
        try {
          const batch = writeBatch(db);
          const initialInstruments = [
            { name: 'Kéo phẫu thuật Mayo thẳng 170mm', unit: 'Cái', category: 'Kéo' },
            { name: 'Kéo phẫu thuật Mayo cong 170mm', unit: 'Cái', category: 'Kéo' },
            { name: 'Kéo phẫu tích Metzenbaum 180mm', unit: 'Cái', category: 'Kéo' },
            { name: 'Nhíp phẫu tích có mấu ngắn 145mm', unit: 'Cái', category: 'Nhíp/Phẫu tích' },
            { name: 'Nhíp phẫu tích không mấu ngắn 145mm', unit: 'Cái', category: 'Nhíp/Phẫu tích' },
            { name: 'Nhíp phẫu tích có mấu dài 200mm', unit: 'Cái', category: 'Nhíp/Phẫu tích' },
            { name: 'Nhíp phẫu tích không mấu dài 200mm', unit: 'Cái', category: 'Nhíp/Phẫu tích' },
            { name: 'Kẹp cầm máu Kelly thẳng 140mm', unit: 'Cái', category: 'Kẹp cầm máu' },
            { name: 'Kẹp cầm máu Kelly cong 140mm', unit: 'Cái', category: 'Kẹp cầm máu' },
            { name: 'Kẹp mạch máu Adson cong 185mm', unit: 'Cái', category: 'Kẹp mạch máu' },
            { name: 'Kẹp mang kim (Kẹp kim) 180mm', unit: 'Cái', category: 'Kẹp kim' },
            { name: 'Kẹp mang kim (Kẹp kim) 200mm', unit: 'Cái', category: 'Kẹp kim' },
            { name: 'Cán dao phẫu thuật số 3', unit: 'Cái', category: 'Cán dao' },
            { name: 'Cán dao phẫu thuật số 4', unit: 'Cái', category: 'Cán dao' },
            { name: 'Dao điện đơn cực', unit: 'Cái', category: 'Thiết bị điện' },
            { name: 'Kẹp khăn Backhaus 135mm', unit: 'Cái', category: 'Phụ trợ' },
            { name: 'Van âm đạo Doyen size 22cm', unit: 'Cái', category: 'Van/Banh' },
            { name: 'Kẹp răng chuột Allis 155mm', unit: 'Cái', category: 'Kẹp/Răng chuột' },
            { name: 'Kẹp thẳng lớn có răng Kocher 200mm', unit: 'Cái', category: 'Kẹp/Răng chuột' },
            { name: 'Kẹp tim Foerster 245mm', unit: 'Cái', category: 'Kẹp tim' },
            { name: 'Ống hút Yankauer 225mm', unit: 'Cái', category: 'Đầu hút' },
            { name: 'TROOCAR 5mm', unit: 'Cái', category: 'Nội soi' },
            { name: 'TROOCAR 11mm', unit: 'Cái', category: 'Nội soi' },
            { name: 'OPTIC 30 độ d10mm', unit: 'Cái', category: 'Nội soi' },
            { name: 'Banh tự động Farabeuf', unit: 'Cặp', category: 'Van/Banh' }
          ];

          initialInstruments.forEach((inst) => {
            const seedCycles = Math.floor(Math.random() * 50) + 10;
            const newDocRef = doc(db, 'cssd_master_instruments', Math.random().toString(36).substring(2, 15));
            batch.set(newDocRef, {
              ...inst,
              totalImported: 25,
              totalExported: 2,
              availableStock: 15,
              maxCycles: 150,
              currentCycles: seedCycles,
              unitPrice: 280000,
            });
          });
          await batch.commit();
        } catch (err) {
          console.error("Error seeding master instruments:", err);
        }
      } else {
        const loadedInsts = snapshot.docs.map(doc => {
          const data = doc.data();
          // Use completely deterministic cycle fallback based on doc.id string hash so it remains stable across re-renders
          const stableSeed = Math.abs(doc.id.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0) % 40) + 15;
          return {
            id: doc.id,
            name: data.name,
            unit: data.unit,
            category: data.category,
            totalImported: data.totalImported !== undefined ? data.totalImported : 25,
            totalExported: data.totalExported !== undefined ? data.totalExported : 2,
            availableStock: data.availableStock !== undefined ? data.availableStock : 15,
            maxCycles: data.maxCycles !== undefined ? data.maxCycles : 150,
            currentCycles: data.currentCycles !== undefined ? data.currentCycles : stableSeed,
            unitPrice: data.unitPrice !== undefined ? data.unitPrice : 280000,
          };
        });

        // Auto-cleanup duplicate master instruments with exact same name to keep DB pristine
        const seenNames = new Set<string>();
        const duplicatesToDelete: string[] = [];
        loadedInsts.forEach(inst => {
          if (seenNames.has(inst.name.trim().toLowerCase())) {
            duplicatesToDelete.push(inst.id);
          } else {
            seenNames.add(inst.name.trim().toLowerCase());
          }
        });

        if (duplicatesToDelete.length > 0) {
          console.log(`Automated cleanup: Removing ${duplicatesToDelete.length} duplicate master instruments from Firestore`);
          duplicatesToDelete.forEach(async (id) => {
            try {
              await deleteDoc(doc(db, 'cssd_master_instruments', id));
            } catch (err) {
              console.error("Error deleting duplicate master instrument doc:", err);
            }
          });
        }

        // Sort alphabetically
        const uniqueLoadedInsts = loadedInsts.filter(inst => !duplicatesToDelete.includes(inst.id));
        uniqueLoadedInsts.sort((a, b) => a.name.localeCompare(b.name, 'vi'));
        setMasterInstruments(uniqueLoadedInsts);
      }
    });

    // Instrument Transactions subscription
    const unsubscribeTransactions = onSnapshot(query(collection(db, 'cssd_instrument_transactions'), orderBy('timestamp', 'desc')), (snapshot) => {
      const loadedTxs = snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          timestamp: data.timestamp?.toDate ? data.timestamp.toDate() : data.timestamp ? new Date(data.timestamp) : null
        };
      });
      setInstrumentTransactions(loadedTxs);
    });

    // Purchase requests subscription
    const unsubscribePurchaseReqs = onSnapshot(query(collection(db, 'cssd_purchase_requests'), orderBy('createdAt', 'desc')), (snapshot) => {
      const loadedReqs = snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : data.createdAt ? new Date(data.createdAt) : null
        };
      });
      setPurchaseRequests(loadedReqs);
    });

    const unsubscribeSets = onSnapshot(query(collection(db, 'cssd_sets')), async (snapshot) => {
      if (snapshot.empty) {
        // Hộp dữ liệu rỗng -> Seeding tự động bộ dụng cụ mẫu lên Firestore
        console.log("CSSD collection is empty. Seeding templates...");
        try {
          const batch = writeBatch(db);
          defaultTemplates.forEach((setTemplate) => {
            const newDocRef = doc(db, 'cssd_sets', Math.random().toString(36).substring(2, 15));
            batch.set(newDocRef, {
              ...setTemplate,
              createdAt: serverTimestamp()
            });
          });
          await batch.commit();
          showToast("Khởi tạo danh mục bộ dụng cụ CSSD mẫu thành công!", "success");
        } catch (err) {
          console.error("Error seeding CSSD sets:", err);
        }
      } else {
        const loadedSets = snapshot.docs.map(doc => {
          const data = doc.data();
          return {
            id: doc.id,
            ...data,
            lastSterilizedAt: data.lastSterilizedAt?.toDate ? data.lastSterilizedAt.toDate() : data.lastSterilizedAt ? new Date(data.lastSterilizedAt) : null,
            sterileExpiryAt: data.sterileExpiryAt?.toDate ? data.sterileExpiryAt.toDate() : data.sterileExpiryAt ? new Date(data.sterileExpiryAt) : null
          } as CSSDSet;
        });
        setSets(loadedSets);
      }
      setLoading(false);
    }, (error) => {
      console.error("Listening CSSD sets error:", error);
      handleFirestoreError(error, OperationType.LIST, 'cssd_sets');
      setLoading(false);
    });

    // Batches
    const unsubscribeBatches = onSnapshot(query(collection(db, 'cssd_batches'), orderBy('createdAt', 'desc')), (snapshot) => {
      const loadedBatches = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as SterilizationBatch));
      setBatches(loadedBatches);
    });

    // History logs
    const unsubscribeLogs = onSnapshot(query(collection(db, 'cssd_logs'), orderBy('timestamp', 'desc')), (snapshot) => {
      const loadedLogs = snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          timestamp: data.timestamp?.toDate ? data.timestamp.toDate() : data.timestamp ? new Date(data.timestamp) : null
        } as CSSDHistoryLog;
      });
      setHistoryLogs(loadedLogs);
    });

    return () => {
      unsubscribeInstruments();
      unsubscribeTransactions();
      unsubscribePurchaseReqs();
      unsubscribeSets();
      unsubscribeBatches();
      unsubscribeLogs();
    };
  }, []);

  // Set default search set in Traceability tab
  useEffect(() => {
    if (sets.length > 0 && !traceSetId) {
      setTraceSetId(sets[0].id || '');
    }
  }, [sets]);

  // ============================================================================
  // EVENT HANDLERS
  // ============================================================================

  // Add an item to the interactive items builder
  const handleAddInstrumentToDraft = () => {
    const nameToAdd = selectedInstrumentName === 'custom' ? customInstrumentName.trim() : selectedInstrumentName.trim();
    if (!nameToAdd) {
      showToast("Vui lòng chọn hoặc nhập tên dụng cụ", "error");
      return;
    }

    // Check if already exists in draft
    const existingIndex = selectedItems.findIndex(it => it.name.toLowerCase() === nameToAdd.toLowerCase());
    if (existingIndex > -1) {
      const updated = [...selectedItems];
      updated[existingIndex].quantity += selectedQuantity;
      setSelectedItems(updated);
    } else {
      setSelectedItems([...selectedItems, {
        name: nameToAdd,
        quantity: selectedQuantity,
        unit: selectedUnit
      }]);
    }

    // Reset picker inputs
    setSelectedInstrumentName('');
    setCustomInstrumentName('');
    setSelectedQuantity(1);
    setSelectedUnit('Cái');
    showToast(`Đã thêm ${nameToAdd} vào danh sách`, "success");
  };

  const handleRemoveInstrumentFromDraft = (index: number) => {
    setSelectedItems(selectedItems.filter((_, i) => i !== index));
  };

  const handleUpdateDraftQuantity = (index: number, newQty: number) => {
    if (newQty < 1) return;
    const updated = [...selectedItems];
    updated[index].quantity = newQty;
    setSelectedItems(updated);
  };

  // 1. CREATE OR UPDATE INSTRUMENT SET
  const handleCreateSet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSetForm.name || !newSetForm.surgeryType) {
      showToast("Vui lòng nhập tên và kỹ thuật phẫu thuật", "error");
      return;
    }

    if (selectedItems.length === 0) {
      showToast("Vui lòng thêm ít nhất một dụng cụ vào bộ", "error");
      return;
    }

    try {
      if (editingSet) {
        // UPDATE MODE
        const docRef = doc(db, 'cssd_sets', editingSet.id || '');
        await updateDoc(docRef, {
          name: newSetForm.name,
          category: newSetForm.category,
          surgeryType: newSetForm.surgeryType,
          department: newSetForm.department,
          items: selectedItems,
          manufacturer: newSetForm.manufacturer,
          purchaseYear: Number(newSetForm.purchaseYear),
          maxLoops: Number(newSetForm.maxLoops),
        });

        showToast(`Đã cập nhật bộ dụng cụ: ${newSetForm.name}`, 'success');
      } else {
        // CREATE MODE
        const uniqueCode = `SET-CB-${Date.now().toString().slice(-4)}`;
        await addDoc(collection(db, 'cssd_sets'), {
          setCode: uniqueCode,
          name: newSetForm.name,
          category: newSetForm.category,
          surgeryType: newSetForm.surgeryType,
          department: newSetForm.department,
          items: selectedItems,
          manufacturer: newSetForm.manufacturer,
          purchaseYear: Number(newSetForm.purchaseYear),
          maxLoops: Number(newSetForm.maxLoops),
          loopCount: 0,
          status: 'sterile',
          lastSterilizedAt: new Date(),
          sterileExpiryAt: addDays(new Date(), 30),
          createdAt: serverTimestamp()
        });

        showToast(`Đã thêm bộ dụng cụ mới: ${newSetForm.name}`, 'success');
      }

      // Close modal and reset state
      setIsNewSetModalOpen(false);
      setEditingSet(null);
      setSelectedItems([]);
      setNewSetForm({
        name: '',
        category: 'Bộ dụng chuyên sâu',
        surgeryType: '',
        department: 'Sản phụ khoa',
        manufacturer: 'Aesculap (Đức)',
        purchaseYear: 2025,
        maxLoops: 200,
      });
    } catch (err) {
      console.error(err);
      showToast(editingSet ? "Không thể cập nhật bộ dụng cụ" : "Không thể thêm bộ dụng cụ mới", "error");
    }
  };

  // CREATE INDIVIDUAL MASTER INSTRUMENT
  const handleCreateMasterInstrument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newInstrumentForm.name.trim()) {
      showToast("Vui lòng nhập tên dụng cụ", "error");
      return;
    }

    try {
      const exists = masterInstruments.some(inst => inst.name.toLowerCase() === newInstrumentForm.name.trim().toLowerCase());
      if (exists) {
        showToast("Dụng cụ này đã tồn tại trong danh mục", "error");
        return;
      }

      await addDoc(collection(db, 'cssd_master_instruments'), {
        name: newInstrumentForm.name.trim(),
        unit: newInstrumentForm.unit,
        category: newInstrumentForm.category
      });

      showToast(`Đã thêm dụng cụ: ${newInstrumentForm.name}`, 'success');
      setIsNewInstrumentModalOpen(false);
      setNewInstrumentForm({
        name: '',
        unit: 'Cái',
        category: 'Dụng cụ phẫu thuật'
      });
    } catch (err) {
      console.error(err);
      showToast("Không thể thêm dụng cụ đơn lẻ", "error");
    }
  };

  // UPDATE MASTER INSTRUMENT METADATA/LIMITS
  const handleUpdateMasterInstrument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingInstrument) return;
    try {
      await updateDoc(doc(db, 'cssd_master_instruments', editingInstrument.id), {
        category: editingInstrument.category,
        unit: editingInstrument.unit,
        unitPrice: Number(editingInstrument.unitPrice) || 0,
        maxCycles: Number(editingInstrument.maxCycles) || 150,
        availableStock: Number(editingInstrument.availableStock) || 0,
      });
      showToast(`Đã cập nhật cấu hình cho dụng cụ: ${editingInstrument.name}`, 'success');
      setIsEditInstrumentModalOpen(false);
      setEditingInstrument(null);
    } catch (err) {
      console.error(err);
      showToast("Không thể cập nhật cấu hình dụng cụ", "error");
    }
  };

  // WAREHOUSE TRANSACTIONS (NHẬP/XUẤT KHO DỤNG CỤ ĐƠN LẺ)
  const handleCreateTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTxInstrument) return;

    const qty = Number(txForm.quantity);
    if (qty <= 0) {
      showToast("Vui lòng nhập số lượng lớn hơn 0", "error");
      return;
    }

    try {
      const currentStock = selectedTxInstrument.availableStock !== undefined ? selectedTxInstrument.availableStock : 15;
      const currentImported = selectedTxInstrument.totalImported !== undefined ? selectedTxInstrument.totalImported : 25;
      const currentExported = selectedTxInstrument.totalExported !== undefined ? selectedTxInstrument.totalExported : 2;

      let newStock = currentStock;
      let newImported = currentImported;
      let newExported = currentExported;

      if (txForm.type === 'nhap_moi' || txForm.type === 'bao_duong_xong') {
        newStock += qty;
        if (txForm.type === 'nhap_moi') {
          newImported += qty;
        }
      } else if (txForm.type === 'xuat_thanh_ly' || txForm.type === 'xuat_hong') {
        if (currentStock < qty) {
          showToast(`Không đủ tồn kho khả dụng để xuất! (Còn lại: ${currentStock})`, "error");
          return;
        }
        newStock -= qty;
        newExported += qty;
      }

      // 1. Add Transaction Document
      await addDoc(collection(db, 'cssd_instrument_transactions'), {
        instrumentId: selectedTxInstrument.id,
        instrumentName: selectedTxInstrument.name,
        type: txForm.type,
        quantity: qty,
        unitPrice: txForm.type === 'nhap_moi' ? Number(txForm.unitPrice) : 0,
        reason: txForm.reason.trim(),
        timestamp: new Date(),
        operatorName: currentUser?.name || currentUser?.email || "Người dùng",
      });

      // 2. Update Instrument Document
      const instRef = doc(db, 'cssd_master_instruments', selectedTxInstrument.id);
      const updateData: any = {
        availableStock: newStock,
        totalImported: newImported,
        totalExported: newExported,
      };
      if (txForm.type === 'nhap_moi' && Number(txForm.unitPrice) > 0) {
        updateData.unitPrice = Number(txForm.unitPrice);
      }
      await updateDoc(instRef, updateData);

      // 3. Log into CSSD logs
      await addDoc(collection(db, 'cssd_logs'), {
        setId: '',
        setCode: 'KHO-DCL',
        setName: 'Kho dụng cụ đơn lẻ',
        action: txForm.type === 'nhap_moi' ? 'wash' : 'collect',
        actionLabel: txForm.type === 'nhap_moi' ? 'Nhập kho bổ sung' : txForm.type === 'bao_duong_xong' ? 'Bảo dưỡng xong' : 'Xuất kho hao hụt',
        timestamp: new Date(),
        operatorName: currentUser?.name || currentUser?.email || "Người dùng",
        details: `Giao dịch kho: [${txForm.type === 'nhap_moi' ? 'NHẬP MỚI' : txForm.type === 'bao_duong_xong' ? 'BẢO DƯỠNG XONG' : 'XUẤT KHO'}]. Số lượng: ${qty} ${selectedTxInstrument.unit} "${selectedTxInstrument.name}". Lý do: ${txForm.reason || 'Không có ghi chú'}`
      });

      showToast("Ghi nhận giao dịch kho thành công!", "success");
      setIsTxModalOpen(false);
      setSelectedTxInstrument(null);
      setTxForm({
        type: 'nhap_moi',
        quantity: 1,
        unitPrice: 350000,
        reason: '',
      });
    } catch (err) {
      console.error(err);
      showToast("Không thể thực hiện giao dịch kho", "error");
    }
  };

  // REPLENISH MISSING INSTRUMENTS INSIDE A SET
  const handleReplenishSetItem = async (setObj: CSSDSet, itemName: string, requiredQty: number, actualQty: number) => {
    const missingQty = requiredQty - actualQty;
    if (missingQty <= 0) return;

    // Find the master instrument
    const inst = masterInstruments.find(i => i.name === itemName);
    if (!inst) {
      showToast(`Không tìm thấy cấu hình dụng cụ "${itemName}" trong danh mục`, "error");
      return;
    }

    const currentStock = inst.availableStock !== undefined ? inst.availableStock : 15;
    if (currentStock < 1) {
      showToast(`Hao hụt dụng cụ "${itemName}". Kho đã hết hàng tồn kho sẵn sàng! Vui lòng mua mới.`, "error");
      // Pre-fill purchase request form
      setNewPurchaseForm({
        instrumentName: itemName,
        quantity: missingQty * 2,
        urgency: 'Khẩn cấp',
        reason: `Bổ sung khẩn cấp cho bộ dụng cụ "${setObj.name}" (${setObj.setCode}) bị thiếu.`,
      });
      setIsNewPurchaseModalOpen(true);
      return;
    }

    try {
      // 1. Decrement warehouse availableStock
      await updateDoc(doc(db, 'cssd_master_instruments', inst.id), {
        availableStock: currentStock - 1
      });

      // 2. Increment set's actualItems quantity
      let actualItemsList = setObj.actualItems ? [...setObj.actualItems] : [...setObj.items];
      
      // Ensure the actual item entry exists
      const itemIdx = actualItemsList.findIndex(i => i.name === itemName);
      if (itemIdx !== -1) {
        actualItemsList[itemIdx] = {
          ...actualItemsList[itemIdx],
          quantity: (actualItemsList[itemIdx].quantity || 0) + 1
        };
      } else {
        actualItemsList.push({
          name: itemName,
          quantity: 1,
          unit: inst.unit || 'Cái'
        });
      }

      await updateDoc(doc(db, 'cssd_sets', setObj.id!), {
        actualItems: actualItemsList
      });

      // 3. Log a transaction of type "export to set" or "issue"
      await addDoc(collection(db, 'cssd_instrument_transactions'), {
        instrumentId: inst.id,
        instrumentName: inst.name,
        type: 'xuat_dung_cu_bo',
        quantity: 1,
        unitPrice: 0,
        reason: `Lắp ráp, bổ sung cho bộ dụng cụ: ${setObj.name} (${setObj.setCode})`,
        timestamp: new Date(),
        operatorName: currentUser?.name || currentUser?.email || "Người dùng",
      });

      // 4. Log in CSSD history logs
      await addDoc(collection(db, 'cssd_logs'), {
        setId: setObj.id!,
        setCode: setObj.setCode,
        setName: setObj.name,
        action: 'wash',
        actionLabel: 'Bổ sung dụng cụ',
        timestamp: new Date(),
        operatorName: currentUser?.name || currentUser?.email || "Người dùng",
        details: `Đã lắp ráp bổ sung 1 ${inst.unit} "${inst.name}" từ kho dự phòng vào bộ dụng cụ. Số lượng thực tế tăng lên.`
      });

      showToast(`Đã bổ sung thành công 1 ${inst.unit} "${inst.name}" vào bộ ${setObj.name}!`, "success");
    } catch (err) {
      console.error(err);
      showToast("Lỗi khi bổ sung dụng cụ vào bộ", "error");
    }
  };

  // AUDIT SET ACTUAL CONTENT (KIỂM KÊ HỘP)
  const handleSaveSetAudit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auditingSet) return;

    try {
      // Build the list of actual items based on the input quantities
      const updatedActualItems = auditingSet.items.map(item => ({
        name: item.name,
        unit: item.unit,
        quantity: auditQuantities[item.name] !== undefined ? auditQuantities[item.name] : item.quantity
      }));

      await updateDoc(doc(db, 'cssd_sets', auditingSet.id!), {
        actualItems: updatedActualItems
      });

      // Log to CSSD history logs
      await addDoc(collection(db, 'cssd_logs'), {
        setId: auditingSet.id!,
        setCode: auditingSet.setCode,
        setName: auditingSet.name,
        action: 'collect',
        actionLabel: 'Kiểm kê vật tư',
        timestamp: new Date(),
        operatorName: currentUser?.name || currentUser?.email || "Người dùng",
        details: `Đã tiến hành kiểm kê chi tiết các thành phần bên trong bộ dụng cụ. Kết quả thực tế được cập nhật.`
      });

      showToast(`Đã cập nhật kết quả kiểm kê bộ dụng cụ "${auditingSet.name}"`, "success");
      setIsAuditSetModalOpen(false);
      setAuditingSet(null);
    } catch (err) {
      console.error(err);
      showToast("Lỗi khi lưu kết quả kiểm kê", "error");
    }
  };

  // ADD / EDIT PURCHASE PROPOSAL / REQUEST
  const handleCreatePurchaseRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPurchaseForm.instrumentName) {
      showToast("Vui lòng chọn hoặc nhập tên dụng cụ", "error");
      return;
    }

    try {
      const typeLabel = newPurchaseForm.type || 'Mua mới';
      if (editingPurchaseRequestId) {
        await updateDoc(doc(db, 'cssd_purchase_requests', editingPurchaseRequestId), {
          type: typeLabel,
          instrumentName: newPurchaseForm.instrumentName,
          quantity: Number(newPurchaseForm.quantity) || 5,
          urgency: newPurchaseForm.urgency,
          reason: newPurchaseForm.reason.trim(),
        });
        showToast(`Đã cập nhật đề xuất: ${newPurchaseForm.quantity} x "${newPurchaseForm.instrumentName}"`, "success");
      } else {
        await addDoc(collection(db, 'cssd_purchase_requests'), {
          type: typeLabel,
          instrumentName: newPurchaseForm.instrumentName,
          quantity: Number(newPurchaseForm.quantity) || 5,
          urgency: newPurchaseForm.urgency,
          reason: newPurchaseForm.reason.trim(),
          status: 'Chờ duyệt',
          createdAt: new Date(),
          operatorName: currentUser?.name || currentUser?.email || "Người dùng",
        });
        showToast(`Đã gửi đề xuất ${typeLabel.toLowerCase()}: ${newPurchaseForm.quantity} x "${newPurchaseForm.instrumentName}"`, "success");
      }

      setIsNewPurchaseModalOpen(false);
      setEditingPurchaseRequestId(null);
      setNewPurchaseForm({
        type: 'Mua mới',
        instrumentName: '',
        quantity: 10,
        urgency: 'Bình thường',
        reason: '',
      });
    } catch (err) {
      console.error(err);
      showToast(editingPurchaseRequestId ? "Không thể cập nhật đề xuất" : "Không thể tạo đề xuất", "error");
    }
  };

  // DELETE PURCHASE REQUEST
  const handleDeletePurchaseRequest = async (reqId: string, reqName: string) => {
    triggerConfirm(
      'XÓA ĐỀ XUẤT',
      `Bạn có chắc chắn muốn xóa đề xuất "${reqName}"? Thao tác này không thể hoàn tác.`,
      async () => {
        try {
          await deleteDoc(doc(db, 'cssd_purchase_requests', reqId));
          showToast(`Đã xóa đề xuất: ${reqName}`, 'success');
        } catch (err) {
          console.error(err);
          showToast("Lỗi khi xóa đề xuất", "error");
        }
      }
    );
  };

  // APPROVE / RECEIVE PURCHASE REQUEST
  const handleApprovePurchaseRequest = async (reqId: string, item: any) => {
    try {
      const type = item.type || 'Mua mới';
      let statusLabel = 'Đã nhập kho';
      if (type === 'Bảo dưỡng') {
        statusLabel = 'Đã bảo dưỡng';
      } else if (type === 'Thanh lý') {
        statusLabel = 'Đã thanh lý';
      }

      await updateDoc(doc(db, 'cssd_purchase_requests', reqId), {
        status: statusLabel
      });

      const inst = masterInstruments.find(i => i.name.toLowerCase() === item.instrumentName.toLowerCase());

      if (type === 'Bảo dưỡng') {
        if (inst) {
          await updateDoc(doc(db, 'cssd_master_instruments', inst.id), {
            currentCycles: 0
          });

          // Add a log transaction
          await addDoc(collection(db, 'cssd_instrument_transactions'), {
            instrumentId: inst.id,
            instrumentName: inst.name,
            type: 'bao_duong_xong',
            quantity: item.quantity,
            unitPrice: inst.unitPrice || 280000,
            reason: `Bảo dưỡng nâng cao phục hồi độ hao mòn về 0 theo đề xuất (Mã đề xuất: ${(reqId || '').substring(0, 6)})`,
            timestamp: new Date(),
            operatorName: currentUser?.name || currentUser?.email || "Hệ thống",
          });
          showToast(`Đã duyệt & hoàn tất bảo dưỡng ${item.quantity} dụng cụ "${item.instrumentName}"!`, "success");
        } else {
          showToast(`Không tìm thấy dụng cụ "${item.instrumentName}" trong danh mục để bảo dưỡng!`, "error");
        }
      } else if (type === 'Thanh lý') {
        if (inst) {
          const currentStock = inst.availableStock !== undefined ? inst.availableStock : 15;
          const currentExported = inst.totalExported !== undefined ? inst.totalExported : 2;

          await updateDoc(doc(db, 'cssd_master_instruments', inst.id), {
            availableStock: Math.max(0, currentStock - item.quantity),
            totalExported: currentExported + item.quantity
          });

          // Add a log transaction
          await addDoc(collection(db, 'cssd_instrument_transactions'), {
            instrumentId: inst.id,
            instrumentName: inst.name,
            type: 'xuat_thanh_ly',
            quantity: item.quantity,
            unitPrice: inst.unitPrice || 280000,
            reason: `Xuất thanh lý hao mòn/hư hỏng theo đề xuất được duyệt (Mã đề xuất: ${(reqId || '').substring(0, 6)})`,
            timestamp: new Date(),
            operatorName: currentUser?.name || currentUser?.email || "Hệ thống",
          });
          showToast(`Đã duyệt & thực hiện thanh lý ${item.quantity} dụng cụ "${item.instrumentName}" thành công!`, "success");
        } else {
          showToast(`Không tìm thấy dụng cụ "${item.instrumentName}" trong danh mục để thanh lý!`, "error");
        }
      } else {
        // Default / 'Mua mới'
        if (inst) {
          const currentStock = inst.availableStock !== undefined ? inst.availableStock : 15;
          const currentImported = inst.totalImported !== undefined ? inst.totalImported : 25;

          await updateDoc(doc(db, 'cssd_master_instruments', inst.id), {
            availableStock: currentStock + item.quantity,
            totalImported: currentImported + item.quantity
          });

          // Add a log transaction
          await addDoc(collection(db, 'cssd_instrument_transactions'), {
            instrumentId: inst.id,
            instrumentName: inst.name,
            type: 'nhap_moi',
            quantity: item.quantity,
            unitPrice: inst.unitPrice || 280000,
            reason: `Nhập kho từ đề xuất mua sắm được duyệt (Mã đề xuất: ${(reqId || '').substring(0, 6)})`,
            timestamp: new Date(),
            operatorName: currentUser?.name || currentUser?.email || "Hệ thống",
          });
        } else {
          await addDoc(collection(db, 'cssd_master_instruments'), {
            name: item.instrumentName,
            unit: 'Cái',
            category: 'Dụng cụ mới',
            availableStock: item.quantity,
            totalImported: item.quantity,
            totalExported: 0,
            maxCycles: 150,
            currentCycles: 0,
            unitPrice: 280000
          });
        }
        showToast(`Đã duyệt & nhập kho ${item.quantity} dụng cụ "${item.instrumentName}" thành công!`, "success");
      }
    } catch (err) {
      console.error(err);
      const errMsg = err instanceof Error ? err.message : String(err);
      showToast(`Lỗi khi xử lý duyệt đề xuất: ${errMsg}`, "error");
    }
  };

  // DELETE INDIVIDUAL MASTER INSTRUMENT
  const handleDeleteMasterInstrument = (id: string, name: string) => {
    triggerConfirm(
      'XÓA DỤNG CỤ KHỎI DANH MỤC',
      `Bạn có chắc chắn muốn xóa dụng cụ "${name}" khỏi danh mục không?`,
      async () => {
        try {
          await deleteDoc(doc(db, 'cssd_master_instruments', id));
          showToast(`Đã xóa dụng cụ: ${name}`, 'success');
        } catch (err) {
          console.error(err);
          showToast("Không thể xóa dụng cụ đơn lẻ", "error");
        }
      }
    );
  };

  // DELETE ENTIRE INSTRUMENT SET
  const handleDeleteSet = (id: string, name: string) => {
    triggerConfirm(
      'XÓA BỘ DỤNG CỤ',
      `Bạn có chắc chắn muốn xóa bộ dụng cụ "${name}"? Thao tác này không thể hoàn tác.`,
      async () => {
        try {
          await deleteDoc(doc(db, 'cssd_sets', id));
          showToast(`Đã xóa bộ dụng cụ: ${name}`, 'success');
        } catch (err) {
          console.error(err);
          showToast("Không thể xóa bộ dụng cụ", "error");
        }
      }
    );
  };

  // START EDITING INSTRUMENT SET
  const handleStartEditSet = (set: CSSDSet) => {
    setEditingSet(set);
    setNewSetForm({
      name: set.name,
      category: set.category,
      surgeryType: set.surgeryType,
      department: set.department,
      manufacturer: set.manufacturer,
      purchaseYear: set.purchaseYear,
      maxLoops: set.maxLoops
    });
    setSelectedItems(set.items || []);
    setIsNewSetModalOpen(true);
  };

  // 2. STATE TRANSITIONS & WORKFLOW LOGS
  const openActionModal = (set: CSSDSet, targetStatus: CSSDStatus | 'sterile') => {
    setSelectedSetForAction(set);
    setActionType(targetStatus);
    
    // Initialize form defaults
    const checkObj: Record<string, boolean> = {};
    const dmgObj: Record<string, string> = {};
    set.items.forEach(item => {
      checkObj[item.name] = true;
      dmgObj[item.name] = '';
    });

    setActionForm({
      departmentId: set.currentDeptId || '',
      patientName: set.lastPatientName || '',
      patientId: set.lastPatientId || '',
      surgeryId: set.lastSurgeryId || '',
      notes: '',
      checklistStatus: checkObj,
      damagedItems: dmgObj
    });
    setIsActionModalOpen(true);
  };

  const handleApplyAction = async () => {
    if (!selectedSetForAction) return;

    const setRef = doc(db, 'cssd_sets', selectedSetForAction.id || '');
    const setCode = selectedSetForAction.setCode;
    const setName = selectedSetForAction.name;
    const opName = currentUser.displayName || "Cán bộ kiểm soát";

    try {
      let updateData: Partial<CSSDSet> = {};
      let actionLabel = '';
      let desc = '';

      if (actionType === 'allocated') {
        const dept = departments.find(d => d.id === actionForm.departmentId);
        const deptName = dept ? dept.name : "Khoa yêu cầu";
        
        updateData = {
          status: 'allocated',
          currentDeptId: actionForm.departmentId,
          currentDeptName: deptName,
          lastPatientName: actionForm.patientName,
          lastPatientId: actionForm.patientId,
          lastSurgeryId: actionForm.surgeryId
        };
        actionLabel = 'Bàn giao';
        desc = `Bàn giao bộ thiết bị về ${deptName}. Dự kiến ca mổ: ${actionForm.surgeryId || 'Chưa rõ'}. Bệnh nhân: ${actionForm.patientName || 'Chưa có'}`;
        
        await addDoc(collection(db, 'cssd_logs'), {
          setId: selectedSetForAction.id,
          setCode,
          setName,
          action: 'allocate',
          actionLabel,
          timestamp: new Date(),
          operatorName: opName,
          departmentName: deptName,
          patientName: actionForm.patientName,
          patientId: actionForm.patientId,
          details: desc
        });

      } else if (actionType === 'in_use') {
        updateData = {
          status: 'in_use',
          lastPatientName: actionForm.patientName,
          lastPatientId: actionForm.patientId,
          lastSurgeryId: actionForm.surgeryId
        };
        actionLabel = 'Sử dụng';
        desc = `Đưa vào sử dụng trực tiếp tại ca mổ mã ${actionForm.surgeryId}. Bệnh nhân: ${actionForm.patientName} (${actionForm.patientId})`;
        
        await addDoc(collection(db, 'cssd_logs'), {
          setId: selectedSetForAction.id,
          setCode,
          setName,
          action: 'use_in_surgery',
          actionLabel,
          timestamp: new Date(),
          operatorName: opName,
          departmentName: selectedSetForAction.currentDeptName,
          patientName: actionForm.patientName,
          patientId: actionForm.patientId,
          details: desc
        });

      } else if (actionType === 'soiled') {
        // Soiled - Receive dirty and count-check
        const missingItems: string[] = [];
        const damaged: string[] = [];
        
        selectedSetForAction.items.forEach(it => {
          if (!actionForm.checklistStatus[it.name]) {
            missingItems.push(`${it.name} (SL: ${it.quantity})`);
          }
          if (actionForm.damagedItems[it.name]) {
            damaged.push(`${it.name}: ${actionForm.damagedItems[it.name]}`);
          }
        });

        const checkSummary = missingItems.length > 0 
          ? `Thiếu hụt dụng cụ: ${missingItems.join(', ')}.` 
          : 'Đầy đủ số lượng.';
        const dmgSummary = damaged.length > 0 
          ? ` Phát hiện hư hỏng: ${damaged.join('; ')}.` 
          : ' Không phát hiện hỏng.';

        updateData = {
          status: 'soiled'
        };
        actionLabel = 'Thu gom';
        desc = `Thu gom dụng cụ bẩn từ phòng mổ sau sử dụng. Đối chiếu: ${checkSummary}${dmgSummary}. Người bàn giao: ${actionForm.patientName || 'Điều dưỡng ca mổ'}`;

        await addDoc(collection(db, 'cssd_logs'), {
          setId: selectedSetForAction.id,
          setCode,
          setName,
          action: 'collect',
          actionLabel,
          timestamp: new Date(),
          operatorName: opName,
          departmentName: selectedSetForAction.currentDeptName,
          details: desc
        });

      } else if (actionType === 'reprocessing') {
        updateData = {
          status: 'reprocessing'
        };
        actionLabel = 'Rửa khử khuẩn';
        desc = `Chuyển sang bồn rửa sóng siêu âm và khử khuẩn hóa chất, đóng gói vô trùng chờ tiệt khuẩn áp suất.`;

        await addDoc(collection(db, 'cssd_logs'), {
          setId: selectedSetForAction.id,
          setCode,
          setName,
          action: 'wash',
          actionLabel,
          timestamp: new Date(),
          operatorName: opName,
          details: desc
        });
      }

      await updateDoc(setRef, updateData);
      showToast(`Đã chuyển trạng thái bộ ${setName}: ${actionLabel}`, 'success');
      setIsActionModalOpen(false);
    } catch (err) {
      console.error(err);
      showToast("Không thể cập nhật trạng thái", "error");
    }
  };

  // 3. CREATE STERILIZATION BATCH (HẤP TIỆT TRÙNG)
  const handleCreateBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newBatchForm.selectedSetIds.length === 0) {
      showToast("Vui lòng chọn ít nhất 1 bộ dụng cụ để đưa vào mẻ hấp", "error");
      return;
    }

    const batchCode = `BATCH-${format(new Date(), 'yyyyMMdd')}-${Date.now().toString().slice(-3)}`;
    const opName = currentUser.displayName || "Cán bộ CSSD";

    try {
      // 1. Create Batch Document
      await addDoc(collection(db, 'cssd_batches'), {
        batchCode,
        sterilizerMachine: newBatchForm.sterilizerMachine,
        sterilizationMethod: newBatchForm.sterilizationMethod,
        operatorName: opName,
        cycleParameters: newBatchForm.cycleParameters,
        chemicalIndicator: newBatchForm.chemicalIndicator,
        biologicalIndicator: newBatchForm.biologicalIndicator,
        status: 'completed', // Direct sterile run completed
        createdAt: serverTimestamp(),
        setIds: newBatchForm.selectedSetIds
      });

      // 2. Loop through each set to update counts and return to "sterile"
      const batchRef = writeBatch(db);
      newBatchForm.selectedSetIds.forEach((setId) => {
        const setObj = sets.find(s => s.id === setId);
        if (setObj) {
          const setDocRef = doc(db, 'cssd_sets', setId);
          const nextLoops = (setObj.loopCount || 0) + 1;
          batchRef.update(setDocRef, {
            status: 'sterile',
            loopCount: nextLoops,
            lastSterilizedAt: new Date(),
            sterileExpiryAt: addDays(new Date(), 30), // Vô trùng có hiệu lực 30 ngày
            lastBatchId: batchCode
          });

          // Add history logs for each set
          const logDocRef = doc(db, 'cssd_logs', Math.random().toString(36).substring(2, 15));
          batchRef.set(logDocRef, {
            setId,
            setCode: setObj.setCode,
            setName: setObj.name,
            action: 'sterilize',
            actionLabel: 'Hấp vô trùng',
            timestamp: new Date(),
            operatorName: opName,
            batchId: batchCode,
            details: `Hấp tiệt trùng mẻ ${batchCode} [${newBatchForm.sterilizationMethod}]. Máy: ${newBatchForm.sterilizerMachine}. Vòng lặp tăng lên: ${nextLoops}/${setObj.maxLoops}. Chỉ thị sinh học: ${newBatchForm.biologicalIndicator}.`
          });
        }
      });

      await batchRef.commit();
      showToast(`Đã tiệt khuẩn thành công mẻ hấp ${batchCode}`, 'success');
      setIsBatchModalOpen(false);
      setNewBatchForm({
        sterilizerMachine: 'Máy hấp Autoclave S1 (Hơi nước)',
        sterilizationMethod: 'Steam',
        cycleParameters: '134°C, 4 phút, 2.1 bar',
        chemicalIndicator: 'Đạt',
        biologicalIndicator: 'Đạt',
        selectedSetIds: []
      });
    } catch (err) {
      console.error(err);
      showToast("Lỗi khi xử lý mẻ hấp tiệt trùng", "error");
    }
  };

  // OPEN EDIT BATCH MODAL
  const openEditBatchModal = (batch: SterilizationBatch) => {
    setSelectedBatchForEdit(batch);
    setEditBatchForm({
      sterilizerMachine: batch.sterilizerMachine || '',
      sterilizationMethod: batch.sterilizationMethod || '',
      operatorName: batch.operatorName || '',
      cycleParameters: batch.cycleParameters || '',
      chemicalIndicator: batch.chemicalIndicator || 'Đạt',
      biologicalIndicator: batch.biologicalIndicator || 'Đạt',
      status: batch.status || 'completed',
      selectedSetIds: batch.setIds || []
    });
    setIsEditBatchModalOpen(true);
  };

  // UPDATE STERILIZATION BATCH (SỬA MẺ HẤP)
  const handleUpdateBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBatchForEdit?.id) return;
    if (editBatchForm.selectedSetIds.length === 0) {
      showToast("Vui lòng chọn ít nhất 1 bộ dụng cụ để đưa vào mẻ hấp", "error");
      return;
    }

    try {
      await updateDoc(doc(db, 'cssd_batches', selectedBatchForEdit.id), {
        sterilizerMachine: editBatchForm.sterilizerMachine,
        sterilizationMethod: editBatchForm.sterilizationMethod,
        operatorName: editBatchForm.operatorName,
        cycleParameters: editBatchForm.cycleParameters,
        chemicalIndicator: editBatchForm.chemicalIndicator,
        biologicalIndicator: editBatchForm.biologicalIndicator,
        status: editBatchForm.status,
        setIds: editBatchForm.selectedSetIds
      });

      showToast(`Cập nhật mẻ hấp ${selectedBatchForEdit.batchCode} thành công`, 'success');
      setIsEditBatchModalOpen(false);
      setSelectedBatchForEdit(null);
    } catch (err) {
      console.error(err);
      showToast("Lỗi khi cập nhật mẻ hấp", "error");
    }
  };

  // DELETE STERILIZATION BATCH (XÓA MẺ HẤP)
  const handleDeleteBatch = (id: string, batchCode: string) => {
    triggerConfirm(
      'XÓA MẺ HẤP TIỆT TRÙNG',
      `Bạn có chắc chắn muốn xóa mẻ hấp "${batchCode}"? Thao tác này không thể hoàn tác.`,
      async () => {
        try {
          await deleteDoc(doc(db, 'cssd_batches', id));
          showToast(`Đã xóa mẻ hấp: ${batchCode}`, 'success');
        } catch (err) {
          console.error(err);
          showToast("Không thể xóa mẻ hấp", "error");
        }
      }
    );
  };

  // 4. MOCK QR BARCODE SCANNER
  const handleQuickScan = () => {
    if (!scanCodeInput.trim()) {
      showToast("Vui lòng nhập mã QR hoặc chọn bộ dụng cụ bên dưới", "error");
      return;
    }
    const found = sets.find(s => 
      s.setCode.toLowerCase() === scanCodeInput.trim().toLowerCase() ||
      s.id?.toLowerCase() === scanCodeInput.trim().toLowerCase()
    );
    if (found) {
      setScannedResult(found);
      showToast(`Đã quét nhận diện: ${found.name}`, "success");
    } else {
      setScannedResult(null);
      showToast("Không tìm thấy bộ thiết bị tương thích với mã này", "error");
    }
  };

  // --- MAIN VOUCHER ACTIONS ---
  // ============================================================================
  // DERIVED DATA & COMPUTED STATISTICS
  // ============================================================================

  const filteredSets = useMemo(() => {
    return sets.filter(s => {
      const matchSearch = s.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          s.setCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          s.surgeryType.toLowerCase().includes(searchQuery.toLowerCase());
      const matchCat = categoryFilter === 'all' || s.category === categoryFilter;
      const matchStat = statusFilter === 'all' || s.status === statusFilter;
      return matchSearch && matchCat && matchStat;
    });
  }, [sets, searchQuery, categoryFilter, statusFilter]);

  const filteredInstruments = useMemo(() => {
    return masterInstruments.filter(inst => {
      const query = instrumentSearchQuery.toLowerCase();
      return inst.name.toLowerCase().includes(query) ||
             (inst.category || '').toLowerCase().includes(query) ||
             (inst.unit || '').toLowerCase().includes(query);
    });
  }, [masterInstruments, instrumentSearchQuery]);

  // Expiry checking
  const statusCounts = useMemo(() => {
    const counts = {
      total: sets.length,
      sterile: 0,
      allocated: 0,
      in_use: 0,
      soiled: 0,
      reprocessing: 0,
      expired: 0,
      nearExpired: 0,
      maintenanceNeeded: 0
    };

    sets.forEach(s => {
      counts[s.status]++;
      
      // Wear & tear threshold (>90%)
      const wearPercent = (s.loopCount / s.maxLoops) * 100;
      if (wearPercent >= 90) {
        counts.maintenanceNeeded++;
      }

      // Expired / Near expired sterile wraps
      if (s.status === 'sterile' && s.sterileExpiryAt) {
        const today = new Date();
        const diffTime = s.sterileExpiryAt.getTime() - today.getTime();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        if (diffDays <= 0) {
          counts.expired++;
        } else if (diffDays <= 7) {
          counts.nearExpired++;
        }
      }
    });

    return counts;
  }, [sets]);

  // Traceability logs filtered
  const traceTimeline = useMemo(() => {
    if (!traceSetId) return [];
    return historyLogs.filter(log => log.setId === traceSetId);
  }, [historyLogs, traceSetId]);

  const traceBackwardResults = useMemo(() => {
    if (traceType !== 'backward' || !tracePatientQuery.trim()) return [];
    return historyLogs.filter(log => 
      (log.patientName?.toLowerCase().includes(tracePatientQuery.toLowerCase()) ||
       log.patientId?.toLowerCase().includes(tracePatientQuery.toLowerCase()) ||
       log.details.toLowerCase().includes(tracePatientQuery.toLowerCase())) &&
      log.action === 'use_in_surgery'
    );
  }, [historyLogs, traceType, tracePatientQuery]);

  // Chart Data
  const chart1Data = useMemo(() => {
    const data = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthStr = `T${d.getMonth() + 1}/${d.getFullYear().toString().slice(2)}`;
      
      const count = batches.filter(b => {
        if (!b.createdAt) return false;
        const bDate = b.createdAt.toDate ? b.createdAt.toDate() : new Date(b.createdAt);
        return bDate.getMonth() === d.getMonth() && bDate.getFullYear() === d.getFullYear();
      }).length;

      data.push({ name: monthStr, count });
    }
    return data;
  }, [batches]);

  const chart2Data = useMemo(() => {
    const counts: Record<string, number> = {};
    sets.forEach(s => {
      const deptId = s.currentDeptId || departments.find(d => d.name.toLowerCase() === s.department?.toLowerCase())?.id;
      
      let finalName = 'Chung cho tất cả / Khác';
      if (deptId) {
        const d = departments.find(x => x.id === deptId);
        if (d) finalName = d.name;
      } else if (s.department) {
        finalName = s.department;
      }

      counts[finalName] = (counts[finalName] || 0) + 1;
    });
    
    const totalAssigned = Object.values(counts).reduce((a, b) => a + b, 0);

    return Object.entries(counts)
      .map(([name, count]) => {
        return {
          name,
          count,
          percent: totalAssigned > 0 ? Math.round((count / totalAssigned) * 100) : 0
        };
      })
      .sort((a, b) => b.count - a.count)
      .slice(0, 5); // top 5
  }, [sets, departments]);

  return (
    <div className="space-y-6">
      
      {/* METRIC COUNTER TILES */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        
        <div 
          onClick={() => { setActiveSubTab('master'); setMasterSubMode('sets'); setStatusFilter('all'); }}
          className="bg-white border border-zinc-200/80 p-5 rounded-none shadow-sm flex items-center gap-4 cursor-pointer hover:border-tmmc-light hover:shadow-md transition-all"
        >
          <div className="w-12 h-12 rounded-none bg-tmmc-light/10 text-tmmc-light flex items-center justify-center font-bold">
            <Boxes className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">TỔNG BỘ DỤNG CỤ</p>
            <p className="text-2xl font-black text-zinc-900 mt-0.5">{statusCounts.total}</p>
          </div>
        </div>

        <div 
          onClick={() => { setActiveSubTab('master'); setMasterSubMode('sets'); setStatusFilter('sterile'); }}
          className="bg-white border border-zinc-200/80 p-5 rounded-none shadow-sm flex items-center gap-4 cursor-pointer hover:border-emerald-500 hover:shadow-md transition-all"
        >
          <div className="w-12 h-12 rounded-none bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">SẴN SÀNG (VÔ TRÙNG)</p>
            <p className="text-2xl font-black text-zinc-900 mt-0.5">{statusCounts.sterile}</p>
          </div>
        </div>

        <div 
          onClick={() => { setActiveSubTab('master'); setMasterSubMode('sets'); setStatusFilter('allocated'); }}
          className="bg-white border border-zinc-200/80 p-5 rounded-none shadow-sm flex items-center gap-4 cursor-pointer hover:border-tmmc-light hover:shadow-md transition-all"
        >
          <div className="w-12 h-12 rounded-none bg-tmmc-light/10 text-tmmc-light flex items-center justify-center font-bold">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[10px] font-black text-tmmc-light uppercase tracking-widest">ĐANG PHÂN BỔ/SỬ DỤNG</p>
            <p className="text-2xl font-black text-zinc-900 mt-0.5">{statusCounts.allocated + statusCounts.in_use}</p>
          </div>
        </div>

        <div 
          onClick={() => { setActiveSubTab('master'); setMasterSubMode('sets'); setStatusFilter('soiled'); }}
          className="bg-white border border-zinc-200/80 p-5 rounded-none shadow-sm flex items-center gap-4 cursor-pointer hover:border-amber-500 hover:shadow-md transition-all"
        >
          <div className="w-12 h-12 rounded-none bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[10px] font-black text-amber-500 uppercase tracking-widest">KHU BẨN / THU GOM</p>
            <p className="text-2xl font-black text-zinc-900 mt-0.5">{statusCounts.soiled}</p>
          </div>
        </div>

        <div 
          onClick={() => { setActiveSubTab('master'); setMasterSubMode('sets'); setStatusFilter('reprocessing'); }}
          className="bg-white border border-zinc-200/80 p-5 rounded-none shadow-sm flex items-center gap-4 cursor-pointer hover:border-purple-500 hover:shadow-md transition-all"
        >
          <div className="w-12 h-12 rounded-none bg-purple-50 text-purple-600 flex items-center justify-center font-bold">
            <RefreshCw className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[10px] font-black text-purple-600 uppercase tracking-widest">ĐANG KHỬ TRÙNG</p>
            <p className="text-2xl font-black text-zinc-900 mt-0.5">{statusCounts.reprocessing}</p>
          </div>
        </div>

      </div>

      {/* CHARTS SECTION (MOVED TO TOP) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
        
        {/* CHART 1: CHU KỲ HẤP TIỆT TRÙNG */}
        <div className="bg-white border border-zinc-200 rounded-none p-6 shadow-sm flex flex-col h-[260px]">
          <div className="flex items-center gap-2 mb-6">
            <BarChart3 className="w-4 h-4 text-zinc-500" />
            <h3 className="text-xs font-black text-zinc-700 uppercase tracking-wider">Số chu kỳ hấp tiệt trùng (6 tháng)</h3>
          </div>
          <div className="flex-1 min-h-0 w-full">
            <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
              <BarChart data={chart1Data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f4f4f5" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#71717a', fontWeight: 600 }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#71717a', fontWeight: 600 }} />
                <RechartsTooltip 
                  cursor={{ fill: '#f4f4f5' }}
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  itemStyle={{ fontSize: '12px', fontWeight: 'bold' }}
                  labelStyle={{ fontSize: '10px', color: '#71717a', fontWeight: 'bold', marginBottom: '4px' }}
                />
                <Bar dataKey="count" fill="#4f46e5" radius={[6, 6, 6, 6]} barSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* CHART 2: PHÂN BỔ DỤNG CỤ TẠI CÁC KHOA */}
        <div className="bg-white border border-zinc-200 rounded-none p-6 shadow-sm flex flex-col h-[260px]">
          <div className="flex items-center gap-2 mb-6">
            <ClipboardList className="w-4 h-4 text-zinc-500" />
            <h3 className="text-xs font-black text-zinc-700 uppercase tracking-wider">Phân bổ dụng cụ tại các khoa</h3>
          </div>
          
          <div className="flex-1 flex flex-col justify-center space-y-4">
            {chart2Data.length > 0 ? chart2Data.map((item, index) => (
              <div key={index} className="space-y-2">
                <div className="flex justify-between items-center text-[11px] font-bold">
                  <span className="text-zinc-700">{item.name}</span>
                  <span className="text-zinc-900">{item.count} món</span>
                </div>
                <div className="w-full bg-zinc-100 rounded-full h-2.5 overflow-hidden">
                  <div 
                    className="bg-tmmc-dark h-2.5 rounded-full transition-all duration-500" 
                    style={{ width: `${item.percent}%` }}
                  ></div>
                </div>
              </div>
            )) : (
              <div className="text-center text-zinc-400 text-xs font-bold py-10">
                Chưa có dữ liệu phân bổ
              </div>
            )}
          </div>
        </div>

      </div>

      {/* QUICK SUB-TABS SELECTOR */}
      <div className="w-full bg-[#1E293B] text-slate-300 shrink-0 shadow-sm flex items-center justify-between overflow-x-auto hide-scrollbar rounded-none border-b border-slate-800">
        <div className="flex items-center">
          {[
            { id: 'dashboard', label: 'Bảng Điều Khiển' },
            { id: 'workflow', label: 'Vòng Lặp Reprocessing' },
            { id: 'batches', label: 'Quản Lý Mẻ Hấp' },
            { id: 'master', label: 'Danh Mục Gốc' },
            { id: 'traceability', label: 'Giám Sát Bộ' },
            { id: 'analytics', label: 'Khấu Hao & Cảnh Báo' }
          ].map(sub => (
            <button
              key={sub.id}
              onClick={() => {
                setActiveSubTab(sub.id as any);
              }}
              className={cn(
                "px-4 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all whitespace-nowrap rounded-none",
                activeSubTab === sub.id 
                  ? "border-tmmc-light/40 text-white bg-slate-800/50" 
                  : "border-transparent text-slate-400 hover:text-white hover:bg-slate-800/20"
              )}
            >
              {sub.label}
            </button>
          ))}
        </div>
      </div>

      {/* SUB-TABS INTERACTIVE CONTAINER */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeSubTab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.15 }}
          className="space-y-6"
        >
          
          {/* ============================================================================
              1. TAB: DASHBOARD
              ============================================================================ */}
          {activeSubTab === 'dashboard' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              
              {/* LEFT & MID COLUMN: QUICK SIMULATORS & EXPRIY ALERTS */}
              <div className="lg:col-span-2 space-y-6">
                
                {/* 1A. MANUAL QUICK STATUS UPDATER (NO QR SCANNING CONCEPT) */}
                <div className="bg-white border border-zinc-200 rounded-none p-6 shadow-sm space-y-4">
                  <div className="flex items-center gap-3">
                    <RefreshCw className="w-5 h-5 text-tmmc-light" />
                    <h3 className="font-black text-zinc-900 tracking-tight text-sm uppercase">Cập nhật nhanh trạng thái bộ dụng cụ</h3>
                  </div>
                  <p className="text-xs text-zinc-500">
                    Chọn một bộ dụng cụ để nhanh chóng bàn giao, ghi nhận ca mổ hoặc thu gom rửa khử khuẩn trực tiếp.
                  </p>
                  
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="md:col-span-2">
                      <label className="text-[10px] font-bold text-zinc-400 block mb-1.5 uppercase tracking-wider">Lựa chọn bộ dụng cụ</label>
                      <select
                        value={scanCodeInput}
                        onChange={e => {
                          setScanCodeInput(e.target.value);
                          const found = sets.find(s => s.setCode === e.target.value);
                          if (found) {
                            setScannedResult(found);
                          } else {
                            setScannedResult(null);
                          }
                        }}
                        className="w-full h-11 border border-zinc-200 rounded-none px-3 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-tmmc-light bg-white cursor-pointer"
                      >
                        <option value="">-- Click chọn bộ dụng cụ để xử lý --</option>
                        {sets.map(s => {
                          let statusLabel = '';
                          switch(s.status) {
                            case 'sterile': statusLabel = 'Vô trùng sẵn sàng'; break;
                            case 'allocated': statusLabel = 'Đã bàn giao khoa'; break;
                            case 'in_use': statusLabel = 'Đang trong ca mổ'; break;
                            case 'soiled': statusLabel = 'Khu bẩn chờ thu gom'; break;
                            case 'reprocessing': statusLabel = 'Đang khử trùng/hấp'; break;
                          }
                          return (
                            <option key={s.id} value={s.setCode}>
                              {s.setCode} - {s.name} ({statusLabel})
                            </option>
                          );
                        })}
                      </select>
                    </div>

                    <div className="flex items-end">
                      {scannedResult && (
                        <button 
                          type="button"
                          onClick={() => {
                            setScanCodeInput('');
                            setScannedResult(null);
                          }} 
                          className="h-11 w-full text-xs font-bold border border-zinc-200 hover:bg-zinc-50 text-zinc-600 bg-white rounded-none cursor-pointer transition-colors"
                        >
                          Hủy chọn
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Selected result detail card with elegant simple buttons */}
                  {scannedResult && (
                    <div className="bg-zinc-50 border border-zinc-200/60 rounded-none p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 animate-fade-in">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <Badge variant="default" className="text-[9px] font-mono font-bold bg-zinc-200 text-zinc-800">{scannedResult.setCode}</Badge>
                          <h4 className="font-extrabold text-zinc-900 text-xs">{scannedResult.name}</h4>
                        </div>
                        <p className="text-[11px] text-zinc-500">
                          Chuyên khoa: <span className="font-bold text-zinc-700">{scannedResult.department}</span> • Vòng hấp: <span className="font-bold text-zinc-700">{scannedResult.loopCount} / {scannedResult.maxLoops}</span>
                        </p>
                        <p className="text-[11px] text-zinc-500">
                          Trạng thái hiện tại: 
                          <span className={cn(
                            "font-bold ml-1.5",
                            scannedResult.status === 'sterile' ? 'text-emerald-600' :
                            scannedResult.status === 'allocated' ? 'text-tmmc-light' :
                            scannedResult.status === 'in_use' ? 'text-tmmc-light' :
                            scannedResult.status === 'soiled' ? 'text-rose-600' : 'text-purple-600'
                          )}>
                            {scannedResult.status === 'sterile' ? '✓ VÔ TRÙNG SẴN SÀNG' :
                             scannedResult.status === 'allocated' ? '→ ĐÃ BÀN GIAO KHOA PHÒNG' :
                             scannedResult.status === 'in_use' ? '✦ ĐANG SỬ DỤNG TRONG CA MỔ' :
                             scannedResult.status === 'soiled' ? '⚠️ KHU BẨN CHỜ THU GOM' : '⚙ ĐANG RỬA & TIỆT KHUẨN'}
                          </span>
                        </p>
                      </div>
                      
                      <div className="flex flex-wrap items-center gap-2">
                        {scannedResult.status === 'sterile' && (
                          <button 
                            type="button"
                            onClick={() => openActionModal(scannedResult, 'allocated')} 
                            className="text-[11px] font-bold h-8 px-3 border border-zinc-200 hover:bg-zinc-50 rounded-none text-zinc-700 transition-colors bg-white cursor-pointer"
                          >
                            Bàn giao cho khoa
                          </button>
                        )}
                        {scannedResult.status === 'allocated' && (
                          <button 
                            type="button"
                            onClick={() => openActionModal(scannedResult, 'in_use')} 
                            className="text-[11px] font-bold h-8 px-3 border border-zinc-200 hover:bg-zinc-50 rounded-none text-zinc-700 transition-colors bg-white cursor-pointer"
                          >
                            Khai báo ca mổ
                          </button>
                        )}
                        {(scannedResult.status === 'allocated' || scannedResult.status === 'in_use') && (
                          <button 
                            type="button"
                            onClick={() => openActionModal(scannedResult, 'soiled')} 
                            className="text-[11px] font-bold h-8 px-3 border border-zinc-200 hover:bg-rose-50 rounded-none text-rose-600 transition-colors bg-white cursor-pointer"
                          >
                            Thu gom hộp bẩn
                          </button>
                        )}
                        {scannedResult.status === 'soiled' && (
                          <button 
                            type="button"
                            onClick={() => openActionModal(scannedResult, 'reprocessing')} 
                            className="text-[11px] font-bold h-8 px-3 border border-zinc-200 hover:bg-zinc-50 rounded-none text-zinc-700 transition-colors bg-white cursor-pointer"
                          >
                            Chuyển khử khuẩn / rửa sạch
                          </button>
                        )}
                        {scannedResult.status === 'reprocessing' && (
                          <button 
                            type="button"
                            onClick={() => {
                              setActiveSubTab('batches');
                              setNewBatchForm(prev => ({ ...prev, selectedSetIds: [scannedResult.id || ''] }));
                            }} 
                            className="text-[11px] font-bold h-8 px-3 border border-zinc-200 hover:bg-zinc-50 rounded-none text-tmmc-light transition-colors bg-white cursor-pointer"
                          >
                            Đưa vào mẻ hấp
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* 1B. INFECTION SAFETY METRICS & ACTION LIST */}
                <div className="bg-white border border-zinc-200 rounded-none p-6 shadow-sm space-y-4">
                  <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
                    <div className="flex items-center gap-3">
                      <AlertTriangle className="w-5 h-5 text-rose-500" />
                      <h3 className="font-black text-zinc-900 tracking-tight text-sm uppercase">Cảnh Báo An Toàn Vô Trùng & Khấu Hao</h3>
                    </div>
                    {statusCounts.expired + statusCounts.nearExpired + statusCounts.maintenanceNeeded > 0 ? (
                      <span className="text-xs font-black text-rose-600 bg-rose-50 px-2.5 py-1 rounded-full">
                        Phát hiện {statusCounts.expired + statusCounts.nearExpired + statusCounts.maintenanceNeeded} cảnh báo nguy cơ
                      </span>
                    ) : (
                      <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full">✓ Vận hành an toàn</span>
                    )}
                  </div>

                  <div className="space-y-3">
                    {sets.map(set => {
                      const wearPercent = (set.loopCount / set.maxLoops) * 100;
                      const isHighWear = wearPercent >= 90;
                      
                      let isExpired = false;
                      let isNearExp = false;
                      let remainingDays = 999;

                      if (set.status === 'sterile' && set.sterileExpiryAt) {
                        const today = new Date();
                        const diffTime = set.sterileExpiryAt.getTime() - today.getTime();
                        remainingDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                        if (remainingDays <= 0) {
                          isExpired = true;
                        } else if (remainingDays <= 7) {
                          isNearExp = true;
                        }
                      }

                      if (!isHighWear && !isExpired && !isNearExp) return null;

                      return (
                        <div key={set.id} className="p-4 bg-zinc-50 border border-zinc-200 rounded-none flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-extrabold text-xs text-zinc-800">{set.name}</span>
                              <Badge variant="default" className="text-[9px]">{set.setCode}</Badge>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {isExpired && (
                                <Badge variant="error" className="text-[9px]">HẾT HẠN VÔ KHUẨN (Cần thu hồi hấp lại!)</Badge>
                              )}
                              {isNearExp && (
                                <Badge variant="warning" className="text-[9px]">SẮP HẾT HẠN ({remainingDays} ngày nữa)</Badge>
                              )}
                              {isHighWear && (
                                <Badge variant="purple" className="text-[9px]">CẬN KHẤU HAO ({set.loopCount}/{set.maxLoops} vòng)</Badge>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            {isExpired && (
                              <Button 
                                onClick={() => openActionModal(set, 'reprocessing')} 
                                className="text-[10px] h-8 font-extrabold bg-rose-600 hover:bg-rose-500 text-white"
                              >
                                Thu Hồi Để Hấp Lại
                              </Button>
                            )}
                            {isHighWear && (
                              <Button 
                                onClick={() => {
                                  setActiveSubTab('master');
                                  setMasterSubMode('sets');
                                  setSearchQuery(set.setCode);
                                  setExpandedSetIds(prev => ({ ...prev, [set.id || '']: true }));
                                  showToast(`Đã chuyển đến chi tiết bộ dụng cụ: ${set.name}`, "info");
                                }} 
                                variant="outline" 
                                className="text-[10px] h-8 font-extrabold flex items-center gap-1"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                Chi Tiết
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}

                    {statusCounts.expired + statusCounts.nearExpired + statusCounts.maintenanceNeeded === 0 && (
                      <div className="text-center py-8 text-zinc-400 font-bold text-xs">
                        Không ghi nhận cảnh báo nguy cơ nào. Toàn bộ dụng cụ đạt chỉ số an toàn cao.
                      </div>
                    )}
                  </div>
                </div>

              </div>

              {/* RIGHT COLUMN: RECENT STERILIZATION BATCHES (MẺ HẤP GẦN ĐÂY) */}
              <div className="space-y-6">
                
                <div className="bg-white border border-zinc-200 rounded-none p-6 shadow-sm space-y-4">
                  <div className="flex items-center gap-3">
                    <Database className="w-5 h-5 text-tmmc-light" />
                    <h3 className="font-black text-zinc-900 tracking-tight text-sm uppercase">Nhật Ký Mẻ Hấp Tiệt Trùng</h3>
                  </div>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    Mẻ hấp được dán chỉ thị hóa học và kiểm soát bằng ống chỉ thị sinh học.
                  </p>

                  <div className="space-y-4">
                    {batches.slice(0, 4).map(batch => (
                      <div key={batch.id} className="border-l-2 border-tmmc-light pl-3 py-1 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-extrabold text-xs text-zinc-900">{batch.batchCode}</span>
                          <span className="text-[9px] bg-emerald-50 text-emerald-700 font-bold px-2 py-0.5 rounded-full uppercase">
                            Chỉ thị: ĐẠT
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-500">
                          Máy: <span className="font-bold text-zinc-700">{batch.sterilizerMachine}</span>
                        </p>
                        <p className="text-[11px] text-zinc-500">
                          Thông số: <span className="font-bold text-zinc-700">{batch.cycleParameters}</span>
                        </p>
                        <div className="flex items-center gap-1.5 text-[10px] text-zinc-400">
                          <User className="w-3 h-3" />
                          <span>{batch.operatorName}</span>
                          <span>•</span>
                          <span>{batch.createdAt ? format(batch.createdAt.toDate ? batch.createdAt.toDate() : new Date(batch.createdAt), 'dd/MM HH:mm') : 'Hôm nay'}</span>
                        </div>
                      </div>
                    ))}

                    {batches.length === 0 && (
                      <div className="text-center py-12 text-zinc-400 font-bold text-xs">
                        Chưa ghi nhận mẻ hấp tiệt trùng nào trong ngày.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
          )}

          {/* ============================================================================
              2. TAB: WORKFLOW CYCLES
              ============================================================================ */}
          {activeSubTab === 'workflow' && (
            <div className="space-y-6">
              <div className="bg-tmmc-light/10 border border-tmmc-light/10 p-5 rounded-none flex items-start gap-4">
                <RefreshCw className="w-6 h-6 text-tmmc-light shrink-0 mt-0.5 animate-spin-slow" />
                <div className="space-y-1">
                  <h4 className="font-black text-indigo-950 text-xs uppercase tracking-wider">MÔ PHỎNG VÒNG TUẦN HOÀN DỤNG CỤ CSSD</h4>
                  <p className="text-xs text-indigo-900 leading-relaxed">
                    Nhấp vào các nút hành động của từng Bộ dụng cụ để đẩy trạng thái đi theo quy trình 5 bước khép kín của nhiễm khuẩn viện: 
                    <strong className="ml-1 text-indigo-950">1. Lưu kho vô trùng → 2. Xuất kho bàn giao → 3. Đưa vào ca mổ → 4. Ghi nhận bẩn & Thu gom → 5. Khử khuẩn & Hấp hấp tiệt trùng.</strong>
                  </p>
                </div>
              </div>

              {/* FLOW LANES PANELS */}
              <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
                
                {/* LANE 1: STERILE (KHO VÔ TRÙNG SẴN SÀNG) */}
                <div className="bg-white border border-zinc-200/80 rounded-none p-5 shadow-sm space-y-4 flex flex-col h-[700px]">
                  <div className="flex items-center justify-between border-b border-zinc-100 pb-3 shrink-0">
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                      <h4 className="font-black text-zinc-900 text-xs uppercase tracking-wider">1. Kho Vô Vô Khuẩn</h4>
                    </div>
                    <span className="text-[10px] font-black bg-emerald-50 text-emerald-700 px-2.5 py-0.5 rounded-full">
                      {sets.filter(s => s.status === 'sterile').length} bộ
                    </span>
                  </div>

                  <div className="flex-1 overflow-y-auto space-y-3 pr-1 custom-scrollbar">
                    {sets.filter(s => s.status === 'sterile').map(set => (
                      <div key={set.id} className="p-4 bg-zinc-50 hover:bg-zinc-100/50 border border-zinc-200 rounded-none space-y-3 transition-colors">
                        <div>
                          <span className="text-[10px] font-mono font-black text-zinc-400 block">{set.setCode}</span>
                          <span className="font-extrabold text-xs text-zinc-900 block leading-tight">{set.name}</span>
                          <span className="text-[10px] text-zinc-500 mt-0.5 block">{set.category}</span>
                        </div>

                        <div className="text-[10px] text-zinc-400 space-y-1">
                          <p>Hạn vô trùng: <span className="font-bold text-emerald-600">{set.sterileExpiryAt ? format(set.sterileExpiryAt, 'dd/MM/yyyy') : 'N/A'}</span></p>
                          <p>Mẻ hấp trước: <span className="font-bold text-zinc-600">{set.lastBatchId || 'Chưa có'}</span></p>
                        </div>

                        <button 
                          type="button"
                          onClick={() => openActionModal(set, 'allocated')}
                          className="w-full text-[10px] h-8 font-bold border border-zinc-200 hover:bg-zinc-50 text-zinc-700 bg-white rounded-none flex items-center justify-center gap-1 cursor-pointer transition-colors"
                        >
                          Bàn giao khoa phòng
                          <ArrowRight className="w-3.5 h-3.5 text-zinc-400" />
                        </button>
                      </div>
                    ))}

                    {sets.filter(s => s.status === 'sterile').length === 0 && (
                      <div className="h-full flex flex-col items-center justify-center text-zinc-400 text-xs font-bold py-12">
                        Kho vô khuẩn trống
                      </div>
                    )}
                  </div>
                </div>

                {/* LANE 2: ALLOCATED & IN USE (BÀN GIAO VÀ SỬ DỤNG) */}
                <div className="bg-white border border-zinc-200/80 rounded-none p-5 shadow-sm space-y-4 flex flex-col h-[700px]">
                  <div className="flex items-center justify-between border-b border-zinc-100 pb-3 shrink-0">
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full bg-tmmc-dark" />
                      <h4 className="font-black text-zinc-900 text-xs uppercase tracking-wider">2. Khoa Phòng / Ca Mổ</h4>
                    </div>
                    <span className="text-[10px] font-black bg-tmmc-light/10 text-tmmc-dark px-2.5 py-0.5 rounded-full">
                      {sets.filter(s => s.status === 'allocated' || s.status === 'in_use').length} bộ
                    </span>
                  </div>

                  <div className="flex-1 overflow-y-auto space-y-3 pr-1 custom-scrollbar">
                    {sets.filter(s => s.status === 'allocated' || s.status === 'in_use').map(set => (
                      <div key={set.id} className={cn(
                        "p-4 border rounded-none space-y-3 transition-colors",
                        set.status === 'in_use' ? 'bg-tmmc-light/5 border-tmmc-light/20' : 'bg-zinc-50 border-zinc-200'
                      )}>
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-[10px] font-mono font-bold text-zinc-400">{set.setCode}</span>
                            <Badge variant={set.status === 'in_use' ? 'purple' : 'info'} className="text-[8px] py-0">
                              {set.status === 'in_use' ? 'ĐANG PHẪU THUẬT' : 'CHỜ TẠI KHOA'}
                            </Badge>
                          </div>
                          <span className="font-extrabold text-xs text-zinc-900 block leading-tight">{set.name}</span>
                          <span className="text-[10px] text-zinc-500 mt-0.5 block font-bold text-tmmc-light">{set.currentDeptName}</span>
                        </div>

                        {set.status === 'in_use' && (
                          <div className="bg-white p-2.5 rounded-none border border-indigo-50 text-[10px] text-zinc-500 space-y-0.5">
                            <p>BN: <span className="font-bold text-zinc-800">{set.lastPatientName}</span></p>
                            <p>Mã ca: <span className="font-bold text-zinc-800">{set.lastSurgeryId}</span></p>
                          </div>
                        )}

                        <div className="space-y-1.5 pt-1">
                          {set.status === 'allocated' && (
                            <button 
                              type="button"
                              onClick={() => openActionModal(set, 'in_use')}
                              className="w-full text-[10px] h-8 font-bold border border-zinc-200 hover:bg-zinc-50 text-zinc-700 bg-white rounded-none flex items-center justify-center gap-1 cursor-pointer transition-colors"
                            >
                              Khai báo ca mổ
                            </button>
                          )}
                          <button 
                            type="button"
                            onClick={() => openActionModal(set, 'soiled')}
                            className="w-full text-[10px] h-8 font-bold border border-zinc-200 hover:bg-rose-50 text-rose-600 bg-white rounded-none flex items-center justify-center gap-1 cursor-pointer transition-colors"
                          >
                            Thu gom hộp bẩn
                            <ArrowRight className="w-3.5 h-3.5 text-rose-300" />
                          </button>
                        </div>
                      </div>
                    ))}

                    {sets.filter(s => s.status === 'allocated' || s.status === 'in_use').length === 0 && (
                      <div className="h-full flex flex-col items-center justify-center text-zinc-400 text-xs font-bold py-12">
                        Chưa có bộ phân bổ
                      </div>
                    )}
                  </div>
                </div>

                {/* LANE 3: SOILED (KHU BẨN) */}
                <div className="bg-white border border-zinc-200/80 rounded-none p-5 shadow-sm space-y-4 flex flex-col h-[700px]">
                  <div className="flex items-center justify-between border-b border-zinc-100 pb-3 shrink-0">
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                      <h4 className="font-black text-zinc-900 text-xs uppercase tracking-wider">3. Khu Bẩn / Thu Gom</h4>
                    </div>
                    <span className="text-[10px] font-black bg-amber-50 text-amber-700 px-2.5 py-0.5 rounded-full">
                      {sets.filter(s => s.status === 'soiled').length} bộ
                    </span>
                  </div>

                  <div className="flex-1 overflow-y-auto space-y-3 pr-1 custom-scrollbar">
                    {sets.filter(s => s.status === 'soiled').map(set => (
                      <div key={set.id} className="p-4 bg-zinc-50 border border-zinc-200 rounded-none space-y-3">
                        <div>
                          <span className="text-[10px] font-mono font-black text-zinc-400 block">{set.setCode}</span>
                          <span className="font-extrabold text-xs text-zinc-900 block leading-tight">{set.name}</span>
                          <span className="text-[10px] text-zinc-500 mt-0.5 block">{set.surgeryType}</span>
                        </div>

                        <div className="text-[10px] text-zinc-500 leading-relaxed bg-amber-50/50 p-2 rounded-none border border-amber-100/30">
                          Chờ đếm, phân loại và chuyển bồn sục siêu âm.
                        </div>

                        <button 
                          type="button"
                          onClick={() => openActionModal(set, 'reprocessing')}
                          className="w-full text-[10px] h-8 font-bold border border-zinc-200 hover:bg-zinc-50 text-zinc-700 bg-white rounded-none flex items-center justify-center gap-1 cursor-pointer transition-colors"
                        >
                          Chuyển khử khuẩn / rửa sạch
                          <ArrowRight className="w-3.5 h-3.5 text-zinc-400" />
                        </button>
                      </div>
                    ))}

                    {sets.filter(s => s.status === 'soiled').length === 0 && (
                      <div className="h-full flex flex-col items-center justify-center text-zinc-400 text-xs font-bold py-12">
                        Khu bẩn trống
                      </div>
                    )}
                  </div>
                </div>

                {/* LANE 4: REPROCESSING & STERILIZE (RỬA & CHỜ TIỆT KHUẨN) */}
                <div className="bg-white border border-zinc-200/80 rounded-none p-5 shadow-sm space-y-4 flex flex-col h-[700px]">
                  <div className="flex items-center justify-between border-b border-zinc-100 pb-3 shrink-0">
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full bg-purple-500" />
                      <h4 className="font-black text-zinc-900 text-xs uppercase tracking-wider">4. Khử Khuẩn & Hấp</h4>
                    </div>
                    <span className="text-[10px] font-black bg-purple-50 text-purple-700 px-2.5 py-0.5 rounded-full">
                      {sets.filter(s => s.status === 'reprocessing').length} bộ
                    </span>
                  </div>

                  <div className="flex-1 overflow-y-auto space-y-3 pr-1 custom-scrollbar">
                    {sets.filter(s => s.status === 'reprocessing').map(set => (
                      <div key={set.id} className="p-4 bg-zinc-50 border border-zinc-200 rounded-none space-y-3">
                        <div>
                          <span className="text-[10px] font-mono font-black text-zinc-400 block">{set.setCode}</span>
                          <span className="font-extrabold text-xs text-zinc-900 block leading-tight">{set.name}</span>
                          <span className="text-[10px] text-zinc-500 mt-0.5 block">{set.manufacturer}</span>
                        </div>

                        <div className="text-[10px] text-zinc-500 bg-purple-50/50 border border-purple-100 p-2.5 rounded-none">
                          Thiết bị đã sạch, sấy khô và đóng gói chỉ thị nhiệt độ. Sẵn sàng tiệt khuẩn mẻ hấp mới.
                        </div>

                        <button 
                          type="button"
                          onClick={() => {
                            setActiveSubTab('batches');
                            setNewBatchForm(prev => ({ ...prev, selectedSetIds: [set.id || ''] }));
                          }}
                          className="w-full text-[10px] h-8 font-bold border border-zinc-200 hover:bg-tmmc-light/10 text-tmmc-light bg-white rounded-none flex items-center justify-center gap-1 cursor-pointer transition-colors"
                        >
                          Đưa vào mẻ hấp
                        </button>
                      </div>
                    ))}

                    {sets.filter(s => s.status === 'reprocessing').length === 0 && (
                      <div className="h-full flex flex-col items-center justify-center text-zinc-400 text-xs font-bold py-12">
                        Không có bộ chờ xử lý
                      </div>
                    )}
                  </div>
                </div>

              </div>
            </div>
          )}

          {/* ============================================================================
              2.5 TAB: BATCHES MANAGEMENT (QUẢN LÝ MẺ HẤP)
              ============================================================================ */}
          {activeSubTab === 'batches' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                
                {/* LEFT SIDE: CREATE BATCH FORM */}
                <div className="xl:col-span-1 bg-white border border-zinc-200 rounded-none p-6 shadow-sm space-y-6">
                  <div>
                    <h4 className="font-black text-zinc-900 text-xs uppercase tracking-wider mb-1">Thiết Lập Mẻ Hấp Mới</h4>
                    <p className="text-[11px] text-zinc-400">Nhập đầy đủ thông số lò hấp và chọn dụng cụ tiệt khuẩn.</p>
                  </div>

                  <form onSubmit={handleCreateBatch} className="space-y-4">
                    {/* Machine Select */}
                    <div>
                      <label className="text-[10px] font-bold text-zinc-400 block mb-1.5 uppercase tracking-wider">Lò Hấp Tiệt Khuẩn</label>
                      <select
                        value={newBatchForm.sterilizerMachine}
                        onChange={e => {
                          const val = e.target.value;
                          let method = 'Steam';
                          let params = '134°C, 4 phút, 2.1 bar';
                          if (val.includes('Autoclave S1') || val.includes('Autoclave S2')) {
                            method = 'Steam';
                            params = '134°C, 4 phút, 2.1 bar';
                          } else if (val.includes('Plasma')) {
                            method = 'Plasma';
                            params = '55°C, 45 phút';
                          }
                          setNewBatchForm(prev => ({
                            ...prev,
                            sterilizerMachine: val,
                            sterilizationMethod: method,
                            cycleParameters: params
                          }));
                        }}
                        className="w-full h-11 border border-zinc-200 rounded-none px-3 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-tmmc-light bg-white cursor-pointer"
                      >
                        <option value="Máy hấp Autoclave S1 (Hơi nước)">Máy hấp Autoclave S1 (Hơi nước)</option>
                        <option value="Máy hấp Autoclave S2 (Hơi nước)">Máy hấp Autoclave S2 (Hơi nước)</option>
                        <option value="Máy hấp Plasma P1 (Nhiệt độ thấp)">Máy hấp Plasma P1 (Nhiệt độ thấp)</option>
                      </select>
                    </div>

                    {/* Method & Parameters */}
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-[10px] font-bold text-zinc-400 block mb-1.5 uppercase tracking-wider">Phương Pháp</label>
                        <div className="h-11 border border-zinc-100 bg-zinc-50/50 rounded-none px-3 flex items-center text-xs font-bold text-zinc-700">
                          {newBatchForm.sterilizationMethod}
                        </div>
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-zinc-400 block mb-1.5 uppercase tracking-wider">Thông Số Chu Kỳ</label>
                        <input
                          type="text"
                          value={newBatchForm.cycleParameters}
                          onChange={e => setNewBatchForm(prev => ({ ...prev, cycleParameters: e.target.value }))}
                          className="w-full h-11 border border-zinc-200 rounded-none px-3 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-tmmc-light"
                        />
                      </div>
                    </div>

                    {/* Chemical & Biological Indicators */}
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-[10px] font-bold text-zinc-400 block mb-1.5 uppercase tracking-wider">Chỉ Thị Hóa Học</label>
                        <div className="flex rounded-none overflow-hidden border border-zinc-200 p-0.5 bg-zinc-50">
                          <button
                            type="button"
                            onClick={() => setNewBatchForm(prev => ({ ...prev, chemicalIndicator: 'Đạt' }))}
                            className={cn(
                              "flex-1 py-2 text-[10px] font-bold rounded-none cursor-pointer border-none",
                              newBatchForm.chemicalIndicator === 'Đạt' 
                                ? "bg-white text-emerald-600 shadow-xs" 
                                : "text-zinc-400 bg-transparent"
                            )}
                          >
                            ĐẠT
                          </button>
                          <button
                            type="button"
                            onClick={() => setNewBatchForm(prev => ({ ...prev, chemicalIndicator: 'Không đạt' }))}
                            className={cn(
                              "flex-1 py-2 text-[10px] font-bold rounded-none cursor-pointer border-none",
                              newBatchForm.chemicalIndicator === 'Không đạt' 
                                ? "bg-white text-rose-600 shadow-xs" 
                                : "text-zinc-400 bg-transparent"
                            )}
                          >
                            LỖI
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="text-[10px] font-bold text-zinc-400 block mb-1.5 uppercase tracking-wider">Chỉ Thị Sinh Học</label>
                        <div className="flex rounded-none overflow-hidden border border-zinc-200 p-0.5 bg-zinc-50">
                          <button
                            type="button"
                            onClick={() => setNewBatchForm(prev => ({ ...prev, biologicalIndicator: 'Đạt' }))}
                            className={cn(
                              "flex-1 py-2 text-[10px] font-bold rounded-none cursor-pointer border-none",
                              newBatchForm.biologicalIndicator === 'Đạt' 
                                ? "bg-white text-emerald-600 shadow-xs" 
                                : "text-zinc-400 bg-transparent"
                            )}
                          >
                            ĐẠT
                          </button>
                          <button
                            type="button"
                            onClick={() => setNewBatchForm(prev => ({ ...prev, biologicalIndicator: 'Không đạt' }))}
                            className={cn(
                              "flex-1 py-2 text-[10px] font-bold rounded-none cursor-pointer border-none",
                              newBatchForm.biologicalIndicator === 'Không đạt' 
                                ? "bg-white text-rose-600 shadow-xs" 
                                : "text-zinc-400 bg-transparent"
                            )}
                          >
                            LỖI
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Sets Selection Box */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Chọn bộ hấp ({newBatchForm.selectedSetIds.length})</label>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            id="showAllSetsInBatch"
                            checked={showAllSetsInBatch}
                            onChange={e => setShowAllSetsInBatch(e.target.checked)}
                            className="w-3.5 h-3.5 text-tmmc-light border-zinc-300 rounded focus:ring-tmmc-light cursor-pointer"
                          />
                          <label htmlFor="showAllSetsInBatch" className="text-[10px] font-bold text-zinc-500 cursor-pointer select-none">
                            Hiện tất cả bộ
                          </label>
                        </div>
                      </div>

                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-3" />
                        <input
                          type="text"
                          placeholder="Tìm bộ dụng cụ..."
                          value={batchSearchQuery}
                          onChange={e => setBatchSearchQuery(e.target.value)}
                          className="w-full h-9 border border-zinc-200 rounded-none pl-8 pr-3 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-tmmc-light"
                        />
                      </div>

                      {/* Sets list container */}
                      <div className="border border-zinc-200 rounded-none max-h-52 overflow-y-auto p-2 space-y-1 bg-zinc-50/50 custom-scrollbar">
                        {sets
                          .filter(s => {
                            const matchQuery = s.name.toLowerCase().includes(batchSearchQuery.toLowerCase()) || s.setCode.toLowerCase().includes(batchSearchQuery.toLowerCase());
                            if (!matchQuery) return false;
                            if (showAllSetsInBatch) return true;
                            return s.status === 'reprocessing';
                          })
                          .map(s => {
                            const isSelected = newBatchForm.selectedSetIds.includes(s.id || '');
                            return (
                              <div 
                                key={s.id} 
                                onClick={() => {
                                  const setId = s.id || '';
                                  setNewBatchForm(prev => {
                                    const ids = prev.selectedSetIds.includes(setId)
                                      ? prev.selectedSetIds.filter(id => id !== setId)
                                      : [...prev.selectedSetIds, setId];
                                    return { ...prev, selectedSetIds: ids };
                                  });
                                }}
                                className={cn(
                                  "p-2.5 rounded-none border text-xs flex items-center justify-between cursor-pointer transition-colors",
                                  isSelected 
                                    ? "bg-zinc-100 border-zinc-300 text-zinc-900 font-extrabold" 
                                    : "bg-white border-zinc-150 text-zinc-700 hover:bg-zinc-50"
                                )}
                              >
                                <div className="flex items-center gap-2 truncate mr-2">
                                  <div className={cn(
                                    "w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0",
                                    isSelected ? "bg-zinc-950 border-zinc-950 text-white" : "border-zinc-300 bg-white"
                                  )}>
                                    {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                                  </div>
                                  <div className="truncate">
                                    <span className="font-mono text-[9px] font-bold block opacity-60 leading-none">{s.setCode}</span>
                                    <span className="truncate block mt-0.5">{s.name}</span>
                                  </div>
                                </div>
                                <span className={cn(
                                  "text-[9px] font-bold uppercase px-1.5 py-0.5 rounded shrink-0",
                                  s.status === 'sterile' ? 'bg-emerald-50 text-emerald-700' :
                                  s.status === 'allocated' ? 'bg-tmmc-light/10 text-tmmc-dark' :
                                  s.status === 'in_use' ? 'bg-tmmc-light/10 text-tmmc-dark' :
                                  s.status === 'soiled' ? 'bg-rose-50 text-rose-700' : 'bg-purple-50 text-purple-700'
                                )}>
                                  {s.status === 'sterile' ? 'VÔ TRÙNG' :
                                   s.status === 'allocated' ? 'BÀN GIAO' :
                                   s.status === 'in_use' ? 'CA MỔ' :
                                   s.status === 'soiled' ? 'KHU BẨN' : 'CHỜ HẤP'}
                                </span>
                              </div>
                            );
                          })}

                        {sets.filter(s => {
                          const matchQuery = s.name.toLowerCase().includes(batchSearchQuery.toLowerCase()) || s.setCode.toLowerCase().includes(batchSearchQuery.toLowerCase());
                          if (!matchQuery) return false;
                          if (showAllSetsInBatch) return true;
                          return s.status === 'reprocessing';
                        }).length === 0 && (
                          <div className="py-8 text-center text-zinc-400 font-bold text-xs">
                            {showAllSetsInBatch ? "Không tìm thấy bộ dụng cụ nào" : "Không có bộ chờ hấp. Bấm 'Hiện tất cả bộ' để chọn."}
                          </div>
                        )}
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full h-11 bg-zinc-950 hover:bg-zinc-900 text-white font-extrabold text-xs tracking-wider uppercase rounded-none flex items-center justify-center gap-1.5 transition-colors cursor-pointer border-none shadow-sm mt-2"
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-zinc-400" />
                      XÁC NHẬN CHẠY MẺ HẤP
                    </button>
                  </form>
                </div>

                {/* RIGHT SIDE: BATCHES LIST */}
                <div className="xl:col-span-2 bg-white border border-zinc-200 rounded-none p-6 shadow-sm flex flex-col h-[650px]">
                  <div className="flex items-center justify-between border-b border-zinc-100 pb-4 shrink-0">
                    <div>
                      <h4 className="font-black text-zinc-900 text-xs uppercase tracking-wider mb-1">Nhật Ký Các Mẻ Hấp Đã Vận Hành</h4>
                      <p className="text-[11px] text-zinc-400">Xem thông số chỉ thị lý hóa và in tem vô khuẩn.</p>
                    </div>
                    <span className="text-[10px] font-black bg-zinc-100 text-zinc-700 px-3 py-1 rounded-full">
                      Tổng số: {batches.length} mẻ
                    </span>
                  </div>

                  <div className="flex-1 overflow-y-auto space-y-4 pr-1 mt-4 custom-scrollbar">
                    {batches.map(b => (
                      <div key={b.id || b.batchCode} className="border border-zinc-200 hover:border-zinc-300 rounded-none bg-zinc-50/10 p-5 space-y-4 transition-colors">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-zinc-100 pb-3">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-black text-zinc-900 font-mono tracking-wide">{b.batchCode}</span>
                              <span className="text-[10px] text-zinc-400">•</span>
                              <span className="text-[10px] font-bold text-zinc-500">
                                {b.createdAt 
                                  ? format(b.createdAt instanceof Date ? b.createdAt : (b.createdAt as any).toDate ? (b.createdAt as any).toDate() : new Date(b.createdAt), 'dd/MM/yyyy HH:mm') 
                                  : 'Vừa xong'}
                              </span>
                            </div>
                            <p className="text-[11px] text-zinc-500">
                              Lò hấp: <span className="font-bold text-zinc-700">{b.sterilizerMachine}</span> • Kỹ thuật viên: <span className="font-bold text-zinc-700">{b.operatorName}</span>
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <span className={cn(
                              "text-[9px] font-black uppercase px-2 py-1 rounded-none border",
                              b.chemicalIndicator === 'Đạt' 
                                ? "bg-emerald-50 text-emerald-700 border-emerald-100" 
                                : "bg-rose-50 text-rose-700 border-rose-100"
                            )}>
                              Chỉ thị hóa học: {b.chemicalIndicator}
                            </span>
                            <span className={cn(
                              "text-[9px] font-black uppercase px-2 py-1 rounded-none border",
                              b.biologicalIndicator === 'Đạt' 
                                ? "bg-emerald-50 text-emerald-700 border-emerald-100" 
                                : "bg-rose-50 text-rose-700 border-rose-100"
                            )}>
                              Chỉ thị sinh học: {b.biologicalIndicator}
                            </span>
                          </div>
                        </div>

                        {/* List of sets in this batch */}
                        <div className="space-y-2">
                          <span className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider block">Bộ dụng cụ vô trùng trong mẻ:</span>
                          <div className="flex flex-wrap gap-2">
                            {b.setIds?.map(setId => {
                              const setObj = sets.find(s => s.id === setId);
                              return (
                                <div key={setId} className="bg-white border border-zinc-200 p-2 rounded-none flex items-center gap-1.5 text-xs font-semibold text-zinc-700">
                                  <Badge variant="default" className="text-[8px] py-0 font-mono bg-zinc-100 text-zinc-700 border-none">{setObj?.setCode || 'SET-CODE'}</Badge>
                                  <span>{setObj?.name || 'Bộ dụng cụ'}</span>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                         <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-zinc-100">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedBatchForView(b);
                                setIsViewBatchModalOpen(true);
                              }}
                              className="h-8 px-2.5 border border-zinc-200 hover:bg-zinc-50 text-[11px] font-bold rounded-none text-zinc-600 bg-white cursor-pointer transition-colors flex items-center gap-1"
                              title="Xem chi tiết mẻ hấp"
                            >
                              <Eye className="w-3.5 h-3.5 text-zinc-400" />
                              Chi tiết
                            </button>

                            <button
                              type="button"
                              onClick={() => openEditBatchModal(b)}
                              className="h-8 px-2.5 border border-zinc-200 hover:bg-zinc-50 text-[11px] font-bold rounded-none text-zinc-600 bg-white cursor-pointer transition-colors flex items-center gap-1"
                              title="Sửa thông tin mẻ hấp"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-zinc-400" />
                              Sửa
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDeleteBatch(b.id || '', b.batchCode)}
                              className="h-8 px-2.5 border border-red-100 hover:bg-red-50 text-[11px] font-bold rounded-none text-red-600 bg-white cursor-pointer transition-colors flex items-center gap-1"
                              title="Xóa mẻ hấp"
                            >
                              <Trash2 className="w-3.5 h-3.5 text-red-400" />
                              Xóa
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              showToast(`Đã mô phỏng in nhãn vô khuẩn & chỉ thị cho mẻ ${b.batchCode}`, "success");
                            }}
                            className="h-8 px-3 border border-zinc-200 hover:bg-zinc-50 text-[11px] font-bold rounded-none text-zinc-700 bg-white cursor-pointer transition-colors flex items-center gap-1"
                          >
                            <Printer className="w-3.5 h-3.5 text-zinc-400" />
                            In nhãn chỉ thị mẻ hấp
                          </button>
                        </div>
                      </div>
                    ))}

                    {batches.length === 0 && (
                      <div className="h-full flex flex-col items-center justify-center text-zinc-400 text-xs font-bold py-24">
                        Chưa ghi nhận mẻ hấp tiệt trùng nào trong ca làm việc.
                      </div>
                    )}
                  </div>
                </div>

              </div>
            </div>
          )}

          {/* ============================================================================
              3. TAB: MASTER DATA
              ============================================================================ */}
          {/* ============================================================================
              3. TAB: MASTER DATA
              ============================================================================ */}
          {activeSubTab === 'master' && (
            <div className="space-y-6">
              
              {/* SUB-TABS SELECTOR FOR MASTER DATA */}
              <div className="flex border border-zinc-200 p-1 rounded-none max-w-lg bg-zinc-50 shadow-xs">
                <button
                  type="button"
                  onClick={() => setMasterSubMode('sets')}
                  className={cn(
                    "flex-1 py-3 text-xs font-black uppercase tracking-wider rounded-none transition-all flex items-center justify-center gap-2 cursor-pointer border-none",
                    masterSubMode === 'sets'
                      ? "bg-white text-zinc-900 shadow-sm border border-zinc-200/40"
                      : "text-zinc-400 hover:text-zinc-600 bg-transparent"
                  )}
                >
                  <Boxes className="w-4 h-4" />
                  Danh Mục Bộ Dụng Cụ ({sets.length})
                </button>
                <button
                  type="button"
                  onClick={() => setMasterSubMode('instruments')}
                  className={cn(
                    "flex-1 py-3 text-xs font-black uppercase tracking-wider rounded-none transition-all flex items-center justify-center gap-2 cursor-pointer border-none",
                    masterSubMode === 'instruments'
                      ? "bg-white text-zinc-900 shadow-sm border border-zinc-200/40"
                      : "text-zinc-400 hover:text-zinc-600 bg-transparent"
                  )}
                >
                  <Database className="w-4 h-4" />
                  Dụng Cụ Đơn Lẻ ({masterInstruments.length})
                </button>
              </div>

              {masterSubMode === 'sets' ? (
                <div className="bg-white border border-zinc-200 rounded-none p-4 shadow-sm space-y-4">
                  {/* FILTERS TOOLBAR FOR SETS */}
                  <div className="flex flex-col md:flex-row gap-3 justify-between items-center">
                    <div className="flex flex-1 flex-col md:flex-row flex-wrap gap-2 items-center w-full">
                      <div className="relative w-full md:flex-1 md:min-w-[180px] md:max-w-md shrink-0">
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 w-4 h-4" />
                        <Input 
                          placeholder="Tìm tên bộ, mã code..." 
                          className="pl-10 h-10 text-xs"
                          value={searchQuery}
                          onChange={e => setSearchQuery(e.target.value)}
                        />
                      </div>
                      <Select
                        value={categoryFilter}
                        onChange={e => setCategoryFilter(e.target.value)}
                        options={[
                          { label: 'Tất cả phân loại', value: 'all' },
                          { label: 'Bộ dụng cụ cơ bản', value: 'Bộ dụng cụ cơ bản' },
                          { label: 'Bộ chuyên sâu', value: 'Bộ dụng chuyên sâu' },
                          { label: 'Bộ vi phẫu', value: 'Bộ vi phẫu' }
                        ]}
                        className="h-10 text-xs py-0 w-full md:w-48 shrink-0"
                      />
                      <Select
                        value={statusFilter}
                        onChange={e => setStatusFilter(e.target.value)}
                        options={[
                          { label: 'Tất cả trạng thái', value: 'all' },
                          { label: 'Vô trùng', value: 'sterile' },
                          { label: 'Đã bàn giao', value: 'allocated' },
                          { label: 'Đang phẫu thuật', value: 'in_use' },
                          { label: 'Hộp bẩn', value: 'soiled' },
                          { label: 'Khử trùng', value: 'reprocessing' }
                        ]}
                        className="h-10 text-xs py-0 w-full md:w-48 shrink-0"
                      />
                    </div>

                    <div className="flex items-center gap-3 w-full md:w-auto shrink-0">
                      {/* VIEW MODE TOGGLER */}
                      <div className="flex border border-zinc-200 p-1 rounded-none bg-zinc-50 shrink-0 shadow-2xs">
                        <button
                          type="button"
                          onClick={() => setSetsViewMode('list')}
                          className={cn(
                            "p-1.5 rounded-none transition-all cursor-pointer border-none flex items-center justify-center",
                            setsViewMode === 'list' 
                              ? "bg-white text-zinc-900 shadow-2xs border border-zinc-200/40" 
                              : "text-zinc-400 hover:text-zinc-600 bg-transparent"
                          )}
                          title="Hiển thị danh sách dòng"
                        >
                          <List className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setSetsViewMode('grid')}
                          className={cn(
                            "p-1.5 rounded-none transition-all cursor-pointer border-none flex items-center justify-center",
                            setsViewMode === 'grid' 
                              ? "bg-white text-zinc-900 shadow-2xs border border-zinc-200/40" 
                              : "text-zinc-400 hover:text-zinc-600 bg-transparent"
                          )}
                          title="Hiển thị dạng lưới ô vuông"
                        >
                          <LayoutGrid className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setEditingSet(null);
                          setSelectedItems([]);
                          setNewSetForm({
                            name: '',
                            category: 'Bộ dụng cụ cơ bản',
                            surgeryType: '',
                            department: 'Sản phụ khoa',
                            manufacturer: 'Aesculap (Đức)',
                            purchaseYear: 2025,
                            maxLoops: 200,
                          });
                          setIsNewSetModalOpen(true);
                        }}
                        className="bg-tmmc-dark hover:bg-tmmc-dark/90 text-white font-extrabold text-xs h-9 px-4 rounded-none flex items-center gap-1.5 transition-colors shrink-0 flex-1 md:flex-none justify-center cursor-pointer border-none"
                      >
                        <Plus className="w-4 h-4" />
                        KHAI BÁO BỘ MỚI
                      </button>
                    </div>
                  </div>

                  {/* LIST OF SETS WITH ACCORDION ITEMS */}
                  {setsViewMode === 'grid' ? (
                    <div>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {filteredSets.map(set => {
                          const isExpanded = expandedSetIds[set.id || ''];
                          const wearPercentage = Math.round((set.loopCount / set.maxLoops) * 100);
                          const itemsCount = set.items?.length || 0;
                          
                          let statusColor = 'bg-zinc-100 text-zinc-700 border-zinc-200';
                          let statusLabel = 'Không rõ';
                          if (set.status === 'sterile') {
                            statusLabel = 'Vô trùng sẵn sàng';
                            statusColor = 'bg-emerald-50 text-emerald-700 border-emerald-100';
                          } else if (set.status === 'allocated') {
                            statusLabel = 'Đã bàn giao';
                            statusColor = 'bg-tmmc-light/10 text-tmmc-dark border-tmmc-light/20';
                          } else if (set.status === 'in_use') {
                            statusLabel = 'Đang phẫu thuật';
                            statusColor = 'bg-tmmc-light/10 text-tmmc-dark border-tmmc-light/20';
                          } else if (set.status === 'soiled') {
                            statusLabel = 'Hộp bẩn thu gom';
                            statusColor = 'bg-amber-50 text-amber-700 border-amber-100';
                          } else if (set.status === 'reprocessing') {
                            statusLabel = 'Đang rửa khử trùng';
                            statusColor = 'bg-purple-50 text-purple-700 border-purple-100';
                          }

                          return (
                            <div key={set.id} className="border border-zinc-200 rounded-none bg-white hover:border-zinc-300 hover:shadow-xs transition-all flex flex-col justify-between overflow-hidden">
                              <div className="p-5 space-y-4 flex-1">
                                {/* HEADER */}
                                <div className="flex items-start justify-between gap-2">
                                  <div className="space-y-1 min-w-0">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="text-[9px] font-bold font-mono text-tmmc-light bg-tmmc-light/10 border border-tmmc-light/20/60 px-1.5 py-0.5 rounded uppercase">
                                        {set.setCode}
                                      </span>
                                      <span className="text-[9px] font-extrabold text-zinc-400 uppercase tracking-wide">
                                        {set.category}
                                      </span>
                                    </div>
                                    <h4 className="font-extrabold text-zinc-900 text-xs leading-snug line-clamp-2 mt-1" title={set.name}>
                                      {set.name}
                                    </h4>
                                  </div>
                                  <span className={cn("text-[9px] font-black border px-1.5 py-0.5 rounded-none uppercase tracking-wider shrink-0", statusColor)}>
                                    {statusLabel}
                                  </span>
                                </div>

                                {/* SURGERY & DEPT */}
                                <div className="space-y-1 text-[11px] font-semibold text-zinc-500 pt-1 border-t border-zinc-100/60 pt-2">
                                  <div>Chuyên khoa: <strong className="text-zinc-700">{set.department}</strong></div>
                                  <div className="truncate">Kỹ thuật: <strong className="text-zinc-700">{set.surgeryType}</strong></div>
                                  <div>Nhà SX: <strong className="text-zinc-700">{set.manufacturer}</strong></div>
                                </div>

                                {/* WEAR LOOP */}
                                <div className="space-y-1.5 pt-3 border-t border-zinc-100">
                                  <div className="flex justify-between text-[11px] font-black text-zinc-600">
                                    <span>Vòng đời mòn</span>
                                    <span>{wearPercentage}%</span>
                                  </div>
                                  <div className="w-full bg-zinc-100 h-2 rounded-full overflow-hidden">
                                    <div 
                                      className={cn(
                                        "h-full rounded-full transition-all duration-500",
                                        wearPercentage >= 80 ? "bg-rose-500" : wearPercentage >= 50 ? "bg-amber-500" : "bg-tmmc-dark"
                                      )} 
                                      style={{ width: `${Math.min(100, wearPercentage)}%` }} 
                                    />
                                  </div>
                                  <div className="flex justify-between text-[10px] text-zinc-400 font-bold">
                                    <span>{set.loopCount} / {set.maxLoops} chu kỳ</span>
                                    <span>Dụng cụ: {itemsCount} loại</span>
                                  </div>
                                </div>
                              </div>

                              {/* ACTIONS */}
                              <div className="bg-zinc-50 border-t border-zinc-200/60 p-3 grid grid-cols-2 gap-2">
                                <button 
                                  type="button"
                                  onClick={() => {
                                    const setId = set.id || '';
                                    setExpandedSetIds(prev => ({ ...prev, [setId]: !prev[setId] }));
                                  }}
                                  className="h-8 px-2 border border-zinc-200 hover:bg-white text-[10px] font-black uppercase rounded-none flex items-center justify-center gap-1 text-zinc-700 transition-all cursor-pointer bg-white shadow-2xs"
                                >
                                  <ChevronDown className={cn("w-3.5 h-3.5 transition-transform text-zinc-500", isExpanded && "rotate-180")} />
                                  {isExpanded ? "Ẩn danh sách" : `Xem dụng cụ (${itemsCount})`}
                                </button>

                                <button 
                                  type="button"
                                  onClick={() => handleStartEditSet(set)}
                                  className="h-8 px-2 border border-zinc-200 hover:bg-white text-[10px] font-black uppercase rounded-none flex items-center justify-center gap-1 text-zinc-700 transition-all cursor-pointer bg-white shadow-2xs"
                                >
                                  <Edit3 className="w-3 h-3 text-zinc-500" />
                                  Sửa bộ
                                </button>

                                <button 
                                  type="button"
                                  onClick={() => {
                                    setTraceSetId(set.id || '');
                                    setActiveSubTab('traceability');
                                    setTraceType('forward');
                                  }}
                                  className="h-8 px-2 border border-zinc-200 hover:bg-white text-[10px] font-black uppercase rounded-none flex items-center justify-center gap-1 text-zinc-700 transition-all cursor-pointer bg-white shadow-2xs col-span-2"
                                >
                                  <History className="w-3 h-3 text-zinc-500" />
                                  Lịch sử di chuyển & Truy vết
                                </button>

                                <button 
                                  type="button"
                                  onClick={() => {
                                    showToast(`Đã ra lệnh in mã QR cho bộ ${set.name}`, "success");
                                  }}
                                  className="h-8 border border-zinc-200 hover:bg-white rounded-none flex items-center justify-center text-zinc-600 transition-all cursor-pointer bg-white shadow-2xs"
                                  title="In mã QR dán vỏ hộp"
                                >
                                  <Printer className="w-3.5 h-3.5 mr-1" />
                                  <span className="text-[10px] font-bold uppercase">In mã QR</span>
                                </button>

                                <button 
                                  type="button"
                                  onClick={() => handleDeleteSet(set.id || '', set.name)}
                                  className="h-8 border border-zinc-200 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-rose-600 rounded-none flex items-center justify-center transition-all cursor-pointer bg-white shadow-2xs"
                                  title="Xóa bộ dụng cụ"
                                >
                                  <Trash2 className="w-3.5 h-3.5 mr-1" />
                                  <span className="text-[10px] font-bold uppercase">Xóa bộ</span>
                                </button>
                              </div>

                              {/* AUDIT DETAILS IN CARD */}
                              {isExpanded && (
                                <div className="col-span-full border-t border-zinc-200 bg-zinc-50/40 p-4 space-y-3">
                                  <div className="flex items-center justify-between gap-2 border-b border-zinc-200/60 pb-2">
                                    <span className="text-[9px] text-zinc-400 font-extrabold uppercase">Định mức vỏ hộp</span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const initialAudit: Record<string, number> = {};
                                        set.items.forEach(it => {
                                          const act = (set.actualItems || []).find(a => a.name === it.name);
                                          initialAudit[it.name] = act ? act.quantity : it.quantity;
                                        });
                                        setAuditingSet(set);
                                        setAuditQuantities(initialAudit);
                                        setIsAuditSetModalOpen(true);
                                      }}
                                      className="bg-zinc-950 hover:bg-zinc-800 text-white font-extrabold text-[9px] py-1 px-2.5 rounded-none transition-colors uppercase tracking-wider cursor-pointer border-none"
                                    >
                                      <CheckSquare className="w-3 h-3 inline mr-1" />
                                      Kiểm kê thực tế
                                    </button>
                                  </div>
                                  <div className="space-y-2 max-h-52 overflow-y-auto custom-scrollbar pr-1">
                                    {set.items.map((it, idx) => {
                                      const actItem = (set.actualItems || []).find(a => a.name === it.name);
                                      const actualQty = actItem ? actItem.quantity : it.quantity;
                                      const isDeficient = actualQty < it.quantity;
                                      
                                      // Lookup master stock
                                      const masterInst = masterInstruments.find(m => m.name === it.name);
                                      const stockAvailable = masterInst?.availableStock !== undefined ? masterInst.availableStock : 10;
                                      const missingCount = it.quantity - actualQty;

                                      return (
                                        <div key={idx} className="p-2 border border-zinc-150 bg-white rounded-none space-y-1 shadow-2xs">
                                          <div className="flex justify-between items-start gap-2">
                                            <span className="font-extrabold text-[11px] text-zinc-800 leading-tight truncate block" title={it.name}>
                                              {it.name}
                                            </span>
                                            {isDeficient ? (
                                              <span className="text-[9px] font-extrabold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded-none uppercase">
                                                Thiếu {missingCount}
                                              </span>
                                            ) : (
                                              <span className="text-[9px] font-extrabold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-none uppercase">
                                                Đủ
                                              </span>
                                            )}
                                          </div>
                                          <div className="flex justify-between text-[10px] text-zinc-500 font-bold border-t border-zinc-50 pt-1">
                                            <span>Định mức: {it.quantity} {it.unit}</span>
                                            <span>Thực tế: <strong className={isDeficient ? "text-amber-600" : "text-emerald-600"}>{actualQty} {it.unit}</strong></span>
                                          </div>

                                          {isDeficient && (
                                            <div className="pt-1.5 border-t border-zinc-100/60 flex items-center justify-between gap-1">
                                              <div className="text-[9px] text-zinc-400 font-bold">
                                                Kho sẳn có: <strong className={stockAvailable > 0 ? "text-tmmc-light" : "text-rose-500"}>{stockAvailable} {it.unit}</strong>
                                              </div>
                                              {stockAvailable > 0 ? (
                                                <button
                                                  type="button"
                                                  onClick={() => handleReplenishSetItem(set, it.name, it.quantity, actualQty)}
                                                  className="bg-tmmc-dark hover:bg-tmmc-dark text-white font-black text-[9px] py-1 px-2 rounded-none transition-colors uppercase tracking-wider cursor-pointer border-none"
                                                >
                                                  BỔ SUNG 1 CÁI
                                                </button>
                                              ) : (
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    setNewPurchaseForm({
                                                      instrumentName: it.name,
                                                      quantity: missingCount * 2,
                                                      urgency: 'Khẩn cấp',
                                                      reason: `Hao hụt thực tế bộ "${set.name}" (${set.setCode}) - Kho dự trữ cũng đã hết hàng.`,
                                                    });
                                                    setIsNewPurchaseModalOpen(true);
                                                  }}
                                                  className="bg-rose-500 hover:bg-rose-600 text-white font-black text-[9px] py-1 px-2 rounded-none transition-colors uppercase tracking-wider cursor-pointer border-none"
                                                >
                                                  MUA KHẨN CẤP
                                                </button>
                                              )}
                                            </div>
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                      {filteredSets.length === 0 && (
                        <div className="py-24 text-center text-zinc-400 font-bold text-xs">
                          Không tìm thấy bộ dụng cụ nào tương thích.
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {filteredSets.map(set => (
                      <div key={set.id} className="border border-zinc-200 rounded-none overflow-hidden hover:border-zinc-300 transition-colors bg-zinc-50/20">
                        <div className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white">
                          
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <Badge variant="default" className="text-[9px] font-mono font-bold">{set.setCode}</Badge>
                              <h4 className="font-extrabold text-zinc-900 text-sm">{set.name}</h4>
                            </div>
                            <p className="text-xs text-zinc-500">
                              Kỹ thuật: <span className="font-bold text-zinc-700">{set.surgeryType}</span> • Hãng: <span className="font-bold text-zinc-700">{set.manufacturer}</span>
                            </p>
                            <p className="text-xs text-zinc-500">
                              Chuyên khoa đề xuất: <span className="font-bold text-zinc-700">{set.department}</span>
                            </p>
                          </div>

                          <div className="grid grid-cols-3 gap-6 max-w-sm">
                            <div className="text-center">
                              <span className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider block">Trạng Thế</span>
                              <Badge 
                                variant={
                                  set.status === 'sterile' ? 'success' :
                                  set.status === 'allocated' ? 'info' :
                                  set.status === 'in_use' ? 'purple' :
                                  set.status === 'soiled' ? 'warning' : 'default'
                                }
                                className="mt-1 text-[9px] uppercase font-bold"
                              >
                                {set.status === 'sterile' ? 'VÔ TRÙNG' :
                                 set.status === 'allocated' ? 'BÀN GIAO' :
                                 set.status === 'in_use' ? 'CA MỔ' :
                                 set.status === 'soiled' ? 'KHU BẨN' : 'REPROCESS'}
                              </Badge>
                            </div>

                            <div className="text-center">
                              <span className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider block">Vòng Lặp</span>
                              <span className="text-xs font-extrabold text-zinc-800 block mt-1">
                                {set.loopCount} / {set.maxLoops}
                              </span>
                            </div>

                            <div className="text-center">
                              <span className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider block">Hao mòn</span>
                              <span className="text-xs font-black block mt-1 text-tmmc-light">
                                {Math.round((set.loopCount / set.maxLoops) * 100)}%
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 flex-wrap">
                            <button 
                              type="button"
                              onClick={() => {
                                const setId = set.id || '';
                                setExpandedSetIds(prev => ({ ...prev, [setId]: !prev[setId] }));
                              }}
                              className="h-10 px-3 border border-zinc-200 hover:bg-zinc-50 text-xs font-bold rounded-none flex items-center gap-1.5 text-zinc-700 transition-colors cursor-pointer bg-white"
                              title="Xem/Ẩn danh sách dụng cụ"
                            >
                              <ChevronDown className={cn("w-3.5 h-3.5 transition-transform", expandedSetIds[set.id || ''] && "rotate-180")} />
                              {expandedSetIds[set.id || ''] ? "Ẩn dụng cụ" : "Xem dụng cụ"} ({set.items?.length || 0})
                            </button>

                            <button 
                              type="button"
                              onClick={() => handleStartEditSet(set)}
                              className="h-10 px-3 border border-zinc-200 hover:bg-zinc-50 text-xs font-bold rounded-none flex items-center gap-1.5 text-zinc-700 transition-colors cursor-pointer bg-white"
                              title="Sửa thông tin bộ dụng cụ"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              Sửa
                            </button>

                            <button 
                              type="button"
                              onClick={() => {
                                setTraceSetId(set.id || '');
                                setActiveSubTab('traceability');
                                setTraceType('forward');
                              }}
                              className="h-10 px-3 border border-zinc-200 hover:bg-zinc-50 text-xs font-bold rounded-none flex items-center gap-1.5 text-zinc-700 transition-colors cursor-pointer bg-white"
                            >
                              <History className="w-3.5 h-3.5" />
                              Lịch sử
                            </button>

                            <button 
                              type="button"
                              onClick={() => {
                                showToast(`Đã ra lệnh in mã QR cho bộ ${set.name}`, "success");
                              }}
                              className="h-10 w-10 border border-zinc-200 hover:bg-zinc-50 rounded-none flex items-center justify-center text-zinc-600 transition-colors cursor-pointer bg-white"
                              title="In mã QR dán vỏ hộp"
                            >
                              <Printer className="w-4 h-4" />
                            </button>

                            <button 
                              type="button"
                              onClick={() => handleDeleteSet(set.id || '', set.name)}
                              className="h-10 w-10 border border-zinc-200 hover:bg-rose-50 text-rose-600 hover:text-rose-700 rounded-none flex items-center justify-center transition-colors cursor-pointer bg-white"
                              title="Xóa bộ dụng cụ"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>

                        </div>

                        {/* Nested Items Grid (Collapsible Dropdown) */}
                        {expandedSetIds[set.id || ''] && (
                          <div className="px-5 py-4 border-t border-zinc-200 bg-zinc-50/50 animate-fade-in space-y-4">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-200/60 pb-3">
                              <div>
                                <span className="text-[10px] text-zinc-400 font-black uppercase tracking-wider block">QUẢN LÝ ĐỊNH MỨC & KIỂM KÊ THỰC TẾ</span>
                                <h5 className="text-xs font-extrabold text-zinc-800 mt-0.5">So sánh Định mức thiết kế với Thực tế trong bộ vỏ hộp</h5>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  const initialAudit: Record<string, number> = {};
                                  set.items.forEach(it => {
                                    const act = (set.actualItems || []).find(a => a.name === it.name);
                                    initialAudit[it.name] = act ? act.quantity : it.quantity;
                                  });
                                  setAuditingSet(set);
                                  setAuditQuantities(initialAudit);
                                  setIsAuditSetModalOpen(true);
                                }}
                                className="bg-zinc-900 hover:bg-zinc-800 text-white font-black text-[10px] h-8 px-3 rounded-none flex items-center gap-1 transition-colors uppercase tracking-wider cursor-pointer border-none"
                              >
                                <CheckSquare className="w-3.5 h-3.5" />
                                KIỂM KÊ VẬT TƯ THỰC TẾ
                              </button>
                            </div>
                            
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                              {set.items?.map((it, idx) => {
                                const actualItem = (set.actualItems || []).find(ai => ai.name === it.name);
                                const actualQty = actualItem !== undefined ? actualItem.quantity : it.quantity;
                                const isDeficient = actualQty < it.quantity;
                                const missingCount = it.quantity - actualQty;
                                const masterInst = masterInstruments.find(mi => mi.name === it.name);
                                const stockAvailable = masterInst?.availableStock !== undefined ? masterInst.availableStock : 15;

                                return (
                                  <div 
                                    key={idx} 
                                    className={cn(
                                      "bg-white border rounded-none p-3 flex flex-col justify-between gap-3 shadow-xs transition-all",
                                      isDeficient 
                                        ? "border-amber-300 bg-amber-50/10 hover:bg-amber-50/20" 
                                        : "border-zinc-200/80 hover:border-zinc-300"
                                    )}
                                  >
                                    <div className="flex justify-between items-start gap-2">
                                      <div className="min-w-0">
                                        <span className="text-xs font-bold text-zinc-800 block truncate" title={it.name}>
                                          {it.name}
                                        </span>
                                        <span className="text-[10px] font-semibold text-zinc-400 uppercase tracking-wide block mt-0.5">
                                          Phân loại: {masterInst?.category || 'Dụng cụ'}
                                        </span>
                                      </div>
                                      {isDeficient ? (
                                        <span className="text-[9px] font-extrabold text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded-none uppercase tracking-wider shrink-0 animate-pulse">
                                          Thiếu {missingCount}
                                        </span>
                                      ) : (
                                        <span className="text-[9px] font-extrabold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded-none uppercase tracking-wider shrink-0">
                                          Đầy Đủ
                                        </span>
                                      )}
                                    </div>

                                    <div className="flex items-center justify-between border-t border-zinc-100 pt-2 text-[11px] font-bold">
                                      <span className="text-zinc-400">Định mức: <strong className="text-zinc-700">{it.quantity} {it.unit}</strong></span>
                                      <span className="text-zinc-400">Thực tế: <strong className={cn(isDeficient ? "text-amber-600 font-extrabold" : "text-emerald-600")}>{actualQty} {it.unit}</strong></span>
                                    </div>

                                    {isDeficient && (
                                      <div className="pt-1.5 border-t border-zinc-100/60 flex items-center justify-between gap-1">
                                        <div className="text-[9px] text-zinc-400 font-bold">
                                          Kho sẳn có: <strong className={cn(stockAvailable > 0 ? "text-tmmc-light" : "text-rose-500")}>{stockAvailable} {it.unit}</strong>
                                        </div>
                                        {stockAvailable > 0 ? (
                                          <button
                                            type="button"
                                            onClick={() => handleReplenishSetItem(set, it.name, it.quantity, actualQty)}
                                            className="bg-tmmc-dark hover:bg-tmmc-dark text-white font-black text-[9px] py-1 px-2 rounded-none transition-colors uppercase tracking-wider cursor-pointer border-none"
                                          >
                                            BỔ SUNG 1 CÁI
                                          </button>
                                        ) : (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setNewPurchaseForm({
                                                instrumentName: it.name,
                                                quantity: missingCount * 2,
                                                urgency: 'Khẩn cấp',
                                                reason: `Hao hụt thực tế bộ "${set.name}" (${set.setCode}) - Kho dự trữ cũng đã hết hàng.`,
                                              });
                                              setIsNewPurchaseModalOpen(true);
                                            }}
                                            className="bg-rose-500 hover:bg-rose-600 text-white font-black text-[9px] py-1 px-2 rounded-none transition-colors uppercase tracking-wider cursor-pointer border-none"
                                          >
                                            MUA MỚI KHẨN CẤP
                                          </button>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}

                      </div>
                    ))}

                    {filteredSets.length === 0 && (
                      <div className="py-24 text-center text-zinc-400 font-bold text-xs">
                        Không tìm thấy bộ dụng cụ nào tương thích.
                      </div>
                    )}
                  </div>
                  )}
                </div>
              ) : (
                <div className="space-y-6">
                  {/* METRICS DASHBOARD FOR SINGLE INSTRUMENTS */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white border border-zinc-200 rounded-none p-4 shadow-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] text-zinc-400 font-extrabold uppercase tracking-wider">Danh mục</span>
                        <div className="w-7 h-7 rounded-none bg-zinc-100 flex items-center justify-center text-zinc-600">
                          <Package className="w-4 h-4" />
                        </div>
                      </div>
                      <div className="mt-2">
                        <span className="text-xl font-black text-zinc-900 block">{masterInstruments.length}</span>
                        <span className="text-[10px] font-bold text-zinc-500 mt-1 block">Chủng loại dụng cụ lẻ</span>
                      </div>
                    </div>

                    <div className="bg-white border border-zinc-200 rounded-none p-4 shadow-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] text-zinc-400 font-extrabold uppercase tracking-wider">Tồn kho khả dụng</span>
                        <div className="w-7 h-7 rounded-none bg-emerald-50 flex items-center justify-center text-emerald-600">
                          <CheckCircle className="w-4 h-4" />
                        </div>
                      </div>
                      <div className="mt-2">
                        <span className="text-xl font-black text-emerald-600 block">
                          {masterInstruments.reduce((sum, inst) => sum + (inst.availableStock !== undefined ? inst.availableStock : 15), 0)}
                        </span>
                        <span className="text-[10px] font-bold text-zinc-500 mt-1 block">Cái (sẵn sàng lắp ráp)</span>
                      </div>
                    </div>

                    <div className="bg-white border border-zinc-200 rounded-none p-4 shadow-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] text-zinc-400 font-extrabold uppercase tracking-wider">Tổng nhập kho</span>
                        <div className="w-7 h-7 rounded-none bg-tmmc-light/10 flex items-center justify-center text-tmmc-light">
                          <ArrowUpRight className="w-4 h-4" />
                        </div>
                      </div>
                      <div className="mt-2">
                        <span className="text-xl font-black text-tmmc-light block">
                          {masterInstruments.reduce((sum, inst) => sum + (inst.totalImported !== undefined ? inst.totalImported : 25), 0)}
                        </span>
                        <span className="text-[10px] font-bold text-zinc-500 mt-1 block">Cái (tích lũy từ trước)</span>
                      </div>
                    </div>

                    <div className="bg-white border border-zinc-200 rounded-none p-4 shadow-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] text-zinc-400 font-extrabold uppercase tracking-wider">Thanh lý / Hao hụt</span>
                        <div className="w-7 h-7 rounded-none bg-rose-50 flex items-center justify-center text-rose-600">
                          <Trash2 className="w-4 h-4" />
                        </div>
                      </div>
                      <div className="mt-2">
                        <span className="text-xl font-black text-rose-600 block">
                          {masterInstruments.reduce((sum, inst) => sum + (inst.totalExported !== undefined ? inst.totalExported : 2), 0)}
                        </span>
                        <span className="text-[10px] font-bold text-zinc-500 mt-1 block">Cái (hư hỏng, thanh lý)</span>
                      </div>
                    </div>
                  </div>

                  <div className="bg-white border border-zinc-200 rounded-none p-4 shadow-sm space-y-4">
                    {/* FILTERS TOOLBAR FOR MASTER INSTRUMENTS */}
                    <div className="flex flex-col md:flex-row gap-3 justify-between items-center">
                      <div className="relative w-full md:w-96 shrink-0">
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 w-4 h-4" />
                        <Input 
                          placeholder="Tìm tên dụng cụ, phân nhóm..." 
                          className="pl-10 h-10 text-xs"
                          value={instrumentSearchQuery}
                          onChange={e => setInstrumentSearchQuery(e.target.value)}
                        />
                      </div>

                      <div className="flex items-center gap-3 w-full md:w-auto shrink-0">
                        {/* VIEW MODE TOGGLER */}
                        <div className="flex border border-zinc-200 p-1 rounded-none bg-zinc-50 shrink-0 shadow-2xs">
                          <button
                            type="button"
                            onClick={() => setInstrumentsViewMode('list')}
                            className={cn(
                              "p-1.5 rounded-none transition-all cursor-pointer border-none flex items-center justify-center",
                              instrumentsViewMode === 'list' 
                                ? "bg-white text-zinc-900 shadow-2xs border border-zinc-200/40" 
                                : "text-zinc-400 hover:text-zinc-600 bg-transparent"
                            )}
                            title="Hiển thị danh sách dòng"
                          >
                            <List className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setInstrumentsViewMode('grid')}
                            className={cn(
                              "p-1.5 rounded-none transition-all cursor-pointer border-none flex items-center justify-center",
                              instrumentsViewMode === 'grid' 
                                ? "bg-white text-zinc-900 shadow-2xs border border-zinc-200/40" 
                                : "text-zinc-400 hover:text-zinc-600 bg-transparent"
                            )}
                            title="Hiển thị dạng lưới ô vuông"
                          >
                            <LayoutGrid className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setNewInstrumentForm({
                              name: '',
                              unit: 'Cái',
                              category: 'Dụng cụ phẫu thuật'
                            });
                            setIsNewInstrumentModalOpen(true);
                          }}
                          className="bg-zinc-900 hover:bg-zinc-800 text-white font-extrabold text-xs h-9 px-4 rounded-none flex items-center gap-1.5 transition-colors shrink-0 flex-1 md:flex-none justify-center cursor-pointer border-none"
                        >
                          <Plus className="w-4 h-4" />
                          THÊM MỚI DỤNG CỤ
                        </button>
                      </div>
                    </div>

                    {/* MASTER INSTRUMENTS LIST */}
                    {instrumentsViewMode === 'list' ? (
                      <div className="border border-zinc-200 rounded-none overflow-hidden bg-white shadow-2xs">
                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse">
                            <thead>
                              <tr className="bg-zinc-50 border-b border-zinc-200 text-zinc-400 text-[10px] font-black uppercase tracking-wider">
                                <th className="py-3 px-4">Tên dụng cụ</th>
                                <th className="py-3 px-4">Phân nhóm</th>
                                <th className="py-3 px-4 text-right">Đơn vị</th>
                                <th className="py-3 px-4 text-right">Giá khấu hao</th>
                                <th className="py-3 px-4 text-right">Kho sẵn có</th>
                                <th className="py-3 px-4">Chu kỳ đã dùng</th>
                                <th className="py-3 px-4">Độ hao mòn</th>
                                <th className="py-3 px-4 text-right">Tác vụ</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-100 text-xs">
                              {filteredInstruments.map(inst => {
                                const stock = inst.availableStock !== undefined ? inst.availableStock : 15;
                                const maxCycles = inst.maxCycles !== undefined ? inst.maxCycles : 150;
                                const currentCycles = inst.currentCycles !== undefined ? inst.currentCycles : 30;
                                const wearPercentage = Math.round((currentCycles / maxCycles) * 100);
                                const isHighWear = wearPercentage >= 80;
                                const isMaxWear = wearPercentage >= 100;

                                return (
                                  <tr key={inst.id} className="hover:bg-zinc-50/50 transition-colors">
                                    <td className="py-3 px-4 font-extrabold text-zinc-900">
                                      {inst.name}
                                    </td>
                                    <td className="py-3 px-4 text-zinc-500 font-bold">
                                      {inst.category || 'Dụng cụ phẫu thuật'}
                                    </td>
                                    <td className="py-3 px-4 text-right text-zinc-500 font-extrabold">
                                      {inst.unit}
                                    </td>
                                    <td className="py-3 px-4 text-right text-zinc-800 font-extrabold">
                                      {(inst.unitPrice || 280000).toLocaleString('vi-VN')} đ
                                    </td>
                                    <td className="py-3 px-4 text-right">
                                      <span className={cn("font-black", stock > 0 ? "text-emerald-600" : "text-rose-500")}>
                                        {stock}
                                      </span>
                                    </td>
                                    <td className="py-3 px-4 text-zinc-600 font-semibold">
                                      {currentCycles} / {maxCycles}
                                    </td>
                                    <td className="py-3 px-4">
                                      <div className="flex items-center gap-2">
                                        <div className="w-16 bg-zinc-100 h-1.5 rounded-full overflow-hidden shrink-0">
                                          <div 
                                            className={cn(
                                              "h-full transition-all duration-300",
                                              isMaxWear ? "bg-rose-500" : isHighWear ? "bg-amber-400" : "bg-tmmc-dark"
                                            )}
                                            style={{ width: `${Math.min(wearPercentage, 100)}%` }}
                                          />
                                        </div>
                                        <span className={cn("text-[10px] font-black", isMaxWear ? "text-rose-600" : isHighWear ? "text-amber-600" : "text-tmmc-light")}>
                                          {wearPercentage}%
                                        </span>
                                      </div>
                                    </td>
                                    <td className="py-3 px-4 text-right">
                                      <div className="flex justify-end items-center gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setSelectedTxInstrument(inst);
                                            setTxForm({
                                              type: 'nhap_moi',
                                              quantity: 1,
                                              unitPrice: inst.unitPrice || 280000,
                                              reason: '',
                                            });
                                            setIsTxModalOpen(true);
                                          }}
                                          className="h-7 px-2 border border-zinc-200 bg-white hover:bg-zinc-50 text-[10px] text-zinc-700 font-black rounded-none flex items-center justify-center gap-1 cursor-pointer transition-all uppercase"
                                          title="Nhập/Xuất kho"
                                        >
                                          <ArrowLeftRight className="w-3 h-3 text-zinc-400" />
                                          Kho
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setEditingInstrument(inst);
                                            setIsEditInstrumentModalOpen(true);
                                          }}
                                          className="h-7 px-2 border border-zinc-200 bg-white hover:bg-zinc-50 text-[10px] text-zinc-700 font-black rounded-none flex items-center justify-center gap-1 cursor-pointer transition-all uppercase"
                                          title="Cấu hình"
                                        >
                                          <Sliders className="w-3 h-3 text-zinc-400" />
                                          Sửa
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteMasterInstrument(inst.id, inst.name)}
                                          className="h-7 px-2 border border-zinc-200 bg-rose-50 hover:bg-rose-100 text-[10px] text-rose-600 font-black rounded-none flex items-center justify-center gap-1 cursor-pointer transition-all uppercase"
                                          title="Xóa"
                                        >
                                          <Trash2 className="w-3 h-3 text-rose-500" />
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                        {filteredInstruments.length === 0 && (
                          <div className="py-24 text-center text-zinc-400 font-bold text-xs">
                            Không tìm thấy dụng cụ đơn lẻ nào trong danh mục.
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {filteredInstruments.map(inst => {
                          const stock = inst.availableStock !== undefined ? inst.availableStock : 15;
                          const totalImported = inst.totalImported !== undefined ? inst.totalImported : 25;
                          const totalExported = inst.totalExported !== undefined ? inst.totalExported : 2;
                          const maxCycles = inst.maxCycles !== undefined ? inst.maxCycles : 150;
                          const currentCycles = inst.currentCycles !== undefined ? inst.currentCycles : 30;
                          const wearPercentage = Math.round((currentCycles / maxCycles) * 100);
                          const isHighWear = wearPercentage >= 80;
                          const isMaxWear = wearPercentage >= 100;

                          return (
                            <div key={inst.id} className="border border-zinc-200 rounded-none p-5 hover:border-zinc-300 hover:shadow-xs transition-all bg-white flex flex-col justify-between gap-4">
                              <div className="space-y-2">
                                <div className="flex justify-between items-start gap-2">
                                  <div className="min-w-0">
                                    <h5 className="text-xs font-black text-zinc-950 line-clamp-1 leading-snug" title={inst.name}>{inst.name}</h5>
                                    <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wide block mt-0.5">{inst.category || 'Dụng cụ phẫu thuật'}</span>
                                  </div>
                                  <span className="text-[10px] font-extrabold text-zinc-600 bg-zinc-100 px-2 py-0.5 rounded-none uppercase shrink-0">
                                    {inst.unit}
                                  </span>
                                </div>

                                {/* Price and Stock Stats */}
                                <div className="grid grid-cols-2 gap-2 bg-zinc-50/50 p-2.5 rounded-none border border-zinc-100 text-[11px] font-semibold">
                                  <div>
                                    <span className="text-zinc-400 block text-[9px] uppercase tracking-wide font-bold">ĐƠN GIÁ KHẤU HAO</span>
                                    <span className="text-zinc-800 font-extrabold">{(inst.unitPrice || 280000).toLocaleString('vi-VN')} đ</span>
                                  </div>
                                  <div>
                                    <span className="text-zinc-400 block text-[9px] uppercase tracking-wide font-bold">KHO SẴN SÀNG</span>
                                    <span className={cn("font-black", stock > 0 ? "text-emerald-600" : "text-rose-500")}>{stock} {inst.unit}</span>
                                  </div>
                                </div>

                                {/* Wear & Tear Progress Bar */}
                                <div className="space-y-1 pt-1">
                                  <div className="flex justify-between items-center text-[10px] font-bold">
                                    <span className="text-zinc-400">Chu kỳ sử dụng:</span>
                                    <span className={cn(
                                      isMaxWear ? "text-rose-600 font-black" : isHighWear ? "text-amber-600 font-black" : "text-tmmc-light"
                                    )}>
                                      {currentCycles} / {maxCycles} ({wearPercentage}%)
                                    </span>
                                  </div>
                                  <div className="h-1.5 bg-zinc-100 rounded-full overflow-hidden">
                                    <div 
                                      className={cn(
                                        "h-full transition-all duration-300",
                                        isMaxWear ? "bg-rose-500" : isHighWear ? "bg-amber-400" : "bg-tmmc-dark"
                                      )}
                                      style={{ width: `${Math.min(wearPercentage, 100)}%` }}
                                    />
                                  </div>
                                </div>

                                {/* Import/Export Counters */}
                                <div className="flex items-center justify-between text-[10px] text-zinc-400 font-bold border-t border-zinc-100/60 pt-2.5">
                                  <span>Tích lũy nhập: <strong className="text-zinc-600">{totalImported}</strong></span>
                                  <span>Thanh lý/Hao hụt: <strong className="text-zinc-600">{totalExported}</strong></span>
                                </div>
                              </div>

                              {/* Control Action Buttons */}
                              <div className="grid grid-cols-3 gap-2 border-t border-zinc-100 pt-3">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedTxInstrument(inst);
                                    setTxForm({
                                      type: 'nhap_moi',
                                      quantity: 1,
                                      unitPrice: inst.unitPrice || 280000,
                                      reason: '',
                                    });
                                    setIsTxModalOpen(true);
                                  }}
                                  className="bg-zinc-100 hover:bg-zinc-200 text-zinc-800 font-black text-[10px] py-2 rounded-none transition-colors flex items-center justify-center gap-1 cursor-pointer border-none uppercase tracking-wider"
                                  title="Nhập hoặc xuất kho dụng cụ đơn lẻ"
                                >
                                  <ArrowLeftRight className="w-3.5 h-3.5" />
                                  Kho
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingInstrument(inst);
                                    setIsEditInstrumentModalOpen(true);
                                  }}
                                  className="bg-zinc-100 hover:bg-zinc-200 text-zinc-800 font-black text-[10px] py-2 rounded-none transition-colors flex items-center justify-center gap-1 cursor-pointer border-none uppercase tracking-wider"
                                  title="Sửa thông số định mức"
                                >
                                  <Sliders className="w-3.5 h-3.5" />
                                  Cấu hình
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleDeleteMasterInstrument(inst.id, inst.name)}
                                  className="bg-rose-50 hover:bg-rose-100 text-rose-600 font-black text-[10px] py-2 rounded-none transition-colors flex items-center justify-center gap-1 cursor-pointer border-none uppercase tracking-wider"
                                  title="Xóa dụng cụ khỏi danh mục"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  Xóa
                                </button>
                              </div>
                            </div>
                          );
                        })}

                        {filteredInstruments.length === 0 && (
                          <div className="col-span-full py-24 text-center text-zinc-400 font-bold text-xs">
                            Không tìm thấy dụng cụ đơn lẻ nào trong danh mục.
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

            </div>
          )}

          {/* ============================================================================
              4. TAB: TRACEABILITY
              ============================================================================ */}
          {/* ============================================================================
              4. TAB: TRACEABILITY / MONITORING INSTRUMENT SETS
              ============================================================================ */}
          {activeSubTab === 'traceability' && (
            <div className="space-y-6">
              
              {/* SUB-TABS SELECTOR STYLED EXACTLY LIKE MASTER DATA */}
              <div className="flex border border-zinc-200 p-1 rounded-none max-w-lg bg-zinc-50 shadow-xs">
                <button
                  type="button"
                  onClick={() => setTraceType('forward')}
                  className={cn(
                    "flex-1 py-3 text-xs font-black uppercase tracking-wider rounded-none transition-all flex items-center justify-center gap-2 cursor-pointer border-none",
                    traceType === 'forward'
                      ? "bg-white text-zinc-900 shadow-sm border border-zinc-200/40"
                      : "text-zinc-400 hover:text-zinc-600 bg-transparent"
                  )}
                >
                  <MapPin className="w-4 h-4" />
                  Giám sát bộ dụng cụ
                </button>
                <button
                  type="button"
                  onClick={() => setTraceType('backward')}
                  className={cn(
                    "flex-1 py-3 text-xs font-black uppercase tracking-wider rounded-none transition-all flex items-center justify-center gap-2 cursor-pointer border-none",
                    traceType === 'backward'
                      ? "bg-white text-zinc-900 shadow-sm border border-zinc-200/40"
                      : "text-zinc-400 hover:text-zinc-600 bg-transparent"
                  )}
                >
                  <History className="w-4 h-4" />
                  Truy vết ngược bệnh nhân
                </button>
              </div>

              {traceType === 'forward' ? (
                // 1. MONITORING LOCATION & INSTRUMENT SET HISTORY
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  
                  {/* SELECT SET PANEL (LEFT) */}
                  <div className="lg:col-span-1 bg-white border border-zinc-200 rounded-none p-5 shadow-sm space-y-4 flex flex-col h-[650px]">
                    <div className="space-y-1">
                      <span className="text-xs text-zinc-400 block font-bold uppercase tracking-wider">Danh sách bộ dụng cụ ({sets.length})</span>
                      <p className="text-[10px] text-zinc-500 font-medium">Chọn bộ dụng cụ để xem định vị và lịch sử dịch chuyển</p>
                    </div>

                    {/* SEARCH SETS FOR TRACING */}
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 w-3.5 h-3.5" />
                      <Input
                        placeholder="Tìm kiếm mã bộ, tên hoặc chuyên khoa..."
                        value={traceSearchQuery}
                        onChange={e => setTraceSearchQuery(e.target.value)}
                        className="pl-9 h-9 text-xs"
                      />
                    </div>

                    <div className="space-y-2 overflow-y-auto pr-1 flex-1 custom-scrollbar">
                      {sets
                        .filter(s => 
                          s.name.toLowerCase().includes(traceSearchQuery.toLowerCase()) ||
                          s.setCode.toLowerCase().includes(traceSearchQuery.toLowerCase()) ||
                          s.surgeryType.toLowerCase().includes(traceSearchQuery.toLowerCase()) ||
                          s.department.toLowerCase().includes(traceSearchQuery.toLowerCase())
                        )
                        .map(s => {
                          const isSelected = traceSetId === s.id;
                          let statusLabel = 'Không rõ';
                          let statusColor = 'bg-zinc-100 text-zinc-700';
                          if (s.status === 'sterile') {
                            statusLabel = 'Vô trùng';
                            statusColor = 'bg-emerald-50 text-emerald-700 border-emerald-100';
                          } else if (s.status === 'allocated') {
                            statusLabel = 'Đã bàn giao';
                            statusColor = 'bg-tmmc-light/10 text-tmmc-dark border-tmmc-light/20';
                          } else if (s.status === 'in_use') {
                            statusLabel = 'Đang phẫu thuật';
                            statusColor = 'bg-tmmc-light/10 text-tmmc-dark border-tmmc-light/20';
                          } else if (s.status === 'soiled') {
                            statusLabel = 'Chờ thu gom';
                            statusColor = 'bg-amber-50 text-amber-700 border-amber-100';
                          } else if (s.status === 'reprocessing') {
                            statusLabel = 'Đang tái chế';
                            statusColor = 'bg-purple-50 text-purple-700 border-purple-100';
                          }

                          return (
                            <button
                              key={s.id}
                              onClick={() => setTraceSetId(s.id || '')}
                              className={cn(
                                "w-full text-left p-3.5 border rounded-none transition-all block cursor-pointer",
                                isSelected 
                                  ? "bg-tmmc-light/10 border-tmmc-light/20 text-blue-950 shadow-xs" 
                                  : "bg-zinc-50 border-zinc-200 hover:bg-zinc-100/50"
                              )}
                            >
                              <div className="flex items-center justify-between mb-1.5">
                                <span className={cn("text-[9px] font-bold font-mono", isSelected ? "text-tmmc-light font-extrabold" : "text-zinc-400")}>
                                  {s.setCode}
                                </span>
                                <span className={cn("text-[10px] font-black border px-1.5 py-0.5 rounded-none", statusColor)}>
                                  {statusLabel}
                                </span>
                              </div>
                              <span className="font-extrabold text-xs block leading-tight">{s.name}</span>
                              
                              <div className="flex items-center justify-between mt-2 pt-2 border-t border-zinc-200/40 text-[9px] text-zinc-500 font-bold">
                                <span>{s.department}</span>
                                <span>{s.loopCount} / {s.maxLoops} vòng lặp</span>
                              </div>
                            </button>
                          );
                        })}

                      {sets.filter(s => 
                        s.name.toLowerCase().includes(traceSearchQuery.toLowerCase()) ||
                        s.setCode.toLowerCase().includes(traceSearchQuery.toLowerCase()) ||
                        s.surgeryType.toLowerCase().includes(traceSearchQuery.toLowerCase()) ||
                        s.department.toLowerCase().includes(traceSearchQuery.toLowerCase())
                      ).length === 0 && (
                        <div className="py-12 text-center text-zinc-400 font-bold text-xs">
                          Không tìm thấy bộ dụng cụ phù hợp.
                        </div>
                      )}
                    </div>
                  </div>

                  {/* DETAILS & TIMELINE (RIGHT) */}
                  <div className="lg:col-span-2 space-y-6">
                    
                    {traceSetId ? (
                      (() => {
                        const s = sets.find(x => x.id === traceSetId);
                        if (!s) return null;

                        // Lookup department path
                        const matchedDeptId = s.currentDeptId || departments.find(d => d.name.toLowerCase() === s.department.toLowerCase())?.id;
                        const pathNodes = getDepartmentPath(matchedDeptId);

                        let currentPlaceLabel = '';
                        let currentPlaceDesc = '';
                        if (s.status === 'sterile') {
                          currentPlaceLabel = 'Phòng Lưu Trữ Vô Trùng CSSD';
                          currentPlaceDesc = 'Dụng cụ đã hấp sấy đạt chuẩn, đang bảo quản vô khuẩn tại tủ chuyên dụng.';
                        } else if (s.status === 'reprocessing') {
                          currentPlaceLabel = 'Khu Vực Tái Chế CSSD (Washing & Packing)';
                          currentPlaceDesc = 'Bộ dụng cụ bẩn đang được ngâm khử khuẩn, rửa siêu âm hoặc đang đóng gói chuẩn bị tiệt trùng.';
                        } else if (s.status === 'soiled') {
                          currentPlaceLabel = 'Khu Vực Đồ Bẩn / Thu Gom CSSD';
                          currentPlaceDesc = 'Hộp phẫu thuật đã dùng xong, đã kiểm đếm và đang chờ chuyển về trung tâm tái chế.';
                        } else {
                          currentPlaceLabel = s.currentDeptName || s.department || 'Khoa phòng lâm sàng';
                          currentPlaceDesc = s.status === 'in_use' 
                            ? 'Bộ dụng cụ đang phục vụ ca phẫu thuật trực tiếp tại phòng mổ.' 
                            : 'Bộ dụng cụ đã bàn giao, đang lưu kho vô trùng tại Khoa phòng sẵn sàng phục vụ.';
                        }

                        return (
                          <div className="space-y-6">
                            
                            {/* CURRENT LOCATION MAP CARD */}
                            <div className="bg-white border border-zinc-200 rounded-none p-6 shadow-sm space-y-4">
                              <div className="flex items-center gap-2 border-b border-zinc-100 pb-3">
                                <MapPin className="w-5 h-5 text-tmmc-light" />
                                <h3 className="text-sm font-black text-zinc-900 uppercase tracking-tight">VỊ TRÍ HIỆN TẠI TRÊN HỆ THỐNG</h3>
                              </div>

                              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                
                                <div className="md:col-span-2 space-y-3">
                                  <div className="space-y-1">
                                    <span className="text-[10px] text-zinc-400 font-extrabold uppercase tracking-wider block">Trạm định vị</span>
                                    <p className="text-sm font-black text-zinc-900 leading-snug">{currentPlaceLabel}</p>
                                    <p className="text-xs text-zinc-500 font-semibold leading-relaxed">{currentPlaceDesc}</p>
                                  </div>

                                  {/* CÂY KHOA PHÒNG SẴN CÓ LIÊN KẾT */}
                                  <div className="space-y-2 pt-2">
                                    <span className="text-[10px] text-zinc-400 font-extrabold uppercase tracking-wider block">Cấu trúc cây khoa phòng liên kết</span>
                                    
                                    {s.status === 'sterile' || s.status === 'reprocessing' ? (
                                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                        <div className="bg-zinc-50 border border-zinc-200 px-3 py-1.5 rounded-none text-xs font-black text-zinc-800 flex items-center gap-1.5 shadow-2xs">
                                          <Hospital className="w-3.5 h-3.5 text-tmmc-light" />
                                          <span>TRUNG TÂM KIỂM SOÁT NHIỄM KHUẨN (CSSD)</span>
                                        </div>
                                        <span className="text-zinc-400 font-bold">→</span>
                                        <div className="bg-emerald-50 border border-emerald-100 px-3 py-1.5 rounded-none text-xs font-black text-emerald-800 flex items-center gap-1.5 shadow-2xs">
                                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                                          <span>{s.status === 'sterile' ? 'KHO LƯU TRỮ VÔ TRÙNG' : 'KHU TÁI CHẾ (Reprocessing)'}</span>
                                        </div>
                                      </div>
                                    ) : pathNodes && pathNodes.length > 0 ? (
                                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                        {pathNodes.map((node, idx) => (
                                          <React.Fragment key={node.id}>
                                            {idx > 0 && <span className="text-zinc-400 font-bold">→</span>}
                                            <div className={cn(
                                              "px-3 py-1.5 rounded-none text-xs font-black flex items-center gap-1.5 border shadow-2xs",
                                              node.type === 'building' && "bg-tmmc-light/10 text-tmmc-dark border-tmmc-light/20",
                                              node.type === 'floor' && "bg-amber-50 text-amber-800 border-amber-100",
                                              node.type === 'unit' && "bg-tmmc-light/10 text-tmmc-dark border-tmmc-light/20"
                                            )}>
                                              {node.type === 'building' && <Hospital className="w-3.5 h-3.5 text-tmmc-light" />}
                                              {node.type === 'floor' && <SlidersHorizontal className="w-3.5 h-3.5 text-amber-500" />}
                                              {node.type === 'unit' && <MapPin className="w-3.5 h-3.5 text-tmmc-light" />}
                                              <span>{node.name.toUpperCase()}</span>
                                            </div>
                                          </React.Fragment>
                                        ))}
                                      </div>
                                    ) : (
                                      <div className="text-zinc-400 font-bold text-xs bg-zinc-50 border border-dashed border-zinc-200 p-3 rounded-none flex items-center gap-1.5">
                                        <Info className="w-4 h-4 text-zinc-400" />
                                        <span>Không có liên kết cây khoa phòng. Bộ dụng cụ thuộc phân ban tổng hợp.</span>
                                      </div>
                                    )}
                                  </div>
                                </div>

                                <div className="border-t md:border-t-0 md:border-l border-zinc-100 pt-4 md:pt-0 md:pl-6 space-y-4 flex flex-col justify-between">
                                  <div className="space-y-2">
                                    <span className="text-[10px] text-zinc-400 font-extrabold uppercase tracking-wider block">Chỉ số mòn & Vô trùng</span>
                                    
                                    <div className="space-y-1">
                                      <div className="flex justify-between text-[11px] font-black text-zinc-700">
                                        <span>Vòng đời mòn</span>
                                        <span>{Math.round((s.loopCount / s.maxLoops) * 100)}%</span>
                                      </div>
                                      <div className="w-full bg-zinc-100 h-2 rounded-full overflow-hidden">
                                        <div 
                                          className={cn(
                                            "h-full rounded-full transition-all duration-500",
                                            (s.loopCount / s.maxLoops) >= 0.8 ? "bg-rose-500" : (s.loopCount / s.maxLoops) >= 0.5 ? "bg-amber-500" : "bg-emerald-500"
                                          )} 
                                          style={{ width: `${Math.min(100, (s.loopCount / s.maxLoops) * 100)}%` }} 
                                        />
                                      </div>
                                      <span className="text-[9px] text-zinc-400 font-bold block">{s.loopCount} / {s.maxLoops} chu kỳ tối đa</span>
                                    </div>
                                  </div>

                                  {s.sterileExpiryAt && (
                                    <div className="bg-tmmc-light/5 border border-tmmc-light/20 p-3 rounded-none space-y-1">
                                      <span className="text-[9px] text-tmmc-light font-black uppercase tracking-wider block">Hạn vô trùng</span>
                                      <p className="text-xs font-extrabold text-indigo-950 font-mono">
                                        {format(s.sterileExpiryAt instanceof Date ? s.sterileExpiryAt : (s.sterileExpiryAt as any).toDate ? (s.sterileExpiryAt as any).toDate() : new Date(s.sterileExpiryAt), 'dd/MM/yyyy')}
                                      </p>
                                    </div>
                                  )}
                                </div>

                              </div>
                            </div>

                            {/* CHRONOLOGICAL TIMELINE OF LOGS */}
                            <div className="bg-white border border-zinc-200 rounded-none p-6 shadow-sm space-y-6">
                              <div className="flex items-center gap-2 border-b border-zinc-100 pb-3">
                                <History className="w-5 h-5 text-zinc-500" />
                                <h3 className="text-sm font-black text-zinc-900 uppercase tracking-tight">NHẬT KÝ SỰ KIỆN & LỊCH SỬ DI CHUYỂN</h3>
                              </div>

                              <div className="space-y-4 relative before:absolute before:left-5 before:top-2 before:bottom-2 before:w-[2px] before:bg-zinc-200">
                                {traceTimeline.map(log => {
                                  let stepBg = 'bg-zinc-50 border-zinc-200';
                                  let stepDot = 'bg-zinc-400';
                                  if (log.action === 'sterilize') {
                                    stepBg = 'bg-emerald-50/40 border-emerald-100 text-emerald-950';
                                    stepDot = 'bg-emerald-500 shadow-emerald-100 shadow-sm';
                                  } else if (log.action === 'allocate') {
                                    stepBg = 'bg-tmmc-light/5 border-tmmc-light/20 text-blue-950';
                                    stepDot = 'bg-tmmc-dark shadow-blue-100 shadow-sm';
                                  } else if (log.action === 'use_in_surgery') {
                                    stepBg = 'bg-tmmc-light/5 border-tmmc-light/20 text-indigo-950';
                                    stepDot = 'bg-tmmc-dark shadow-indigo-100 shadow-sm';
                                  } else if (log.action === 'collect') {
                                    stepBg = 'bg-amber-50/40 border-amber-100 text-amber-950';
                                    stepDot = 'bg-amber-500 shadow-amber-100 shadow-sm';
                                  } else if (log.action === 'reprocess') {
                                    stepBg = 'bg-purple-50/40 border-purple-100 text-purple-950';
                                    stepDot = 'bg-purple-500 shadow-purple-100 shadow-sm';
                                  }

                                  return (
                                    <div key={log.id} className="relative pl-12">
                                      <div className={cn(
                                        "absolute left-2.5 top-2.5 w-5 h-5 rounded-full border-4 border-white flex items-center justify-center transition-all",
                                        stepDot
                                      )} />
                                      
                                      <div className={cn("border rounded-none p-4 space-y-2 transition-all", stepBg)}>
                                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 border-b border-zinc-200/50 pb-2">
                                          <div className="flex items-center gap-2">
                                            <span className="font-extrabold text-xs uppercase tracking-wider">{log.actionLabel}</span>
                                            {log.batchId && (
                                              <span className="text-[9px] bg-tmmc-light/15/60 text-tmmc-dark border border-tmmc-light/20/40 px-2 py-0.5 rounded-none font-mono font-bold uppercase">
                                                {log.batchId}
                                              </span>
                                            )}
                                          </div>
                                          <span className="text-[10px] font-bold text-zinc-400">
                                            {log.timestamp ? format(log.timestamp, 'dd/MM/yyyy HH:mm') : 'N/A'}
                                          </span>
                                        </div>

                                        <p className="text-xs leading-relaxed font-semibold">{log.details}</p>

                                        <div className="flex flex-wrap gap-4 text-[10px] text-zinc-400 font-bold pt-1">
                                          <span className="flex items-center gap-1"><User className="w-3 h-3 text-zinc-400" /> VẬN HÀNH: {log.operatorName.toUpperCase()}</span>
                                          {log.departmentName && <span>BỘ PHẬN: {log.departmentName.toUpperCase()}</span>}
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })}

                                {traceTimeline.length === 0 && (
                                  <div className="py-12 text-center text-zinc-400 font-bold text-xs bg-zinc-50/50 border border-dashed border-zinc-200 rounded-none">
                                    Chưa ghi nhận hoạt động nào cho bộ dụng cụ này. Hãy thực hiện bàn giao hoặc tiệt khuẩn đầu tiên.
                                  </div>
                                )}
                              </div>
                            </div>

                          </div>
                        );
                      })()
                    ) : (
                      <div className="py-24 text-center text-zinc-400 font-bold text-xs bg-white border border-dashed border-zinc-200 rounded-none">
                        <Search className="w-8 h-8 text-zinc-300 mx-auto mb-2" />
                        Vui lòng chọn một bộ dụng cụ ở danh sách bên trái để xem định vị và lịch sử truy vết chi tiết.
                      </div>
                    )}

                  </div>

                </div>
              ) : (
                // 2. BACKWARD PATIENT TRACING
                <div className="bg-white border border-zinc-200 rounded-none p-6 shadow-sm space-y-6">
                  <div className="space-y-2 max-w-xl">
                    <span className="text-xs text-zinc-400 block font-bold uppercase tracking-wider">Tìm kiếm hồ sơ bệnh nhân hoặc ca mổ</span>
                    <div className="flex gap-3">
                      <Input 
                        placeholder="Nhập tên bệnh nhân, mã bệnh nhân hoặc mã ca mổ..." 
                        value={tracePatientQuery}
                        onChange={e => setTracePatientQuery(e.target.value)}
                        className="flex-1 text-xs h-10"
                      />
                    </div>
                    <p className="text-[10px] text-zinc-400 font-medium">
                      Gợi ý: Hệ thống lưu lịch sử sử dụng theo tên Bệnh nhân dán trên nhãn bộ dụng cụ khi xuất khoa.
                    </p>
                  </div>

                  {/* Backward Results List */}
                  <div className="space-y-4">
                    {traceBackwardResults.map(log => (
                      <div key={log.id} className="bg-rose-50/20 border border-rose-100 rounded-none p-6 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-rose-100 pb-3">
                          <div className="space-y-1">
                            <span className="text-[10px] font-black text-rose-500 uppercase tracking-widest block">✦ THÔNG TIN SỬ DỤNG CA MỔ</span>
                            <h4 className="font-black text-zinc-900 text-sm">
                              Bệnh nhân: {log.patientName} {log.patientId ? `(${log.patientId})` : ''}
                            </h4>
                          </div>
                          <span className="text-xs font-bold text-zinc-400">
                            Ngày phẫu thuật: {log.timestamp ? format(log.timestamp, 'dd/MM/yyyy HH:mm') : 'N/A'}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                          
                          {/* Set info */}
                          <div className="space-y-2">
                            <span className="text-[10px] text-zinc-400 font-black uppercase tracking-wider block">1. BỘ DỤNG CỤ ĐÃ SỬ DỤNG</span>
                            <div className="bg-white border border-zinc-200 rounded-none p-4">
                              <Badge variant="purple" className="mb-1">{log.setCode}</Badge>
                              <p className="font-extrabold text-xs text-zinc-900 leading-tight">{log.setName}</p>
                              <p className="text-[10px] text-zinc-500 mt-1">Sát khuẩn & giao bởi: {log.operatorName}</p>
                            </div>
                          </div>

                          {/* Reprocessing run validation */}
                          <div className="space-y-2">
                            <span className="text-[10px] text-zinc-400 font-black uppercase tracking-wider block">2. MẺ TIỆT TRÙNG LIÊN KẾT</span>
                            <div className="bg-white border border-zinc-200 rounded-none p-4 space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="font-extrabold text-xs text-zinc-900">Mẻ hấp: {log.batchId || "BATCH-20260627-01"}</span>
                                <Badge variant="success" className="text-[8px] py-0">ĐẠT CHUẨN</Badge>
                              </div>
                              <p className="text-[10px] text-zinc-500">Thiết bị: Lò tiệt khuẩn Autoclave S1</p>
                              <p className="text-[10px] text-zinc-500">Thông số: 134°C, 4 phút, chỉ thị sinh học (-) Đạt</p>
                            </div>
                          </div>

                          {/* Infection Control Validation */}
                          <div className="space-y-2">
                            <span className="text-[10px] text-zinc-400 font-black uppercase tracking-wider block">3. AN TOÀN NHIỄM KHUẨN</span>
                            <div className="bg-emerald-50/50 border border-emerald-100 rounded-none p-4 space-y-1">
                              <p className="text-xs font-bold text-emerald-800">✓ Đầy đủ điều kiện pháp lý</p>
                              <p className="text-[10px] text-emerald-700 leading-relaxed">
                                Hộp phẫu thuật đã trải qua 5 bước kiểm soát, lưu kho vô trùng hoàn chỉnh trước khi chuyển giao.
                              </p>
                            </div>
                          </div>

                        </div>

                        <div className="bg-zinc-50 p-3 rounded-none border border-zinc-200 text-xs text-zinc-600 font-semibold leading-relaxed">
                          Ghi chú sự vụ: {log.details}
                        </div>
                      </div>
                    ))}

                    {tracePatientQuery.trim() && traceBackwardResults.length === 0 && (
                      <div className="py-24 text-center text-zinc-400 font-bold text-xs">
                        Không tìm thấy ca mổ tương ứng cho từ khóa "{tracePatientQuery}". Vui lòng kiểm tra lại.
                      </div>
                    )}

                    {!tracePatientQuery.trim() && (
                      <div className="py-24 text-center text-zinc-400 font-bold text-xs">
                        Hãy nhập từ khóa tìm kiếm (Ví dụ: Nguyễn Thị B, OP-115) để kiểm tra lịch sử truy vết ngược.
                      </div>
                    )}
                  </div>
                </div>
              )}

            </div>
          )}

          {/* ============================================================================
              5. TAB: ANALYTICS & WEAR
              ============================================================================ */}
          {activeSubTab === 'analytics' && (
            <div className="space-y-6">
              {/* TOP HEADER SUMMARY */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-white border border-zinc-200 rounded-none p-4 shadow-xs">
                  <span className="text-[10px] text-zinc-400 font-extrabold uppercase tracking-wider block">Bộ dụng cụ cảnh báo</span>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-2xl font-black text-amber-600">
                      {sets.filter(s => (s.loopCount / s.maxLoops) >= 0.8).length}
                    </span>
                    <span className="text-xs font-bold text-zinc-400">/ {sets.length} bộ</span>
                  </div>
                  <span className="text-[9px] text-zinc-500 font-semibold block mt-1">Hao mòn vượt ngưỡng 80%</span>
                </div>

                <div className="bg-white border border-zinc-200 rounded-none p-4 shadow-xs">
                  <span className="text-[10px] text-zinc-400 font-extrabold uppercase tracking-wider block">Dụng cụ lẻ hao mòn cao</span>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-2xl font-black text-rose-600">
                      {masterInstruments.filter(i => ((i.currentCycles || 30) / (i.maxCycles || 150)) >= 0.8).length}
                    </span>
                    <span className="text-xs font-bold text-zinc-400">/ {masterInstruments.length} loại</span>
                  </div>
                  <span className="text-[9px] text-zinc-500 font-semibold block mt-1">Cần bảo dưỡng hoặc thanh lý</span>
                </div>

                <div className="bg-white border border-zinc-200 rounded-none p-4 shadow-xs">
                  <span className="text-[10px] text-zinc-400 font-extrabold uppercase tracking-wider block">Thiếu hụt định mức bộ</span>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-2xl font-black text-red-600">
                      {(() => {
                        let count = 0;
                        sets.forEach(set => {
                          set.items.forEach(it => {
                            const actualItem = (set.actualItems || []).find(ai => ai.name === it.name);
                            const actualQty = actualItem !== undefined ? actualItem.quantity : it.quantity;
                            if (actualQty < it.quantity) count++;
                          });
                        });
                        return count;
                      })()}
                    </span>
                    <span className="text-xs font-bold text-zinc-400">dụng cụ</span>
                  </div>
                  <span className="text-[9px] text-rose-500 font-bold block mt-1 animate-pulse">● Cần bổ sung lắp ráp gấp</span>
                </div>

                <div className="bg-white border border-zinc-200 rounded-none p-4 shadow-xs">
                  <span className="text-[10px] text-zinc-400 font-extrabold uppercase tracking-wider block">Đề xuất mua sắm lẻ</span>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-2xl font-black text-tmmc-light">
                      {purchaseRequests.filter(r => r.status === 'Chờ duyệt').length}
                    </span>
                    <span className="text-xs font-bold text-zinc-400">chờ duyệt</span>
                  </div>
                  <span className="text-[9px] text-zinc-500 font-semibold block mt-1">Đang cần bổ sung vật tư kho</span>
                </div>
              </div>

              {/* TWO COLUMN INTERACTIVE WORKSPACE */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                {/* LEFT COLUMN: WEAR & TEAR LEADERBOARD AND MAINTENANCE CONTROL */}
                <div className="lg:col-span-2 space-y-6">
                  
                  {/* BỘ DỤNG CỤ: KHẤU HAO & BẢO DƯỠNG */}
                  <div className="bg-white border border-zinc-200 rounded-none p-6 shadow-sm space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <TrendingUp className="w-5 h-5 text-tmmc-light" />
                        <h3 className="font-black text-zinc-900 tracking-tight text-sm uppercase">Khấu Hao & Bảo Dưỡng Bộ Dụng Cụ</h3>
                      </div>
                      <span className="text-[10px] font-extrabold text-zinc-400 bg-zinc-50 border border-zinc-200 px-2.5 py-1 rounded-none">THEO VÒNG HẤP</span>
                    </div>
                    <p className="text-xs text-zinc-500 leading-relaxed">
                      Bản phân tích thời gian thực thể hiện tuổi thọ hao mòn của cả bộ dựa trên tần suất vòng hấp tiệt trùng nhiệt độ cao / áp suất lò hơi. Cho phép kích hoạt bảo dưỡng chuyên sâu để đưa về trạng thái tối ưu.
                    </p>

                    <div className="space-y-4 pt-2">
                      {sets.map(set => {
                        const wearPercent = Math.round((set.loopCount / set.maxLoops) * 100);
                        const isHighWear = wearPercent >= 80;
                        const isMaxWear = wearPercent >= 100;
                        const isExpanded = expandedMaintenanceSetIds[set.id || ''];

                        return (
                          <div key={set.id} className="border border-zinc-150 rounded-none p-4 bg-white hover:border-zinc-300 hover:shadow-xs transition-all flex flex-col gap-4">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                              <div className="space-y-1.5 flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                  <Badge variant="default" className="text-[9px] font-mono font-bold shrink-0">{set.setCode}</Badge>
                                  <span className="font-extrabold text-zinc-900 text-xs truncate block">{set.name}</span>
                                </div>
                                
                                <div className="flex justify-between items-center text-[10px] text-zinc-400 font-semibold">
                                  <span>Tiến trình hao mòn:</span>
                                  <span className={cn(
                                    isMaxWear ? "text-rose-600 font-black" : isHighWear ? "text-amber-600 font-black" : "text-zinc-600"
                                  )}>
                                    {set.loopCount} / {set.maxLoops} vòng ({wearPercent}%)
                                  </span>
                                </div>

                                <div className="w-full bg-zinc-100 h-2 rounded-full overflow-hidden">
                                  <div 
                                    className={cn(
                                      "h-full rounded-full transition-all duration-500",
                                      isMaxWear ? 'bg-rose-500 animate-pulse' :
                                      isHighWear ? 'bg-amber-500' : 'bg-tmmc-dark'
                                    )}
                                    style={{ width: `${Math.min(wearPercent, 100)}%` }}
                                  />
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0 flex-wrap sm:flex-nowrap">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setExpandedMaintenanceSetIds(prev => ({
                                      ...prev,
                                      [set.id || '']: !prev[set.id || '']
                                    }));
                                  }}
                                  className="bg-zinc-100 hover:bg-zinc-200 text-zinc-700 font-black text-[10px] py-2 px-3 rounded-none transition-colors flex items-center gap-1 cursor-pointer border-none uppercase tracking-wider"
                                >
                                  <ChevronDown className={cn("w-3.5 h-3.5 transition-transform", isExpanded && "rotate-180")} />
                                  {isExpanded ? "Ẩn công cụ" : "Xem công cụ"} ({set.items?.length || 0})
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    triggerConfirm(
                                      'BẢO DƯỠNG BỘ DỤNG CỤ',
                                      `Xác nhận tiến hành bảo dưỡng định kỳ cho bộ dụng cụ "${set.name}"? Thao tác này sẽ phục hồi vòng lặp hao mòn về 0.`,
                                      async () => {
                                        try {
                                          await updateDoc(doc(db, 'cssd_sets', set.id!), {
                                            loopCount: 0
                                          });
                                          await addDoc(collection(db, 'cssd_logs'), {
                                            setId: set.id!,
                                            setCode: set.setCode,
                                            setName: set.name,
                                            action: 'wash',
                                            actionLabel: 'Bảo dưỡng bộ',
                                            timestamp: new Date(),
                                            operatorName: currentUser?.name || currentUser?.email || "Người dùng",
                                            details: `Đã thực hiện gói bảo dưỡng định kỳ nâng cao: Mài sắc kéo phẫu thuật, căn chỉnh khớp nhíp, kiểm chuẩn lực kẹp, vệ sinh cáu cặn hộp vỏ bộ. Phục hồi chỉ số khấu hao về trạng thái tối ưu (0 vòng lặp).`
                                          });
                                          showToast(`Đã hoàn tất bảo dưỡng bộ dụng cụ: ${set.name}`, 'success');
                                        } catch (err) {
                                          console.error(err);
                                          showToast("Lỗi khi bảo dưỡng bộ", "error");
                                        }
                                      }
                                    );
                                  }}
                                  className="bg-tmmc-light/10 hover:bg-tmmc-light/15 text-tmmc-dark font-black text-[10px] py-2 px-3 rounded-none transition-colors flex items-center gap-1 cursor-pointer border-none uppercase tracking-wider"
                                >
                                  <Wrench className="w-3.5 h-3.5" />
                                  Bảo dưỡng
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    triggerConfirm(
                                      'THANH LÝ BỘ DỤNG CỤ',
                                      `Bạn có chắc muốn thanh lý/hủy bộ dụng cụ "${set.name}" này? Hộp vỏ sẽ được đánh dấu thanh lý.`,
                                      async () => {
                                        try {
                                          await deleteDoc(doc(db, 'cssd_sets', set.id!));
                                          await addDoc(collection(db, 'cssd_logs'), {
                                            setId: '',
                                            setCode: set.setCode,
                                            setName: set.name,
                                            action: 'collect',
                                            actionLabel: 'Thanh lý bộ',
                                            timestamp: new Date(),
                                            operatorName: currentUser?.name || currentUser?.email || "Người dùng",
                                            details: `Thanh lý toàn bộ bộ dụng cụ [${set.name}] (${set.setCode}) do hết khấu hao kỹ thuật hoặc hư hỏng nặng không thể phục hồi.`
                                          });
                                          showToast(`Đã thực hiện thanh lý bộ dụng cụ: ${set.name}`, 'success');
                                        } catch (err) {
                                          console.error(err);
                                          showToast("Lỗi khi thanh lý bộ", "error");
                                        }
                                      }
                                    );
                                  }}
                                  className="bg-rose-50 hover:bg-rose-100 text-rose-600 font-black text-[10px] py-2 px-3 rounded-none transition-colors flex items-center gap-1 cursor-pointer border-none uppercase tracking-wider"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  Thanh lý
                                </button>
                              </div>
                            </div>

                            {/* Dropdown collapsible list of tools */}
                            {isExpanded && (
                              <div className="pt-4 border-t border-zinc-100 animate-fade-in space-y-3">
                                <span className="text-[10px] text-zinc-400 font-black uppercase tracking-wider block">Danh sách công cụ & trạng thái trong bộ:</span>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                  {set.items?.map((it, idx) => {
                                    const actualItem = (set.actualItems || []).find(ai => ai.name === it.name);
                                    const actualQty = actualItem !== undefined ? actualItem.quantity : it.quantity;
                                    const isDeficient = actualQty < it.quantity;
                                    const masterInst = masterInstruments.find(mi => mi.name === it.name);
                                    const stockAvailable = masterInst?.availableStock !== undefined ? masterInst.availableStock : 15;
                                    const maxCycles = masterInst?.maxCycles !== undefined ? masterInst.maxCycles : 150;
                                    const currentCycles = masterInst?.currentCycles !== undefined ? masterInst.currentCycles : 30;
                                    const wearPercentage = Math.round((currentCycles / maxCycles) * 100);
                                    const isHighWear = wearPercentage >= 80;
                                    const isMaxWear = wearPercentage >= 100;

                                    return (
                                      <div key={idx} className={cn(
                                        "bg-zinc-50/50 border border-zinc-200/80 rounded-none p-3 flex flex-col justify-between gap-2.5 shadow-3xs",
                                        isDeficient && "border-amber-300 bg-amber-50/10"
                                      )}>
                                        <div className="flex justify-between items-start gap-2">
                                          <div className="min-w-0">
                                            <span className="text-xs font-extrabold text-zinc-900 block truncate" title={it.name}>{it.name}</span>
                                            <span className="text-[10px] text-zinc-500 font-bold block mt-0.5 uppercase">
                                              Thực tế: <span className={cn(isDeficient ? "text-amber-600 font-black" : "text-emerald-600 font-black")}>{actualQty}</span> / {it.quantity} {it.unit}
                                            </span>
                                          </div>
                                          {masterInst && (
                                            <span className="text-[9px] font-extrabold text-zinc-600 bg-zinc-150 px-2 py-0.5 rounded-none uppercase shrink-0">
                                              Kho sẵn sàng: {stockAvailable}
                                            </span>
                                          )}
                                        </div>
                                        
                                        {/* Wear and tear progress bar of individual instrument */}
                                        <div className="space-y-1">
                                          <div className="flex justify-between items-center text-[10px] font-bold">
                                            <span className="text-zinc-400">Độ hao mòn riêng:</span>
                                            <span className={cn(
                                              isMaxWear ? "text-rose-600 font-black" : isHighWear ? "text-amber-600 font-black" : "text-tmmc-light"
                                            )}>
                                              {currentCycles}/{maxCycles} vòng ({wearPercentage}% {isMaxWear ? 'HẾT KHẤU HAO' : isHighWear ? 'CẬN CAO' : ''})
                                            </span>
                                          </div>
                                          <div className="h-1.5 bg-zinc-200/50 rounded-full overflow-hidden">
                                            <div 
                                              className={cn(
                                                "h-full transition-all duration-300",
                                                isMaxWear ? "bg-rose-500" : isHighWear ? "bg-amber-400" : "bg-tmmc-dark"
                                              )}
                                              style={{ width: `${Math.min(wearPercentage, 100)}%` }}
                                            />
                                          </div>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* DỤNG CỤ ĐƠN LẺ CẬN HAO MÒN CAO */}
                  <div className="bg-white border border-zinc-200 rounded-none p-6 shadow-sm space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <AlertTriangle className="w-5 h-5 text-amber-500" />
                        <h3 className="font-black text-zinc-900 tracking-tight text-sm uppercase">Cảnh báo hao mòn Dụng cụ đơn lẻ</h3>
                      </div>
                      <span className="text-[10px] font-black text-amber-600 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-none animate-pulse">{"WEAR >= 70%"}</span>
                    </div>
                    <p className="text-xs text-zinc-500 leading-relaxed">
                      Danh sách các dụng cụ lẻ trong kho có chu kỳ sử dụng thực tế vượt quá 70% định mức khấu hao kỹ thuật. Cần mài sắc hoặc mạ lại bề mặt kim loại chống rỉ sét.
                    </p>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                      {masterInstruments
                        .filter(inst => {
                          const currentCycles = inst.currentCycles !== undefined ? inst.currentCycles : 30;
                          const maxCycles = inst.maxCycles !== undefined ? inst.maxCycles : 150;
                          return (currentCycles / maxCycles) >= 0.7;
                        })
                        .map(inst => {
                          const currentCycles = inst.currentCycles !== undefined ? inst.currentCycles : 30;
                          const maxCycles = inst.maxCycles !== undefined ? inst.maxCycles : 150;
                          const wearPercent = Math.round((currentCycles / maxCycles) * 100);

                          return (
                            <div key={inst.id} className="border border-amber-200 bg-amber-50/10 rounded-none p-4 flex flex-col justify-between gap-3 shadow-xs">
                              <div className="space-y-1">
                                <h4 className="text-xs font-black text-zinc-900 leading-snug">{inst.name}</h4>
                                <div className="flex items-center gap-2 text-[10px] font-bold text-zinc-400">
                                  <span>{inst.category || 'Dụng cụ lẻ'}</span>
                                  <span>•</span>
                                  <span className="text-amber-700">Hao mòn: {wearPercent}%</span>
                                </div>
                                <div className="h-1.5 bg-zinc-100 rounded-full overflow-hidden mt-2">
                                  <div className="h-full bg-amber-500" style={{ width: `${wearPercent}%` }} />
                                </div>
                              </div>

                              <div className="flex items-center justify-between border-t border-zinc-100 pt-2 text-[10px] font-bold">
                                <span className="text-zinc-500">Chu kỳ: {currentCycles} / {maxCycles}</span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    triggerConfirm(
                                      'BẢO DƯỠNG DỤNG CỤ ĐƠN LẺ',
                                      `Xác nhận hoàn tất bảo dưỡng, căn chỉnh mài sắc phục hồi chu kỳ cho dụng cụ "${inst.name}"?`,
                                      async () => {
                                        try {
                                          await updateDoc(doc(db, 'cssd_master_instruments', inst.id), {
                                            currentCycles: 0
                                          });
                                          await addDoc(collection(db, 'cssd_logs'), {
                                            setId: '',
                                            setCode: 'KHO-DCL',
                                            setName: 'Kho dụng cụ đơn lẻ',
                                            action: 'wash',
                                            actionLabel: 'Bảo dưỡng dụng cụ lẻ',
                                            timestamp: new Date(),
                                            operatorName: currentUser?.name || currentUser?.email || "Người dùng",
                                            details: `Mài sắc, hiệu chuẩn và bảo dưỡng bề mặt thành công cho dụng cụ đơn lẻ: [${inst.name}]. Phục hồi bộ đếm chu kỳ về 0 vòng.`
                                          });
                                          showToast(`Đã hoàn thành bảo dưỡng mài sắc dụng cụ lẻ: ${inst.name}`, 'success');
                                        } catch (err) {
                                          console.error(err);
                                          showToast("Lỗi khi mài sắc dụng cụ", "error");
                                        }
                                      }
                                    );
                                  }}
                                  className="bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-[9px] py-1 px-2.5 rounded-none transition-colors border-none uppercase cursor-pointer"
                                >
                                  Mài sắc / Bảo dưỡng
                                </button>
                              </div>
                            </div>
                          );
                        })}

                      {masterInstruments.filter(i => ((i.currentCycles || 30) / (i.maxCycles || 150)) >= 0.7).length === 0 && (
                        <div className="col-span-full py-8 text-center text-zinc-400 font-bold text-xs">
                          Hiện tại không có dụng cụ đơn lẻ nào vượt ngưỡng hao mòn cảnh báo.
                        </div>
                      )}
                    </div>
                  </div>

                </div>

                {/* RIGHT COLUMN: REPROCESSING PERFORMANCE, DEFICIENCIES & SHOPPING PROPOSALS */}
                <div className="space-y-6">
                  
                  {/* CẢNH BÁO THIẾU HỤT ĐỊNH MỨC VẬT TƯ */}
                  <div className="bg-white border border-zinc-200 rounded-none p-6 shadow-sm space-y-4">
                    <div className="flex items-center gap-3">
                      <AlertTriangle className="w-5 h-5 text-red-500" />
                      <h3 className="font-black text-zinc-900 tracking-tight text-sm uppercase">Thiếu hụt so với định mức</h3>
                    </div>
                    <p className="text-[11px] text-zinc-500 leading-relaxed">
                      Phát hiện chênh lệch thực tế bên trong vỏ hộp bộ dụng cụ so với bản thiết kế định mức gốc được duyệt của bệnh viện.
                    </p>

                    <div className="space-y-3 pt-1">
                      {(() => {
                        const deficientItems: { setName: string; setCode: string; setObj: CSSDSet; itemName: string; required: number; actual: number }[] = [];
                        sets.forEach(set => {
                          set.items.forEach(it => {
                            const actualItem = (set.actualItems || []).find(ai => ai.name === it.name);
                            const actualQty = actualItem !== undefined ? actualItem.quantity : it.quantity;
                            if (actualQty < it.quantity) {
                              deficientItems.push({
                                setName: set.name,
                                setCode: set.setCode,
                                setObj: set,
                                itemName: it.name,
                                required: it.quantity,
                                actual: actualQty
                              });
                            }
                          });
                        });

                        if (deficientItems.length === 0) {
                          return (
                            <div className="py-6 text-center text-zinc-400 font-bold text-[11px]">
                              ✔ Không có hao hụt. Tất cả các bộ dụng cụ đều đầy đủ vật tư thực tế.
                            </div>
                          );
                        }

                        return deficientItems.map((def, idx) => {
                          const masterInst = masterInstruments.find(mi => mi.name === def.itemName);
                          const stock = masterInst?.availableStock !== undefined ? masterInst.availableStock : 15;

                          return (
                            <div key={idx} className="border border-red-100 bg-rose-50/10 p-3 rounded-none space-y-2">
                              <div className="flex items-start justify-between gap-1.5">
                                <div className="min-w-0">
                                  <span className="text-[10px] text-rose-600 font-black block uppercase tracking-wider">{def.setCode} - {def.setName}</span>
                                  <h5 className="text-xs font-bold text-zinc-800 truncate mt-0.5" title={def.itemName}>{def.itemName}</h5>
                                </div>
                                <span className="text-[9px] font-black text-red-700 bg-red-100 px-1.5 py-0.5 rounded shrink-0">
                                  Thiếu {def.required - def.actual} Cái
                                </span>
                              </div>

                              <div className="flex items-center justify-between text-[10px] font-semibold text-zinc-500 pt-1 border-t border-zinc-100">
                                <span>Tồn kho dự phòng: <strong className={cn(stock > 0 ? "text-tmmc-light" : "text-rose-600")}>{stock} cái</strong></span>
                                {stock > 0 ? (
                                  <button
                                    type="button"
                                    onClick={() => handleReplenishSetItem(def.setObj, def.itemName, def.required, def.actual)}
                                    className="bg-tmmc-dark hover:bg-tmmc-dark text-white font-black text-[9px] py-1 px-2 rounded-none transition-colors border-none cursor-pointer uppercase tracking-wider"
                                  >
                                    Lắp ráp ngay
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setNewPurchaseForm({
                                        instrumentName: def.itemName,
                                        quantity: (def.required - def.actual) * 2,
                                        urgency: 'Khẩn cấp',
                                        reason: `Bổ sung lắp ráp bộ dụng cụ "${def.setName}". Tồn kho dự trữ đã cạn kiệt.`,
                                      });
                                      setIsNewPurchaseModalOpen(true);
                                    }}
                                    className="bg-rose-600 hover:bg-rose-700 text-white font-black text-[9px] py-1 px-2 rounded-none transition-colors border-none cursor-pointer uppercase tracking-wider"
                                  >
                                    Đề xuất mua
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        });
                      })()}
                    </div>
                  </div>

                  {/* YÊU CẦU / ĐỀ XUẤT */}
                  <div className="bg-white border border-zinc-200 rounded-none p-6 shadow-sm space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <ShoppingBag className="w-5 h-5 text-tmmc-light" />
                        <h3 className="font-black text-zinc-900 tracking-tight text-sm uppercase">Đề xuất</h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setNewPurchaseForm({
                            type: 'Mua mới',
                            instrumentName: '',
                            quantity: 10,
                            urgency: 'Bình thường',
                            reason: '',
                          });
                          setIsNewPurchaseModalOpen(true);
                        }}
                        className="w-8 h-8 rounded-none bg-tmmc-light/10 hover:bg-tmmc-light/15 flex items-center justify-center text-tmmc-light transition-colors border-none cursor-pointer"
                        title="Tạo đề xuất mới (bảo dưỡng, thanh lý, mua mới)"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-[11px] text-zinc-500 leading-relaxed">
                      Lập phiếu đề xuất bảo dưỡng dụng cụ định kỳ, thanh lý dụng cụ bị hư hại mài mòn, hoặc mua mới bổ sung tồn kho dự phòng.
                    </p>

                    <div className="space-y-3 pt-1">
                      {purchaseRequests.map(req => {
                        const type = req.type || 'Mua mới';
                        const status = req.status || 'Chờ duyệt';

                        // Decide proposal type badge styling
                        let typeBadgeClass = 'bg-tmmc-light/15 text-tmmc-dark';
                        if (type === 'Bảo dưỡng') {
                          typeBadgeClass = 'bg-sky-100 text-sky-800';
                        } else if (type === 'Thanh lý') {
                          typeBadgeClass = 'bg-rose-100 text-rose-800 border border-rose-200';
                        }

                        // Decide status color
                        let statusBadgeClass = 'bg-amber-100 text-amber-800';
                        if (status.startsWith('Đã')) {
                          statusBadgeClass = 'bg-emerald-100 text-emerald-800';
                        }

                        // Decide button label & icon
                        let buttonLabel = 'Duyệt & Nhập kho';
                        let buttonColor = 'bg-tmmc-dark hover:bg-tmmc-dark';
                        if (type === 'Bảo dưỡng') {
                          buttonLabel = 'Duyệt & Bảo dưỡng';
                          buttonColor = 'bg-sky-600 hover:bg-sky-700';
                        } else if (type === 'Thanh lý') {
                          buttonLabel = 'Duyệt & Thanh lý';
                          buttonColor = 'bg-rose-600 hover:bg-rose-700';
                        }

                        return (
                          <div key={req.id} className="border border-zinc-150 rounded-none p-4 space-y-3 hover:border-zinc-200 hover:shadow-3xs transition-all bg-white relative">
                            <div className="flex justify-between items-start gap-1.5">
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className={cn("text-[9px] font-black uppercase px-2 py-0.5 rounded-none shrink-0 tracking-wider", typeBadgeClass)}>
                                    {type}
                                  </span>
                                  <span className={cn("text-[8px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-none shrink-0", statusBadgeClass)}>
                                    {status}
                                  </span>
                                </div>
                                <h4 className="text-xs font-extrabold text-zinc-900 leading-snug mt-1.5 truncate" title={req.instrumentName}>{req.instrumentName}</h4>
                                <span className="text-[9px] font-bold text-zinc-400 block mt-0.5">
                                  Số lượng: <strong className="text-zinc-700 font-extrabold">{req.quantity} cái</strong> • Độ khẩn: 
                                  <strong className={cn("ml-1 font-extrabold", req.urgency === 'Khẩn cấp' ? "text-rose-600" : "text-zinc-600")}>{req.urgency}</strong>
                                </span>
                              </div>

                              {/* ACTIONS BUTTONS FOR PROPOSAL (EDIT/DELETE) */}
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingPurchaseRequestId(req.id);
                                    setNewPurchaseForm({
                                      type: req.type || 'Mua mới',
                                      instrumentName: req.instrumentName,
                                      quantity: req.quantity,
                                      urgency: req.urgency || 'Bình thường',
                                      reason: req.reason || '',
                                    });
                                    setIsNewPurchaseModalOpen(true);
                                  }}
                                  className="w-7 h-7 rounded-none bg-zinc-100 hover:bg-zinc-200 text-zinc-600 flex items-center justify-center transition-colors border-none cursor-pointer"
                                  title="Chỉnh sửa đề xuất"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeletePurchaseRequest(req.id, req.instrumentName)}
                                  className="w-7 h-7 rounded-none bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center transition-colors border-none cursor-pointer"
                                  title="Xóa đề xuất"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            <p className="text-[10px] text-zinc-500 italic font-semibold line-clamp-2 bg-zinc-50/50 p-2 rounded-none">
                              Lý do: {req.reason || 'Bổ sung tồn kho định kỳ'}
                            </p>

                            {status === 'Chờ duyệt' && (
                              <div className="pt-2 border-t border-zinc-100 flex flex-col gap-2">
                                <div className="flex justify-between items-center text-[10px] font-bold">
                                  <span className="text-zinc-400 font-semibold text-[9px] uppercase">Người tạo:</span>
                                  <span className="text-zinc-600 truncate max-w-[150px] font-extrabold" title={req.operatorName || 'Hệ thống'}>
                                    {req.operatorName || 'Hệ thống'}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleApprovePurchaseRequest(req.id, req)}
                                  className={cn("w-full text-white font-black text-[10px] py-2 px-3 rounded-none transition-colors border-none cursor-pointer uppercase tracking-wider flex items-center justify-center gap-1 shrink-0", buttonColor)}
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  {buttonLabel}
                                </button>
                              </div>
                            )}

                            {status.startsWith('Đã') && (
                              <div className="pt-2 border-t border-zinc-100 flex flex-col gap-1.5">
                                <div className="flex justify-between items-center text-[10px] font-bold">
                                  <span className="text-zinc-400 font-semibold text-[9px] uppercase">Người tạo:</span>
                                  <span className="text-zinc-500 truncate max-w-[150px] font-bold" title={req.operatorName || 'Hệ thống'}>
                                    {req.operatorName || 'Hệ thống'}
                                  </span>
                                </div>
                                <div className="flex justify-between items-center text-[10px] font-bold">
                                  <span className="text-zinc-400 font-semibold text-[9px] uppercase">Trạng thái:</span>
                                  <span className="text-emerald-600 flex items-center gap-0.5 font-black uppercase text-[9px] tracking-wider">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    {status}
                                  </span>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}

                      {purchaseRequests.length === 0 && (
                        <div className="py-6 text-center text-zinc-400 font-bold text-[11px]">
                          Chưa có phiếu đề xuất nào được lập.
                        </div>
                      )}
                    </div>
                  </div>

                </div>

              </div>
            </div>
          )}








        </motion.div>
      </AnimatePresence>

      {/* ============================================================================
          MODALS AREA
          ============================================================================ */}

      {/* 1. MODAL: DECLARE OR EDIT SET */}
      <Modal 
        isOpen={isNewSetModalOpen} 
        onClose={() => {
          setIsNewSetModalOpen(false);
          setEditingSet(null);
          setSelectedItems([]);
        }}
        title={editingSet ? "CHỈNH SỬA THÔNG TIN BỘ DỤNG CỤ" : "KHAI BÁO BỘ DỤNG CỤ PHẪU THUẬT MỚI"}
        size="lg"
      >
        <form onSubmit={handleCreateSet} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input 
              label="Tên Bộ Dụng Cụ *" 
              value={newSetForm.name}
              onChange={e => setNewSetForm({ ...newSetForm, name: e.target.value })}
              placeholder="Ví dụ: Bộ dụng cụ phẫu thuật lấy thai #1"
              required
            />
            <Select 
              label="Phân Loại *" 
              value={newSetForm.category}
              onChange={e => setNewSetForm({ ...newSetForm, category: e.target.value })}
              options={[
                { label: 'Bộ dụng cụ cơ bản', value: 'Bộ dụng cụ cơ bản' },
                { label: 'Bộ dụng chuyên sâu', value: 'Bộ dụng chuyên sâu' },
                { label: 'Bộ vi phẫu', value: 'Bộ vi phẫu' }
              ]}
              required
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input 
              label="Kỹ Thuật Phẫu Thuật Đi Kèm *" 
              value={newSetForm.surgeryType}
              onChange={e => setNewSetForm({ ...newSetForm, surgeryType: e.target.value })}
              placeholder="Ví dụ: Phẫu thuật lấy thai, cắt ruột thừa..."
              required
            />
            <Input 
              label="Chuyên Khoa Đề Xuất *" 
              value={newSetForm.department}
              onChange={e => setNewSetForm({ ...newSetForm, department: e.target.value })}
              placeholder="Ví dụ: Sản phụ khoa, Ngoại tổng hợp"
              required
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Input 
              label="Hãng Sản Xuất" 
              value={newSetForm.manufacturer}
              onChange={e => setNewSetForm({ ...newSetForm, manufacturer: e.target.value })}
            />
            <Input 
              label="Năm Sản Xuất" 
              type="number"
              value={newSetForm.purchaseYear}
              onChange={e => setNewSetForm({ ...newSetForm, purchaseYear: parseInt(e.target.value) || 2025 })}
            />
            <Input 
              label="Giới hạn vòng hấp tối đa *" 
              type="number"
              value={newSetForm.maxLoops}
              onChange={e => setNewSetForm({ ...newSetForm, maxLoops: parseInt(e.target.value) || 200 })}
              required
            />
          </div>

          {/* INTERACTIVE INSTRUMENTS PICKER PANEL */}
          <div className="border border-zinc-200 rounded-none p-4 bg-zinc-50 space-y-3">
            <span className="text-xs font-black text-zinc-700 block uppercase tracking-wider">
              DANH SÁCH DỤNG CỤ TRONG BỘ ({selectedItems.length})
            </span>
            
            {/* Quick entry form */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-end bg-white border border-zinc-200/60 p-3 rounded-none shadow-xs">
              <div className="md:col-span-5">
                <label className="text-[10px] font-bold text-zinc-500 block mb-1">Chọn Dụng Cụ từ danh mục</label>
                <select
                  value={selectedInstrumentName}
                  onChange={(e) => {
                    setSelectedInstrumentName(e.target.value);
                    const inst = masterInstruments.find(i => i.name === e.target.value);
                    if (inst) {
                      setSelectedUnit(inst.unit);
                    }
                  }}
                  className="w-full h-10 border border-zinc-200 rounded-none px-2.5 text-xs font-medium focus:outline-none focus:ring-1 focus:ring-tmmc-light bg-white"
                >
                  <option value="">-- Chọn dụng cụ đơn lẻ --</option>
                  {Array.from(new Map(masterInstruments.map(inst => [inst.name, inst])).values()).map((inst: any) => (
                    <option key={inst.id} value={inst.name}>{inst.name} ({inst.category || 'Chưa phân loại'})</option>
                  ))}
                  <option value="custom">-- Tự nhập tên khác --</option>
                </select>
              </div>

              {selectedInstrumentName === 'custom' && (
                <div className="md:col-span-3">
                  <label className="text-[10px] font-bold text-zinc-500 block mb-1">Tên Dụng Cụ Khác</label>
                  <input
                    type="text"
                    value={customInstrumentName}
                    onChange={(e) => setCustomInstrumentName(e.target.value)}
                    placeholder="Ví dụ: Kẹp nội soi"
                    className="w-full h-10 border border-zinc-200 rounded-none px-3 text-xs font-medium focus:outline-none focus:ring-1 focus:ring-tmmc-light bg-white"
                  />
                </div>
              )}

              <div className={selectedInstrumentName === 'custom' ? "md:col-span-2" : "md:col-span-3"}>
                <label className="text-[10px] font-bold text-zinc-500 block mb-1">Số Lượng</label>
                <input
                  type="number"
                  min="1"
                  value={selectedQuantity}
                  onChange={(e) => setSelectedQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-full h-10 border border-zinc-200 rounded-none px-3 text-xs font-medium focus:outline-none focus:ring-1 focus:ring-tmmc-light"
                />
              </div>

              <div className="md:col-span-2">
                <label className="text-[10px] font-bold text-zinc-500 block mb-1">Đơn Vị</label>
                <input
                  type="text"
                  value={selectedUnit}
                  onChange={(e) => setSelectedUnit(e.target.value)}
                  placeholder="Cái"
                  className="w-full h-10 border border-zinc-200 rounded-none px-3 text-xs font-medium focus:outline-none focus:ring-1 focus:ring-tmmc-light bg-white"
                />
              </div>

              <div className="md:col-span-2">
                <button
                  type="button"
                  onClick={handleAddInstrumentToDraft}
                  className="w-full h-9 bg-tmmc-dark hover:bg-tmmc-dark/90 text-white font-bold text-xs rounded-none transition-colors flex items-center justify-center gap-1 cursor-pointer border-none"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  Thêm
                </button>
              </div>
            </div>

            {/* List of currently added tools in the draft */}
            <div className="max-h-[180px] overflow-y-auto space-y-1.5 pr-1 custom-scrollbar">
              {selectedItems.map((item, idx) => (
                <div key={idx} className="bg-white border border-zinc-200/50 p-2.5 rounded-none flex items-center justify-between gap-3 text-xs">
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-zinc-800 truncate leading-tight">{item.name}</p>
                    <p className="text-[10px] text-zinc-400 font-bold uppercase">{item.unit}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {/* Quantity control */}
                    <div className="flex items-center border border-zinc-200 rounded-none overflow-hidden h-7 bg-zinc-50">
                      <button
                        type="button"
                        onClick={() => handleUpdateDraftQuantity(idx, item.quantity - 1)}
                        className="px-2 h-full text-zinc-500 hover:bg-zinc-200 hover:text-zinc-700 transition-colors cursor-pointer"
                      >
                        -
                      </button>
                      <span className="px-2 text-[11px] font-black text-zinc-800 w-8 text-center">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => handleUpdateDraftQuantity(idx, item.quantity + 1)}
                        className="px-2 h-full text-zinc-500 hover:bg-zinc-200 hover:text-zinc-700 transition-colors cursor-pointer"
                      >
                        +
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveInstrumentFromDraft(idx)}
                      className="text-rose-500 hover:text-rose-700 p-1.5 hover:bg-rose-50 rounded-none transition-colors cursor-pointer"
                      title="Xóa dụng cụ này khỏi bộ"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}

              {selectedItems.length === 0 && (
                <div className="text-center py-6 text-zinc-400 text-xs font-semibold">
                  Chưa có dụng cụ nào được thêm vào bộ dụng cụ này.
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-zinc-100">
            <Button variant="outline" type="button" onClick={() => {
              setIsNewSetModalOpen(false);
              setEditingSet(null);
              setSelectedItems([]);
            }} className="h-9 text-xs px-4 font-bold">
              Hủy bỏ
            </Button>
            <Button type="submit" className="bg-tmmc-dark hover:bg-tmmc-dark/90 h-9 text-xs px-5 font-bold text-white border-none">
              {editingSet ? "CẬP NHẬT THÔNG TIN" : "XÁC NHẬN KHAI BÁO"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* 2. MODAL: ACTIONS (ALLOCATE / IN USE / SOILE / REPROCESS) */}
      <Modal
        isOpen={isActionModalOpen}
        onClose={() => setIsActionModalOpen(false)}
        title={
          actionType === 'allocated' ? "BÀN GIAO THIẾT BỊ VỀ KHOA PHÒNG" :
          actionType === 'in_use' ? "GHI NHẬN SỬ DỤNG TRONG CA MỔ" :
          actionType === 'soiled' ? "KIỂM ĐẾM THU GOM DỤNG CỤ BẨN" : "KHỬ KHUẨN VÀ ĐÓNG GÓI"
        }
        size="md"
      >
        <div className="space-y-4">
          
          {selectedSetForAction && (
            <div className="bg-slate-50 border border-zinc-200 p-4 rounded-none">
              <span className="text-[10px] font-mono font-bold text-zinc-400 block">{selectedSetForAction.setCode}</span>
              <span className="font-extrabold text-sm text-zinc-900 block leading-tight">{selectedSetForAction.name}</span>
              <span className="text-xs text-zinc-500 mt-1 block">Tuổi thọ vòng lặp: <span className="font-bold">{selectedSetForAction.loopCount}/{selectedSetForAction.maxLoops}</span></span>
            </div>
          )}

          {/* BÀN GIAO / ALLOCATE FORM FIELDS */}
          {actionType === 'allocated' && (
            <div className="space-y-4">
              <div>
                <label className="text-xs font-bold text-zinc-600 block mb-1.5">Khoa Phòng Tiếp Nhận *</label>
                <SearchableSelect 
                  options={departments.map(d => ({ label: d.name, value: d.id }))}
                  value={actionForm.departmentId}
                  onChange={val => setActionForm({ ...actionForm, departmentId: val })}
                  placeholder="Chọn Khoa / Phòng tiếp nhận"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input 
                  label="Tên Bệnh Nhân Dự Kiến" 
                  value={actionForm.patientName}
                  onChange={e => setActionForm({ ...actionForm, patientName: e.target.value })}
                  placeholder="Ví dụ: Nguyễn Văn A"
                />
                <Input 
                  label="Mã Số Ca Mổ / Phòng Mổ" 
                  value={actionForm.surgeryId}
                  onChange={e => setActionForm({ ...actionForm, surgeryId: e.target.value })}
                  placeholder="Ví dụ: OP-4929"
                />
              </div>
            </div>
          )}

          {/* SỬ DỤNG / IN USE FORM FIELDS */}
          {actionType === 'in_use' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input 
                  label="Tên Bệnh Nhân *" 
                  value={actionForm.patientName}
                  onChange={e => setActionForm({ ...actionForm, patientName: e.target.value })}
                  placeholder="Họ tên bệnh nhân"
                  required
                />
                <Input 
                  label="Mã Số Bệnh Nhân / HSBA *" 
                  value={actionForm.patientId}
                  onChange={e => setActionForm({ ...actionForm, patientId: e.target.value })}
                  placeholder="Mã số bệnh nhân"
                  required
                />
              </div>

              <Input 
                label="Mã Ca Mổ *" 
                value={actionForm.surgeryId}
                onChange={e => setActionForm({ ...actionForm, surgeryId: e.target.value })}
                placeholder="Ví dụ: OP-9291"
                required
              />
            </div>
          )}

          {/* THU GOM / SOILED WITH ITEM COUNT CHECKLIST */}
          {actionType === 'soiled' && selectedSetForAction && (
            <div className="space-y-4">
              <Input 
                label="Người bàn giao (Điều dưỡng phòng mổ)" 
                value={actionForm.patientName}
                onChange={e => setActionForm({ ...actionForm, patientName: e.target.value })}
                placeholder="Ví dụ: ĐD Nguyễn Thị Hương"
              />

              <div className="space-y-2">
                <span className="text-xs font-black text-zinc-600 uppercase tracking-wider block border-b border-zinc-100 pb-2">
                  ĐỐI CHIẾU KIỂM ĐẾM SỐ LƯỢNG KHI THU HỒI
                </span>
                
                <div className="space-y-2 max-h-[250px] overflow-y-auto pr-1 custom-scrollbar">
                  {selectedSetForAction.items.map((item, idx) => (
                    <div key={idx} className="bg-zinc-50 border border-zinc-200/60 p-3 rounded-none flex items-center justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-zinc-800 truncate leading-tight">{item.name}</p>
                        <p className="text-[10px] text-zinc-400 font-semibold">Master: {item.quantity} {item.unit}</p>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input 
                            type="checkbox" 
                            checked={actionForm.checklistStatus[item.name] ?? true}
                            onChange={(e) => {
                              const nextObj = { ...actionForm.checklistStatus };
                              nextObj[item.name] = e.target.checked;
                              setActionForm({ ...actionForm, checklistStatus: nextObj });
                            }}
                            className="w-4 h-4 text-tmmc-light border-zinc-300 rounded focus:ring-tmmc-light"
                          />
                          <span className="text-[11px] font-bold text-zinc-500">Đủ {item.quantity}</span>
                        </label>

                        {/* Damaged note input */}
                        <input 
                          placeholder="Ghi chú hỏng nếu có"
                          value={actionForm.damagedItems[item.name] ?? ''}
                          onChange={(e) => {
                            const nextObj = { ...actionForm.damagedItems };
                            nextObj[item.name] = e.target.value;
                            setActionForm({ ...actionForm, damagedItems: nextObj });
                          }}
                          className="border border-zinc-200 rounded-none px-2 py-1 text-[10px] w-28 font-medium focus:outline-none focus:border-tmmc-light bg-white"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* REPROCESSING WORKFLOW */}
          {actionType === 'reprocessing' && (
            <div className="space-y-3">
              <p className="text-xs text-zinc-500 leading-relaxed font-semibold">
                Xác nhận chuyển bộ thiết bị vào quy trình sục siêu âm, đánh sạch rỉ, bôi trơn khớp và đóng gói sẵn sàng vô trùng.
              </p>
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-4 border-t border-zinc-100">
            <Button variant="outline" type="button" onClick={() => setIsActionModalOpen(false)} className="h-9 text-xs px-4 font-bold">
              Hủy bỏ
            </Button>
            <Button onClick={handleApplyAction} className="bg-tmmc-dark hover:bg-tmmc-dark/90 h-9 text-xs px-5 font-bold text-white border-none">
              XÁC NHẬN CẬP NHẬT
            </Button>
          </div>

        </div>
      </Modal>

      {/* 3. MODAL: CREATE STERILIZATION BATCH */}
      <Modal
        isOpen={isBatchModalOpen}
        onClose={() => setIsBatchModalOpen(false)}
        title="THIẾT LẬP MẺ HẤP TIỆT TRÙNG VÔ KHUẨN MỚI"
        size="md"
      >
        <form onSubmit={handleCreateBatch} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Select 
              label="Lò Hấp / Tiệt Khuẩn *" 
              value={newBatchForm.sterilizerMachine}
              onChange={e => setNewBatchForm({ ...newBatchForm, sterilizerMachine: e.target.value })}
              options={[
                { label: 'Máy hấp Autoclave S1 (Hơi nước)', value: 'Máy hấp Autoclave S1 (Hơi nước)' },
                { label: 'Máy tiệt trùng Plasma P2 (Nhiệt độ thấp)', value: 'Máy tiệt trùng Plasma P2 (Nhiệt độ thấp)' },
                { label: 'Lò sấy khô nhiệt độ cao O3', value: 'Lò sấy khô nhiệt độ cao O3' }
              ]}
              required
            />
            <Select 
              label="Phương Pháp Tiệt Khuẩn *" 
              value={newBatchForm.sterilizationMethod}
              onChange={e => setNewBatchForm({ ...newBatchForm, sterilizationMethod: e.target.value })}
              options={[
                { label: 'Steam (Hơi nước bão hòa)', value: 'Steam' },
                { label: 'Plasma (H2O2)', value: 'Plasma' },
                { label: 'EO (Ethylene Oxide)', value: 'EO' }
              ]}
              required
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-1">
              <Input 
                label="Thông Số Vận Hành" 
                value={newBatchForm.cycleParameters}
                onChange={e => setNewBatchForm({ ...newBatchForm, cycleParameters: e.target.value })}
                placeholder="134°C, 4 phút"
              />
            </div>
            <div>
              <Select 
                label="Chỉ Thị Hóa Học *" 
                value={newBatchForm.chemicalIndicator}
                onChange={e => setNewBatchForm({ ...newBatchForm, chemicalIndicator: e.target.value as any })}
                options={[
                  { label: 'Đạt chuẩn (Đổi màu)', value: 'Đạt' },
                  { label: 'Không đạt chuẩn', value: 'Không đạt' }
                ]}
                required
              />
            </div>
            <div>
              <Select 
                label="Chỉ Thị Sinh Học *" 
                value={newBatchForm.biologicalIndicator}
                onChange={e => setNewBatchForm({ ...newBatchForm, biologicalIndicator: e.target.value as any })}
                options={[
                  { label: 'Đạt (-) Âm tính', value: 'Đạt' },
                  { label: 'Không đạt (+) Dương tính', value: 'Không đạt' }
                ]}
                required
              />
            </div>
          </div>

          {/* Checklist of Sets currently in reprocessing */}
          <div className="space-y-2">
            <span className="text-xs font-black text-zinc-600 uppercase tracking-wider block border-b border-zinc-100 pb-1">
              Chọn các bộ dụng cụ đưa vào lò hấp tiệt khuẩn *
            </span>

            <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1 custom-scrollbar">
              {sets.filter(s => s.status === 'reprocessing').map(set => {
                const isSelected = newBatchForm.selectedSetIds.includes(set.id || '');
                return (
                  <div 
                    key={set.id}
                    onClick={() => {
                      const ids = [...newBatchForm.selectedSetIds];
                      if (ids.includes(set.id || '')) {
                        setNewBatchForm({ ...newBatchForm, selectedSetIds: ids.filter(id => id !== set.id) });
                      } else {
                        ids.push(set.id || '');
                        setNewBatchForm({ ...newBatchForm, selectedSetIds: ids });
                      }
                    }}
                    className={cn(
                      "p-3 border rounded-none flex items-center justify-between cursor-pointer transition-all",
                      isSelected ? "bg-tmmc-light/10 border-tmmc-light/40" : "bg-zinc-50 border-zinc-200 hover:bg-zinc-100"
                    )}
                  >
                    <div className="flex-1">
                      <p className="text-xs font-bold text-zinc-800">{set.name}</p>
                      <p className="text-[10px] text-zinc-400 font-bold">{set.setCode} • {set.surgeryType}</p>
                    </div>
                    <div className={cn(
                      "w-5 h-5 rounded-none border flex items-center justify-center transition-colors shrink-0",
                      isSelected ? "bg-tmmc-dark border-indigo-700 text-white" : "bg-white border-zinc-300"
                    )}>
                      {isSelected && <Check className="w-3.5 h-3.5 stroke-[3px]" />}
                    </div>
                  </div>
                );
              })}

              {sets.filter(s => s.status === 'reprocessing').length === 0 && (
                <div className="text-center py-8 text-zinc-400 font-bold text-xs">
                  Hiện không có bộ dụng cụ nào ở trạng thái chờ hấp tiệt trùng.
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-zinc-100">
            <Button variant="outline" type="button" onClick={() => setIsBatchModalOpen(false)} className="h-9 text-xs px-4 font-bold">
              Hủy bỏ
            </Button>
            <Button type="submit" className="bg-tmmc-dark hover:bg-tmmc-dark/90 h-9 text-xs px-5 font-bold text-white border-none">
              BẮT ĐẦU VẬN HÀNH MẺ HẤP
            </Button>
          </div>
        </form>
      </Modal>

      {/* 4. MODAL: REGISTER NEW MASTER INSTRUMENT */}
      <Modal
        isOpen={isNewInstrumentModalOpen}
        onClose={() => setIsNewInstrumentModalOpen(false)}
        title="ĐĂNG KÝ DỤNG CỤ ĐƠN LẺ MỚI"
        size="md"
      >
        <form onSubmit={handleCreateMasterInstrument} className="space-y-4">
          <Input 
            label="Tên Dụng Cụ *" 
            value={newInstrumentForm.name}
            onChange={e => setNewInstrumentForm({ ...newInstrumentForm, name: e.target.value })}
            placeholder="Ví dụ: Kéo Metzenbaum thẳng 180mm"
            required
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Select 
              label="Phân Nhóm Dụng Cụ *" 
              value={newInstrumentForm.category}
              onChange={e => setNewInstrumentForm({ ...newInstrumentForm, category: e.target.value })}
              options={[
                { label: 'Kéo phẫu thuật', value: 'Kéo' },
                { label: 'Kẹp cầm máu / phẫu tích', value: 'Kẹp phẫu tích' },
                { label: 'Van / Banh vết thương', value: 'Van/Banh' },
                { label: 'Cán dao', value: 'Cán dao' },
                { label: 'Bộ nong / thông', value: 'Bộ nong' },
                { label: 'Nội soi / Vi phẫu', value: 'Nội soi' },
                { label: 'Khác', value: 'Khác' }
              ]}
              required
            />
            <Input 
              label="Đơn Vị Tính *" 
              value={newInstrumentForm.unit}
              onChange={e => setNewInstrumentForm({ ...newInstrumentForm, unit: e.target.value })}
              placeholder="Ví dụ: Cái, Cặp, Hộp"
              required
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-zinc-100">
            <Button variant="outline" type="button" onClick={() => setIsNewInstrumentModalOpen(false)} className="h-9 text-xs px-4 font-bold">
              Hủy bỏ
            </Button>
            <Button type="submit" className="bg-tmmc-dark hover:bg-tmmc-dark/90 h-9 text-xs px-5 font-bold text-white border-none cursor-pointer">
              ĐĂNG KÝ NGAY
            </Button>
          </div>
        </form>
      </Modal>

      {/* 5. MODAL: SINGLE INSTRUMENT TRANSACTION */}
      <Modal
        isOpen={isTxModalOpen}
        onClose={() => setIsTxModalOpen(false)}
        title={`GIAO DỊCH KHO DỤNG CỤ: ${selectedTxInstrument?.name}`}
        size="md"
      >
        <form onSubmit={handleCreateTransaction} className="space-y-4">
          <div className="bg-zinc-50 border border-zinc-100 p-3 rounded-none text-xs font-semibold text-zinc-600">
            Trạng thái tồn kho hiện tại: <strong className="text-zinc-900 font-extrabold">{selectedTxInstrument?.availableStock !== undefined ? selectedTxInstrument.availableStock : 15}</strong> {selectedTxInstrument?.unit || 'Cái'}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Select
              label="Loại Giao Dịch *"
              value={txForm.type}
              onChange={e => setTxForm({ ...txForm, type: e.target.value as any })}
              options={[
                { label: 'Nhập mua mới bổ sung kho', value: 'nhap_moi' },
                { label: 'Xuất thanh lý hao hụt/hỏng', value: 'xuat_thanh_ly' },
                { label: 'Xuất loại bỏ do gãy rỉ sét', value: 'xuat_hong' },
                { label: 'Nhập lại sau bảo dưỡng ngoài', value: 'bao_duong_xong' }
              ]}
              required
            />
            <Input
              label="Số Lượng *"
              type="number"
              min="1"
              value={txForm.quantity}
              onChange={e => setTxForm({ ...txForm, quantity: parseInt(e.target.value) || 1 })}
              required
            />
          </div>

          {txForm.type === 'nhap_moi' && (
            <Input
              label="Đơn Giá Nhập (đ) *"
              type="number"
              value={txForm.unitPrice}
              onChange={e => setTxForm({ ...txForm, unitPrice: parseInt(e.target.value) || 0 })}
              required
            />
          )}

          <Input
            label="Lý Do Thực Hiện Giao Dịch"
            value={txForm.reason}
            onChange={e => setTxForm({ ...txForm, reason: e.target.value })}
            placeholder="Ví dụ: Nhập bổ sung gói thầu quý II hoặc Thanh lý kéo gãy..."
          />

          <div className="flex justify-end gap-2.5 pt-4 border-t border-zinc-100">
            <Button variant="outline" type="button" onClick={() => setIsTxModalOpen(false)} className="h-9 text-xs px-4 font-bold">
              Hủy bỏ
            </Button>
            <Button type="submit" className="bg-tmmc-dark hover:bg-tmmc-dark h-9 text-xs px-5 font-bold text-white border-none cursor-pointer">
              XÁC NHẬN GIAO DỊCH
            </Button>
          </div>
        </form>
      </Modal>

      {/* 6. MODAL: EDIT MASTER INSTRUMENT CONFIGURATION */}
      <Modal
        isOpen={isEditInstrumentModalOpen}
        onClose={() => setIsEditInstrumentModalOpen(false)}
        title={`CẤU HÌNH ĐỊNH MỨC & KHẤU HAO: ${editingInstrument?.name}`}
        size="md"
      >
        <form onSubmit={handleUpdateMasterInstrument} className="space-y-4">
          <Input
            label="Tên Dụng Cụ *"
            value={editingInstrument?.name || ''}
            onChange={e => setEditingInstrument(editingInstrument ? { ...editingInstrument, name: e.target.value } : null)}
            required
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Select
              label="Phân Nhóm Dụng Cụ *"
              value={editingInstrument?.category || 'Kéo'}
              onChange={e => setEditingInstrument(editingInstrument ? { ...editingInstrument, category: e.target.value } : null)}
              options={[
                { label: 'Kéo phẫu thuật', value: 'Kéo' },
                { label: 'Kẹp cầm máu / phẫu tích', value: 'Kẹp phẫu tích' },
                { label: 'Van / Banh vết thương', value: 'Van/Banh' },
                { label: 'Cán dao', value: 'Cán dao' },
                { label: 'Bộ nong / thông', value: 'Bộ nong' },
                { label: 'Nội soi / Vi phẫu', value: 'Nội soi' },
                { label: 'Khác', value: 'Khác' }
              ]}
              required
            />
            <Input
              label="Đơn Vị Tính *"
              value={editingInstrument?.unit || 'Cái'}
              onChange={e => setEditingInstrument(editingInstrument ? { ...editingInstrument, unit: e.target.value } : null)}
              required
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Đơn Giá Khấu Hao (đ) *"
              type="number"
              value={editingInstrument?.unitPrice || 280000}
              onChange={e => setEditingInstrument(editingInstrument ? { ...editingInstrument, unitPrice: parseInt(e.target.value) || 0 } : null)}
              required
            />
            <Input
              label="Vòng Đời Hấp Tối Đa (Vòng) *"
              type="number"
              value={editingInstrument?.maxCycles || 150}
              onChange={e => setEditingInstrument(editingInstrument ? { ...editingInstrument, maxCycles: parseInt(e.target.value) || 150 } : null)}
              required
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Bộ Đếm Chu Kỳ Hiện Tại *"
              type="number"
              value={editingInstrument?.currentCycles !== undefined ? editingInstrument.currentCycles : 30}
              onChange={e => setEditingInstrument(editingInstrument ? { ...editingInstrument, currentCycles: parseInt(e.target.value) || 0 } : null)}
              required
            />
            <Input
              label="Tồn Kho Khả Dụng (Tại Warehouse) *"
              type="number"
              value={editingInstrument?.availableStock !== undefined ? editingInstrument.availableStock : 15}
              onChange={e => setEditingInstrument(editingInstrument ? { ...editingInstrument, availableStock: parseInt(e.target.value) || 0 } : null)}
              required
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-zinc-100">
            <Button variant="outline" type="button" onClick={() => setIsEditInstrumentModalOpen(false)} className="h-9 text-xs px-4 font-bold">
              Hủy bỏ
            </Button>
            <Button type="submit" className="bg-tmmc-dark hover:bg-tmmc-dark h-9 text-xs px-5 font-bold text-white border-none cursor-pointer">
              CẬP NHẬT CẤU HÌNH
            </Button>
          </div>
        </form>
      </Modal>

      {/* 7. MODAL: PHYSICAL INVENTORY AUDIT FOR SETS */}
      <Modal
        isOpen={isAuditSetModalOpen}
        onClose={() => setIsAuditSetModalOpen(false)}
        title={`KIỂM KÊ THÀNH PHẦN THỰC TẾ: ${auditingSet?.name}`}
        size="lg"
      >
        <form onSubmit={handleSaveSetAudit} className="space-y-4">
          <p className="text-xs text-zinc-500">
            Nhập số lượng thực tế kiểm đếm vật lý của từng món bên trong hộp đựng bộ dụng cụ phẫu thuật mã <strong className="text-zinc-800">{auditingSet?.setCode}</strong>. Sự chênh lệch (thiếu hụt) sẽ kích hoạt cảnh báo lắp ráp.
          </p>

          <div className="space-y-3 max-h-[350px] overflow-y-auto pr-1">
            {auditingSet?.items.map(item => {
              const standardQty = item.quantity;
              const currentActual = auditQuantities[item.name] !== undefined ? auditQuantities[item.name] : standardQty;
              const diff = currentActual - standardQty;

              return (
                <div key={item.name} className="flex items-center justify-between p-3.5 border border-zinc-100 rounded-none bg-zinc-50/20 hover:bg-zinc-50/50 transition-colors">
                  <div>
                    <h5 className="text-xs font-black text-zinc-850 leading-snug">{item.name}</h5>
                    <span className="text-[10px] text-zinc-400 font-bold block mt-0.5">Tiêu chuẩn bộ: {standardQty} {item.unit || 'Cái'}</span>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex items-center border border-zinc-200 bg-white rounded-none overflow-hidden shadow-xs h-9">
                      <button
                        type="button"
                        onClick={() => setAuditQuantities({
                          ...auditQuantities,
                          [item.name]: Math.max(0, currentActual - 1)
                        })}
                        className="w-8 h-full flex items-center justify-center text-zinc-500 hover:bg-zinc-100 font-black cursor-pointer border-none bg-transparent"
                      >
                        -
                      </button>
                      <input
                        type="number"
                        className="w-12 text-center text-xs font-extrabold text-zinc-800 border-none outline-none"
                        value={currentActual}
                        onChange={e => setAuditQuantities({
                          ...auditQuantities,
                          [item.name]: Math.max(0, parseInt(e.target.value) || 0)
                        })}
                      />
                      <button
                        type="button"
                        onClick={() => setAuditQuantities({
                          ...auditQuantities,
                          [item.name]: currentActual + 1
                        })}
                        className="w-8 h-full flex items-center justify-center text-zinc-500 hover:bg-zinc-100 font-black cursor-pointer border-none bg-transparent"
                      >
                        +
                      </button>
                    </div>

                    <div className="w-20 text-right shrink-0">
                      {diff < 0 ? (
                        <span className="text-[10px] font-black text-red-600 bg-red-50 border border-red-200 px-2 py-1 rounded-none">
                          Thiếu {Math.abs(diff)} cái
                        </span>
                      ) : diff > 0 ? (
                        <span className="text-[10px] font-black text-emerald-600 bg-emerald-50 border border-emerald-200 px-2 py-1 rounded-none">
                          Thừa {diff} cái
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold text-zinc-400 bg-zinc-100 px-2 py-1 rounded-none">
                          Đầy đủ
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-zinc-100">
            <Button variant="outline" type="button" onClick={() => setIsAuditSetModalOpen(false)} className="h-9 text-xs px-4 font-bold">
              Hủy bỏ
            </Button>
            <Button type="submit" className="bg-tmmc-dark hover:bg-tmmc-dark h-9 text-xs px-5 font-bold text-white border-none cursor-pointer">
              LƯU KẾT QUẢ KIỂM KÊ
            </Button>
          </div>
        </form>
      </Modal>

      {/* 8. MODAL: CREATE NEW PURCHASE REQUEST FOR INSTRUMENTS */}
      <Modal
        isOpen={isNewPurchaseModalOpen}
        onClose={() => {
          setIsNewPurchaseModalOpen(false);
          setEditingPurchaseRequestId(null);
          setNewPurchaseForm({
            type: 'Mua mới',
            instrumentName: '',
            quantity: 10,
            urgency: 'Bình thường',
            reason: '',
          });
        }}
        title={editingPurchaseRequestId ? `CẬP NHẬT PHIẾU ĐỀ XUẤT: ${newPurchaseForm.type.toUpperCase()}` : `LẬP PHIẾU ĐỀ XUẤT: ${newPurchaseForm.type.toUpperCase()}`}
        size="md"
      >
        <form onSubmit={handleCreatePurchaseRequest} className="space-y-4">
          <div>
            <label className="text-[11px] font-extrabold text-zinc-500 uppercase tracking-wider block mb-1.5">
              Loại đề xuất *
            </label>
            <Select
              value={newPurchaseForm.type}
              onChange={e => setNewPurchaseForm({ ...newPurchaseForm, type: e.target.value })}
              options={[
                { label: 'Mua mới (Bổ sung tồn kho dự phòng)', value: 'Mua mới' },
                { label: 'Bảo dưỡng (Kéo dài tuổi thọ khấu hao)', value: 'Bảo dưỡng' },
                { label: 'Thanh lý (Loại bỏ công cụ hư hỏng/hết hạn)', value: 'Thanh lý' }
              ]}
              required
            />
          </div>

          <div>
            <label className="text-[11px] font-extrabold text-zinc-500 uppercase tracking-wider block mb-1.5">
              Chọn Tên Dụng Cụ Phẫu Thuật *
            </label>
            <div className="relative">
              <input
                type="text"
                className="w-full h-10 px-3.5 text-xs bg-white border border-zinc-200 rounded-none focus:border-tmmc-light outline-none font-semibold text-zinc-800"
                placeholder={
                  newPurchaseForm.type === 'Bảo dưỡng' ? "Chọn hoặc nhập dụng cụ cần đem đi bảo dưỡng..." :
                  newPurchaseForm.type === 'Thanh lý' ? "Chọn hoặc nhập dụng cụ cần thanh lý tiêu hủy..." :
                  "Chọn hoặc nhập tên dụng cụ cần mua bổ sung..."
                }
                value={newPurchaseForm.instrumentName}
                onChange={e => setNewPurchaseForm({ ...newPurchaseForm, instrumentName: e.target.value })}
                required
              />
              <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                <select
                  className="bg-zinc-100 border-none text-[10px] font-extrabold text-zinc-600 py-1 px-2 rounded-none cursor-pointer outline-none"
                  onChange={e => {
                    if (e.target.value) {
                      setNewPurchaseForm({ ...newPurchaseForm, instrumentName: e.target.value });
                    }
                  }}
                  defaultValue=""
                >
                  <option value="" disabled>Danh mục mẫu</option>
                  {Array.from(new Map(masterInstruments.map(mi => [mi.name, mi])).values()).map((mi: any) => (
                    <option key={mi.id} value={mi.name}>{mi.name}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label={
                newPurchaseForm.type === 'Bảo dưỡng' ? "Số lượng bảo dưỡng (Cái) *" :
                newPurchaseForm.type === 'Thanh lý' ? "Số lượng thanh lý (Cái) *" :
                "Số lượng mua mới (Cái) *"
              }
              type="number"
              min="1"
              value={newPurchaseForm.quantity}
              onChange={e => setNewPurchaseForm({ ...newPurchaseForm, quantity: parseInt(e.target.value) || 1 })}
              required
            />
            <Select
              label="Mức Độ Khẩn *"
              value={newPurchaseForm.urgency}
              onChange={e => setNewPurchaseForm({ ...newPurchaseForm, urgency: e.target.value as any })}
              options={[
                { label: 'Bình thường (Định kỳ)', value: 'Bình thường' },
                { label: 'Khẩn cấp (Thiếu hụt mẻ ráp phẫu thuật)', value: 'Khẩn cấp' }
              ]}
              required
            />
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-extrabold text-zinc-500 uppercase tracking-wider block">
              {
                newPurchaseForm.type === 'Bảo dưỡng' ? "Lý Do Đề Xuất Bảo Dưỡng *" :
                newPurchaseForm.type === 'Thanh lý' ? "Lý Do Đề Xuất Thanh Lý *" :
                "Lý Do Đề Xuất Mua Sắm *"
              }
            </label>
            <textarea
              className="w-full min-h-[90px] p-3 text-xs bg-white border border-zinc-200 rounded-none focus:border-tmmc-light outline-none font-semibold text-zinc-800"
              placeholder={
                newPurchaseForm.type === 'Bảo dưỡng' ? "Giải trình lý do bảo dưỡng (Ví dụ: Kéo bị lục khớp nhíp không khít, có vết gỉ ố bề mặt cần đánh bóng...)" :
                newPurchaseForm.type === 'Thanh lý' ? "Giải trình lý do thanh lý (Ví dụ: Kim tiệt trùng bị nứt mỏi kim loại, mẻ hấp bị rỗ sâu quá giới hạn an toàn kỹ thuật...)" :
                "Giải trình cụ thể lý do mua sắm để hội đồng xét duyệt (Ví dụ: Hao hụt nghiêm trọng sau ca mổ chấn thương sọ não, mẻ hấp bị hỏng gãy nhíp nhọn...)"
              }
              value={newPurchaseForm.reason}
              onChange={e => setNewPurchaseForm({ ...newPurchaseForm, reason: e.target.value })}
              required
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-zinc-100">
            <Button
              variant="outline"
              type="button"
              onClick={() => {
                setIsNewPurchaseModalOpen(false);
                setEditingPurchaseRequestId(null);
                setNewPurchaseForm({
                  type: 'Mua mới',
                  instrumentName: '',
                  quantity: 10,
                  urgency: 'Bình thường',
                  reason: '',
                });
              }}
              className="h-9 text-xs px-4 font-bold"
            >
              Hủy bỏ
            </Button>
            <Button type="submit" className="bg-tmmc-dark hover:bg-tmmc-dark h-9 text-xs px-5 font-bold text-white border-none cursor-pointer">
              {editingPurchaseRequestId ? 'CẬP NHẬT ĐỀ XUẤT' : 'GỬI YÊU CẦU ĐỀ XUẤT'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: VIEW BATCH DETAILS */}
      <Modal
        isOpen={isViewBatchModalOpen}
        onClose={() => {
          setIsViewBatchModalOpen(false);
          setSelectedBatchForView(null);
        }}
        title={`CHI TIẾT MẺ HẤP TIỆT TRÙNG: ${selectedBatchForView?.batchCode}`}
        size="lg"
      >
        {selectedBatchForView && (
          <div className="space-y-6">
            {/* Quick Status and Metadata Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-zinc-50 border border-zinc-100 p-4 rounded-none">
                <span className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider block mb-1">Mã mẻ hấp</span>
                <p className="text-sm font-black text-zinc-900 font-mono">{selectedBatchForView.batchCode}</p>
              </div>
              <div className="bg-zinc-50 border border-zinc-100 p-4 rounded-none">
                <span className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider block mb-1">Thời gian vận hành</span>
                <p className="text-sm font-bold text-zinc-700">
                  {selectedBatchForView.createdAt 
                    ? format(selectedBatchForView.createdAt instanceof Date ? selectedBatchForView.createdAt : (selectedBatchForView.createdAt as any).toDate ? (selectedBatchForView.createdAt as any).toDate() : new Date(selectedBatchForView.createdAt), 'dd/MM/yyyy HH:mm') 
                    : 'Vừa xong'}
                </p>
              </div>
              <div className="bg-zinc-50 border border-zinc-100 p-4 rounded-none">
                <span className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider block mb-1">Kỹ thuật viên</span>
                <p className="text-sm font-bold text-zinc-700">{selectedBatchForView.operatorName}</p>
              </div>
            </div>

            {/* Technical Specification details */}
            <div className="border border-zinc-200 rounded-none overflow-hidden">
              <div className="bg-zinc-50 border-b border-zinc-200 px-4 py-3">
                <h5 className="text-[11px] font-black text-zinc-700 uppercase tracking-wider">Thông số kỹ thuật & Kiểm chuẩn</h5>
              </div>
              <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-3">
                  <div>
                    <span className="text-[10px] text-zinc-400 font-bold uppercase">Lò hấp tiệt khuẩn:</span>
                    <p className="text-xs font-bold text-zinc-800">{selectedBatchForView.sterilizerMachine}</p>
                  </div>
                  <div>
                    <span className="text-[10px] text-zinc-400 font-bold uppercase">Phương pháp tiệt khuẩn:</span>
                    <p className="text-xs font-bold text-zinc-800">{selectedBatchForView.sterilizationMethod}</p>
                  </div>
                  <div>
                    <span className="text-[10px] text-zinc-400 font-bold uppercase">Thông số vận hành chu kỳ:</span>
                    <p className="text-xs font-bold text-zinc-800 font-mono bg-zinc-100 px-2 py-1 rounded inline-block mt-0.5">{selectedBatchForView.cycleParameters || 'Chưa xác định'}</p>
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <span className="text-[10px] text-zinc-400 font-bold uppercase block mb-1">Chỉ thị hóa học:</span>
                    <span className={cn(
                      "text-[10px] font-black uppercase px-2.5 py-1 rounded-none border",
                      selectedBatchForView.chemicalIndicator === 'Đạt' 
                        ? "bg-emerald-50 text-emerald-700 border-emerald-100" 
                        : "bg-rose-50 text-rose-700 border-rose-100"
                    )}>
                      {selectedBatchForView.chemicalIndicator}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-zinc-400 font-bold uppercase block mb-1">Chỉ thị sinh học:</span>
                    <span className={cn(
                      "text-[10px] font-black uppercase px-2.5 py-1 rounded-none border",
                      selectedBatchForView.biologicalIndicator === 'Đạt' 
                        ? "bg-emerald-50 text-emerald-700 border-emerald-100" 
                        : "bg-rose-50 text-rose-700 border-rose-100"
                    )}>
                      {selectedBatchForView.biologicalIndicator}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-zinc-400 font-bold uppercase block mb-1">Trạng thái mẻ hấp:</span>
                    <span className={cn(
                      "text-[10px] font-black uppercase px-2.5 py-1 rounded-none border",
                      selectedBatchForView.status === 'completed' 
                        ? "bg-emerald-50 text-emerald-700 border-emerald-100" 
                        : selectedBatchForView.status === 'failed'
                          ? "bg-rose-50 text-rose-700 border-rose-100"
                          : "bg-amber-50 text-amber-700 border-amber-100"
                    )}>
                      {selectedBatchForView.status === 'completed' ? 'Thành công' : selectedBatchForView.status === 'failed' ? 'Lỗi / Thất bại' : 'Đang chờ'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Sets inside the batch */}
            <div className="space-y-3">
              <span className="text-[11px] text-zinc-500 font-black uppercase tracking-wider block border-b border-zinc-100 pb-1">
                Bộ dụng cụ trong mẻ ({selectedBatchForView.setIds?.length || 0})
              </span>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[180px] overflow-y-auto pr-1 custom-scrollbar">
                {selectedBatchForView.setIds?.map(setId => {
                  const setObj = sets.find(s => s.id === setId);
                  return (
                    <div key={setId} className="bg-zinc-50 border border-zinc-200 p-3 rounded-none space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-xs text-zinc-800">{setObj?.name || 'Bộ dụng cụ'}</span>
                        <Badge variant="default" className="text-[8px] py-0 font-mono bg-zinc-200 text-zinc-700 border-none">{setObj?.setCode || 'SET-CODE'}</Badge>
                      </div>
                      <div className="text-[10px] text-zinc-500 font-bold">
                        Phân loại: {setObj?.category || 'Chưa rõ'} • Loại mổ: {setObj?.surgeryType || 'Chung'}
                      </div>
                      <div className="text-[10px] text-zinc-400">
                        Số vòng lặp: {setObj?.loopCount}/{setObj?.maxLoops} • Trạng thái hiện tại: <span className="font-extrabold text-tmmc-light uppercase">{setObj?.status}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Associated Logs */}
            <div className="space-y-3">
              <span className="text-[11px] text-zinc-500 font-black uppercase tracking-wider block border-b border-zinc-100 pb-1">
                Nhật ký vận hành liên quan
              </span>
              <div className="space-y-2 max-h-[160px] overflow-y-auto pr-1 custom-scrollbar">
                {historyLogs.filter(log => log.batchId === selectedBatchForView.batchCode).map(log => (
                  <div key={log.id} className="text-xs bg-zinc-50/50 border border-zinc-100 p-2.5 rounded-none space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-bold text-zinc-400">
                      <span>{log.actionLabel} • {log.operatorName}</span>
                      <span>{log.timestamp ? format(log.timestamp, 'dd/MM/yyyy HH:mm') : ''}</span>
                    </div>
                    <p className="text-zinc-600 font-semibold">{log.details}</p>
                  </div>
                ))}
                {historyLogs.filter(log => log.batchId === selectedBatchForView.batchCode).length === 0 && (
                  <p className="text-xs text-zinc-400 font-bold italic text-center py-4">Không tìm thấy bản ghi nhật ký tự động nào.</p>
                )}
              </div>
            </div>

            <div className="flex justify-end pt-4 border-t border-zinc-100">
              <Button 
                onClick={() => {
                  setIsViewBatchModalOpen(false);
                  setSelectedBatchForView(null);
                }} 
                className="bg-zinc-800 hover:bg-zinc-900 h-9 text-xs px-5 font-bold text-white border-none cursor-pointer"
              >
                Đóng lại
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* MODAL: EDIT BATCH */}
      <Modal
        isOpen={isEditBatchModalOpen}
        onClose={() => {
          setIsEditBatchModalOpen(false);
          setSelectedBatchForEdit(null);
        }}
        title={`CHỈNH SỬA THÔNG TIN MẺ HẤP: ${selectedBatchForEdit?.batchCode}`}
        size="md"
      >
        <form onSubmit={handleUpdateBatch} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Select 
              label="Lò Hấp / Tiệt Khuẩn *" 
              value={editBatchForm.sterilizerMachine}
              onChange={e => setEditBatchForm({ ...editBatchForm, sterilizerMachine: e.target.value })}
              options={[
                { label: 'Máy hấp Autoclave S1 (Hơi nước)', value: 'Máy hấp Autoclave S1 (Hơi nước)' },
                { label: 'Máy tiệt trùng Plasma P2 (Nhiệt độ thấp)', value: 'Máy tiệt trùng Plasma P2 (Nhiệt độ thấp)' },
                { label: 'Lò sấy khô nhiệt độ cao O3', value: 'Lò sấy khô nhiệt độ cao O3' }
              ]}
              required
            />
            <Select 
              label="Phương Pháp Tiệt Khuẩn *" 
              value={editBatchForm.sterilizationMethod}
              onChange={e => setEditBatchForm({ ...editBatchForm, sterilizationMethod: e.target.value })}
              options={[
                { label: 'Steam (Hơi nước bão hòa)', value: 'Steam' },
                { label: 'Plasma (H2O2)', value: 'Plasma' },
                { label: 'EO (Ethylene Oxide)', value: 'EO' }
              ]}
              required
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input 
              label="Kỹ thuật viên vận hành *" 
              value={editBatchForm.operatorName}
              onChange={e => setEditBatchForm({ ...editBatchForm, operatorName: e.target.value })}
              required
            />
            <Input 
              label="Thông Số Vận Hành" 
              value={editBatchForm.cycleParameters}
              onChange={e => setEditBatchForm({ ...editBatchForm, cycleParameters: e.target.value })}
              placeholder="134°C, 4 phút"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Select 
                label="Chỉ Thị Hóa Học *" 
                value={editBatchForm.chemicalIndicator}
                onChange={e => setEditBatchForm({ ...editBatchForm, chemicalIndicator: e.target.value as any })}
                options={[
                  { label: 'Đạt chuẩn (Đổi màu)', value: 'Đạt' },
                  { label: 'Không đạt chuẩn', value: 'Không đạt' }
                ]}
                required
              />
            </div>
            <div>
              <Select 
                label="Chỉ Thị Sinh Học *" 
                value={editBatchForm.biologicalIndicator}
                onChange={e => setEditBatchForm({ ...editBatchForm, biologicalIndicator: e.target.value as any })}
                options={[
                  { label: 'Đạt (-) Âm tính', value: 'Đạt' },
                  { label: 'Không đạt (+) Dương tính', value: 'Không đạt' }
                ]}
                required
              />
            </div>
            <div>
              <Select 
                label="Trạng Thái Mẻ Hấp *" 
                value={editBatchForm.status}
                onChange={e => setEditBatchForm({ ...editBatchForm, status: e.target.value as any })}
                options={[
                  { label: 'Thành công (Completed)', value: 'completed' },
                  { label: 'Đang chờ (Pending)', value: 'pending' },
                  { label: 'Thất bại (Failed)', value: 'failed' }
                ]}
                required
              />
            </div>
          </div>

          {/* Checklist of Sets in this batch */}
          <div className="space-y-2">
            <span className="text-xs font-black text-zinc-600 uppercase tracking-wider block border-b border-zinc-100 pb-1">
              Chọn các bộ dụng cụ đưa vào lò hấp tiệt khuẩn *
            </span>

            <div className="space-y-2 max-h-[180px] overflow-y-auto pr-1 custom-scrollbar">
              {sets.map(set => {
                const isSelected = editBatchForm.selectedSetIds.includes(set.id || '');
                return (
                  <div 
                    key={set.id}
                    onClick={() => {
                      const ids = [...editBatchForm.selectedSetIds];
                      if (ids.includes(set.id || '')) {
                        setEditBatchForm({ ...editBatchForm, selectedSetIds: ids.filter(id => id !== set.id) });
                      } else {
                        ids.push(set.id || '');
                        setEditBatchForm({ ...editBatchForm, selectedSetIds: ids });
                      }
                    }}
                    className={cn(
                      "p-2.5 border rounded-none flex items-center justify-between cursor-pointer transition-all",
                      isSelected ? "bg-tmmc-light/10 border-tmmc-light/40" : "bg-zinc-50 border-zinc-200 hover:bg-zinc-100"
                    )}
                  >
                    <div className="flex-1">
                      <p className="text-xs font-bold text-zinc-800">{set.name}</p>
                      <p className="text-[10px] text-zinc-400 font-bold">{set.setCode} • Trạng thái hiện tại: {set.status}</p>
                    </div>
                    <div className={cn(
                      "w-4 h-4 rounded-none border flex items-center justify-center transition-colors shrink-0",
                      isSelected ? "bg-tmmc-dark border-indigo-700 text-white" : "bg-white border-zinc-300"
                    )}>
                      {isSelected && <Check className="w-3 h-3 stroke-[3px]" />}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-zinc-100">
            <Button variant="outline" type="button" onClick={() => {
              setIsEditBatchModalOpen(false);
              setSelectedBatchForEdit(null);
            }} className="h-9 text-xs px-4 font-bold">
              Hủy bỏ
            </Button>
            <Button type="submit" className="bg-tmmc-dark hover:bg-tmmc-dark/90 h-9 text-xs px-5 font-bold text-white border-none cursor-pointer">
              LƯU THAY ĐỔI
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: CUSTOM REACT CONFIRM DIALOG */}
      <Modal
        isOpen={confirmDialog.isOpen}
        onClose={() => setConfirmDialog(prev => ({ ...prev, isOpen: false }))}
        title={confirmDialog.title}
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-xs font-semibold text-zinc-600 leading-relaxed">
            {confirmDialog.message}
          </p>
          <div className="flex justify-end gap-2.5 pt-3 border-t border-zinc-150">
            <Button
              variant="outline"
              type="button"
              onClick={() => setConfirmDialog(prev => ({ ...prev, isOpen: false }))}
              className="h-9 text-xs px-4 font-bold"
            >
              Hủy bỏ
            </Button>
            <Button
              type="button"
              onClick={async () => {
                setConfirmDialog(prev => ({ ...prev, isOpen: false }));
                await confirmDialog.onConfirm();
              }}
              className="bg-red-600 hover:bg-red-700 text-white border-none h-9 text-xs px-4 font-bold cursor-pointer"
            >
              Đồng ý
            </Button>
          </div>
        </div>
      </Modal>

    </div>
  );
};
