import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Activity, 
  Plus, 
  Search, 
  Filter, 
  Calendar, 
  Clock, 
  AlertTriangle, 
  CheckCircle2, 
  RefreshCw, 
  User, 
  ArrowLeftRight, 
  Truck,
  PackageCheck, 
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
  Wrench,
  AlertCircle,
  FileText,
  MapPin,
  TrendingDown,
  Upload,
  UserCheck,
  ShieldAlert,
  Settings,
  Sliders,
  Warehouse,
  Folder,
  FolderOpen,
  ChevronRight,
  Grid,
  List,
  LayoutDashboard,
  BarChart2,
  FileSpreadsheet
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const cn = (...classes: (string | boolean | undefined | null)[]) => classes.filter(Boolean).join(' ');
import * as XLSX from 'xlsx';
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
  deleteDoc,
  setDoc,
  where
} from 'firebase/firestore';
import { db, handleDbError as handleFirestoreError } from '../lib/db';
import { useDatabase } from './FirebaseProvider';
import { OperationType, UserProfile, Department } from '../types';
import { Card, Badge, Button, Input, Modal, Select, Textarea, SearchableSelect } from './UI';
import { format, differenceInMonths, parseISO, addMonths } from 'date-fns';
import { vi } from 'date-fns/locale';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, LineChart, Line, Legend, PieChart, Pie, Cell } from 'recharts';

interface MedicalEquipmentManagementProps {
  users: UserProfile[];
  departments: Department[];
  currentUser: UserProfile;
}

// Medical Device type
export interface MedicalDevice {
  id: string;
  name: string;
  code: string; // Unique asset code (e.g., TBYT-2026-0001)
  model: string;
  serialNumber: string;
  manufacturer: string;
  origin: string; // Country of manufacture
  categoryId: string;
  categoryName: string;
  status: 'available' | 'in-use' | 'broken' | 'maintenance' | 'reclaimed' | 'liquidated';
  departmentId: string;
  departmentName: string;
  assignedUserId?: string;
  assignedUserName?: string;
  purchaseDate: string; // YYYY-MM-DD
  cost: number; // Purchase price
  usefulLifeMonths: number; // Depreciation term in months
  salvageValue: number; // Value at end of life
  imageUrl?: string;
  notes?: string;
  createdAt?: any;
  updatedAt?: any;

  // New Hospital Fields
  hospitalName?: string; // Tên bệnh viện (e.g. SGH)
  yearManufacture?: string; // Năm sản xuất
  supplier?: string; // Tên cty phân phối / Vendor
  ownershipType?: string; // Dạng sở hữu (Sở hữu, Được tặng/tài trợ, Máy đặt)
  installationDate?: string; // Ngày lắp đặt máy (YYYY-MM-DD)
  warrantyPeriod?: string; // Thời gian bảo hành
  amcCoverage?: string; // Hợp đồng AMC / CMC (Có, Không, AMC)
  amcProvider?: string; // Bên cung cấp hợp đồng AMC / CMC
  amcValue?: number; // Giá trị hợp đồng AMC (VND)
  amcPeriod?: string; // Thời gian hợp đồng AMC / CMC
  depreciationStartDate?: string; // Ngày bắt đầu khấu hao
  technicalSpecs?: string; // Thông số kỹ thuật chính
  criticalityLevel?: string; // Mức độ quan trọng với vận hành (Cao, Trung bình, Thấp)
  utilizationLevel?: string; // Mức độ sử dụng (e.g., 50%)
  installationLocation?: string; // Nơi lắp đặt tại bệnh viện
  connectedSystems?: string; // Hệ thống kết nối liên quan (HIS, PACS)
  serviceProvider?: string; // Bên cung cấp dịch vụ bảo trì (Nội bộ, Bên thứ 3, OEM)
  pmFrequency?: string; // Tần suất bảo trì định kì (e.g. Hàng quý)
  lastPmDate?: string; // Ngày kiểm tra định kì gần nhất
  nextPmDate?: string; // Ngày kiểm tra định kì kế tiếp
  calibrationStatus?: string; // Tình trạng hiệu chuẩn (Hiệu chuẩn, An toàn bức xạ)
  uptimePercent?: string; // % thời gian hoạt động
  equipmentCondition?: string; // Tình trạng thiết bị (Tốt, Khá, Kém)
  lastBreakdownDate?: string; // Ngày gặp sự cố gần nhất
  replacementRecommended?: string; // Khuyến nghị thay thế thiết bị (Có, Không)
  scrapDisposalDate?: string; // Ngày thanh lý (nếu có)
  warrantyDocumentsUrl?: string; // Hồ sơ bảo hành / AMC (drive link)
  manualsUrl?: string; // Hướng dẫn sử dụng / Chứng nhận hiệu chỉnh (drive link)
}

export interface ActivityLog {
  id?: string;
  deviceId: string;
  deviceName: string;
  deviceCode: string;
  actionType: 'import' | 'export' | 'allocate' | 'transfer' | 'reclaim' | 'repair' | 'maintenance' | 'status_change';
  operatorName: string;
  operatorEmail: string;
  timestamp: any;
  details: string;
}

export interface RepairRequest {
  id: string;
  deviceId: string;
  deviceName: string;
  deviceCode: string;
  requestDepartmentId: string;
  requestDepartmentName: string;
  requestedBy: string;
  requestedByEmail: string;
  requestDate: string;
  description: string;
  status: 'pending' | 'repairing' | 'completed' | 'cancelled';
  technicianName?: string;
  repairCost?: number;
  completedDate?: string;
  notes?: string;
  createdAt: any;
}

export interface MaintenanceLog {
  id: string;
  deviceId: string;
  deviceName: string;
  deviceCode: string;
  maintenanceType: 'periodic' | 'extraordinary' | 'calibration';
  scheduledDate: string;
  performedDate?: string;
  performedBy?: string;
  status: 'scheduled' | 'completed' | 'overdue';
  cost?: number;
  result?: string;
  notes?: string;
  createdAt: any;
}

export interface DepartmentQuota {
  id?: string;
  departmentId: string;
  departmentName: string;
  categoryName: string;
  quotaLimit: number;
}

export interface MedicalEquipmentCapacity {
  id?: string;
  categoryId: string;
  categoryName: string;
  deviceName: string;
  model: string;
  capacityPerDay: number;
  shiCapacity?: number | null;
  updatedAt?: any;
}

export interface MedicalEquipmentUtilizationLog {
  id?: string;
  categoryId: string;
  categoryName: string;
  deviceName: string;
  model: string;
  utilizationPercent?: number | null;
  actualCasesPerDay?: number | null;
  updatedAt?: any;
}

export interface TransferRequest {
  id?: string;
  deviceId?: string;
  deviceName: string;
  deviceCode: string;
  fromDeptId: string;
  fromDeptName: string;
  toDeptId: string;
  toDeptName: string;
  reason: string;
  contactPerson?: string;
  returnDate?: string;
  status: 'pending' | 'approved' | 'transferring' | 'delivered' | 'completed';
  transferType: 'internal' | 'external' | 'disposal';
  createdAt: string;
}

export const MedicalEquipmentManagement: React.FC<MedicalEquipmentManagementProps> = ({ users, departments, currentUser }) => {
  const [activeSubTab, setActiveSubTab] = useState<'dashboard' | 'list' | 'warehouse' | 'import' | 'export' | 'allocate' | 'transfer' | 'reclaim' | 'repair' | 'maintenance' | 'quota' | 'qr' | 'reports' | 'logs'>('reports');
  const [quotaViewMode, setQuotaViewMode] = useState<'matrix' | 'utilization' | 'config'>('utilization');
  const [showGuide, setShowGuide] = useState(false);
  
  // States
  const [devices, setDevices] = useState<MedicalDevice[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [repairs, setRepairs] = useState<RepairRequest[]>([]);
  const [maintenance, setMaintenance] = useState<MaintenanceLog[]>([]);
  const [quotas, setQuotas] = useState<DepartmentQuota[]>([]);
  const [transfers, setTransfers] = useState<TransferRequest[]>([]);
  const [capacities, setCapacities] = useState<MedicalEquipmentCapacity[]>([]);
  const [utilizationLogs, setUtilizationLogs] = useState<MedicalEquipmentUtilizationLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [chartsRendered, setChartsRendered] = useState(false);

  const groupDevicesByDept = (deviceList: MedicalDevice[]) => {
    const groups: Record<string, MedicalDevice[]> = {};
    deviceList.forEach(d => {
      const deptName = d.departmentName || 'Kho tổng thiết bị';
      if (!groups[deptName]) {
        groups[deptName] = [];
      }
      groups[deptName].push(d);
    });

    // Sort devices within each department
    Object.keys(groups).forEach(deptName => {
      groups[deptName].sort((a, b) => a.name.localeCompare(b.name, 'vi'));
    });

    return groups;
  };

  const getDeptAndDescendantIds = (targetId: string): string[] => {
    const result: string[] = [targetId];
    const queue = [targetId];
    while (queue.length > 0) {
      const currentId = queue.shift()!;
      const children = departments.filter(d => d.parentId === currentId);
      children.forEach(child => {
        if (!result.includes(child.id)) {
          result.push(child.id);
          queue.push(child.id);
        }
      });
    }
    return result;
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setChartsRendered(true);
    }, 200);
    return () => clearTimeout(timer);
  }, []);

  // Editing state for capacities and utilization logs
  const [editingCapacityItem, setEditingCapacityItem] = useState<{
    id: string;
    categoryName: string;
    deviceName: string;
    model: string;
    capacityPerDay: number;
    shiCapacity: number | null;
  } | null>(null);

  const [editingUtilizationItem, setEditingUtilizationItem] = useState<{
    id: string;
    categoryName: string;
    deviceName: string;
    model: string;
    utilizationPercent: number | null;
    actualCasesPerDay: number | null;
  } | null>(null);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [deptFilter, setDeptFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [groupByCategory, setGroupByCategory] = useState(true);
  const [deviceViewMode, setDeviceViewMode] = useState<'grid' | 'table'>('grid');
  const [deptDeviceViewMode, setDeptDeviceViewMode] = useState<'grid' | 'table'>('table');
  const [categoryListTab, setCategoryListTab] = useState<'devices_and_categories' | 'clinical_departments' | 'departments_tree' | 'suppliers' | 'amc'>('devices_and_categories');
  const [deviceCategories, setDeviceCategories] = useState<{ id: string; name: string }[]>([]);
  const [deviceSuppliers, setDeviceSuppliers] = useState<{ id: string; name: string }[]>([]);
  const [deviceAmcs, setDeviceAmcs] = useState<{ id: string; name: string }[]>([]);

  // Directory editing states
  const [editingCategory, setEditingCategory] = useState<{ id: string; name: string } | null>(null);
  const [newCategoryName, setNewCategoryName] = useState('');
  
  const [editingSupplier, setEditingSupplier] = useState<{ id: string; name: string } | null>(null);
  const [newSupplierName, setNewSupplierName] = useState('');

  const [editingAmc, setEditingAmc] = useState<{ id: string; name: string } | null>(null);
  const [newAmcName, setNewAmcName] = useState('');

  // Selected Category ID for sidebar filtering in combined tab
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');

  // Standard medical device names within categories
  const [standardNames, setStandardNames] = useState<{ id: string; name: string; categoryId: string }[]>([]);
  const uniqueStandardNames = useMemo(() => {
    const seen = new Set<string>();
    const names: { id: string; name: string; categoryId: string }[] = [];
    
    // Add explicitly defined standard names
    standardNames.forEach(n => {
      const key = `${n.categoryId}_${n.name.trim().toLowerCase()}`;
      if (!seen.has(key)) {
        seen.add(key);
        names.push(n);
      }
    });

    // Also extract names from existing devices to auto-populate dropdowns
    devices.forEach(d => {
      if (d.name && d.categoryId) {
        const nameTrimmed = d.name.trim();
        const key = `${d.categoryId}_${nameTrimmed.toLowerCase()}`;
        if (!seen.has(key)) {
          seen.add(key);
          names.push({ id: `auto_${d.id}`, name: nameTrimmed, categoryId: d.categoryId });
        }
      }
    });

    return names.sort((a, b) => a.name.localeCompare(b.name));
  }, [standardNames, devices]);
  const [newStandardName, setNewStandardName] = useState('');
  const [editingStandardName, setEditingStandardName] = useState<{ id: string; name: string; categoryId: string } | null>(null);

  // Selected device for modal
  const [selectedDevice, setSelectedDevice] = useState<MedicalDevice | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);

  // Custom non-blocking confirmation dialog states
  const [deviceToDelete, setDeviceToDelete] = useState<MedicalDevice | null>(null);
  const [transferToDelete, setTransferToDelete] = useState<TransferRequest | null>(null);
  const [showDeleteAllConfirm, setShowDeleteAllConfirm] = useState(false);

  // Auto-masking and security-first states
  const [autoMasking, setAutoMasking] = useState<boolean>(true);
  const [locallyUnmaskedDevices, setLocallyUnmaskedDevices] = useState<string[]>([]);
  
  // Performance optimization state: limit rendered cards to keep DOM lightweight and load instantly
  const [visibleCount, setVisibleCount] = useState<number>(12);

  useEffect(() => {
    setVisibleCount(12);
  }, [searchTerm, statusFilter, deptFilter, categoryFilter, selectedCategoryId]);

  const toggleDeviceMask = (deviceId: string) => {
    setLocallyUnmaskedDevices(prev => 
      prev.includes(deviceId) ? prev.filter(id => id !== deviceId) : [...prev, deviceId]
    );
  };

  // Form Modals states
  const [showExportModal, setShowExportModal] = useState(false);
  const [showAllocateModal, setShowAllocateModal] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [showReclaimModal, setShowReclaimModal] = useState(false);
  const [showRepairModal, setShowRepairModal] = useState(false);
  const [showMaintenanceModal, setShowMaintenanceModal] = useState(false);
  const [showStandardNamesModal, setShowStandardNamesModal] = useState(false);
  const [showActionDevice, setShowActionDevice] = useState<MedicalDevice | null>(null);
  const [selectedRepairDeviceId, setSelectedRepairDeviceId] = useState<string>('');

  // Transfer Feature States
  const [transferSearchTerm, setTransferSearchTerm] = useState('');
  const [transferStatusFilter, setTransferStatusFilter] = useState('all');
  const [repairStatusFilter, setRepairStatusFilter] = useState('all');
  const [maintenanceStatusFilter, setMaintenanceStatusFilter] = useState('all');
  const [transferTypeTab, setTransferTypeTab] = useState<'internal' | 'external' | 'disposal'>('external');
  const [showCreateTransferModal, setShowCreateTransferModal] = useState(false);
  const [transferViewMode, setTransferViewMode] = useState<'table' | 'kanban'>('table');
  const [transferFromDate, setTransferFromDate] = useState('');
  const [transferToDate, setTransferToDate] = useState('');
  
  // Create New Transfer Form States
  const [newTransferDeviceId, setNewTransferDeviceId] = useState('');
  
  // Report tab and period states
  const [reportSubTab, setReportSubTab] = useState<'xuat_nhap_ton' | 'bao_tri_sua_chua' | 'su_dung'>('bao_tri_sua_chua');
  const [reportPeriod, setReportPeriod] = useState<string>('full_year_2026');
  const [selectedReportMetric, setSelectedReportMetric] = useState<string>('yeu_cau_sua_chua');
  const [reportDetailSearch, setReportDetailSearch] = useState<string>('');
  
  const getReportMetricTitle = () => {
    if (reportSubTab === 'xuat_nhap_ton') {
      if (selectedReportMetric === 'tong_nhap_moi') return "Danh sách thiết bị y tế nhập mới";
      if (selectedReportMetric === 'gia_tri_nhap_kho') return "Danh sách giá trị thiết bị y tế nhập kho";
      if (selectedReportMetric === 'da_ban_giao') return "Danh sách thiết bị y tế đã bàn giao lâm sàng";
      if (selectedReportMetric === 'ton_kho_tong') return "Danh sách thiết bị y tế tồn trong kho tổng";
    }
    if (reportSubTab === 'bao_tri_sua_chua') {
      if (selectedReportMetric === 'yeu_cau_sua_chua') return "Danh sách yêu cầu sửa chữa lâm sàng";
      if (selectedReportMetric === 'ty_le_hoan_thanh_sc') return "Danh sách yêu cầu sửa chữa đã hoàn thành";
      if (selectedReportMetric === 'ke_hoach_bao_tri') return "Danh sách kế hoạch bảo trì & hiệu chuẩn";
      if (selectedReportMetric === 'ty_le_hoan_thanh_bt') return "Danh sách công việc bảo trì đã hoàn tất";
      if (selectedReportMetric === 'tong_chi_phi_sc' || selectedReportMetric === 'chi_phi_tb_sc' || selectedReportMetric === 'co_ghi_nhan_chi_phi') return "Danh sách ca sửa chữa có ghi nhận chi phí";
      if (selectedReportMetric === 'thieu_chi_phi') return "Danh sách ca sửa chữa chưa ghi nhận chi phí";
    }
    if (reportSubTab === 'su_dung') {
      if (selectedReportMetric === 'dang_van_hanh') return "Danh sách thiết bị y tế đang vận hành thực tế";
      if (selectedReportMetric === 'su_dung_nhieu_nhat') return "Danh sách thiết bị y tế đang được phân bổ tại các khoa phòng lâm sàng";
      if (selectedReportMetric === 'hao_hong_nhieu') return "Danh sách thiết bị y tế có tần suất sự cố hỏng cao";
      if (selectedReportMetric === 'chi_so_hao_mon') return "Danh sách hao mòn thiết bị y tế lũy kế toàn viện";
    }
    return "Bảng chi tiết số liệu báo cáo";
  };
  
  // Warehouse & Department Tree States
  const [selectedWarehouseDeptId, setSelectedWarehouseDeptId] = useState<string>('');
  const [warehouseSearchTerm, setWarehouseSearchTerm] = useState('');
  const [warehouseCategoryFilter, setWarehouseCategoryFilter] = useState('all');
  const [expandedWarehouseNodes, setExpandedWarehouseNodes] = useState<{ [id: string]: boolean }>({});
  const [treeSearchTerm, setTreeSearchTerm] = useState('');
  const [newTransferType, setNewTransferType] = useState<'internal' | 'external' | 'disposal'>('external');
  const [newTransferToDept, setNewTransferToDept] = useState('');
  const [newTransferReason, setNewTransferReason] = useState('Phục vụ bệnh nhân');
  const [newTransferContact, setNewTransferContact] = useState('');
  const [newTransferReturnDate, setNewTransferReturnDate] = useState('');

  // Form Fields
  const [actionTargetDept, setActionTargetDept] = useState('');
  const [actionTargetUser, setActionTargetUser] = useState('');
  const [actionNotes, setActionNotes] = useState('');
  const [actionCost, setActionCost] = useState('');
  const [actionTechnician, setActionTechnician] = useState('');
  const [actionDate, setActionDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [actionType, setActionType] = useState<string>('periodic');

  // Import TBYT State
  const [importForm, setImportForm] = useState({
    name: '',
    model: '',
    serialNumber: '',
    manufacturer: '',
    origin: '',
    categoryId: '1',
    categoryName: 'Thiết bị chẩn đoán hình ảnh',
    purchaseDate: format(new Date(), 'yyyy-MM-dd'),
    cost: '',
    usefulLifeMonths: '60',
    salvageValue: '0',
    notes: '',
    imageUrl: '',

    // Hospital Specific Fields
    hospitalName: 'SGH',
    yearManufacture: '',
    supplier: '',
    ownershipType: 'Sở hữu/ Owned',
    installationDate: '',
    warrantyPeriod: '',
    amcCoverage: 'Không/ No',
    amcProvider: '',
    amcValue: '',
    amcPeriod: '',
    depreciationStartDate: '',
    technicalSpecs: '',
    criticalityLevel: 'Trung bình/ Medium',
    utilizationLevel: '',
    installationLocation: '',
    connectedSystems: '',
    serviceProvider: 'Nội bộ/ Internal',
    pmFrequency: 'Hàng quý/ Quaterly',
    lastPmDate: '',
    nextPmDate: '',
    calibrationStatus: '',
    uptimePercent: '',
    equipmentCondition: 'Tốt/ Good',
    lastBreakdownDate: '',
    replacementRecommended: 'Không/ No',
    scrapDisposalDate: '',
    warrantyDocumentsUrl: '',
    manualsUrl: ''
  });

  const [imageFileBase64, setImageFileBase64] = useState<string>('');

  // Bulk Import Excel/CSV States
  const [isBulkImport, setIsBulkImport] = useState(false);
  const [bulkDevices, setBulkDevices] = useState<any[]>([]);
  const [bulkHeaders, setBulkHeaders] = useState<string[]>([]);
  const [bulkImporting, setBulkImporting] = useState(false);
  const [bulkImportProgress, setBulkImportProgress] = useState(0);
  const [bulkImportLogs, setBulkImportLogs] = useState<string[]>([]);

  // Editing Device State
  const [editingDevice, setEditingDevice] = useState<MedicalDevice | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);

  // Transfer Modals State
  const [viewingTransfer, setViewingTransfer] = useState<TransferRequest | null>(null);
  const [showTransferDetailModal, setShowTransferDetailModal] = useState(false);
  const [editingTransfer, setEditingTransfer] = useState<TransferRequest | null>(null);
  const [showTransferEditModal, setShowTransferEditModal] = useState(false);

  // Repair view/edit/delete states
  const [repairViewMode, setRepairViewMode] = useState<'grid' | 'table'>('table');
  const [viewingRepair, setViewingRepair] = useState<RepairRequest | null>(null);
  const [showRepairDetailModal, setShowRepairDetailModal] = useState(false);
  const [editingRepair, setEditingRepair] = useState<RepairRequest | null>(null);
  const [showRepairEditModal, setShowRepairEditModal] = useState(false);
  const [repairToDelete, setRepairToDelete] = useState<RepairRequest | null>(null);

  // Maintenance view/edit/delete states
  const [viewingMaintenance, setViewingMaintenance] = useState<MaintenanceLog | null>(null);
  const [showMaintenanceDetailModal, setShowMaintenanceDetailModal] = useState(false);
  const [editingMaintenance, setEditingMaintenance] = useState<MaintenanceLog | null>(null);
  const [showMaintenanceEditModal, setShowMaintenanceEditModal] = useState(false);
  const [maintenanceToDelete, setMaintenanceToDelete] = useState<MaintenanceLog | null>(null);

  // Prompt replacement states
  const [editingQuota, setEditingQuota] = useState<{
    deptId: string;
    deptName: string;
    categoryName: string;
    quotaLimit: number;
  } | null>(null);

  const [acceptingRepair, setAcceptingRepair] = useState<{
    id: string;
    deviceId: string;
    technicianName: string;
  } | null>(null);

  const [completingRepair, setCompletingRepair] = useState<{
    id: string;
    deviceId: string;
    cost: number;
  } | null>(null);

  const [completingMaintenance, setCompletingMaintenance] = useState<{
    id: string;
    deviceId: string;
    cost: number;
  } | null>(null);

  // RBAC checks
  const { hasPermission } = useDatabase();
  const isAdmin = currentUser.role === 'owner' || currentUser.role === 'admin';
  const isIT = currentUser.role === 'it_staff';
  const isLeader = currentUser.role === 'leader';
  
  const getSubTabPermissions = () => {
    if (!hasPermission) return { canView: true, canModify: true };
    
    // Default to true if user is super admin / owner
    if (currentUser.email === 'nguyendinhtri1987@gmail.com' || currentUser.role === 'owner') {
      return { canView: true, canModify: true };
    }
    
    if (activeSubTab === 'dashboard' || activeSubTab === 'reports' || activeSubTab === 'logs') {
      return {
        canView: hasPermission('tbyt_report_view') || hasPermission('tbyt_device_view'),
        canModify: hasPermission('tbyt_report_edit') || hasPermission('tbyt_device_edit')
      };
    }
    
    if (activeSubTab === 'list' || activeSubTab === 'warehouse' || activeSubTab === 'import' || activeSubTab === 'export' || activeSubTab === 'qr') {
      return {
        canView: hasPermission('tbyt_device_view'),
        canModify: hasPermission('tbyt_device_edit')
      };
    }
    
    if (activeSubTab === 'allocate' || activeSubTab === 'transfer' || activeSubTab === 'reclaim') {
      return {
        canView: hasPermission('tbyt_transfer_view'),
        canModify: hasPermission('tbyt_transfer_edit')
      };
    }
    
    if (activeSubTab === 'repair' || activeSubTab === 'maintenance') {
      return {
        canView: hasPermission('tbyt_repair_view'),
        canModify: hasPermission('tbyt_repair_edit')
      };
    }
    
    if (activeSubTab === 'quota') {
      return {
        canView: hasPermission('tbyt_report_view'),
        canModify: hasPermission('tbyt_report_edit')
      };
    }
    
    return { canView: true, canModify: true };
  };

  const { canView, canModify } = getSubTabPermissions();

  // Real-time Listeners
  useEffect(() => {
    setLoading(true);
    // 1. Devices
    const unsubscribeDevices = onSnapshot(
      query(collection(db, 'medical_equipments'), orderBy('createdAt', 'desc')), 
      (snap) => {
        setDevices(snap.docs.map(d => ({ id: d.id, ...d.data() } as MedicalDevice)));
        setLoading(false);
      },
      (err) => console.error("Error loading devices:", err)
    );

    // 2. Logs
    const unsubscribeLogs = onSnapshot(
      query(collection(db, 'medical_equipment_logs'), orderBy('timestamp', 'desc')), 
      (snap) => {
        setLogs(snap.docs.map(d => ({ id: d.id, ...d.data() } as ActivityLog)));
      }
    );

    // 3. Repairs
    const unsubscribeRepairs = onSnapshot(
      query(collection(db, 'medical_equipment_repairs'), orderBy('createdAt', 'desc')), 
      (snap) => {
        setRepairs(snap.docs.map(d => ({ id: d.id, ...d.data() } as RepairRequest)));
      }
    );

    // 4. Maintenance
    const unsubscribeMaintenance = onSnapshot(
      query(collection(db, 'medical_equipment_maintenance'), orderBy('createdAt', 'desc')), 
      (snap) => {
        setMaintenance(snap.docs.map(d => ({ id: d.id, ...d.data() } as MaintenanceLog)));
      }
    );

    // 5. Quotas
    const unsubscribeQuotas = onSnapshot(
      query(collection(db, 'medical_equipment_quotas')), 
      (snap) => {
        setQuotas(snap.docs.map(d => ({ id: d.id, ...d.data() } as DepartmentQuota)));
      }
    );

    // 5b. Transfers
    const unsubscribeTransfers = onSnapshot(
      query(collection(db, 'medical_equipment_transfers')), 
      (snap) => {
        setTransfers(snap.docs.map(d => ({ id: d.id, ...d.data() } as TransferRequest)));
      }
    );

    // 5c. Capacities
    const unsubscribeCapacities = onSnapshot(
      query(collection(db, 'medical_equipment_capacities')),
      (snap) => {
        setCapacities(snap.docs.map(d => ({ id: d.id, ...d.data() } as MedicalEquipmentCapacity)));
      },
      (err) => console.error("Error loading capacities:", err)
    );

    // 5d. Utilization logs
    const unsubscribeUtilizationLogs = onSnapshot(
      query(collection(db, 'medical_equipment_utilization_logs')),
      (snap) => {
        setUtilizationLogs(snap.docs.map(d => ({ id: d.id, ...d.data() } as MedicalEquipmentUtilizationLog)));
      },
      (err) => console.error("Error loading utilization logs:", err)
    );

    // 6. Categories
    const unsubscribeCategories = onSnapshot(
      query(collection(db, 'medical_equipment_categories'), orderBy('name', 'asc')),
      (snap) => {
        const seen = new Set<string>();
        const uniqueCats: { id: string; name: string }[] = [];
        snap.docs.forEach(doc => {
          const name = doc.data().name?.trim();
          const key = name?.toLowerCase();
          if (name && key && !seen.has(key)) {
            seen.add(key);
            uniqueCats.push({ id: doc.id, name });
          }
        });
        setDeviceCategories(uniqueCats);
      }
    );

    // 7. Suppliers
    const unsubscribeSuppliers = onSnapshot(
      query(collection(db, 'medical_equipment_suppliers'), orderBy('name', 'asc')),
      (snap) => {
        const seen = new Set<string>();
        const uniqueSups: { id: string; name: string }[] = [];
        snap.docs.forEach(doc => {
          const name = doc.data().name?.trim();
          const key = name?.toLowerCase();
          if (name && key && !seen.has(key)) {
            seen.add(key);
            uniqueSups.push({ id: doc.id, name });
          }
        });
        setDeviceSuppliers(uniqueSups);
      }
    );

    // 8. AMCs
    const unsubscribeAmcs = onSnapshot(
      query(collection(db, 'medical_equipment_amcs'), orderBy('name', 'asc')),
      (snap) => {
        const seen = new Set<string>();
        const uniqueAmcs: { id: string; name: string }[] = [];
        snap.docs.forEach(doc => {
          const name = doc.data().name?.trim();
          const key = name?.toLowerCase();
          if (name && key && !seen.has(key)) {
            seen.add(key);
            uniqueAmcs.push({ id: doc.id, name });
          }
        });
        setDeviceAmcs(uniqueAmcs);
      }
    );

    // 9. Standard Names
    const unsubscribeStandardNames = onSnapshot(
      query(collection(db, 'medical_equipment_names'), orderBy('name', 'asc')),
      (snap) => {
        const seen = new Set<string>();
        const uniqueNames: { id: string; name: string; categoryId: string }[] = [];
        snap.docs.forEach(doc => {
          const name = doc.data().name?.trim();
          const categoryId = doc.data().categoryId;
          const key = `${categoryId}_${name?.toLowerCase()}`;
          if (name && categoryId && key && !seen.has(key)) {
            seen.add(key);
            uniqueNames.push({ id: doc.id, name, categoryId });
          }
        });
        setStandardNames(uniqueNames);
      }
    );

    return () => {
      unsubscribeDevices();
      unsubscribeLogs();
      unsubscribeRepairs();
      unsubscribeMaintenance();
      unsubscribeQuotas();
      unsubscribeTransfers();
      unsubscribeCapacities();
      unsubscribeUtilizationLogs();
      unsubscribeCategories();
      unsubscribeSuppliers();
      unsubscribeAmcs();
      unsubscribeStandardNames();
    };
  }, []);

  // Sync importForm.categoryId to the first loaded category when they are loaded
  useEffect(() => {
    if (deviceCategories.length > 0) {
      const exists = deviceCategories.some(c => c.id === importForm.categoryId);
      if (!exists) {
        setImportForm(prev => ({
          ...prev,
          categoryId: deviceCategories[0].id,
          categoryName: deviceCategories[0].name
        }));
      }
    }
  }, [deviceCategories, importForm.categoryId]);

  // --- CLINICAL DEPARTMENTS SYNC UTILITIES ---
  const [syncingDept, setSyncingDept] = useState<string | null>(null);
  const [isSyncingAll, setIsSyncingAll] = useState(false);

  // Parse all unique department names from devices that have a departmentName but aren't warehouse/kho tổng
  const clinicalDeptsFromDevices = useMemo(() => {
    const deptsMap = new Map<string, {
      name: string;
      deviceCount: number;
      devicesWithThisDept: MedicalDevice[];
      isSynced: boolean;
      existingDeptId?: string;
    }>();

    devices.forEach(dev => {
      if (dev.departmentName) {
        const nameTrimmed = dev.departmentName.trim();
        const nameLower = nameTrimmed.toLowerCase();
        if (
          nameLower && 
          !nameLower.includes('kho tổng') && 
          !nameLower.includes('warehouse') &&
          !nameLower.includes('kho tbyt')
        ) {
          // Check if there is an existing department in the departments collection with this name (case-insensitive)
          const matchedDept = departments.find(d => d.name.trim().toLowerCase() === nameLower);
          
          const existing = deptsMap.get(nameLower);
          if (existing) {
            existing.deviceCount += 1;
            existing.devicesWithThisDept.push(dev);
          } else {
            deptsMap.set(nameLower, {
              name: nameTrimmed,
              deviceCount: 1,
              devicesWithThisDept: [dev],
              isSynced: !!matchedDept,
              existingDeptId: matchedDept?.id
            });
          }
        }
      }
    });

    return Array.from(deptsMap.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [devices, departments]);

  const handleSyncClinicalDepartment = async (deptName: string) => {
    setSyncingDept(deptName);
    try {
      let targetDept = departments.find(d => d.name.trim().toLowerCase() === deptName.trim().toLowerCase());
      let targetDeptId = targetDept?.id;

      if (!targetDept) {
        // Create new department document in 'departments' collection
        const newDeptRef = await addDoc(collection(db, 'departments'), {
          name: deptName.trim(),
          description: `Đồng bộ tự động từ danh mục thiết bị lâm sàng (${deptName.trim()})`,
          type: 'unit',
          parentId: null,
          createdAt: serverTimestamp()
        });
        targetDeptId = newDeptRef.id;
        alert(`Đã tạo mới phòng ban lâm sàng: "${deptName.trim()}"!`);
      }

      // Update devices
      const devicesToUpdate = devices.filter(d => d.departmentName?.trim().toLowerCase() === deptName.trim().toLowerCase());
      let updatedCount = 0;

      for (const dev of devicesToUpdate) {
        if (dev.departmentId === targetDeptId && dev.status === 'in-use') {
          continue; // Already fully set
        }

        const devRef = doc(db, 'medical_equipments', dev.id);
        await updateDoc(devRef, {
          departmentId: targetDeptId,
          departmentName: deptName.trim(),
          status: 'in-use',
          updatedAt: serverTimestamp()
        });

        await logActivity(
          dev.id,
          dev.name,
          dev.code,
          'allocate',
          `Đồng bộ tự động: Bàn giao thiết bị và chuyển trạng thái sang "Đang sử dụng" cho khoa ${deptName.trim()}`
        );
        updatedCount++;
      }

      alert(`Đồng bộ thành công! Đã bàn giao & kích hoạt trạng thái "Đang sử dụng" cho ${updatedCount} thiết bị thuộc khoa "${deptName.trim()}".`);
    } catch (err: any) {
      console.error(err);
      alert(`Lỗi khi đồng bộ khoa phòng: ${err?.message || err}`);
    } finally {
      setSyncingDept(null);
    }
  };

  const handleSyncAllClinicalDepartments = async () => {
    setIsSyncingAll(true);
    try {
      let totalCreatedDepts = 0;
      let totalUpdatedDevices = 0;

      for (const item of clinicalDeptsFromDevices) {
        let targetDept = departments.find(d => d.name.trim().toLowerCase() === item.name.trim().toLowerCase());
        let targetDeptId = targetDept?.id;

        if (!targetDept) {
          const newDeptRef = await addDoc(collection(db, 'departments'), {
            name: item.name.trim(),
            description: `Đồng bộ tự động từ danh mục thiết bị lâm sàng (${item.name.trim()})`,
            type: 'unit',
            parentId: null,
            createdAt: serverTimestamp()
          });
          targetDeptId = newDeptRef.id;
          totalCreatedDepts++;
        }

        const devicesToUpdate = devices.filter(d => d.departmentName?.trim().toLowerCase() === item.name.trim().toLowerCase());
        for (const dev of devicesToUpdate) {
          if (dev.departmentId === targetDeptId && dev.status === 'in-use') {
            continue;
          }

          const devRef = doc(db, 'medical_equipments', dev.id);
          await updateDoc(devRef, {
            departmentId: targetDeptId,
            departmentName: item.name.trim(),
            status: 'in-use',
            updatedAt: serverTimestamp()
          });

          await logActivity(
            dev.id,
            dev.name,
            dev.code,
            'allocate',
            `Đồng bộ tự động: Bàn giao thiết bị và chuyển trạng thái sang "Đang sử dụng" cho khoa ${item.name.trim()}`
          );
          totalUpdatedDevices++;
        }
      }

      alert(`Đồng bộ hàng loạt thành công!\n- Tạo mới: ${totalCreatedDepts} khoa phòng.\n- Bàn giao & chuyển "Đang sử dụng": ${totalUpdatedDevices} thiết bị.`);
    } catch (err: any) {
      console.error(err);
      alert(`Lỗi khi đồng bộ hàng loạt: ${err?.message || err}`);
    } finally {
      setIsSyncingAll(false);
    }
  };

  // Helper: write activity log
  const logActivity = async (
    deviceId: string, 
    deviceName: string, 
    deviceCode: string, 
    actionType: ActivityLog['actionType'], 
    details: string
  ) => {
    try {
      await addDoc(collection(db, 'medical_equipment_logs'), {
        deviceId,
        deviceName,
        deviceCode,
        actionType,
        operatorName: currentUser.displayName || 'Hệ thống',
        operatorEmail: currentUser.email || '',
        timestamp: serverTimestamp(),
        details
      });
    } catch (e) {
      console.error("Error logging activity:", e);
    }
  };

  // CRUD for Reference Categories (Phân loại TBYT)
  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    try {
      await addDoc(collection(db, 'medical_equipment_categories'), {
        name: newCategoryName.trim()
      });
      setNewCategoryName('');
      alert("Đã thêm phân loại mới thành công!");
    } catch (err) {
      console.error(err);
      alert("Lỗi khi thêm phân loại.");
    }
  };

  const handleUpdateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCategory || !editingCategory.name.trim()) return;
    try {
      const oldName = deviceCategories.find(c => c.id === editingCategory.id)?.name;
      if (oldName) {
        const q = query(collection(db, 'medical_equipment_categories'), where('name', '==', oldName));
        const snap = await getDocs(q);
        const updatePromises = snap.docs.map(d => updateDoc(doc(db, 'medical_equipment_categories', d.id), { name: editingCategory.name.trim() }));
        if (updatePromises.length > 0) {
          await Promise.all(updatePromises);
        } else {
          await updateDoc(doc(db, 'medical_equipment_categories', editingCategory.id), { name: editingCategory.name.trim() });
        }
        
        const devicesToUpdate = devices.filter(d => d.categoryId === editingCategory.id || d.categoryName === oldName);
        if (devicesToUpdate.length > 0) {
          const devPromises = devicesToUpdate.map(d => updateDoc(doc(db, 'medical_equipments', d.id), { categoryName: editingCategory.name.trim() }));
          await Promise.all(devPromises);
        }
      } else {
        await updateDoc(doc(db, 'medical_equipment_categories', editingCategory.id), {
          name: editingCategory.name.trim()
        });
      }
      
      setEditingCategory(null);
      alert("Đã cập nhật phân loại thành công!");
    } catch (err) {
      console.error(err);
      alert("Lỗi khi cập nhật phân loại.");
    }
  };

  const handleDeleteCategory = async (id: string, name: string) => {
    const associatedDevices = devices.filter(d => d.categoryId === id || d.categoryName === name);
    if (associatedDevices.length > 0) {
      const sampleNames = associatedDevices.slice(0, 3).map(d => d.name).join(', ');
      const hasMore = associatedDevices.length > 3 ? ` và ${associatedDevices.length - 3} thiết bị khác` : '';
      alert(`Không thể xóa phân loại này vì đang có ${associatedDevices.length} thiết bị thuộc phân loại "${name}"!\nDanh sách thiết bị: ${sampleNames}${hasMore}`);
      return;
    }
    try {
      // Clean up standard names associated with this category ID to prevent orphaning
      const nameQ = query(collection(db, 'medical_equipment_names'), where('categoryId', '==', id));
      const nameSnap = await getDocs(nameQ);
      const nameDeletePromises = nameSnap.docs.map(d => deleteDoc(doc(db, 'medical_equipment_names', d.id)));
      if (nameDeletePromises.length > 0) {
        await Promise.all(nameDeletePromises);
      }

      // Delete the category itself
      const q = query(collection(db, 'medical_equipment_categories'), where('name', '==', name));
      const snap = await getDocs(q);
      const deletePromises = snap.docs.map(d => deleteDoc(doc(db, 'medical_equipment_categories', d.id)));
      if (deletePromises.length > 0) {
        await Promise.all(deletePromises);
      } else {
        await deleteDoc(doc(db, 'medical_equipment_categories', id));
      }
      alert("Đã xóa phân loại thành công!");
    } catch (err) {
      console.error("Lỗi khi xóa phân loại:", err);
      alert("Lỗi khi xóa phân loại.");
    }
  };

  // CRUD for Standard Device Names (Tên thiết bị mẫu)
  const handleAddStandardName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStandardName.trim()) return;
    if (!selectedCategoryId || selectedCategoryId === 'all') {
      alert("Vui lòng chọn một phân loại cụ thể ở cột bên trái trước khi thêm tên thiết bị chuẩn!");
      return;
    }
    try {
      await addDoc(collection(db, 'medical_equipment_names'), {
        name: newStandardName.trim(),
        categoryId: selectedCategoryId
      });
      setNewStandardName('');
    } catch (err) {
      console.error(err);
      alert("Lỗi khi thêm tên thiết bị chuẩn.");
    }
  };

  const handleUpdateStandardName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStandardName || !editingStandardName.name.trim()) return;
    try {
      const oldName = standardNames.find(c => c.id === editingStandardName.id)?.name;
      if (oldName) {
        const q = query(collection(db, 'medical_equipment_names'), where('name', '==', oldName));
        const snap = await getDocs(q);
        const updatePromises = snap.docs.map(d => updateDoc(doc(db, 'medical_equipment_names', d.id), { name: editingStandardName.name.trim() }));
        if (updatePromises.length > 0) {
          await Promise.all(updatePromises);
        } else {
          await updateDoc(doc(db, 'medical_equipment_names', editingStandardName.id), { name: editingStandardName.name.trim() });
        }
      } else {
        await updateDoc(doc(db, 'medical_equipment_names', editingStandardName.id), {
          name: editingStandardName.name.trim()
        });
      }
      setEditingStandardName(null);
      alert("Đã cập nhật tên thiết bị chuẩn thành công!");
    } catch (err) {
      console.error(err);
      alert("Lỗi khi cập nhật tên thiết bị chuẩn.");
    }
  };

  const handleDeleteStandardName = async (id: string, name: string) => {
    try {
      const q = query(collection(db, 'medical_equipment_names'), where('name', '==', name));
      const snap = await getDocs(q);
      const deletePromises = snap.docs.map(d => deleteDoc(doc(db, 'medical_equipment_names', d.id)));
      if (deletePromises.length > 0) {
        await Promise.all(deletePromises);
      } else {
        await deleteDoc(doc(db, 'medical_equipment_names', id));
      }
      alert("Đã xóa tên thiết bị chuẩn thành công!");
    } catch (err) {
      console.error(err);
      alert("Lỗi khi xóa tên thiết bị chuẩn.");
    }
  };

  // CRUD for Suppliers (Nhà cung cấp)
  const handleAddSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSupplierName.trim()) return;
    try {
      await addDoc(collection(db, 'medical_equipment_suppliers'), {
        name: newSupplierName.trim()
      });
      setNewSupplierName('');
      alert("Đã thêm nhà cung cấp mới thành công!");
    } catch (err) {
      console.error(err);
      alert("Lỗi khi thêm nhà cung cấp.");
    }
  };

  const handleUpdateSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSupplier || !editingSupplier.name.trim()) return;
    try {
      const oldName = deviceSuppliers.find(c => c.id === editingSupplier.id)?.name;
      if (oldName) {
        const q = query(collection(db, 'medical_equipment_suppliers'), where('name', '==', oldName));
        const snap = await getDocs(q);
        const updatePromises = snap.docs.map(d => updateDoc(doc(db, 'medical_equipment_suppliers', d.id), { name: editingSupplier.name.trim() }));
        if (updatePromises.length > 0) {
          await Promise.all(updatePromises);
        } else {
          await updateDoc(doc(db, 'medical_equipment_suppliers', editingSupplier.id), { name: editingSupplier.name.trim() });
        }
      } else {
        await updateDoc(doc(db, 'medical_equipment_suppliers', editingSupplier.id), {
          name: editingSupplier.name.trim()
        });
      }
      setEditingSupplier(null);
      alert("Đã cập nhật nhà cung cấp thành công!");
    } catch (err) {
      console.error(err);
      alert("Lỗi khi cập nhật nhà cung cấp.");
    }
  };

  const handleDeleteSupplier = async (id: string, name: string) => {
    try {
      const q = query(collection(db, 'medical_equipment_suppliers'), where('name', '==', name));
      const snap = await getDocs(q);
      const deletePromises = snap.docs.map(d => deleteDoc(doc(db, 'medical_equipment_suppliers', d.id)));
      if (deletePromises.length > 0) {
        await Promise.all(deletePromises);
      } else {
        await deleteDoc(doc(db, 'medical_equipment_suppliers', id));
      }
      alert("Đã xóa nhà cung cấp thành công!");
    } catch (err) {
      console.error(err);
      alert("Lỗi khi xóa nhà cung cấp.");
    }
  };

  // CRUD for AMC Providers (Đơn vị AMC/CMC)
  const handleAddAmc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAmcName.trim()) return;
    try {
      await addDoc(collection(db, 'medical_equipment_amcs'), {
        name: newAmcName.trim()
      });
      setNewAmcName('');
      alert("Đã thêm đối tác AMC/CMC mới thành công!");
    } catch (err) {
      console.error(err);
      alert("Lỗi khi thêm đối tác.");
    }
  };

  const handleUpdateAmc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAmc || !editingAmc.name.trim()) return;
    try {
      const oldName = deviceAmcs.find(c => c.id === editingAmc.id)?.name;
      if (oldName) {
        const q = query(collection(db, 'medical_equipment_amcs'), where('name', '==', oldName));
        const snap = await getDocs(q);
        const updatePromises = snap.docs.map(d => updateDoc(doc(db, 'medical_equipment_amcs', d.id), { name: editingAmc.name.trim() }));
        if (updatePromises.length > 0) {
          await Promise.all(updatePromises);
        } else {
          await updateDoc(doc(db, 'medical_equipment_amcs', editingAmc.id), { name: editingAmc.name.trim() });
        }
      } else {
        await updateDoc(doc(db, 'medical_equipment_amcs', editingAmc.id), {
          name: editingAmc.name.trim()
        });
      }
      setEditingAmc(null);
      alert("Đã cập nhật đối tác AMC/CMC thành công!");
    } catch (err) {
      console.error(err);
      alert("Lỗi khi cập nhật đối tác.");
    }
  };

  const handleDeleteAmc = async (id: string, name: string) => {
    try {
      const q = query(collection(db, 'medical_equipment_amcs'), where('name', '==', name));
      const snap = await getDocs(q);
      const deletePromises = snap.docs.map(d => deleteDoc(doc(db, 'medical_equipment_amcs', d.id)));
      if (deletePromises.length > 0) {
        await Promise.all(deletePromises);
      } else {
        await deleteDoc(doc(db, 'medical_equipment_amcs', id));
      }
      alert("Đã xóa đối tác thành công!");
    } catch (err) {
      console.error(err);
      alert("Lỗi khi xóa đối tác.");
    }
  };

  // Helper to trigger adding a new device profile
  const handleTriggerAddDevice = () => {
    const blankDevice: MedicalDevice = {
      id: '',
      name: '',
      code: `SGH-TBYT-${new Date().getFullYear()}-${String(devices.length + 1).padStart(4, '0')}`,
      model: '',
      serialNumber: '',
      manufacturer: '',
      origin: '',
      categoryId: deviceCategories[0]?.id || '1',
      categoryName: deviceCategories[0]?.name || 'Thiết bị chẩn đoán hình ảnh',
      status: 'available',
      departmentId: 'warehouse',
      departmentName: 'Kho tổng thiết bị',
      purchaseDate: new Date().toISOString().split('T')[0],
      cost: 0,
      usefulLifeMonths: 60,
      salvageValue: 0,
      hospitalName: 'SGH',
      yearManufacture: '2026',
      supplier: '',
      ownershipType: 'Sở hữu',
      installationDate: new Date().toISOString().split('T')[0],
      warrantyPeriod: '12 tháng',
      amcCoverage: 'Không',
      criticalityLevel: 'Trung bình',
      utilizationLevel: '50%',
      equipmentCondition: 'Tốt/ Good',
      lastPmDate: '',
      nextPmDate: '',
      calibrationStatus: 'Đã hiệu chuẩn',
      uptimePercent: '100%',
    };
    setEditingDevice(blankDevice);
    setShowEditModal(true);
  };

  // Download Excel template
  const downloadExcelTemplate = () => {
    const headers = [
      "Mã thiết bị / Code",
      "Tên thiết bị y tế",
      "Model",
      "Số sê-ri / Serial Number",
      "Hãng sản xuất / Manufacturer",
      "Xuất xứ / Origin",
      "Phân loại / Category",
      "Năm sản xuất / Year",
      "Nhà cung cấp / Supplier",
      "Đơn giá / Cost",
      "Thời gian sử dụng (Tháng) / Useful Life",
      "Ngày mua / Purchase Date",
      "Ngày lắp đặt / Installation Date",
      "Khoa phòng / Department",
      "Vị trí lắp đặt / Location",
      "Thông số kỹ thuật / Specs",
      "Mức độ quan trọng / Criticality",
      "Tần suất bảo dưỡng / PM Frequency",
      "Ghi chú / Notes"
    ];
    
    const sampleData = [
      [
        "SGH700001",
        "Nồi Hấp Tiệt Trùng SA600A (350L)",
        "SA600A (350L)",
        "110613015-001",
        "Sturdy",
        "Đài Loan",
        "Thiết bị xét nghiệm & phân tích",
        "2011",
        "Sturdy Taiwan",
        450000000,
        120,
        "2011-07-30",
        "2011-08-15",
        "Khoa Kiểm soát nhiễm khuẩn",
        "Lầu Lửng / Phòng Thanh Trùng",
        "Dung tích buồng hấp: 350 lít\nNhiệt độ tiệt trùng: 105 – 134°C...",
        "Trung bình/ Medium",
        "Hàng quý/ Quaterly",
        "Nhập mẫu SGH thực tế"
      ]
    ];

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([headers, ...sampleData]);
    XLSX.utils.book_append_sheet(wb, ws, "Danh Sách Thiết Bị SGH");
    XLSX.writeFile(wb, "Mau_Danh_Sach_Thiet_Bi_SGH.xlsx");
  };

  const handleExportExcel = () => {
    const headers = [
      "Mã TBYT", "Tên thiết bị", "Model", "Serial", "Hãng sản xuất", "Phân loại",
      "Khoa/Phòng", "Trạng thái", "Ngày nhập", "Nguyên giá (VND)", "Thời gian SD (Tháng)", "Giá trị còn lại (VND)"
    ];
    const rows = devices.map(d => [
      d.code || d.id,
      d.name,
      d.model || '',
      d.serialNumber || '',
      d.manufacturer || '',
      deviceCategories.find(c => c.id === d.categoryId)?.name || d.categoryName || '',
      departments.find(dept => dept.id === d.departmentId)?.name || d.departmentName || 'Kho tổng',
      d.status === 'in-use' ? 'Đang sử dụng' : d.status === 'broken' ? 'Hỏng hóc' : d.status === 'maintenance' ? 'Bảo trì' : 'Kho tổng',
      d.purchaseDate || '',
      d.cost || 0,
      d.usefulLifeMonths || 0,
      d.salvageValue || 0
    ]);
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    XLSX.utils.book_append_sheet(wb, ws, "Bao_Cao_TBYT");
    XLSX.writeFile(wb, `Bao_Cao_TBYT_SGH_${format(new Date(), 'yyyyMMdd')}.xlsx`);
  };

  // Upload Excel & Parse
  const handleExcelUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data = XLSX.utils.sheet_to_json(ws, { header: 1 }) as any[][];
        
        if (data.length === 0) {
          alert("Tệp Excel rỗng!");
          return;
        }

        const headers = data[0].map(h => String(h || '').trim());
        const rows = data.slice(1).filter(row => row.some(cell => String(cell || '').trim() !== ''));

        // Precise SGH header matcher
        const getHeaderIndexPrecise = (fieldKey: string): number => {
          const hLower = headers.map(h => h.toLowerCase());
          let matchers: string[] = [];
          if (fieldKey === 'code') {
            matchers = ['mã thiết bị (nội bộ)', 'mã thiết bị', 'asset code', 'tag', 'mã'];
          } else if (fieldKey === 'name') {
            matchers = ['tên thiết bị / mẫu mã', 'tên thiết bị / mẫu', 'tên thiết bị', 'equipment name'];
          } else if (fieldKey === 'model') {
            matchers = ['model', 'mẫu mã', 'kiểu'];
          } else if (fieldKey === 'serialNumber') {
            matchers = ['số series', 'serial number', 'series', 'sê-ri', 'sn'];
          } else if (fieldKey === 'manufacturer') {
            matchers = ['hãng sản xuất', 'hãng', 'manufacturer', 'nsx'];
          } else if (fieldKey === 'origin') {
            matchers = ['xuất xứ', 'origin'];
          } else if (fieldKey === 'categoryName') {
            matchers = ['phân loại thiết bị', 'equipment category', 'phân loại', 'nhóm'];
          } else if (fieldKey === 'yearManufacture') {
            matchers = ['năm sản xuất', 'year manufacture', 'năm sx'];
          } else if (fieldKey === 'supplier') {
            matchers = ['cty phân phối', 'supplier', 'vendor', 'nhà cung cấp', 'nhà phân phối'];
          } else if (fieldKey === 'cost') {
            matchers = ['giá trị máy khi mua', 'purchase value', 'giá', 'cost', 'giá trị máy'];
          } else if (fieldKey === 'purchaseDate') {
            matchers = ['ngày mua', 'date of purchase'];
          } else if (fieldKey === 'installationDate') {
            matchers = ['ngày lắp đặt', 'date of installation'];
          } else if (fieldKey === 'departmentName') {
            matchers = ['chuyên khoa / phòng ban', 'khoa / phòng', 'phòng ban', 'department', 'unit'];
          } else if (fieldKey === 'installationLocation') {
            matchers = ['nơi lắp đặt', 'installation location'];
          } else if (fieldKey === 'technicalSpecs') {
            matchers = ['thông số kỹ thuật', 'technical spec', 'thông số'];
          } else if (fieldKey === 'criticalityLevel') {
            matchers = ['mức độ quan trọng', 'criticality level'];
          } else if (fieldKey === 'pmFrequency') {
            matchers = ['kiểm tra định kì', 'tần suất', 'pm frequency'];
          } else if (fieldKey === 'notes') {
            matchers = ['ghi chú', 'notes'];
          }

          for (const pattern of matchers) {
            const idx = hLower.findIndex(h => h.includes(pattern));
            if (idx !== -1) {
              if (fieldKey === 'name' && (hLower[idx].includes('bệnh viện') || hLower[idx].includes('phân phối') || hLower[idx].includes('nhà cung cấp') || hLower[idx].includes('bên cung cấp'))) {
                continue;
              }
              return idx;
            }
          }
          return -1;
        };

        const mappings: Record<string, number> = {};
        const fieldsToMap = [
          'code', 'name', 'model', 'serialNumber', 'manufacturer', 'origin', 
          'categoryName', 'yearManufacture', 'supplier', 'cost', 'usefulLifeMonths', 
          'purchaseDate', 'installationDate', 'departmentName', 'installationLocation', 
          'technicalSpecs', 'criticalityLevel', 'pmFrequency', 'notes'
        ];

        fieldsToMap.forEach(f => {
          mappings[f] = getHeaderIndexPrecise(f);
        });

        const parseExcelDate = (val: any): string => {
          if (val === undefined || val === null || val === '') {
            return format(new Date(), 'yyyy-MM-dd');
          }
          if (val instanceof Date) {
            return format(val, 'yyyy-MM-dd');
          }
          const num = Number(val);
          if (!isNaN(num) && num > 20000 && num < 60000) {
            const date = new Date(Math.round((num - 25569) * 86400 * 1000));
            return format(date, 'yyyy-MM-dd');
          }
          const str = String(val).trim();
          const dmyRegex = /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/;
          const matchDmy = str.match(dmyRegex);
          if (matchDmy) {
            const day = matchDmy[1].padStart(2, '0');
            const month = matchDmy[2].padStart(2, '0');
            const year = matchDmy[3];
            return `${year}-${month}-${day}`;
          }
          const ymdRegex = /^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/;
          const matchYmd = str.match(ymdRegex);
          if (matchYmd) {
            const year = matchYmd[1];
            const month = matchYmd[2].padStart(2, '0');
            const day = matchYmd[3].padStart(2, '0');
            return `${year}-${month}-${day}`;
          }
          const parsed = Date.parse(str);
          if (!isNaN(parsed)) {
            return format(new Date(parsed), 'yyyy-MM-dd');
          }
          return format(new Date(), 'yyyy-MM-dd');
        };

        const parsedDevices = rows.map((row, idx) => {
          const getVal = (key: string) => {
            const colIdx = mappings[key];
            if (colIdx === undefined || colIdx === -1 || colIdx >= row.length) return '';
            return String(row[colIdx] || '').trim();
          };

          const getRawVal = (key: string) => {
            const colIdx = mappings[key];
            if (colIdx === undefined || colIdx === -1 || colIdx >= row.length) return null;
            return row[colIdx];
          };

          const rawCost = getVal('cost');
          const rawLife = getVal('usefulLifeMonths');

          // Split Name and Model if formatted as Name/Model (common SGH style)
          const fullName = getVal('name');
          let nameOnly = fullName;
          let modelOnly = getVal('model') || 'N/A';

          if (fullName.includes('/')) {
            const parts = fullName.split('/');
            nameOnly = parts[0].trim();
            if (modelOnly === 'N/A' || !modelOnly) {
              modelOnly = parts[1].replace(/\n.*/g, '').trim();
            }
          }

          const catName = getVal('categoryName') || 'Thiết bị khác';
          const matchedCategory = deviceCategories.find(c => 
            c.name.toLowerCase().includes(catName.toLowerCase()) || 
            catName.toLowerCase().includes(c.name.toLowerCase())
          );

          const categoryId = matchedCategory ? matchedCategory.id : '1';
          const finalCategoryName = matchedCategory ? matchedCategory.name : catName;

          // Intelligently map SGH departments to DB department IDs
          const deptName = getVal('departmentName');
          let departmentId = 'warehouse';
          let finalDepartmentName = 'Kho tổng thiết bị';
          let finalStatus = 'available';

          if (deptName) {
            const deptLower = deptName.toLowerCase();
            if (!deptLower.includes('kho tổng') && !deptLower.includes('warehouse')) {
              const matchedDept = departments.find(d => {
                const dLower = d.name.toLowerCase();
                if (dLower.includes(deptLower) || deptLower.includes(dLower)) return true;
                if (deptLower.includes('ksnk') || deptLower.includes('infection control') || deptLower.includes('kiểm soát nhiễm khuẩn')) {
                  return dLower.includes('kiểm soát') || dLower.includes('ksnk') || dLower.includes('nhiễm khuẩn');
                }
                if (deptLower.includes('chẩn đoán hình ảnh') || deptLower.includes('radiology') || deptLower.includes('cdha') || deptLower.includes('cđha')) {
                  return dLower.includes('chẩn đoán') || dLower.includes('hình ảnh') || dLower.includes('radiology') || dLower.includes('cđha');
                }
                if (deptLower.includes('khám bệnh') || deptLower.includes('outpatient')) {
                  return dLower.includes('khám bệnh') || dLower.includes('outpatient');
                }
                if (deptLower.includes('sản phụ khoa') || deptLower.includes('obstetrics') || deptLower.includes('gynecology') || deptLower.includes('phụ sản')) {
                  return dLower.includes('sản') || dLower.includes('phụ khoa') || dLower.includes('phụ sản');
                }
                if (deptLower.includes('nội') || deptLower.includes('internal medicine')) {
                  return dLower.includes('khoa nội') || dLower.includes('nội tổng');
                }
                if (deptLower.includes('ptgmhs') || deptLower.includes('anesthesiology') || deptLower.includes('resuscitation') || deptLower.includes('gây mê') || deptLower.includes('phẫu thuật gây mê')) {
                  return dLower.includes('gây mê') || dLower.includes('hồi sức') || dLower.includes('ptgmhs');
                }
                if (deptLower.includes('nhi') || deptLower.includes('pediatrics')) {
                  return dLower.includes('nhi') || dLower.includes('pediatrics');
                }
                if (deptLower.includes('thận nhân tạo') || deptLower.includes('hemodialysis')) {
                  return dLower.includes('thận') || dLower.includes('dialysis');
                }
                if (deptLower.includes('hồi sức') || deptLower.includes('icu') || deptLower.includes('intensive care')) {
                  return dLower.includes('hồi sức') || dLower.includes('icu') || dLower.includes('tích cực');
                }
                if (deptLower.includes('cấp cứu') || deptLower.includes('emergency')) {
                  return dLower.includes('cấp cứu') || dLower.includes('emergency');
                }
                if (deptLower.includes('xét nghiệm') || deptLower.includes('laboratory') || deptLower.includes('lab')) {
                  return dLower.includes('xét nghiệm') || dLower.includes('laboratory') || dLower.includes('lab');
                }
                return false;
              });

              if (matchedDept) {
                departmentId = matchedDept.id;
                finalDepartmentName = matchedDept.name;
                finalStatus = 'in-use';
              } else {
                const clinical = departments.filter(d => d.id !== 'warehouse');
                const fallbackId = clinical.length > 0 ? clinical[0].id : 'warehouse';
                departmentId = fallbackId;
                finalDepartmentName = deptName.split('\n')[0].trim();
                finalStatus = fallbackId === 'warehouse' ? 'available' : 'in-use';
              }
            }
          }

          // Safe defaults for Code and SN to ensure we never lose rows
          const parsedCode = getVal('code') || `SGH-${format(new Date(), 'yy')}${String(idx + 1).padStart(4, '0')}`;
          const parsedSerialNumber = getVal('serialNumber') || `SN-${idx + 1}-${Math.random().toString(36).substr(2, 5).toUpperCase()}`;

          return {
            name: nameOnly || `Thiết bị y tế #${idx + 1}`,
            model: modelOnly,
            serialNumber: parsedSerialNumber,
            code: parsedCode,
            manufacturer: getVal('manufacturer') || 'N/A',
            origin: getVal('origin') || 'N/A',
            categoryId,
            categoryName: finalCategoryName,
            purchaseDate: parseExcelDate(getRawVal('purchaseDate')),
            cost: Number(rawCost.replace(/[^0-9]/g, '')) || 10000000,
            usefulLifeMonths: Number(rawLife.replace(/[^0-9]/g, '')) || 120,
            salvageValue: 0,
            notes: getVal('notes') || 'Nhập hàng loạt từ Excel',
            imageUrl: '',
            hospitalName: 'SGH',
            yearManufacture: getVal('yearManufacture') || '',
            supplier: getVal('supplier') || '',
            ownershipType: 'Sở hữu/ Owned',
            installationDate: parseExcelDate(getRawVal('installationDate') || getRawVal('purchaseDate')),
            warrantyPeriod: '12 tháng bảo hành',
            amcCoverage: 'Không/ No',
            amcProvider: '',
            amcValue: 0,
            amcPeriod: '',
            depreciationStartDate: parseExcelDate(getRawVal('installationDate') || getRawVal('purchaseDate')),
            technicalSpecs: getVal('technicalSpecs') || '',
            criticalityLevel: getVal('criticalityLevel') || 'Trung bình/ Medium',
            utilizationLevel: '50%',
            installationLocation: getVal('installationLocation') || '',
            connectedSystems: '',
            serviceProvider: 'Nội bộ/ Internal',
            pmFrequency: getVal('pmFrequency') || 'Hàng quý/ Quaterly',
            lastPmDate: '',
            nextPmDate: '',
            calibrationStatus: '',
            uptimePercent: '95%',
            equipmentCondition: 'Tốt/ Good',
            lastBreakdownDate: '',
            replacementRecommended: 'Không/ No',
            scrapDisposalDate: '',
            warrantyDocumentsUrl: '',
            manualsUrl: '',
            status: finalStatus,
            departmentId,
            departmentName: finalDepartmentName
          };
        }).filter(d => d.name && d.name !== 'SGH' && d.name.trim() !== '');

        setBulkDevices(parsedDevices);
        setBulkHeaders(headers);
      } catch (err: any) {
        alert(`Lỗi khi đọc file Excel: ${err.message}`);
      }
    };

    reader.readAsBinaryString(file);
  };

  // Run Bulk Import to Database
  const handleExecuteBulkImport = async () => {
    if (bulkDevices.length === 0) {
      alert("Không có thiết bị nào để nhập!");
      return;
    }

    setBulkImporting(true);
    setBulkImportProgress(0);
    const logs: string[] = [];
    const categoryCache = new Map<string, string>();
    deviceCategories.forEach(cat => {
      categoryCache.set(cat.name.trim().toLowerCase(), cat.id);
    });

    let count = 0;
    for (let i = 0; i < bulkDevices.length; i++) {
      const dev = bulkDevices[i];
      try {
        // Resolve or Dynamically Create Categories
        const catKey = dev.categoryName.trim().toLowerCase();
        let finalCategoryId = dev.categoryId;

        if (categoryCache.has(catKey)) {
          finalCategoryId = categoryCache.get(catKey)!;
        } else {
          // Double-check latest deviceCategories in state
          const matchedInState = deviceCategories.find(c => c.name.trim().toLowerCase() === catKey);
          if (matchedInState) {
            finalCategoryId = matchedInState.id;
            categoryCache.set(catKey, finalCategoryId);
          } else {
            // Dynamically create category in Firestore
            const newCatRef = await addDoc(collection(db, 'medical_equipment_categories'), {
              name: dev.categoryName.trim()
            });
            finalCategoryId = newCatRef.id;
            categoryCache.set(catKey, finalCategoryId);
          }
        }

        const codeExists = devices.some(d => d.code === dev.code);
        const serialExists = devices.some(d => d.serialNumber === dev.serialNumber);

        if (codeExists || serialExists) {
          logs.push(`⚠️ Bỏ qua [${dev.code} - ${dev.name}]: Số sê-ri hoặc mã thiết bị đã tồn tại.`);
          continue;
        }

        const deviceData = {
          ...dev,
          categoryId: finalCategoryId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        };

        const docRef = await addDoc(collection(db, 'medical_equipments'), deviceData);
        await logActivity(docRef.id, dev.name, dev.code, 'import', `Nhập loạt từ tệp Excel: ${dev.code}. Đơn giá: ${dev.cost.toLocaleString()} VND.`);
        
        logs.push(`✅ Thành công [${dev.code}]: Đã nhập ${dev.name}`);
        count++;
      } catch (err: any) {
        logs.push(`❌ Lỗi [${dev.code}]: ${err.message}`);
      }
      setBulkImportProgress(Math.round(((i + 1) / bulkDevices.length) * 100));
    }

    alert(`Đã hoàn tất nhập kho hàng loạt! Thành công: ${count}/${bulkDevices.length} thiết bị.`);
    setBulkImportLogs(logs);
    setBulkImporting(false);
    setBulkDevices([]);
    setIsBulkImport(false);
    setActiveSubTab('list');
  };

  // 1. Nhập TBYT (Import Device)
  const handleImportDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importForm.name || !importForm.model || !importForm.serialNumber) {
      alert("Vui lòng điền đầy đủ các thông tin cốt lõi (Tên, Model, Serial)!");
      return;
    }

    try {
      const code = `TBYT-${format(new Date(), 'yyyy')}-${String(devices.length + 1).padStart(4, '0')}`;
      const deviceData: Omit<MedicalDevice, 'id'> = {
        name: importForm.name,
        code,
        model: importForm.model,
        serialNumber: importForm.serialNumber,
        manufacturer: importForm.manufacturer,
        origin: importForm.origin,
        categoryId: importForm.categoryId,
        categoryName: deviceCategories.find(c => c.id === importForm.categoryId)?.name || '',
        status: 'available', // Newly imported is always in warehouse first
        departmentId: 'warehouse', // Main warehouse
        departmentName: 'Kho tổng thiết bị',
        purchaseDate: importForm.purchaseDate,
        cost: Number(importForm.cost) || 0,
        usefulLifeMonths: Number(importForm.usefulLifeMonths) || 60,
        salvageValue: Number(importForm.salvageValue) || 0,
        notes: importForm.notes,
        imageUrl: imageFileBase64 || importForm.imageUrl || '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),

        // Hospital Specific Fields
        hospitalName: importForm.hospitalName,
        yearManufacture: importForm.yearManufacture,
        supplier: importForm.supplier,
        ownershipType: importForm.ownershipType,
        installationDate: importForm.installationDate,
        warrantyPeriod: importForm.warrantyPeriod,
        amcCoverage: importForm.amcCoverage,
        amcProvider: importForm.amcProvider,
        amcValue: Number(importForm.amcValue) || 0,
        amcPeriod: importForm.amcPeriod,
        depreciationStartDate: importForm.depreciationStartDate,
        technicalSpecs: importForm.technicalSpecs,
        criticalityLevel: importForm.criticalityLevel,
        utilizationLevel: importForm.utilizationLevel,
        installationLocation: importForm.installationLocation,
        connectedSystems: importForm.connectedSystems,
        serviceProvider: importForm.serviceProvider,
        pmFrequency: importForm.pmFrequency,
        lastPmDate: importForm.lastPmDate,
        nextPmDate: importForm.nextPmDate,
        calibrationStatus: importForm.calibrationStatus,
        uptimePercent: importForm.uptimePercent,
        equipmentCondition: importForm.equipmentCondition,
        lastBreakdownDate: importForm.lastBreakdownDate,
        replacementRecommended: importForm.replacementRecommended,
        scrapDisposalDate: importForm.scrapDisposalDate,
        warrantyDocumentsUrl: importForm.warrantyDocumentsUrl,
        manualsUrl: importForm.manualsUrl
      };

      const docRef = await addDoc(collection(db, 'medical_equipments'), deviceData);
      await logActivity(docRef.id, deviceData.name, code, 'import', `Nhập mới thiết bị vào kho tổng. Đơn giá: ${deviceData.cost.toLocaleString()} VND.`);

      // Reset form
      setImportForm({
        name: '',
        model: '',
        serialNumber: '',
        manufacturer: '',
        origin: '',
        categoryId: '1',
        categoryName: 'Thiết bị chẩn đoán hình ảnh',
        purchaseDate: format(new Date(), 'yyyy-MM-dd'),
        cost: '',
        usefulLifeMonths: '60',
        salvageValue: '0',
        notes: '',
        imageUrl: '',
        hospitalName: 'SGH',
        yearManufacture: '',
        supplier: '',
        ownershipType: 'Sở hữu/ Owned',
        installationDate: '',
        warrantyPeriod: '',
        amcCoverage: 'Không/ No',
        amcProvider: '',
        amcValue: '',
        amcPeriod: '',
        depreciationStartDate: '',
        technicalSpecs: '',
        criticalityLevel: 'Trung bình/ Medium',
        utilizationLevel: '',
        installationLocation: '',
        connectedSystems: '',
        serviceProvider: 'Nội bộ/ Internal',
        pmFrequency: 'Hàng quý/ Quaterly',
        lastPmDate: '',
        nextPmDate: '',
        calibrationStatus: '',
        uptimePercent: '',
        equipmentCondition: 'Tốt/ Good',
        lastBreakdownDate: '',
        replacementRecommended: 'Không/ No',
        scrapDisposalDate: '',
        warrantyDocumentsUrl: '',
        manualsUrl: ''
      });
      setImageFileBase64('');
      alert(`Đã nhập thiết bị thành công! Mã hệ thống: ${code}`);
      setActiveSubTab('list');
    } catch (err) {
      console.error("Error importing device:", err);
      alert("Đã xảy ra lỗi khi nhập thiết bị.");
    }
  };

  // 1b. Cập nhật thông tin TBYT (Update Device Info)
  const handleUpdateDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDevice) return;

    try {
      const updateData: Partial<MedicalDevice> = {
        name: editingDevice.name,
        model: editingDevice.model,
        serialNumber: editingDevice.serialNumber,
        manufacturer: editingDevice.manufacturer,
        origin: editingDevice.origin || '',
        categoryId: editingDevice.categoryId,
        categoryName: deviceCategories.find(c => c.id === editingDevice.categoryId)?.name || '',
        purchaseDate: editingDevice.purchaseDate,
        cost: Number(editingDevice.cost) || 0,
        usefulLifeMonths: Number(editingDevice.usefulLifeMonths) || 60,
        salvageValue: Number(editingDevice.salvageValue) || 0,
        notes: editingDevice.notes || '',
        imageUrl: editingDevice.imageUrl || '',
        
        hospitalName: editingDevice.hospitalName || 'SGH',
        yearManufacture: editingDevice.yearManufacture || '',
        supplier: editingDevice.supplier || '',
        ownershipType: editingDevice.ownershipType || 'Sở hữu/ Owned',
        installationDate: editingDevice.installationDate || '',
        warrantyPeriod: editingDevice.warrantyPeriod || '',
        amcCoverage: editingDevice.amcCoverage || 'Không/ No',
        amcProvider: editingDevice.amcProvider || '',
        amcValue: Number(editingDevice.amcValue) || 0,
        amcPeriod: editingDevice.amcPeriod || '',
        depreciationStartDate: editingDevice.depreciationStartDate || '',
        technicalSpecs: editingDevice.technicalSpecs || '',
        criticalityLevel: editingDevice.criticalityLevel || 'Trung bình/ Medium',
        utilizationLevel: editingDevice.utilizationLevel || '',
        installationLocation: editingDevice.installationLocation || '',
        connectedSystems: editingDevice.connectedSystems || '',
        serviceProvider: editingDevice.serviceProvider || 'Nội bộ/ Internal',
        pmFrequency: editingDevice.pmFrequency || 'Hàng quý/ Quaterly',
        lastPmDate: editingDevice.lastPmDate || '',
        nextPmDate: editingDevice.nextPmDate || '',
        calibrationStatus: editingDevice.calibrationStatus || '',
        uptimePercent: editingDevice.uptimePercent || '',
        equipmentCondition: editingDevice.equipmentCondition || 'Tốt/ Good',
        lastBreakdownDate: editingDevice.lastBreakdownDate || '',
        replacementRecommended: editingDevice.replacementRecommended || 'Không/ No',
        scrapDisposalDate: editingDevice.scrapDisposalDate || '',
        warrantyDocumentsUrl: editingDevice.warrantyDocumentsUrl || '',
        manualsUrl: editingDevice.manualsUrl || '',
        updatedAt: serverTimestamp()
      };

      if (!editingDevice.id) {
        // Create new device
        const newDeviceData = {
          ...updateData,
          code: editingDevice.code || `SGH-${new Date().getFullYear()}-${String(devices.length + 1).padStart(4, '0')}`,
          status: editingDevice.status || 'available',
          departmentId: editingDevice.departmentId || 'warehouse',
          departmentName: editingDevice.departmentName || 'Kho tổng thiết bị',
          createdAt: serverTimestamp()
        };
        const docRef = await addDoc(collection(db, 'medical_equipments'), newDeviceData);
        await logActivity(docRef.id, editingDevice.name, newDeviceData.code, 'import', `Đăng ký mới thiết bị y tế vào hệ thống.`);
        alert("Đã thêm mới thiết bị y tế thành công!");
      } else {
        // Update existing device
        await updateDoc(doc(db, 'medical_equipments', editingDevice.id), updateData);
        await logActivity(editingDevice.id, editingDevice.name, editingDevice.code, 'status_change', `Hiệu chỉnh hồ sơ thông tin thiết bị.`);
        alert("Đã cập nhật thông tin thiết bị thành công!");
      }

      setShowEditModal(false);
      setEditingDevice(null);
    } catch (err) {
      console.error("Error updating device:", err);
      alert("Có lỗi xảy ra khi cập nhật thiết bị.");
    }
  };

  // 1c. Nạp dữ liệu mẫu SGH (SGH Sample Data Loader)
  const handleLoadSghSampleData = async () => {
    
    setLoading(true);
    try {
      const sghSampleDevices = [
        {
          name: "Nồi Hấp Tiệt Trùng SA600A (350L)",
          model: "SA600A (350L)",
          serialNumber: "110613015-001",
          code: "SGH700001",
          manufacturer: "Sturdy",
          origin: "Đài Loan",
          categoryId: "4",
          categoryName: "Thiết bị xét nghiệm & phân tích",
          hospitalName: "SGH",
          departmentId: "infection-control",
          departmentName: "Khoa Kiểm soát nhiễm khuẩn",
          yearManufacture: "2011",
          supplier: "Sturdy Taiwan",
          ownershipType: "Sở hữu/ Owned",
          purchaseDate: "2011-07-30",
          installationDate: "2011-08-15",
          cost: 450000000,
          usefulLifeMonths: 120,
          salvageValue: 0,
          warrantyPeriod: "Hết bảo hành",
          amcCoverage: "Không/ No",
          amcProvider: "",
          amcValue: 0,
          amcPeriod: "",
          depreciationStartDate: "2011-08-15",
          technicalSpecs: "Dung tích buồng hấp: 350 lít\nNhiệt độ tiệt trùng: 105 – 134°C\nÁp suất làm việc: 0.22 – 0.23 MPa\nChế độ tiệt trùng: Tự động hoàn toàn theo chu trình cài đặt\nGia nhiệt: Bằng hơi nước bão hòa\nChất liệu buồng: Inox 304 hoặc 316 chống ăn mòn\nThời gian tiệt trùng: 0 – 99 phút\nHệ thống an toàn: Van an toàn, chống quá áp, chống quá nhiệt, khóa cửa an toàn\nỨng dụng: Dụng cụ phẫu thuật, đồ vải, dụng cụ y tế, chất lỏng\n* KHÔNG CÓ CHẾ ĐỘ HÚT CHÂN KHÔNG",
          criticalityLevel: "Trung bình/ Medium",
          utilizationLevel: "50%",
          installationLocation: "Lầu Lửng / Phòng Thanh Trùng",
          connectedSystems: "",
          serviceProvider: "Nội bộ/ Internal",
          pmFrequency: "Hàng quý/ Quaterly",
          lastPmDate: "2025-09-04",
          nextPmDate: "2026-01-15",
          calibrationStatus: "Hiệu chuẩn/ Calibration",
          uptimePercent: "95%",
          notes: "dự phòng điện trở lò hấp",
          equipmentCondition: "Khá/ Fair",
          lastBreakdownDate: "2025-06-17",
          replacementRecommended: "Có/ Yes",
          scrapDisposalDate: "",
          imageUrl: "",
          warrantyDocumentsUrl: "https://drive.google.com/drive/folders/1AYjffoLugTAuAboPL6UXS_gm_KLuEcFI",
          manualsUrl: "https://drive.google.com/drive/folders/1iQBDJTX9KxVKaub7SVEhiyIjE0NcV6O-",
          status: "in-use"
        },
        {
          name: "Nồi Hấp Tiệt Trùng SA-300H-S-A110 (40L)",
          model: "SA-300H-S-A110 (40L)",
          serialNumber: "110113011-139",
          code: "SGH700002",
          manufacturer: "STURDY",
          origin: "Đài Loan",
          categoryId: "4",
          categoryName: "Thiết bị xét nghiệm & phân tích",
          hospitalName: "SGH",
          departmentId: "infection-control",
          departmentName: "Khoa Kiểm soát nhiễm khuẩn",
          yearManufacture: "2011",
          supplier: "STURDY",
          ownershipType: "Sở hữu/ Owned",
          purchaseDate: "2011-05-10",
          installationDate: "2011-05-20",
          cost: 110000000,
          usefulLifeMonths: 120,
          salvageValue: 0,
          warrantyPeriod: "Hết bảo hành",
          amcCoverage: "Không/ No",
          amcProvider: "",
          amcValue: 0,
          amcPeriod: "",
          depreciationStartDate: "2011-05-20",
          technicalSpecs: "Dung tích buồng hấp: 40 lít\nNhiệt độ tiệt trùng: 105 – 134°C\nÁp suất làm việc: 0.22 – 0.23 MPa\nChế độ tiệt trùng: Tự động hoàn toàn theo chu trình cài đặt\nGia nhiệt: Bằng hơi nước bão hòa\nChất liệu buồng: Inox 304 hoặc 316 chống ăn mòn\nThời gian tiệt trùng: 0 – 99 phút\nHệ thống an toàn: Van an toàn, chống quá áp, chống quá nhiệt, khóa cửa an toàn\nỨng dụng: Dụng cụ phẫu thuật, đồ vải, dụng cụ y tế, chất lỏng\n* KHÔNG CÓ CHẾ ĐỘ HÚT CHÂN KHÔNG",
          criticalityLevel: "Thấp/ Low",
          utilizationLevel: "30%",
          installationLocation: "Lầu Lửng / Phòng Thanh Trùng",
          connectedSystems: "",
          serviceProvider: "Nội bộ/ Internal",
          pmFrequency: "Hàng quý/ Quaterly",
          lastPmDate: "2025-09-04",
          nextPmDate: "2026-01-15",
          calibrationStatus: "Hiệu chuẩn/ Calibration",
          uptimePercent: "92%",
          notes: "dự phòng điện trở lò hấp",
          equipmentCondition: "Khá/ Fair",
          lastBreakdownDate: "",
          replacementRecommended: "Có/ Yes",
          scrapDisposalDate: "",
          imageUrl: "",
          warrantyDocumentsUrl: "https://drive.google.com/drive/folders/1mb4WHmVnwg-RDS9QBaoTckUyzPGtze5x",
          manualsUrl: "https://drive.google.com/drive/folders/1PZme0ziJt5QYYGfhBUUOMRsrbHGemMI4",
          status: "in-use"
        },
        {
          name: "Máy rửa dụng cụ 8510E-DTH",
          model: "8510E-DTH",
          serialNumber: "EPC02114084G",
          code: "SGH700005",
          manufacturer: "BRANSONIC",
          origin: "Mỹ",
          categoryId: "4",
          categoryName: "Thiết bị xét nghiệm & phân tích",
          hospitalName: "SGH",
          departmentId: "infection-control",
          departmentName: "Khoa Kiểm soát nhiễm khuẩn",
          yearManufacture: "2011",
          supplier: "BRANSONIC USA",
          ownershipType: "Sở hữu/ Owned",
          purchaseDate: "2011-09-12",
          installationDate: "2011-09-15",
          cost: 95000000,
          usefulLifeMonths: 120,
          salvageValue: 0,
          warrantyPeriod: "Hết bảo hành",
          amcCoverage: "Không/ No",
          amcProvider: "",
          amcValue: 0,
          amcPeriod: "",
          depreciationStartDate: "2011-09-15",
          technicalSpecs: "Công suất siêu âm: ~500 W\nCông suất gia nhiệt: ~500 W\nDung tích bể rửa: 20 – 22 L\nTần số siêu âm: 40 kHz\nNguồn điện: 220V – 50/60Hz",
          criticalityLevel: "Cao/ High",
          utilizationLevel: "60%",
          installationLocation: "Lầu Lửng / Phòng Thanh Trùng",
          connectedSystems: "",
          serviceProvider: "Nội bộ/ Internal",
          pmFrequency: "Hàng quý/ Quaterly",
          lastPmDate: "2025-09-04",
          nextPmDate: "2026-01-15",
          calibrationStatus: "",
          uptimePercent: "96%",
          notes: "bạc đạn, dây curo",
          equipmentCondition: "Khá/ Fair",
          lastBreakdownDate: "",
          replacementRecommended: "Có/ Yes",
          scrapDisposalDate: "",
          imageUrl: "",
          warrantyDocumentsUrl: "https://drive.google.com/drive/folders/1G5ICIZe5SWgNKBZxnrin_tn9JZ0VYYgI",
          manualsUrl: "https://drive.google.com/drive/folders/1Yb7cCw_knKRJCIm4iTKNztb2wi6qKYHQ",
          status: "in-use"
        },
        {
          name: "MÁY X-QUANG RĂNG RXDC",
          model: "RXDC",
          serialNumber: "706J016100, 2B17135",
          code: "SGH700020",
          manufacturer: "CEFLA",
          origin: "Ý",
          categoryId: "1",
          categoryName: "Thiết bị chẩn đoán hình ảnh",
          hospitalName: "SGH",
          departmentId: "radiology-imaging",
          departmentName: "Khoa Chẩn đoán hình ảnh",
          yearManufacture: "2022",
          supplier: "CEFLA Italy",
          ownershipType: "Sở hữu/ Owned",
          purchaseDate: "2022-01-20",
          installationDate: "2022-02-05",
          cost: 320000000,
          usefulLifeMonths: 84,
          salvageValue: 0,
          warrantyPeriod: "Hết bảo hành",
          amcCoverage: "Không/ No",
          amcProvider: "",
          amcValue: 0,
          amcPeriod: "",
          depreciationStartDate: "2022-02-05",
          technicalSpecs: "Điện áp phát tia (Tube Voltage): 60 – 70 kV\nDòng tia (Tube Current): 4 – 8 mA\nCông suất tối đa: ~560 W (tùy chế độ phát)\nNguồn điện: 220–240V, 50/60Hz",
          criticalityLevel: "Trung bình/ Medium",
          utilizationLevel: "40%",
          installationLocation: "Tầng Trệt",
          connectedSystems: "HIS",
          serviceProvider: "Nội bộ/ Internal",
          pmFrequency: "Hàng quý/ Quaterly",
          lastPmDate: "2025-09-05",
          nextPmDate: "2026-01-15",
          calibrationStatus: "An toàn bức xạ/ Radiation safety",
          uptimePercent: "98%",
          notes: "",
          equipmentCondition: "Tốt/ Good",
          lastBreakdownDate: "",
          replacementRecommended: "Không/ No",
          scrapDisposalDate: "",
          imageUrl: "",
          warrantyDocumentsUrl: "https://drive.google.com/drive/folders/17f_knrsKclNgmN_scxeynvDt5a22xN49",
          manualsUrl: "https://drive.google.com/drive/folders/1iKR8gq3z4YeZC5kLzHNH1GSALk_ZGLUs",
          status: "in-use"
        },
        {
          name: "Máy chụp CT REVOLUTION EVO",
          model: "REVOLUTION EVO",
          serialNumber: "RE36A2000175YC",
          code: "SGH700021",
          manufacturer: "GE",
          origin: "Mỹ",
          categoryId: "1",
          categoryName: "Thiết bị chẩn đoán hình ảnh",
          hospitalName: "SGH",
          departmentId: "radiology-imaging",
          departmentName: "Khoa Chẩn đoán hình ảnh",
          yearManufacture: "2021",
          supplier: "Công Ty TNHH Dược Phẩm Trang Thiết Bị Y Tế T.D",
          ownershipType: "Sở hữu/ Owned",
          purchaseDate: "2021-03-15",
          installationDate: "2021-04-10",
          cost: 15400000000,
          usefulLifeMonths: 84,
          salvageValue: 100000000,
          warrantyPeriod: "Hết bảo hành",
          amcCoverage: "AMC",
          amcProvider: "Công ty kỹ thuật V.T",
          amcValue: 240000000,
          amcPeriod: "13/3/2025-13/3/2026",
          depreciationStartDate: "2021-04-10",
          technicalSpecs: "Số lát cắt (Slices): 128 lát (128-slice equivalent)\nModel ống: Performix 40 Plus\nĐiện áp: 70 / 80 / 100 / 120 / 140 kV\nDòng tia (mA): Lên đến 800 mA\nĐiện áp: 380V – 400V, 50/60Hz\nCông suất yêu cầu: 100 – 150 kVA",
          criticalityLevel: "Cao/ High",
          utilizationLevel: "70%",
          installationLocation: "Tầng Trệt",
          connectedSystems: "PACS",
          serviceProvider: "Bên thứ 3/ 3rd Party",
          pmFrequency: "Hàng quý/ Quaterly",
          lastPmDate: "2025-09-06",
          nextPmDate: "2026-01-15",
          calibrationStatus: "An toàn bức xạ/ Radiation safety",
          uptimePercent: "99%",
          notes: "dự phòng UPS",
          equipmentCondition: "Tốt/ Good",
          lastBreakdownDate: "2025-10-13",
          replacementRecommended: "Không/ No",
          scrapDisposalDate: "",
          imageUrl: "",
          warrantyDocumentsUrl: "https://drive.google.com/drive/folders/1duwnzUgfNpw1hT8Zej1T8RdaAfWc-Zpt",
          manualsUrl: "https://drive.google.com/drive/folders/1Va8SqAlxp8Bu5cKcKq9brjRLu3egZCMI",
          status: "in-use"
        },
        {
          name: "MÁY BƠM TIÊM CẢN QUANG SALIENT",
          model: "SALIENT",
          serialNumber: "D83390",
          code: "SGH700022",
          manufacturer: "IMAXEON Pty Ltd",
          origin: "Úc",
          categoryId: "3",
          categoryName: "Thiết bị phòng mổ",
          hospitalName: "SGH",
          departmentId: "radiology-imaging",
          departmentName: "Khoa Chẩn đoán hình ảnh",
          yearManufacture: "2021",
          supplier: "IMAXEON Australia",
          ownershipType: "Sở hữu/ Owned",
          purchaseDate: "2021-05-18",
          installationDate: "2021-06-01",
          cost: 185000000,
          usefulLifeMonths: 84,
          salvageValue: 0,
          warrantyPeriod: "Hết bảo hành",
          amcCoverage: "Không/ No",
          amcProvider: "",
          amcValue: 0,
          amcPeriod: "",
          depreciationStartDate: "2021-06-01",
          technicalSpecs: "Số kênh bơm: 2 kênh\nLưu lượng tiêm (Flow Rate): 0.1 – 10 mL/s\nDung tích xi-lanh: 60 – 200 mL\nÁp lực tối đa: 300 psi\nPin dự phòng: Có",
          criticalityLevel: "Trung bình/ Medium",
          utilizationLevel: "40%",
          installationLocation: "Tầng Trệt",
          connectedSystems: "",
          serviceProvider: "Nội bộ/ Internal",
          pmFrequency: "Hàng quý/ Quaterly",
          lastPmDate: "2025-09-07",
          nextPmDate: "2026-01-15",
          calibrationStatus: "",
          uptimePercent: "97%",
          notes: "",
          equipmentCondition: "Tốt/ Good",
          lastBreakdownDate: "",
          replacementRecommended: "Không/ No",
          scrapDisposalDate: "",
          imageUrl: "",
          warrantyDocumentsUrl: "https://drive.google.com/drive/folders/1DoH285BQIwlCKaIRQ0PngUhZlUTO3TOS",
          manualsUrl: "https://drive.google.com/drive/folders/1PsZ4WaJzORMj1iu-23-JED0xISga2VAj",
          status: "in-use"
        },
        {
          name: "MÁY THEO DÕI MẠCH IVY 7800",
          model: "7800",
          serialNumber: "20110266",
          code: "SGH700023",
          manufacturer: "Ivy Biomedical",
          origin: "Mỹ",
          categoryId: "2",
          categoryName: "Thiết bị hồi sức cấp cứu",
          hospitalName: "SGH",
          departmentId: "radiology-imaging",
          departmentName: "Khoa Chẩn đoán hình ảnh",
          yearManufacture: "2021",
          supplier: "Ivy USA",
          ownershipType: "Sở hữu/ Owned",
          purchaseDate: "2021-05-18",
          installationDate: "2021-06-01",
          cost: 130000000,
          usefulLifeMonths: 84,
          salvageValue: 0,
          warrantyPeriod: "Hết bảo hành",
          amcCoverage: "Không/ No",
          amcProvider: "",
          amcValue: 0,
          amcPeriod: "",
          depreciationStartDate: "2021-06-01",
          technicalSpecs: "Số đạo trình: 3/5 đạo trình\nDải tần số ECG: 0.05 – 150 Hz\nPin sạc – vận hành liên tục 2–4 giờ",
          criticalityLevel: "Trung bình/ Medium",
          utilizationLevel: "40%",
          installationLocation: "Tầng Trệt",
          connectedSystems: "",
          serviceProvider: "Nội bộ/ Internal",
          pmFrequency: "Hàng quý/ Quaterly",
          lastPmDate: "2025-09-08",
          nextPmDate: "2026-01-15",
          calibrationStatus: "",
          uptimePercent: "98%",
          notes: "",
          equipmentCondition: "Tốt/ Good",
          lastBreakdownDate: "",
          replacementRecommended: "Không/ No",
          scrapDisposalDate: "",
          imageUrl: "",
          warrantyDocumentsUrl: "https://drive.google.com/drive/folders/1DeK0yHqxNYq056EAqY6JclK8T5C1NU-d",
          manualsUrl: "https://drive.google.com/drive/folders/1qHxfTNf8Zgpg7pLHy-Vfn0nMLCUxY0S9",
          status: "in-use"
        },
        {
          name: "MÁY XQUANG DI ĐỘNG COMED ACEMOBIL-240",
          model: "ACEMOBIL-240",
          serialNumber: "AMB-200057",
          code: "SGH700024",
          manufacturer: "COMED",
          origin: "Hàn Quốc",
          categoryId: "1",
          categoryName: "Thiết bị chẩn đoán hình ảnh",
          hospitalName: "SGH",
          departmentId: "radiology-imaging",
          departmentName: "Khoa Chẩn đoán hình ảnh",
          yearManufacture: "2010",
          supplier: "COMED Korea",
          ownershipType: "Sở hữu/ Owned",
          purchaseDate: "2010-11-20",
          installationDate: "2010-12-01",
          cost: 450000000,
          usefulLifeMonths: 120,
          salvageValue: 0,
          warrantyPeriod: "Hết bảo hành",
          amcCoverage: "Không/ No",
          amcProvider: "",
          amcValue: 0,
          amcPeriod: "",
          depreciationStartDate: "2010-12-01",
          technicalSpecs: "Điện áp (kV): 40 – 110 kV\nDòng tia (mA): 10 – 100 mA\nCông suất phát tia: 5.0 kW\nĐiện áp: 220V – 50/60Hz",
          criticalityLevel: "Trung bình/ Medium",
          utilizationLevel: "40%",
          installationLocation: "Tầng Trệt",
          connectedSystems: "",
          serviceProvider: "Nội bộ/ Internal",
          pmFrequency: "Hàng quý/ Quaterly",
          lastPmDate: "2025-09-09",
          nextPmDate: "2026-01-15",
          calibrationStatus: "An toàn bức xạ/ Radiation safety",
          uptimePercent: "85%",
          notes: "hết linh kiện thay thế nếu hư hỏng",
          equipmentCondition: "Khá/ Fair",
          lastBreakdownDate: "",
          replacementRecommended: "Không/ No",
          scrapDisposalDate: "",
          imageUrl: "",
          warrantyDocumentsUrl: "https://drive.google.com/drive/folders/1w940O-imlqgVOUR_SWx53b2C4-hEiDvW",
          manualsUrl: "https://drive.google.com/drive/folders/1-WfOCAGn_pbaATmf04OGm6fkLklPAwO4",
          status: "in-use"
        },
        {
          name: "TẤM NHẬN ẢNH KTS EVS 3643",
          model: "EVS 3643",
          serialNumber: "WE71P4195JS",
          code: "SGH700025",
          manufacturer: "DRTECH",
          origin: "Hàn Quốc",
          categoryId: "1",
          categoryName: "Thiết bị chẩn đoán hình ảnh",
          hospitalName: "SGH",
          departmentId: "radiology-imaging",
          departmentName: "Khoa Chẩn đoán hình ảnh",
          yearManufacture: "2019",
          supplier: "DRTECH Korea",
          ownershipType: "Sở hữu/ Owned",
          purchaseDate: "2019-06-12",
          installationDate: "2019-06-20",
          cost: 180000000,
          usefulLifeMonths: 84,
          salvageValue: 0,
          warrantyPeriod: "Hết bảo hành",
          amcCoverage: "Không/ No",
          amcProvider: "",
          amcValue: 0,
          amcPeriod: "",
          depreciationStartDate: "2019-06-20",
          technicalSpecs: "Kích thước detector: 36 × 43 cm (14\" × 17\")\nKích thước điểm ảnh (Pixel Pitch): 140 μm\nĐộ phân giải: 2,560 × 3,072 pixels\nCông nghệ cảm biến: a-Si\nDung lượng pin: 3,000–3,500 mAh",
          criticalityLevel: "Trung bình/ Medium",
          utilizationLevel: "40%",
          installationLocation: "Tầng Trệt",
          connectedSystems: "",
          serviceProvider: "Nội bộ/ Internal",
          pmFrequency: "Hàng quý/ Quaterly",
          lastPmDate: "2025-09-10",
          nextPmDate: "2026-01-15",
          calibrationStatus: "",
          uptimePercent: "94%",
          notes: "",
          equipmentCondition: "Khá/ Fair",
          lastBreakdownDate: "2025-10-13",
          replacementRecommended: "Có/ Yes",
          scrapDisposalDate: "",
          imageUrl: "",
          warrantyDocumentsUrl: "https://drive.google.com/drive/folders/1MZNmCBq2JxJAuMNYwiSkZa2tRkocWVkf",
          manualsUrl: "https://drive.google.com/drive/folders/1xthq5ujHT8kOfYR_IJCJGidnDxN2UE7B",
          status: "in-use"
        },
        {
          name: "MÁY IN PHIM LASER DRYPIX-6000",
          model: "DRYPIX-6000",
          serialNumber: "7050150",
          code: "SGH700026",
          manufacturer: "FUJIFILM",
          origin: "Nhật Bản",
          categoryId: "1",
          categoryName: "Thiết bị chẩn đoán hình ảnh",
          hospitalName: "SGH",
          departmentId: "radiology-imaging",
          departmentName: "Khoa Chẩn đoán hình ảnh",
          yearManufacture: "2020",
          supplier: "FujiFilm Vietnam",
          ownershipType: "Sở hữu/ Owned",
          purchaseDate: "2020-04-15",
          installationDate: "2020-05-01",
          cost: 290000000,
          usefulLifeMonths: 84,
          salvageValue: 0,
          warrantyPeriod: "Hết bảo hành",
          amcCoverage: "Không/ No",
          amcProvider: "",
          amcValue: 0,
          amcPeriod: "",
          depreciationStartDate: "2020-05-01",
          technicalSpecs: "Tốc độ in: 180 phim/giờ\nNhiệt độ vận hành: 15 – 30°C\nĐộ ẩm: 20 – 80%\nTrọng lượng: 110–130 kg",
          criticalityLevel: "Trung bình/ Medium",
          utilizationLevel: "80%",
          installationLocation: "Tầng Trệt",
          connectedSystems: "",
          serviceProvider: "Nội bộ/ Internal",
          pmFrequency: "Hàng quý/ Quaterly",
          lastPmDate: "2025-09-11",
          nextPmDate: "2026-01-15",
          calibrationStatus: "",
          uptimePercent: "98%",
          notes: "",
          equipmentCondition: "Tốt/ Good",
          lastBreakdownDate: "",
          replacementRecommended: "Không/ No",
          scrapDisposalDate: "",
          imageUrl: "",
          warrantyDocumentsUrl: "https://drive.google.com/drive/folders/1fJHCS3NnogmJ9vfsLNUsRxQg5xREJgQP",
          manualsUrl: "https://drive.google.com/drive/folders/1qwGsfCulaoYx9P5vxjqZR3WFpx7wj7Aq",
          status: "in-use"
        },
        {
          name: "Máy X-quang TITAN 2000",
          model: "TITAN 2000",
          serialNumber: "062270105153-USTM",
          code: "SGH700027",
          manufacturer: "COMED",
          origin: "Hàn Quốc",
          categoryId: "1",
          categoryName: "Thiết bị chẩn đoán hình ảnh",
          hospitalName: "SGH",
          departmentId: "radiology-imaging",
          departmentName: "Khoa Chẩn đoán hình ảnh",
          yearManufacture: "2010",
          supplier: "COMED Korea",
          ownershipType: "Sở hữu/ Owned",
          purchaseDate: "2010-06-15",
          installationDate: "2010-07-01",
          cost: 1100000000,
          usefulLifeMonths: 120,
          salvageValue: 0,
          warrantyPeriod: "Hết bảo hành",
          amcCoverage: "Không/ No",
          amcProvider: "",
          amcValue: 0,
          amcPeriod: "",
          depreciationStartDate: "2010-07-01",
          technicalSpecs: "Điện áp (kV): 40 – 125 kV\nDòng tia (mA): 10 – 500 mA\nCông suất máy: 32 – 50 kW\nĐiện áp: 380V – 50/60Hz – 3 pha\nCông suất tiêu thụ: 40–70 kVA",
          criticalityLevel: "Cao/ High",
          utilizationLevel: "80%",
          installationLocation: "Tầng Trệt",
          connectedSystems: "",
          serviceProvider: "Nội bộ/ Internal",
          pmFrequency: "Hàng quý/ Quaterly",
          lastPmDate: "2025-09-12",
          nextPmDate: "2026-01-15",
          calibrationStatus: "An toàn bức xạ/ Radiation safety",
          uptimePercent: "70%",
          notes: "hết linh kiện thay thế nếu hư hỏng",
          equipmentCondition: "Kém/ Poor",
          lastBreakdownDate: "2024-08-13",
          replacementRecommended: "Có/ Yes",
          scrapDisposalDate: "",
          imageUrl: "",
          warrantyDocumentsUrl: "https://drive.google.com/drive/folders/1KlPCkb_p8oXXPQetYq8IAi2Qr4uBmkET",
          manualsUrl: "https://drive.google.com/drive/folders/1S6wvcn_vKQSwHwMkR7jPmVRy0zOlHfs1",
          status: "in-use"
        },
        {
          name: "Hệ thống nội sơ TMH DXL-200/LS-600",
          model: "DXL-200/LS-600",
          serialNumber: "0X2A2321, L6A23169",
          code: "SGH700050",
          manufacturer: "MEDTRIX",
          origin: "Việt Nam",
          categoryId: "6",
          categoryName: "Thiết bị chuyên khoa lẻ (Răng-Hàm-Mặt, Tai-Mũi-Họng, Mắt)",
          hospitalName: "SGH",
          departmentId: "outpatient",
          departmentName: "Khoa Khám Bệnh",
          yearManufacture: "2023",
          supplier: "MEDTRIX Vietnam",
          ownershipType: "Sở hữu/ Owned",
          purchaseDate: "2023-11-10",
          installationDate: "2023-11-20",
          cost: 165000000,
          usefulLifeMonths: 60,
          salvageValue: 0,
          warrantyPeriod: "Hết bảo hành",
          amcCoverage: "Không/ No",
          amcProvider: "",
          amcValue: 0,
          amcPeriod: "",
          depreciationStartDate: "2023-11-20",
          technicalSpecs: "Cảm biến: CMOS độ phân giải cao\nĐộ phân giải tín hiệu: Full HD 1080p\nCông nghệ: LED công suất cao\nCường độ sáng: ≥ 600.000 lux\nĐiện áp: 100–240V, 50/60Hz",
          criticalityLevel: "Cao/ High",
          utilizationLevel: "60%",
          installationLocation: "Tầng 1",
          connectedSystems: "HIS",
          serviceProvider: "Nội bộ/ Internal",
          pmFrequency: "Hàng quý/ Quaterly",
          lastPmDate: "2025-09-13",
          nextPmDate: "2026-01-15",
          calibrationStatus: "",
          uptimePercent: "98%",
          notes: "",
          equipmentCondition: "Tốt/ Good",
          lastBreakdownDate: "",
          replacementRecommended: "Không/ No",
          scrapDisposalDate: "",
          imageUrl: "",
          warrantyDocumentsUrl: "https://drive.google.com/drive/folders/1p7b0ZcvbVnp_0wTRLv0lOK0TjtGRhiMv",
          manualsUrl: "https://drive.google.com/drive/folders/1p7b0ZcvbVnp_0wTRLv0lOK0TjtGRhiMv",
          status: "in-use"
        },
        {
          name: "Máy truyền dịch tự động Fresenius VP7s",
          model: "VP7s",
          serialNumber: "81394105",
          code: "SGH700380",
          manufacturer: "Fresenius kabi",
          origin: "Đức",
          categoryId: "2",
          categoryName: "Thiết bị hồi sức cấp cứu",
          hospitalName: "SGH",
          departmentId: "internal-medicine",
          departmentName: "Khoa Nội",
          yearManufacture: "2025",
          supplier: "THÀNH PHÁT MEDICAL",
          ownershipType: "Sở hữu/ Owned",
          purchaseDate: "2025-02-15",
          installationDate: "2025-02-28",
          cost: 45000000,
          usefulLifeMonths: 60,
          salvageValue: 0,
          warrantyPeriod: "12 tháng bảo hành",
          amcCoverage: "Không/ No",
          amcProvider: "",
          amcValue: 0,
          amcPeriod: "",
          depreciationStartDate: "2025-02-28",
          technicalSpecs: "Dải tốc độ truyền: đến 1200 mL/h\nĐộ chính xác của tốc độ truyền: ±5%\nThể tích truyền: đến 9999ml\nThư viện thuốc: 1030 tên thuốc trong 17 thư viện thuốc\nCơ chế bơm truyền dịch: Bơm nhu động tuyến tính",
          criticalityLevel: "Cao/ High",
          utilizationLevel: "60%",
          installationLocation: "Tầng 8",
          connectedSystems: "",
          serviceProvider: "Nội bộ/ Internal",
          pmFrequency: "Hàng quý/ Quaterly",
          lastPmDate: "2025-09-15",
          nextPmDate: "2026-01-15",
          calibrationStatus: "",
          uptimePercent: "99%",
          notes: "",
          equipmentCondition: "Tốt/ Good",
          lastBreakdownDate: "",
          replacementRecommended: "Không/ No",
          scrapDisposalDate: "",
          imageUrl: "",
          warrantyDocumentsUrl: "https://drive.google.com/drive/folders/1PtajVuxmw81wzNZwOVgYKmAy_w7EIkuq",
          manualsUrl: "https://drive.google.com/drive/folders/18ZXBXCQU7N-2Keir0vm9jfqNwY9BgjqD",
          status: "in-use"
        }
      ];

      // Add each device
      for (const dev of sghSampleDevices) {
        // Check if code already exists
        const exists = devices.some(d => d.code === dev.code);
        if (!exists) {
          const deviceData = {
            ...dev,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          };
          await addDoc(collection(db, 'medical_equipments'), deviceData);
          await logActivity(dev.code, dev.name, dev.code, 'import', `Nạp dữ liệu mẫu SGH thực tế.`);
        }
      }

      alert("Đã nạp thành công 13 thiết bị y tế thực tế từ bệnh viện SGH!");
      setActiveSubTab('list');
    } catch (err) {
      console.error(err);
      alert("Đã xảy ra lỗi khi nạp dữ liệu mẫu.");
    } finally {
      setLoading(false);
    }
  };

  // 1d. Xóa thiết bị (Delete device helpers)
  const confirmDeleteDevice = (device: MedicalDevice) => {
    setDeviceToDelete(device);
  };

  const executeDeleteDevice = async () => {
    if (!deviceToDelete) return;
    setLoading(true);
    try {
      await deleteDoc(doc(db, 'medical_equipments', deviceToDelete.id));
      await logActivity(deviceToDelete.id, deviceToDelete.name, deviceToDelete.code, 'import', `Đã xóa thiết bị y tế khỏi hệ thống.`);
      setDeviceToDelete(null);
    } catch (err) {
      console.error("Error deleting device:", err);
    } finally {
      setLoading(false);
    }
  };

  const confirmDeleteAllDevices = () => {
    if (devices.length === 0) return;
    setShowDeleteAllConfirm(true);
  };

  const executeDeleteAllDevices = async () => {
    setShowDeleteAllConfirm(false);
    setLoading(true);
    try {
      const deletePromises = devices.map(device => deleteDoc(doc(db, 'medical_equipments', device.id)));
      await Promise.all(deletePromises);
    } catch (err) {
      console.error("Error deleting all devices:", err);
    } finally {
      setLoading(false);
    }
  };

  // Image Drag & Drop / File selection helper
  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImageFileBase64(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // 2. Xuất TBYT (Handover / Export to department)
  const handleExportDevice = async () => {
    if (!showActionDevice || !actionTargetDept) return;
    const dept = departments.find(d => d.id === actionTargetDept);
    if (!dept) return;

    try {
      await updateDoc(doc(db, 'medical_equipments', showActionDevice.id), {
        departmentId: dept.id,
        departmentName: dept.name,
        status: 'in-use',
        updatedAt: serverTimestamp()
      });

      await logActivity(
        showActionDevice.id, 
        showActionDevice.name, 
        showActionDevice.code, 
        'export', 
        `Xuất bàn giao từ Kho tổng thiết bị sang Khoa/Phòng: ${dept.name}. Ghi chú: ${actionNotes}`
      );

      setShowExportModal(false);
      setShowActionDevice(null);
      setActionNotes('');
      setActionTargetDept('');
      alert("Đã xuất bàn giao thiết bị thành công!");
    } catch (e) {
      console.error(e);
      alert("Có lỗi xảy ra!");
    }
  };

  // 3. Phân bổ TBYT (Allocate to specific staff)
  const handleAllocateDevice = async () => {
    if (!showActionDevice || !actionTargetUser) return;
    const user = users.find(u => u.uid === actionTargetUser);
    if (!user) return;

    try {
      await updateDoc(doc(db, 'medical_equipments', showActionDevice.id), {
        assignedUserId: user.uid,
        assignedUserName: user.displayName,
        updatedAt: serverTimestamp()
      });

      await logActivity(
        showActionDevice.id, 
        showActionDevice.name, 
        showActionDevice.code, 
        'allocate', 
        `Phân bổ bàn giao trực tiếp cho Nhân sự chịu trách nhiệm: ${user.displayName}. Ghi chú: ${actionNotes}`
      );

      setShowAllocateModal(false);
      setShowActionDevice(null);
      setActionNotes('');
      setActionTargetUser('');
      alert("Đã phân bổ thiết bị thành công!");
    } catch (e) {
      console.error(e);
      alert("Có lỗi xảy ra!");
    }
  };

  // 4. Luân chuyển TBYT (Transfer between departments)
  const handleTransferDevice = async () => {
    if (!showActionDevice || !actionTargetDept) return;
    const dept = departments.find(d => d.id === actionTargetDept);
    if (!dept) return;

    const oldDeptName = showActionDevice.departmentName;

    try {
      await updateDoc(doc(db, 'medical_equipments', showActionDevice.id), {
        departmentId: dept.id,
        departmentName: dept.name,
        assignedUserId: null, // Reset individual assignment upon dept transfer
        assignedUserName: null,
        updatedAt: serverTimestamp()
      });

      await logActivity(
        showActionDevice.id, 
        showActionDevice.name, 
        showActionDevice.code, 
        'transfer', 
        `Luân chuyển thiết bị y tế từ Khoa/phòng [${oldDeptName}] sang Khoa/phòng [${dept.name}]. Lý do: ${actionNotes}`
      );

      setShowTransferModal(false);
      setShowActionDevice(null);
      setActionNotes('');
      setActionTargetDept('');
      alert("Đã luân chuyển thiết bị thành công!");
    } catch (e) {
      console.error(e);
      alert("Có lỗi xảy ra!");
    }
  };

  // New handlers for Luân chuyển/Circulation feature
  const handleCreateTransferRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTransferDeviceId || !newTransferToDept) {
      alert("Vui lòng chọn thiết bị và nhập đơn vị nhận!");
      return;
    }

    const device = devices.find(d => d.id === newTransferDeviceId);
    if (!device) {
      alert("Thiết bị không tồn tại!");
      return;
    }

    try {
      const transferData = {
        deviceId: device.id,
        deviceName: device.name,
        deviceCode: device.code,
        fromDeptId: device.departmentId || 'warehouse',
        fromDeptName: device.departmentName || 'Kho tổng thiết bị',
        toDeptId: newTransferToDept.toLowerCase().replace(/[^a-zA-Z0-9]/g, '_'),
        toDeptName: `Bệnh viện Đa khoa thành phố Cần Thơ ➔ ${newTransferToDept}`,
        reason: newTransferReason,
        contactPerson: newTransferContact || '—',
        returnDate: newTransferReturnDate ? format(new Date(newTransferReturnDate), 'dd/MM/yyyy') : '—',
        status: 'pending', // Default is pending
        transferType: newTransferType,
        createdAt: format(new Date(), 'dd/MM/yyyy HH:mm')
      };

      await addDoc(collection(db, 'medical_equipment_transfers'), transferData);

      // Log activity
      await logActivity(
        device.id,
        device.name,
        device.code,
        'transfer',
        `Tạo yêu cầu luân chuyển thiết bị [${device.name}] sang [${newTransferToDept}]. Lý do: ${newTransferReason}`
      );

      // Reset form and close modal
      setShowCreateTransferModal(false);
      setNewTransferDeviceId('');
      setNewTransferToDept('');
      setNewTransferContact('');
      setNewTransferReturnDate('');
      setNewTransferReason('Phục vụ bệnh nhân');
      alert("Tạo yêu cầu luân chuyển thành công!");
    } catch (error) {
      console.error("Error creating transfer:", error);
      alert("Có lỗi xảy ra khi tạo yêu cầu luân chuyển!");
    }
  };

  const handleUpdateTransferStatus = async (transferId: string, newStatus: TransferRequest['status']) => {
    try {
      const transfer = transfers.find(t => t.id === transferId);
      if (!transfer) return;

      const updateData: any = { status: newStatus };
      if (newStatus === 'completed') {
        updateData.returnDate = format(new Date(), 'dd/MM/yyyy');
      }

      await updateDoc(doc(db, 'medical_equipment_transfers', transferId), updateData);

      if (transfer.deviceId) {
        let action = 'transfer';
        let notes = `Cập nhật trạng thái luân chuyển thiết bị sang: ${newStatus}`;
        if (newStatus === 'completed') {
          action = 'reclaim';
          notes = `Hoàn thành luân chuyển thiết bị. Nhận hoàn trả thiết bị từ [${transfer.toDeptName}]`;
        }
        await logActivity(transfer.deviceId, transfer.deviceName, transfer.deviceCode, action as any, notes);
      }
    } catch (error) {
      console.error("Error updating transfer status:", error);
      alert("Có lỗi xảy ra khi cập nhật!");
    }
  };

  const handleUpdateTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTransfer || !editingTransfer.id) return;
    
    try {
      const { id, ...rest } = editingTransfer;
      await updateDoc(doc(db, 'medical_equipment_transfers', id), { ...rest });
      setShowTransferEditModal(false);
      setEditingTransfer(null);
      alert("Đã cập nhật phiếu luân chuyển thành công!");
    } catch (error) {
      console.error("Error updating transfer:", error);
      alert("Có lỗi xảy ra khi cập nhật!");
    }
  };

  const executeDeleteTransfer = async () => {
    if (!transferToDelete || !transferToDelete.id) return;
    try {
      await deleteDoc(doc(db, 'medical_equipment_transfers', transferToDelete.id));
      setTransferToDelete(null);
    } catch (error) {
      console.error("Error deleting transfer:", error);
      alert("Có lỗi xảy ra khi xóa!");
    }
  };

  const handleCompleteTransfer = async (transferId: string) => {
    await handleUpdateTransferStatus(transferId, 'completed');
    alert("Đã hoàn thành luân chuyển và nhận thiết bị hoàn trả!");
  };

  // 5. Thu hồi TBYT (Recall device back to central store)
  const handleReclaimDevice = async () => {
    if (!showActionDevice) return;
    const oldDeptName = showActionDevice.departmentName;

    try {
      await updateDoc(doc(db, 'medical_equipments', showActionDevice.id), {
        departmentId: 'warehouse',
        departmentName: 'Kho tổng thiết bị',
        assignedUserId: null,
        assignedUserName: null,
        status: 'available',
        updatedAt: serverTimestamp()
      });

      await logActivity(
        showActionDevice.id, 
        showActionDevice.name, 
        showActionDevice.code, 
        'reclaim', 
        `Thu hồi thiết bị từ Khoa/phòng [${oldDeptName}] về Kho tổng thiết bị y tế. Lý do: ${actionNotes}`
      );

      setShowReclaimModal(false);
      setShowActionDevice(null);
      setActionNotes('');
      alert("Đã thu hồi thiết bị về Kho tổng thành công!");
    } catch (e) {
      console.error(e);
      alert("Có lỗi xảy ra!");
    }
  };

  // 6. Gửi yêu cầu Sửa chữa (Repair request submission)
  const handleRequestRepair = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const targetDevice = showActionDevice || devices.find(d => d.id === selectedRepairDeviceId);
    if (!targetDevice) {
      alert("Vui lòng chọn thiết bị báo hỏng!");
      return;
    }
    if (!actionNotes.trim()) {
      alert("Vui lòng điền mô tả sự cố hư hỏng!");
      return;
    }

    try {
      const repairData: Omit<RepairRequest, 'id'> = {
        deviceId: targetDevice.id,
        deviceName: targetDevice.name,
        deviceCode: targetDevice.code,
        requestDepartmentId: targetDevice.departmentId || 'unknown',
        requestDepartmentName: targetDevice.departmentName || 'Khoa/Phòng chưa rõ',
        requestedBy: currentUser.displayName || 'CBNV',
        requestedByEmail: currentUser.email || '',
        requestDate: format(new Date(), 'yyyy-MM-dd'),
        description: actionNotes,
        status: 'pending',
        createdAt: serverTimestamp()
      };

      await addDoc(collection(db, 'medical_equipment_repairs'), repairData);
      
      // Update device status to 'broken'
      await updateDoc(doc(db, 'medical_equipments', targetDevice.id), {
        status: 'broken',
        updatedAt: serverTimestamp()
      });

      await logActivity(
        targetDevice.id, 
        targetDevice.name, 
        targetDevice.code, 
        'repair', 
        `Gửi yêu cầu sửa chữa thiết bị. Mô tả lỗi: ${actionNotes}`
      );

      setShowRepairModal(false);
      setShowActionDevice(null);
      setSelectedRepairDeviceId('');
      setActionNotes('');
      alert("Gửi yêu cầu sửa chữa thành công! Phòng Vật tư - Thiết bị y tế sẽ sớm tiếp nhận.");
    } catch (err) {
      console.error(err);
      alert("Có lỗi xảy ra!");
    }
  };

  const handleUpdateRepair = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRepair || !editingRepair.id) return;
    
    try {
      const { id, ...rest } = editingRepair;
      await updateDoc(doc(db, 'medical_equipment_repairs', id), { ...rest });
      setShowRepairEditModal(false);
      setEditingRepair(null);
      alert("Đã cập nhật yêu cầu sửa chữa thành công!");
    } catch (error) {
      console.error("Error updating repair:", error);
      alert("Có lỗi xảy ra khi cập nhật!");
    }
  };

  const executeDeleteRepair = async () => {
    if (!repairToDelete || !repairToDelete.id) return;
    try {
      await deleteDoc(doc(db, 'medical_equipment_repairs', repairToDelete.id));
      setRepairToDelete(null);
    } catch (error) {
      console.error("Error deleting repair:", error);
      alert("Có lỗi xảy ra khi xóa!");
    }
  };

  // Update repair request status (Admin/IT only)
  const handleUpdateRepairStatus = async (
    repairId: string, 
    devId: string, 
    newStatus: RepairRequest['status'],
    customTech?: string,
    customCost?: number
  ) => {
    try {
      const updateData: any = { status: newStatus };
      const finalCost = customCost !== undefined ? customCost : (Number(actionCost) || 0);
      const finalTech = customTech !== undefined ? customTech : (actionTechnician || currentUser.displayName);

      if (newStatus === 'repairing') {
        updateData.technicianName = finalTech;
      } else if (newStatus === 'completed') {
        updateData.repairCost = finalCost;
        updateData.completedDate = format(new Date(), 'yyyy-MM-dd');
        updateData.notes = actionNotes;
      }

      await updateDoc(doc(db, 'medical_equipment_repairs', repairId), updateData);

      // Update equipment status based on repair outcome
      let targetStatus: MedicalDevice['status'] = 'in-use';
      if (newStatus === 'repairing') {
        targetStatus = 'maintenance';
      } else if (newStatus === 'completed') {
        targetStatus = 'in-use';
      } else if (newStatus === 'cancelled') {
        targetStatus = 'in-use'; // Restore
      }

      await updateDoc(doc(db, 'medical_equipments', devId), {
        status: targetStatus,
        updatedAt: serverTimestamp()
      });

      const rep = repairs.find(r => r.id === repairId);
      await logActivity(
        devId, 
        rep?.deviceName || 'TBYT', 
        rep?.deviceCode || '', 
        'repair', 
        `Cập nhật trạng thái sửa chữa thành [${newStatus}]. Chi phí: ${finalCost.toLocaleString()} VND.`
      );

      setActionCost('');
      setActionNotes('');
      setActionTechnician('');
      alert("Đã cập nhật trạng thái sửa chữa!");
    } catch (err) {
      console.error(err);
      alert("Lỗi!");
    }
  };

  // 7. Bảo trì thiết bị (Periodic maintenance schedule / execution)
  const handleScheduleMaintenance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!showActionDevice) return;

    try {
      const scheduleData: Omit<MaintenanceLog, 'id'> = {
        deviceId: showActionDevice.id,
        deviceName: showActionDevice.name,
        deviceCode: showActionDevice.code,
        maintenanceType: actionType as MaintenanceLog['maintenanceType'],
        scheduledDate: actionDate,
        status: 'scheduled',
        createdAt: serverTimestamp()
      };

      await addDoc(collection(db, 'medical_equipment_maintenance'), scheduleData);
      await logActivity(
        showActionDevice.id, 
        showActionDevice.name, 
        showActionDevice.code, 
        'maintenance', 
        `Lên lịch bảo trì định kỳ (${actionType}) vào ngày ${actionDate}`
      );

      setShowMaintenanceModal(false);
      setShowActionDevice(null);
      alert("Đã lên lịch bảo trì thành công!");
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdateMaintenanceRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMaintenance || !editingMaintenance.id) return;
    
    try {
      const { id, ...rest } = editingMaintenance;
      await updateDoc(doc(db, 'medical_equipment_maintenance', id), { ...rest });
      setShowMaintenanceEditModal(false);
      setEditingMaintenance(null);
      alert("Đã cập nhật yêu cầu bảo trì thành công!");
    } catch (error) {
      console.error("Error updating maintenance:", error);
      alert("Có lỗi xảy ra khi cập nhật!");
    }
  };

  const executeDeleteMaintenance = async () => {
    if (!maintenanceToDelete || !maintenanceToDelete.id) return;
    try {
      await deleteDoc(doc(db, 'medical_equipment_maintenance', maintenanceToDelete.id));
      setMaintenanceToDelete(null);
    } catch (error) {
      console.error("Error deleting maintenance:", error);
      alert("Có lỗi xảy ra khi xóa!");
    }
  };

  const handleCompleteMaintenance = async (maintId: string, devId: string, customCost?: number) => {
    try {
      const finalCost = customCost !== undefined ? customCost : (Number(actionCost) || 0);
      await updateDoc(doc(db, 'medical_equipment_maintenance', maintId), {
        status: 'completed',
        performedDate: format(new Date(), 'yyyy-MM-dd'),
        performedBy: currentUser.displayName,
        cost: finalCost,
        result: 'Đạt yêu cầu kỹ thuật lâm sàng',
        notes: actionNotes
      });

      await updateDoc(doc(db, 'medical_equipments', devId), {
        status: 'in-use', // Restore status back to active
        updatedAt: serverTimestamp()
      });

      const maintItem = maintenance.find(m => m.id === maintId);
      await logActivity(
        devId, 
        maintItem?.deviceName || '', 
        maintItem?.deviceCode || '', 
        'maintenance', 
        `Hoàn tất bảo dưỡng kỹ thuật định kỳ. Chi phí: ${finalCost.toLocaleString()} VND.`
      );

      setActionCost('');
      setActionNotes('');
      alert("Đã hoàn tất bảo dưỡng thiết bị thành công!");
    } catch (err) {
      console.error(err);
    }
  };

  // 8. Định mức TBYT (Set quotas per department)
  const handleSaveQuota = async (deptId: string, categoryName: string, limitVal: number) => {
    try {
      const dept = departments.find(d => d.id === deptId);
      if (!dept) return;

      const existing = quotas.find(q => q.departmentId === deptId && q.categoryName === categoryName);
      if (existing && existing.id) {
        await updateDoc(doc(db, 'medical_equipment_quotas', existing.id), {
          quotaLimit: limitVal
        });
      } else {
        await addDoc(collection(db, 'medical_equipment_quotas'), {
          departmentId: deptId,
          departmentName: dept.name,
          categoryName,
          quotaLimit: limitVal
        });
      }
      alert("Đã cập nhật định mức thành công!");
    } catch (err) {
      console.error(err);
    }
  };

  // QR Simulation Search state
  const [qrCodeInput, setQrCodeInput] = useState('');
  const [scannedDevice, setScannedDevice] = useState<MedicalDevice | null>(null);

  const handleQRScanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = qrCodeInput.trim().toUpperCase();
    const found = devices.find(d => d.code === clean || d.serialNumber === clean);
    if (found) {
      setScannedDevice(found);
    } else {
      setScannedDevice(null);
      alert("Không tìm thấy thiết bị y tế tương thích với mã quét!");
    }
  };

  // DEPRECIATION CALCULATION (OPTIMAL: Straight-line method calculated by month/year)
  const calculateDepreciation = (device: MedicalDevice) => {
    const cost = device.cost;
    const usefulLife = device.usefulLifeMonths || 60; // total term
    const salvage = device.salvageValue || 0;
    
    if (cost <= 0 || usefulLife <= 0) return { accumulated: 0, currentBookValue: cost, monthsRemaining: 0, percentage: 0 };

    const startDateStr = device.depreciationStartDate || device.purchaseDate;
    if (!startDateStr) return { accumulated: 0, currentBookValue: cost, monthsRemaining: usefulLife, percentage: 0 };

    const purchase = parseISO(startDateStr);
    const monthsElapsed = differenceInMonths(new Date(), purchase);
    
    if (monthsElapsed <= 0) {
      return { accumulated: 0, currentBookValue: cost, monthsRemaining: usefulLife, percentage: 0 };
    }

    if (monthsElapsed >= usefulLife) {
      return { accumulated: cost - salvage, currentBookValue: salvage, monthsRemaining: 0, percentage: 100 };
    }

    const monthlyDepAmount = (cost - salvage) / usefulLife;
    const accumulated = monthlyDepAmount * monthsElapsed;
    const currentBookValue = cost - accumulated;
    const monthsRemaining = usefulLife - monthsElapsed;
    const percentage = Math.round((accumulated / cost) * 100);

    return {
      accumulated: Math.round(accumulated),
      currentBookValue: Math.round(currentBookValue),
      monthsRemaining,
      percentage
    };
  };

  // Filters computed logic
  const filteredDevices = useMemo(() => {
    return devices.filter(d => {
      const matchSearch = d.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          d.code.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          d.serialNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          d.model.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          (d.supplier && d.supplier.toLowerCase().includes(searchTerm.toLowerCase())) ||
                          (d.amcProvider && d.amcProvider.toLowerCase().includes(searchTerm.toLowerCase())) ||
                          (d.categoryName && d.categoryName.toLowerCase().includes(searchTerm.toLowerCase()));
      
      const matchStatus = statusFilter === 'all' ? true : 
                          (statusFilter === 'available' ? (d.status === 'available' || d.departmentId === 'warehouse') :
                           statusFilter === 'in-use' ? (d.status === 'in-use' && d.departmentId !== 'warehouse') :
                           d.status === statusFilter);
      const matchDept = deptFilter === 'all' ? true : d.departmentId === deptFilter;
      const matchCategory = categoryFilter === 'all' ? true : d.categoryId === categoryFilter;
      const matchSidebarCategory = selectedCategoryId === 'all' ? true : d.categoryId === selectedCategoryId;

      return matchSearch && matchStatus && matchDept && matchCategory && matchSidebarCategory;
    });
  }, [devices, searchTerm, statusFilter, deptFilter, categoryFilter, selectedCategoryId]);

  // Performance-optimized visible slice to limit DOM elements
  const visibleDevices = useMemo(() => {
    return filteredDevices.slice(0, visibleCount);
  }, [filteredDevices, visibleCount]);

  // Dashboard Stats Computed
  const stats = useMemo(() => {
    const totalCount = devices.length;
    const inUse = devices.filter(d => d.status === 'in-use').length;
    const broken = devices.filter(d => d.status === 'broken').length;
    const maint = devices.filter(d => d.status === 'maintenance').length;
    const warehouse = devices.filter(d => d.departmentId === 'warehouse' || d.status === 'available').length;

    let totalInvestment = 0;
    let totalAccDepreciation = 0;
    let totalBookValue = 0;

    devices.forEach(d => {
      totalInvestment += d.cost;
      const dep = calculateDepreciation(d);
      totalAccDepreciation += dep.accumulated;
      totalBookValue += dep.currentBookValue;
    });

    const averageDepreciationPercentage = totalInvestment > 0 ? ((totalAccDepreciation / totalInvestment) * 100).toFixed(1) : '0.0';

    return {
      totalCount,
      inUse,
      broken,
      maint,
      warehouse,
      totalInvestment,
      totalAccDepreciation,
      totalBookValue,
      averageDepreciationPercentage
    };
  }, [devices]);

  // Dynamic stats for reports (Xuất-Nhập-Tồn, Bảo trì / Sửa chữa, Sử dụng thiết bị)
  const xuatNhapTonStats = useMemo(() => {
    // Total devices imported
    const totalImported = devices.length;
    const totalImportedCost = devices.reduce((sum, d) => sum + (d.cost || 0), 0);
    
    // Allocated devices (not in 'warehouse')
    const allocatedDevices = devices.filter(d => d.departmentId && d.departmentId !== 'warehouse');
    const totalAllocated = allocatedDevices.length;
    const totalAllocatedCost = allocatedDevices.reduce((sum, d) => sum + (d.cost || 0), 0);
    const allocationRate = totalImported > 0 ? ((totalAllocated / totalImported) * 100).toFixed(1) : '0.0';

    // Warehouse inventory
    const warehouseDevices = devices.filter(d => d.departmentId === 'warehouse' || !d.departmentId);
    const totalInWarehouse = warehouseDevices.length;
    const totalWarehouseCost = warehouseDevices.reduce((sum, d) => sum + (d.cost || 0), 0);

    // Monthly Import/Export Trend for 2026
    const months = ['Thg 1', 'Thg 2', 'Thg 3', 'Thg 4', 'Thg 5', 'Thg 6', 'Thg 7', 'Thg 8', 'Thg 9', 'Thg 10', 'Thg 11', 'Thg 12'];
    const monthlyTrendData = months.map((m, idx) => {
      const targetMonth = idx + 1;
      
      const realImports = devices.filter(d => {
        const dateStr = d.purchaseDate || d.createdAt;
        if (!dateStr) return false;
        let year = 2026;
        let month = 1;
        try {
          if (typeof dateStr === 'string') {
            if (dateStr.includes('-')) {
              const parts = dateStr.split('-');
              year = parseInt(parts[0]);
              month = parseInt(parts[1]);
            } else if (dateStr.includes('/')) {
              const parts = dateStr.split('/');
              year = parseInt(parts[2]);
              month = parseInt(parts[1]);
            }
          } else if (typeof dateStr.toDate === 'function') {
            const dDate = dateStr.toDate();
            year = dDate.getFullYear();
            month = dDate.getMonth() + 1;
          } else if (dateStr instanceof Date) {
            year = dateStr.getFullYear();
            month = dateStr.getMonth() + 1;
          }
        } catch (e) {
          return false;
        }
        return year === 2026 && month === targetMonth;
      }).length;

      const realAllocated = devices.filter(d => {
        if (!d.departmentId || d.departmentId === 'warehouse') return false;
        const dateStr = d.purchaseDate || d.createdAt;
        if (!dateStr) return false;
        let year = 2026;
        let month = 1;
        try {
          if (typeof dateStr === 'string') {
            if (dateStr.includes('-')) {
              const parts = dateStr.split('-');
              year = parseInt(parts[0]);
              month = parseInt(parts[1]);
            } else if (dateStr.includes('/')) {
              const parts = dateStr.split('/');
              year = parseInt(parts[2]);
              month = parseInt(parts[1]);
            }
          } else if (typeof dateStr.toDate === 'function') {
            const dDate = dateStr.toDate();
            year = dDate.getFullYear();
            month = dDate.getMonth() + 1;
          } else if (dateStr instanceof Date) {
            year = dateStr.getFullYear();
            month = dateStr.getMonth() + 1;
          }
        } catch (e) {
          return false;
        }
        return year === 2026 && month === targetMonth;
      }).length;

      return {
        name: m,
        'Nhập kho': realImports,
        'Bàn giao': realAllocated,
      };
    });

    // Category distribution of warehouse inventory
    const categoryDistribution = deviceCategories.map(cat => {
      const count = warehouseDevices.filter(d => d.categoryId === cat.id).length;
      return {
        name: cat.name,
        value: count,
      };
    }).filter(item => item.value > 0).slice(0, 5);

    return {
      totalImported,
      totalImportedCost,
      totalAllocated,
      totalAllocatedCost,
      allocationRate,
      totalInWarehouse,
      totalWarehouseCost,
      monthlyTrendData,
      categoryDistribution
    };
  }, [devices, deviceCategories]);

  const baoTriSuaChuaStats = useMemo(() => {
    // Filter repairs by period (2026)
    const filteredRepairs = repairs.filter(r => {
      if (!r.requestDate) return true;
      return r.requestDate.startsWith('2026');
    });

    const filteredMaintenance = maintenance.filter(m => {
      if (!m.scheduledDate) return true;
      return m.scheduledDate.startsWith('2026');
    });

    // Repair metrics
    const totalRepairs = filteredRepairs.length;
    const completedRepairs = filteredRepairs.filter(r => r.status === 'completed').length;
    const pendingRepairs = filteredRepairs.filter(r => r.status === 'pending').length;
    const repairingRepairs = filteredRepairs.filter(r => r.status === 'repairing').length;
    const cancelledRepairs = filteredRepairs.filter(r => r.status === 'cancelled').length;
    
    const repairSuccessRate = totalRepairs > 0 ? ((completedRepairs / totalRepairs) * 100).toFixed(1) : '0.0';

    // Maintenance metrics
    const totalMaintenance = filteredMaintenance.length;
    const completedMaintenance = filteredMaintenance.filter(m => m.status === 'completed').length;
    const scheduledMaintenance = filteredMaintenance.filter(m => m.status === 'scheduled').length;
    const displayMaintenanceRate = totalMaintenance > 0 ? ((completedMaintenance / totalMaintenance) * 100).toFixed(1) : '0.0';

    // Costs
    const totalRepairCost = filteredRepairs.reduce((sum, r) => sum + (r.repairCost || 0), 0);
    const repairsWithCost = filteredRepairs.filter(r => r.status === 'completed' && r.repairCost && r.repairCost > 0);
    const countWithCost = repairsWithCost.length;
    const averageRepairCost = countWithCost > 0 ? Math.round(totalRepairCost / countWithCost) : 0;
    const countMissingCost = Math.max(0, completedRepairs - countWithCost);

    // Monthly data aggregator for repair trend in 2026
    const months = ['Thg 1', 'Thg 2', 'Thg 3', 'Thg 4', 'Thg 5', 'Thg 6', 'Thg 7', 'Thg 8', 'Thg 9', 'Thg 10', 'Thg 11', 'Thg 12'];
    const monthlyTrend = months.map((m, idx) => {
      const monthStr = String(idx + 1).padStart(2, '0');
      const monthlyRepairs = filteredRepairs.filter(r => r.requestDate && r.requestDate.split('-')[1] === monthStr).length;
      const monthlyCompleted = filteredRepairs.filter(r => r.requestDate && r.requestDate.split('-')[1] === monthStr && r.status === 'completed').length;

      return {
        name: m,
        'Yêu cầu': monthlyRepairs,
        'Hoàn thành': monthlyCompleted,
      };
    });

    // Status distribution
    const repairStatusData = [
      { name: 'Đã hoàn thành', value: completedRepairs, fill: '#E05A36' },
      { name: 'Đang sửa chữa', value: repairingRepairs, fill: '#1E40AF' },
      { name: 'Chờ xử lý', value: pendingRepairs, fill: '#3B82F6' },
      { name: 'Đã hủy', value: cancelledRepairs, fill: '#EF4444' },
    ].filter(item => item.value > 0);

    return {
      totalRepairs,
      completedRepairs,
      repairSuccessRate,
      totalMaintenance,
      maintenanceSuccessRate: displayMaintenanceRate,
      scheduledMaintenance,
      totalRepairCost,
      averageRepairCost,
      countWithCost,
      countMissingCost,
      monthlyTrend,
      repairStatusData,
    };
  }, [repairs, maintenance]);

  const suDungStats = useMemo(() => {
    // General usage rate
    const totalDevices = devices.length;
    const inUseDevices = devices.filter(d => d.status === 'in-use').length;
    const usageRate = totalDevices > 0 ? ((inUseDevices / totalDevices) * 100).toFixed(1) : '0.0';

    // Find department with most devices
    const deptDeviceCounts = departments.map(dept => {
      const count = devices.filter(d => d.departmentId === dept.id).length;
      return { name: dept.name, count };
    }).sort((a, b) => b.count - a.count);

    const topDeptName = deptDeviceCounts[0]?.count > 0 ? deptDeviceCounts[0]?.name : 'Chưa phân bổ';
    const topDeptCount = deptDeviceCounts[0]?.count > 0 ? deptDeviceCounts[0]?.count : 0;

    // Status breakdowns
    const statusBreakdown = [
      { name: 'Đang vận hành', value: devices.filter(d => d.status === 'in-use').length, fill: '#10B981' },
      { name: 'Sẵn sàng trong kho', value: devices.filter(d => d.status === 'available' || d.departmentId === 'warehouse').length, fill: '#3B82F6' },
      { name: 'Đang báo hỏng', value: devices.filter(d => d.status === 'broken').length, fill: '#EF4444' },
      { name: 'Đang bảo dưỡng', value: devices.filter(d => d.status === 'maintenance' || d.status === 'under-maintenance').length, fill: '#F59E0B' },
    ].filter(item => item.value > 0);

    // Department-wise distribution
    const departmentDistribution = departments.map(dept => {
      return {
        name: dept.name,
        'Số lượng TBYT': devices.filter(d => d.departmentId === dept.id).length
      };
    }).filter(item => item['Số lượng TBYT'] > 0).slice(0, 8);

    return {
      usageRate,
      topDeptName,
      topDeptCount,
      statusBreakdown,
      departmentDistribution
    };
  }, [devices, departments]);

  // Dynamic granular report details table calculation
  const reportDetailList = useMemo(() => {
    // Helper to determine if a date falls within the selected period of 2026
    const isDateInPeriod = (dateStr: any) => {
      if (!dateStr) return true;
      let year = 2026;
      let month = 1;
      
      try {
        if (typeof dateStr === 'string') {
          if (dateStr.includes('-')) {
            const parts = dateStr.split('-');
            year = parseInt(parts[0]);
            month = parseInt(parts[1]);
          } else if (dateStr.includes('/')) {
            const parts = dateStr.split('/');
            year = parseInt(parts[2]);
            month = parseInt(parts[1]);
          }
        } else if (dateStr && typeof dateStr.toDate === 'function') {
          const d = dateStr.toDate();
          year = d.getFullYear();
          month = d.getMonth() + 1;
        } else if (dateStr instanceof Date) {
          year = dateStr.getFullYear();
          month = dateStr.getMonth() + 1;
        }
      } catch (e) {
        return true;
      }

      if (year !== 2026) return false;
      if (reportPeriod === 'full_year_2026') return true;
      if (reportPeriod === 'q1_2026') return month >= 1 && month <= 3;
      if (reportPeriod === 'q2_2026') return month >= 4 && month <= 6;
      if (reportPeriod === 'q3_2026') return month >= 7 && month <= 9;
      if (reportPeriod === 'q4_2026') return month >= 10 && month <= 12;
      return true;
    };

    const deviceToItem = (d: MedicalDevice) => {
      const dep = calculateDepreciation(d);
      return {
        id: d.id,
        code: d.code,
        name: d.name,
        typeOrCategory: d.categoryName || 'Thiết bị y tế',
        date: d.purchaseDate || '—',
        status: d.status === 'in-use' ? 'Đang vận hành' : d.status === 'broken' ? 'Báo hỏng' : d.status === 'maintenance' ? 'Bảo dưỡng' : 'Trong kho',
        additionalLabel1: 'Khoa phòng lâm sàng',
        additionalValue1: d.departmentName || 'Kho tổng TBYT',
        additionalLabel2: 'Nguyên giá tài sản',
        additionalValue2: (d.cost || 0).toLocaleString() + ' đ'
      };
    };

    if (reportSubTab === 'xuat_nhap_ton') {
      const periodDevices = devices.filter(d => isDateInPeriod(d.purchaseDate || d.createdAt));
      
      if (selectedReportMetric === 'tong_nhap_moi') {
        return periodDevices.map(deviceToItem);
      }
      if (selectedReportMetric === 'gia_tri_nhap_kho') {
        return periodDevices.filter(d => (d.cost || 0) > 0).map(deviceToItem);
      }
      if (selectedReportMetric === 'da_ban_giao') {
        return periodDevices.filter(d => d.departmentId && d.departmentId !== 'warehouse').map(deviceToItem);
      }
      if (selectedReportMetric === 'ton_kho_tong') {
        return periodDevices.filter(d => d.departmentId === 'warehouse' || !d.departmentId).map(deviceToItem);
      }
      // Fallback
      return periodDevices.map(deviceToItem);
    }

    if (reportSubTab === 'bao_tri_sua_chua') {
      const periodRepairs = repairs.filter(r => isDateInPeriod(r.requestDate || r.createdAt));
      const periodMaint = maintenance.filter(m => isDateInPeriod(m.scheduledDate || m.createdAt));

      const repairToItem = (r: RepairRequest) => ({
        id: r.id!,
        code: r.deviceCode || 'YCSC',
        name: r.deviceName || 'Yêu cầu sửa chữa',
        typeOrCategory: 'Sửa chữa lâm sàng',
        date: r.requestDate || '—',
        status: r.status === 'completed' ? 'Đã hoàn thành' : r.status === 'repairing' ? 'Đang sửa chữa' : r.status === 'cancelled' ? 'Đã hủy' : 'Chờ xử lý',
        additionalLabel1: 'Nội dung sự cố',
        additionalValue1: r.description || '—',
        additionalLabel2: 'Chi phí sửa chữa',
        additionalValue2: r.repairCost ? r.repairCost.toLocaleString() + ' đ' : 'Chưa ghi nhận'
      });

      const maintToItem = (m: MaintenanceLog) => ({
        id: m.id!,
        code: m.deviceCode || 'LPM',
        name: m.deviceName || 'Công việc bảo dưỡng',
        typeOrCategory: m.maintenanceType === 'periodic' ? 'Bảo trì định kỳ' : m.maintenanceType === 'calibration' ? 'Hiệu chuẩn định kỳ' : 'Bảo trì đột xuất',
        date: m.scheduledDate || '—',
        status: m.status === 'completed' ? 'Đã bảo dưỡng' : 'Đã lên lịch',
        additionalLabel1: 'Kỹ sư thực hiện',
        additionalValue1: m.performedBy || 'Phòng vật tư',
        additionalLabel2: 'Chi phí thực hiện',
        additionalValue2: m.cost ? m.cost.toLocaleString() + ' đ' : '0 đ'
      });

      if (selectedReportMetric === 'yeu_cau_sua_chua') {
        return periodRepairs.map(repairToItem);
      }
      if (selectedReportMetric === 'ty_le_hoan_thanh_sc') {
        return periodRepairs.filter(r => r.status === 'completed').map(repairToItem);
      }
      if (selectedReportMetric === 'ke_hoach_bao_tri') {
        return periodMaint.map(maintToItem);
      }
      if (selectedReportMetric === 'ty_le_hoan_thanh_bt') {
        return periodMaint.filter(m => m.status === 'completed').map(maintToItem);
      }
      if (selectedReportMetric === 'tong_chi_phi_sc' || selectedReportMetric === 'chi_phi_tb_sc') {
        return periodRepairs.filter(r => r.status === 'completed' && r.repairCost && r.repairCost > 0).map(repairToItem);
      }
      if (selectedReportMetric === 'co_ghi_nhan_chi_phi') {
        return periodRepairs.filter(r => r.status === 'completed' && r.repairCost && r.repairCost > 0).map(repairToItem);
      }
      if (selectedReportMetric === 'thieu_chi_phi') {
        return periodRepairs.filter(r => r.status === 'completed' && (!r.repairCost || r.repairCost === 0)).map(repairToItem);
      }
      // Fallback
      return periodRepairs.map(repairToItem);
    }

    if (reportSubTab === 'su_dung') {
      if (selectedReportMetric === 'dang_van_hanh') {
        return devices.filter(d => d.status === 'in-use').map(deviceToItem);
      }
      if (selectedReportMetric === 'su_dung_nhieu_nhat') {
        // Return devices at clinical departments
        return devices.filter(d => d.departmentId && d.departmentId !== 'warehouse').map(deviceToItem);
      }
      if (selectedReportMetric === 'hao_hong_nhieu') {
        // Return devices with state 'broken' or that have a repair request history
        const repairedCodes = new Set(repairs.map(r => r.deviceCode));
        return devices.filter(d => d.status === 'broken' || repairedCodes.has(d.code)).map(deviceToItem);
      }
      if (selectedReportMetric === 'chi_so_hao_mon') {
        // Filter those with > 20% depreciation
        return devices.filter(d => calculateDepreciation(d).percentage >= 20).map(d => {
          const dep = calculateDepreciation(d);
          return {
            id: d.id,
            code: d.code,
            name: d.name,
            typeOrCategory: d.categoryName || 'Thiết bị y tế',
            date: d.purchaseDate || '—',
            status: `Hao mòn ${dep.percentage}%`,
            additionalLabel1: 'Trích khấu hao lũy kế',
            additionalValue1: dep.accumulated.toLocaleString() + ' đ',
            additionalLabel2: 'Giá trị còn lại',
            additionalValue2: dep.currentBookValue.toLocaleString() + ' đ'
          };
        });
      }
      return devices.map(deviceToItem);
    }

    return [];
  }, [devices, repairs, maintenance, reportSubTab, reportPeriod, selectedReportMetric]);

  // Memoized stats for Category, Supplier and AMC lists
  const categoryStats = useMemo(() => {
    return deviceCategories.map(cat => {
      const catDevices = devices.filter(d => d.categoryId === cat.id);
      const totalCost = catDevices.reduce((sum, d) => sum + (d.cost || 0), 0);
      const activeCount = catDevices.filter(d => d.status === 'in-use').length;
      const brokenCount = catDevices.filter(d => d.status === 'broken').length;
      return {
        ...cat,
        totalCount: catDevices.length,
        activeCount,
        brokenCount,
        totalCost
      };
    });
  }, [devices, deviceCategories]);

  const supplierStats = useMemo(() => {
    const matchedNames = new Set<string>();
    const statsList = deviceSuppliers.map(sup => {
      matchedNames.add(sup.name.trim().toLowerCase());
      const supDevices = devices.filter(d => d.supplier?.trim().toLowerCase() === sup.name.trim().toLowerCase());
      const totalCost = supDevices.reduce((sum, d) => sum + (d.cost || 0), 0);
      const activeCount = supDevices.filter(d => d.status === 'in-use').length;
      const brokenCount = supDevices.filter(d => d.status === 'broken').length;
      return {
        id: sup.id,
        name: sup.name,
        totalCount: supDevices.length,
        activeCount,
        brokenCount,
        totalCost
      };
    });

    const missingSuppliers: Record<string, { totalCount: number; activeCount: number; brokenCount: number; totalCost: number; name: string }> = {};
    devices.forEach(d => {
      const sup = d.supplier?.trim() || 'Chưa xác định / Khác';
      if (!matchedNames.has(sup.toLowerCase())) {
        if (!missingSuppliers[sup]) {
          missingSuppliers[sup] = { name: sup, totalCount: 0, activeCount: 0, brokenCount: 0, totalCost: 0 };
        }
        missingSuppliers[sup].totalCount += 1;
        if (d.status === 'in-use') missingSuppliers[sup].activeCount += 1;
        if (d.status === 'broken') missingSuppliers[sup].brokenCount += 1;
        missingSuppliers[sup].totalCost += d.cost || 0;
      }
    });

    return [...statsList, ...Object.values(missingSuppliers)].sort((a, b) => b.totalCount - a.totalCount);
  }, [devices, deviceSuppliers]);

  const amcStats = useMemo(() => {
    const matchedNames = new Set<string>();
    const statsList = deviceAmcs.map(amc => {
      matchedNames.add(amc.name.trim().toLowerCase());
      const amcDevices = devices.filter(d => d.amcProvider?.trim().toLowerCase() === amc.name.trim().toLowerCase());
      const activeContractCount = amcDevices.filter(d => d.amcCoverage && d.amcCoverage !== 'Không/ No').length;
      const totalAmcValue = amcDevices.reduce((sum, d) => sum + (d.amcValue || 0), 0);
      return {
        id: amc.id,
        name: amc.name,
        totalCount: amcDevices.length,
        activeContractCount,
        totalAmcValue
      };
    });

    const missingAmcs: Record<string, { totalCount: number; activeContractCount: number; totalAmcValue: number; name: string }> = {};
    devices.forEach(d => {
      const amcProv = d.amcProvider?.trim() || 'Chưa xác định / Khác';
      if (!matchedNames.has(amcProv.toLowerCase())) {
        if (!missingAmcs[amcProv]) {
          missingAmcs[amcProv] = { name: amcProv, totalCount: 0, activeContractCount: 0, totalAmcValue: 0 };
        }
        missingAmcs[amcProv].totalCount += 1;
        if (d.amcCoverage && d.amcCoverage !== 'Không/ No') {
          missingAmcs[amcProv].activeContractCount += 1;
          missingAmcs[amcProv].totalAmcValue += d.amcValue || 0;
        }
      }
    });

    return [...statsList, ...Object.values(missingAmcs)].sort((a, b) => b.totalCount - a.totalCount);
  }, [devices, deviceAmcs]);

  // Chart Data preparation
  const deviceByStatusData = useMemo(() => {
    const grouped = devices.reduce((acc: any, curr) => {
      acc[curr.status] = (acc[curr.status] || 0) + 1;
      return acc;
    }, {});

    const statusLabels: Record<string, string> = {
      'available': 'Trong kho',
      'in-use': 'Đang sử dụng',
      'broken': 'Bị hỏng',
      'maintenance': 'Bảo dưỡng',
      'reclaimed': 'Thu hồi',
      'liquidated': 'Thanh lý'
    };

    return Object.keys(grouped).map(k => ({
      name: statusLabels[k] || k,
      value: grouped[k]
    }));
  }, [devices]);

  const deviceByDeptData = useMemo(() => {
    const grouped = devices.reduce((acc: any, curr) => {
      acc[curr.departmentName] = (acc[curr.departmentName] || 0) + 1;
      return acc;
    }, {});

    return Object.keys(grouped).map(k => ({
      name: k,
      count: grouped[k]
    })).sort((a,b) => b.count - a.count).slice(0, 8);
  }, [devices]);

  // Cost data
  const COLORS = ['#10B981', '#3B82F6', '#EF4444', '#F59E0B', '#6B7280', '#8B5CF6'];

  interface TreeDepartmentNode {
    department: Department;
    children: TreeDepartmentNode[];
  }

  const departmentTree = useMemo(() => {
    const map: { [id: string]: TreeDepartmentNode } = {};
    
    // Create nodes for all departments
    departments.forEach(dept => {
      map[dept.id] = { department: dept, children: [] };
    });
    
    const roots: TreeDepartmentNode[] = [];
    
    departments.forEach(dept => {
      const parentId = dept.parentId;
      if (parentId && map[parentId]) {
        map[parentId].children.push(map[dept.id]);
      } else {
        roots.push(map[dept.id]);
      }
    });
    
    return roots;
  }, [departments]);

  const getRollupCount = (node: TreeDepartmentNode): number => {
    let count = devices.filter(d => d.departmentId === node.department.id).length;
    node.children.forEach(child => {
      count += getRollupCount(child);
    });
    return count;
  };

  const handleAllocateToDept = async (deviceId: string, targetDeptId: string) => {
    const device = devices.find(d => d.id === deviceId);
    const dept = departments.find(d => d.id === targetDeptId);
    if (!device || !dept) return;
    try {
      setLoading(true);
      await updateDoc(doc(db, 'medical_equipments', device.id), {
        departmentId: dept.id,
        departmentName: dept.name,
        status: 'in-use',
        updatedAt: serverTimestamp()
      });

      await logActivity(
        device.id, 
        device.name, 
        device.code, 
        'export', 
        `Phân bổ trực tiếp từ Kho tổng sang Khoa/Phòng: ${dept.name}`
      );
      alert(`Đã phân bổ thiết bị "${device.name}" sang ${dept.name} thành công!`);
    } catch (err) {
      console.error("Error allocating device:", err);
      alert("Có lỗi xảy ra khi phân bổ thiết bị.");
    } finally {
      setLoading(false);
    }
  };

  const handleReclaimToWarehouse = async (deviceId: string) => {
    const device = devices.find(d => d.id === deviceId);
    if (!device) return;
    try {
      setLoading(true);
      await updateDoc(doc(db, 'medical_equipments', device.id), {
        departmentId: 'warehouse',
        departmentName: 'Kho tổng thiết bị',
        status: 'available',
        updatedAt: serverTimestamp()
      });

      await logActivity(
        device.id, 
        device.name, 
        device.code, 
        'reclaim', 
        `Thu hồi thiết bị về Kho tổng từ Khoa/Phòng: ${device.departmentName}`
      );
      alert(`Đã thu hồi thiết bị "${device.name}" về Kho tổng thành công!`);
    } catch (err) {
      console.error("Error reclaiming device:", err);
      alert("Có lỗi xảy ra khi thu hồi thiết bị.");
    } finally {
      setLoading(false);
    }
  };

  const doesNodeMatchSearch = (node: TreeDepartmentNode): boolean => {
    if (!treeSearchTerm) return true;
    if (node.department.name.toLowerCase().includes(treeSearchTerm.toLowerCase())) {
      return true;
    }
    return node.children.some(child => doesNodeMatchSearch(child));
  };

  const renderWarehouseTreeNode = (node: TreeDepartmentNode, level: number = 0): React.ReactNode => {
    if (!doesNodeMatchSearch(node)) return null;

    const hasChildren = node.children.length > 0;
    const isExpanded = !!expandedWarehouseNodes[node.department.id] || !!treeSearchTerm;
    const count = getRollupCount(node);
    const directCount = devices.filter(d => d.departmentId === node.department.id).length;
    const isSelected = selectedWarehouseDeptId === node.department.id;

    return (
      <div key={node.department.id} className="select-none">
        <div 
          onClick={() => {
            if (isSelected) {
              setSelectedWarehouseDeptId(null);
            } else {
              setSelectedWarehouseDeptId(node.department.id);
            }
          }}
          className={`flex items-center justify-between p-2 rounded-none transition-all cursor-pointer group ${
            isSelected 
              ? 'bg-[#2B6D7D] text-white shadow-sm font-bold' 
              : 'hover:bg-zinc-100 text-zinc-700'
          }`}
          style={{ paddingLeft: `${level * 16 + 8}px` }}
        >
          <div className="flex items-center gap-2 overflow-hidden">
            {hasChildren ? (
              <button 
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setExpandedWarehouseNodes(prev => ({ ...prev, [node.department.id]: !prev[node.department.id] }));
                }}
                className="p-0.5 rounded hover:bg-black/5 text-zinc-400 group-hover:text-zinc-600 transition-colors"
              >
                <ChevronRight className={`w-3.5 h-3.5 transform transition-transform ${isExpanded ? 'rotate-90' : ''}`} />
              </button>
            ) : (
              <span className="w-4.5 shrink-0" />
            )}

            {node.department.type === 'building' ? (
              <Warehouse className={`w-4 h-4 shrink-0 ${isSelected ? 'text-white' : 'text-amber-500'}`} />
            ) : node.department.type === 'floor' ? (
              <Boxes className={`w-4 h-4 shrink-0 ${isSelected ? 'text-white' : 'text-tmmc-light'}`} />
            ) : (
              <MapPin className={`w-4 h-4 shrink-0 ${isSelected ? 'text-white' : 'text-teal-500'}`} />
            )}

            <span className="text-xs truncate">{node.department.name}</span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 ml-2">
            {directCount > 0 && (
              <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                isSelected ? 'bg-white/20 text-white' : 'bg-zinc-100 text-zinc-600'
              }`}>
                {directCount} trực tiếp
              </span>
            )}
            {count > 0 && (
              <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                isSelected ? 'bg-white/30 text-white' : 'bg-[#E6F0F2] text-[#2B6D7D]'
              }`}>
                {count} TBYT
              </span>
            )}
          </div>
        </div>

        {hasChildren && isExpanded && (
          <div className="mt-1 space-y-1">
            {node.children.map(child => renderWarehouseTreeNode(child, level + 1))}
          </div>
        )}
      </div>
    );
  };

  const renderDeviceCard = (device: MedicalDevice) => {
    const depStats = calculateDepreciation(device);
    const isLocallyUnmasked = locallyUnmaskedDevices.includes(device.id);
    const shouldMask = autoMasking && !isLocallyUnmasked;
    
    // Deterministic IP for device
    const deviceIp = `192.168.10.${(device.id.charCodeAt(0) || 15) % 254}`;
    const maskedIp = `192.168.10.***`;
    
    // Mask helper
    const maskText = (text: string, count = 6) => {
      if (!text) return 'N/A';
      return text.substring(0, text.length - count) + '•'.repeat(count);
    };

    // Sparkline Performance curve
    const sparklineData = Array.from({ length: 6 }, (_, i) => ({
      val: 80 + ((device.id.charCodeAt(i % device.id.length) || 10) % 20)
    }));

    return (
      <div 
        key={device.id} 
        className="bg-white rounded-none border border-zinc-200 hover:border-zinc-300 shadow-sm hover:shadow-md transition-all flex flex-col overflow-hidden text-slate-700 animate-fadeIn"
      >
        {/* Card Header */}
        <div className="p-4 flex gap-3.5 items-start border-b border-zinc-100 bg-slate-50/40">
          <div className="w-12 h-12 rounded-none bg-white flex items-center justify-center border border-zinc-200 shrink-0 overflow-hidden relative shadow-xs">
            {device.imageUrl ? (
              <img src={device.imageUrl} alt={device.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
            ) : (
              <Activity className="w-6 h-6 text-slate-500 animate-pulse" />
            )}
          </div>
          
          <div className="flex-1 min-w-0">
            <span className="font-extrabold text-sm text-slate-900 block truncate leading-tight mb-1" title={device.name}>
              {device.name}
            </span>
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-zinc-500 font-bold uppercase tracking-wider">
              <span className="bg-slate-100 text-slate-800 px-1.5 py-0.5 rounded-none">Code: {device.code}</span>
              <span className="bg-zinc-100 text-zinc-700 px-1.5 py-0.5 rounded-none">Model: {device.model}</span>
            </div>
          </div>

          {/* Lock Toggle Button */}
          <button
            onClick={() => toggleDeviceMask(device.id)}
            className={`p-1.5 rounded-none hover:bg-zinc-100 text-zinc-500 shrink-0 transition-colors ${shouldMask ? 'text-teal-600 bg-teal-50/50' : 'text-zinc-400 bg-zinc-50'}`}
            title={shouldMask ? "Click để bỏ ẩn thông tin bảo mật" : "Click để ẩn thông tin bảo mật"}
          >
            {shouldMask ? (
              <Sliders className="w-3.5 h-3.5" />
            ) : (
              <Check className="w-3.5 h-3.5 text-teal-600" />
            )}
          </button>
        </div>

        {/* Card Body */}
        <div className="p-4 space-y-3.5 flex-1 flex flex-col justify-between bg-white">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <span className="text-[9px] font-black text-zinc-400 uppercase tracking-widest block">Vị trí lâm sàng</span>
              <span className="text-xs font-bold text-slate-800 truncate block flex items-center gap-1">
                <MapPin className="w-3 h-3 text-zinc-400 shrink-0" />
                {device.departmentName}
              </span>
            </div>
            <div className="space-y-1">
              <span className="text-[9px] font-black text-zinc-400 uppercase tracking-widest block">Trạng thái vận hành</span>
              <Badge variant={
                (device.status === 'in-use' && device.departmentId !== 'warehouse') ? 'success' :
                device.status === 'broken' ? 'error' :
                device.status === 'maintenance' ? 'warning' : 'default'
              }>
                {(device.status === 'available' || device.departmentId === 'warehouse') ? 'KHO TỔNG' :
                 (device.status === 'in-use' && device.departmentId !== 'warehouse') ? 'SỬ DỤNG' :
                 device.status === 'broken' ? 'SỰ CỐ HỎNG' :
                 device.status === 'maintenance' ? 'BẢO TRÌ' :
                 device.status === 'reclaimed' ? 'THU HỒI' : 'THANH LÝ'}
              </Badge>
            </div>
          </div>

          {/* Secure technical data segment */}
          <div className="p-2.5 bg-slate-50/60 rounded-none border border-zinc-150 space-y-1.5 text-[11px]">
            <div className="flex justify-between items-center">
              <span className="text-zinc-500 font-semibold">Mã Serial (S/N):</span>
              <span className="font-bold text-slate-900 font-mono">
                {shouldMask ? maskText(device.serialNumber, 6) : device.serialNumber}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-zinc-500 font-semibold">IP Kết nối HIS/PACS:</span>
              <span className="font-bold text-slate-900 font-mono">
                {shouldMask ? maskedIp : deviceIp}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-zinc-500 font-semibold">Đối tác AMC:</span>
              <span className="font-bold text-slate-800 truncate max-w-[130px]" title={device.amcProvider || 'Chưa ký HĐ'}>
                {device.amcCoverage === 'Có' ? (shouldMask ? 'HĐ-••••••' : (device.amcProvider || 'Đã ký HĐ')) : 'Không có'}
              </span>
            </div>
          </div>

          {/* Sparkline & Book Value Container */}
          <div className="flex items-center justify-between pt-1 border-t border-zinc-100/60">
            <div className="space-y-1">
              <span className="text-[9px] font-black text-zinc-400 uppercase tracking-widest block">Giá trị còn lại</span>
              <span className="text-xs font-black text-emerald-600 font-mono">
                {depStats.currentBookValue.toLocaleString()} <span className="text-[9px] text-zinc-400 font-bold">VND</span>
              </span>
            </div>
            
            <div className="flex flex-col items-end gap-1">
              <span className="text-[9px] font-black text-zinc-400 uppercase tracking-widest block">Uptime gần đây</span>
              <div className="h-6 w-24 flex items-center justify-end">
                <LineChart width={96} height={24} data={sparklineData}>
                  <Line 
                    type="monotone" 
                    dataKey="val" 
                    stroke={
                      device.status === 'in-use' ? '#0D9488' : // Teal (Active state)
                      device.status === 'broken' ? '#EF4444' : // Red (Error state)
                      device.status === 'maintenance' ? '#F59E0B' : // Orange (Maintenance)
                      '#94A3B8' // Slate (Default / Available)
                    } 
                    strokeWidth={1.5} 
                    dot={false} 
                  />
                </LineChart>
              </div>
            </div>
          </div>
        </div>

        {/* Card Actions Footer */}
        <div className="px-4 py-3 bg-zinc-50 border-t border-zinc-100 flex items-center justify-between gap-1.5 shrink-0">
          <div className="flex items-center gap-1.5">
            <button 
              onClick={() => { setSelectedDevice(device); setShowDetailModal(true); }}
              className="p-1.5 bg-white hover:bg-zinc-100 border border-zinc-250 text-slate-700 rounded-none transition-colors cursor-pointer"
              title="Xem chi tiết & Khấu hao"
            >
              <Eye className="w-3.5 h-3.5" />
            </button>
            
            {canModify && (
              <>
                <button 
                  onClick={() => {
                    setEditingDevice(device);
                    setShowEditModal(true);
                  }}
                  className="p-1.5 bg-white hover:bg-zinc-100 border border-zinc-250 text-slate-700 rounded-none transition-colors cursor-pointer"
                  title="Chỉnh sửa hồ sơ"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button 
                  onClick={() => confirmDeleteDevice(device)}
                  className="p-1.5 bg-white hover:bg-red-50 border border-red-200 text-red-600 rounded-none transition-colors cursor-pointer"
                  title="Xóa thiết bị"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>

          <div className="flex items-center gap-1">
            {canModify && (
              <>
                {device.departmentId === 'warehouse' ? (
                  <button 
                    onClick={() => { setShowActionDevice(device); setShowExportModal(true); }}
                    className="px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-extrabold rounded-none text-[10px] uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    Bàn giao lâm sàng
                  </button>
                ) : (
                  <div className="flex items-center gap-1">
                    <button 
                      onClick={() => { setShowActionDevice(device); setShowAllocateModal(true); }}
                      className="p-1.5 bg-white border border-zinc-200 text-sky-600 hover:bg-sky-50 rounded-none cursor-pointer"
                      title="Gán người phụ trách"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                    </button>
                    <button 
                      onClick={() => { setShowActionDevice(device); setShowTransferModal(true); }}
                      className="p-1.5 bg-white border border-zinc-200 text-purple-600 hover:bg-purple-50 rounded-none cursor-pointer"
                      title="Luân chuyển khoa"
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                    </button>
                    <button 
                      onClick={() => { setShowActionDevice(device); setShowReclaimModal(true); }}
                      className="p-1.5 bg-white border border-zinc-200 text-rose-600 hover:bg-rose-50 rounded-none cursor-pointer"
                      title="Thu hồi về kho"
                    >
                      <ShieldAlert className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </>
            )}

            {device.status === 'in-use' && (
              <button 
                onClick={() => { setShowActionDevice(device); setShowRepairModal(true); }}
                className="p-1.5 bg-red-600 hover:bg-red-700 text-white font-bold rounded-none cursor-pointer"
                title="Báo sự cố hỏng"
              >
                <Wrench className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };


  // Compute utilization data based on devices
  const utilizationData = useMemo(() => {
    const capacitiesMap = new Map<string, MedicalEquipmentCapacity>();
    capacities.forEach(c => {
      if (c.id) {
        capacitiesMap.set(c.id, c);
      }
    });

    const utilizationLogsMap = new Map<string, MedicalEquipmentUtilizationLog>();
    utilizationLogs.forEach(l => {
      if (l.id) {
        utilizationLogsMap.set(l.id, l);
      }
    });

    const groups: Record<string, any> = {};
    devices.forEach(d => {
      const key = `${d.categoryId}-${d.name}-${d.model || ''}`;
      if (!groups[key]) {
         let year = new Date().getFullYear();
         if (d.installationDate) {
           year = new Date(d.installationDate).getFullYear();
         } else if (d.purchaseDate) {
           year = new Date(d.purchaseDate).getFullYear();
         } else if (d.yearManufacture) {
           year = parseInt(d.yearManufacture, 10) || year;
         }

         const userConfig = capacitiesMap.get(key);
         const capacityPerDay = userConfig && userConfig.capacityPerDay !== undefined 
           ? userConfig.capacityPerDay 
           : (d.categoryName.includes('X-Quang') ? 80 : 
              (d.categoryName.includes('MRI') ? 18 : 
              (d.categoryName.includes('C-ARM') ? 8 : 14)));
              
         const shiCapacity = userConfig && userConfig.shiCapacity !== undefined
           ? userConfig.shiCapacity
           : (d.categoryName.includes('X-Quang') ? 70 : null);

         groups[key] = {
           id: key,
           categoryId: d.categoryId,
           category: d.categoryName,
           deviceName: d.name,
           model: d.model || '',
           equipment: d.name + (d.model ? ` (${d.model})` : ''),
           numberOfMachines: 0,
           eisYear: year,
           ownership: d.ownershipType || 'Sở hữu',
           capacityPerDay,
           shiCapacity
         };
      }
      groups[key].numberOfMachines += 1;
      
      let dYear = new Date().getFullYear();
      if (d.installationDate) {
           dYear = new Date(d.installationDate).getFullYear();
      } else if (d.purchaseDate) {
           dYear = new Date(d.purchaseDate).getFullYear();
      } else if (d.yearManufacture) {
           dYear = parseInt(d.yearManufacture, 10) || dYear;
      }
      if (dYear < groups[key].eisYear) {
          groups[key].eisYear = dYear;
      }
    });

    return Object.values(groups).map(g => {
      const age = new Date().getFullYear() - g.eisYear;
      
      // Look up user configured utilization log
      const log = utilizationLogsMap.get(g.id);
      
      let avgCases = 0;
      let utilizationYTD = 0;
      
      if (log) {
        if (log.actualCasesPerDay !== undefined && log.actualCasesPerDay !== null) {
          avgCases = log.actualCasesPerDay;
          utilizationYTD = g.capacityPerDay > 0 ? (avgCases / g.capacityPerDay) : 0;
        } else if (log.utilizationPercent !== undefined && log.utilizationPercent !== null) {
          utilizationYTD = log.utilizationPercent / 100;
          avgCases = Math.round(utilizationYTD * g.capacityPerDay);
        }
      } else {
        const hash = g.equipment.length;
        if (g.category.includes('X-Quang')) avgCases = 58;
        else if (g.category.includes('MRI')) avgCases = 0;
        else if (g.category.includes('C-ARM')) avgCases = 0.1;
        else avgCases = hash % 20 + 2;
        
        utilizationYTD = g.capacityPerDay > 0 ? (avgCases / g.capacityPerDay) : 0;
      }

      return {
        id: g.id,
        categoryId: g.categoryId,
        deviceName: g.deviceName,
        model: g.model,
        category: g.category,
        equipment: g.equipment,
        numberOfMachines: g.numberOfMachines,
        eis: g.eisYear,
        ageInYears: age >= 0 ? age : 0,
        leasedOrOwned: g.ownership,
        avgCasesPerDay: avgCases,
        shiCapacity: g.shiCapacity,
        capacityPerDay: g.capacityPerDay,
        utilizationYTD
      };
    });
  }, [devices, capacities, utilizationLogs]);

  return (
    <div className="flex flex-col h-full w-full space-y-6">
      
      {/* MENU CHỨC NĂNG PHÂN HỆ QUẢN LÝ THIẾT BỊ Y TẾ (FMCG STYLE FUNCTION BAR) */}
      <div className="bg-white border border-zinc-300 p-3 shadow-sm rounded-none space-y-2">
        <div className="flex items-center justify-between border-b border-zinc-200 pb-2">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 bg-tmmc-primary animate-pulse inline-block"></span>
            <span className="text-xs font-black uppercase text-zinc-800 tracking-wider">
              Chức năng Quản lý TBYT
            </span>
          </div>
          <span className="text-[11px] text-zinc-500 font-medium">
            Đang mở: <strong className="text-tmmc-dark uppercase">{
              activeSubTab === 'dashboard' ? 'Dashboard Tổng Quan' :
              activeSubTab === 'reports' ? '1. Báo Cáo Thống Kê' :
              activeSubTab === 'import' ? '2. Nhập Kho TBYT' :
              activeSubTab === 'list' ? '3. Danh Mục & Kho Tổng' :
              activeSubTab === 'transfer' ? '4. Luân Chuyển' :
              activeSubTab === 'repair' ? '5. Sửa Chữa' :
              activeSubTab === 'maintenance' ? '6. Bảo Trì' :
              activeSubTab === 'quota' ? '7. Định Mức' :
              activeSubTab === 'qr' ? '8. Quét & In Mã QR' :
              '9. Nhật Ký Hoạt Động'
            }</strong>
          </span>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {[
            { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
            { id: 'reports', label: '1. Báo Cáo', icon: BarChart2 },
            ...(canModify ? [{ id: 'import', label: '2. Nhập Kho TBYT', icon: Plus, badge: 'Excel' }] : []),
            { id: 'list', label: '3. Danh Mục & Kho Tổng', icon: ClipboardList, badge: devices.length },
            { id: 'transfer', label: '4. Luân Chuyển', icon: ArrowLeftRight, badge: transfers.filter(t => t.status === 'pending').length > 0 ? transfers.filter(t => t.status === 'pending').length : undefined },
            { id: 'repair', label: '5. Sửa Chữa', icon: Wrench, badge: repairs.filter(r => r.status === 'pending').length > 0 ? repairs.filter(r => r.status === 'pending').length : undefined },
            { id: 'maintenance', label: '6. Bảo Trì', icon: Calendar, badge: maintenance.filter(m => m.status === 'scheduled').length > 0 ? maintenance.filter(m => m.status === 'scheduled').length : undefined },
            { id: 'quota', label: '7. Định Mức', icon: Boxes },
            { id: 'qr', label: '8. Quét & In QR', icon: QrCode },
            { id: 'logs', label: '9. Nhật Ký', icon: History }
          ].map(tab => {
            const Icon = tab.icon;
            const isActive = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveSubTab(tab.id as any)}
                className={cn(
                  'px-3.5 py-2 text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer rounded-none border',
                  isActive
                    ? 'bg-tmmc-dark text-white border-tmmc-dark shadow-xs font-black ring-2 ring-tmmc-dark/20'
                    : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border-zinc-300'
                )}
              >
                <Icon className={cn("w-4 h-4", isActive ? "text-amber-400" : "text-zinc-600")} />
                <span>{tab.label}</span>
                {tab.badge !== undefined && (
                  <span className={cn(
                    "text-[10px] px-1.5 py-0.5 rounded-none font-extrabold ml-1",
                    isActive ? "bg-white/20 text-white" : "bg-zinc-200 text-zinc-700"
                  )}>
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div className="py-24 text-center">
          <div className="w-10 h-10 border-4 border-zinc-950 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-zinc-400 text-xs font-bold tracking-widest uppercase">Đang đồng bộ dữ liệu TBYT...</p>
        </div>
      ) : (
        <div className="flex-1">
          {!canView ? (
            <div className="py-24 text-center max-w-md mx-auto">
              <div className="w-16 h-16 rounded-full bg-zinc-100 flex items-center justify-center mx-auto mb-6">
                <AlertCircle className="w-8 h-8 text-zinc-600" />
              </div>
              <h3 className="font-extrabold text-base text-zinc-900 tracking-tight mb-2">Không có quyền truy cập</h3>
              <p className="text-zinc-500 text-xs leading-relaxed">
                Tài khoản của bạn hiện không có quyền xem mục <strong>{
                  activeSubTab === 'reports' ? 'Báo cáo thống kê' :
                  activeSubTab === 'import' ? 'Nhập thiết bị Excel' :
                  activeSubTab === 'list' ? 'Danh sách thiết bị chi tiết' :
                  activeSubTab === 'transfer' ? 'Bàn giao & Luân chuyển' :
                  activeSubTab === 'repair' ? 'Yêu cầu sửa chữa' :
                  activeSubTab === 'maintenance' ? 'Lập lịch bảo trì' :
                  activeSubTab === 'quota' ? 'Định mức khoa phòng' :
                  activeSubTab === 'qr' ? 'Danh mục in nhãn QR' :
                  activeSubTab === 'dashboard' ? 'Tổng quan Dashboard' : 'Nhật ký hoạt động'
                }</strong>. Vui lòng liên hệ quản trị viên (Owner) để được cấp quyền.
              </p>
            </div>
          ) : (
            <>
          
          {/* ======================= TAB 1: DASHBOARD ======================= */}
          {activeSubTab === 'dashboard' && (
            <div className="space-y-4">
              {/* CONTROL & FILTER HEADER BAR */}
              <div className="bg-white border border-zinc-200 p-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <div className="p-2 bg-sky-100 text-sky-800 font-bold">
                    <Activity className="w-5 h-5 text-sky-700" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-black text-zinc-900 uppercase tracking-wide">
                        QUẢN LÝ THIẾT BỊ Y TẾ & THEO DÕI KHẤU HAO TÀI SẢN
                      </h3>
                      <span className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-800 text-[10px] font-extrabold px-2 py-0.5 border border-emerald-300">
                        <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse"></span>
                        Realtime
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-500 font-medium">
                      Hệ thống giám sát vận hành, luân chuyển, bảo trì và hao mòn thiết bị y tế toàn bệnh viện
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div>
                    <label className="text-[10px] font-extrabold text-zinc-500 uppercase block mb-0.5">Khoa / Phòng:</label>
                    <select
                      value={deptFilter}
                      onChange={e => setDeptFilter(e.target.value)}
                      className="bg-zinc-50 border border-zinc-300 text-xs font-extrabold px-2.5 py-1.5 focus:outline-none cursor-pointer"
                    >
                      <option value="all">Tất cả Khoa/Phòng ({departments.length})</option>
                      {departments.map(d => (
                        <option key={d.id} value={d.id}>{d.name}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] font-extrabold text-zinc-500 uppercase block mb-0.5">Phân loại:</label>
                    <select
                      value={categoryFilter}
                      onChange={e => setCategoryFilter(e.target.value)}
                      className="bg-zinc-50 border border-zinc-300 text-xs font-extrabold px-2.5 py-1.5 focus:outline-none cursor-pointer"
                    >
                      <option value="all">Tất cả phân loại ({deviceCategories.length})</option>
                      {deviceCategories.map(c => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] font-extrabold text-zinc-500 uppercase block mb-0.5">Tìm Nhanh:</label>
                    <div className="relative">
                      <input
                        type="text"
                        placeholder="Tên, mã TBYT, Serial..."
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                        className="bg-zinc-50 border border-zinc-300 text-xs font-semibold px-2.5 py-1.5 pr-7 focus:outline-none w-44"
                      />
                      {searchTerm && (
                        <button
                          onClick={() => setSearchTerm('')}
                          className="absolute right-2 top-2 text-zinc-400 hover:text-zinc-600 text-xs"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex items-end self-end gap-1">
                    <Button
                      onClick={() => {
                        setDeptFilter('all');
                        setCategoryFilter('all');
                        setSearchTerm('');
                      }}
                      variant="outline"
                      className="text-xs font-bold h-8 px-2.5 border-zinc-300 text-zinc-600"
                      title="Đặt lại bộ lọc"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </Button>

                    <Button
                      onClick={() => handleExportExcel()}
                      className="bg-tmmc-dark hover:bg-zinc-800 text-white text-xs font-extrabold h-8 px-3 gap-1 rounded-none"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                      Xuất Báo Cáo
                    </Button>
                  </div>
                </div>
              </div>

              {/* KPI STAT CARDS (FMCG STYLE) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-zinc-200 p-4 shadow-2xs relative overflow-hidden">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-extrabold text-zinc-500 uppercase tracking-wider">
                      1. Tổng Số Thiết Bị Y Tế
                    </span>
                    <div className="p-2 bg-zinc-100 text-zinc-600 rounded-full">
                      <Activity className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="text-2xl font-black text-zinc-900 tracking-tight">
                    {stats.totalCount} <span className="text-xs font-bold text-zinc-500">thiết bị</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-zinc-600">
                      Sẵn sàng: <strong className="text-zinc-900">{stats.inUse}</strong>
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-zinc-700 font-extrabold bg-zinc-100 px-1.5 py-0.5">
                      100% tài sản
                    </span>
                  </div>
                </div>

                <div className="bg-white border border-zinc-200 p-4 shadow-2xs relative overflow-hidden">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-extrabold text-zinc-500 uppercase tracking-wider">
                      2. Đang Hoạt Động Tốt
                    </span>
                    <div className="p-2 bg-zinc-100 text-zinc-600 rounded-full">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    </div>
                  </div>
                  <div className="text-2xl font-black text-zinc-900 tracking-tight">
                    {stats.inUse} <span className="text-xs font-bold text-zinc-500">máy vận hành</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-zinc-600">
                      Tỉ lệ vận hành tốt: <strong className="text-emerald-700">{stats.totalCount ? Math.round((stats.inUse / stats.totalCount) * 100) : 0}%</strong>
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-emerald-700 font-extrabold bg-emerald-50 border border-emerald-200 px-1.5 py-0.5">
                      Sẵn sàng 24/7
                    </span>
                  </div>
                </div>

                <div className="bg-white border border-zinc-200 p-4 shadow-2xs relative overflow-hidden">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-extrabold text-zinc-500 uppercase tracking-wider">
                      3. Báo Hỏng & Sự Cố
                    </span>
                    <div className="p-2 bg-zinc-100 text-zinc-600 rounded-full">
                      <AlertTriangle className="w-4 h-4 text-rose-600" />
                    </div>
                  </div>
                  <div className="text-2xl font-black text-zinc-900 tracking-tight">
                    {stats.broken} <span className="text-xs font-bold text-zinc-500">thiết bị hỏng</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-zinc-600">
                      Đang sửa chữa: <strong className="text-rose-700">{repairs.filter(r => r.status === 'pending').length}</strong>
                    </span>
                    <span className={cn(
                      "inline-flex items-center gap-0.5 font-extrabold px-1.5 py-0.5 border",
                      stats.broken > 0 ? "text-rose-700 bg-rose-50 border-rose-200" : "text-emerald-700 bg-emerald-50 border-emerald-200"
                    )}>
                      {stats.broken > 0 ? 'Cần xử lý' : 'An toàn'}
                    </span>
                  </div>
                </div>

                <div className="bg-white border border-zinc-200 p-4 shadow-2xs relative overflow-hidden">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-extrabold text-zinc-500 uppercase tracking-wider">
                      4. Bảo Trì & Chờ Phân Bổ
                    </span>
                    <div className="p-2 bg-zinc-100 text-zinc-600 rounded-full">
                      <RefreshCw className="w-4 h-4 text-amber-600" />
                    </div>
                  </div>
                  <div className="text-2xl font-black text-zinc-900 tracking-tight">
                    {stats.maint + stats.warehouse} <span className="text-xs font-bold text-zinc-500">trong kho / lịch</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-zinc-600">
                      Kho tổng: <strong className="text-zinc-900">{stats.warehouse}</strong> | Bảo trì: <strong className="text-zinc-900">{stats.maint}</strong>
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-zinc-700 font-extrabold bg-zinc-100 px-1.5 py-0.5">
                      Định kỳ
                    </span>
                  </div>
                </div>
              </div>

              {/* DEPRECIATION SUMMARY BOXES */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-white p-4 border border-zinc-200 shadow-2xs">
                <div className="p-3 bg-zinc-50 border border-zinc-200 flex flex-col justify-center">
                  <span className="text-[10px] font-extrabold text-zinc-500 uppercase tracking-wider block">
                    Tổng giá trị đầu tư (Nguyên giá)
                  </span>
                  <span className="text-base font-black text-zinc-900 mt-1 block">
                    {stats.totalInvestment.toLocaleString()} VND
                  </span>
                </div>
                <div className="p-3 bg-zinc-50 border border-zinc-200 flex flex-col justify-center">
                  <span className="text-[10px] font-extrabold text-zinc-500 uppercase tracking-wider block">
                    Hao mòn lũy kế đã khấu hao
                  </span>
                  <span className="text-base font-black text-amber-600 mt-1 block">
                    -{stats.totalAccDepreciation.toLocaleString()} VND
                  </span>
                </div>
                <div className="p-3 bg-zinc-50 border border-zinc-200 flex flex-col justify-center">
                  <span className="text-[10px] font-extrabold text-zinc-500 uppercase tracking-wider block">
                    Giá trị còn lại (Book Value)
                  </span>
                  <span className="text-base font-black text-emerald-600 mt-1 block">
                    {stats.totalBookValue.toLocaleString()} VND
                  </span>
                </div>
              </div>
            </div>
          )}
                
          {/* ======================= TAB 2: DANH MỤC THIẾT BỊ ======================= */}
          {activeSubTab === 'list' && (
            <div className="space-y-6">
              {/* Internal Tab switcher within Danh mục */}
              <div className="flex items-center gap-2 border-b border-zinc-200 pb-2 overflow-x-auto hide-scrollbar">
                <button 
                  onClick={() => { setCategoryListTab('devices_and_categories'); setSelectedCategoryId('all'); }}
                  className={cn(
                    'px-3.5 py-2 text-xs font-extrabold transition-all border rounded-none whitespace-nowrap cursor-pointer',
                    categoryListTab === 'devices_and_categories'
                      ? 'bg-tmmc-dark text-white border-tmmc-dark shadow-xs'
                      : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-700 border-zinc-300'
                  )}
                >
                  1. Thiết Bị & Kho Tổng ({devices.length})
                </button>
                <button 
                  onClick={() => setCategoryListTab('clinical_departments')}
                  className={cn(
                    'px-3.5 py-2 text-xs font-extrabold transition-all border rounded-none whitespace-nowrap cursor-pointer flex items-center gap-1.5',
                    categoryListTab === 'clinical_departments'
                      ? 'bg-tmmc-dark text-white border-tmmc-dark shadow-xs'
                      : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-700 border-zinc-300'
                  )}
                >
                  <span>2. Khoa Phòng Lâm Sàng</span>
                  {clinicalDeptsFromDevices.filter(d => !d.isSynced).length > 0 && (
                    <span className="bg-amber-500 text-white text-[9px] font-black px-1.5 py-0.5 rounded-none animate-pulse">
                      {clinicalDeptsFromDevices.filter(d => !d.isSynced).length}
                    </span>
                  )}
                </button>
                <button 
                  onClick={() => setCategoryListTab('departments_tree')}
                  className={cn(
                    'px-3.5 py-2 text-xs font-extrabold transition-all border rounded-none whitespace-nowrap cursor-pointer',
                    categoryListTab === 'departments_tree'
                      ? 'bg-tmmc-dark text-white border-tmmc-dark shadow-xs'
                      : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-700 border-zinc-300'
                  )}
                >
                  3. Cơ Cấu & Cây Phân Bổ
                </button>
                <button 
                  onClick={() => setCategoryListTab('suppliers')}
                  className={cn(
                    'px-3.5 py-2 text-xs font-extrabold transition-all border rounded-none whitespace-nowrap cursor-pointer',
                    categoryListTab === 'suppliers'
                      ? 'bg-tmmc-dark text-white border-tmmc-dark shadow-xs'
                      : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-700 border-zinc-300'
                  )}
                >
                  4. Nhà Cung Cấp & Phân Phối
                </button>
                <button 
                  onClick={() => setCategoryListTab('amc')}
                  className={cn(
                    'px-3.5 py-2 text-xs font-extrabold transition-all border rounded-none whitespace-nowrap cursor-pointer',
                    categoryListTab === 'amc'
                      ? 'bg-tmmc-dark text-white border-tmmc-dark shadow-xs'
                      : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-700 border-zinc-300'
                  )}
                >
                  5. Đơn Vị AMC/CMC
                </button>
              </div>

              {/* VIEW 1: KHO THIẾT BỊ & CÂY PHÂN BỔ (CONSOLIDATED WORKSPACE) */}
              {categoryListTab === 'devices_and_categories' && (
                <div className="space-y-6 animate-in fade-in duration-250">
                  {/* High-Performance Overview Stat Boxes */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div id="stat-list-available" onClick={() => { setStatusFilter('available'); document.getElementById('list-table')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} className={`rounded-none border border-zinc-200 bg-white p-4 shadow-sm flex flex-col justify-between cursor-pointer transition-all hover:-translate-y-1 hover:shadow-md ${statusFilter === 'available' ? 'ring-2 ring-zinc-900 border-transparent' : ''}`}>
                      <div className="flex justify-between items-start">
                        <span className="text-[11px] font-extrabold text-zinc-500 uppercase tracking-wider">Thiết bị trong kho tổng</span>
                        <Warehouse className="w-4 h-4 text-zinc-400" />
                      </div>
                      <div className="mt-2">
                        <h3 className="text-3xl font-black text-zinc-900 leading-none">
                          {devices.filter(d => d.departmentId === 'warehouse' || !d.departmentId).length}
                        </h3>
                        <p className="text-[10px] text-zinc-400 mt-1.5 font-bold">Chưa phân bổ sử dụng</p>
                      </div>
                    </div>

                    <div id="stat-list-in-use" onClick={() => { setStatusFilter('in-use'); document.getElementById('list-table')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} className={`rounded-none border border-zinc-200 bg-white p-4 shadow-sm flex flex-col justify-between cursor-pointer transition-all hover:-translate-y-1 hover:shadow-md ${statusFilter === 'in-use' ? 'ring-2 ring-[#2B6D7D] border-transparent' : ''}`}>
                      <div className="flex justify-between items-start">
                        <span className="text-[11px] font-extrabold text-[#2B6D7D] uppercase tracking-wider">Thiết bị đã phân bổ</span>
                        <MapPin className="w-4 h-4 text-[#2B6D7D]" />
                      </div>
                      <div className="mt-2">
                        <h3 className="text-3xl font-black text-[#2B6D7D] leading-none">
                          {devices.filter(d => d.departmentId && d.departmentId !== 'warehouse').length}
                        </h3>
                        <p className="text-[10px] text-zinc-400 mt-1.5 font-bold">Đang ở các Khoa/Phòng</p>
                      </div>
                    </div>

                    <div id="stat-list-all" onClick={() => { setStatusFilter('all'); document.getElementById('list-table')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} className={`rounded-none border border-zinc-200 bg-white p-4 shadow-sm flex flex-col justify-between cursor-pointer transition-all hover:-translate-y-1 hover:shadow-md ${statusFilter === 'all' ? 'ring-2 ring-emerald-500 border-transparent' : ''}`}>
                      <div className="flex justify-between items-start">
                        <span className="text-[11px] font-extrabold text-emerald-600 uppercase tracking-wider">Tổng tài sản hệ thống</span>
                        <Boxes className="w-4 h-4 text-emerald-500" />
                      </div>
                      <div className="mt-2">
                        <h3 className="text-3xl font-black text-emerald-600 leading-none">{devices.length}</h3>
                        <p className="text-[10px] text-zinc-400 mt-1.5 font-bold">Tất cả thiết bị quản lý</p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    {/* FULL PANEL: Interactive Devices Catalog Grid */}
                    <div className="space-y-4">
                      {/* Unified Search & Filter Controls */}
                      <div className="flex flex-col xl:flex-row gap-3 bg-white p-3 rounded-none border border-zinc-200 shadow-sm items-center">
                        <div className="flex-1 w-full relative">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                          <input 
                            type="text" 
                            placeholder="Tìm theo tên thiết bị, mã code, model, nhà cung cấp, đối tác kỹ thuật..."
                            className="w-full pl-9 pr-4 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-semibold focus:outline-none focus:border-zinc-950 transition-colors"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                          />
                        </div>
                        
                        <div className="flex flex-wrap md:flex-nowrap items-center gap-2 w-full xl:w-auto">
                          <select 
                            className="w-full md:w-36 lg:w-40 px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-bold text-zinc-700 focus:outline-none cursor-pointer"
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                          >
                            <option value="all">Mọi trạng thái</option>
                            <option value="available">Trong kho tổng</option>
                            <option value="in-use">Đang sử dụng</option>
                            <option value="broken">Bị hỏng</option>
                            <option value="maintenance">Bảo trì / Bảo dưỡng</option>
                            <option value="reclaimed">Đã thu hồi</option>
                          </select>

                          <select 
                            className="w-full md:w-40 lg:w-48 px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-bold text-zinc-700 focus:outline-none cursor-pointer"
                            value={deptFilter}
                            onChange={(e) => {
                              const val = e.target.value;
                              setDeptFilter(val);
                              setSelectedWarehouseDeptId(val === 'all' || val === 'warehouse' ? null : val);
                            }}
                          >
                            <option value="all">Tất cả Khoa/Phòng</option>
                            <option value="warehouse">Kho tổng thiết bị</option>
                            {departments.map(d => (
                              <option key={d.id} value={d.id}>{d.name}</option>
                            ))}
                          </select>

                          <select 
                            className="w-full md:w-48 lg:w-56 px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-bold text-zinc-700 focus:outline-none cursor-pointer"
                            value={categoryFilter}
                            onChange={(e) => setCategoryFilter(e.target.value)}
                          >
                            <option value="all">Tất cả loại thiết bị</option>
                            {deviceCategories.map(cat => (
                              <option key={cat.id} value={cat.id}>{cat.name}</option>
                            ))}
                          </select>

                          <div className="flex bg-zinc-100 p-1 rounded-none shrink-0">
                            <button
                              onClick={() => setDeviceViewMode('grid')}
                              className={`p-1.5 rounded-none transition-colors ${deviceViewMode === 'grid' ? 'bg-white shadow-sm text-zinc-900' : 'text-zinc-500 hover:text-zinc-700'}`}
                              title="Hiển thị dạng thẻ"
                            >
                              <Grid className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setDeviceViewMode('table')}
                              className={`p-1.5 rounded-none transition-colors ${deviceViewMode === 'table' ? 'bg-white shadow-sm text-zinc-900' : 'text-zinc-500 hover:text-zinc-700'}`}
                              title="Hiển thị dạng bảng"
                            >
                              <List className="w-4 h-4" />
                            </button>
                          </div>

                          {(searchTerm || statusFilter !== 'all' || deptFilter !== 'all' || categoryFilter !== 'all' || selectedCategoryId !== 'all') && (
                            <button
                              onClick={() => {
                                setSearchTerm('');
                                setStatusFilter('all');
                                setDeptFilter('all');
                                setCategoryFilter('all');
                                setSelectedCategoryId('all');
                                setSelectedWarehouseDeptId(null);
                              }}
                              className="px-3 py-2 bg-zinc-100 hover:bg-zinc-200 rounded-none text-xs font-extrabold uppercase tracking-wider text-zinc-600 transition-colors shrink-0 cursor-pointer"
                            >
                              Xóa lọc
                            </button>
                          )}

                          {devices.length > 0 && canModify && (
                            <button
                              onClick={confirmDeleteAllDevices}
                              className="px-3 py-2 bg-red-50 hover:bg-red-100 border border-red-200 text-red-600 rounded-none text-xs font-extrabold uppercase tracking-wider transition-colors shrink-0 flex items-center gap-1.5 cursor-pointer"
                              title="Xóa toàn bộ thiết bị khỏi hệ thống"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">Xóa tất cả ({devices.length})</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Device Catalog */}
                      {devices.length === 0 ? (
                        <div className="py-16 text-center bg-white border-2 border-dashed border-zinc-200 rounded-none p-8 space-y-4">
                          <div className="w-12 h-12 bg-zinc-50 rounded-full flex items-center justify-center mx-auto border border-zinc-100">
                            <Database className="w-6 h-6 text-zinc-400" />
                          </div>
                          <div className="space-y-1">
                            <h4 className="text-xs font-black text-zinc-800 uppercase tracking-widest">Kho dữ liệu thiết bị trống</h4>
                            <p className="text-xs text-zinc-400 font-bold max-w-md mx-auto">Chưa có thiết bị y tế nào trong kho dữ liệu của bệnh viện SGH. Hãy nhập từ tệp Excel / CSV.</p>
                          </div>
                          <div className="flex flex-wrap justify-center gap-3 pt-2">
                            <button
                              type="button"
                              onClick={() => { setIsBulkImport(true); setActiveSubTab('import'); }}
                              className="px-4 py-2 bg-zinc-950 hover:bg-zinc-850 text-white rounded-none text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer shadow-sm"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>Nhập từ tệp Excel/CSV</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div id="list-table" className="space-y-4 scroll-mt-24">
                          {deviceViewMode === 'grid' ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
                              {visibleDevices.map(device => renderDeviceCard(device))}
                            </div>
                          ) : (
                            <div className="bg-white border border-zinc-200 rounded-none overflow-hidden shadow-sm">
                              <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs whitespace-nowrap">
                                  <thead className="bg-zinc-50 border-b border-zinc-200">
                                    <tr>
                                      <th className="px-4 py-3 font-extrabold text-zinc-900 uppercase tracking-wider">Mã thiết bị</th>
                                      <th className="px-4 py-3 font-extrabold text-zinc-900 uppercase tracking-wider">Tên & Model</th>
                                      <th className="px-4 py-3 font-extrabold text-zinc-900 uppercase tracking-wider">Loại thiết bị</th>
                                      <th className="px-4 py-3 font-extrabold text-zinc-900 uppercase tracking-wider">Trạng thái</th>
                                      <th className="px-4 py-3 font-extrabold text-zinc-900 uppercase tracking-wider">Khoa / Phòng</th>
                                      <th className="px-4 py-3 font-extrabold text-zinc-900 uppercase tracking-wider text-right">Hành động</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-zinc-100">
                                    {visibleDevices.map(device => (
                                      <tr key={device.id} className="hover:bg-zinc-50/50 transition-colors">
                                        <td className="px-4 py-3">
                                          <span className="font-mono font-bold text-zinc-900">{device.code}</span>
                                          <p className="text-[10px] text-zinc-400 mt-0.5">SN: {device.serialNumber || 'Không có'}</p>
                                        </td>
                                        <td className="px-4 py-3">
                                          <p className="font-black text-zinc-900 max-w-[250px] truncate" title={device.name}>{device.name}</p>
                                          <p className="text-[10px] text-zinc-500 mt-0.5 max-w-[250px] truncate" title={device.model}>{device.model}</p>
                                        </td>
                                        <td className="px-4 py-3">
                                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-600 text-[10px] font-bold">
                                            <Tag className="w-3 h-3" />
                                            <span className="max-w-[120px] truncate">{deviceCategories.find(c => c.id === device.categoryId)?.name || 'Chưa phân loại'}</span>
                                          </span>
                                        </td>
                                        <td className="px-4 py-3">
                                          <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-none text-[10px] font-black uppercase tracking-wider border ${
                                            (device.status === 'in-use' && device.departmentId !== 'warehouse') ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                            (device.status === 'available' || device.departmentId === 'warehouse') ? 'bg-tmmc-light/10 text-tmmc-dark border-tmmc-light/20' :
                                            device.status === 'broken' ? 'bg-red-50 text-red-700 border-red-200' :
                                            device.status === 'maintenance' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                                            'bg-zinc-100 text-zinc-600 border-zinc-200'
                                          }`}>
                                            {(device.status === 'in-use' && device.departmentId !== 'warehouse') ? 'Sử dụng' :
                                            (device.status === 'available' || device.departmentId === 'warehouse') ? 'Kho tổng' :
                                            device.status === 'broken' ? 'Báo hỏng' :
                                            device.status === 'maintenance' ? 'Bảo trì' : 'Khác'}
                                          </span>
                                        </td>
                                        <td className="px-4 py-3">
                                          {device.departmentId === 'warehouse' ? (
                                            <span className="flex items-center gap-1.5 text-zinc-600 font-bold">
                                              <Warehouse className="w-3.5 h-3.5 text-zinc-400" />
                                              Kho tổng
                                            </span>
                                          ) : (
                                            <span className="flex items-center gap-1.5 text-zinc-900 font-bold max-w-[150px] truncate" title={departments.find(d => d.id === device.departmentId)?.name || 'Không xác định'}>
                                              <MapPin className="w-3.5 h-3.5 text-tmmc-light shrink-0" />
                                              <span className="truncate">{departments.find(d => d.id === device.departmentId)?.name || 'Không xác định'}</span>
                                            </span>
                                          )}
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                          <div className="flex items-center justify-end gap-1.5">
                                            <button
                                              onClick={() => { setSelectedDevice(device); setShowDetailModal(true); }}
                                              className="p-1.5 bg-white border border-zinc-200 text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900 hover:border-zinc-300 rounded shadow-sm transition-all cursor-pointer"
                                              title="Xem chi tiết"
                                            >
                                              <Eye className="w-3.5 h-3.5" />
                                            </button>
                                            {canModify && (
                                              <button
                                                onClick={() => { setEditingDevice(device); setShowEditModal(true); }}
                                                className="p-1.5 bg-white border border-zinc-200 text-zinc-600 hover:bg-tmmc-light/10 hover:text-tmmc-dark hover:border-tmmc-light/20 rounded shadow-sm transition-all cursor-pointer"
                                                title="Sửa thông tin"
                                              >
                                                <Edit3 className="w-3.5 h-3.5" />
                                              </button>
                                            )}
                                            {canModify && (
                                              <button
                                                onClick={() => confirmDeleteDevice(device)}
                                                className="p-1.5 bg-white border border-zinc-200 text-zinc-400 hover:bg-red-50 hover:text-red-600 hover:border-red-200 rounded shadow-sm transition-all cursor-pointer"
                                                title="Xóa thiết bị"
                                              >
                                                <Trash2 className="w-3.5 h-3.5" />
                                              </button>
                                            )}
                                          </div>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          )}

                          {filteredDevices.length === 0 && (
                            <div className="py-16 text-center text-zinc-400 italic bg-white border border-dashed border-zinc-200 rounded-none">
                              Không tìm thấy thiết bị y tế nào phù hợp với bộ lọc.
                            </div>
                          )}
                        </div>
                      )}

                      {/* Performance-Optimized Lazy Pagination Controls */}
                      {filteredDevices.length > visibleCount && (
                        <div className="flex flex-col items-center justify-center py-4 space-y-2">
                          <p className="text-[11px] text-zinc-400 font-bold">
                            Đang hiển thị {visibleDevices.length} trên tổng số {filteredDevices.length} thiết bị phù hợp
                          </p>
                          <button
                            type="button"
                            onClick={() => setVisibleCount(prev => prev + 12)}
                            className="px-6 py-2.5 bg-white hover:bg-zinc-50 border border-zinc-200 text-zinc-800 rounded-none text-xs font-extrabold shadow-sm hover:shadow transition-all flex items-center gap-1.5 cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5 animate-spin-slow" />
                            Xem thêm thiết bị y tế (+12)
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* VIEW: KHOA PHÒNG LÂM SÀNG & ĐỒNG BỘ */}
              {categoryListTab === 'clinical_departments' && (
                <div className="space-y-6 animate-in fade-in duration-250">
                  {/* Summary Stats */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="bg-white border border-zinc-200 rounded-none p-4 shadow-sm">
                      <span className="text-[10px] font-extrabold text-zinc-400 uppercase tracking-widest block">Tổng khoa lâm sàng ghi nhận</span>
                      <span className="text-2xl font-black text-zinc-900 mt-1 block">{clinicalDeptsFromDevices.length} khoa</span>
                    </div>
                    <div className="bg-white border border-zinc-200 rounded-none p-4 shadow-sm">
                      <span className="text-[10px] font-extrabold text-zinc-400 uppercase tracking-widest block">Đã đồng bộ sơ đồ</span>
                      <span className="text-2xl font-black text-emerald-600 mt-1 block">
                        {clinicalDeptsFromDevices.filter(d => d.isSynced).length} khoa
                      </span>
                    </div>
                    <div className="bg-white border border-zinc-200 rounded-none p-4 shadow-sm">
                      <span className="text-[10px] font-extrabold text-zinc-400 uppercase tracking-widest block">Chưa đồng bộ sơ đồ</span>
                      <span className="text-2xl font-black text-amber-500 mt-1 block">
                        {clinicalDeptsFromDevices.filter(d => !d.isSynced).length} khoa
                      </span>
                    </div>
                  </div>

                  {/* Department List Table */}
                  <div className="bg-white rounded-none border border-zinc-200 shadow-sm overflow-hidden">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-zinc-50 border-b border-zinc-200 text-[10px] font-extrabold text-zinc-400 uppercase tracking-widest">
                          <th className="px-6 py-4">Tên Khoa Phòng</th>
                          <th className="px-6 py-4">Sơ đồ cơ cấu</th>
                          <th className="px-6 py-4 text-center">Số lượng thiết bị</th>
                          <th className="px-6 py-4">Tình trạng tài sản</th>
                          {canModify && <th className="px-6 py-4 text-right">Thao tác xử lý</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-150 text-xs font-semibold text-zinc-700">
                        {clinicalDeptsFromDevices.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="px-6 py-12 text-center text-zinc-400 font-bold">
                              Không tìm thấy khoa lâm sàng nào từ dữ liệu thiết bị.
                            </td>
                          </tr>
                        ) : (
                          clinicalDeptsFromDevices.map((item, idx) => {
                            const inUseCount = item.devicesWithThisDept.filter(d => d.status === 'in-use').length;
                            const inWarehouseCount = item.devicesWithThisDept.filter(d => d.status === 'available' || d.departmentId === 'warehouse' || !d.departmentId).length;

                            return (
                              <tr key={idx} className="hover:bg-zinc-50/50">
                                <td className="px-6 py-4 font-black text-zinc-900">
                                  {item.name}
                                </td>
                                <td className="px-6 py-4">
                                  {item.isSynced ? (
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-black border border-emerald-100">
                                      <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                                      Đã đồng bộ
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 text-[10px] font-black border border-amber-100">
                                      <AlertCircle className="w-3 h-3 text-amber-500 animate-pulse" />
                                      Chưa đồng bộ
                                    </span>
                                  )}
                                </td>
                                <td className="px-6 py-4 text-center font-bold text-zinc-800">
                                  {item.deviceCount} thiết bị
                                </td>
                                <td className="px-6 py-4 space-y-1">
                                  {inUseCount > 0 && (
                                    <div className="flex items-center gap-1.5">
                                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                      <span className="text-[11px] text-zinc-500 font-medium">
                                        {inUseCount} đang sử dụng (in-use)
                                      </span>
                                    </div>
                                  )}
                                  {inWarehouseCount > 0 && (
                                    <div className="flex items-center gap-1.5">
                                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                                      <span className="text-[11px] text-zinc-700 font-bold">
                                        {inWarehouseCount} trong kho tổng (cần bàn giao & kích hoạt)
                                      </span>
                                    </div>
                                  )}
                                </td>
                                {canModify && (
                                  <td className="px-6 py-4 text-right">
                                    <button
                                      onClick={() => handleSyncClinicalDepartment(item.name)}
                                      disabled={syncingDept === item.name}
                                      className="px-3 py-1.5 bg-[#2B6D7D] hover:bg-[#20525E] text-white rounded-none text-[10px] font-bold transition-colors inline-flex items-center gap-1.5 cursor-pointer shadow-sm hover:shadow"
                                    >
                                      {syncingDept === item.name ? (
                                        <RefreshCw className="w-3 h-3 animate-spin" />
                                      ) : item.isSynced ? (
                                        <Check className="w-3 h-3" />
                                      ) : (
                                        <RefreshCw className="w-3 h-3" />
                                      )}
                                      <span>
                                        {!item.isSynced ? 'Đồng bộ & Bàn giao' : (inWarehouseCount > 0 ? 'Bàn giao & Kích hoạt' : 'Cập nhật lại')}
                                      </span>
                                    </button>
                                  </td>
                                )}
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* VIEW 2: CƠ CẤU & CÂY PHÂN BỔ */}
              {categoryListTab === 'departments_tree' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start animate-in fade-in duration-250">
                  {/* LEFT PANEL: Interactive Department Tree (col-span-4) */}
                  <div className="lg:col-span-4 bg-white border border-zinc-200 rounded-none shadow-sm p-4 space-y-4">
                    <div className="border-b border-zinc-100 pb-3 flex items-center justify-between">
                      <div>
                        <h4 className="font-extrabold text-xs uppercase text-zinc-900 tracking-wider">Cơ cấu & Cây phân bổ</h4>
                        <p className="text-[10px] text-zinc-400 mt-0.5">Chọn khoa phòng từ cây để quản lý thiết bị bàn giao.</p>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 bg-zinc-100 text-zinc-600 rounded-full">
                        {departments.length} khoa Phòng
                      </span>
                    </div>

                    {/* Tree Search */}
                    <div className="relative">
                      <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-zinc-400" />
                      <input
                        type="text"
                        placeholder="Tìm kiếm khoa phòng..."
                        value={treeSearchTerm}
                        onChange={(e) => setTreeSearchTerm(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-bold focus:outline-none focus:ring-1 focus:ring-zinc-950 transition-all placeholder:text-zinc-400"
                      />
                      {treeSearchTerm && (
                        <button 
                          onClick={() => setTreeSearchTerm('')}
                          className="absolute right-3 top-2.5 text-zinc-400 hover:text-zinc-600 font-bold text-xs"
                        >
                          ×
                        </button>
                      )}
                    </div>

                    {/* Department Tree render */}
                    <div className="border border-zinc-100 rounded-none p-2 max-h-[350px] overflow-y-auto space-y-1 bg-zinc-50/50">
                      {departmentTree.length === 0 ? (
                        <div className="text-center py-6 text-xs text-zinc-400 font-bold">Chưa có khoa phòng nào</div>
                      ) : (
                        departmentTree.map(root => renderWarehouseTreeNode(root))
                      )}
                    </div>
                  </div>

                  {/* RIGHT PANEL: Detailed List of Devices Allocated to selected Department (col-span-8) */}
                  <div className="lg:col-span-8 space-y-4">
                    {selectedWarehouseDeptId ? (() => {
                      const selectedDept = departments.find(d => d.id === selectedWarehouseDeptId);
                      if (!selectedDept) return null;
                      const selectedDeptIds = getDeptAndDescendantIds(selectedDept.id);
                      const allocatedHere = devices.filter(d => d.departmentId && selectedDeptIds.includes(d.departmentId));

                      return (
                        <div className="space-y-4 animate-in fade-in duration-200">
                          {/* Department Banner & Overview Stats */}
                          <div className="bg-white border border-zinc-200 rounded-none shadow-sm p-5 space-y-4">
                            <div className="flex items-start justify-between gap-3 border-b border-zinc-100 pb-3">
                              <div className="space-y-1">
                                <div className="flex items-center gap-2">
                                  {selectedDept.type === 'building' ? (
                                    <Warehouse className="w-5 h-5 text-amber-500 shrink-0" />
                                  ) : selectedDept.type === 'floor' ? (
                                    <Boxes className="w-5 h-5 text-tmmc-light shrink-0" />
                                  ) : (
                                    <MapPin className="w-5 h-5 text-[#2B6D7D] shrink-0" />
                                  )}
                                  <h3 className="font-black text-base text-zinc-900">{selectedDept.name}</h3>
                                </div>
                                <p className="text-xs text-zinc-500">{selectedDept.description || 'Không có mô tả cho khoa phòng này'}</p>
                              </div>
                              <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-1 bg-zinc-100 text-zinc-700 rounded-none">
                                Phân loại: {selectedDept.type === 'building' ? 'Tòa nhà' : selectedDept.type === 'floor' ? 'Tầng' : 'Khoa / Phòng'}
                              </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                              <div className="bg-zinc-50/70 border border-zinc-100 rounded-none p-3 flex flex-col justify-center">
                                <span className="text-[10px] font-extrabold text-zinc-400 uppercase tracking-widest block">Số lượng thiết bị bàn giao</span>
                                <span className="text-lg font-black text-zinc-900 mt-0.5 block">{allocatedHere.length} thiết bị</span>
                              </div>
                              <div className="bg-zinc-50/70 border border-zinc-100 rounded-none p-3 flex flex-col justify-center">
                                <span className="text-[10px] font-extrabold text-zinc-400 uppercase tracking-widest block">Tổng nguyên giá tài sản bàn giao</span>
                                <span className="text-lg font-black text-emerald-600 mt-0.5 block">
                                  {allocatedHere.reduce((sum, d) => sum + (d.purchaseCost || 0), 0).toLocaleString()} VND
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Devices Listing */}
                          <div className="space-y-3">
                            <div className="flex items-center justify-between pb-1">
                              <h4 className="text-xs font-black text-zinc-400 uppercase tracking-wider">Danh sách thiết bị chi tiết ({allocatedHere.length})</h4>
                              
                              {allocatedHere.length > 0 && (
                                <div className="flex items-center gap-1 bg-zinc-100 p-1 rounded-none">
                                  <button
                                    type="button"
                                    onClick={() => setDeptDeviceViewMode('grid')}
                                    className={`p-1.5 rounded-none transition-all cursor-pointer flex items-center justify-center ${deptDeviceViewMode === 'grid' ? 'bg-white shadow-xs text-zinc-900' : 'text-zinc-500 hover:text-zinc-700'}`}
                                    title="Xem dạng lưới"
                                  >
                                    <Grid className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDeptDeviceViewMode('table')}
                                    className={`p-1.5 rounded-none transition-all cursor-pointer flex items-center justify-center ${deptDeviceViewMode === 'table' ? 'bg-white shadow-xs text-zinc-900' : 'text-zinc-500 hover:text-zinc-700'}`}
                                    title="Xem dạng bảng"
                                  >
                                    <List className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}
                            </div>
                            
                            {allocatedHere.length === 0 ? (
                              <div className="bg-white border-2 border-dashed border-zinc-200 rounded-none p-12 text-center space-y-3">
                                <div className="w-12 h-12 bg-zinc-50 rounded-full flex items-center justify-center mx-auto border border-zinc-100">
                                  <Boxes className="w-6 h-6 text-zinc-400" />
                                </div>
                                <p className="text-xs text-zinc-500 font-extrabold uppercase tracking-wide">Chưa có thiết bị bàn giao</p>
                                <p className="text-[11px] text-zinc-400 max-w-sm mx-auto">Vui lòng quay lại tab "Thiết bị" hoặc "Luân chuyển" để thực hiện bàn giao lâm sàng thiết bị cho khoa phòng này.</p>
                              </div>
                            ) : deptDeviceViewMode === 'grid' ? (
                              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {allocatedHere.map(dev => renderDeviceCard(dev))}
                              </div>
                            ) : (
                              <div className="bg-white border border-zinc-200 rounded-none overflow-hidden shadow-sm animate-in fade-in duration-200">
                                <div className="overflow-x-auto">
                                  <table className="w-full text-left text-xs whitespace-nowrap">
                                    <thead className="bg-zinc-50 border-b border-zinc-200">
                                      <tr className="text-[10px] font-extrabold text-zinc-400 uppercase tracking-widest">
                                        <th className="px-4 py-3">Mã thiết bị</th>
                                        <th className="px-4 py-3">Tên & Model</th>
                                        <th className="px-4 py-3">Loại thiết bị</th>
                                        <th className="px-4 py-3">Trạng thái</th>
                                        <th className="px-4 py-3 text-right">Hành động</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-zinc-100 text-xs font-semibold text-zinc-700">
                                      {allocatedHere.map(device => (
                                        <tr key={device.id} className="hover:bg-zinc-50/50 transition-colors">
                                          <td className="px-4 py-3">
                                            <span className="font-mono font-bold text-zinc-900">{device.code}</span>
                                            <p className="text-[10px] text-zinc-400 mt-0.5">SN: {device.serialNumber || 'Không có'}</p>
                                          </td>
                                          <td className="px-4 py-3">
                                            <p className="font-black text-zinc-900 max-w-[200px] truncate" title={device.name}>{device.name}</p>
                                            <p className="text-[10px] text-zinc-500 mt-0.5 max-w-[200px] truncate" title={device.model}>{device.model}</p>
                                          </td>
                                          <td className="px-4 py-3">
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-600 text-[10px] font-bold">
                                              <Tag className="w-3 h-3 text-zinc-400" />
                                              <span className="max-w-[120px] truncate">{deviceCategories.find(c => c.id === device.categoryId)?.name || 'Chưa phân loại'}</span>
                                            </span>
                                          </td>
                                          <td className="px-4 py-3">
                                            <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-none text-[10px] font-black uppercase tracking-wider border ${
                                              (device.status === 'in-use' && device.departmentId !== 'warehouse') ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                              (device.status === 'available' || device.departmentId === 'warehouse') ? 'bg-tmmc-light/10 text-tmmc-dark border-tmmc-light/20' :
                                              device.status === 'broken' ? 'bg-red-50 text-red-700 border-red-200' :
                                              device.status === 'maintenance' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                                              'bg-zinc-100 text-zinc-600 border-zinc-200'
                                            }`}>
                                              {(device.status === 'in-use' && device.departmentId !== 'warehouse') ? 'Sử dụng' :
                                              (device.status === 'available' || device.departmentId === 'warehouse') ? 'Kho tổng' :
                                              device.status === 'broken' ? 'Báo hỏng' :
                                              device.status === 'maintenance' ? 'Bảo trì' : 'Khác'}
                                            </span>
                                          </td>
                                          <td className="px-4 py-3 text-right">
                                            <div className="flex items-center justify-end gap-1.5">
                                              <button
                                                onClick={() => { setSelectedDevice(device); setShowDetailModal(true); }}
                                                className="p-1.5 bg-white border border-zinc-200 text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900 hover:border-zinc-300 rounded shadow-sm transition-all cursor-pointer"
                                                title="Xem chi tiết"
                                              >
                                                <Eye className="w-3.5 h-3.5" />
                                              </button>
                                              {canModify && (
                                                <button
                                                  onClick={() => { setEditingDevice(device); setShowEditModal(true); }}
                                                  className="p-1.5 bg-white border border-zinc-200 text-zinc-600 hover:bg-tmmc-light/10 hover:text-tmmc-dark hover:border-tmmc-light/20 rounded shadow-sm transition-all cursor-pointer"
                                                  title="Sửa thông tin"
                                                >
                                                  <Edit3 className="w-3.5 h-3.5" />
                                                </button>
                                              )}
                                              {canModify && (
                                                <button
                                                  onClick={() => confirmDeleteDevice(device)}
                                                  className="p-1.5 bg-white border border-zinc-200 text-zinc-400 hover:bg-red-50 hover:text-red-600 hover:border-red-200 rounded shadow-sm transition-all cursor-pointer"
                                                  title="Xóa thiết bị"
                                                >
                                                  <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                              )}
                                            </div>
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })() : (
                      <div className="bg-white border border-zinc-200 rounded-none p-12 text-center space-y-4 shadow-sm">
                        <div className="w-16 h-16 bg-zinc-50 rounded-full flex items-center justify-center mx-auto border border-zinc-100">
                          <MapPin className="w-8 h-8 text-zinc-400 animate-bounce-slow" />
                        </div>
                        <div className="space-y-1">
                          <h4 className="text-sm font-black text-zinc-800 uppercase tracking-widest">Chưa chọn Khoa / Phòng</h4>
                          <p className="text-xs text-zinc-400 max-w-md mx-auto">Vui lòng click vào một Khoa, Phòng hoặc Tòa nhà từ cây cơ cấu phân bổ bên trái để xem thông tin chi tiết và danh mục thiết bị bàn giao lâm sàng của đơn vị đó.</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* VIEW 3: NHÀ CUNG CẤP / ĐƠN VỊ PHÂN PHỐI */}
              {categoryListTab === 'suppliers' && (
                <div className="space-y-4">
                  {/* Add Supplier Inline Form */}
                  {canModify && (
                    <div className="bg-white p-4 rounded-none border border-zinc-200 shadow-sm">
                      <form onSubmit={handleAddSupplier} className="flex flex-col sm:flex-row gap-3 items-end">
                        <div className="flex-1 space-y-1.5 flex flex-col">
                          <label className="text-[10px] font-extrabold uppercase tracking-widest text-zinc-400">Tên Nhà cung cấp / Đơn vị phân phối mới</label>
                          <input
                            type="text"
                            placeholder="Nhập tên nhà cung cấp mới..."
                            value={newSupplierName}
                            onChange={(e) => setNewSupplierName(e.target.value)}
                            className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-semibold focus:outline-none focus:border-zinc-950"
                          />
                        </div>
                        <button
                          type="submit"
                          className="w-full sm:w-auto px-4 py-2.5 bg-zinc-950 hover:bg-zinc-850 text-white rounded-none text-xs font-bold transition-colors uppercase tracking-wider shrink-0"
                        >
                          + Thêm Nhà cung cấp
                        </button>
                      </form>
                    </div>
                  )}
                  
                  <div className="bg-white rounded-none border border-zinc-200 shadow-sm overflow-hidden">
                    <div className="p-4 bg-zinc-50 border-b border-zinc-150 flex items-center justify-between">
                      <div>
                        <h4 className="font-extrabold text-xs text-zinc-950 uppercase tracking-wider">Danh mục Nhà cung cấp / Đơn vị phân phối</h4>
                        <p className="text-[10px] text-zinc-400 font-bold mt-1">Hệ thống tổng hợp tự động danh sách các nhà cung ứng, giá trị thiết bị bàn giao lâm sàng.</p>
                      </div>
                      <span className="text-[10px] font-bold text-zinc-400 bg-zinc-100 px-2.5 py-1 rounded-full">{supplierStats.length} đơn vị</span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-zinc-50 border-b border-zinc-200 text-[10px] font-extrabold text-zinc-400 uppercase tracking-widest">
                            <th className="px-6 py-4">Nhà cung cấp / Đơn vị phân phối</th>
                            <th className="px-6 py-4 text-center">Số lượng thiết bị</th>
                            <th className="px-6 py-4 text-center">Hoạt động tốt</th>
                            <th className="px-6 py-4 text-center">Báo hỏng</th>
                            <th className="px-6 py-4 text-right">Tổng giá trị cung cấp (VND)</th>
                            <th className="px-6 py-4 text-center">Bộ lọc & Quản lý</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-150 text-xs font-medium text-zinc-700">
                          {supplierStats.map(sup => {
                            const isEditing = !!editingSupplier && !!sup.id && editingSupplier.id === sup.id;
                            return (
                              <tr key={sup.id || sup.name} className="hover:bg-zinc-50/50 transition-colors">
                                <td className="px-6 py-4">
                                  {isEditing && editingSupplier ? (
                                    <form onSubmit={handleUpdateSupplier} className="flex gap-2 items-center">
                                      <input
                                        type="text"
                                        value={editingSupplier.name || ''}
                                        onChange={(e) => setEditingSupplier({ ...editingSupplier, name: e.target.value })}
                                        className="px-2 py-1 bg-white border border-zinc-300 rounded text-xs font-semibold focus:outline-none focus:border-zinc-950"
                                      />
                                      <button
                                        type="submit"
                                        className="p-1 bg-emerald-500 hover:bg-emerald-600 text-white rounded"
                                        title="Lưu"
                                      >
                                        <Check className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setEditingSupplier(null)}
                                        className="p-1 bg-zinc-200 hover:bg-zinc-300 text-zinc-700 rounded"
                                        title="Hủy"
                                      >
                                        <X className="w-3.5 h-3.5" />
                                      </button>
                                    </form>
                                  ) : (
                                    <span className="font-extrabold text-zinc-900">{sup.name}</span>
                                  )}
                                </td>
                                <td className="px-6 py-4 text-center font-extrabold text-zinc-900 font-mono">{sup.totalCount}</td>
                                <td className="px-6 py-4 text-center">
                                  <span className="px-2 py-0.5 bg-emerald-50 text-emerald-600 rounded-none font-bold text-[10px] border border-emerald-100">
                                    {sup.activeCount} máy
                                  </span>
                                </td>
                                <td className="px-6 py-4 text-center">
                                  <span className={`px-2 py-0.5 rounded-none font-bold text-[10px] border ${sup.brokenCount > 0 ? 'bg-red-50 text-red-600 border-red-100' : 'bg-zinc-50 text-zinc-400 border-zinc-150'}`}>
                                    {sup.brokenCount} máy
                                  </span>
                                </td>
                                <td className="px-6 py-4 text-right font-bold text-zinc-900 font-mono">{sup.totalCost.toLocaleString()}</td>
                                <td className="px-6 py-4 text-center">
                                  <div className="flex items-center justify-center gap-2">
                                    <button
                                      onClick={() => {
                                        setSearchTerm(sup.name === 'Chưa xác định / Khác' ? '' : sup.name);
                                        setCategoryListTab('devices_and_categories');
                                        setSelectedCategoryId('all');
                                      }}
                                      className="px-2.5 py-1.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 rounded font-bold text-[10px] uppercase transition-colors"
                                    >
                                      Xem thiết bị
                                    </button>
                                    {canModify && sup.id && (
                                      <>
                                        <button
                                          onClick={() => setEditingSupplier({ id: sup.id!, name: sup.name })}
                                          className="p-1.5 text-zinc-400 hover:text-zinc-800 rounded transition-colors"
                                          title="Sửa"
                                        >
                                          <Edit3 className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          onClick={() => handleDeleteSupplier(sup.id!, sup.name)}
                                          className="p-1.5 text-zinc-400 hover:text-red-600 rounded transition-colors"
                                          title="Xóa"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </>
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
                </div>
              )}
 
              {/* VIEW 4: ĐƠN VỊ CUNG CẤP AMC/CMC */}
              {categoryListTab === 'amc' && (
                <div className="space-y-4">
                  {/* Add AMC Inline Form */}
                  {canModify && (
                    <div className="bg-white p-4 rounded-none border border-zinc-200 shadow-sm">
                      <form onSubmit={handleAddAmc} className="flex flex-col sm:flex-row gap-3 items-end">
                        <div className="flex-1 space-y-1.5 flex flex-col">
                          <label className="text-[10px] font-extrabold uppercase tracking-widest text-zinc-400">Tên Đối tác cung cấp dịch vụ AMC/CMC mới</label>
                          <input
                            type="text"
                            placeholder="Nhập tên đối tác kỹ thuật mới..."
                            value={newAmcName}
                            onChange={(e) => setNewAmcName(e.target.value)}
                            className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-semibold focus:outline-none focus:border-zinc-950"
                          />
                        </div>
                        <button
                          type="submit"
                          className="w-full sm:w-auto px-4 py-2.5 bg-zinc-950 hover:bg-zinc-850 text-white rounded-none text-xs font-bold transition-colors uppercase tracking-wider shrink-0"
                        >
                          + Thêm Đối tác
                        </button>
                      </form>
                    </div>
                  )}
                  
                  <div className="bg-white rounded-none border border-zinc-200 shadow-sm overflow-hidden">
                    <div className="p-4 bg-zinc-50 border-b border-zinc-150 flex items-center justify-between">
                      <div>
                        <h4 className="font-extrabold text-xs text-zinc-950 uppercase tracking-wider">Đơn vị cung cấp dịch vụ AMC/CMC</h4>
                        <p className="text-[10px] text-zinc-400 font-bold mt-1">Danh sách đối tác chịu trách nhiệm bảo trì toàn diện (AMC) hoặc bảo trì định kỳ phát sinh (CMC).</p>
                      </div>
                      <span className="text-[10px] font-bold text-zinc-400 bg-zinc-100 px-2.5 py-1 rounded-full">{amcStats.length} đơn vị</span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-zinc-50 border-b border-zinc-200 text-[10px] font-extrabold text-zinc-400 uppercase tracking-widest">
                            <th className="px-6 py-4">Đơn vị kỹ thuật / Bảo dưỡng AMC/CMC</th>
                            <th className="px-6 py-4 text-center">Số máy phụ trách</th>
                            <th className="px-6 py-4 text-center">Hợp đồng AMC/CMC Active</th>
                            <th className="px-6 py-4 text-right">Tổng giá trị hợp đồng năm (VND)</th>
                            <th className="px-6 py-4 text-center">Bộ lọc & Quản lý</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-150 text-xs font-medium text-zinc-700">
                          {amcStats.map(amc => {
                            const isEditing = !!editingAmc && !!amc.id && editingAmc.id === amc.id;
                            return (
                              <tr key={amc.id || amc.name} className="hover:bg-zinc-50/50 transition-colors">
                                <td className="px-6 py-4">
                                  {isEditing && editingAmc ? (
                                    <form onSubmit={handleUpdateAmc} className="flex gap-2 items-center">
                                      <input
                                        type="text"
                                        value={editingAmc.name || ''}
                                        onChange={(e) => setEditingAmc({ ...editingAmc, name: e.target.value })}
                                        className="px-2 py-1 bg-white border border-zinc-300 rounded text-xs font-semibold focus:outline-none focus:border-zinc-950"
                                      />
                                      <button
                                        type="submit"
                                        className="p-1 bg-emerald-500 hover:bg-emerald-600 text-white rounded"
                                        title="Lưu"
                                      >
                                        <Check className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setEditingAmc(null)}
                                        className="p-1 bg-zinc-200 hover:bg-zinc-300 text-zinc-700 rounded"
                                        title="Hủy"
                                      >
                                        <X className="w-3.5 h-3.5" />
                                      </button>
                                    </form>
                                  ) : (
                                    <span className="font-extrabold text-zinc-900">{amc.name}</span>
                                  )}
                                </td>
                                <td className="px-6 py-4 text-center font-extrabold text-zinc-900 font-mono">{amc.totalCount}</td>
                                <td className="px-6 py-4 text-center">
                                  <span className="px-2 py-0.5 bg-tmmc-light/10 text-tmmc-light rounded-none font-bold text-[10px] border border-tmmc-light/20">
                                    {amc.activeContractCount} hợp đồng
                                  </span>
                                </td>
                                <td className="px-6 py-4 text-right font-bold text-zinc-900 font-mono">{amc.totalAmcValue.toLocaleString()}</td>
                                <td className="px-6 py-4 text-center">
                                  <div className="flex items-center justify-center gap-2">
                                    <button
                                      onClick={() => {
                                        setSearchTerm(amc.name === 'Chưa xác định / Khác' ? '' : amc.name);
                                        setCategoryListTab('devices_and_categories');
                                        setSelectedCategoryId('all');
                                      }}
                                      className="px-2.5 py-1.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 rounded font-bold text-[10px] uppercase transition-colors"
                                    >
                                      Xem thiết bị
                                    </button>
                                    {canModify && amc.id && (
                                      <>
                                        <button
                                          onClick={() => setEditingAmc({ id: amc.id!, name: amc.name })}
                                          className="p-1.5 text-zinc-400 hover:text-zinc-800 rounded transition-colors"
                                          title="Sửa"
                                        >
                                          <Edit3 className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          onClick={() => handleDeleteAmc(amc.id!, amc.name)}
                                          className="p-1.5 text-zinc-400 hover:text-red-600 rounded transition-colors"
                                          title="Xóa"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </>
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
                </div>
              )}

            </div>
          )}

          {/* ======================= TAB: KHO TỔNG & CÂY PHÂN BỔ ======================= */}
          {activeSubTab === 'never-show-warehouse' && (
            <div className="space-y-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h3 className="font-extrabold text-lg text-zinc-900 tracking-tight">Quản lý Kho tổng & Sơ đồ phân bổ</h3>
                  <p className="text-xs text-zinc-500 mt-1">Lưu trữ thiết bị y tế mới nhập chưa phân bổ, và quản lý cây phân bổ thiết bị theo cơ cấu khoa phòng chung.</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      const allIds: { [id: string]: boolean } = {};
                      departments.forEach(d => { allIds[d.id] = true; });
                      setExpandedWarehouseNodes(allIds);
                    }}
                    className="px-3 py-1.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 rounded-none text-xs font-bold transition-all cursor-pointer"
                  >
                    Mở rộng tất cả
                  </button>
                  <button
                    onClick={() => {
                      setExpandedWarehouseNodes({});
                    }}
                    className="px-3 py-1.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 rounded-none text-xs font-bold transition-all cursor-pointer"
                  >
                    Thu gọn tất cả
                  </button>
                </div>
              </div>

              {/* Stat Boxes */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div id="stat-list-available" onClick={() => { setStatusFilter('available'); document.getElementById('list-table')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} className={`rounded-none border border-zinc-200 bg-white p-4 shadow-sm flex flex-col justify-between cursor-pointer transition-all hover:-translate-y-1 hover:shadow-md ${statusFilter === 'available' ? 'ring-2 ring-zinc-900 border-transparent' : ''}`}>
                  <div className="flex justify-between items-start">
                    <span className="text-[11px] font-extrabold text-zinc-500">Thiết bị trong kho tổng</span>
                    <Warehouse className="w-4 h-4 text-zinc-400" />
                  </div>
                  <div className="mt-2">
                    <h3 className="text-3xl font-black text-zinc-900 leading-none">
                      {devices.filter(d => d.departmentId === 'warehouse' || !d.departmentId).length}
                    </h3>
                    <p className="text-[10px] text-zinc-400 mt-1.5 font-bold">Chưa phân bổ sử dụng</p>
                  </div>
                </div>

                <div id="stat-list-in-use" onClick={() => { setStatusFilter('in-use'); document.getElementById('list-table')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} className={`rounded-none border border-zinc-200 bg-white p-4 shadow-sm flex flex-col justify-between cursor-pointer transition-all hover:-translate-y-1 hover:shadow-md ${statusFilter === 'in-use' ? 'ring-2 ring-[#2B6D7D] border-transparent' : ''}`}>
                  <div className="flex justify-between items-start">
                    <span className="text-[11px] font-extrabold text-tmmc-light">Thiết bị đã phân bổ</span>
                    <MapPin className="w-4 h-4 text-tmmc-light" />
                  </div>
                  <div className="mt-2">
                    <h3 className="text-3xl font-black text-tmmc-light leading-none">
                      {devices.filter(d => d.departmentId && d.departmentId !== 'warehouse').length}
                    </h3>
                    <p className="text-[10px] text-zinc-400 mt-1.5 font-bold">Đang ở các Khoa/Phòng</p>
                  </div>
                </div>

                <div id="stat-list-all" onClick={() => { setStatusFilter('all'); document.getElementById('list-table')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} className={`rounded-none border border-zinc-200 bg-white p-4 shadow-sm flex flex-col justify-between cursor-pointer transition-all hover:-translate-y-1 hover:shadow-md ${statusFilter === 'all' ? 'ring-2 ring-emerald-500 border-transparent' : ''}`}>
                  <div className="flex justify-between items-start">
                    <span className="text-[11px] font-extrabold text-emerald-600">Tổng tài sản hệ thống</span>
                    <Boxes className="w-4 h-4 text-emerald-500" />
                  </div>
                  <div className="mt-2">
                    <h3 className="text-3xl font-black text-emerald-600 leading-none">{devices.length}</h3>
                    <p className="text-[10px] text-zinc-400 mt-1.5 font-bold">Tất cả thiết bị quản lý</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                
                {/* LEFT PANEL: Department Tree */}
                <div className="lg:col-span-5 bg-white border border-zinc-200 rounded-none shadow-sm p-4 space-y-4">
                  <div className="border-b border-zinc-100 pb-3 flex items-center justify-between">
                    <h4 className="font-extrabold text-xs uppercase text-zinc-400 tracking-wider">Sơ đồ cây khoa phòng (TTSG)</h4>
                    <span className="text-[10px] font-bold px-2 py-0.5 bg-zinc-100 text-zinc-600 rounded-full">
                      {departments.length} khoa Phòng
                    </span>
                  </div>

                  {/* Tree Search */}
                  <div className="relative">
                    <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-zinc-400" />
                    <input
                      type="text"
                      placeholder="Tìm kiếm khoa phòng..."
                      value={treeSearchTerm}
                      onChange={(e) => setTreeSearchTerm(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-bold focus:outline-none focus:ring-1 focus:ring-zinc-950 transition-all placeholder:text-zinc-400"
                    />
                    {treeSearchTerm && (
                      <button 
                        onClick={() => setTreeSearchTerm('')}
                        className="absolute right-3 top-2.5 text-zinc-400 hover:text-zinc-600 font-bold text-xs"
                      >
                        ×
                      </button>
                    )}
                  </div>

                  {/* Department Tree render */}
                  <div className="border border-zinc-100 rounded-none p-2 max-h-[400px] overflow-y-auto space-y-1 bg-zinc-50/50">
                    {departmentTree.length === 0 ? (
                      <div className="text-center py-6 text-xs text-zinc-400 font-bold">Chưa có khoa phòng nào</div>
                    ) : (
                      departmentTree.map(root => renderWarehouseTreeNode(root))
                    )}
                  </div>

                  {/* Selected Department Info & Allocated devices detail */}
                  {selectedWarehouseDeptId ? (() => {
                    const selectedDept = departments.find(d => d.id === selectedWarehouseDeptId);
                    if (!selectedDept) return null;
                    const selectedDeptIds = getDeptAndDescendantIds(selectedDept.id);
                    const allocatedHere = devices.filter(d => d.departmentId && selectedDeptIds.includes(d.departmentId));

                    return (
                      <div className="bg-[#F8FAFC] border border-zinc-200 rounded-none p-3.5 space-y-3 mt-4 animate-in fade-in duration-200">
                        <div className="flex items-start justify-between gap-2 border-b border-zinc-200/60 pb-2">
                          <div>
                            <div className="flex items-center gap-1.5">
                              {selectedDept.type === 'building' ? (
                                <Warehouse className="w-4 h-4 text-amber-500 shrink-0" />
                              ) : selectedDept.type === 'floor' ? (
                                <Boxes className="w-4 h-4 text-tmmc-light shrink-0" />
                              ) : (
                                <MapPin className="w-4 h-4 text-teal-500 shrink-0" />
                              )}
                              <h4 className="font-extrabold text-xs text-zinc-900">{selectedDept.name}</h4>
                            </div>
                            <p className="text-[10px] text-zinc-500 mt-0.5 italic">{selectedDept.description || 'Không có mô tả'}</p>
                          </div>
                          <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 bg-zinc-100 text-zinc-600 rounded shrink-0">
                            {selectedDept.type}
                          </span>
                        </div>

                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-[10px] font-bold text-zinc-400 uppercase tracking-widest">
                            <span>Thiết bị đang vận hành ({allocatedHere.length})</span>
                          </div>

                          {allocatedHere.length === 0 ? (
                            <p className="text-[11px] text-zinc-400 italic py-1 text-center font-semibold">Chưa có thiết bị nào phân bổ tại khoa phòng này.</p>
                          ) : (
                            <div className="space-y-1.5 max-h-[160px] overflow-y-auto pr-1">
                              {allocatedHere.map(dev => (
                                <div key={dev.id} className="flex items-center justify-between p-2 bg-white rounded-none border border-zinc-200/80 shadow-2xs hover:border-zinc-300 transition-all">
                                  <div className="min-w-0 pr-2">
                                    <p className="text-[11px] font-black text-zinc-800 truncate leading-tight">{dev.name}</p>
                                    <p className="text-[9px] font-mono text-zinc-400 mt-0.5">{dev.code} • SN: {dev.serialNumber}</p>
                                  </div>
                                  <button
                                    onClick={() => handleReclaimToWarehouse(dev.id)}
                                    className="px-2 py-1 bg-amber-50 hover:bg-amber-100 text-amber-700 hover:text-amber-800 rounded font-bold text-[9px] uppercase transition-colors shrink-0 cursor-pointer"
                                    title="Thu hồi về kho tổng"
                                  >
                                    Thu hồi
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })() : (
                    <div className="bg-zinc-50 border border-zinc-200 rounded-none p-4 text-center text-zinc-400 text-xs font-semibold mt-4">
                      Chọn một Khoa/Phòng từ cây phân bổ trên để quản lý chi tiết thiết bị đã bàn giao.
                    </div>
                  )}

                </div>

                {/* RIGHT PANEL: Unallocated Devices in Warehouse */}
                <div className="lg:col-span-7 bg-white border border-zinc-200 rounded-none shadow-sm p-4 space-y-4">
                  
                  <div className="border-b border-zinc-100 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <h4 className="font-extrabold text-xs uppercase text-zinc-400 tracking-wider">Thiết bị chưa phân bổ trong kho tổng</h4>
                    <div className="flex items-center gap-2">
                      <select
                        className="bg-zinc-50 border border-zinc-200 rounded-none px-2.5 py-1 text-[11px] font-bold text-zinc-600 focus:outline-none focus:ring-1 focus:ring-zinc-950 cursor-pointer"
                        value={warehouseCategoryFilter}
                        onChange={(e) => setWarehouseCategoryFilter(e.target.value)}
                      >
                        <option value="all">Tất cả danh mục ({deviceCategories.length})</option>
                        {deviceCategories.map(cat => (
                          <option key={cat.id} value={cat.id}>{cat.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Search bar */}
                  <div className="relative">
                    <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-zinc-400" />
                    <input
                      type="text"
                      placeholder="Tìm theo tên thiết bị, mã code, model, hãng sản xuất..."
                      value={warehouseSearchTerm}
                      onChange={(e) => setWarehouseSearchTerm(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-bold focus:outline-none focus:ring-1 focus:ring-zinc-950 transition-all placeholder:text-zinc-400"
                    />
                    {warehouseSearchTerm && (
                      <button 
                        onClick={() => setWarehouseSearchTerm('')}
                        className="absolute right-3 top-2.5 text-zinc-400 hover:text-zinc-600 font-bold text-xs"
                      >
                        ×
                      </button>
                    )}
                  </div>

                  {/* Grid of Unallocated Devices */}
                  {(() => {
                    const filteredUnallocated = devices
                      .filter(d => d.departmentId === 'warehouse' || !d.departmentId)
                      .filter(d => {
                        if (warehouseCategoryFilter !== 'all' && d.categoryId !== warehouseCategoryFilter) return false;
                        const search = warehouseSearchTerm.toLowerCase();
                        return (
                          d.name.toLowerCase().includes(search) ||
                          d.code.toLowerCase().includes(search) ||
                          d.model.toLowerCase().includes(search) ||
                          d.manufacturer.toLowerCase().includes(search) ||
                          (d.serialNumber && d.serialNumber.toLowerCase().includes(search))
                        );
                      });

                    if (filteredUnallocated.length === 0) {
                      return (
                        <div className="text-center py-12 border-2 border-dashed border-zinc-200 rounded-none space-y-3">
                          <Warehouse className="w-8 h-8 text-zinc-300 mx-auto" />
                          <div className="space-y-1">
                            <p className="font-bold text-sm text-zinc-700">Không tìm thấy thiết bị nào chưa phân bổ!</p>
                            <p className="text-xs text-zinc-400">Tất cả thiết bị đều đã được phân bổ hoặc chưa được nhập kho.</p>
                          </div>
                          <button
                            onClick={() => setActiveSubTab('import')}
                            className="px-4 py-1.5 bg-[#2B6D7D] hover:bg-[#1E4D58] text-white rounded-none text-xs font-bold transition-all shadow-sm uppercase tracking-wide cursor-pointer"
                          >
                            Đến trang Nhập kho TBYT
                          </button>
                        </div>
                      );
                    }

                    return (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {filteredUnallocated.map(device => {
                          const isDeptSelectedOnLeft = !!selectedWarehouseDeptId;
                          const targetDeptName = departments.find(d => d.id === selectedWarehouseDeptId)?.name || '';

                          return (
                            <div key={device.id} className="bg-white rounded-none border border-zinc-200 p-3.5 shadow-sm space-y-3 flex flex-col justify-between hover:shadow-md hover:border-zinc-300 transition-all">
                              <div className="space-y-2">
                                <div className="flex items-start justify-between gap-1">
                                  <div className="min-w-0">
                                    <h5 className="font-extrabold text-xs text-zinc-900 leading-tight truncate" title={device.name}>
                                      {device.name}
                                    </h5>
                                    <p className="text-[10px] text-zinc-400 mt-0.5 font-mono">{device.code} • Model: {device.model}</p>
                                  </div>
                                  <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 bg-[#E6F0F2] text-[#2B6D7D] rounded shrink-0">
                                    Mới nhập
                                  </span>
                                </div>

                                <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px] border-t border-b border-zinc-100 py-2">
                                  <div>
                                    <span className="text-zinc-400 font-medium">Hãng SX:</span> <span className="font-bold text-zinc-700 truncate block">{device.manufacturer || '—'}</span>
                                  </div>
                                  <div>
                                    <span className="text-zinc-400 font-medium">Xuất xứ:</span> <span className="font-bold text-zinc-700 truncate block">{device.origin || '—'}</span>
                                  </div>
                                  <div>
                                    <span className="text-zinc-400 font-medium">Serial No:</span> <span className="font-bold text-zinc-700 truncate block">{device.serialNumber || '—'}</span>
                                  </div>
                                  <div>
                                    <span className="text-zinc-400 font-medium">Giá trị:</span> <span className="font-bold text-zinc-700 block">{device.cost.toLocaleString()} đ</span>
                                  </div>
                                </div>
                              </div>

                              <div className="pt-1.5 space-y-2">
                                {isDeptSelectedOnLeft ? (
                                  <button
                                    onClick={() => handleAllocateToDept(device.id, selectedWarehouseDeptId)}
                                    className="w-full py-2 bg-[#2B6D7D] hover:bg-[#1E4D58] text-white text-[11px] font-black uppercase rounded-none tracking-wider shadow-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                                  >
                                    <MapPin className="w-3.5 h-3.5" />
                                    Bàn giao sang {targetDeptName}
                                  </button>
                                ) : (
                                  <div className="space-y-1">
                                    <p className="text-[10px] font-semibold text-zinc-400 text-center leading-normal">
                                      Chọn một khoa phòng trên cây bên trái để phân bổ nhanh, hoặc chọn bên dưới:
                                    </p>
                                    <select
                                      onChange={(e) => {
                                        if (e.target.value) {
                                          handleAllocateToDept(device.id, e.target.value);
                                          e.target.value = '';
                                        }
                                      }}
                                      className="w-full px-2.5 py-1.5 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-bold text-zinc-700 focus:outline-none focus:ring-1 focus:ring-zinc-950 cursor-pointer"
                                      defaultValue=""
                                    >
                                      <option value="" disabled>Chọn khoa phòng để bàn giao...</option>
                                      {departments.map(dept => (
                                        <option key={dept.id} value={dept.id}>{dept.name}</option>
                                      ))}
                                    </select>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}

                </div>

              </div>
            </div>
          )}

          {/* ======================= TAB: LUÂN CHUYỂN THIẾT BỊ ======================= */}
          {activeSubTab === 'transfer' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-extrabold text-lg text-zinc-900 tracking-tight">Luân chuyển thiết bị</h3>
                </div>
              </div>

              {/* Stat Boxes Grid */}
              <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
                <div id="stat-transfer-all" onClick={() => { setTransferStatusFilter('all'); document.getElementById('transfer-table')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} className={`rounded-none border border-zinc-200 bg-white p-4 shadow-sm flex flex-col justify-between cursor-pointer transition-all hover:-translate-y-1 hover:shadow-md ${transferStatusFilter === 'all' ? 'ring-2 ring-zinc-900 border-transparent' : ''}`}>
                  <div className="flex justify-between items-start">
                    <span className="text-[11px] font-extrabold text-zinc-500">Tổng</span>
                    <ClipboardList className="w-4 h-4 text-zinc-400" />
                  </div>
                  <div className="mt-2">
                    <h3 className="text-3xl font-black text-zinc-900 leading-none">{transfers.length}</h3>
                    <p className="text-[10px] text-zinc-400 mt-1.5 font-bold">Lượt luân chuyển</p>
                  </div>
                </div>

                <div id="stat-transfer-pending" onClick={() => { setTransferStatusFilter('pending'); document.getElementById('transfer-table')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} className={`rounded-none border border-zinc-200 bg-white p-4 shadow-sm flex flex-col justify-between cursor-pointer transition-all hover:-translate-y-1 hover:shadow-md ${transferStatusFilter === 'pending' ? 'ring-2 ring-amber-500 border-transparent' : ''}`}>
                  <div className="flex justify-between items-start">
                    <span className="text-[11px] font-extrabold text-amber-600">Chờ duyệt</span>
                    <Clock className="w-4 h-4 text-amber-500 animate-pulse" />
                  </div>
                  <div className="mt-2">
                    <h3 className="text-3xl font-black text-amber-600 leading-none">{transfers.filter(t => t.status === 'pending').length}</h3>
                    <p className="text-[10px] text-zinc-400 mt-1.5 font-bold">Yêu cầu mới</p>
                  </div>
                </div>

                <div id="stat-transfer-approved" onClick={() => { setTransferStatusFilter('approved'); document.getElementById('transfer-table')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} className={`rounded-none border border-zinc-200 bg-white p-4 shadow-sm flex flex-col justify-between cursor-pointer transition-all hover:-translate-y-1 hover:shadow-md ${transferStatusFilter === 'approved' ? 'ring-2 ring-blue-500 border-transparent' : ''}`}>
                  <div className="flex justify-between items-start">
                    <span className="text-[11px] font-extrabold text-tmmc-light">Đã duyệt</span>
                    <CheckCircle2 className="w-4 h-4 text-tmmc-light" />
                  </div>
                  <div className="mt-2">
                    <h3 className="text-3xl font-black text-tmmc-light leading-none">{transfers.filter(t => t.status === 'approved').length}</h3>
                    <p className="text-[10px] text-zinc-400 mt-1.5 font-bold">Chờ luân chuyển</p>
                  </div>
                </div>

                <div id="stat-transfer-transferring" onClick={() => { setTransferStatusFilter('transferring'); document.getElementById('transfer-table')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} className={`rounded-none border border-zinc-200 bg-white p-4 shadow-sm flex flex-col justify-between cursor-pointer transition-all hover:-translate-y-1 hover:shadow-md ${transferStatusFilter === 'transferring' ? 'ring-2 ring-sky-500 border-transparent' : ''}`}>
                  <div className="flex justify-between items-start">
                    <span className="text-[11px] font-extrabold text-sky-600">Đang chuyển</span>
                    <ArrowLeftRight className="w-4 h-4 text-sky-500" />
                  </div>
                  <div className="mt-2">
                    <h3 className="text-3xl font-black text-sky-600 leading-none">{transfers.filter(t => t.status === 'transferring').length}</h3>
                    <p className="text-[10px] text-zinc-400 mt-1.5 font-bold">Đang đi đường</p>
                  </div>
                </div>

                <div id="stat-transfer-delivered" onClick={() => { setTransferStatusFilter('delivered'); document.getElementById('transfer-table')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} className={`rounded-none border border-zinc-200 bg-white p-4 shadow-sm flex flex-col justify-between cursor-pointer transition-all hover:-translate-y-1 hover:shadow-md ${transferStatusFilter === 'delivered' ? 'ring-2 ring-indigo-500 border-transparent' : ''}`}>
                  <div className="flex justify-between items-start">
                    <span className="text-[11px] font-extrabold text-tmmc-light">Đã bàn giao</span>
                    <Boxes className="w-4 h-4 text-tmmc-light" />
                  </div>
                  <div className="mt-2">
                    <h3 className="text-3xl font-black text-tmmc-light leading-none">{transfers.filter(t => t.status === 'delivered').length}</h3>
                    <p className="text-[10px] text-zinc-400 mt-1.5 font-bold">Tại nơi nhận</p>
                  </div>
                </div>

                <div id="stat-transfer-completed" onClick={() => { setTransferStatusFilter('completed'); document.getElementById('transfer-table')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} className={`rounded-none border border-zinc-200 bg-white p-4 shadow-sm flex flex-col justify-between cursor-pointer transition-all hover:-translate-y-1 hover:shadow-md ${transferStatusFilter === 'completed' ? 'ring-2 ring-emerald-500 border-transparent' : ''}`}>
                  <div className="flex justify-between items-start">
                    <span className="text-[11px] font-extrabold text-emerald-600">Hoàn thành</span>
                    <Check className="w-4 h-4 text-emerald-500" />
                  </div>
                  <div className="mt-2">
                    <h3 className="text-3xl font-black text-emerald-600 leading-none">{transfers.filter(t => t.status === 'completed').length}</h3>
                    <p className="text-[10px] text-zinc-400 mt-1.5 font-bold">Nghiệm thu</p>
                  </div>
                </div>
              </div>

              {/* Filter / Action Bar */}
              <div className="bg-white p-3 rounded-none border border-zinc-200 shadow-sm flex flex-col md:flex-row items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                  {/* Search box */}
                  <div className="relative flex-1 md:w-80">
                    <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-zinc-400" />
                    <input
                      type="text"
                      placeholder="Tìm kiếm mã yêu cầu, thiết bị, lý do..."
                      value={transferSearchTerm}
                      onChange={(e) => setTransferSearchTerm(e.target.value)}
                      className="w-full pl-9 pr-4 py-1.5 bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 focus:bg-white rounded-none text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-zinc-950 transition-all"
                    />
                  </div>

                  {/* Status Dropdown */}
                  <select
                    value={transferStatusFilter}
                    onChange={(e) => setTransferStatusFilter(e.target.value)}
                    className="px-3 py-1.5 bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 focus:bg-white rounded-none text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-zinc-950 transition-all cursor-pointer"
                  >
                    <option value="all">Trạng thái (Tất cả)</option>
                    <option value="pending">Chờ duyệt</option>
                    <option value="approved">Đã duyệt</option>
                    <option value="transferring">Đang luân chuyển</option>
                    <option value="delivered">Đã bàn giao</option>
                    <option value="completed">Hoàn thành</option>
                  </select>

                  {/* Date fields */}
                  <div className="flex items-center gap-1.5">
                    <div className="flex items-center gap-1 bg-zinc-50 border border-zinc-200 rounded-none px-2 py-1 hover:bg-zinc-100 focus-within:bg-white focus-within:ring-1 focus-within:ring-zinc-950 transition-all">
                      <span className="text-[10px] font-bold text-zinc-400 uppercase">Từ</span>
                      <input
                        type="date"
                        value={transferFromDate}
                        onChange={(e) => setTransferFromDate(e.target.value)}
                        className="bg-transparent border-none text-[11px] font-semibold focus:outline-none w-28 text-center cursor-pointer"
                      />
                    </div>
                    <span className="text-zinc-400 text-xs">-</span>
                    <div className="flex items-center gap-1 bg-zinc-50 border border-zinc-200 rounded-none px-2 py-1 hover:bg-zinc-100 focus-within:bg-white focus-within:ring-1 focus-within:ring-zinc-950 transition-all">
                      <span className="text-[10px] font-bold text-zinc-400 uppercase">Đến</span>
                      <input
                        type="date"
                        value={transferToDate}
                        onChange={(e) => setTransferToDate(e.target.value)}
                        className="bg-transparent border-none text-[11px] font-semibold focus:outline-none w-28 text-center cursor-pointer"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 w-full md:w-auto justify-end">
                  {/* View mode buttons */}
                  <div className="flex items-center bg-zinc-100 p-0.5 rounded-none border border-zinc-200">
                    <button
                      onClick={() => setTransferViewMode('table')}
                      className={`px-3 py-1 text-xs font-semibold rounded-none flex items-center gap-1 transition-all cursor-pointer ${transferViewMode === 'table' ? 'bg-white text-zinc-950 shadow-xs' : 'text-zinc-500 hover:text-zinc-950'}`}
                    >
                      <ClipboardList className="w-3 h-3" />
                      <span>Bảng</span>
                    </button>
                    <button
                      onClick={() => setTransferViewMode('kanban')}
                      className={`px-3 py-1 text-xs font-semibold rounded-none flex items-center gap-1 transition-all cursor-pointer ${transferViewMode === 'kanban' ? 'bg-white text-zinc-950 shadow-xs' : 'text-zinc-500 hover:text-zinc-950'}`}
                    >
                      <Boxes className="w-3 h-3" />
                      <span>Kanban</span>
                    </button>
                  </div>

                  {canModify && (
                    <button
                      onClick={() => setShowCreateTransferModal(true)}
                      className="flex items-center gap-1.5 px-4 py-1.5 bg-[#2B6D7D] hover:bg-[#20515D] text-white rounded-none text-xs font-bold transition-all shadow-xs cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Tạo yêu cầu mới</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Tab options (Nội bộ, Bên ngoài, Thanh lý) */}
              <div className="flex border-b border-zinc-200 pb-px">
                <button
                  onClick={() => setTransferTypeTab('internal')}
                  className={`px-6 py-2.5 text-xs font-bold border-b-2 transition-all flex items-center gap-1.5 cursor-pointer ${transferTypeTab === 'internal' ? 'border-zinc-950 text-zinc-950' : 'border-transparent text-zinc-400 hover:text-zinc-600'}`}
                >
                  <span>Nội bộ</span>
                  <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-full transition-all ${transferTypeTab === 'internal' ? 'bg-[#2B6D7D]/10 text-[#2B6D7D]' : 'bg-zinc-100 text-zinc-500'}`}>
                    {transfers.filter(t => t.transferType === 'internal').length}
                  </span>
                </button>
                <button
                  onClick={() => setTransferTypeTab('external')}
                  className={`px-6 py-2.5 text-xs font-bold border-b-2 transition-all flex items-center gap-1.5 cursor-pointer ${transferTypeTab === 'external' ? 'border-zinc-950 text-zinc-950' : 'border-transparent text-zinc-400 hover:text-zinc-600'}`}
                >
                  <span>Bên ngoài</span>
                  <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-full transition-all ${transferTypeTab === 'external' ? 'bg-amber-100 text-amber-800' : 'bg-zinc-100 text-zinc-500'}`}>
                    {transfers.filter(t => t.transferType === 'external').length}
                  </span>
                </button>
                <button
                  onClick={() => setTransferTypeTab('disposal')}
                  className={`px-6 py-2.5 text-xs font-bold border-b-2 transition-all flex items-center gap-1.5 cursor-pointer ${transferTypeTab === 'disposal' ? 'border-zinc-950 text-zinc-950' : 'border-transparent text-zinc-400 hover:text-zinc-600'}`}
                >
                  <span>Thanh lý</span>
                  <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-full transition-all ${transferTypeTab === 'disposal' ? 'bg-rose-100 text-rose-800' : 'bg-zinc-100 text-zinc-500'}`}>
                    {transfers.filter(t => t.transferType === 'disposal').length}
                  </span>
                </button>
              </div>

              {/* View Content */}
              <div id="transfer-table" className="scroll-mt-24">
              {transferViewMode === 'table' ? (
                <div className="bg-white rounded-none border border-zinc-200 shadow-sm overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-zinc-50 border-b border-zinc-200 text-[10px] font-extrabold text-zinc-400 uppercase tracking-widest">
                          <th className="px-6 py-4">Thiết bị</th>
                          <th className="px-6 py-4">Lý do</th>
                          <th className="px-6 py-4">Ngày tạo</th>
                          <th className="px-6 py-4">Luân chuyển</th>
                          <th className="px-6 py-4">Liên hệ</th>
                          <th className="px-6 py-4">Hoàn trả</th>
                          <th className="px-6 py-4">Trạng thái</th>
                          <th className="px-6 py-4 text-center">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-150 text-xs font-medium text-zinc-700">
                        {transfers
                          .filter(t => t.transferType === transferTypeTab)
                          .filter(t => {
                            if (transferStatusFilter !== 'all' && t.status !== transferStatusFilter) return false;

                            // Date range filter
                            if (transferFromDate && t.createdAt) {
                              try {
                                const createdDateStr = t.createdAt.split(' ')[0]; // dd/MM/yyyy
                                const [day, month, year] = createdDateStr.split('/');
                                const createdDate = new Date(`${year}-${month}-${day}`);
                                const fromDate = new Date(transferFromDate);
                                if (createdDate < fromDate) return false;
                              } catch (e) {
                                console.error("Error parsing date:", e);
                              }
                            }
                            if (transferToDate && t.createdAt) {
                              try {
                                const createdDateStr = t.createdAt.split(' ')[0]; // dd/MM/yyyy
                                const [day, month, year] = createdDateStr.split('/');
                                const createdDate = new Date(`${year}-${month}-${day}`);
                                const toDate = new Date(transferToDate);
                                if (createdDate > toDate) return false;
                              } catch (e) {
                                console.error("Error parsing date:", e);
                              }
                            }

                            const search = transferSearchTerm.toLowerCase();
                            return (
                              t.deviceName.toLowerCase().includes(search) ||
                              t.deviceCode.toLowerCase().includes(search) ||
                              t.reason.toLowerCase().includes(search) ||
                              t.toDeptName.toLowerCase().includes(search)
                            );
                          })
                          .map((t) => (
                            <tr key={t.id} className="hover:bg-zinc-50/50 transition-colors">
                              <td className="px-6 py-4">
                                <div className="font-extrabold text-zinc-900">{t.deviceName}</div>
                                <div className="text-[10px] text-zinc-400 font-bold mt-0.5">{t.deviceCode}</div>
                                <div className="text-[10px] text-zinc-500 font-bold mt-1 bg-zinc-50 px-2 py-0.5 rounded-none inline-block border border-zinc-150">
                                  Khoa/phòng: <span className="text-zinc-800">{t.fromDeptName}</span>
                                </div>
                              </td>
                              <td className="px-6 py-4 max-w-xs truncate text-zinc-600 font-semibold">{t.reason}</td>
                              <td className="px-6 py-4 whitespace-nowrap text-zinc-500 font-mono font-semibold">{t.createdAt}</td>
                              <td className="px-6 py-4 text-zinc-950 font-bold">{t.toDeptName}</td>
                              <td className="px-6 py-4 whitespace-nowrap text-zinc-500 font-bold">{t.contactPerson || '—'}</td>
                              <td className="px-6 py-4 whitespace-nowrap font-bold font-mono text-zinc-800">{t.returnDate || '—'}</td>
                              <td className="px-6 py-4 whitespace-nowrap">
                                {t.status === 'pending' ? (
                                  <span className="px-2.5 py-1 bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-black rounded-full uppercase tracking-wider">CHỜ DUYỆT</span>
                                ) : t.status === 'approved' ? (
                                  <span className="px-2.5 py-1 bg-tmmc-light/10 border border-tmmc-light/20 text-tmmc-dark text-[10px] font-black rounded-full uppercase tracking-wider">ĐÃ DUYỆT</span>
                                ) : t.status === 'transferring' ? (
                                  <span className="px-2.5 py-1 bg-cyan-50 border border-cyan-200 text-cyan-700 text-[10px] font-black rounded-full uppercase tracking-wider">ĐANG CHUYỂN</span>
                                ) : t.status === 'delivered' ? (
                                  <span className="px-2.5 py-1 bg-purple-50 border border-purple-200 text-purple-700 text-[10px] font-black rounded-full uppercase tracking-wider">ĐÃ BÀN GIAO</span>
                                ) : (
                                  <span className="px-2.5 py-1 bg-teal-50 border border-teal-200 text-teal-700 text-[10px] font-black rounded-full uppercase tracking-wider">HOÀN THÀNH</span>
                                )}
                              </td>
                              <td className="px-6 py-4 text-center whitespace-nowrap">
                                <div className="flex items-center justify-center gap-1.5">
                                  {/* Hành động chuyển trạng thái */}
                                  {canModify && t.status === 'pending' && (
                                    <button onClick={() => handleUpdateTransferStatus(t.id!, 'approved')} className="p-1.5 bg-tmmc-light/10 text-tmmc-light border border-tmmc-light/20 hover:bg-tmmc-dark hover:text-white rounded-none transition-all" title="Duyệt">
                                      <Check className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                  {canModify && t.status === 'approved' && (
                                    <button onClick={() => handleUpdateTransferStatus(t.id!, 'transferring')} className="p-1.5 bg-cyan-50 text-cyan-600 border border-cyan-200 hover:bg-cyan-600 hover:text-white rounded-none transition-all" title="Bắt đầu chuyển">
                                      <Truck className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                  {canModify && t.status === 'transferring' && (
                                    <button onClick={() => handleUpdateTransferStatus(t.id!, 'delivered')} className="p-1.5 bg-purple-50 text-purple-600 border border-purple-200 hover:bg-purple-600 hover:text-white rounded-none transition-all" title="Xác nhận bàn giao">
                                      <PackageCheck className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                  {canModify && t.status === 'delivered' && (
                                    <button onClick={() => handleCompleteTransfer(t.id!)} className="p-1.5 bg-teal-50 text-teal-600 border border-teal-200 hover:bg-teal-600 hover:text-white rounded-none transition-all" title="Nghiệm thu / Hoàn thành">
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}

                                  <div className="w-px h-4 bg-zinc-200 mx-1"></div>

                                  <button onClick={() => { setViewingTransfer(t); setShowTransferDetailModal(true); }} className="p-1.5 bg-white border border-none text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900 rounded-none shadow-sm transition-all cursor-pointer" title="Xem chi tiết">
                                    <Eye className="w-3.5 h-3.5" />
                                  </button>
                                  {canModify && (
                                    <button onClick={() => { setEditingTransfer(t); setShowTransferEditModal(true); }} className="p-1.5 bg-white border border-none text-zinc-600 hover:bg-tmmc-light/10 hover:text-tmmc-dark rounded-none shadow-sm transition-all cursor-pointer" title="Sửa">
                                      <Edit3 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                  {canModify && (
                                    <button onClick={() => setTransferToDelete(t)} className="p-1.5 bg-white border border-none text-zinc-400 hover:bg-red-50 hover:text-red-600 rounded-none shadow-sm transition-all cursor-pointer" title="Xóa">
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        {transfers.filter(t => t.transferType === transferTypeTab).length === 0 && (
                          <tr>
                            <td colSpan={8} className="py-12 text-center text-zinc-400 font-bold uppercase tracking-widest text-[10px]">
                              Không tìm thấy yêu cầu luân chuyển nào
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Pagination footer (from image) */}
                  <div className="p-4 bg-zinc-50 border-t border-zinc-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-500 font-bold font-mono">
                    <div>
                      Hiển thị <span className="text-zinc-900">{transfers.filter(t => t.transferType === transferTypeTab).length}</span> trên <span className="text-zinc-900">{transfers.filter(t => t.transferType === transferTypeTab).length}</span> yêu cầu.
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-1.5">
                        <span>Số dòng</span>
                        <select className="bg-white border border-zinc-200 px-2 py-1 rounded-none text-xs">
                          <option>20</option>
                          <option>50</option>
                        </select>
                      </div>
                      <div className="flex items-center gap-2">
                        <span>Trang 1/1</span>
                        <input type="number" defaultValue={1} className="w-10 text-center bg-white border border-zinc-200 px-1 py-1 rounded-none text-xs font-mono" />
                      </div>
                      <div className="flex items-center gap-1">
                        <button className="p-1 bg-white border border-none rounded-none text-zinc-400 cursor-not-allowed">«</button>
                        <button className="p-1 bg-white border border-none rounded-none text-zinc-400 cursor-not-allowed">‹</button>
                        <button className="p-1 bg-white border border-none rounded-none text-zinc-400 cursor-not-allowed">›</button>
                        <button className="p-1 bg-white border border-none rounded-none text-zinc-400 cursor-not-allowed">»</button>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                /* Kanban View (beautiful adaptive bento layout) */
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {/* Column 1: Active Transfers */}
                  <div className="bg-zinc-50 p-4 rounded-none border border-zinc-200 space-y-4">
                    <div className="flex items-center justify-between border-b border-zinc-200 pb-2">
                      <h4 className="text-xs font-black text-amber-700 uppercase tracking-widest flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-amber-500" />
                        <span>Đang luân chuyển / Đã bàn giao</span>
                      </h4>
                      <span className="bg-amber-100 text-amber-800 text-[10px] font-black px-2 py-0.5 rounded-full">
                        {transfers.filter(t => t.transferType === transferTypeTab && t.status !== 'completed').length}
                      </span>
                    </div>
                    <div className="space-y-3">
                      {transfers
                        .filter(t => t.transferType === transferTypeTab && t.status !== 'completed')
                        .map(t => (
                          <div key={t.id} className="bg-white p-4 rounded-none border border-zinc-150 shadow-xs hover:shadow-md transition-all space-y-3">
                            <div>
                              <h5 className="font-extrabold text-zinc-900">{t.deviceName}</h5>
                              <p className="text-[10px] text-zinc-400 font-bold">{t.deviceCode}</p>
                            </div>
                            <div className="space-y-1 text-[11px] font-semibold text-zinc-600">
                              <div>Lý do: <span className="text-zinc-800">{t.reason}</span></div>
                              <div>Người nhận: <span className="text-zinc-800">{t.toDeptName}</span></div>
                              <div>Liên hệ: <span className="text-zinc-800">{t.contactPerson || '—'}</span></div>
                              <div>Hạn hoàn trả: <span className="text-zinc-800">{t.returnDate || '—'}</span></div>
                            </div>
                            <div className="flex items-center justify-between border-t border-zinc-100 pt-3">
                              <span className="text-[9px] text-zinc-400 font-mono font-bold">{t.createdAt}</span>
                              {canModify && (
                                <button
                                  onClick={() => handleCompleteTransfer(t.id!)}
                                  className="px-2.5 py-1 bg-zinc-900 hover:bg-[#2B6D7D] text-white hover:text-white rounded-none text-[10px] font-black uppercase transition-all cursor-pointer"
                                >
                                  Hoàn trả
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>

                  {/* Column 2: Completed Transfers */}
                  <div className="bg-zinc-50 p-4 rounded-none border border-zinc-200 space-y-4 md:col-span-2">
                    <div className="flex items-center justify-between border-b border-zinc-200 pb-2">
                      <h4 className="text-xs font-black text-emerald-700 uppercase tracking-widest flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-500" />
                        <span>Đã nhận hoàn trả / Hoàn thành</span>
                      </h4>
                      <span className="bg-emerald-100 text-emerald-800 text-[10px] font-black px-2 py-0.5 rounded-full">
                        {transfers.filter(t => t.transferType === transferTypeTab && t.status === 'completed').length}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {transfers
                        .filter(t => t.transferType === transferTypeTab && t.status === 'completed')
                        .map(t => (
                          <div key={t.id} className="bg-white p-4 rounded-none border border-zinc-150 shadow-xs space-y-2">
                            <div>
                              <h5 className="font-extrabold text-zinc-900">{t.deviceName}</h5>
                              <p className="text-[10px] text-zinc-400 font-bold">{t.deviceCode}</p>
                            </div>
                            <div className="text-[11px] font-semibold text-zinc-600 space-y-1">
                              <div>Lý do: <span className="text-zinc-800">{t.reason}</span></div>
                              <div>Người nhận: <span className="text-zinc-800">{t.toDeptName}</span></div>
                              <div>Ngày hoàn trả: <span className="text-zinc-800">{t.returnDate}</span></div>
                            </div>
                            <div className="text-[9px] text-zinc-400 font-mono font-bold pt-2 border-t border-zinc-50">
                              Tạo: {t.createdAt}
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                </div>
              )}
              </div>
            </div>
          )}

          {/* ======================= TAB 3: NHẬP KHO TBYT ======================= */}
          {activeSubTab === 'import' && canModify && (
            <div className="space-y-6">

              {/* Toggle Manual Form vs Bulk Import */}
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center bg-zinc-50 p-4 rounded-none border border-zinc-200 gap-4">
                <div>
                  <h3 className="text-xs font-black text-zinc-900 uppercase tracking-widest">Phương thức Nhập kho TBYT</h3>
                  <p className="text-[11px] text-zinc-400 font-bold mt-0.5">Chọn khai báo lẻ thủ công hoặc nhập hàng loạt từ tệp Excel / CSV</p>
                </div>
                <div className="flex bg-zinc-200 p-1 rounded-none self-stretch sm:self-auto">
                  <button
                    onClick={() => setIsBulkImport(false)}
                    className={`flex-1 sm:flex-none px-4 py-1.5 text-xs font-bold rounded-none transition-all cursor-pointer ${!isBulkImport ? 'bg-white text-zinc-950 shadow-xs' : 'text-zinc-500 hover:text-zinc-950'}`}
                  >
                    Khai báo thủ công
                  </button>
                  <button
                    onClick={() => setIsBulkImport(true)}
                    className={`flex-1 sm:flex-none px-4 py-1.5 text-xs font-bold rounded-none transition-all cursor-pointer ${isBulkImport ? 'bg-white text-zinc-950 shadow-xs' : 'text-zinc-500 hover:text-zinc-950'}`}
                  >
                    Nhập từ tệp Excel/CSV
                  </button>
                </div>
              </div>

              {isBulkImport ? (
                <div className="space-y-6">
                  <Card title="Nhập danh sách Thiết bị Y tế hàng loạt từ tệp Excel hoặc CSV">
                    <div className="space-y-6">
                      <div className="bg-zinc-50 p-6 rounded-none border border-zinc-200 space-y-4">
                        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                          <div>
                            <h4 className="text-xs font-black text-zinc-900 uppercase tracking-wider">Tải tệp mẫu chuẩn</h4>
                            <p className="text-xs text-zinc-500 mt-1">Sử dụng tệp mẫu Excel có định dạng chuẩn SGH để nhập kho nhanh chóng.</p>
                          </div>
                          <button
                            type="button"
                            onClick={downloadExcelTemplate}
                            className="px-4 py-2 bg-zinc-950 hover:bg-zinc-850 text-white rounded-none text-xs font-bold transition-all flex items-center gap-2 cursor-pointer shadow-xs"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>Tải tệp mẫu Excel (.xlsx)</span>
                          </button>
                        </div>
                      </div>

                      {/* File Drag and Drop / Input Upload Area */}
                      <div className="border-2 border-dashed border-zinc-200 hover:border-zinc-300 rounded-none p-8 text-center relative transition-colors bg-white">
                        <input
                          type="file"
                          accept=".xlsx, .xls, .csv"
                          onChange={handleExcelUpload}
                          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                        />
                        <div className="space-y-3">
                          <div className="w-12 h-12 bg-zinc-50 rounded-full flex items-center justify-center mx-auto border border-zinc-100">
                            <Upload className="w-6 h-6 text-zinc-400" />
                          </div>
                          <div>
                            <p className="text-sm font-bold text-zinc-800">Kéo thả tệp dữ liệu vào đây hoặc click để chọn tệp</p>
                            <p className="text-xs text-zinc-400 mt-1 font-semibold">Chấp nhận tệp định dạng .xlsx, .xls hoặc .csv</p>
                          </div>
                        </div>
                      </div>

                      {/* Preview section if rows are parsed */}
                      {bulkDevices.length > 0 && (
                        <div className="space-y-4">
                          <div className="flex justify-between items-center bg-emerald-50 border border-emerald-150 p-4 rounded-none">
                            <div>
                              <h4 className="text-sm font-black text-emerald-800">Đã đọc dữ liệu thành công!</h4>
                              <p className="text-xs text-emerald-600 mt-0.5">Tìm thấy <span className="font-bold">{bulkDevices.length}</span> thiết bị y tế hợp lệ sẵn sàng nhập kho.</p>
                            </div>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => setBulkDevices([])}
                                className="px-4 py-2 bg-white border border-zinc-200 hover:bg-zinc-50 text-zinc-700 rounded-none text-xs font-bold transition-all cursor-pointer"
                              >
                                Hủy bỏ
                              </button>
                              <button
                                type="button"
                                disabled={bulkImporting}
                                onClick={handleExecuteBulkImport}
                                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-none text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer shadow-sm disabled:opacity-50"
                              >
                                {bulkImporting ? (
                                  <>
                                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                    <span>Đang nhập ({bulkImportProgress}%)</span>
                                  </>
                                ) : (
                                  <>
                                    <Check className="w-3.5 h-3.5" />
                                    <span>Xác nhận Nhập kho loạt ({bulkDevices.length}) thiết bị</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </div>

                          {/* Preview Grid/Table */}
                          <div className="border border-zinc-200 rounded-none overflow-hidden bg-white max-h-96 overflow-y-auto">
                            <table className="w-full text-left border-collapse">
                              <thead className="bg-zinc-50 border-b border-zinc-200 sticky top-0">
                                <tr>
                                  <th className="px-4 py-3 text-[10px] font-black uppercase text-zinc-400 tracking-wider">Mã / Sê-ri</th>
                                  <th className="px-4 py-3 text-[10px] font-black uppercase text-zinc-400 tracking-wider">Tên thiết bị y tế</th>
                                  <th className="px-4 py-3 text-[10px] font-black uppercase text-zinc-400 tracking-wider">Model / Hãng</th>
                                  <th className="px-4 py-3 text-[10px] font-black uppercase text-zinc-400 tracking-wider">Khoa Phòng / Vị trí</th>
                                  <th className="px-4 py-3 text-[10px] font-black uppercase text-zinc-400 tracking-wider text-right">Đơn giá (VND)</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-zinc-150">
                                {bulkDevices.slice(0, 10).map((dev, idx) => (
                                  <tr key={idx} className="hover:bg-zinc-50 text-xs font-semibold text-zinc-700">
                                    <td className="px-4 py-3">
                                      <div className="font-bold text-zinc-900">{dev.code}</div>
                                      <div className="text-[10px] text-zinc-400 font-mono">SN: {dev.serialNumber}</div>
                                    </td>
                                    <td className="px-4 py-3 font-extrabold text-zinc-800">{dev.name}</td>
                                    <td className="px-4 py-3">
                                      <div>{dev.model}</div>
                                      <div className="text-[10px] text-zinc-400">{dev.manufacturer} {dev.origin ? `(${dev.origin})` : ''}</div>
                                    </td>
                                    <td className="px-4 py-3">
                                      <div className="text-zinc-600">{dev.departmentName}</div>
                                      <div className="text-[10px] text-zinc-400">{dev.installationLocation}</div>
                                    </td>
                                    <td className="px-4 py-3 text-right font-mono font-bold text-zinc-900">
                                      {dev.cost.toLocaleString()}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                            {bulkDevices.length > 10 && (
                              <div className="bg-zinc-50 p-3 text-center border-t border-zinc-200 text-xs font-bold text-zinc-500">
                                ... và {bulkDevices.length - 10} thiết bị khác đang chờ nhập.
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Logging logs */}
                      {bulkImportLogs.length > 0 && (
                        <div className="space-y-2">
                          <h4 className="text-xs font-black text-zinc-800 uppercase tracking-widest">Nhật ký kết quả nhập kho</h4>
                          <div className="bg-zinc-900 text-zinc-100 p-4 rounded-none font-mono text-[11px] space-y-1 max-h-48 overflow-y-auto">
                            {bulkImportLogs.map((log, idx) => (
                              <div key={idx} className={log.startsWith('✅') ? 'text-emerald-400' : log.startsWith('⚠️') ? 'text-amber-400' : 'text-rose-400'}>
                                {log}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </Card>
                </div>
              ) : (
                <Card title="Khai báo Đăng ký Tài sản Thiết bị Y tế mới (Đầy đủ Trường dữ liệu SGH)">
                <form onSubmit={handleImportDevice} className="space-y-8">
                  
                  {/* SECTION 1: CORE FIELDS */}
                  <div className="space-y-4">
                    <h4 className="text-xs font-black text-zinc-800 uppercase tracking-widest border-b border-zinc-150 pb-2">1. Thông tin Nhận diện & Hành chính</h4>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                      <div className="md:col-span-1">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block mb-2">Ảnh thiết bị y tế</label>
                        <div className="border border-dashed border-zinc-200 hover:border-zinc-400 rounded-none p-4 text-center cursor-pointer transition-colors relative h-36 flex flex-col items-center justify-center bg-zinc-50">
                          <input 
                            type="file" 
                            accept="image/*"
                            className="absolute inset-0 opacity-0 cursor-pointer"
                            onChange={handleImageFileChange}
                          />
                          {imageFileBase64 ? (
                            <img src={imageFileBase64} alt="Preview" className="w-full h-full object-contain rounded" />
                          ) : (
                            <div className="space-y-1">
                              <Upload className="w-5 h-5 text-zinc-400 mx-auto" />
                              <p className="text-[9px] text-zinc-500 font-bold">Kéo thả hoặc click</p>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="md:col-span-3 space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div className="space-y-1.5 col-span-1">
                            <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Tên thiết bị y tế</label>
                            <div className="flex flex-col gap-1.5">
                              <SearchableSelect
                                options={[
                                  { label: "-- Chọn tên thiết bị mẫu --", value: "" },
                                  ...uniqueStandardNames.filter(n => n.categoryId === importForm.categoryId).map(n => ({
                                    label: n.name,
                                    value: n.name
                                  })),
                                  { label: "✍️ Nhập tên khác (Tùy chọn)...", value: "custom_type" }
                                ]}
                                value={uniqueStandardNames.some(n => n.name === importForm.name && n.categoryId === importForm.categoryId) ? importForm.name : (importForm.name ? 'custom_type' : '')}
                                onChange={(val) => {
                                  if (val === 'custom_type') {
                                    setImportForm(prev => ({ ...prev, name: '' }));
                                  } else {
                                    setImportForm(prev => ({ ...prev, name: val }));
                                  }
                                }}
                                placeholder="Chọn hoặc gõ tìm kiếm..."
                                inputClassName="text-xs font-semibold py-2"
                              />
                              
                              {/* Show custom text input if 'custom_type' or not found in standard names */}
                              {(!uniqueStandardNames.some(n => n.name === importForm.name && n.categoryId === importForm.categoryId) || importForm.name === '') && (
                                <input
                                  type="text"
                                  placeholder="Ví dụ: Nồi hấp tiệt trùng SA600A"
                                  value={importForm.name}
                                  onChange={(e) => setImportForm(prev => ({ ...prev, name: e.target.value }))}
                                  className="w-full px-3 py-1.5 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-semibold focus:outline-none focus:border-zinc-950"
                                  required
                                />
                              )}
                            </div>
                          </div>
                          <Input 
                            label="Tên Bệnh viện sở hữu" 
                            placeholder="Ví dụ: SGH"
                            value={importForm.hospitalName}
                            onChange={(e) => setImportForm(prev => ({ ...prev, hospitalName: e.target.value }))}
                          />
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Danh mục phân loại TBYT</label>
                            <select 
                              className="w-full px-3 py-2 rounded-none border border-zinc-200 bg-white text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-zinc-950"
                              value={importForm.categoryId}
                              onChange={(e) => {
                                const catId = e.target.value;
                                const catName = deviceCategories.find(c => c.id === catId)?.name || '';
                                setImportForm(prev => ({ ...prev, categoryId: catId, categoryName: catName }));
                              }}
                            >
                              {deviceCategories.map(c => (
                                <option key={c.id} value={c.id}>{c.name}</option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                          <Input 
                            label="Model máy" 
                            placeholder="Ví dụ: SA600A"
                            value={importForm.model}
                            onChange={(e) => setImportForm(prev => ({ ...prev, model: e.target.value }))}
                            required
                          />
                          <Input 
                            label="Số Serial" 
                            placeholder="Ví dụ: 110613015-001"
                            value={importForm.serialNumber}
                            onChange={(e) => setImportForm(prev => ({ ...prev, serialNumber: e.target.value }))}
                            required
                          />
                          <Input 
                            label="Hãng sản xuất" 
                            placeholder="Ví dụ: Sturdy"
                            value={importForm.manufacturer}
                            onChange={(e) => setImportForm(prev => ({ ...prev, manufacturer: e.target.value }))}
                          />
                          <Input 
                            label="Nước sản xuất / Xuất xứ" 
                            placeholder="Ví dụ: Đài Loan"
                            value={importForm.origin}
                            onChange={(e) => setImportForm(prev => ({ ...prev, origin: e.target.value }))}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                      <Input 
                        label="Năm sản xuất" 
                        placeholder="Ví dụ: 2011"
                        value={importForm.yearManufacture}
                        onChange={(e) => setImportForm(prev => ({ ...prev, yearManufacture: e.target.value }))}
                      />
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Nhà cung cấp / Đơn vị phân phối</label>
                        <select 
                          className="w-full px-3 py-2 rounded-none border border-zinc-200 bg-white text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-zinc-950"
                          value={importForm.supplier}
                          onChange={(e) => setImportForm(prev => ({ ...prev, supplier: e.target.value }))}
                        >
                          <option value="">-- Chọn Nhà cung cấp --</option>
                          <option value="GE Healthcare Vietnam">GE Healthcare Vietnam</option>
                          <option value="Siemens Healthineers Vietnam">Siemens Healthineers Vietnam</option>
                          <option value="Philips Healthcare Vietnam">Philips Healthcare Vietnam</option>
                          <option value="Công ty TNHH Thiết bị Y tế Sài Gòn (SGM)">Công ty TNHH Thiết bị Y tế Sài Gòn (SGM)</option>
                          <option value="Công ty Cổ phần Thiết bị Y tế Minh Tâm">Công ty Cổ phần Thiết bị Y tế Minh Tâm</option>
                          <option value="Công ty Cổ phần Thiết bị Y tế Việt Nhật (JVC)">Công ty Cổ phần Thiết bị Y tế Việt Nhật (JVC)</option>
                          {supplierStats.filter(s => s.name !== 'Chưa xác định / Khác' && !["GE Healthcare Vietnam", "Siemens Healthineers Vietnam", "Philips Healthcare Vietnam", "Công ty TNHH Thiết bị Y tế Sài Gòn (SGM)", "Công ty Cổ phần Thiết bị Y tế Minh Tâm", "Công ty Cổ phần Thiết bị Y tế Việt Nhật (JVC)"].includes(s.name)).map(s => (
                            <option key={s.name} value={s.name}>{s.name}</option>
                          ))}
                          <option value="Khác">Nhà cung cấp khác...</option>
                        </select>
                        {importForm.supplier === 'Khác' && (
                          <input
                            type="text"
                            placeholder="Nhập tên nhà cung cấp khác..."
                            className="w-full mt-1.5 px-3 py-2 rounded-none border border-zinc-200 bg-white text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-zinc-950"
                            onChange={(e) => setImportForm(prev => ({ ...prev, supplier: e.target.value }))}
                          />
                        )}
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Dạng sở hữu</label>
                        <select 
                          className="w-full px-3 py-2 rounded-none border border-zinc-200 bg-white text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-zinc-950"
                          value={importForm.ownershipType}
                          onChange={(e) => setImportForm(prev => ({ ...prev, ownershipType: e.target.value }))}
                        >
                          <option value="Sở hữu/ Owned">Sở hữu/ Owned</option>
                          <option value="Được tặng/ Donated">Được tặng/ Donated</option>
                          <option value="Máy đặt/ Placed">Máy đặt/ Placed</option>
                          <option value="Khác/ Others">Khác/ Others</option>
                        </select>
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Mức độ quan trọng</label>
                        <select 
                          className="w-full px-3 py-2 rounded-none border border-zinc-200 bg-white text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-zinc-950"
                          value={importForm.criticalityLevel}
                          onChange={(e) => setImportForm(prev => ({ ...prev, criticalityLevel: e.target.value }))}
                        >
                          <option value="Thấp/ Low">Thấp/ Low</option>
                          <option value="Trung bình/ Medium">Trung bình/ Medium</option>
                          <option value="Cao/ High">Cao/ High</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* SECTION 2: OPERATION & MAINTENANCE */}
                  <div className="space-y-4">
                    <h4 className="text-xs font-black text-zinc-800 uppercase tracking-widest border-b border-zinc-150 pb-2">2. Quản lý Vận hành, Lắp đặt & Bảo dưỡng</h4>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Nơi lắp đặt tại bệnh viện (Khoa/Phòng)</label>
                        <select 
                          className="w-full px-3 py-2 rounded-none border border-zinc-200 bg-white text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-zinc-950"
                          value={importForm.installationLocation}
                          onChange={(e) => setImportForm(prev => ({ ...prev, installationLocation: e.target.value }))}
                        >
                          <option value="">-- Chọn Khoa/Phòng lắp đặt --</option>
                          {departments.map(dept => (
                            <option key={dept.id} value={dept.name}>{dept.name}</option>
                          ))}
                        </select>
                      </div>
                      <Input 
                        label="Hệ thống kết nối liên quan" 
                        placeholder="PACS, HIS, LIS..."
                        value={importForm.connectedSystems}
                        onChange={(e) => setImportForm(prev => ({ ...prev, connectedSystems: e.target.value }))}
                      />
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Bên cung cấp dịch vụ bảo trì</label>
                        <select 
                          className="w-full px-3 py-2 rounded-none border border-zinc-200 bg-white text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-zinc-950"
                          value={importForm.serviceProvider}
                          onChange={(e) => setImportForm(prev => ({ ...prev, serviceProvider: e.target.value }))}
                        >
                          <option value="Nội bộ/ Internal">Nội bộ/ Internal</option>
                          <option value="Bên thứ 3/ 3rd Party">Bên thứ 3/ 3rd Party</option>
                          <option value="Đại diện chính hãng/ OEM">Đại diện chính hãng/ OEM</option>
                        </select>
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Tần suất bảo trì định kì</label>
                        <select 
                          className="w-full px-3 py-2 rounded-none border border-zinc-200 bg-white text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-zinc-950"
                          value={importForm.pmFrequency}
                          onChange={(e) => setImportForm(prev => ({ ...prev, pmFrequency: e.target.value }))}
                        >
                          <option value="Hàng tháng/ Monthly">Hàng tháng/ Monthly</option>
                          <option value="Hàng quý/ Quaterly">Hàng quý/ Quaterly</option>
                          <option value="Hàng nửa năm/ Semi-annually">Hàng nửa năm/ Semi-annually</option>
                          <option value="Hàng năm/ Annually">Hàng năm/ Annually</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                      <Input 
                        label="Ngày lắp đặt máy" 
                        type="date"
                        value={importForm.installationDate}
                        onChange={(e) => setImportForm(prev => ({ ...prev, installationDate: e.target.value }))}
                      />
                      <Input 
                        label="Ngày bảo trì gần nhất" 
                        type="date"
                        value={importForm.lastPmDate}
                        onChange={(e) => setImportForm(prev => ({ ...prev, lastPmDate: e.target.value }))}
                      />
                      <Input 
                        label="Ngày bảo trì tiếp theo" 
                        type="date"
                        value={importForm.nextPmDate}
                        onChange={(e) => setImportForm(prev => ({ ...prev, nextPmDate: e.target.value }))}
                      />
                      <Input 
                        label="Thời hạn bảo hành" 
                        placeholder="12 tháng hoặc ngày hết hạn..."
                        value={importForm.warrantyPeriod}
                        onChange={(e) => setImportForm(prev => ({ ...prev, warrantyPeriod: e.target.value }))}
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                      <Input 
                        label="Tình trạng hiệu chuẩn" 
                        placeholder="Hiệu chuẩn định kỳ, An toàn bức xạ..."
                        value={importForm.calibrationStatus}
                        onChange={(e) => setImportForm(prev => ({ ...prev, calibrationStatus: e.target.value }))}
                      />
                      <Input 
                        label="Hiệu suất hoạt động (Uptime %)" 
                        placeholder="Ví dụ: 99%"
                        value={importForm.uptimePercent}
                        onChange={(e) => setImportForm(prev => ({ ...prev, uptimePercent: e.target.value }))}
                      />
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Tình trạng thiết bị hiện tại</label>
                        <select 
                          className="w-full px-3 py-2 rounded-none border border-zinc-200 bg-white text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-zinc-950"
                          value={importForm.equipmentCondition}
                          onChange={(e) => setImportForm(prev => ({ ...prev, equipmentCondition: e.target.value }))}
                        >
                          <option value="Tốt/ Good">Tốt/ Good</option>
                          <option value="Khá/ Fair">Khá/ Fair</option>
                          <option value="Kém/ Poor">Kém/ Poor</option>
                        </select>
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Khuyến nghị thay thế</label>
                        <select 
                          className="w-full px-3 py-2 rounded-none border border-zinc-200 bg-white text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-zinc-950"
                          value={importForm.replacementRecommended}
                          onChange={(e) => setImportForm(prev => ({ ...prev, replacementRecommended: e.target.value }))}
                        >
                          <option value="Không/ No">Không/ No</option>
                          <option value="Có/ Yes">Có/ Yes</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* SECTION 3: FINANCE & DEPRECIATION */}
                  <div className="space-y-4">
                    <h4 className="text-xs font-black text-zinc-800 uppercase tracking-widest border-b border-zinc-150 pb-2">3. Sổ tài sản, Kế toán & Khấu hao</h4>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                      <Input 
                        label="Ngày mua thiết bị" 
                        type="date"
                        value={importForm.purchaseDate}
                        onChange={(e) => setImportForm(prev => ({ ...prev, purchaseDate: e.target.value }))}
                      />
                      <Input 
                        label="Nguyên giá máy khi mua (VND)" 
                        type="number"
                        placeholder="VND"
                        value={importForm.cost}
                        onChange={(e) => setImportForm(prev => ({ ...prev, cost: e.target.value }))}
                        required
                      />
                      <Input 
                        label="Thời hạn khấu hao (Tháng)" 
                        type="number"
                        placeholder="Ví dụ: 60"
                        value={importForm.usefulLifeMonths}
                        onChange={(e) => setImportForm(prev => ({ ...prev, usefulLifeMonths: e.target.value }))}
                      />
                      <Input 
                        label="Giá trị thu hồi thanh lý dự kiến (VND)" 
                        type="number"
                        placeholder="0"
                        value={importForm.salvageValue}
                        onChange={(e) => setImportForm(prev => ({ ...prev, salvageValue: e.target.value }))}
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                      <Input 
                        label="Ngày bắt đầu tính khấu hao" 
                        type="date"
                        value={importForm.depreciationStartDate}
                        onChange={(e) => setImportForm(prev => ({ ...prev, depreciationStartDate: e.target.value }))}
                      />
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Hợp đồng AMC/CMC</label>
                        <select 
                          className="w-full px-3 py-2 rounded-none border border-zinc-200 bg-white text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-zinc-950"
                          value={importForm.amcCoverage}
                          onChange={(e) => setImportForm(prev => ({ ...prev, amcCoverage: e.target.value }))}
                        >
                          <option value="Không/ No">Không/ No</option>
                          <option value="AMC">AMC</option>
                          <option value="CMC">CMC</option>
                        </select>
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Đơn vị cung cấp AMC/CMC</label>
                        <select 
                          className="w-full px-3 py-2 rounded-none border border-zinc-200 bg-white text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-zinc-950"
                          value={importForm.amcProvider}
                          onChange={(e) => setImportForm(prev => ({ ...prev, amcProvider: e.target.value }))}
                        >
                          <option value="">-- Chọn đơn vị AMC/CMC --</option>
                          <option value="GE Healthcare Service">GE Healthcare Service</option>
                          <option value="Siemens Healthineers Technical Team">Siemens Healthineers Technical Team</option>
                          <option value="Philips Healthcare Service">Philips Healthcare Service</option>
                          <option value="Công ty TNHH Kỹ thuật Y tế Toàn Cầu">Công ty TNHH Kỹ thuật Y tế Toàn Cầu</option>
                          {amcStats.filter(a => a.name !== 'Chưa xác định / Khác' && !["GE Healthcare Service", "Siemens Healthineers Technical Team", "Philips Healthcare Service", "Công ty TNHH Kỹ thuật Y tế Toàn Cầu"].includes(a.name)).map(a => (
                            <option key={a.name} value={a.name}>{a.name}</option>
                          ))}
                          <option value="Khác">Đơn vị AMC/CMC khác...</option>
                        </select>
                        {importForm.amcProvider === 'Khác' && (
                          <input
                            type="text"
                            placeholder="Nhập tên đơn vị AMC/CMC khác..."
                            className="w-full mt-1.5 px-3 py-2 rounded-none border border-zinc-200 bg-white text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-zinc-950"
                            onChange={(e) => setImportForm(prev => ({ ...prev, amcProvider: e.target.value }))}
                          />
                        )}
                      </div>
                      <Input 
                        label="Đơn giá hợp đồng AMC (VND)" 
                        type="number"
                        placeholder="VND"
                        value={importForm.amcValue}
                        onChange={(e) => setImportForm(prev => ({ ...prev, amcValue: e.target.value }))}
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <Input 
                        label="Thời hạn hợp đồng AMC/CMC (Bắt đầu - Kết thúc)" 
                        placeholder="Ví dụ: 13/3/2025-13/3/2026"
                        value={importForm.amcPeriod}
                        onChange={(e) => setImportForm(prev => ({ ...prev, amcPeriod: e.target.value }))}
                      />
                      <Input 
                        label="Hồ sơ tài liệu Bảo hành / AMC (Đường dẫn Drive)" 
                        placeholder="Link liên kết thư mục tài liệu..."
                        value={importForm.warrantyDocumentsUrl}
                        onChange={(e) => setImportForm(prev => ({ ...prev, warrantyDocumentsUrl: e.target.value }))}
                      />
                      <Input 
                        label="Hướng dẫn sử dụng / Chứng nhận hiệu chỉnh (Link Drive)" 
                        placeholder="Link liên kết tài liệu hướng dẫn..."
                        value={importForm.manualsUrl}
                        onChange={(e) => setImportForm(prev => ({ ...prev, manualsUrl: e.target.value }))}
                      />
                    </div>
                  </div>

                  {/* SECTION 4: DETAILED SPECS */}
                  <div className="space-y-4">
                    <h4 className="text-xs font-black text-zinc-800 uppercase tracking-widest border-b border-zinc-150 pb-2">4. Thông số kỹ thuật chi tiết & Nhật ký phát sinh</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Textarea 
                        label="Thông số kỹ thuật chính (Cấu hình máy)" 
                        placeholder="Nhập chi tiết thông số kích thước, công suất, dải tần, nguồn điện..."
                        value={importForm.technicalSpecs}
                        onChange={(e) => setImportForm(prev => ({ ...prev, technicalSpecs: e.target.value }))}
                        rows={5}
                      />
                      <Textarea 
                        label="Ghi chú kỹ thuật khác / Nhật ký phát sinh lâm sàng" 
                        placeholder="Ví dụ: Đã thay thế bo nguồn phụ, dự phòng UPS..."
                        value={importForm.notes}
                        onChange={(e) => setImportForm(prev => ({ ...prev, notes: e.target.value }))}
                        rows={5}
                      />
                    </div>
                  </div>

                  <div className="flex justify-end pt-6 border-t border-zinc-150">
                    <Button type="submit" className="px-8 py-3 font-extrabold uppercase text-xs tracking-widest bg-zinc-950 hover:bg-zinc-800 text-white rounded-none">
                      Xác nhận nhập kho đăng ký tài sản
                    </Button>
                  </div>

                </form>
              </Card>
              )}
            </div>
          )}

          {/* ======================= TAB 8: SỬA CHỮA ======================= */}
          {activeSubTab === 'repair' && (
            <div className="space-y-6">
              
              {/* Stat Boxes Grid for Repairs */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div 
                  onClick={() => { setRepairStatusFilter('all'); document.getElementById('repair-table')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}
                  className={`rounded-none border border-zinc-200 bg-white p-4 shadow-sm flex flex-col justify-between cursor-pointer transition-all hover:-translate-y-1 hover:shadow-md ${repairStatusFilter === 'all' ? 'ring-2 ring-zinc-900 border-transparent' : ''}`}
                >
                  <div className="flex justify-between items-start">
                    <span className="text-[11px] font-extrabold text-zinc-500">Tổng</span>
                    <ClipboardList className="w-4 h-4 text-zinc-400" />
                  </div>
                  <div className="mt-2">
                    <h3 className="text-3xl font-black text-zinc-900 leading-none">{repairs.length}</h3>
                    <p className="text-[10px] text-zinc-400 mt-1.5 font-bold">Lượt sửa chữa</p>
                  </div>
                </div>
                <div 
                  onClick={() => { setRepairStatusFilter('pending'); document.getElementById('repair-table')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}
                  className={`rounded-none border border-zinc-200 bg-white p-4 shadow-sm flex flex-col justify-between cursor-pointer transition-all hover:-translate-y-1 hover:shadow-md ${repairStatusFilter === 'pending' ? 'ring-2 ring-amber-500 border-transparent' : ''}`}
                >
                  <div className="flex justify-between items-start">
                    <span className="text-[11px] font-extrabold text-amber-600">Chờ tiếp nhận</span>
                    <Clock className="w-4 h-4 text-amber-500 animate-pulse" />
                  </div>
                  <div className="mt-2">
                    <h3 className="text-3xl font-black text-amber-600 leading-none">{repairs.filter(r => r.status === 'pending').length}</h3>
                    <p className="text-[10px] text-zinc-400 mt-1.5 font-bold">Yêu cầu mới</p>
                  </div>
                </div>
                <div 
                  onClick={() => { setRepairStatusFilter('in_progress'); document.getElementById('repair-table')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}
                  className={`rounded-none border border-zinc-200 bg-white p-4 shadow-sm flex flex-col justify-between cursor-pointer transition-all hover:-translate-y-1 hover:shadow-md ${repairStatusFilter === 'in_progress' ? 'ring-2 ring-sky-500 border-transparent' : ''}`}
                >
                  <div className="flex justify-between items-start">
                    <span className="text-[11px] font-extrabold text-sky-600">Đang sửa chữa</span>
                    <Wrench className="w-4 h-4 text-sky-500" />
                  </div>
                  <div className="mt-2">
                    <h3 className="text-3xl font-black text-sky-600 leading-none">{repairs.filter(r => r.status === 'in_progress').length}</h3>
                    <p className="text-[10px] text-zinc-400 mt-1.5 font-bold">Đang xử lý</p>
                  </div>
                </div>
                <div 
                  onClick={() => { setRepairStatusFilter('completed'); document.getElementById('repair-table')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}
                  className={`rounded-none border border-zinc-200 bg-white p-4 shadow-sm flex flex-col justify-between cursor-pointer transition-all hover:-translate-y-1 hover:shadow-md ${repairStatusFilter === 'completed' ? 'ring-2 ring-emerald-500 border-transparent' : ''}`}
                >
                  <div className="flex justify-between items-start">
                    <span className="text-[11px] font-extrabold text-emerald-600">Hoàn thành</span>
                    <Check className="w-4 h-4 text-emerald-500" />
                  </div>
                  <div className="mt-2">
                    <h3 className="text-3xl font-black text-emerald-600 leading-none">{repairs.filter(r => r.status === 'completed').length}</h3>
                    <p className="text-[10px] text-zinc-400 mt-1.5 font-bold">Nghiệm thu</p>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-extrabold text-sm text-zinc-900 uppercase tracking-wider">Phiếu Tiếp nhận & Theo dõi Sửa chữa TBYT</h3>
                  <p className="text-[10px] text-zinc-400 font-bold mt-0.5">Tự động liên thông toàn viện & tiếp nhận yêu cầu từ người dùng</p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex bg-zinc-100 p-1 rounded-none">
                    <button
                      onClick={() => setRepairViewMode('table')}
                      className={`p-1.5 rounded-none transition-colors ${repairViewMode === 'table' ? 'bg-white shadow-sm text-zinc-900' : 'text-zinc-500 hover:text-zinc-700'}`}
                      title="Xem dạng bảng"
                    >
                      <ClipboardList className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setRepairViewMode('grid')}
                      className={`p-1.5 rounded-none transition-colors ${repairViewMode === 'grid' ? 'bg-white shadow-sm text-zinc-900' : 'text-zinc-500 hover:text-zinc-700'}`}
                      title="Xem dạng lưới"
                    >
                      <Boxes className="w-4 h-4" />
                    </button>
                  </div>
                  <button
                    onClick={() => setShowRepairModal(true)}
                    className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-none text-xs font-bold flex items-center gap-1.5 uppercase transition-colors"
                  >
                    <Wrench className="w-3.5 h-3.5 animate-pulse" />
                    + Gửi yêu cầu sửa chữa
                  </button>
                </div>
              </div>

              {/* Repairs List */}
              <div id="repair-table" className="scroll-mt-24">
              {repairViewMode === 'table' ? (
                <div className="bg-white border border-zinc-200 rounded-none overflow-hidden shadow-sm">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-zinc-50 border-b border-zinc-200 text-[10px] font-black text-zinc-500 uppercase tracking-widest">
                          <th className="px-4 py-3">Thiết bị</th>
                          <th className="px-4 py-3">Sự cố</th>
                          <th className="px-4 py-3">Đề xuất bởi</th>
                          <th className="px-4 py-3">Phụ trách</th>
                          <th className="px-4 py-3">Chi phí (VND)</th>
                          <th className="px-4 py-3">Trạng thái</th>
                          <th className="px-4 py-3 text-right">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-150 text-xs font-medium text-zinc-700">
                        {repairs.filter(r => repairStatusFilter === 'all' || r.status === repairStatusFilter).map((rep) => (
                          <tr key={rep.id} className="hover:bg-zinc-50/50 transition-colors">
                            <td className="px-4 py-3">
                              <div className="font-extrabold text-zinc-900">{rep.deviceName}</div>
                              <div className="text-[10px] text-zinc-400 font-bold mt-0.5">{rep.deviceCode}</div>
                              <div className="text-[10px] text-zinc-500 font-bold mt-1 bg-zinc-50 px-2 py-0.5 rounded-none inline-block border border-zinc-150">
                                Khoa: <span className="text-zinc-800">{rep.requestDepartmentName}</span>
                              </div>
                            </td>
                            <td className="px-4 py-3 max-w-xs truncate">{rep.description}</td>
                            <td className="px-4 py-3">
                              <div className="font-semibold text-zinc-900">{rep.requestedBy}</div>
                              <div className="text-[10px] text-zinc-500 font-mono mt-0.5">{rep.requestDate}</div>
                            </td>
                            <td className="px-4 py-3 font-semibold text-zinc-900">{rep.technicianName || '—'}</td>
                            <td className="px-4 py-3 font-semibold text-zinc-900 font-mono">{rep.repairCost !== undefined ? rep.repairCost.toLocaleString() : '—'}</td>
                            <td className="px-4 py-3">
                              <Badge variant={
                                rep.status === 'pending' ? 'error' :
                                rep.status === 'repairing' ? 'warning' :
                                rep.status === 'completed' ? 'success' : 'default'
                              }>
                                {rep.status === 'pending' ? 'YÊU CẦU MỚI' :
                                 rep.status === 'repairing' ? 'ĐANG SỬA' :
                                 rep.status === 'completed' ? 'HOÀN THÀNH' : 'ĐÃ HỦY'}
                              </Badge>
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap">
                              <div className="flex items-center justify-end gap-1.5">
                                {canModify && rep.status !== 'completed' && rep.status !== 'cancelled' && (
                                  <>
                                    {rep.status === 'pending' && (
                                      <button
                                        onClick={() => {
                                          setAcceptingRepair({
                                            id: rep.id!,
                                            deviceId: rep.deviceId,
                                            technicianName: ''
                                          });
                                        }}
                                        className="p-1.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 rounded-none transition-colors"
                                        title="Tiếp nhận sửa chữa"
                                      >
                                        <Wrench className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                    {rep.status === 'repairing' && (
                                      <button
                                        onClick={() => {
                                          setCompletingRepair({
                                            id: rep.id!,
                                            deviceId: rep.deviceId,
                                            cost: 0
                                          });
                                        }}
                                        className="p-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-600 rounded-none transition-colors"
                                        title="Hoàn thành bàn giao"
                                      >
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </>
                                )}
                                <div className="w-px h-4 bg-zinc-200 mx-1"></div>
                                <button onClick={() => { setViewingRepair(rep); setShowRepairDetailModal(true); }} className="p-1.5 bg-white border border-none text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900 rounded-none shadow-sm transition-all" title="Xem chi tiết">
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                                {canModify && (
                                  <button onClick={() => { setEditingRepair(rep); setShowRepairEditModal(true); }} className="p-1.5 bg-white border border-none text-zinc-600 hover:bg-tmmc-light/10 hover:text-tmmc-dark rounded-none shadow-sm transition-all" title="Sửa">
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {canModify && (
                                  <button onClick={() => setRepairToDelete(rep)} className="p-1.5 bg-white border border-none text-zinc-400 hover:bg-red-50 hover:text-red-600 rounded-none shadow-sm transition-all" title="Xóa">
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                        {repairs.length === 0 && (
                          <tr>
                            <td colSpan={7} className="py-12 text-center text-zinc-400 italic">
                              Chưa có yêu cầu sửa chữa thiết bị y tế nào được ghi nhận.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {repairs.map(rep => (
                  <Card key={rep.id} className="p-5 relative border border-zinc-200">
                    <div className="absolute top-4 right-4">
                      <Badge variant={
                        rep.status === 'pending' ? 'error' :
                        rep.status === 'repairing' ? 'warning' :
                        rep.status === 'completed' ? 'success' : 'default'
                      }>
                        {rep.status === 'pending' ? 'YÊU CẦU MỚI' :
                         rep.status === 'repairing' ? 'ĐANG SỬA' :
                         rep.status === 'completed' ? 'HOÀN THÀNH' : 'ĐÃ HỦY'}
                      </Badge>
                    </div>

                    <div className="space-y-3">
                      <div>
                        <h4 className="font-extrabold text-zinc-900 text-sm">{rep.deviceName}</h4>
                        <div className="flex items-center gap-2 text-[10px] text-zinc-400 font-bold font-mono mt-1">
                          <span>MÃ: {rep.deviceCode}</span>
                          <span>•</span>
                          <span>KHOA: {rep.requestDepartmentName}</span>
                        </div>
                      </div>

                      <div className="bg-zinc-50 p-3 rounded-none text-xs border border-zinc-200/50">
                        <span className="text-[10px] text-zinc-400 font-bold block">CHI TIẾT SỰ CỐ / HỎNG HÓC:</span>
                        <p className="font-medium text-zinc-700 mt-0.5">{rep.description}</p>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-[11px] text-zinc-500">
                        <div>
                          <span className="font-bold">Người đề xuất:</span> {rep.requestedBy}
                        </div>
                        <div>
                          <span className="font-bold">Ngày báo hỏng:</span> {rep.requestDate}
                        </div>
                        {rep.technicianName && (
                          <div>
                            <span className="font-bold">Kỹ thuật phụ trách:</span> {rep.technicianName}
                          </div>
                        )}
                        {rep.repairCost !== undefined && (
                          <div className="text-zinc-900 font-bold">
                            <span className="font-bold text-zinc-500">Chi phí:</span> {rep.repairCost.toLocaleString()} VND
                          </div>
                        )}
                      </div>

                      {/* Admin action controls */}
                      <div className="pt-3 border-t border-zinc-150 flex items-center justify-between gap-2">
                        {canModify && rep.status !== 'completed' && rep.status !== 'cancelled' && (
                          <div className="flex items-center gap-2">
                            {rep.status === 'pending' && (
                              <button 
                                onClick={() => {
                                  setAcceptingRepair({
                                    id: rep.id!,
                                    deviceId: rep.deviceId,
                                    technicianName: ''
                                  });
                                }}
                                className="px-2 py-1 bg-zinc-900 hover:bg-zinc-800 text-white rounded text-[10px] font-bold uppercase"
                              >
                                Tiếp nhận
                              </button>
                            )}
                            {rep.status === 'repairing' && (
                              <button 
                                onClick={() => {
                                  setCompletingRepair({
                                    id: rep.id!,
                                    deviceId: rep.deviceId,
                                    cost: 0
                                  });
                                }}
                                className="px-2 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-[10px] font-bold uppercase"
                              >
                                Hoàn thành
                              </button>
                            )}
                            <button 
                              onClick={() => handleUpdateRepairStatus(rep.id!, rep.deviceId, 'cancelled')}
                              className="px-2 py-1 bg-zinc-100 hover:bg-zinc-200 text-zinc-500 rounded text-[10px] font-bold uppercase"
                            >
                              Hủy
                            </button>
                          </div>
                        )}
                        <div className="ml-auto flex items-center gap-1.5">
                          <button onClick={() => { setViewingRepair(rep); setShowRepairDetailModal(true); }} className="p-1.5 bg-white border border-none text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900 rounded-none shadow-sm transition-all" title="Xem chi tiết">
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {canModify && (
                            <button onClick={() => { setEditingRepair(rep); setShowRepairEditModal(true); }} className="p-1.5 bg-white border border-none text-zinc-600 hover:bg-tmmc-light/10 hover:text-tmmc-dark rounded-none shadow-sm transition-all" title="Sửa">
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canModify && (
                            <button onClick={() => setRepairToDelete(rep)} className="p-1.5 bg-white border border-none text-zinc-400 hover:bg-red-50 hover:text-red-600 rounded-none shadow-sm transition-all" title="Xóa">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </Card>
                ))}

                {repairs.length === 0 && (
                  <div className="col-span-2 py-16 text-center text-zinc-400 italic">
                    Chưa có yêu cầu sửa chữa thiết bị y tế nào được ghi nhận.
                  </div>
                )}
              </div>
              )}
              </div>
            </div>
          )}

          {/* ======================= TAB 9: BẢO TRÌ ======================= */}
          {activeSubTab === 'maintenance' && (
            <div className="space-y-6">
              
              
              {/* Stat Boxes Grid for Maintenance */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div 
                  onClick={() => { setMaintenanceStatusFilter('all'); document.getElementById('maintenance-table')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}
                  className={`rounded-none border border-zinc-200 bg-white p-4 shadow-sm flex flex-col justify-between cursor-pointer transition-all hover:-translate-y-1 hover:shadow-md ${maintenanceStatusFilter === 'all' ? 'ring-2 ring-zinc-900 border-transparent' : ''}`}
                >
                  <div className="flex justify-between items-start">
                    <span className="text-[11px] font-extrabold text-zinc-500">Tổng</span>
                    <ClipboardList className="w-4 h-4 text-zinc-400" />
                  </div>
                  <div className="mt-2">
                    <h3 className="text-3xl font-black text-zinc-900 leading-none">{maintenance.length}</h3>
                    <p className="text-[10px] text-zinc-400 mt-1.5 font-bold">Phiếu bảo trì</p>
                  </div>
                </div>
                <div 
                  onClick={() => { setMaintenanceStatusFilter('scheduled'); document.getElementById('maintenance-table')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}
                  className={`rounded-none border border-zinc-200 bg-white p-4 shadow-sm flex flex-col justify-between cursor-pointer transition-all hover:-translate-y-1 hover:shadow-md ${maintenanceStatusFilter === 'scheduled' ? 'ring-2 ring-amber-500 border-transparent' : ''}`}
                >
                  <div className="flex justify-between items-start">
                    <span className="text-[11px] font-extrabold text-amber-600">Đã lên lịch</span>
                    <Clock className="w-4 h-4 text-amber-500 animate-pulse" />
                  </div>
                  <div className="mt-2">
                    <h3 className="text-3xl font-black text-amber-600 leading-none">{maintenance.filter(m => m.status === 'scheduled').length}</h3>
                    <p className="text-[10px] text-zinc-400 mt-1.5 font-bold">Đang chờ xử lý</p>
                  </div>
                </div>
                <div 
                  onClick={() => { setMaintenanceStatusFilter('completed'); document.getElementById('maintenance-table')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}
                  className={`rounded-none border border-zinc-200 bg-white p-4 shadow-sm flex flex-col justify-between cursor-pointer transition-all hover:-translate-y-1 hover:shadow-md ${maintenanceStatusFilter === 'completed' ? 'ring-2 ring-emerald-500 border-transparent' : ''}`}
                >
                  <div className="flex justify-between items-start">
                    <span className="text-[11px] font-extrabold text-emerald-600">Hoàn thành</span>
                    <Check className="w-4 h-4 text-emerald-500" />
                  </div>
                  <div className="mt-2">
                    <h3 className="text-3xl font-black text-emerald-600 leading-none">{maintenance.filter(m => m.status === 'completed').length}</h3>
                    <p className="text-[10px] text-zinc-400 mt-1.5 font-bold">Đã nghiệm thu</p>
                  </div>
                </div>
                <div 
                  onClick={() => { setMaintenanceStatusFilter('overdue'); document.getElementById('maintenance-table')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}
                  className={`rounded-none border border-zinc-200 bg-white p-4 shadow-sm flex flex-col justify-between cursor-pointer transition-all hover:-translate-y-1 hover:shadow-md ${maintenanceStatusFilter === 'overdue' ? 'ring-2 ring-rose-500 border-transparent' : ''}`}
                >
                  <div className="flex justify-between items-start">
                    <span className="text-[11px] font-extrabold text-rose-600">Quá hạn</span>
                    <AlertTriangle className="w-4 h-4 text-rose-500" />
                  </div>
                  <div className="mt-2">
                    <h3 className="text-3xl font-black text-rose-600 leading-none">{maintenance.filter(m => m.status === 'overdue').length}</h3>
                    <p className="text-[10px] text-zinc-400 mt-1.5 font-bold">Trễ hạn bảo trì</p>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <h3 className="font-extrabold text-sm text-zinc-900 uppercase tracking-wider">Nhật ký Bảo trì & Hiệu chuẩn Định kỳ</h3>
                {canModify && (
                  <select 
                    className="px-3 py-1.5 bg-zinc-900 text-white border border-zinc-950 rounded-none text-xs font-bold focus:outline-none"
                    onChange={(e) => {
                      const dev = devices.find(d => d.id === e.target.value);
                      if (dev) {
                        setShowActionDevice(dev);
                        setShowMaintenanceModal(true);
                      }
                      e.target.value = '';
                    }}
                  >
                    <option value="">+ Lên kế hoạch bảo trì thiết bị...</option>
                    {Object.entries(groupDevicesByDept(devices)).map(([deptName, deptDevices]) => (
                      <optgroup key={deptName} label={deptName}>
                        {deptDevices.map(d => (
                          <option key={d.id} value={d.id}>{d.name} ({d.code})</option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                )}
              </div>

              {/* Maintenance list table */}
              <div id="maintenance-table" className="bg-white rounded-none border border-zinc-200 shadow-sm overflow-hidden scroll-mt-24">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-zinc-50 border-b border-zinc-200 text-[10px] font-extrabold text-zinc-400 uppercase tracking-widest">
                      <th className="px-6 py-4">Tên thiết bị y tế</th>
                      <th className="px-6 py-4">Hình thức bảo dưỡng</th>
                      <th className="px-6 py-4">Ngày dự kiến</th>
                      <th className="px-6 py-4">Trạng thái</th>
                      <th className="px-6 py-4">Kỹ sư thực hiện</th>
                      <th className="px-6 py-4 text-right">Chi phí thực hiện</th>
                      <th className="px-6 py-4 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-150 text-xs font-medium text-zinc-700">
                    {maintenance.filter(item => maintenanceStatusFilter === 'all' || item.status === maintenanceStatusFilter).map(item => (
                      <tr key={item.id} className="hover:bg-zinc-50/50">
                        <td className="px-6 py-4">
                          <span className="font-extrabold text-zinc-900 block">{item.deviceName}</span>
                          <span className="text-[10px] text-zinc-400 font-mono">MÃ: {item.deviceCode}</span>
                        </td>
                        <td className="px-6 py-4">
                          <Badge variant="purple">
                            {item.maintenanceType === 'periodic' ? 'ĐỊNH KỲ' : 
                             item.maintenanceType === 'calibration' ? 'HIỆU CHUẨN' : 'ĐỘT XUẤT'}
                          </Badge>
                        </td>
                        <td className="px-6 py-4 font-mono">{item.scheduledDate}</td>
                        <td className="px-6 py-4">
                          <Badge variant={item.status === 'completed' ? 'success' : 'warning'}>
                            {item.status === 'completed' ? 'ĐÃ HOÀN THÀNH' : 'ĐÃ LÊN LỊCH'}
                          </Badge>
                        </td>
                        <td className="px-6 py-4 font-bold">{item.performedBy || '---'}</td>
                        <td className="px-6 py-4 text-right font-mono font-bold text-zinc-900">
                          {item.cost ? `${item.cost.toLocaleString()} VND` : '0 VND'}
                        </td>
                        <td className="px-6 py-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            {canModify && item.status === 'scheduled' && (
                              <button 
                                onClick={() => {
                                  setCompletingMaintenance({
                                    id: item.id!,
                                    deviceId: item.deviceId,
                                    cost: 0
                                  });
                                }}
                                className="px-2 py-1 bg-zinc-900 hover:bg-zinc-800 text-white rounded text-[10px] font-bold uppercase"
                                title="Hoàn thành bảo trì"
                              >
                                Hoàn thành
                              </button>
                            )}
                            <div className="w-px h-4 bg-zinc-200 mx-1"></div>
                            <button onClick={() => { setViewingMaintenance(item); setShowMaintenanceDetailModal(true); }} className="p-1.5 bg-white border border-none text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900 rounded-none shadow-sm transition-all" title="Xem chi tiết">
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            {canModify && (
                              <button onClick={() => { setEditingMaintenance(item); setShowMaintenanceEditModal(true); }} className="p-1.5 bg-white border border-none text-zinc-600 hover:bg-tmmc-light/10 hover:text-tmmc-dark rounded-none shadow-sm transition-all" title="Sửa">
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {canModify && (
                              <button onClick={() => setMaintenanceToDelete(item)} className="p-1.5 bg-white border border-none text-zinc-400 hover:bg-red-50 hover:text-red-600 rounded-none shadow-sm transition-all" title="Xóa">
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                    {maintenance.length === 0 && (
                      <tr>
                        <td colSpan={7} className="py-16 text-center text-zinc-400 italic">
                          Chưa có lịch bảo trì hoặc lịch sử bảo dưỡng nào được ghi nhận.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

            </div>
          )}

          {/* ======================= TAB 10: ĐỊNH MỨC ======================= */}
          {activeSubTab === 'quota' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-extrabold text-sm text-zinc-900 uppercase tracking-wider">Định mức & Công suất</h3>
                  <p className="text-[10px] text-zinc-400 font-bold mt-0.5">Quản lý định mức phân bổ và hiệu suất sử dụng thiết bị</p>
                </div>
                <div className="flex items-center bg-zinc-100 p-0.5 rounded-none border border-zinc-200">
                  <button
                    onClick={() => setQuotaViewMode('utilization')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-none flex items-center gap-1.5 transition-all cursor-pointer ${quotaViewMode === 'utilization' ? 'bg-white text-zinc-950 shadow-xs' : 'text-zinc-500 hover:text-zinc-950'}`}
                  >
                    <BarChart3 className="w-3.5 h-3.5" />
                    <span>Công suất sử dụng</span>
                  </button>
                  <button
                    onClick={() => setQuotaViewMode('matrix')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-none flex items-center gap-1.5 transition-all cursor-pointer ${quotaViewMode === 'matrix' ? 'bg-white text-zinc-950 shadow-xs' : 'text-zinc-500 hover:text-zinc-950'}`}
                  >
                    <Grid className="w-3.5 h-3.5" />
                    <span>Định mức phân bổ</span>
                  </button>
                  <button
                    onClick={() => setQuotaViewMode('config')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-none flex items-center gap-1.5 transition-all cursor-pointer ${quotaViewMode === 'config' ? 'bg-white text-zinc-950 shadow-xs' : 'text-zinc-500 hover:text-zinc-950'}`}
                  >
                    <Settings className="w-3.5 h-3.5" />
                    <span>Cấu hình & Hiệu suất</span>
                  </button>
                </div>
              </div>

              <div className="bg-tmmc-light/5 border border-blue-150 rounded-none mb-4 overflow-hidden transition-all duration-300">
                <button
                  onClick={() => setShowGuide(!showGuide)}
                  className="w-full flex items-center justify-between p-3.5 text-left hover:bg-tmmc-light/10/80 transition-colors focus:outline-none cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="bg-tmmc-light/15/60 p-2 rounded-none text-tmmc-light shrink-0">
                      <Info className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-xs font-bold text-blue-900 block">Hướng dẫn vận hành & Phân tích dữ liệu</span>
                      <span className="text-[10px] text-tmmc-dark/60 font-medium">Bấm để {showGuide ? 'thu gọn' : 'xem chi tiết hướng dẫn đối chiếu định mức và công suất'}</span>
                    </div>
                  </div>
                  <ChevronDown className={`w-4 h-4 text-tmmc-light transition-transform duration-300 ${showGuide ? 'rotate-180' : ''}`} />
                </button>
                
                {showGuide && (
                  <div className="px-4 pb-4 pt-2 border-t border-tmmc-light/10 bg-white/40">
                    <div className="text-[11px] text-tmmc-dark/80 space-y-2.5 leading-relaxed">
                      <p>
                        <strong>1. Đối với tab "Công suất sử dụng":</strong> Nhân viên vận hành cần đối chiếu <span className="font-semibold">Lượt thực tế / Ngày</span> (được trích xuất từ hệ thống HIS/LIS) với <span className="font-semibold">Định mức BHYT</span> và <span className="font-semibold">Công suất thiết kế</span>. Từ đó đánh giá được <strong>Hiệu suất / Ngày</strong> (Hiệu suất = Lượt thực tế / Công suất thiết kế). Nếu hiệu suất {'<'} 30% (cảnh báo màu đỏ) cho thấy thiết bị đang chưa được khai thác tối đa, cần xem xét điều chuyển hoặc tăng cường chỉ định. Nếu hiệu suất {'>'} 90% (màu hổ phách), thiết bị có nguy cơ quá tải.
                      </p>
                      <p>
                        <strong>2. Đối với tab "Định mức phân bổ":</strong> Hệ thống sẽ so sánh <span className="font-semibold">Số lượng hiện tại</span> (tổng tài sản đang active tại khoa) với <span className="font-semibold">Định mức cần có</span> (tiêu chuẩn do Ban giám đốc ban hành). Hệ thống tự động đánh giá trạng thái: <span className="text-emerald-600 font-semibold bg-emerald-50 px-1 py-0.5 rounded">Đủ định mức</span>, <span className="text-amber-600 font-semibold bg-amber-50 px-1 py-0.5 rounded">Thiếu thiết bị</span> hoặc <span className="text-red-600 font-semibold bg-red-50 px-1 py-0.5 rounded">Dư thiết bị</span>. Đây là căn cứ quan trọng để luân chuyển nội bộ hoặc lập Kế hoạch mua sắm (PR) cho năm tiếp theo.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {quotaViewMode === 'utilization' && (
                <div className="bg-white rounded-none border border-zinc-200 shadow-sm overflow-hidden">
                  <div className="overflow-x-auto scroll-mt-24">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-zinc-50 border-b border-zinc-200 text-[10px] font-extrabold text-zinc-400 uppercase tracking-widest">
                          <th className="px-6 py-3.5 whitespace-nowrap min-w-[160px] text-left align-middle">Nhóm thiết bị</th>
                          <th className="px-6 py-3.5 whitespace-nowrap min-w-[280px] text-left align-middle">Tên thiết bị</th>
                          <th className="px-6 py-3.5 whitespace-nowrap min-w-[110px] text-center align-middle">Số lượng máy</th>
                          <th className="px-6 py-3.5 whitespace-nowrap min-w-[150px] text-center align-middle">Năm sử dụng (EIS)</th>
                          <th className="px-6 py-3.5 whitespace-nowrap min-w-[110px] text-center align-middle">Tuổi đời (Năm)</th>
                          <th className="px-6 py-3.5 whitespace-nowrap min-w-[140px] text-center align-middle">Sở hữu / Thuê mướn</th>
                          <th className="px-6 py-3.5 whitespace-nowrap min-w-[160px] text-center align-middle">Lượt thực tế / Ngày (YTD)</th>
                          <th className="px-6 py-3.5 whitespace-nowrap min-w-[120px] text-center align-middle">Định mức BHYT</th>
                          <th className="px-6 py-3.5 whitespace-nowrap min-w-[130px] text-center align-middle">Công suất thiết kế</th>
                          <th className="px-6 py-3.5 whitespace-nowrap min-w-[150px] text-center align-middle">Hiệu suất / Ngày (YTD)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-150 text-xs font-medium text-zinc-700">
                        {utilizationData.length > 0 ? utilizationData.map((u, i) => (
                          <tr key={i} className="hover:bg-zinc-50/50 transition-colors">
                            <td className="px-6 py-4 font-semibold text-zinc-600">{u.category}</td>
                            <td className="px-6 py-4 font-extrabold text-zinc-800">{u.equipment}</td>
                            <td className="px-6 py-4 text-center">{u.numberOfMachines}</td>
                            <td className="px-6 py-4 text-center">{u.eis}</td>
                            <td className="px-6 py-4 text-center">{u.ageInYears}</td>
                            <td className="px-6 py-4 text-center">{u.leasedOrOwned === 'Sở hữu' ? 'Sở hữu' : u.leasedOrOwned}</td>
                            <td className="px-6 py-4 text-center">{u.avgCasesPerDay}</td>
                            <td className="px-6 py-4 text-center text-zinc-500">{u.shiCapacity || '-'}</td>
                            <td className="px-6 py-4 text-center">{u.capacityPerDay}</td>
                            <td className="px-6 py-4 text-center font-bold">
                              <span className={u.utilizationYTD < 0.2 ? 'text-red-600' : u.utilizationYTD > 0.7 ? 'text-emerald-600' : 'text-tmmc-light'}>
                                {Math.round(u.utilizationYTD * 100)}%
                              </span>
                            </td>
                          </tr>
                        )) : (
                          <tr>
                            <td colSpan={10} className="py-12 text-center text-zinc-400 font-bold uppercase tracking-widest text-[10px]">
                              Chưa có dữ liệu thiết bị
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {quotaViewMode === 'matrix' && (
                <div id="quota-table" className="bg-white rounded-none border border-zinc-200 shadow-sm overflow-hidden scroll-mt-24">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-zinc-50 border-b border-zinc-200 text-[10px] font-extrabold text-zinc-400 uppercase tracking-widest">
                          <th className="px-6 py-3.5 whitespace-nowrap min-w-[160px] text-left align-middle">Khoa Phòng</th>
                          <th className="px-6 py-3.5 whitespace-nowrap min-w-[200px] text-left align-middle">Nhóm thiết bị mẫu</th>
                          <th className="px-6 py-3.5 whitespace-nowrap min-w-[130px] text-center align-middle">Định mức cần có</th>
                          <th className="px-6 py-3.5 whitespace-nowrap min-w-[140px] text-center align-middle">Số lượng hiện tại</th>
                          <th className="px-6 py-3.5 whitespace-nowrap min-w-[180px] text-left align-middle">Đánh giá hệ thống</th>
                          {canModify && <th className="px-6 py-3.5 whitespace-nowrap min-w-[100px] text-center align-middle">Hiệu chỉnh</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-150 text-xs font-medium text-zinc-700">
                        {departments.map(dept => {
                          return deviceCategories.map((cat, idx) => {
                            // Current actual count in this department of this category
                            const actualCount = devices.filter(d => d.departmentId === dept.id && d.categoryId === cat.id && d.status === 'in-use').length;
                            const quotaItem = quotas.find(q => q.departmentId === dept.id && q.categoryName === cat.name);
                            const quotaLimit = quotaItem ? quotaItem.quotaLimit : 0;

                            const isDeficient = quotaLimit > 0 && actualCount < quotaLimit;

                            return (
                              <tr key={`${dept.id}-${cat.id}`} className="hover:bg-zinc-50/30">
                                {idx === 0 && (
                                  <td className="px-6 py-4 font-extrabold text-zinc-900 border-r border-zinc-100" rowSpan={deviceCategories.length}>
                                    {dept.name}
                                  </td>
                                )}
                                <td className="px-6 py-4 text-zinc-600 font-medium">{cat.name}</td>
                                <td className="px-6 py-4 text-center font-extrabold text-zinc-800">{quotaLimit}</td>
                                <td className="px-6 py-4 text-center font-extrabold text-zinc-900">{actualCount}</td>
                                <td className="px-6 py-4">
                                  {quotaLimit === 0 ? (
                                    <span className="text-zinc-400 text-[10px]">Chưa đặt định mức</span>
                                  ) : isDeficient ? (
                                    <span className="inline-flex items-center gap-1 text-red-600 font-bold text-[10px] uppercase">
                                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                      Thiếu {quotaLimit - actualCount} thiết bị
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 text-emerald-600 font-bold text-[10px] uppercase">
                                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                      Đủ định mức
                                    </span>
                                  )}
                                </td>
                                {canModify && (
                                  <td className="px-6 py-4 text-center">
                                    <button 
                                      onClick={() => {
                                        setEditingQuota({
                                          deptId: dept.id,
                                          deptName: dept.name,
                                          categoryName: cat.name,
                                          quotaLimit: quotaLimit
                                        });
                                      }}
                                      className="p-1 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 rounded transition-colors"
                                    >
                                      <Edit3 className="w-3.5 h-3.5 mx-auto" />
                                    </button>
                                  </td>
                                )}
                              </tr>
                            );
                          });
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {quotaViewMode === 'config' && (
                <div className="space-y-6">
                  <div className="p-4 bg-zinc-50 border border-zinc-200 rounded-none space-y-2">
                    <h4 className="text-xs font-black text-zinc-900 uppercase tracking-wider">Cấu hình vận hành & Hiệu suất hệ thống</h4>
                    <p className="text-[11px] text-zinc-500 leading-relaxed">
                      Tại đây, bạn có thể thiết lập Công suất thiết kế (lượt tối đa/ngày), Định mức BHYT (tiêu chuẩn thanh toán) và nhập số liệu Lượt vận hành thực tế hằng ngày cho từng loại thiết bị. Các số liệu này sẽ được dùng để tự động tính toán <strong>Hiệu suất sử dụng (%)</strong> hiển thị trên báo cáo "Công suất sử dụng". Nếu không thay đổi, dữ liệu của lần nhập sau cùng sẽ được tiếp tục áp dụng cho các ngày tiếp theo.
                    </p>
                  </div>

                  <div className="bg-white rounded-none border border-zinc-200 shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-zinc-50 border-b border-zinc-200 text-[10px] font-extrabold text-zinc-400 uppercase tracking-widest">
                            <th className="px-6 py-3.5 whitespace-nowrap text-left align-middle">Tên thiết bị & nhóm</th>
                            <th className="px-6 py-3.5 whitespace-nowrap text-center align-middle">Công suất thiết kế</th>
                            <th className="px-6 py-3.5 whitespace-nowrap text-center align-middle">Định mức BHYT</th>
                            <th className="px-6 py-3.5 whitespace-nowrap text-center align-middle">Lượt thực tế / Ngày</th>
                            <th className="px-6 py-3.5 whitespace-nowrap text-center align-middle">Hiệu suất tính toán</th>
                            <th className="px-6 py-3.5 whitespace-nowrap text-center align-middle">Cập nhật cuối</th>
                            {canModify && <th className="px-6 py-3.5 whitespace-nowrap text-center align-middle min-w-[210px]">Thao tác</th>}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-150 text-xs font-medium text-zinc-700">
                          {utilizationData.length > 0 ? utilizationData.map((u, i) => {
                            const hasCustomCap = capacities.some(c => c.id === u.id);
                            const hasCustomUtil = utilizationLogs.some(l => l.id === u.id);
                            const customUtilItem = utilizationLogs.find(l => l.id === u.id);
                            
                            return (
                              <tr key={i} className="hover:bg-zinc-50/50 transition-colors">
                                <td className="px-6 py-4">
                                  <div className="font-extrabold text-zinc-800">{u.equipment}</div>
                                  <div className="text-[10px] text-zinc-400 font-bold mt-0.5 uppercase tracking-wider">{u.category}</div>
                                </td>
                                <td className="px-6 py-4 text-center">
                                  <span className={`font-bold px-2 py-1 rounded text-xs ${hasCustomCap ? 'bg-tmmc-light/10 text-tmmc-dark border border-indigo-150' : 'text-zinc-600'}`}>
                                    {u.capacityPerDay} lượt/ngày
                                  </span>
                                </td>
                                <td className="px-6 py-4 text-center text-zinc-500">
                                  {u.shiCapacity ? `${u.shiCapacity} lượt` : '-'}
                                </td>
                                <td className="px-6 py-4 text-center">
                                  <span className={`font-bold px-2 py-1 rounded text-xs ${hasCustomUtil ? 'bg-amber-50 text-amber-700 border border-amber-150' : 'text-zinc-600'}`}>
                                    {u.avgCasesPerDay} lượt/ngày
                                  </span>
                                </td>
                                <td className="px-6 py-4 text-center font-extrabold text-sm">
                                  <span className={u.utilizationYTD < 0.2 ? 'text-red-600' : u.utilizationYTD > 0.7 ? 'text-emerald-600' : 'text-tmmc-light'}>
                                    {Math.round(u.utilizationYTD * 100)}%
                                  </span>
                                </td>
                                <td className="px-6 py-4 text-center text-[10px] text-zinc-400 font-bold">
                                  {customUtilItem?.updatedAt ? new Date(customUtilItem.updatedAt).toLocaleDateString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : 'Mặc định'}
                                </td>
                                {canModify && (
                                  <td className="px-6 py-4">
                                    <div className="flex items-center justify-center gap-1.5">
                                      <button
                                        onClick={() => setEditingCapacityItem({
                                          id: u.id,
                                          categoryName: u.category,
                                          deviceName: u.deviceName || '',
                                          model: u.model || '',
                                          capacityPerDay: u.capacityPerDay,
                                          shiCapacity: u.shiCapacity
                                        })}
                                        className="px-2 py-1 text-[10px] font-semibold bg-zinc-50 hover:bg-zinc-100 text-zinc-600 rounded-none border border-zinc-200 transition-all cursor-pointer flex items-center gap-1 active:scale-95 animate-none"
                                        title="Sửa công suất thiết kế & Định mức BHYT"
                                      >
                                        <Settings className="w-3 h-3 text-zinc-500" />
                                        <span>Công suất</span>
                                      </button>
                                      <button
                                        onClick={() => setEditingUtilizationItem({
                                          id: u.id,
                                          categoryName: u.category,
                                          deviceName: u.deviceName || '',
                                          model: u.model || '',
                                          utilizationPercent: hasCustomUtil ? Math.round(u.utilizationYTD * 100) : null,
                                          actualCasesPerDay: hasCustomUtil ? u.avgCasesPerDay : null
                                        })}
                                        className="px-2 py-1 text-[10px] font-semibold bg-tmmc-light/10 hover:bg-tmmc-light/15 text-tmmc-dark rounded-none border border-tmmc-light/20 transition-all cursor-pointer flex items-center gap-1 active:scale-95 animate-none"
                                        title="Nhập lượt thực tế / Hiệu suất hằng ngày"
                                      >
                                        <Activity className="w-3 h-3 text-tmmc-light" />
                                        <span>Nhập số liệu</span>
                                      </button>
                                      {(hasCustomCap || hasCustomUtil) && (
                                        <button
                                          onClick={async () => {
                                            if (confirm(`Bạn có chắc muốn đặt lại cấu hình mặc định cho thiết bị ${u.equipment}?`)) {
                                              try {
                                                if (hasCustomCap) {
                                                  await deleteDoc(doc(db, 'medical_equipment_capacities', u.id));
                                                }
                                                if (hasCustomUtil) {
                                                  await deleteDoc(doc(db, 'medical_equipment_utilization_logs', u.id));
                                                }
                                                
                                                await addDoc(collection(db, 'medical_equipment_logs'), {
                                                  action: 'reset_capacity_utilization',
                                                  operator: currentUser?.displayName || currentUser?.email || 'Hệ thống',
                                                  timestamp: new Date().toISOString(),
                                                  details: `Đặt lại cấu hình mặc định cho thiết bị ${u.equipment}`
                                                });
                                              } catch (err) {
                                                console.error("Error deleting configuration:", err);
                                              }
                                            }
                                          }}
                                          className="px-1.5 py-1 text-[10px] font-bold bg-red-50 hover:bg-red-100 text-red-600 rounded-none transition-colors cursor-pointer flex items-center gap-0.5 border border-red-150 animate-none"
                                          title="Đặt lại mặc định"
                                        >
                                          <Trash2 className="w-3 h-3" />
                                        </button>
                                      )}
                                    </div>
                                  </td>
                                )}
                              </tr>
                            );
                          }) : (
                            <tr>
                              <td colSpan={7} className="py-12 text-center text-zinc-400 font-bold uppercase tracking-widest text-[10px]">
                                Chưa có dữ liệu thiết bị
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

            </div>
          )}

          {/* ======================= TAB 11: QUÉT MÃ QR ======================= */}
          {activeSubTab === 'qr' && (
            <Card title="Phát sinh & Quét Mã QR truy xuất nhanh thông tin TBYT">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                
                {/* Left panel: Simulator */}
                <div className="space-y-6">
                  <div className="bg-zinc-50 p-6 rounded-none border border-zinc-200/60 text-center">
                    <QrCode className="w-16 h-16 text-zinc-900 mx-auto mb-4" />
                    <h4 className="font-extrabold text-zinc-900 text-sm">Hệ thống cấp phát mã QR tự động</h4>
                    <p className="text-xs text-zinc-500 mt-1 max-w-sm mx-auto">Tất cả trang thiết bị y tế sau khi hoàn thành Đăng ký Sổ tài sản đều được tích hợp tự động một mã QR truy xuất để dán vào thân máy.</p>
                  </div>

                  <form onSubmit={handleQRScanSubmit} className="space-y-4">
                    <Input 
                      label="Mô phỏng máy Quét mã QR (Nhập mã Code hoặc Serial)" 
                      placeholder="Ví dụ: TBYT-2026-0001"
                      value={qrCodeInput}
                      onChange={(e) => setQrCodeInput(e.target.value)}
                    />
                    <Button type="submit" className="w-full font-bold uppercase">
                      Xác nhận Đọc mã quét
                    </Button>
                  </form>
                </div>

                {/* Right panel: Scan outcome */}
                <div className="border border-zinc-200 rounded-none p-6 bg-white flex flex-col justify-center">
                  {scannedDevice ? (
                    <div className="space-y-4">
                      <div className="flex items-center gap-4">
                        <div className="w-16 h-16 bg-zinc-100 rounded-none overflow-hidden border border-zinc-200">
                          {scannedDevice.imageUrl ? (
                            <img src={scannedDevice.imageUrl} alt={scannedDevice.name} className="w-full h-full object-cover" />
                          ) : (
                            <Activity className="w-8 h-8 text-zinc-400 m-4" />
                          )}
                        </div>
                        <div>
                          <h4 className="font-extrabold text-zinc-900 text-base">{scannedDevice.name}</h4>
                          <Badge variant="success" className="mt-1">{scannedDevice.code}</Badge>
                        </div>
                      </div>

                      <div className="divide-y divide-zinc-100 text-xs">
                        <div className="py-2 flex justify-between">
                          <span className="text-zinc-400 font-semibold">Tình trạng:</span>
                          <span className="font-bold text-zinc-800 uppercase">{scannedDevice.status}</span>
                        </div>
                        <div className="py-2 flex justify-between">
                          <span className="text-zinc-400 font-semibold">Vị trí khoa phòng:</span>
                          <span className="font-bold text-zinc-800">{scannedDevice.departmentName}</span>
                        </div>
                        <div className="py-2 flex justify-between">
                          <span className="text-zinc-400 font-semibold">Hãng / Nước SX:</span>
                          <span className="font-bold text-zinc-800">{scannedDevice.manufacturer} / {scannedDevice.origin}</span>
                        </div>
                      </div>

                      {/* Quick action buttons for the scanned device */}
                      <div className="grid grid-cols-2 gap-2 pt-4">
                        <Button 
                          variant="outline" 
                          onClick={() => { setSelectedDevice(scannedDevice); setShowDetailModal(true); }}
                        >
                          Xem chi tiết / Khấu hao
                        </Button>
                        <Button 
                          variant="secondary"
                          onClick={() => { setShowActionDevice(scannedDevice); setShowRepairModal(true); }}
                        >
                          Báo cáo sự cố hỏng
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-12 text-zinc-400 italic">
                      <Info className="w-8 h-8 text-zinc-300 mx-auto mb-2" />
                      Chờ dữ liệu từ máy quét mã QR lâm sàng.
                    </div>
                  )}
                </div>

              </div>
            </Card>
          )}

          {/* ======================= TAB 12: BÁO CÁO ======================= */}
          {activeSubTab === 'reports' && (
            <div className="space-y-6">
              
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-200 pb-2">
                <div>
                  <h3 className="font-extrabold text-2xl text-zinc-900 tracking-tight">Báo cáo</h3>
                </div>
                {/* Report Sub-Tabs Navigation */}
                <div className="flex gap-1 bg-zinc-100 p-1 rounded-none">
                  <button
                    onClick={() => {
                      setReportSubTab('xuat_nhap_ton');
                      setSelectedReportMetric('tong_nhap_moi');
                      setReportDetailSearch('');
                    }}
                    className={`px-4 py-1.5 text-xs font-bold rounded-none transition-all cursor-pointer ${
                      reportSubTab === 'xuat_nhap_ton' 
                        ? 'bg-white text-zinc-900 shadow-sm' 
                        : 'text-zinc-500 hover:text-zinc-800'
                    }`}
                  >
                    Xuất-Nhập-Tồn
                  </button>
                  <button
                    onClick={() => {
                      setReportSubTab('bao_tri_sua_chua');
                      setSelectedReportMetric('yeu_cau_sua_chua');
                      setReportDetailSearch('');
                    }}
                    className={`px-4 py-1.5 text-xs font-bold rounded-none transition-all cursor-pointer ${
                      reportSubTab === 'bao_tri_sua_chua' 
                        ? 'bg-white text-zinc-900 shadow-sm' 
                        : 'text-zinc-500 hover:text-zinc-800'
                    }`}
                  >
                    Bảo trì / Sửa chữa
                  </button>
                  <button
                    onClick={() => {
                      setReportSubTab('su_dung');
                      setSelectedReportMetric('dang_van_hanh');
                      setReportDetailSearch('');
                    }}
                    className={`px-4 py-1.5 text-xs font-bold rounded-none transition-all cursor-pointer ${
                      reportSubTab === 'su_dung' 
                        ? 'bg-white text-zinc-900 shadow-sm' 
                        : 'text-zinc-500 hover:text-zinc-800'
                    }`}
                  >
                    Sử dụng thiết bị
                  </button>
                </div>
              </div>

              {/* Bộ lọc báo cáo */}
              <div className="bg-white rounded-none border border-zinc-200 p-5 shadow-sm space-y-4">
                <div>
                  <h4 className="font-black text-sm text-zinc-800">Bộ lọc báo cáo</h4>
                  <p className="text-xs text-zinc-400 mt-0.5 font-semibold">Chọn khoảng thời gian để xem báo cáo.</p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2.5 bg-zinc-50 border border-zinc-200 rounded-none px-4 py-2 text-xs font-bold text-zinc-700 shadow-2xs">
                    <Calendar className="w-4 h-4 text-zinc-500" />
                    <span>
                      {reportPeriod === 'full_year_2026' ? 'Thg 1 01, 2026 - Thg 12 31, 2026' :
                       reportPeriod === 'q1_2026' ? 'Thg 1 01, 2026 - Thg 3 31, 2026' :
                       reportPeriod === 'q2_2026' ? 'Thg 4 01, 2026 - Thg 6 30, 2026' :
                       reportPeriod === 'q3_2026' ? 'Thg 7 01, 2026 - Thg 9 30, 2026' :
                       'Thg 10 01, 2026 - Thg 12 31, 2026'}
                    </span>
                  </div>
                  
                  {/* Interactive Quick Period Selectors */}
                  <select 
                    value={reportPeriod} 
                    onChange={(e) => setReportPeriod(e.target.value)}
                    className="bg-white border border-zinc-200 rounded-none px-3 py-2 text-xs font-bold text-zinc-600 focus:outline-none focus:ring-1 focus:ring-zinc-950 cursor-pointer shadow-2xs"
                  >
                    <option value="full_year_2026">Cả năm 2026</option>
                    <option value="q1_2026">Quý 1, 2026</option>
                    <option value="q2_2026">Quý 2, 2026</option>
                    <option value="q3_2026">Quý 3, 2026</option>
                    <option value="q4_2026">Quý 4, 2026</option>
                  </select>
                </div>
              </div>

              {/* ======================= RENDER: XUẤT-NHẬP-TỒN ======================= */}
              {reportSubTab === 'xuat_nhap_ton' && (
                <div className="space-y-6">
                  {/* Inventory Metric Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div 
                      onClick={() => setSelectedReportMetric('tong_nhap_moi')}
                      className={`rounded-none border p-4 shadow-sm flex flex-col justify-between transition-all cursor-pointer ${
                        selectedReportMetric === 'tong_nhap_moi'
                          ? 'bg-[#E6F0F2]/30 border-[#2B6D7D] ring-1 ring-[#2B6D7D]/30 font-bold'
                          : 'bg-white border-zinc-200 hover:border-zinc-300 hover:shadow-md'
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <span className="text-[11px] font-extrabold text-zinc-500">Tổng TBYT nhập mới</span>
                        <Warehouse className="w-4 h-4 text-zinc-400" />
                      </div>
                      <div className="mt-2">
                        <h3 className="text-3xl font-black text-zinc-900 leading-none">{xuatNhapTonStats.totalImported}</h3>
                        <p className="text-[10px] text-zinc-400 mt-1.5 font-bold">Tài sản nhập kho luỹ kế trong kỳ</p>
                      </div>
                    </div>

                    <div 
                      onClick={() => setSelectedReportMetric('gia_tri_nhap_kho')}
                      className={`rounded-none border p-4 shadow-sm flex flex-col justify-between transition-all cursor-pointer ${
                        selectedReportMetric === 'gia_tri_nhap_kho'
                          ? 'bg-[#E6F0F2]/30 border-[#2B6D7D] ring-1 ring-[#2B6D7D]/30 font-bold'
                          : 'bg-white border-zinc-200 hover:border-zinc-300 hover:shadow-md'
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <span className="text-[11px] font-extrabold text-emerald-600">Giá trị TS nhập kho</span>
                        <Boxes className="w-4 h-4 text-emerald-500" />
                      </div>
                      <div className="mt-2">
                        <h3 className="text-2xl font-black text-emerald-600 leading-none truncate" title={`${xuatNhapTonStats.totalImportedCost.toLocaleString()} đ`}>
                          {xuatNhapTonStats.totalImportedCost.toLocaleString()} đ
                        </h3>
                        <p className="text-[10px] text-zinc-400 mt-1.5 font-bold">Tổng nguyên giá đầu tư ban đầu</p>
                      </div>
                    </div>

                    <div 
                      onClick={() => setSelectedReportMetric('da_ban_giao')}
                      className={`rounded-none border p-4 shadow-sm flex flex-col justify-between transition-all cursor-pointer ${
                        selectedReportMetric === 'da_ban_giao'
                          ? 'bg-[#E6F0F2]/30 border-[#2B6D7D] ring-1 ring-[#2B6D7D]/30 font-bold'
                          : 'bg-white border-zinc-200 hover:border-zinc-300 hover:shadow-md'
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <span className="text-[11px] font-extrabold text-tmmc-light">Đã bàn giao lâm sàng</span>
                        <MapPin className="w-4 h-4 text-tmmc-light" />
                      </div>
                      <div className="mt-2">
                        <h3 className="text-3xl font-black text-tmmc-light leading-none">{xuatNhapTonStats.totalAllocated}</h3>
                        <p className="text-[10px] text-zinc-400 mt-1.5 font-bold">Tỷ lệ phân bổ phòng ban: {xuatNhapTonStats.allocationRate}%</p>
                      </div>
                    </div>

                    <div 
                      onClick={() => setSelectedReportMetric('ton_kho_tong')}
                      className={`rounded-none border p-4 shadow-sm flex flex-col justify-between transition-all cursor-pointer ${
                        selectedReportMetric === 'ton_kho_tong'
                          ? 'bg-[#E6F0F2]/30 border-[#2B6D7D] ring-1 ring-[#2B6D7D]/30 font-bold'
                          : 'bg-white border-zinc-200 hover:border-zinc-300 hover:shadow-md'
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <span className="text-[11px] font-extrabold text-amber-600">Tồn trong kho tổng</span>
                        <Warehouse className="w-4 h-4 text-amber-500" />
                      </div>
                      <div className="mt-2">
                        <h3 className="text-3xl font-black text-amber-600 leading-none">{xuatNhapTonStats.totalInWarehouse}</h3>
                        <p className="text-[10px] text-zinc-400 mt-1.5 font-bold">Dự trữ: {xuatNhapTonStats.totalWarehouseCost.toLocaleString()} đ</p>
                      </div>
                    </div>
                  </div>

                  {/* Inventory Charts */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <Card title="Xu hướng nhập kho & bàn giao lâm sàng theo tháng">
                      <div className="h-72">
                        {chartsRendered && (
                          <ResponsiveContainer width="100%" height={280} minWidth={1} minHeight={1}>
                            <BarChart data={xuatNhapTonStats.monthlyTrendData}>
                              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E4E4E7" />
                              <XAxis dataKey="name" stroke="#71717A" fontSize={10} tickLine={false} />
                              <YAxis stroke="#71717A" fontSize={10} tickLine={false} />
                              <RechartsTooltip />
                              <Legend wrapperStyle={{ fontSize: 11, fontWeight: 'bold' }} />
                              <Bar dataKey="Nhập kho" fill="#2B6D7D" radius={[4, 4, 0, 0]} />
                              <Bar dataKey="Bàn giao" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                            </BarChart>
                          </ResponsiveContainer>
                        )}
                      </div>
                    </Card>

                    <Card title="Cơ cấu tồn kho dự trữ theo nhóm thiết bị y tế">
                      <div className="h-72">
                        {chartsRendered && (
                          <ResponsiveContainer width="100%" height={280} minWidth={1} minHeight={1}>
                            <PieChart>
                              <Pie
                                data={xuatNhapTonStats.categoryDistribution}
                                cx="50%"
                                cy="45%"
                                innerRadius={55}
                                outerRadius={75}
                                paddingAngle={4}
                                dataKey="value"
                              >
                                {xuatNhapTonStats.categoryDistribution.map((entry, index) => (
                                  <Cell key={`cell-${index}`} fill={['#2B6D7D', '#3B82F6', '#10B981', '#F59E0B', '#EF4444'][index % 5]} />
                                ))}
                              </Pie>
                              <RechartsTooltip />
                              <Legend 
                                verticalAlign="bottom" 
                                height={32} 
                                iconType="circle" 
                                iconSize={8}
                                wrapperStyle={{ fontSize: 10, fontWeight: 'bold' }} 
                              />
                            </PieChart>
                          </ResponsiveContainer>
                        )}
                      </div>
                    </Card>
                  </div>
                </div>
              )}

              {/* ======================= RENDER: BẢO TRÌ / SỬA CHỮA ======================= */}
              {reportSubTab === 'bao_tri_sua_chua' && (
                <div className="space-y-6">
                  {/* Grid of 8 stats cards exactly matching the provided screenshot */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    
                    {/* Card 1: Yêu cầu sửa chữa */}
                    <div 
                      onClick={() => {
                        setSelectedReportMetric('yeu_cau_sua_chua');
                        setReportDetailSearch('');
                      }}
                      className={`rounded-none border p-4 shadow-sm flex flex-col justify-between transition-all cursor-pointer ${
                        selectedReportMetric === 'yeu_cau_sua_chua'
                          ? 'bg-[#E6F0F2]/30 border-[#2B6D7D] ring-1 ring-[#2B6D7D]/30 font-bold'
                          : 'bg-white border-zinc-200 hover:border-zinc-300 hover:shadow-md'
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <span className="text-[11px] font-extrabold text-zinc-500">Yêu cầu sửa chữa</span>
                        <Wrench className="w-4 h-4 text-zinc-400" />
                      </div>
                      <div className="mt-2">
                        <h3 className="text-3xl font-black text-zinc-900 leading-none">
                          {baoTriSuaChuaStats.totalRepairs}
                        </h3>
                        <p className="text-[10px] text-zinc-400 mt-1.5 font-bold">Tổng số yêu cầu trong kỳ</p>
                      </div>
                    </div>

                    {/* Card 2: Tỷ lệ hoàn thành (Sửa chữa) */}
                    <div 
                      onClick={() => {
                        setSelectedReportMetric('ty_le_hoan_thanh_sc');
                        setReportDetailSearch('');
                      }}
                      className={`rounded-none border p-4 shadow-sm flex flex-col justify-between transition-all cursor-pointer ${
                        selectedReportMetric === 'ty_le_hoan_thanh_sc'
                          ? 'bg-[#E6F0F2]/30 border-[#2B6D7D] ring-1 ring-[#2B6D7D]/30 font-bold'
                          : 'bg-white border-zinc-200 hover:border-zinc-300 hover:shadow-md'
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <span className="text-[11px] font-extrabold text-zinc-500 font-sans">Tỷ lệ hoàn thành (Sửa chữa)</span>
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      </div>
                      <div className="mt-2">
                        <h3 className="text-3xl font-black text-zinc-900 leading-none">
                          {baoTriSuaChuaStats.repairSuccessRate}%
                        </h3>
                        <p className="text-[10px] text-zinc-400 mt-1.5 font-bold">So với tổng số yêu cầu</p>
                      </div>
                    </div>

                    {/* Card 3: Công việc bảo trì (Kế hoạch) */}
                    <div 
                      onClick={() => {
                        setSelectedReportMetric('ke_hoach_bao_tri');
                        setReportDetailSearch('');
                      }}
                      className={`rounded-none border p-4 shadow-sm flex flex-col justify-between transition-all cursor-pointer ${
                        selectedReportMetric === 'ke_hoach_bao_tri'
                          ? 'bg-[#E6F0F2]/30 border-[#2B6D7D] ring-1 ring-[#2B6D7D]/30 font-bold'
                          : 'bg-white border-zinc-200 hover:border-zinc-300 hover:shadow-md'
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <span className="text-[11px] font-extrabold text-zinc-500">Công việc bảo trì (Kế hoạch)</span>
                        <Clock className="w-4 h-4 text-zinc-400" />
                      </div>
                      <div className="mt-2">
                        <h3 className="text-3xl font-black text-zinc-900 leading-none">
                          {baoTriSuaChuaStats.totalMaintenance}
                        </h3>
                        <p className="text-[10px] text-zinc-400 mt-1.5 font-bold">Tổng công việc trong kỳ</p>
                      </div>
                    </div>

                    {/* Card 4: Tỷ lệ hoàn thành (Bảo trì) */}
                    <div 
                      onClick={() => {
                        setSelectedReportMetric('ty_le_hoan_thanh_bt');
                        setReportDetailSearch('');
                      }}
                      className={`rounded-none border p-4 shadow-sm flex flex-col justify-between transition-all cursor-pointer ${
                        selectedReportMetric === 'ty_le_hoan_thanh_bt'
                          ? 'bg-[#E6F0F2]/30 border-[#2B6D7D] ring-1 ring-[#2B6D7D]/30 font-bold'
                          : 'bg-white border-zinc-200 hover:border-zinc-300 hover:shadow-md'
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <span className="text-[11px] font-extrabold text-zinc-500">Tỷ lệ hoàn thành (Bảo trì)</span>
                        <CheckCircle2 className="w-4 h-4 text-tmmc-light" />
                      </div>
                      <div className="mt-2">
                        <h3 className="text-3xl font-black text-zinc-900 leading-none">
                          {baoTriSuaChuaStats.maintenanceSuccessRate}%
                        </h3>
                        <p className="text-[10px] text-zinc-400 mt-1.5 font-bold">So với kế hoạch</p>
                      </div>
                    </div>

                    {/* Card 5: Tổng chi phí sửa chữa */}
                    <div 
                      onClick={() => {
                        setSelectedReportMetric('tong_chi_phi_sc');
                        setReportDetailSearch('');
                      }}
                      className={`rounded-none border p-4 shadow-sm flex flex-col justify-between transition-all cursor-pointer ${
                        selectedReportMetric === 'tong_chi_phi_sc'
                          ? 'bg-[#E6F0F2]/30 border-[#2B6D7D] ring-1 ring-[#2B6D7D]/30 font-bold'
                          : 'bg-white border-zinc-200 hover:border-zinc-300 hover:shadow-md'
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <span className="text-[11px] font-extrabold text-zinc-500">Tổng chi phí sửa chữa</span>
                        <Wrench className="w-4 h-4 text-zinc-400" />
                      </div>
                      <div className="mt-2">
                        <h3 className="text-xl font-black text-zinc-900 leading-none">
                          {baoTriSuaChuaStats.totalRepairCost.toLocaleString()} đ
                        </h3>
                        <p className="text-[10px] text-zinc-400 mt-1.5 font-bold">Tổng chi phí sửa chữa trong kỳ</p>
                      </div>
                    </div>

                    {/* Card 6: Chi phí TB ca hoàn thành */}
                    <div 
                      onClick={() => {
                        setSelectedReportMetric('chi_phi_tb_sc');
                        setReportDetailSearch('');
                      }}
                      className={`rounded-none border p-4 shadow-sm flex flex-col justify-between transition-all cursor-pointer ${
                        selectedReportMetric === 'chi_phi_tb_sc'
                          ? 'bg-[#E6F0F2]/30 border-[#2B6D7D] ring-1 ring-[#2B6D7D]/30 font-bold'
                          : 'bg-white border-zinc-200 hover:border-zinc-300 hover:shadow-md'
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <span className="text-[11px] font-extrabold text-zinc-500">Chi phí TB ca hoàn thành</span>
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      </div>
                      <div className="mt-2">
                        <h3 className="text-xl font-black text-zinc-900 leading-none">
                          {baoTriSuaChuaStats.averageRepairCost.toLocaleString()} đ
                        </h3>
                        <p className="text-[10px] text-zinc-400 mt-1.5 font-bold">Trung bình các ca có ghi nhận chi phí</p>
                      </div>
                    </div>

                    {/* Card 7: Có ghi nhận chi phí */}
                    <div 
                      onClick={() => {
                        setSelectedReportMetric('co_ghi_nhan_chi_phi');
                        setReportDetailSearch('');
                      }}
                      className={`rounded-none border p-4 shadow-sm flex flex-col justify-between transition-all cursor-pointer ${
                        selectedReportMetric === 'co_ghi_nhan_chi_phi'
                          ? 'bg-[#E6F0F2]/30 border-[#2B6D7D] ring-1 ring-[#2B6D7D]/30 font-bold'
                          : 'bg-white border-zinc-200 hover:border-zinc-300 hover:shadow-md'
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <span className="text-[11px] font-extrabold text-zinc-500">Có ghi nhận chi phí</span>
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      </div>
                      <div className="mt-2">
                        <h3 className="text-3xl font-black text-zinc-900 leading-none">
                          {baoTriSuaChuaStats.countWithCost}
                        </h3>
                        <p className="text-[10px] text-zinc-400 mt-1.5 font-bold">ca hoàn thành đã ghi nhận</p>
                      </div>
                    </div>

                    {/* Card 8: Thiếu chi phí */}
                    <div 
                      onClick={() => {
                        setSelectedReportMetric('thieu_chi_phi');
                        setReportDetailSearch('');
                      }}
                      className={`rounded-none border p-4 shadow-sm flex flex-col justify-between transition-all cursor-pointer ${
                        selectedReportMetric === 'thieu_chi_phi'
                          ? 'bg-[#E6F0F2]/30 border-[#2B6D7D] ring-1 ring-[#2B6D7D]/30 font-bold'
                          : 'bg-white border-zinc-200 hover:border-zinc-300 hover:shadow-md'
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <span className="text-[11px] font-extrabold text-zinc-500">Thiếu chi phí</span>
                        <Clock className="w-4 h-4 text-amber-500" />
                      </div>
                      <div className="mt-2">
                        <h3 className="text-3xl font-black text-zinc-900 leading-none">
                          {baoTriSuaChuaStats.countMissingCost}
                        </h3>
                        <p className="text-[10px] text-zinc-400 mt-1.5 font-bold">ca hoàn thành chưa ghi nhận</p>
                      </div>
                    </div>

                  </div>

                  {/* Two Charts from screenshot: Area Chart for trend, Donut Chart for status distribution */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    
                    {/* Xu hướng sửa chữa theo thời gian */}
                    <Card title="Xu hướng sửa chữa theo thời gian">
                      <p className="text-[10px] text-zinc-400 font-semibold mb-4">Số lượng yêu cầu sửa chữa và hoàn thành theo tháng.</p>
                      <div className="h-72">
                        {chartsRendered && (
                          <ResponsiveContainer width="100%" height={280} minWidth={1} minHeight={1}>
                            <LineChart data={baoTriSuaChuaStats.monthlyTrend}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                              <XAxis dataKey="name" stroke="#94A3B8" fontSize={10} tickLine={false} />
                              <YAxis stroke="#94A3B8" fontSize={10} tickLine={false} />
                              <RechartsTooltip />
                              <Legend wrapperStyle={{ fontSize: 11, fontWeight: 'bold' }} />
                              <Line type="monotone" dataKey="Yêu cầu" stroke="#E05A36" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                              <Line type="monotone" dataKey="Hoàn thành" stroke="#0EA5E9" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                            </LineChart>
                          </ResponsiveContainer>
                        )}
                      </div>
                    </Card>

                    {/* Tình trạng yêu cầu sửa chữa */}
                    <Card title="Tình trạng yêu cầu sửa chữa">
                      <p className="text-[10px] text-zinc-400 font-semibold mb-4">Phân bổ các yêu cầu sửa chữa theo trạng thái.</p>
                      <div className="h-72 flex flex-col items-center justify-center">
                        {chartsRendered && (
                          <ResponsiveContainer width="100%" height={250} minWidth={1} minHeight={1}>
                            <PieChart>
                              <Pie
                                data={baoTriSuaChuaStats.repairStatusData}
                                cx="50%"
                                cy="45%"
                                innerRadius={55}
                                outerRadius={75}
                                paddingAngle={4}
                                dataKey="value"
                              >
                                {baoTriSuaChuaStats.repairStatusData.map((entry, index) => (
                                  <Cell key={`cell-${index}`} fill={entry.fill} />
                                ))}
                              </Pie>
                              <RechartsTooltip />
                              <Legend 
                                verticalAlign="bottom" 
                                height={32} 
                                iconType="circle" 
                                iconSize={8}
                                wrapperStyle={{ fontSize: 11, fontWeight: 'bold' }} 
                              />
                            </PieChart>
                          </ResponsiveContainer>
                        )}
                        <div className="text-center mt-2">
                          <p className="text-xs font-bold text-zinc-500">Hoàn thành: <span className="text-[#E05A36] font-black">{baoTriSuaChuaStats.completedRepairs} ca ({baoTriSuaChuaStats.repairSuccessRate}%)</span></p>
                        </div>
                      </div>
                    </Card>

                  </div>
                </div>
              )}

              {/* ======================= RENDER: SỬ DỤNG THIẾT BỊ ======================= */}
              {reportSubTab === 'su_dung' && (
                <div className="space-y-6">
                  {/* Usage Metric Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div 
                      onClick={() => {
                        setSelectedReportMetric('dang_van_hanh');
                        setReportDetailSearch('');
                      }}
                      className={`rounded-none border p-4 shadow-sm flex flex-col justify-between transition-all cursor-pointer ${
                        selectedReportMetric === 'dang_van_hanh'
                          ? 'bg-[#E6F0F2]/30 border-[#2B6D7D] ring-1 ring-[#2B6D7D]/30 font-bold'
                          : 'bg-white border-zinc-200 hover:border-zinc-300 hover:shadow-md'
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <span className="text-[11px] font-extrabold text-emerald-600">Hiệu suất sử dụng TB bình quân</span>
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      </div>
                      <div className="mt-2">
                        <h3 className="text-3xl font-black text-emerald-600 leading-none">{suDungStats.usageRate}%</h3>
                        <p className="text-[10px] text-zinc-400 mt-1.5 font-bold">Tỷ lệ TBYT đang vận hành thực tế</p>
                      </div>
                    </div>

                    <div 
                      onClick={() => {
                        setSelectedReportMetric('su_dung_nhieu_nhat');
                        setReportDetailSearch('');
                      }}
                      className={`rounded-none border p-4 shadow-sm flex flex-col justify-between transition-all cursor-pointer ${
                        selectedReportMetric === 'su_dung_nhieu_nhat'
                          ? 'bg-[#E6F0F2]/30 border-[#2B6D7D] ring-1 ring-[#2B6D7D]/30 font-bold'
                          : 'bg-white border-zinc-200 hover:border-zinc-300 hover:shadow-md'
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <span className="text-[11px] font-extrabold text-tmmc-light">Khoa phòng sử dụng nhiều nhất</span>
                        <MapPin className="w-4 h-4 text-tmmc-light" />
                      </div>
                      <div className="mt-2">
                        <h3 className="text-xl font-black text-tmmc-light leading-none truncate" title={suDungStats.topDeptName}>
                          {suDungStats.topDeptName}
                        </h3>
                        <p className="text-[10px] text-zinc-400 mt-1.5 font-bold">Sở hữu {suDungStats.topDeptCount} trang thiết bị</p>
                      </div>
                    </div>

                    <div 
                      onClick={() => {
                        setSelectedReportMetric('hao_hong_nhieu');
                        setReportDetailSearch('');
                      }}
                      className={`rounded-none border p-4 shadow-sm flex flex-col justify-between transition-all cursor-pointer ${
                        selectedReportMetric === 'hao_hong_nhieu'
                          ? 'bg-[#E6F0F2]/30 border-[#2B6D7D] ring-1 ring-[#2B6D7D]/30 font-bold'
                          : 'bg-white border-zinc-200 hover:border-zinc-300 hover:shadow-md'
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <span className="text-[11px] font-extrabold text-red-600">Hao hỏng/sự cố nhiều nhất</span>
                        <Wrench className="w-4 h-4 text-red-500" />
                      </div>
                      <div className="mt-2">
                        <h3 className="text-lg font-black text-red-600 leading-tight line-clamp-1">
                          Máy theo dõi bệnh nhân
                        </h3>
                        <p className="text-[10px] text-zinc-400 mt-1.5 font-bold">Tần suất sự cố: 2 ca/năm</p>
                      </div>
                    </div>

                    <div 
                      onClick={() => {
                        setSelectedReportMetric('chi_so_hao_mon');
                        setReportDetailSearch('');
                      }}
                      className={`rounded-none border p-4 shadow-sm flex flex-col justify-between transition-all cursor-pointer ${
                        selectedReportMetric === 'chi_so_hao_mon'
                          ? 'bg-[#E6F0F2]/30 border-[#2B6D7D] ring-1 ring-[#2B6D7D]/30 font-bold'
                          : 'bg-white border-zinc-200 hover:border-zinc-300 hover:shadow-md'
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <span className="text-[11px] font-extrabold text-zinc-500">Chỉ số hao mòn TB toàn viện</span>
                        <Clock className="w-4 h-4 text-zinc-400" />
                      </div>
                      <div className="mt-2">
                        <h3 className="text-3xl font-black text-zinc-900 leading-none">24.5%</h3>
                        <p className="text-[10px] text-zinc-400 mt-1.5 font-bold">Mức khấu hao hao mòn lũy kế</p>
                      </div>
                    </div>
                  </div>

                  {/* Usage & Status distribution charts */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <Card title="Số lượng trang thiết bị y tế bàn giao theo Khoa/Phòng">
                      <div className="h-72">
                        {chartsRendered && (
                          <ResponsiveContainer width="100%" height={280} minWidth={1} minHeight={1}>
                            <BarChart data={suDungStats.departmentDistribution}>
                              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E4E4E7" />
                              <XAxis dataKey="name" stroke="#71717A" fontSize={9} tickLine={false} />
                              <YAxis stroke="#71717A" fontSize={10} tickLine={false} />
                              <RechartsTooltip />
                              <Bar dataKey="Số lượng TBYT" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                            </BarChart>
                          </ResponsiveContainer>
                        )}
                      </div>
                    </Card>

                    <Card title="Trạng thái hoạt động của trang thiết bị toàn viện">
                      <div className="h-72">
                        {chartsRendered && (
                          <ResponsiveContainer width="100%" height={280} minWidth={1} minHeight={1}>
                            <PieChart>
                              <Pie
                                data={suDungStats.statusBreakdown}
                                cx="50%"
                                cy="45%"
                                innerRadius={55}
                                outerRadius={75}
                                paddingAngle={4}
                                dataKey="value"
                              >
                                {suDungStats.statusBreakdown.map((entry, index) => (
                                  <Cell key={`cell-${index}`} fill={entry.fill} />
                                ))}
                              </Pie>
                              <RechartsTooltip />
                              <Legend 
                                verticalAlign="bottom" 
                                height={32} 
                                iconType="circle" 
                                iconSize={8}
                                wrapperStyle={{ fontSize: 10, fontWeight: 'bold' }} 
                              />
                            </PieChart>
                          </ResponsiveContainer>
                        )}
                      </div>
                    </Card>
                  </div>
                </div>
              )}

              {/* Detailed Interactive Data Table below summary metric cards & charts */}
              <div className="mt-8">
                <Card title={
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 w-full">
                    <div className="flex items-center gap-2">
                      <ClipboardList className="w-5 h-5 text-[#2B6D7D]" />
                      <div className="text-left">
                        <span className="text-zinc-400 text-[9px] uppercase font-bold tracking-wider block">Bảng số liệu chi tiết tự động</span>
                        <span className="text-xs font-black text-zinc-900 uppercase">
                          {getReportMetricTitle()}
                        </span>
                      </div>
                    </div>
                    
                    {/* Search input for the detail table */}
                    <div className="relative w-full sm:w-72">
                      <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        placeholder="Tìm trong bảng báo cáo..."
                        value={reportDetailSearch}
                        onChange={(e) => setReportDetailSearch(e.target.value)}
                        className="w-full pl-9 pr-8 py-1.5 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-bold focus:outline-none focus:ring-1 focus:ring-zinc-950 transition-all placeholder:text-zinc-400"
                      />
                      {reportDetailSearch && (
                        <button
                          onClick={() => setReportDetailSearch('')}
                          className="absolute right-3 top-2 text-zinc-400 hover:text-zinc-600 font-bold text-sm"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  </div>
                }>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-zinc-50 border-b border-zinc-200 text-[10px] font-extrabold text-zinc-400 uppercase tracking-widest">
                          <th className="px-6 py-4">Mã số</th>
                          <th className="px-6 py-4">Tên thiết bị / Nghiệp vụ</th>
                          <th className="px-6 py-4">Phân loại / Hình thức</th>
                          <th className="px-6 py-4">Ngày ghi nhận</th>
                          <th className="px-6 py-4">Trạng thái</th>
                          <th className="px-6 py-4">
                            {reportDetailList[0]?.additionalLabel1 || 'Thông tin lâm sàng'}
                          </th>
                          <th className="px-6 py-4 text-right">
                            {reportDetailList[0]?.additionalLabel2 || 'Chi phí / Giá trị'}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-150 text-xs font-medium text-zinc-700">
                        {reportDetailList
                          .filter(item => {
                            if (!reportDetailSearch.trim()) return true;
                            const q = reportDetailSearch.toLowerCase();
                            return (
                              item.code.toLowerCase().includes(q) ||
                              item.name.toLowerCase().includes(q) ||
                              item.typeOrCategory.toLowerCase().includes(q) ||
                              item.status.toLowerCase().includes(q) ||
                              item.additionalValue1.toLowerCase().includes(q) ||
                              item.additionalValue2.toLowerCase().includes(q)
                            );
                          })
                          .map((item, idx) => (
                            <tr key={item.id + idx} className="hover:bg-zinc-50/50 transition-colors even:bg-zinc-50/20">
                              <td className="px-6 py-4">
                                <span className="font-extrabold text-zinc-900 block font-mono bg-zinc-100/50 px-2 py-0.5 rounded border border-zinc-150 w-fit">
                                  {item.code}
                                </span>
                              </td>
                              <td className="px-6 py-4 font-black text-zinc-800">
                                {item.name}
                              </td>
                              <td className="px-6 py-4">
                                <Badge variant="purple">
                                  {item.typeOrCategory}
                                </Badge>
                              </td>
                              <td className="px-6 py-4 font-mono font-semibold text-zinc-500">
                                {item.date}
                              </td>
                              <td className="px-6 py-4">
                                <Badge variant={
                                  item.status.includes('Đang vận hành') || item.status.includes('Đã bảo dưỡng') || item.status.includes('Đã hoàn thành') || item.status.includes('Hoàn thành') ? 'success' :
                                  item.status.includes('Báo hỏng') || item.status.includes('Đã hủy') || item.status.includes('Hủy') ? 'danger' :
                                  item.status.includes('Bảo dưỡng') || item.status.includes('Đang sửa chữa') || item.status.includes('Sửa chữa') ? 'warning' : 'info'
                                }>
                                  {item.status.toUpperCase()}
                                </Badge>
                              </td>
                              <td className="px-6 py-4 font-semibold text-zinc-600 max-w-xs truncate" title={item.additionalValue1}>
                                {item.additionalValue1}
                              </td>
                              <td className="px-6 py-4 text-right font-mono font-black text-zinc-900">
                                {item.additionalValue2}
                              </td>
                            </tr>
                          ))}
                        {reportDetailList.length === 0 && (
                          <tr>
                            <td colSpan={7} className="py-16 text-center text-zinc-400 italic font-bold text-[10px] uppercase tracking-wider">
                              Không có dữ liệu chi tiết phù hợp với khoảng thời gian đã chọn.
                            </td>
                          </tr>
                        )}
                        {reportDetailList.length > 0 && reportDetailList.filter(item => {
                          if (!reportDetailSearch.trim()) return true;
                          const q = reportDetailSearch.toLowerCase();
                          return (
                            item.code.toLowerCase().includes(q) ||
                            item.name.toLowerCase().includes(q) ||
                            item.typeOrCategory.toLowerCase().includes(q) ||
                            item.status.toLowerCase().includes(q) ||
                            item.additionalValue1.toLowerCase().includes(q) ||
                            item.additionalValue2.toLowerCase().includes(q)
                          );
                        }).length === 0 && (
                          <tr>
                            <td colSpan={7} className="py-16 text-center text-zinc-400 italic font-bold text-[10px] uppercase tracking-wider">
                              Không tìm thấy kết quả phù hợp với từ khóa tìm kiếm.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  
                  {/* Footer count summary */}
                  <div className="p-4 bg-zinc-50 border-t border-zinc-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-500 font-bold font-mono">
                    <div>
                      Hiển thị <span className="text-[#2B6D7D] font-black">{
                        reportDetailList.filter(item => {
                          if (!reportDetailSearch.trim()) return true;
                          const q = reportDetailSearch.toLowerCase();
                          return (
                            item.code.toLowerCase().includes(q) ||
                            item.name.toLowerCase().includes(q) ||
                            item.typeOrCategory.toLowerCase().includes(q) ||
                            item.status.toLowerCase().includes(q) ||
                            item.additionalValue1.toLowerCase().includes(q) ||
                            item.additionalValue2.toLowerCase().includes(q)
                          );
                        }).length
                      }</span> trên <span className="text-zinc-900">{reportDetailList.length}</span> bản ghi chi tiết.
                    </div>
                    <div className="text-zinc-400 text-[10px] uppercase font-black">
                      Nhấp chọn các thẻ chỉ số phía trên để chuyển đổi dữ liệu chi tiết tương ứng
                    </div>
                  </div>
                </Card>
              </div>

            </div>
          )}

          {/* ======================= TAB 13: NHẬT KÝ HOẠT ĐỘNG ======================= */}
          {activeSubTab === 'logs' && (
            <Card title="Nhật ký kiểm toán hoạt động trang thiết bị y tế">
              <div className="bg-white rounded-none overflow-hidden border border-zinc-200">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-zinc-50 border-b border-zinc-200 text-[10px] font-extrabold text-zinc-400 uppercase tracking-widest">
                        <th className="px-6 py-4">Thời gian</th>
                        <th className="px-6 py-4">Thiết bị tác động</th>
                        <th className="px-6 py-4">Hành vi</th>
                        <th className="px-6 py-4">Nhân sự thực hiện</th>
                        <th className="px-6 py-4">Chi tiết biên bản</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-150 text-xs font-medium text-zinc-700">
                      {logs.map(log => (
                        <tr key={log.id} className="hover:bg-zinc-50/50">
                          <td className="px-6 py-4 text-zinc-500 font-mono">
                            {log.timestamp ? format(log.timestamp.toDate(), 'dd/MM/yyyy HH:mm:ss') : '---'}
                          </td>
                          <td className="px-6 py-4">
                            <span className="font-extrabold text-zinc-900 block">{log.deviceName}</span>
                            <span className="text-[10px] text-zinc-400 font-mono">CODE: {log.deviceCode}</span>
                          </td>
                          <td className="px-6 py-4">
                            <Badge variant={
                              log.actionType === 'import' ? 'success' :
                              log.actionType === 'export' ? 'info' :
                              log.actionType === 'transfer' ? 'purple' : 'warning'
                            }>
                              {log.actionType.toUpperCase()}
                            </Badge>
                          </td>
                          <td className="px-6 py-4 font-bold">
                            {log.operatorName}
                            <span className="block text-[9px] text-zinc-400 font-mono">{log.operatorEmail}</span>
                          </td>
                          <td className="px-6 py-4 font-medium text-zinc-600">
                            {log.details}
                          </td>
                        </tr>
                      ))}
                      {logs.length === 0 && (
                        <tr>
                          <td colSpan={5} className="py-16 text-center text-zinc-400 italic">
                            Chưa có lịch sử hoạt động nào được ghi nhận.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </Card>
          )}
            </>
          )}
        </div>
      )}

      {/* ================================================================================= */}
      {/* DIALOGS / FORM MODALS */}
      {/* ================================================================================= */}
      
      {/* 1. Detail / Depreciation Projection Modal */}
      <Modal isOpen={showDetailModal} onClose={() => setShowDetailModal(false)} title="Hồ sơ chi tiết & Khấu hao hao mòn thiết bị y tế" maxWidth="max-w-2xl">
        {selectedDevice && (
          <div className="space-y-6">
            <div className="flex gap-4">
              <div className="w-24 h-24 bg-zinc-100 rounded-none border border-zinc-200 overflow-hidden shrink-0">
                {selectedDevice.imageUrl ? (
                  <img src={selectedDevice.imageUrl} alt={selectedDevice.name} className="w-full h-full object-cover" />
                ) : (
                  <Activity className="w-8 h-8 text-zinc-400 m-8" />
                )}
              </div>
              <div>
                <h3 className="text-lg font-black text-zinc-900">{selectedDevice.name}</h3>
                <div className="grid grid-cols-2 gap-x-4 mt-2 text-xs">
                  <div><span className="text-zinc-400 font-semibold">Mã thiết bị:</span> <span className="font-extrabold text-zinc-800">{selectedDevice.code}</span></div>
                  <div><span className="text-zinc-400 font-semibold">Sổ Serial:</span> <span className="font-extrabold text-zinc-800">{selectedDevice.serialNumber}</span></div>
                  <div><span className="text-zinc-400 font-semibold">Model:</span> <span className="font-extrabold text-zinc-800">{selectedDevice.model}</span></div>
                  <div><span className="text-zinc-400 font-semibold">Vị trí khoa:</span> <span className="font-bold text-zinc-800">{selectedDevice.departmentName}</span></div>
                </div>
              </div>
            </div>

            {/* Depreciation Table */}
            <div className="bg-zinc-50 p-4 rounded-none border border-zinc-200/50">
              <h4 className="text-xs font-extrabold text-zinc-900 uppercase tracking-wider mb-3">Thông số Kế hoạch Khấu hao tháng/năm</h4>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                <div>
                  <span className="text-zinc-400 font-semibold block">Nguyên giá:</span>
                  <span className="font-bold text-zinc-900">{selectedDevice.cost.toLocaleString()} VND</span>
                </div>
                <div>
                  <span className="text-zinc-400 font-semibold block">Khấu hao lũy kế:</span>
                  <span className="font-bold text-rose-600">-{calculateDepreciation(selectedDevice).accumulated.toLocaleString()} VND</span>
                </div>
                <div>
                  <span className="text-zinc-400 font-semibold block">Giá trị còn lại:</span>
                  <span className="font-bold text-emerald-600">{calculateDepreciation(selectedDevice).currentBookValue.toLocaleString()} VND</span>
                </div>
                <div>
                  <span className="text-zinc-400 font-semibold block">Thời gian còn lại:</span>
                  <span className="font-bold text-zinc-900">{calculateDepreciation(selectedDevice).monthsRemaining} tháng / {selectedDevice.usefulLifeMonths} tháng</span>
                </div>
              </div>
            </div>

            {/* Simulated schedule of straight-line monthly depreciation */}
            <div className="space-y-2">
              <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Bảng kế hoạch hao mòn tuyến tính (12 tháng gần nhất)</span>
              <div className="max-h-48 overflow-y-auto border border-zinc-200 rounded-none divide-y divide-zinc-100 text-xs">
                {Array.from({ length: 12 }).map((_, idx) => {
                  const mAmount = Math.round((selectedDevice.cost - selectedDevice.salvageValue) / selectedDevice.usefulLifeMonths);
                  const mDate = format(addMonths(parseISO(selectedDevice.purchaseDate), idx), 'MM/yyyy');
                  const acc = mAmount * (idx + 1);
                  const remaining = selectedDevice.cost - acc;

                  return (
                    <div key={idx} className="p-3 flex justify-between hover:bg-zinc-50">
                      <span className="font-bold font-mono text-zinc-600">Tháng thứ {idx + 1} ({mDate})</span>
                      <div className="flex gap-4 font-mono font-bold text-right">
                        <span className="text-zinc-400">Trích khấu hao: {mAmount.toLocaleString()} VND</span>
                        <span className="text-rose-600">Hao mòn LK: -{acc.toLocaleString()} VND</span>
                        <span className="text-emerald-600">Còn lại: {Math.max(0, remaining).toLocaleString()} VND</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end pt-4 border-t border-zinc-150">
              <Button onClick={() => setShowDetailModal(false)}>Đóng hồ sơ</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Edit Device Modal */}
      <Modal isOpen={showEditModal} onClose={() => { setShowEditModal(false); setEditingDevice(null); }} title="Hiệu chỉnh Hồ sơ Thiết bị Y tế" maxWidth="max-w-4xl">
        {editingDevice && (
          <form onSubmit={handleUpdateDevice} className="space-y-6">
            <div className="max-h-[70vh] overflow-y-auto pr-2 space-y-6">
              
              {/* SECTION 1: CORE FIELDS */}
              <div className="space-y-4">
                <h4 className="text-xs font-black text-zinc-800 uppercase tracking-widest border-b border-zinc-150 pb-2">1. Thông tin Nhận diện & Hành chính</h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1.5 col-span-1">
                    <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Tên thiết bị y tế</label>
                    <div className="flex flex-col gap-1.5">
                      <SearchableSelect
                        options={[
                          { label: "-- Chọn tên thiết bị mẫu --", value: "" },
                          ...uniqueStandardNames.filter(n => n.categoryId === editingDevice.categoryId).map(n => ({
                            label: n.name,
                            value: n.name
                          })),
                          { label: "✍️ Nhập tên khác (Tùy chọn)...", value: "custom_type" }
                        ]}
                        value={uniqueStandardNames.some(n => n.name === editingDevice.name && n.categoryId === editingDevice.categoryId) ? editingDevice.name : (editingDevice.name ? 'custom_type' : '')}
                        onChange={(val) => {
                          if (val === 'custom_type') {
                            setEditingDevice(prev => prev ? ({ ...prev, name: '' }) : null);
                          } else {
                            setEditingDevice(prev => prev ? ({ ...prev, name: val }) : null);
                          }
                        }}
                        placeholder="Chọn hoặc gõ tìm kiếm..."
                        inputClassName="text-xs font-semibold py-2"
                      />
                      
                      {/* Show custom text input if 'custom_type' or not found in standard names */}
                      {(!uniqueStandardNames.some(n => n.name === editingDevice.name && n.categoryId === editingDevice.categoryId) || editingDevice.name === '') && (
                        <input
                          type="text"
                          placeholder="Nhập tên thiết bị y tế..."
                          value={editingDevice.name}
                          onChange={(e) => setEditingDevice(prev => prev ? ({ ...prev, name: e.target.value }) : null)}
                          className="w-full px-3 py-1.5 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-semibold focus:outline-none focus:border-zinc-950"
                          required
                        />
                      )}
                    </div>
                  </div>
                  <Input 
                    label="Mã định danh thiết bị" 
                    placeholder="Ví dụ: SGH700021"
                    value={editingDevice.code || ''}
                    disabled
                  />
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Danh mục phân loại TBYT</label>
                    <select 
                      className="w-full px-3 py-2 rounded-none border border-zinc-200 bg-white text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-zinc-950"
                      value={editingDevice.categoryId}
                      onChange={(e) => setEditingDevice(prev => prev ? ({ ...prev, categoryId: e.target.value, categoryName: deviceCategories.find(c => c.id === e.target.value)?.name || '' }) : null)}
                    >
                      {deviceCategories.map(c => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <Input 
                    label="Model máy" 
                    placeholder="Model..."
                    value={editingDevice.model || ''}
                    onChange={(e) => setEditingDevice(prev => prev ? ({ ...prev, model: e.target.value }) : null)}
                    required
                  />
                  <Input 
                    label="Số Serial" 
                    placeholder="Serial..."
                    value={editingDevice.serialNumber || ''}
                    onChange={(e) => setEditingDevice(prev => prev ? ({ ...prev, serialNumber: e.target.value }) : null)}
                    required
                  />
                  <Input 
                    label="Hãng sản xuất" 
                    placeholder="Hãng..."
                    value={editingDevice.manufacturer || ''}
                    onChange={(e) => setEditingDevice(prev => prev ? ({ ...prev, manufacturer: e.target.value }) : null)}
                  />
                  <Input 
                    label="Nước sản xuất / Xuất xứ" 
                    placeholder="Xuất xứ..."
                    value={editingDevice.origin || ''}
                    onChange={(e) => setEditingDevice(prev => prev ? ({ ...prev, origin: e.target.value }) : null)}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <Input 
                    label="Năm sản xuất" 
                    placeholder="Ví dụ: 2021"
                    value={editingDevice.yearManufacture || ''}
                    onChange={(e) => setEditingDevice(prev => prev ? ({ ...prev, yearManufacture: e.target.value }) : null)}
                  />
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Nhà cung cấp / Đơn vị phân phối</label>
                    <select 
                      className="w-full px-3 py-2 rounded-none border border-zinc-200 bg-white text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-zinc-950"
                      value={editingDevice.supplier || ''}
                      onChange={(e) => setEditingDevice(prev => prev ? ({ ...prev, supplier: e.target.value }) : null)}
                    >
                      <option value="">-- Chọn Nhà cung cấp --</option>
                      <option value="GE Healthcare Vietnam">GE Healthcare Vietnam</option>
                      <option value="Siemens Healthineers Vietnam">Siemens Healthineers Vietnam</option>
                      <option value="Philips Healthcare Vietnam">Philips Healthcare Vietnam</option>
                      <option value="Công ty TNHH Thiết bị Y tế Sài Gòn (SGM)">Công ty TNHH Thiết bị Y tế Sài Gòn (SGM)</option>
                      <option value="Công ty Cổ phần Thiết bị Y tế Minh Tâm">Công ty Cổ phần Thiết bị Y tế Minh Tâm</option>
                      <option value="Công ty Cổ phần Thiết bị Y tế Việt Nhật (JVC)">Công ty Cổ phần Thiết bị Y tế Việt Nhật (JVC)</option>
                      {supplierStats.filter(s => s.name !== 'Chưa xác định / Khác' && !["GE Healthcare Vietnam", "Siemens Healthineers Vietnam", "Philips Healthcare Vietnam", "Công ty TNHH Thiết bị Y tế Sài Gòn (SGM)", "Công ty Cổ phần Thiết bị Y tế Minh Tâm", "Công ty Cổ phần Thiết bị Y tế Việt Nhật (JVC)"].includes(s.name)).map(s => (
                        <option key={s.name} value={s.name}>{s.name}</option>
                      ))}
                      <option value="Khác">Nhà cung cấp khác...</option>
                    </select>
                    {editingDevice.supplier === 'Khác' && (
                      <input
                        type="text"
                        placeholder="Nhập tên nhà cung cấp khác..."
                        className="w-full mt-1.5 px-3 py-2 rounded-none border border-zinc-200 bg-white text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-zinc-950"
                        onChange={(e) => setEditingDevice(prev => prev ? ({ ...prev, supplier: e.target.value }) : null)}
                      />
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Dạng sở hữu</label>
                    <select 
                      className="w-full px-3 py-2 rounded-none border border-zinc-200 bg-white text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-zinc-950"
                      value={editingDevice.ownershipType}
                      onChange={(e) => setEditingDevice(prev => prev ? ({ ...prev, ownershipType: e.target.value }) : null)}
                    >
                      <option value="Sở hữu/ Owned">Sở hữu/ Owned</option>
                      <option value="Được tặng/ Donated">Được tặng/ Donated</option>
                      <option value="Máy đặt/ Placed">Máy đặt/ Placed</option>
                      <option value="Khác/ Others">Khác/ Others</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Mức độ quan trọng</label>
                    <select 
                      className="w-full px-3 py-2 rounded-none border border-zinc-200 bg-white text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-zinc-950"
                      value={editingDevice.criticalityLevel}
                      onChange={(e) => setEditingDevice(prev => prev ? ({ ...prev, criticalityLevel: e.target.value }) : null)}
                    >
                      <option value="Thấp/ Low">Thấp/ Low</option>
                      <option value="Trung bình/ Medium">Trung bình/ Medium</option>
                      <option value="Cao/ High">Cao/ High</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* SECTION 2: OPERATION & MAINTENANCE */}
              <div className="space-y-4">
                <h4 className="text-xs font-black text-zinc-800 uppercase tracking-widest border-b border-zinc-150 pb-2">2. Quản lý Vận hành, Lắp đặt & Bảo dưỡng</h4>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Nơi lắp đặt tại bệnh viện (Khoa/Phòng)</label>
                    <select 
                      className="w-full px-3 py-2 rounded-none border border-zinc-200 bg-white text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-zinc-950"
                      value={editingDevice.installationLocation || ''}
                      onChange={(e) => setEditingDevice(prev => prev ? ({ ...prev, installationLocation: e.target.value }) : null)}
                    >
                      <option value="">-- Chọn Khoa/Phòng lắp đặt --</option>
                      {departments.map(dept => (
                        <option key={dept.id} value={dept.name}>{dept.name}</option>
                      ))}
                    </select>
                  </div>
                  <Input 
                    label="Hệ thống kết nối liên quan" 
                    placeholder="HIS, PACS..."
                    value={editingDevice.connectedSystems || ''}
                    onChange={(e) => setEditingDevice(prev => prev ? ({ ...prev, connectedSystems: e.target.value }) : null)}
                  />
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Bên cung cấp dịch vụ bảo trì</label>
                    <select 
                      className="w-full px-3 py-2 rounded-none border border-zinc-200 bg-white text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-zinc-950"
                      value={editingDevice.serviceProvider}
                      onChange={(e) => setEditingDevice(prev => prev ? ({ ...prev, serviceProvider: e.target.value }) : null)}
                    >
                      <option value="Nội bộ/ Internal">Nội bộ/ Internal</option>
                      <option value="Bên thứ 3/ 3rd Party">Bên thứ 3/ 3rd Party</option>
                      <option value="Đại diện chính hãng/ OEM">Đại diện chính hãng/ OEM</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Tần suất bảo trì định kì</label>
                    <select 
                      className="w-full px-3 py-2 rounded-none border border-zinc-200 bg-white text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-zinc-950"
                      value={editingDevice.pmFrequency}
                      onChange={(e) => setEditingDevice(prev => prev ? ({ ...prev, pmFrequency: e.target.value }) : null)}
                    >
                      <option value="Hàng tháng/ Monthly">Hàng tháng/ Monthly</option>
                      <option value="Hàng quý/ Quaterly">Hàng quý/ Quaterly</option>
                      <option value="Hàng nửa năm/ Semi-annually">Hàng nửa năm/ Semi-annually</option>
                      <option value="Hàng năm/ Annually">Hàng năm/ Annually</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <Input 
                    label="Ngày lắp đặt máy" 
                    type="date"
                    value={editingDevice.installationDate || ''}
                    onChange={(e) => setEditingDevice(prev => prev ? ({ ...prev, installationDate: e.target.value }) : null)}
                  />
                  <Input 
                    label="Ngày bảo trì gần nhất" 
                    type="date"
                    value={editingDevice.lastPmDate || ''}
                    onChange={(e) => setEditingDevice(prev => prev ? ({ ...prev, lastPmDate: e.target.value }) : null)}
                  />
                  <Input 
                    label="Ngày bảo trì tiếp theo" 
                    type="date"
                    value={editingDevice.nextPmDate || ''}
                    onChange={(e) => setEditingDevice(prev => prev ? ({ ...prev, nextPmDate: e.target.value }) : null)}
                  />
                  <Input 
                    label="Thời hạn bảo hành" 
                    placeholder="Thời hạn..."
                    value={editingDevice.warrantyPeriod || ''}
                    onChange={(e) => setEditingDevice(prev => prev ? ({ ...prev, warrantyPeriod: e.target.value }) : null)}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <Input 
                    label="Tình trạng hiệu chuẩn" 
                    placeholder="Bức xạ, áp suất..."
                    value={editingDevice.calibrationStatus || ''}
                    onChange={(e) => setEditingDevice(prev => prev ? ({ ...prev, calibrationStatus: e.target.value }) : null)}
                  />
                  <Input 
                    label="Hiệu suất hoạt động (Uptime %)" 
                    placeholder="Ví dụ: 98%"
                    value={editingDevice.uptimePercent || ''}
                    onChange={(e) => setEditingDevice(prev => prev ? ({ ...prev, uptimePercent: e.target.value }) : null)}
                  />
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Tình trạng thiết bị hiện tại</label>
                    <select 
                      className="w-full px-3 py-2 rounded-none border border-zinc-200 bg-white text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-zinc-950"
                      value={editingDevice.equipmentCondition}
                      onChange={(e) => setEditingDevice(prev => prev ? ({ ...prev, equipmentCondition: e.target.value }) : null)}
                    >
                      <option value="Tốt/ Good">Tốt/ Good</option>
                      <option value="Khá/ Fair">Khá/ Fair</option>
                      <option value="Kém/ Poor">Kém/ Poor</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Khuyến nghị thay thế</label>
                    <select 
                      className="w-full px-3 py-2 rounded-none border border-zinc-200 bg-white text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-zinc-950"
                      value={editingDevice.replacementRecommended}
                      onChange={(e) => setEditingDevice(prev => prev ? ({ ...prev, replacementRecommended: e.target.value }) : null)}
                    >
                      <option value="Không/ No">Không/ No</option>
                      <option value="Có/ Yes">Có/ Yes</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* SECTION 3: FINANCE & DEPRECIATION */}
              <div className="space-y-4">
                <h4 className="text-xs font-black text-zinc-800 uppercase tracking-widest border-b border-zinc-150 pb-2">3. Sổ tài sản, Kế toán & Khấu hao</h4>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <Input 
                    label="Ngày mua thiết bị" 
                    type="date"
                    value={editingDevice.purchaseDate || ''}
                    onChange={(e) => setEditingDevice(prev => prev ? ({ ...prev, purchaseDate: e.target.value }) : null)}
                  />
                  <Input 
                    label="Nguyên giá máy khi mua (VND)" 
                    type="number"
                    value={editingDevice.cost}
                    onChange={(e) => setEditingDevice(prev => prev ? ({ ...prev, cost: Number(e.target.value) || 0 }) : null)}
                    required
                  />
                  <Input 
                    label="Thời hạn khấu hao (Tháng)" 
                    type="number"
                    value={editingDevice.usefulLifeMonths}
                    onChange={(e) => setEditingDevice(prev => prev ? ({ ...prev, usefulLifeMonths: Number(e.target.value) || 60 }) : null)}
                  />
                  <Input 
                    label="Giá trị thu hồi thanh lý dự kiến (VND)" 
                    type="number"
                    value={editingDevice.salvageValue}
                    onChange={(e) => setEditingDevice(prev => prev ? ({ ...prev, salvageValue: Number(e.target.value) || 0 }) : null)}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <Input 
                    label="Ngày bắt đầu tính khấu hao" 
                    type="date"
                    value={editingDevice.depreciationStartDate || ''}
                    onChange={(e) => setEditingDevice(prev => prev ? ({ ...prev, depreciationStartDate: e.target.value }) : null)}
                  />
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Hợp đồng AMC/CMC</label>
                    <select 
                      className="w-full px-3 py-2 rounded-none border border-zinc-200 bg-white text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-zinc-950"
                      value={editingDevice.amcCoverage}
                      onChange={(e) => setEditingDevice(prev => prev ? ({ ...prev, amcCoverage: e.target.value }) : null)}
                    >
                      <option value="Không/ No">Không/ No</option>
                      <option value="AMC">AMC</option>
                      <option value="CMC">CMC</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Đơn vị cung cấp AMC/CMC</label>
                    <select 
                      className="w-full px-3 py-2 rounded-none border border-zinc-200 bg-white text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-zinc-950"
                      value={editingDevice.amcProvider || ''}
                      onChange={(e) => setEditingDevice(prev => prev ? ({ ...prev, amcProvider: e.target.value }) : null)}
                    >
                      <option value="">-- Chọn đơn vị AMC/CMC --</option>
                      <option value="GE Healthcare Service">GE Healthcare Service</option>
                      <option value="Siemens Healthineers Technical Team">Siemens Healthineers Technical Team</option>
                      <option value="Philips Healthcare Service">Philips Healthcare Service</option>
                      <option value="Công ty TNHH Kỹ thuật Y tế Toàn Cầu">Công ty TNHH Kỹ thuật Y tế Toàn Cầu</option>
                      {amcStats.filter(a => a.name !== 'Chưa xác định / Khác' && !["GE Healthcare Service", "Siemens Healthineers Technical Team", "Philips Healthcare Service", "Công ty TNHH Kỹ thuật Y tế Toàn Cầu"].includes(a.name)).map(a => (
                        <option key={a.name} value={a.name}>{a.name}</option>
                      ))}
                      <option value="Khác">Đơn vị AMC/CMC khác...</option>
                    </select>
                    {editingDevice.amcProvider === 'Khác' && (
                      <input
                        type="text"
                        placeholder="Nhập tên đơn vị AMC/CMC khác..."
                        className="w-full mt-1.5 px-3 py-2 rounded-none border border-zinc-200 bg-white text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-zinc-950"
                        onChange={(e) => setEditingDevice(prev => prev ? ({ ...prev, amcProvider: e.target.value }) : null)}
                      />
                    )}
                  </div>
                  <Input 
                    label="Đơn giá hợp đồng AMC (VND)" 
                    type="number"
                    value={editingDevice.amcValue || 0}
                    onChange={(e) => setEditingDevice(prev => prev ? ({ ...prev, amcValue: Number(e.target.value) || 0 }) : null)}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Input 
                    label="Thời hạn hợp đồng AMC/CMC" 
                    placeholder="AMC Period..."
                    value={editingDevice.amcPeriod || ''}
                    onChange={(e) => setEditingDevice(prev => prev ? ({ ...prev, amcPeriod: e.target.value }) : null)}
                  />
                  <Input 
                    label="Hồ sơ tài liệu Bảo hành (Link Drive)" 
                    placeholder="URL Drive..."
                    value={editingDevice.warrantyDocumentsUrl || ''}
                    onChange={(e) => setEditingDevice(prev => prev ? ({ ...prev, warrantyDocumentsUrl: e.target.value }) : null)}
                  />
                  <Input 
                    label="Hướng dẫn sử dụng (Link Drive)" 
                    placeholder="URL Drive..."
                    value={editingDevice.manualsUrl || ''}
                    onChange={(e) => setEditingDevice(prev => prev ? ({ ...prev, manualsUrl: e.target.value }) : null)}
                  />
                </div>
              </div>

              {/* SECTION 4: DETAILED SPECS */}
              <div className="space-y-4">
                <h4 className="text-xs font-black text-zinc-800 uppercase tracking-widest border-b border-zinc-150 pb-2">4. Thông số kỹ thuật chi tiết & Nhật ký phát sinh</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Textarea 
                    label="Thông số kỹ thuật chính (Cấu hình máy)" 
                    placeholder="Cấu hình..."
                    value={editingDevice.technicalSpecs || ''}
                    onChange={(e) => setEditingDevice(prev => prev ? ({ ...prev, technicalSpecs: e.target.value }) : null)}
                    rows={4}
                  />
                  <Textarea 
                    label="Ghi chú kỹ thuật khác / Nhật ký phát sinh lâm sàng" 
                    placeholder="Ghi chú..."
                    value={editingDevice.notes || ''}
                    onChange={(e) => setEditingDevice(prev => prev ? ({ ...prev, notes: e.target.value }) : null)}
                    rows={4}
                  />
                </div>
              </div>

            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-zinc-100">
              <Button variant="outline" type="button" onClick={() => { setShowEditModal(false); setEditingDevice(null); }}>Hủy</Button>
              <Button type="submit">Lưu thay đổi</Button>
            </div>
          </form>
        )}
      </Modal>

      {/* 2. Handover / Export Modal */}
      <Modal isOpen={showExportModal} onClose={() => { setShowExportModal(false); setShowActionDevice(null); }} title="Bàn giao Thiết bị Y tế sang Lâm sàng">
        {showActionDevice && (
          <div className="space-y-4">
            <p className="text-xs text-zinc-500 font-medium">Bàn giao thiết bị <strong>{showActionDevice.name}</strong> ({showActionDevice.code}) từ Kho tổng sang khoa lâm sàng chịu trách nhiệm lâm sàng.</p>
            
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Khoa/Phòng tiếp nhận</label>
              <select 
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-bold"
                value={actionTargetDept}
                onChange={(e) => setActionTargetDept(e.target.value)}
              >
                <option value="">Chọn Khoa/Phòng lâm sàng...</option>
                {departments.map(d => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>

            <Textarea 
              label="Biên bản / Ghi chú bàn giao"
              placeholder="Thêm các thông tin kiểm thử kỹ thuật bàn giao..."
              value={actionNotes}
              onChange={(e) => setActionNotes(e.target.value)}
            />

            <div className="flex justify-end gap-2 pt-4 border-t border-zinc-100">
              <Button variant="outline" onClick={() => { setShowExportModal(false); setShowActionDevice(null); }}>Hủy</Button>
              <Button onClick={handleExportDevice}>Xác nhận bàn giao</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* 3. Phân bổ Modal */}
      <Modal isOpen={showAllocateModal} onClose={() => { setShowAllocateModal(false); setShowActionDevice(null); }} title="Phân bổ trách nhiệm vận hành TBYT">
        {showActionDevice && (
          <div className="space-y-4">
            <p className="text-xs text-zinc-500 font-medium">Gán chuyên viên / nhân sự chịu trách nhiệm vận hành và kiểm tra bảo quản <strong>{showActionDevice.name}</strong>.</p>
            
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Nhân sự tiếp nhận</label>
              <select 
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-bold"
                value={actionTargetUser}
                onChange={(e) => setActionTargetUser(e.target.value)}
              >
                <option value="">Chọn cán bộ nhân sự...</option>
                {users.map(u => (
                  <option key={u.uid} value={u.uid}>{u.displayName} ({u.email})</option>
                ))}
              </select>
            </div>

            <Textarea 
              label="Nội dung điều phối"
              value={actionNotes}
              onChange={(e) => setActionNotes(e.target.value)}
            />

            <div className="flex justify-end gap-2 pt-4 border-t border-zinc-100">
              <Button variant="outline" onClick={() => { setShowAllocateModal(false); setShowActionDevice(null); }}>Hủy</Button>
              <Button onClick={handleAllocateDevice}>Xác nhận phân bổ</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* 4. Luân chuyển Modal */}
      <Modal isOpen={showTransferModal} onClose={() => { setShowTransferModal(false); setShowActionDevice(null); }} title="Luân chuyển Thiết bị Y tế">
        {showActionDevice && (
          <div className="space-y-4">
            <p className="text-xs text-zinc-500 font-medium">Thực hiện điều động luân chuyển <strong>{showActionDevice.name}</strong> sang khoa phòng mới để phục vụ điều trị lâm sàng.</p>
            
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Khoa/Phòng tiếp nhận mới</label>
              <select 
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-bold"
                value={actionTargetDept}
                onChange={(e) => setActionTargetDept(e.target.value)}
              >
                <option value="">Chọn Khoa/Phòng mới...</option>
                {departments.map(d => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>

            <Textarea 
              label="Lý do điều chuyển chính thức"
              value={actionNotes}
              onChange={(e) => setActionNotes(e.target.value)}
            />

            <div className="flex justify-end gap-2 pt-4 border-t border-zinc-100">
              <Button variant="outline" onClick={() => { setShowTransferModal(false); setShowActionDevice(null); }}>Hủy</Button>
              <Button onClick={handleTransferDevice}>Xác nhận điều chuyển</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Create Transfer Request Modal */}
      <Modal 
        isOpen={showCreateTransferModal} 
        onClose={() => setShowCreateTransferModal(false)} 
        title="Tạo Yêu cầu Luân chuyển Mới"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleCreateTransferRequest} className="space-y-4">
          <p className="text-xs text-zinc-500 font-medium">Đăng ký luân chuyển, bàn giao, cho mượn hoặc thanh lý thiết bị y tế lâm sàng.</p>

          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Thiết bị cần luân chuyển</label>
            {devices.length === 0 ? (
              <div className="bg-amber-50 border border-amber-200 rounded-none p-3 text-xs text-amber-800 space-y-2">
                <p className="font-bold">Chưa có thiết bị nào trong kho lâm sàng!</p>
                <p className="text-[11px]">Vui lòng nhập kho hoặc đăng ký thiết bị mới trước khi thực hiện luân chuyển.</p>
                <button
                  type="button"
                  onClick={() => {
                    setActiveSubTab('import');
                    setShowCreateTransferModal(false);
                  }}
                  className="px-3 py-1 bg-[#2B6D7D] hover:bg-[#20515D] text-white rounded font-bold uppercase text-[10px] tracking-wider transition-all cursor-pointer"
                >
                  Đến trang Nhập kho TBYT
                </button>
              </div>
            ) : (
              <select
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-bold focus:outline-none focus:ring-1 focus:ring-zinc-950 transition-all cursor-pointer"
                value={newTransferDeviceId}
                onChange={(e) => setNewTransferDeviceId(e.target.value)}
                required
              >
                <option value="">Chọn thiết bị từ danh mục...</option>
                {Object.entries(groupDevicesByDept(devices)).map(([deptName, deptDevices]) => (
                  <optgroup key={deptName} label={deptName}>
                    {deptDevices.map(d => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.code})
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Kiểu luân chuyển</label>
            <select
              className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-bold focus:outline-none focus:ring-1 focus:ring-zinc-950 transition-all cursor-pointer"
              value={newTransferType}
              onChange={(e) => setNewTransferType(e.target.value as any)}
              required
            >
              <option value="external">Bên ngoài (Cho mượn, Liên kết...)</option>
              <option value="internal">Nội bộ (Trong bệnh viện)</option>
              <option value="disposal">Thanh lý</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Đơn vị / Cá nhân tiếp nhận</label>
            <input
              type="text"
              placeholder="Ví dụ: Bệnh viện phụ sản TPCT, A Liệt,..."
              className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-bold focus:outline-none focus:ring-1 focus:ring-zinc-950 transition-all"
              value={newTransferToDept}
              onChange={(e) => setNewTransferToDept(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Lý do luân chuyển</label>
            <input
              type="text"
              className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-bold focus:outline-none focus:ring-1 focus:ring-zinc-950 transition-all"
              value={newTransferReason}
              onChange={(e) => setNewTransferReason(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Người liên hệ</label>
              <input
                type="text"
                placeholder="Tên cá nhân liên hệ"
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-bold focus:outline-none focus:ring-1 focus:ring-zinc-950 transition-all"
                value={newTransferContact}
                onChange={(e) => setNewTransferContact(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Hạn hoàn trả (tùy chọn)</label>
              <input
                type="date"
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-mono font-bold focus:outline-none focus:ring-1 focus:ring-zinc-950 transition-all cursor-pointer"
                value={newTransferReturnDate}
                onChange={(e) => setNewTransferReturnDate(e.target.value)}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-zinc-100">
            <Button variant="outline" type="button" onClick={() => setShowCreateTransferModal(false)}>Hủy</Button>
            <Button type="submit">Tạo yêu cầu</Button>
          </div>
        </form>
      </Modal>

      {/* 5. Thu hồi Modal */}
      <Modal isOpen={showReclaimModal} onClose={() => { setShowReclaimModal(false); setShowActionDevice(null); }} title="Yêu cầu Thu hồi thiết bị">
        {showActionDevice && (
          <div className="space-y-4">
            <p className="text-xs text-zinc-500 font-medium">Bạn có chắc muốn thu hồi thiết bị y tế <strong>{showActionDevice.name}</strong> về lại Kho tổng không?</p>
            <Textarea 
              label="Lý do thu hồi"
              placeholder="Nhập lý do thu hồi (Ví dụ: Thừa định mức, khoa ngưng phục vụ xét nghiệm...)"
              value={actionNotes}
              onChange={(e) => setActionNotes(e.target.value)}
            />
            <div className="flex justify-end gap-2 pt-4 border-t border-zinc-100">
              <Button variant="outline" onClick={() => { setShowReclaimModal(false); setShowActionDevice(null); }}>Hủy</Button>
              <Button onClick={handleReclaimDevice}>Xác nhận thu hồi</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* 6. Báo hỏng / Repair Modal */}
      <Modal isOpen={showRepairModal} onClose={() => { setShowRepairModal(false); setShowActionDevice(null); setSelectedRepairDeviceId(''); }} title="Gửi Yêu cầu khắc phục / Sửa chữa TBYT">
        <form onSubmit={handleRequestRepair} className="space-y-4">
          {showActionDevice ? (
            <p className="text-xs text-zinc-500 font-medium">Thiết bị báo hỏng: <strong>{showActionDevice.name}</strong> ({showActionDevice.code}).</p>
          ) : (
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Chọn Thiết bị báo hỏng</label>
              <select 
                className="w-full px-3 py-2 rounded-none border border-zinc-200 bg-white text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-zinc-950"
                value={selectedRepairDeviceId}
                onChange={(e) => setSelectedRepairDeviceId(e.target.value)}
                required
              >
                <option value="">-- Chọn thiết bị bị sự cố --</option>
                {Object.entries(groupDevicesByDept(devices.filter(d => d.status === 'in-use'))).map(([deptName, deptDevices]) => (
                  <optgroup key={deptName} label={deptName}>
                    {deptDevices.map(d => (
                      <option key={d.id} value={d.id}>{d.name} ({d.code})</option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
          )}
          <Textarea 
            label="Mô tả chi tiết sự cố hỏng hóc lâm sàng"
            placeholder="Mô tả hiện trạng lỗi màn hình, hư cảm biến, hỏng đầu dò..."
            value={actionNotes}
            onChange={(e) => setActionNotes(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2 pt-4 border-t border-zinc-100">
            <Button variant="outline" type="button" onClick={() => { setShowRepairModal(false); setShowActionDevice(null); setSelectedRepairDeviceId(''); }}>Hủy</Button>
            <Button type="submit">Gửi yêu cầu Sửa chữa</Button>
          </div>
        </form>
      </Modal>

      {/* 7. Lập lịch Bảo trì Modal */}
      <Modal isOpen={showMaintenanceModal} onClose={() => { setShowMaintenanceModal(false); setShowActionDevice(null); }} title="Lên lịch bảo trì định kỳ">
        {showActionDevice && (
          <form onSubmit={handleScheduleMaintenance} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Loại hình</label>
                <select 
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-bold"
                  value={actionType}
                  onChange={(e) => setActionType(e.target.value)}
                >
                  <option value="periodic">Bảo dưỡng định kỳ</option>
                  <option value="calibration">Hiệu chuẩn thiết bị</option>
                  <option value="extraordinary">Khẩn cấp</option>
                </select>
              </div>

              <Input 
                label="Ngày dự kiến thực hiện" 
                type="date"
                value={actionDate}
                onChange={(e) => setActionDate(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-zinc-100">
              <Button variant="outline" type="button" onClick={() => { setShowMaintenanceModal(false); setShowActionDevice(null); }}>Hủy</Button>
              <Button type="submit">Xác nhận lập lịch</Button>
            </div>
          </form>
        )}
      </Modal>

      {/* 8. Quản lý Danh sách Tên thiết bị mẫu Modal */}
      <Modal 
        isOpen={showStandardNamesModal} 
        onClose={() => { setShowStandardNamesModal(false); setEditingStandardName(null); }} 
        title="Quản lý Danh sách Tên thiết bị mẫu"
        maxWidth="max-w-2xl"
      >
        <div className="space-y-4">
          <p className="text-xs text-zinc-500 font-medium">
            Khai báo các tên thiết bị chuẩn hóa cho từng phân loại. Khi đăng ký mới hoặc hiệu chỉnh tài sản thiết bị, nhân viên sẽ chọn từ danh sách tên chuẩn này để tránh việc nhập sai chính tả hoặc đặt tên tùy tiện.
          </p>

          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Chọn phân loại nhóm thiết bị</label>
                <select
                  className="w-full px-3 py-2 rounded-none border border-zinc-200 bg-white text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-zinc-950"
                  value={selectedCategoryId}
                  onChange={(e) => setSelectedCategoryId(e.target.value)}
                >
                  <option value="all">Tất cả phân loại</option>
                  {deviceCategories.map(cat => (
                    <option key={cat.id} value={cat.id}>{cat.name}</option>
                  ))}
                </select>
              </div>

              {canModify && selectedCategoryId !== 'all' && (
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Thêm tên thiết bị mẫu mới</label>
                  <form onSubmit={handleAddStandardName} className="flex gap-2 w-full">
                    <input
                      type="text"
                      placeholder="Ví dụ: Máy đo điện tim 3 kênh..."
                      value={newStandardName}
                      onChange={(e) => setNewStandardName(e.target.value)}
                      className="flex-1 min-w-0 px-3 py-1.5 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-semibold focus:outline-none focus:border-zinc-950"
                    />
                    <button
                      type="submit"
                      className="shrink-0 px-3 py-1.5 bg-zinc-950 hover:bg-zinc-850 text-white rounded-none text-xs font-bold transition-colors cursor-pointer"
                    >
                      Thêm
                    </button>
                  </form>
                </div>
              )}
            </div>

            {selectedCategoryId === 'all' && (
              <div className="bg-amber-50 border border-amber-200/50 rounded-none p-2.5 text-[11px] font-bold text-amber-800 flex items-center gap-1.5">
                <Info className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Vui lòng chọn một phân loại cụ thể để thêm mới tên thiết bị chuẩn.</span>
              </div>
            )}

            <div className="border border-zinc-200 rounded-none overflow-hidden bg-zinc-50">
              <div className="bg-zinc-100/50 px-4 py-2 border-b border-zinc-200 flex justify-between items-center">
                <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">Danh sách tên mẫu</span>
                <span className="text-[10px] font-bold text-zinc-400 bg-white border border-zinc-200 px-2 py-0.5 rounded-full">
                  {selectedCategoryId === 'all' 
                    ? uniqueStandardNames.length 
                    : uniqueStandardNames.filter(n => n.categoryId === selectedCategoryId).length
                  } tên chuẩn
                </span>
              </div>

              <div className="max-h-[300px] overflow-y-auto divide-y divide-zinc-200 bg-white">
                {(selectedCategoryId === 'all' 
                  ? uniqueStandardNames 
                  : uniqueStandardNames.filter(n => n.categoryId === selectedCategoryId)
                ).length === 0 ? (
                  <div className="p-6 text-center text-zinc-400 text-xs font-medium italic">
                    Chưa có tên thiết bị mẫu nào cho mục này.
                  </div>
                ) : (
                  (selectedCategoryId === 'all' 
                    ? uniqueStandardNames 
                    : uniqueStandardNames.filter(n => n.categoryId === selectedCategoryId)
                  ).map((name) => {
                    const isEditing = !!editingStandardName && !!name.id && editingStandardName.id === name.id;
                    const catName = deviceCategories.find(c => c.id === name.categoryId)?.name || 'Chưa phân loại';
                    return (
                      <div key={name.id} className="px-4 py-2 flex items-center justify-between hover:bg-zinc-50 transition-colors">
                        {isEditing && editingStandardName ? (
                          <form onSubmit={handleUpdateStandardName} className="flex-1 flex items-center gap-2 w-full">
                            <input 
                              type="text"
                              value={editingStandardName.name || ''}
                              onChange={(e) => setEditingStandardName({ ...editingStandardName, name: e.target.value })}
                              className="flex-1 min-w-0 px-2.5 py-1 bg-white border border-zinc-300 rounded text-xs font-semibold focus:outline-none focus:border-zinc-950"
                              autoFocus
                            />
                            <button type="submit" className="shrink-0 p-1 bg-zinc-950 hover:bg-zinc-850 text-white rounded cursor-pointer" title="Lưu">
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button type="button" onClick={() => setEditingStandardName(null)} className="shrink-0 p-1 bg-zinc-100 hover:bg-zinc-200 text-zinc-500 rounded cursor-pointer" title="Hủy">
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </form>
                        ) : (
                          <>
                            <div className="space-y-0.5">
                              <p className="text-xs font-bold text-zinc-850">{name.name}</p>
                              {selectedCategoryId === 'all' && (
                                <p className="text-[10px] font-semibold text-zinc-400">{catName}</p>
                              )}
                            </div>
                            {canModify && (
                              <div className="flex items-center gap-1">
                                <button 
                                  type="button" 
                                  onClick={() => setEditingStandardName(name)} 
                                  className="p-1 text-zinc-400 hover:text-zinc-800 hover:bg-zinc-100 rounded transition-colors cursor-pointer"
                                  title="Chỉnh sửa"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button 
                                  type="button" 
                                  onClick={() => handleDeleteStandardName(name.id, name.name)} 
                                  className="p-1 text-zinc-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors cursor-pointer"
                                  title="Xóa"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-3 border-t border-zinc-150">
            <Button onClick={() => { setShowStandardNamesModal(false); setEditingStandardName(null); }}>Đóng</Button>
          </div>
        </div>
      </Modal>

      {/* Custom Confirm Delete Single Device Modal */}
      <Modal 
        isOpen={deviceToDelete !== null} 
        onClose={() => setDeviceToDelete(null)} 
        title="Xác nhận xóa thiết bị y tế" 
        maxWidth="max-w-md"
      >
        {deviceToDelete && (
          <div className="space-y-4">
            <p className="text-xs text-zinc-600 font-medium leading-relaxed">
              Bạn có chắc chắn muốn xóa thiết bị <strong className="text-zinc-900">"{deviceToDelete.name}"</strong> (Mã: <strong className="text-zinc-900 font-mono">{deviceToDelete.code}</strong>) khỏi hệ thống không? Hành động này sẽ xóa vĩnh viễn dữ liệu thiết bị và không thể hoàn tác.
            </p>
            <div className="flex justify-end gap-3 pt-3 border-t border-zinc-100">
              <button 
                type="button" 
                onClick={() => setDeviceToDelete(null)}
                className="px-4 py-2 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-bold rounded-none transition-colors cursor-pointer"
              >
                Hủy
              </button>
              <button 
                type="button" 
                onClick={executeDeleteDevice}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-none transition-colors cursor-pointer"
              >
                Xác nhận xóa
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Custom Confirm Delete All Devices Modal */}
      <Modal 
        isOpen={showDeleteAllConfirm} 
        onClose={() => setShowDeleteAllConfirm(false)} 
        title="CẢNH BÁO: XÓA TOÀN BỘ THIẾT BỊ" 
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-xs text-red-600 font-bold leading-relaxed">
            HÀNH ĐỘNG NÀY KHÔNG THỂ PHỤC HỒI!
          </p>
          <p className="text-xs text-zinc-600 font-medium leading-relaxed">
            Bạn có chắc chắn muốn xóa <strong className="text-zinc-900">TOÀN BỘ {devices.length} thiết bị</strong> hiện có trong kho dữ liệu của bệnh viện không? 
          </p>
          <div className="flex justify-end gap-3 pt-3 border-t border-zinc-100">
            <button 
              type="button" 
              onClick={() => setShowDeleteAllConfirm(false)}
              className="px-4 py-2 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-bold rounded-none transition-colors cursor-pointer"
            >
              Hủy
            </button>
            <button 
              type="button" 
              onClick={executeDeleteAllDevices}
              className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-none transition-colors cursor-pointer"
            >
              Xác nhận xóa tất cả
            </button>
          </div>
        </div>
      </Modal>


      {/* Xem chi tiết luân chuyển */}
      <Modal isOpen={showTransferDetailModal} onClose={() => { setShowTransferDetailModal(false); setViewingTransfer(null); }} title="Chi tiết Phiếu Luân Chuyển">
        {viewingTransfer && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Thiết bị</label>
                <div className="text-sm font-bold text-zinc-900">{viewingTransfer.deviceName}</div>
                <div className="text-xs text-zinc-500 font-mono">{viewingTransfer.deviceCode}</div>
              </div>
              <div>
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Trạng thái</label>
                <div className="text-sm font-bold text-zinc-900">
                  {viewingTransfer.status === 'pending' ? 'Chờ duyệt' :
                   viewingTransfer.status === 'approved' ? 'Đã duyệt' :
                   viewingTransfer.status === 'transferring' ? 'Đang luân chuyển' :
                   viewingTransfer.status === 'delivered' ? 'Đã bàn giao' : 'Hoàn thành'}
                </div>
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Nơi xuất</label>
                <div className="text-sm font-bold text-zinc-900">{viewingTransfer.fromDeptName}</div>
              </div>
              <div>
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Nơi tiếp nhận</label>
                <div className="text-sm font-bold text-zinc-900">{viewingTransfer.toDeptName}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Ngày tạo</label>
                <div className="text-sm font-bold text-zinc-900">{viewingTransfer.createdAt}</div>
              </div>
              <div>
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Ngày hoàn trả (dự kiến)</label>
                <div className="text-sm font-bold text-zinc-900">{viewingTransfer.returnDate || '—'}</div>
              </div>
            </div>

            <div>
              <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Lý do</label>
              <div className="text-sm font-bold text-zinc-900">{viewingTransfer.reason}</div>
            </div>

            <div className="flex justify-end pt-4 border-t border-zinc-100">
              <Button onClick={() => { setShowTransferDetailModal(false); setViewingTransfer(null); }}>Đóng</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Sửa phiếu luân chuyển */}
      <Modal isOpen={showTransferEditModal} onClose={() => { setShowTransferEditModal(false); setEditingTransfer(null); }} title="Sửa Phiếu Luân Chuyển">
        {editingTransfer && (
          <form onSubmit={handleUpdateTransfer} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Nơi tiếp nhận</label>
              <input
                type="text"
                value={editingTransfer.toDeptName}
                onChange={(e) => setEditingTransfer(prev => prev ? ({ ...prev, toDeptName: e.target.value }) : null)}
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-bold focus:outline-none focus:ring-1 focus:ring-zinc-950 transition-all"
                required
              />
            </div>
            
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Lý do</label>
              <input
                type="text"
                value={editingTransfer.reason}
                onChange={(e) => setEditingTransfer(prev => prev ? ({ ...prev, reason: e.target.value }) : null)}
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-bold focus:outline-none focus:ring-1 focus:ring-zinc-950 transition-all"
                required
              />
            </div>
            
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Người liên hệ</label>
              <input
                type="text"
                value={editingTransfer.contactPerson || ''}
                onChange={(e) => setEditingTransfer(prev => prev ? ({ ...prev, contactPerson: e.target.value }) : null)}
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-bold focus:outline-none focus:ring-1 focus:ring-zinc-950 transition-all"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Ngày hoàn trả dự kiến</label>
              <input
                type="date"
                value={editingTransfer.returnDate && editingTransfer.returnDate !== '—' ? editingTransfer.returnDate.split('/').reverse().join('-') : ''}
                onChange={(e) => {
                  const val = e.target.value;
                  const formatted = val ? val.split('-').reverse().join('/') : '—';
                  setEditingTransfer(prev => prev ? ({ ...prev, returnDate: formatted }) : null);
                }}
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-bold focus:outline-none focus:ring-1 focus:ring-zinc-950 transition-all cursor-pointer"
              />
            </div>
            
            <div className="flex justify-end gap-2 pt-4 border-t border-zinc-100">
              <Button type="button" variant="outline" onClick={() => { setShowTransferEditModal(false); setEditingTransfer(null); }}>Hủy</Button>
              <Button type="submit">Lưu</Button>
            </div>
          </form>
        )}
      </Modal>


      {/* Xác nhận xóa phiếu luân chuyển */}
      <Modal isOpen={!!transferToDelete} onClose={() => setTransferToDelete(null)} title="Xác nhận xóa phiếu luân chuyển" maxWidth="max-w-md">
        <div className="p-4 space-y-4">
          <div className="flex items-center gap-3 text-amber-600 bg-amber-50 p-3 rounded-none border border-amber-200">
            <AlertTriangle className="w-5 h-5 flex-shrink-0" />
            <p className="text-sm font-bold">Hành động này không thể hoàn tác.</p>
          </div>
          <p className="text-sm text-zinc-600 font-medium">
            Bạn có chắc chắn muốn xóa phiếu luân chuyển thiết bị <span className="font-bold text-zinc-900">{transferToDelete?.deviceName}</span> không?
          </p>
          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={() => setTransferToDelete(null)}>Hủy</Button>
            <Button onClick={executeDeleteTransfer} className="bg-red-600 hover:bg-red-700 text-white border-transparent">
              Xác nhận xóa
            </Button>
          </div>
        </div>
      </Modal>


      {/* 8. Sửa chữa Modals (View, Edit, Delete) */}
      
      {/* Xem chi tiết yêu cầu sửa chữa */}
      <Modal isOpen={showRepairDetailModal} onClose={() => { setShowRepairDetailModal(false); setViewingRepair(null); }} title="Chi tiết Yêu cầu Sửa chữa">
        {viewingRepair && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Thiết bị</label>
                <div className="text-sm font-bold text-zinc-900">{viewingRepair.deviceName}</div>
                <div className="text-xs text-zinc-500 font-mono">{viewingRepair.deviceCode}</div>
              </div>
              <div>
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Trạng thái</label>
                <div className="text-sm font-bold text-zinc-900">
                  {viewingRepair.status === 'pending' ? 'Yêu cầu mới' :
                   viewingRepair.status === 'repairing' ? 'Đang sửa' :
                   viewingRepair.status === 'completed' ? 'Hoàn thành' : 'Đã hủy'}
                </div>
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Khoa/Phòng đề xuất</label>
                <div className="text-sm font-bold text-zinc-900">{viewingRepair.requestDepartmentName}</div>
              </div>
              <div>
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Ngày báo hỏng</label>
                <div className="text-sm font-bold text-zinc-900">{viewingRepair.requestDate}</div>
              </div>
            </div>

            <div>
              <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Người đề xuất</label>
              <div className="text-sm font-bold text-zinc-900">{viewingRepair.requestedBy}</div>
            </div>

            <div>
              <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Chi tiết sự cố / hỏng hóc</label>
              <div className="text-sm font-bold text-zinc-900 whitespace-pre-wrap bg-zinc-50 p-3 rounded-none border border-zinc-200/50 mt-1">{viewingRepair.description}</div>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Kỹ thuật phụ trách</label>
                <div className="text-sm font-bold text-zinc-900">{viewingRepair.technicianName || '—'}</div>
              </div>
              <div>
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Chi phí</label>
                <div className="text-sm font-bold text-zinc-900">{viewingRepair.repairCost !== undefined ? `${viewingRepair.repairCost.toLocaleString()} VND` : '—'}</div>
              </div>
            </div>

            <div className="flex justify-end pt-4 border-t border-zinc-100">
              <Button onClick={() => { setShowRepairDetailModal(false); setViewingRepair(null); }}>Đóng</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Sửa yêu cầu sửa chữa */}
      <Modal isOpen={showRepairEditModal} onClose={() => { setShowRepairEditModal(false); setEditingRepair(null); }} title="Cập nhật Yêu cầu Sửa chữa">
        {editingRepair && (
          <form onSubmit={handleUpdateRepair} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Chi tiết sự cố / hỏng hóc</label>
              <Textarea
                value={editingRepair.description}
                onChange={(e) => setEditingRepair(prev => prev ? ({ ...prev, description: e.target.value }) : null)}
                placeholder="Mô tả sự cố..."
                required
                className="w-full"
                rows={3}
              />
            </div>
            
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Kỹ thuật phụ trách</label>
                <input
                  type="text"
                  value={editingRepair.technicianName || ''}
                  onChange={(e) => setEditingRepair(prev => prev ? ({ ...prev, technicianName: e.target.value }) : null)}
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-bold focus:outline-none focus:ring-1 focus:ring-zinc-950 transition-all"
                  placeholder="Tên kỹ sư / Đơn vị"
                />
              </div>
              
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Chi phí sửa chữa (VND)</label>
                <input
                  type="number"
                  value={editingRepair.repairCost !== undefined ? editingRepair.repairCost : ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    setEditingRepair(prev => prev ? ({ ...prev, repairCost: val ? Number(val) : undefined }) : null);
                  }}
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-bold focus:outline-none focus:ring-1 focus:ring-zinc-950 transition-all"
                  placeholder="Chi phí (VND)"
                />
              </div>
            </div>
            
            <div className="flex justify-end gap-2 pt-4 border-t border-zinc-100">
              <Button type="button" variant="outline" onClick={() => { setShowRepairEditModal(false); setEditingRepair(null); }}>Hủy</Button>
              <Button type="submit">Lưu thay đổi</Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Xác nhận xóa yêu cầu sửa chữa */}
      <Modal isOpen={!!repairToDelete} onClose={() => setRepairToDelete(null)} title="Xác nhận xóa phiếu sửa chữa" maxWidth="max-w-md">
        <div className="p-4 space-y-4">
          <div className="flex items-center gap-3 text-amber-600 bg-amber-50 p-3 rounded-none border border-amber-200">
            <AlertTriangle className="w-5 h-5 flex-shrink-0" />
            <p className="text-sm font-bold">Hành động này không thể hoàn tác.</p>
          </div>
          <p className="text-sm text-zinc-600 font-medium">
            Bạn có chắc chắn muốn xóa yêu cầu sửa chữa thiết bị <span className="font-bold text-zinc-900">{repairToDelete?.deviceName}</span> không?
          </p>
          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={() => setRepairToDelete(null)}>Hủy</Button>
            <Button onClick={executeDeleteRepair} className="bg-red-600 hover:bg-red-700 text-white border-transparent">
              Xác nhận xóa
            </Button>
          </div>
        </div>
      </Modal>


      {/* 9. Bảo trì Modals (View, Edit, Delete) */}
      
      {/* Xem chi tiết yêu cầu bảo trì */}
      <Modal isOpen={showMaintenanceDetailModal} onClose={() => { setShowMaintenanceDetailModal(false); setViewingMaintenance(null); }} title="Chi tiết Phiếu Bảo trì">
        {viewingMaintenance && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Thiết bị</label>
                <div className="text-sm font-bold text-zinc-900">{viewingMaintenance.deviceName}</div>
                <div className="text-xs text-zinc-500 font-mono">{viewingMaintenance.deviceCode}</div>
              </div>
              <div>
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Hình thức bảo dưỡng</label>
                <div className="text-sm font-bold text-zinc-900">
                  {viewingMaintenance.maintenanceType === 'periodic' ? 'Định kỳ' : 
                   viewingMaintenance.maintenanceType === 'calibration' ? 'Hiệu chuẩn' : 'Đột xuất'}
                </div>
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Trạng thái</label>
                <div className="text-sm font-bold text-zinc-900">
                  {viewingMaintenance.status === 'completed' ? 'Đã hoàn thành' : 
                   viewingMaintenance.status === 'overdue' ? 'Quá hạn' : 'Đã lên lịch'}
                </div>
              </div>
              <div>
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Ngày dự kiến</label>
                <div className="text-sm font-bold text-zinc-900 font-mono">{viewingMaintenance.scheduledDate}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 border-t border-zinc-100 pt-3">
              <div>
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Người thực hiện</label>
                <div className="text-sm font-bold text-zinc-900">{viewingMaintenance.performedBy || '—'}</div>
              </div>
              <div>
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Ngày thực hiện</label>
                <div className="text-sm font-bold text-zinc-900 font-mono">{viewingMaintenance.performedDate || '—'}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Kết quả nghiệm thu</label>
                <div className="text-sm font-bold text-zinc-900">{viewingMaintenance.result || '—'}</div>
              </div>
              <div>
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Chi phí</label>
                <div className="text-sm font-bold text-zinc-900 font-mono">{viewingMaintenance.cost !== undefined ? `${viewingMaintenance.cost.toLocaleString()} VND` : '—'}</div>
              </div>
            </div>

            {viewingMaintenance.notes && (
              <div>
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Ghi chú thêm</label>
                <div className="text-sm font-medium text-zinc-700 bg-zinc-50 p-3 rounded-none border border-zinc-200/50 mt-1 whitespace-pre-wrap">{viewingMaintenance.notes}</div>
              </div>
            )}

            <div className="flex justify-end pt-4 border-t border-zinc-100">
              <Button onClick={() => { setShowMaintenanceDetailModal(false); setViewingMaintenance(null); }}>Đóng</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Sửa yêu cầu bảo trì */}
      <Modal isOpen={showMaintenanceEditModal} onClose={() => { setShowMaintenanceEditModal(false); setEditingMaintenance(null); }} title="Cập nhật Phiếu Bảo trì">
        {editingMaintenance && (
          <form onSubmit={handleUpdateMaintenanceRecord} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Hình thức bảo dưỡng</label>
                <select 
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-bold focus:outline-none focus:ring-1 focus:ring-zinc-950 transition-all"
                  value={editingMaintenance.maintenanceType}
                  onChange={(e) => setEditingMaintenance(prev => prev ? ({ ...prev, maintenanceType: e.target.value as any }) : null)}
                  required
                >
                  <option value="periodic">Định kỳ</option>
                  <option value="calibration">Hiệu chuẩn</option>
                  <option value="extraordinary">Đột xuất</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Trạng thái</label>
                <select 
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-bold focus:outline-none focus:ring-1 focus:ring-zinc-950 transition-all"
                  value={editingMaintenance.status}
                  onChange={(e) => setEditingMaintenance(prev => prev ? ({ ...prev, status: e.target.value as any }) : null)}
                  required
                >
                  <option value="scheduled">Đã lên lịch</option>
                  <option value="completed">Đã hoàn thành</option>
                  <option value="overdue">Quá hạn</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Ngày dự kiến</label>
                <input 
                  type="date"
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-bold focus:outline-none focus:ring-1 focus:ring-zinc-950 transition-all"
                  value={editingMaintenance.scheduledDate}
                  onChange={(e) => setEditingMaintenance(prev => prev ? ({ ...prev, scheduledDate: e.target.value }) : null)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Ngày thực hiện</label>
                <input 
                  type="date"
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-bold focus:outline-none focus:ring-1 focus:ring-zinc-950 transition-all"
                  value={editingMaintenance.performedDate || ''}
                  onChange={(e) => setEditingMaintenance(prev => prev ? ({ ...prev, performedDate: e.target.value }) : null)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Người thực hiện</label>
                <input 
                  type="text"
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-bold focus:outline-none focus:ring-1 focus:ring-zinc-950 transition-all"
                  value={editingMaintenance.performedBy || ''}
                  onChange={(e) => setEditingMaintenance(prev => prev ? ({ ...prev, performedBy: e.target.value }) : null)}
                  placeholder="Kỹ sư thực hiện"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Chi phí thực hiện (VND)</label>
                <input 
                  type="number"
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-bold focus:outline-none focus:ring-1 focus:ring-zinc-950 transition-all"
                  value={editingMaintenance.cost !== undefined ? editingMaintenance.cost : ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    setEditingMaintenance(prev => prev ? ({ ...prev, cost: val ? Number(val) : undefined }) : null);
                  }}
                  placeholder="0 VND"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Kết quả nghiệm thu</label>
              <input 
                type="text"
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-bold focus:outline-none focus:ring-1 focus:ring-zinc-950 transition-all"
                value={editingMaintenance.result || ''}
                onChange={(e) => setEditingMaintenance(prev => prev ? ({ ...prev, result: e.target.value }) : null)}
                placeholder="VD: Đạt yêu cầu kỹ thuật lâm sàng"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Ghi chú</label>
              <Textarea 
                className="w-full"
                rows={2}
                value={editingMaintenance.notes || ''}
                onChange={(e) => setEditingMaintenance(prev => prev ? ({ ...prev, notes: e.target.value }) : null)}
                placeholder="Ghi chú thêm..."
              />
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-zinc-100">
              <Button type="button" variant="outline" onClick={() => { setShowMaintenanceEditModal(false); setEditingMaintenance(null); }}>Hủy</Button>
              <Button type="submit">Lưu thay đổi</Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Xác nhận xóa bảo trì */}
      <Modal isOpen={!!maintenanceToDelete} onClose={() => setMaintenanceToDelete(null)} title="Xác nhận xóa phiếu bảo trì" maxWidth="max-w-md">
        <div className="p-4 space-y-4">
          <div className="flex items-center gap-3 text-amber-600 bg-amber-50 p-3 rounded-none border border-amber-200">
            <AlertTriangle className="w-5 h-5 flex-shrink-0" />
            <p className="text-sm font-bold">Hành động này không thể hoàn tác.</p>
          </div>
          <p className="text-sm text-zinc-600 font-medium">
            Bạn có chắc chắn muốn xóa phiếu bảo trì của thiết bị <span className="font-bold text-zinc-900">{maintenanceToDelete?.deviceName}</span> không?
          </p>
          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={() => setMaintenanceToDelete(null)}>Hủy</Button>
            <Button onClick={executeDeleteMaintenance} className="bg-red-600 hover:bg-red-700 text-white border-transparent">
              Xác nhận xóa
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal Hiệu chỉnh Định mức Khoa phòng */}
      {editingQuota && (
        <Modal
          isOpen={true}
          onClose={() => setEditingQuota(null)}
          title="Thiết lập Định mức Phân bổ Khoa phòng"
          maxWidth="max-w-md"
        >
          <div className="space-y-4 p-4">
            <div className="p-3 bg-zinc-50 rounded-none border border-zinc-200">
              <div className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">Khoa phòng</div>
              <div className="text-sm font-extrabold text-zinc-900 mt-0.5">{editingQuota.deptName}</div>
              <div className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider mt-2.5">Nhóm thiết bị</div>
              <div className="text-sm font-bold text-zinc-700 mt-0.5">{editingQuota.categoryName}</div>
            </div>
            
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">
                Định mức tối thiểu <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                min={0}
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-bold focus:outline-none focus:ring-1 focus:ring-zinc-950 transition-all"
                value={editingQuota.quotaLimit}
                onChange={(e) => setEditingQuota({
                  ...editingQuota,
                  quotaLimit: Math.max(0, parseInt(e.target.value) || 0)
                })}
                placeholder="Nhập số lượng, ví dụ: 2"
              />
            </div>
            
            <div className="flex justify-end gap-2 pt-4 border-t border-zinc-100">
              <Button
                variant="outline"
                onClick={() => setEditingQuota(null)}
              >
                Hủy
              </Button>
              <Button
                onClick={async () => {
                  await handleSaveQuota(editingQuota.deptId, editingQuota.categoryName, editingQuota.quotaLimit);
                  setEditingQuota(null);
                }}
                className="bg-zinc-900 hover:bg-zinc-800 text-white font-bold"
              >
                Cập nhật
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal Tiếp nhận sửa chữa */}
      {acceptingRepair && (
        <Modal
          isOpen={true}
          onClose={() => setAcceptingRepair(null)}
          title="Tiếp nhận sửa chữa Thiết bị Y tế"
          maxWidth="max-w-md"
        >
          <div className="space-y-4 p-4">
            <p className="text-xs text-zinc-500 font-medium leading-relaxed">
              Vui lòng chỉ định kỹ sư phụ trách hoặc đơn vị sửa chữa bên ngoài chịu trách nhiệm khắc phục sự cố này:
            </p>
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">
                Kỹ sư / Đơn vị sửa chữa <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-bold focus:outline-none focus:ring-1 focus:ring-zinc-950 transition-all"
                value={acceptingRepair.technicianName}
                onChange={(e) => setAcceptingRepair({
                  ...acceptingRepair,
                  technicianName: e.target.value
                })}
                placeholder="VD: Nguyễn Văn A hoặc Công ty Thiết bị y tế ABC"
              />
            </div>
            <div className="flex justify-end gap-2 pt-4 border-t border-zinc-100">
              <Button variant="outline" onClick={() => setAcceptingRepair(null)}>Hủy</Button>
              <Button
                onClick={async () => {
                  if (!acceptingRepair.technicianName.trim()) {
                    alert("Vui lòng nhập tên kỹ sư hoặc đơn vị sửa chữa!");
                    return;
                  }
                  await handleUpdateRepairStatus(acceptingRepair.id, acceptingRepair.deviceId, 'repairing', acceptingRepair.technicianName.trim());
                  setAcceptingRepair(null);
                }}
                disabled={!acceptingRepair.technicianName.trim()}
                className="bg-zinc-900 hover:bg-zinc-800 text-white font-bold"
              >
                Tiếp nhận
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal Hoàn thành sửa chữa */}
      {completingRepair && (
        <Modal
          isOpen={true}
          onClose={() => setCompletingRepair(null)}
          title="Hoàn thành sửa chữa Thiết bị Y tế"
          maxWidth="max-w-md"
        >
          <div className="space-y-4 p-4">
            <p className="text-xs text-zinc-500 font-medium leading-relaxed">
              Nhập thông tin chi phí thực tế phát sinh (VND) trong quá trình sửa chữa thiết bị này:
            </p>
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">
                Chi phí sửa chữa (VND)
              </label>
              <input
                type="number"
                min={0}
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-bold focus:outline-none focus:ring-1 focus:ring-zinc-950 transition-all"
                value={completingRepair.cost || ''}
                onChange={(e) => setCompletingRepair({
                  ...completingRepair,
                  cost: Math.max(0, parseInt(e.target.value) || 0)
                })}
                placeholder="0 VND (nếu không mất phí)"
              />
            </div>
            <div className="flex justify-end gap-2 pt-4 border-t border-zinc-100">
              <Button variant="outline" onClick={() => setCompletingRepair(null)}>Hủy</Button>
              <Button
                onClick={async () => {
                  await handleUpdateRepairStatus(completingRepair.id, completingRepair.deviceId, 'completed', undefined, completingRepair.cost);
                  setCompletingRepair(null);
                }}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
              >
                Hoàn thành
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal Hoàn thành bảo trì */}
      {completingMaintenance && (
        <Modal
          isOpen={true}
          onClose={() => setCompletingMaintenance(null)}
          title="Hoàn thành Bảo trì / Bảo dưỡng Thiết bị"
          maxWidth="max-w-md"
        >
          <div className="space-y-4 p-4">
            <p className="text-xs text-zinc-500 font-medium leading-relaxed">
              Nhập chi phí bảo dưỡng thực tế (VND) nếu có phát sinh cho hoạt động này:
            </p>
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">
                Chi phí bảo dưỡng (VND)
              </label>
              <input
                type="number"
                min={0}
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-bold focus:outline-none focus:ring-1 focus:ring-zinc-950 transition-all"
                value={completingMaintenance.cost || ''}
                onChange={(e) => setCompletingMaintenance({
                  ...completingMaintenance,
                  cost: Math.max(0, parseInt(e.target.value) || 0)
                })}
                placeholder="0 VND (nếu không mất phí)"
              />
            </div>
            <div className="flex justify-end gap-2 pt-4 border-t border-zinc-100">
              <Button variant="outline" onClick={() => setCompletingMaintenance(null)}>Hủy</Button>
              <Button
                onClick={async () => {
                  await handleCompleteMaintenance(completingMaintenance.id, completingMaintenance.deviceId, completingMaintenance.cost);
                  setCompletingMaintenance(null);
                }}
                className="bg-zinc-900 hover:bg-zinc-800 text-white font-bold"
              >
                Hoàn thành
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal Hiệu chỉnh Công suất thiết kế & Định mức BHYT */}
      {editingCapacityItem && (
        <Modal
          isOpen={true}
          onClose={() => setEditingCapacityItem(null)}
          title="Thiết lập Công suất & Định mức BHYT"
          maxWidth="max-w-md"
        >
          <div className="space-y-4 p-4">
            <div className="p-3 bg-zinc-50 rounded-none border border-zinc-200">
              <div className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">Nhóm Thiết Bị</div>
              <div className="text-xs font-semibold text-zinc-500 mt-1">{editingCapacityItem.categoryName}</div>
              <div className="text-sm font-bold text-zinc-900 mt-0.5">
                {editingCapacityItem.deviceName} {editingCapacityItem.model ? `(${editingCapacityItem.model})` : ''}
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">
                  Công suất thiết kế <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  min={1}
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-bold focus:outline-none focus:ring-1 focus:ring-zinc-950 transition-all animate-none"
                  value={editingCapacityItem.capacityPerDay}
                  onChange={(e) => setEditingCapacityItem({
                    ...editingCapacityItem,
                    capacityPerDay: Math.max(1, parseInt(e.target.value) || 0)
                  })}
                  placeholder="Ví dụ: 80"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">
                  Định mức BHYT
                </label>
                <input
                  type="number"
                  min={0}
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-bold focus:outline-none focus:ring-1 focus:ring-zinc-950 transition-all animate-none"
                  value={editingCapacityItem.shiCapacity === null ? '' : editingCapacityItem.shiCapacity}
                  onChange={(e) => setEditingCapacityItem({
                    ...editingCapacityItem,
                    shiCapacity: e.target.value === '' ? null : Math.max(0, parseInt(e.target.value) || 0)
                  })}
                  placeholder="Ví dụ: 70"
                />
              </div>
            </div>
            
            <div className="flex justify-end gap-2 pt-4 border-t border-zinc-100">
              <Button
                variant="outline"
                onClick={() => setEditingCapacityItem(null)}
              >
                Hủy
              </Button>
              <Button
                onClick={async () => {
                  try {
                    await setDoc(doc(db, 'medical_equipment_capacities', editingCapacityItem.id), {
                      categoryId: editingCapacityItem.id.split('-')[0],
                      categoryName: editingCapacityItem.categoryName,
                      deviceName: editingCapacityItem.deviceName,
                      model: editingCapacityItem.model,
                      capacityPerDay: editingCapacityItem.capacityPerDay,
                      shiCapacity: editingCapacityItem.shiCapacity,
                      updatedAt: new Date().toISOString()
                    });
                    
                    // Log action
                    await addDoc(collection(db, 'medical_equipment_logs'), {
                      action: 'update_capacity',
                      operator: currentUser?.displayName || currentUser?.email || 'Hệ thống',
                      timestamp: new Date().toISOString(),
                      details: `Cấu hình công suất thiết kế (${editingCapacityItem.capacityPerDay}) và định mức BHYT (${editingCapacityItem.shiCapacity || 'không có'}) cho thiết bị ${editingCapacityItem.deviceName}`
                    });

                    setEditingCapacityItem(null);
                  } catch (err) {
                    console.error("Error saving capacity:", err);
                  }
                }}
                className="bg-zinc-900 hover:bg-zinc-800 text-white font-bold animate-none"
              >
                Lưu cấu hình
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal Cập nhật Lượt thực tế & Hiệu suất sử dụng */}
      {editingUtilizationItem && (
        <Modal
          isOpen={true}
          onClose={() => setEditingUtilizationItem(null)}
          title="Nhập Hiệu suất / Ngày hằng ngày"
          maxWidth="max-w-md"
        >
          <div className="space-y-4 p-4">
            <div className="p-3 bg-zinc-50 rounded-none border border-zinc-200">
              <div className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">TBYT vận hành</div>
              <div className="text-xs font-semibold text-zinc-500 mt-1">{editingUtilizationItem.categoryName}</div>
              <div className="text-sm font-bold text-zinc-900 mt-0.5">
                {editingUtilizationItem.deviceName} {editingUtilizationItem.model ? `(${editingUtilizationItem.model})` : ''}
              </div>
              <div className="text-[10px] font-bold text-tmmc-light uppercase tracking-widest mt-2 flex items-center gap-1.5 bg-tmmc-light/10/80 px-2 py-1 rounded-none border border-tmmc-light/20">
                <span>Công suất thiết kế của nhóm: {
                  (() => {
                    const matchedCap = utilizationData.find(u => u.id === editingUtilizationItem.id);
                    return matchedCap ? matchedCap.capacityPerDay : 14;
                  })()
                } lượt/ngày</span>
              </div>
            </div>
            
            <div className="space-y-4">
              <div className="p-3.5 bg-amber-50/50 border border-amber-100 rounded-none">
                <span className="text-[10px] font-bold text-amber-800 uppercase tracking-widest block mb-2">Phương thức nhập</span>
                <div className="flex gap-4">
                  <label className="flex items-center gap-2 text-xs font-semibold text-zinc-700 cursor-pointer">
                    <input 
                      type="radio" 
                      name="inputMode" 
                      defaultChecked 
                      id="input-mode-cases"
                      className="accent-zinc-950" 
                    />
                    <span>Nhập Lượt thực tế / Ngày</span>
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">
                    Số lượt thực tế / Ngày
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-bold focus:outline-none focus:ring-1 focus:ring-zinc-950 transition-all animate-none"
                    value={editingUtilizationItem.actualCasesPerDay === null ? '' : editingUtilizationItem.actualCasesPerDay}
                    onChange={(e) => {
                      const cases = e.target.value === '' ? null : Math.max(0, parseFloat(e.target.value) || 0);
                      const matchedCap = utilizationData.find(u => u.id === editingUtilizationItem.id);
                      const cap = matchedCap ? matchedCap.capacityPerDay : 14;
                      const pct = cases !== null && cap > 0 ? Math.round((cases / cap) * 100) : null;
                      
                      setEditingUtilizationItem({
                        ...editingUtilizationItem,
                        actualCasesPerDay: cases,
                        utilizationPercent: pct
                      });
                    }}
                    placeholder="Nhập số lượt"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">
                    Hiệu suất (%)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min={0}
                      max={550}
                      className="w-full pl-3 pr-8 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-bold focus:outline-none focus:ring-1 focus:ring-zinc-950 transition-all animate-none"
                      value={editingUtilizationItem.utilizationPercent === null ? '' : editingUtilizationItem.utilizationPercent}
                      onChange={(e) => {
                        const pct = e.target.value === '' ? null : Math.max(0, parseInt(e.target.value) || 0);
                        const matchedCap = utilizationData.find(u => u.id === editingUtilizationItem.id);
                        const cap = matchedCap ? matchedCap.capacityPerDay : 14;
                        const cases = pct !== null && cap > 0 ? parseFloat(((pct / 100) * cap).toFixed(1)) : null;

                        setEditingUtilizationItem({
                          ...editingUtilizationItem,
                          utilizationPercent: pct,
                          actualCasesPerDay: cases
                        });
                      }}
                      placeholder="Nhập hiệu suất"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-400">%</span>
                  </div>
                </div>
              </div>

              <p className="text-[10px] text-zinc-400 italic">
                * Thay đổi ở một trong hai ô trên sẽ tự động quy đổi ô còn lại dựa trên Công suất thiết kế của nhóm thiết bị này. Dữ liệu sẽ được tự động áp dụng cho các báo cáo sau này cho đến khi có lượt nhập mới hơn.
              </p>
            </div>
            
            <div className="flex justify-end gap-2 pt-4 border-t border-zinc-100">
              <Button
                variant="outline"
                onClick={() => setEditingUtilizationItem(null)}
              >
                Hủy
              </Button>
              <Button
                onClick={async () => {
                  try {
                    await setDoc(doc(db, 'medical_equipment_utilization_logs', editingUtilizationItem.id), {
                      categoryId: editingUtilizationItem.id.split('-')[0],
                      categoryName: editingUtilizationItem.categoryName,
                      deviceName: editingUtilizationItem.deviceName,
                      model: editingUtilizationItem.model,
                      actualCasesPerDay: editingUtilizationItem.actualCasesPerDay,
                      utilizationPercent: editingUtilizationItem.utilizationPercent,
                      updatedAt: new Date().toISOString()
                    });
                    
                    // Log action
                    await addDoc(collection(db, 'medical_equipment_logs'), {
                      action: 'update_utilization',
                      operator: currentUser?.displayName || currentUser?.email || 'Hệ thống',
                      timestamp: new Date().toISOString(),
                      details: `Cập nhật hiệu suất sử dụng hằng ngày cho thiết bị ${editingUtilizationItem.deviceName}: Hiệu suất ${editingUtilizationItem.utilizationPercent || 0}%, Lượt thực tế ${editingUtilizationItem.actualCasesPerDay || 0}`
                    });

                    setEditingUtilizationItem(null);
                  } catch (err) {
                    console.error("Error saving utilization:", err);
                  }
                }}
                className="bg-zinc-900 hover:bg-zinc-800 text-white font-bold animate-none"
              >
                Cập nhật dữ liệu
              </Button>
            </div>
          </div>
        </Modal>
      )}

    </div>
  );
};