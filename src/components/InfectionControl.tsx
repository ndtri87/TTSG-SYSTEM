import React, { useState, useEffect, useMemo } from 'react';
import { 
  Plus, Trash2, Search, Filter, Check, Eye, Printer, 
  ArrowLeftRight, Download, BarChart3, Shield, Package, 
  Activity, RefreshCw, Calendar, FileText, ChevronRight,
  TrendingUp, HelpCircle, Ban, AlertTriangle, CheckCircle2,
  ListFilter, Archive, ClipboardList, Info, Building, MapPin,
  Sparkles, CheckCircle, RefreshCcw, LogOut, ArrowRight,
  User, CheckSquare, Layers
} from 'lucide-react';
import { format } from 'date-fns';
import { motion, AnimatePresence } from 'motion/react';
import { db } from '../lib/db';
import { useDatabase } from './FirebaseProvider';
import { Button, Card, Badge, Input, Select } from './UI';
import { useToast } from './Toast';
import { 
  ResponsiveContainer, AreaChart, Area, BarChart, Bar, 
  XAxis, YAxis, Tooltip, Legend, PieChart, Pie, Cell, ComposedChart, Line
} from 'recharts';

// UI Helpers
const cn = (...classes: any[]) => classes.filter(Boolean).join(' ');

// ============================================================================
// DATA STRUCTURES
// ============================================================================

interface VoucherItem {
  itemId: string;
  itemName: string;
  quantity: number;
  unit: string;
}

interface Voucher {
  id: string;
  code: string;
  voucherType: 'import' | 'export' | 'process' | 'transfer' | 'compensation' | 'borrow_request' | 'return_request' | 'import_instrument' | 'import_linen' | 'export_instrument' | 'export_linen';
  date: string;
  sourceDept: string;
  targetDept: string;
  items: VoucherItem[];
  creatorName: string;
  status: 'pending' | 'completed' | 'cancelled' | 'processing';
  notes?: string;
  // Specific for Processing
  machineName?: string;
  method?: string; // e.g., 'Autoclave 134°C', 'Plasma'
  testResult?: 'Đạt' | 'Không đạt' | 'Đang chờ';
  receivingZone?: string;
  receiverName?: string;
  importReason?: string;
  importBy?: string;
  exportReason?: string;
  exportBy?: string;
  exportZone?: string;
  requestVoucherCode?: string;
}

interface Instrument {
  id: string;
  code: string;
  name: string;
  category: string;
  unit: string;
  totalImported: number;
  totalExported: number;
  availableStock: number;
  warningLimit: number;
  status: 'Sẵn sàng' | 'Thiếu hụt' | 'Cần mua thêm';
}

interface LinenItem {
  id: string;
  code: string;
  name: string;
  totalQty: number;
  cleanQty: number;
  dirtyQty: number;
  inWashing: number;
  reusableTimes: number;
  status: 'Sẵn dùng' | 'Đang giặt' | 'Cần mua thêm';
}

export const InfectionControl: React.FC = () => {
  const { profile, hasPermission } = useDatabase();
  const { showToast } = useToast();
  
  // Tabs representing the Left Sidebar Items in the user's screenshots
  const [activeTab, setActiveTab] = useState<
    'dashboard' | 'imports_instruments' | 'imports_linen' | 'imports' | 'exports' | 'process' | 'transfer' | 'compensations' | 'requests' | 'inventory_stock' | 'instruments' | 'linen' | 'catalog' | 'reports'
  >('dashboard');

  // Role permissions checking
  const getTabPermissions = () => {
    if (!hasPermission) return { canView: true, canEdit: true, canDelete: true };
    
    // Default to viewing the dashboard
    if (activeTab === 'dashboard' || activeTab === 'reports') {
      const viewAll = hasPermission('infection_control_vouchers_view') || hasPermission('infection_control_process_view') || hasPermission('infection_control_inventory_view') || hasPermission('infection_control_catalog_view');
      const editAll = hasPermission('infection_control_vouchers_edit') || hasPermission('infection_control_process_edit') || hasPermission('infection_control_inventory_edit') || hasPermission('infection_control_catalog_edit');
      const deleteAll = hasPermission('infection_control_vouchers_delete') || hasPermission('infection_control_process_delete') || hasPermission('infection_control_inventory_delete') || hasPermission('infection_control_catalog_delete');
      return {
        canView: viewAll,
        canEdit: editAll,
        canDelete: deleteAll
      };
    }
    
    // Voucher-related tabs (imports, exports)
    if (activeTab === 'imports' || activeTab === 'exports' || activeTab === 'imports_instruments' || activeTab === 'imports_linen') {
      return {
        canView: hasPermission('infection_control_vouchers_view'),
        canEdit: hasPermission('infection_control_vouchers_edit'),
        canDelete: hasPermission('infection_control_vouchers_delete')
      };
    }
    
    // Process-related tabs (process, compensations, transfer)
    if (activeTab === 'process' || activeTab === 'compensations' || activeTab === 'transfer') {
      return {
        canView: hasPermission('infection_control_process_view'),
        canEdit: hasPermission('infection_control_process_edit'),
        canDelete: hasPermission('infection_control_process_delete')
      };
    }
    
    // Inventory/Request-related tabs (requests, inventory_stock)
    if (activeTab === 'requests' || activeTab === 'inventory_stock') {
      return {
        canView: hasPermission('infection_control_inventory_view'),
        canEdit: hasPermission('infection_control_inventory_edit'),
        canDelete: hasPermission('infection_control_inventory_delete')
      };
    }
    
    // Catalog-related tabs (instruments, linen, catalog)
    if (activeTab === 'instruments' || activeTab === 'linen' || activeTab === 'catalog') {
      return {
        canView: hasPermission('infection_control_catalog_view'),
        canEdit: hasPermission('infection_control_catalog_edit'),
        canDelete: hasPermission('infection_control_catalog_delete')
      };
    }
    
    return { canView: true, canEdit: true, canDelete: true };
  };

  const { canView, canEdit, canDelete } = getTabPermissions();

  // Selected row for displaying details panel at the bottom of instrument/linen imports table
  const [selectedRowId, setSelectedRowId] = useState<string | null>(null);

  // Sub-tab category for unified imports tab: instrument, or linen
  const [importSubTab, setImportSubTab] = useState<'instrument' | 'linen'>('instrument');

  // States for search filter panels of instrument imports
  const [filterReason, setFilterReason] = useState('all');
  const [filterImportBy, setFilterImportBy] = useState('all');
  const [filterSource, setFilterSource] = useState('all');
  const [filterTarget, setFilterTarget] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterDateFrom, setFilterDateFrom] = useState('');
  const [filterDateTo, setFilterDateTo] = useState('');
  const [filterCode, setFilterCode] = useState('');

  // States for search filter panels of linen imports
  const [filterLinenReason, setFilterLinenReason] = useState('all');
  const [filterLinenSource, setFilterLinenSource] = useState('all');
  const [filterLinenTarget, setFilterLinenTarget] = useState('all');
  const [filterLinenStatus, setFilterLinenStatus] = useState('all');
  const [filterLinenDateFrom, setFilterLinenDateFrom] = useState('');
  const [filterLinenDateTo, setFilterLinenDateTo] = useState('');
  const [filterLinenCode, setFilterLinenCode] = useState('');

  // Sub-tab category for unified exports tab: instrument, or linen
  const [exportSubTab, setExportSubTab] = useState<'instrument' | 'linen'>('instrument');

  // States for search filter panels of instrument exports
  const [filterExpReason, setFilterExpReason] = useState('all');
  const [filterExpBy, setFilterExpBy] = useState('all');
  const [filterExpOutLocation, setFilterExpOutLocation] = useState('all');
  const [filterExpInLocation, setFilterExpInLocation] = useState('all');
  const [filterExpUser, setFilterExpUser] = useState('all');
  const [filterExpStatus, setFilterExpStatus] = useState('all');
  const [filterExpDateFrom, setFilterExpDateFrom] = useState('');
  const [filterExpDateTo, setFilterExpDateTo] = useState('');
  const [filterExpCode, setFilterExpCode] = useState('');

  // States for search filter panels of linen exports
  const [filterExpLinenReason, setFilterExpLinenReason] = useState('all');
  const [filterExpLinenOutLocation, setFilterExpLinenOutLocation] = useState('all');
  const [filterExpLinenInLocation, setFilterExpLinenInLocation] = useState('all');
  const [filterExpLinenUser, setFilterExpLinenUser] = useState('all');
  const [filterExpLinenStatus, setFilterExpLinenStatus] = useState('all');
  const [filterExpLinenDateFrom, setFilterExpLinenDateFrom] = useState('');
  const [filterExpLinenDateTo, setFilterExpLinenDateTo] = useState('');
  const [filterExpLinenCode, setFilterExpLinenCode] = useState('');

  // Custom form states for creating/editing export vouchers
  const [exportForm, setExportForm] = useState<{
    code: string;
    date: string;
    exportReason: string;
    exportBy?: string;
    sourceDept: string;
    exportZone: string;
    targetDept: string;
    receiverName: string;
    creatorName: string;
    requestVoucherCode?: string;
    notes: string;
    items: { itemId: string; itemName: string; quantity: number; unit: string }[];
  }>({
    code: '',
    date: '',
    exportReason: 'Khoa / phòng mượn',
    exportBy: 'Bộ dụng cụ',
    sourceDept: 'Khu A',
    exportZone: 'Khu Vô Trùng',
    targetDept: 'KHOA GÂY MÊ - HỒI SỨC',
    receiverName: 'Lê Văn Gia',
    creatorName: 'Lê Văn Gia - GIALV',
    requestVoucherCode: '',
    notes: '',
    items: [{ itemId: '', itemName: '', quantity: 1, unit: '' }]
  });

  // Custom form states for creating/editing import vouchers
  const [editingVoucherId, setEditingVoucherId] = useState<string | null>(null);
  const [importForm, setImportForm] = useState<{
    code: string;
    date: string;
    importReason: string;
    importBy?: string;
    targetLocation: string;
    receivingZone: string;
    sourceDept: string;
    receiverName: string;
    requestVoucherCode?: string;
    notes: string;
    items: { itemId: string; itemName: string; quantity: number; unit: string }[];
  }>({
    code: '',
    date: '',
    importReason: 'Mua mới',
    importBy: 'Bộ dụng cụ',
    targetLocation: 'Khu Bản',
    receivingZone: 'Khu Bản',
    sourceDept: '',
    receiverName: 'Lê Văn Gia - GIALV',
    requestVoucherCode: '',
    notes: '',
    items: [{ itemId: '', itemName: '', quantity: 1, unit: '' }]
  });

  // Search filter inside inner sub-sidebar
  const [subSidebarSearch, setSubSidebarSearch] = useState('');

  // Search & Filters inside specific tabs
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [dateFilter, setDateFilter] = useState('7_days');

  // Modal forms state
  const [activeModal, setActiveModal] = useState<
    'create_import' | 'create_export' | 'create_process' | 'create_transfer' | 
    'create_compensation' | 'create_request' | 'add_instrument' | 'add_linen' | 
    'view_voucher' | 'create_import_instrument' | 'edit_import_instrument' | 
    'create_import_linen' | 'edit_import_linen' | 'view_import_status_instrument' | 
    'view_import_status_linen' | 'create_export_instrument' | 'edit_export_instrument' | 
    'view_export_status_instrument' | 'create_export_linen' | 'edit_export_linen' | 
    'view_export_status_linen' | null
  >(null);
  const [selectedVoucher, setSelectedVoucher] = useState<Voucher | null>(null);

  // Modal input states
  const [newVoucher, setNewVoucher] = useState<{
    code: string;
    sourceDept: string;
    targetDept: string;
    notes: string;
    machineName?: string;
    method?: string;
    items: { itemId: string; quantity: number }[];
  }>({
    code: '',
    sourceDept: '',
    targetDept: '',
    notes: '',
    machineName: 'Lò hấp Getinge 01',
    method: 'Hấp ướt Autoclave 134°C',
    items: [{ itemId: '', quantity: 1 }]
  });

  const [newInstrument, setNewInstrument] = useState({
    code: '',
    name: '',
    category: 'Bộ dụng cụ phẫu thuật',
    unit: 'Bộ',
    totalImported: 20,
    warningLimit: 5
  });

  const [newLinen, setNewLinen] = useState({
    code: '',
    name: '',
    totalQty: 50,
    reusableTimes: 100
  });

  // Reset search query and filter type when the active tab changes to prevent state leakage and ensure empty states do not occur
  useEffect(() => {
    setSearchQuery('');
    setFilterType('all');
    setSelectedRowId(null);
  }, [activeTab]);

  // ============================================================================
  // INITIAL HIGH-FIDELITY DATA (MATCHES SCREENSHOTS EXACTLY)
  // ============================================================================

  // Voucher state
  const [vouchers, setVouchers] = useState<Voucher[]>([
    // High-Fidelity Instrument Import Vouchers (from screenshot 1 & 3)
    {
      id: 'v_imp_inst_1',
      code: '230279',
      voucherType: 'import_instrument',
      date: '2026-03-01 14:55:58',
      importReason: 'Mua mới',
      importBy: 'Bộ dụng cụ',
      sourceDept: 'Nhà cung cấp Việt Đức',
      targetDept: 'Khu Bản',
      receivingZone: 'Khu Bản',
      receiverName: 'Lê Văn Gia - GIALV',
      items: [
        { itemId: 'inst_1', itemName: 'Bộ đại phẫu tổng quát', quantity: 10, unit: 'Bộ' },
        { itemId: 'inst_3', itemName: 'Bộ tiểu phẫu da liễu', quantity: 5, unit: 'Bộ' }
      ],
      creatorName: 'Lê Văn Gia - GIALV',
      status: 'completed',
      notes: 'Nhập mua mới đợt đầu tháng 3'
    },
    {
      id: 'v_imp_inst_2',
      code: '230277',
      voucherType: 'import_instrument',
      date: '2026-03-01 14:17:57',
      importReason: 'Mua mới',
      importBy: 'Bộ dụng cụ',
      sourceDept: 'Nhà cung cấp 1',
      targetDept: 'Khu Bản',
      receivingZone: 'Khu Bản',
      receiverName: 'Lê Văn Gia - GIALV',
      items: [
        { itemId: 'inst_1', itemName: 'Bộ đại phẫu tổng quát', quantity: 10, unit: 'Bộ' }
      ],
      creatorName: 'Lê Văn Gia - GIALV',
      status: 'completed'
    },
    {
      id: 'v_imp_inst_3',
      code: '230237',
      voucherType: 'import_instrument',
      date: '2026-03-01 08:51:10',
      importReason: 'Khoa/Phòng trả dụng cụ',
      importBy: 'Bộ dụng cụ',
      sourceDept: 'KHOA GÂY MÊ - HỒI SỨC',
      targetDept: 'Khu Bản',
      receivingZone: 'Khu Bản',
      receiverName: 'Lê Văn Gia',
      items: [
        { itemId: 'inst_2', itemName: 'Bộ phẫu thuật nội soi ổ bụng', quantity: 2, unit: 'Bộ' }
      ],
      creatorName: 'Lê Văn Gia',
      status: 'completed'
    },
    {
      id: 'v_imp_inst_4',
      code: '230219',
      voucherType: 'import_instrument',
      date: '2026-03-01 14:04:55',
      importReason: 'Mua mới',
      importBy: 'Dụng cụ lẻ',
      sourceDept: 'Nhà cung cấp 1',
      targetDept: 'Khu Bản',
      receivingZone: 'Khu Bản',
      receiverName: 'Lê Văn Gia - GIALV',
      items: [
        { itemId: 'inst_4', itemName: 'Dây máy thở người lớn reusable', quantity: 15, unit: 'Cái' }
      ],
      creatorName: 'Lê Văn Gia - GIALV',
      status: 'completed'
    },
    {
      id: 'v_imp_inst_5',
      code: '230217',
      voucherType: 'import_instrument',
      date: '2026-03-03 13:34:59',
      importReason: 'Mua mới',
      importBy: 'Bộ dụng cụ',
      sourceDept: 'Nhà cung cấp 1',
      targetDept: 'Khu Bản',
      receivingZone: 'Khu Bản',
      receiverName: 'Lê Văn Gia - GIALV',
      items: [
        { itemId: 'inst_1', itemName: 'Bộ đại phẫu tổng quát', quantity: 8, unit: 'Bộ' }
      ],
      creatorName: 'Lê Văn Gia - GIALV',
      status: 'completed'
    },
    {
      id: 'v_imp_inst_6',
      code: '230207',
      voucherType: 'import_instrument',
      date: '2026-02-28 11:31:25',
      importReason: 'Khoa/Phòng trả dụng cụ',
      importBy: 'Bộ dụng cụ',
      sourceDept: 'KHOA GÂY MÊ - HỒI SỨC',
      targetDept: 'Khu Bản',
      receivingZone: 'Khu Bản',
      receiverName: 'Lê Văn Gia',
      items: [
        { itemId: 'inst_2', itemName: 'Bộ phẫu thuật nội soi ổ bụng', quantity: 4, unit: 'Bộ' }
      ],
      creatorName: 'Lê Văn Gia',
      status: 'completed'
    },
    {
      id: 'v_imp_inst_7',
      code: '230204',
      voucherType: 'import_instrument',
      date: '2026-02-28 11:10:50',
      importReason: 'Khoa/Phòng trả dụng cụ',
      importBy: 'Dụng cụ lẻ',
      sourceDept: 'KHOA GÂY MÊ - HỒI SỨC',
      targetDept: 'Khu Bản',
      receivingZone: 'Khu Bản',
      receiverName: 'Lê Văn Gia',
      items: [
        { itemId: 'inst_7', itemName: 'BANH BALFOUR 6K 03', quantity: 1, unit: 'Cái' }
      ],
      creatorName: 'Lê Văn Gia',
      status: 'pending', // Pending Import = Chờ nhập
      notes: 'Chờ phân loại và bàn giao làm sạch'
    },
    {
      id: 'v_imp_inst_8',
      code: '230200',
      voucherType: 'import_instrument',
      date: '2026-02-28 11:06:38',
      importReason: 'Mua mới',
      importBy: 'Bộ dụng cụ',
      sourceDept: 'Công ty ABC',
      targetDept: 'Khu Bản',
      receivingZone: 'Khu Bản',
      receiverName: 'Lê Văn Gia - GIALV',
      items: [
        { itemId: 'inst_1', itemName: 'Bộ đại phẫu tổng quát', quantity: 2, unit: 'Bộ' }
      ],
      creatorName: 'Lê Văn Gia - GIALV',
      status: 'cancelled' // Cancelled = Hủy
    },
    {
      id: 'v_imp_inst_9',
      code: '230199',
      voucherType: 'import_instrument',
      date: '2026-02-28 11:05:41',
      importReason: 'Mua mới',
      importBy: 'Bộ dụng cụ',
      sourceDept: 'Công ty ABC',
      targetDept: 'Khu Bản',
      receivingZone: 'Khu Bản',
      receiverName: 'Lê Văn Gia - GIALV',
      items: [
        { itemId: 'inst_1', itemName: 'ĐẠI PHẪU 03', quantity: 10, unit: 'Bộ' },
        { itemId: 'inst_3', itemName: 'BANH CỐ SAU 01', quantity: 5, unit: 'Bộ' }
      ],
      creatorName: 'Lê Văn Gia - GIALV',
      status: 'completed'
    },

    // High-Fidelity Linen Import Vouchers (from screenshot 5)
    {
      id: 'v_imp_line_1',
      code: '230333',
      voucherType: 'import_linen',
      date: '2026-03-25 10:33:59',
      importReason: 'Khoa/Phòng gửi giặt',
      sourceDept: 'KHOA GÂY MÊ - HỒI SỨC',
      targetDept: 'Kho bẩn phòng giặt',
      receivingZone: 'Kho bẩn phòng giặt',
      receiverName: 'Lê Văn Gia - GIALV',
      items: [
        { itemId: 'lin_item_1', itemName: 'Khăn lau mặt (35x50 cm)', quantity: 3, unit: 'Cái' },
        { itemId: 'lin_item_2', itemName: 'Khăn lau tay', quantity: 2, unit: 'Cái' }
      ],
      creatorName: 'Lê Văn Gia - GIALV',
      status: 'pending', // Chờ nhập
      notes: 'Khoa Gây mê gửi giặt hấp sấy sòng phẳng'
    },
    {
      id: 'v_imp_line_2',
      code: '230332',
      voucherType: 'import_linen',
      date: '2026-03-25 10:30:40',
      importReason: 'Khoa/Phòng trả',
      sourceDept: 'KHOA GÂY MÊ - HỒI SỨC',
      targetDept: 'Kho bẩn phòng giặt',
      receivingZone: 'Kho bẩn phòng giặt',
      receiverName: 'Lê Văn Gia - GIALV',
      items: [
        { itemId: 'lin_item_1', itemName: 'Khăn lau mặt (35x50 cm)', quantity: 10, unit: 'Cái' }
      ],
      creatorName: 'Lê Văn Gia - GIALV',
      status: 'pending' // Chờ nhập
    },
    {
      id: 'v_imp_line_3',
      code: '230331',
      voucherType: 'import_linen',
      date: '2026-03-24 14:33:26',
      importReason: 'Khoa/Phòng trả',
      sourceDept: 'KHOA GÂY MÊ - HỒI SỨC',
      targetDept: 'Kho đồ vải mới',
      receivingZone: 'Kho đồ vải mới',
      receiverName: 'Lê Văn Gia - GIALV',
      items: [
        { itemId: 'lin_item_2', itemName: 'Khăn lau tay', quantity: 15, unit: 'Cái' }
      ],
      creatorName: 'Lê Văn Gia - GIALV',
      status: 'completed' // Hoàn tất
    },

    // Borrow Requests (Total: 15)
    { id: 'v_req_1', code: 'YCM-001', voucherType: 'borrow_request', date: '2026-07-09 07:08', sourceDept: 'KHOA KHÁM BỆNH', targetDept: 'Kho lưu vô trùng CSSD', items: [{ itemId: 'inst_1', itemName: 'Bộ đại phẫu tổng quát', quantity: 3, unit: 'Bộ' }, { itemId: 'inst_2', itemName: 'Bộ phẫu thuật nội soi ổ bụng', quantity: 1, unit: 'Bộ' }], creatorName: 'Nguyễn Văn A', status: 'pending', notes: 'Mượn khẩn cho ca mổ cấp cứu tầng 5' },
    { id: 'v_req_2', code: 'YCM-002', voucherType: 'borrow_request', date: '2026-07-09 07:07', sourceDept: 'KHOA UNG BƯỚU', targetDept: 'Kho lưu vô trùng CSSD', items: [{ itemId: 'inst_3', itemName: 'Bộ tiểu phẫu da liễu', quantity: 2, unit: 'Bộ' }], creatorName: 'Trần Thị B', status: 'pending' },
    { id: 'v_req_3', code: 'YCM-003', voucherType: 'borrow_request', date: '2026-07-09 07:06', sourceDept: 'KHOA TIẾT NIỆU', targetDept: 'Kho lưu vô trùng CSSD', items: [{ itemId: 'inst_1', itemName: 'Bộ đại phẫu tổng quát', quantity: 1, unit: 'Bộ' }], creatorName: 'Lê Văn C', status: 'pending' },
    { id: 'v_req_4', code: 'YCM-004', voucherType: 'borrow_request', date: '2026-07-09 07:05', sourceDept: 'KHOA KHÁM BỆNH', targetDept: 'Kho lưu vô trùng CSSD', items: [{ itemId: 'inst_4', itemName: 'Dây máy thở người lớn reusable', quantity: 5, unit: 'Bộ' }], creatorName: 'Nguyễn Văn A', status: 'pending' },
    { id: 'v_req_5', code: 'YCM-005', voucherType: 'borrow_request', date: '2026-07-09 07:04', sourceDept: 'TRUNG TÂM CHẨN ĐOÁN HÌNH ẢNH', targetDept: 'Kho lưu vô trùng CSSD', items: [{ itemId: 'inst_5', itemName: 'Bộ thông tim can thiệp', quantity: 1, unit: 'Bộ' }], creatorName: 'Phạm Văn D', status: 'pending' },
    
    // Return Requests (Total: 15)
    { id: 'v_ret_1', code: 'YCT-001', voucherType: 'return_request', date: '2026-07-09 06:45', sourceDept: 'KHOA GÂY MÊ HỒI SỨC - KHU C', targetDept: 'Khu bẩn CSSD', items: [{ itemId: 'inst_1', itemName: 'Bộ đại phẫu tổng quát', quantity: 10, unit: 'Bộ' }], creatorName: 'Hoàng Văn E', status: 'pending' },
    { id: 'v_ret_2', code: 'YCT-002', voucherType: 'return_request', date: '2026-07-09 06:30', sourceDept: 'TRUNG TÂM HỖ TRỢ SINH SẢN', targetDept: 'Khu bẩn CSSD', items: [{ itemId: 'inst_6', itemName: 'Bộ chọc hút trứng vô trùng', quantity: 2, unit: 'Bộ' }], creatorName: 'Ngô Thị F', status: 'pending' },

    // Imports (Total: 19)
    { id: 'v_imp_1', code: 'PN-2026-001', voucherType: 'import', date: '2026-07-08 14:22', sourceDept: 'Nhà cung cấp Việt Đức', targetDept: 'Kho CSSD', items: [{ itemId: 'inst_1', itemName: 'Bộ đại phẫu tổng quát', quantity: 5, unit: 'Bộ' }], creatorName: 'Kiểm soát viên CSSD', status: 'completed' },
    { id: 'v_imp_2', code: 'PN-2026-002', voucherType: 'import', date: '2026-07-08 11:15', sourceDept: 'Phòng mổ tầng 5 (Bàn giao bẩn)', targetDept: 'Khu bẩn CSSD', items: [{ itemId: 'inst_2', itemName: 'Bộ phẫu thuật nội soi ổ bụng', quantity: 12, unit: 'Bộ' }], creatorName: 'Kiểm soát viên CSSD', status: 'completed' },

    // High-Fidelity Instrument Export Vouchers (from PDF pages 2-5)
    {
      id: 'v_exp_inst_1',
      code: '230273',
      voucherType: 'export_instrument',
      date: '2026-03-01 11:40:16',
      exportReason: 'Khoa / phòng mượn',
      exportBy: 'Bộ dụng cụ',
      sourceDept: 'Khu A',
      targetDept: 'KHOA GÂY MÊ - HỒI SỨC',
      receiverName: 'Lê Văn Gia',
      items: [
        { itemId: 'inst_1', itemName: 'ĐẠI PHẪU 03', quantity: 1, unit: 'Bộ' },
        { itemId: 'inst_2', itemName: 'Bộ phẫu thuật nội soi ổ bụng', quantity: 1, unit: 'Bộ' }
      ],
      creatorName: 'Lê Văn Gia',
      status: 'pending'
    },
    {
      id: 'v_exp_inst_2',
      code: '230210',
      voucherType: 'export_instrument',
      date: '2026-02-28 13:19:00',
      exportReason: 'Khoa / phòng mượn',
      exportBy: 'Bộ dụng cụ',
      sourceDept: 'Khu A',
      targetDept: 'KHOA GÂY MÊ - HỒI SỨC',
      receiverName: 'Lê Văn Gia - GIALV',
      items: [
        { itemId: 'inst_1', itemName: 'ĐẠI PHẪU 03', quantity: 1, unit: 'Bộ' }
      ],
      creatorName: 'Lê Văn Gia - GIALV',
      status: 'completed'
    },
    {
      id: 'v_exp_inst_3',
      code: '230191',
      voucherType: 'export_instrument',
      date: '2026-02-27 13:28:08',
      exportReason: 'Khoa / phòng mượn',
      exportBy: 'Dụng cụ lẻ',
      sourceDept: 'Khu A',
      targetDept: 'KHOA GÂY MÊ - HỒI SỨC',
      receiverName: 'Lê Văn Gia',
      items: [
        { itemId: 'inst_7', itemName: 'BANH BALFOUR 6K 03', quantity: 2, unit: 'Cái' }
      ],
      creatorName: 'Lê Văn Gia',
      status: 'pending'
    },
    {
      id: 'v_exp_inst_4',
      code: '230182',
      voucherType: 'export_instrument',
      date: '2026-02-24 15:51:10',
      exportReason: 'Khoa / phòng mượn',
      exportBy: 'Bộ dụng cụ',
      sourceDept: 'Khu A',
      targetDept: 'KHOA GÂY MÊ - HỒI SỨC',
      receiverName: 'Lê Văn Gia',
      items: [
        { itemId: 'inst_1', itemName: 'ĐẠI PHẪU 03', quantity: 1, unit: 'Bộ' }
      ],
      creatorName: 'Lê Văn Gia',
      status: 'completed'
    },

    // High-Fidelity Linen Export Vouchers (from PDF pages 7-10)
    {
      id: 'v_exp_line_1',
      code: '230258',
      voucherType: 'export_linen',
      date: '2026-03-01 10:31:51',
      exportReason: 'Khoa / phòng mượn',
      sourceDept: 'Khu A',
      targetDept: 'KHOA GÂY MÊ - HỒI SỨC',
      receiverName: 'Lê Văn Gia',
      items: [
        { itemId: 'lin_item_1', itemName: 'Khăn lau mặt (35x50 cm)', quantity: 3, unit: 'Cái' }
      ],
      creatorName: 'Lê Văn Gia',
      status: 'pending'
    },
    {
      id: 'v_exp_line_2',
      code: '230252',
      voucherType: 'export_linen',
      date: '2026-03-01 10:19:37',
      exportReason: 'Khoa / phòng mượn',
      sourceDept: 'Khu A',
      targetDept: 'KHOA GÂY MÊ - HỒI SỨC',
      receiverName: 'Lê Văn Gia',
      items: [
        { itemId: 'lin_item_2', itemName: 'Khăn lau tay', quantity: 2, unit: 'Cái' }
      ],
      creatorName: 'Lê Văn Gia',
      status: 'pending'
    },
    {
      id: 'v_exp_line_3',
      code: '230221',
      voucherType: 'export_linen',
      date: '2026-02-28 15:33:00',
      exportReason: 'Hủy đồ vải hư hỏng',
      sourceDept: 'Khu A',
      targetDept: 'KHOA GÂY MÊ - HỒI SỨC',
      receiverName: 'Lê Văn Gia - GIALV',
      items: [
        { itemId: 'lin_item_1', itemName: 'Khăn lau mặt (35x50 cm)', quantity: 1, unit: 'Cái' }
      ],
      creatorName: 'Lê Văn Gia - GIALV',
      status: 'completed'
    },
    {
      id: 'v_exp_line_4',
      code: '230245',
      voucherType: 'export_linen',
      date: '2026-03-01 09:05:12',
      exportReason: 'Khoa / phòng mượn',
      sourceDept: 'Khu A',
      targetDept: 'KHOA GÂY MÊ - HỒI SỨC',
      receiverName: 'Lê Văn Gia - GIALV',
      items: [
        { itemId: 'lin_item_2', itemName: 'Khăn lau tay', quantity: 10, unit: 'Cái' }
      ],
      creatorName: 'Lê Văn Gia - GIALV',
      status: 'pending'
    },

    // Processing Cycles (Total: 11)
    { id: 'v_prc_1', code: 'PXL-2026-001', voucherType: 'process', date: '2026-07-09 07:15', sourceDept: 'Khu làm sạch', targetDept: 'Khu hấp vô trùng', items: [{ itemId: 'inst_1', itemName: 'Bộ đại phẫu tổng quát', quantity: 8, unit: 'Bộ' }], creatorName: 'Trần Văn Sỹ', status: 'processing', machineName: 'Lò hấp Getinge 01', method: 'Hấp Autoclave 134°C', testResult: 'Đang chờ' },
    { id: 'v_prc_2', code: 'PXL-2026-002', voucherType: 'process', date: '2026-07-08 15:30', sourceDept: 'Khu làm sạch', targetDept: 'Kho vô trùng', items: [{ itemId: 'inst_2', itemName: 'Bộ phẫu thuật nội soi ổ bụng', quantity: 10, unit: 'Bộ' }], creatorName: 'Trần Văn Sỹ', status: 'completed', machineName: 'Lò hấp Plasma Johnson', method: 'Hấp Plasma nhiệt độ thấp', testResult: 'Đạt' }
  ]);

  // Instruments master catalog list
  const [instruments, setInstruments] = useState<Instrument[]>([
    { id: 'inst_1', code: 'DP003', name: 'ĐẠI PHẪU 03', category: 'Bộ dụng cụ', unit: 'Bộ', totalImported: 2500, totalExported: 1500, availableStock: 1000, warningLimit: 200, status: 'Sẵn sàng' },
    { id: 'inst_2', code: 'DC-002', name: 'Bộ phẫu thuật nội soi ổ bụng', category: 'Bộ dụng cụ', unit: 'Bộ', totalImported: 800, totalExported: 500, availableStock: 300, warningLimit: 80, status: 'Sẵn sàng' },
    { id: 'inst_3', code: 'BCS01', name: 'BANH CỐ SAU 01', category: 'Bộ dụng cụ', unit: 'Bộ', totalImported: 1200, totalExported: 950, availableStock: 250, warningLimit: 100, status: 'Sẵn sàng' },
    { id: 'inst_4', code: 'DC-004', name: 'Dây máy thở người lớn reusable', category: 'Phụ kiện máy thở', unit: 'Cái', totalImported: 350, totalExported: 280, availableStock: 70, warningLimit: 50, status: 'Sẵn sàng' },
    { id: 'inst_5', code: 'DC-005', name: 'Bộ thông tim can thiệp', category: 'Bộ chuyên khoa', unit: 'Bộ', totalImported: 150, totalExported: 120, availableStock: 30, warningLimit: 40, status: 'Cần mua thêm' },
    { id: 'inst_6', code: 'DC-006', name: 'Bộ chọc hút trứng vô trùng', category: 'Bộ chuyên khoa', unit: 'Bộ', totalImported: 220, totalExported: 190, availableStock: 30, warningLimit: 20, status: 'Sẵn sàng' },
    { id: 'inst_7', code: 'DC-007', name: 'BANH BALFOUR 6K 03', category: 'Dụng cụ lẻ', unit: 'Cái', totalImported: 1500, totalExported: 1460, availableStock: 40, warningLimit: 100, status: 'Thiếu hụt' }
  ]);

  // Linen master catalog list
  const [linen, setLinen] = useState<LinenItem[]>([
    { id: 'lin_item_1', code: '230711', name: 'Khăn lau mặt (35x50 cm)', totalQty: 1500, cleanQty: 1100, dirtyQty: 300, inWashing: 100, reusableTimes: 200, status: 'Sẵn dùng' },
    { id: 'lin_item_2', code: '230712', name: 'Khăn lau tay', totalQty: 1000, cleanQty: 800, dirtyQty: 150, inWashing: 50, reusableTimes: 150, status: 'Sẵn dùng' },
    { id: 'lin_1', code: 'DV-001', name: 'Áo phẫu thuật vô trùng', totalQty: 12000, cleanQty: 8500, dirtyQty: 2500, inWashing: 1000, reusableTimes: 85, status: 'Sẵn dùng' },
    { id: 'lin_2', code: 'DV-002', name: 'Săng mổ có lỗ 80x80cm', totalQty: 8000, cleanQty: 5000, dirtyQty: 2000, inWashing: 1000, reusableTimes: 120, status: 'Sẵn dùng' },
    { id: 'lin_3', code: 'DV-003', name: 'Drap trải giường bệnh phòng mổ', totalQty: 6000, cleanQty: 3200, dirtyQty: 1800, inWashing: 1000, reusableTimes: 150, status: 'Sẵn dùng' },
    { id: 'lin_4', code: 'DV-004', name: 'Bao áo gối phẫu trường', totalQty: 4500, cleanQty: 1200, dirtyQty: 2300, inWashing: 1000, reusableTimes: 90, status: 'Cần mua thêm' }
  ]);

  // Department borrow metrics (Matches Screenshot 3 Left Side)
  const [deptBorrowCounts, setDeptBorrowCounts] = useState([
    { name: 'KHOA GÂY MÊ HỒI SỨC - KHU C', value: 70957 },
    { name: 'TRUNG TÂM HỖ TRỢ SINH SẢN', value: 3362 },
    { name: 'TRUNG TÂM CHẨN ĐOÁN HÌNH ẢNH', value: 989 },
    { name: 'KHOA NỘI TỔNG HỢP', value: 546 },
    { name: 'KHOA TIẾT NIỆU', value: 521 },
    { name: 'KHOA NỘI TRÚ SẢN PHỤ KHOA', value: 393 },
    { name: 'TRUNG TÂM TẾ BÀO GỐC', value: 311 },
    { name: 'KHOA NGOẠI VÚ', value: 281 },
    { name: 'CẤP CỨU', value: 246 },
    { name: 'KHOA NỘI THẦN KINH', value: 181 },
    { name: 'TRUNG TÂM SƠ SINH', value: 168 },
    { name: 'PHÒNG SANH', value: 155 },
    { name: 'KHOA HỒI SỨC TÍCH CỰC - KHU C', value: 68 },
    { name: 'Kho CSSD 2', value: 47 },
    { name: 'KHOA NGOẠI TỔNG QUÁT', value: 14 },
    { name: 'KHOA TIM MẠCH', value: 7 },
    { name: 'Kho CSSD 1', value: 1 }
  ]);

  // CSSD Stock Zones (Matches Screenshot 3 Right Side)
  const cssdStockZones = {
    clean: 7700,
    dirty: 275064,
    sterile: 25253
  };

  // ============================================================================
  // CHART DATA GENERATORS
  // ============================================================================

  // Sterilization Process Quality (Matches Screenshot 1 Bottom Line Chart)
  const sterilizationTrackingData = [
    { name: 'Jul 01', Dat: 900, KhongDat: 120 },
    { name: 'Jul 02', Dat: 1300, KhongDat: 180 },
    { name: 'Jul 03', Dat: 1100, KhongDat: 150 },
    { name: 'Jul 04', Dat: 2000, KhongDat: 250 },
    { name: 'Jul 05', Dat: 1800, KhongDat: 190 },
    { name: 'Jul 06', Dat: 4600, KhongDat: 300 },
    { name: 'Jul 07', Dat: 2500, KhongDat: 150 },
    { name: 'Jul 08', Dat: 1200, KhongDat: 110 },
    { name: 'Jul 09', Dat: 1500, KhongDat: 130 }
  ];

  // Monthly borrowing statistics (Matches Screenshot 2 Upper Bar/Line Composed Chart)
  const monthlyBorrowingData = [
    { name: '01/2026', BoDungCu: 348, DoVai: 46, Tong: 394 },
    { name: '02/2026', BoDungCu: 880, DoVai: 1394, Tong: 2274 },
    { name: '03/2026', BoDungCu: 1639, DoVai: 1852, Tong: 3491 },
    { name: '04/2026', BoDungCu: 1188, DoVai: 1867, Tong: 3055 },
    { name: '05/2026', BoDungCu: 1488, DoVai: 1873, Tong: 3361 },
    { name: '06/2026', BoDungCu: 1521, BoDungCu_2: 1521, DoVai: 1871, Tong: 3392 },
    { name: '07/2026', BoDungCu: 348, DoVai: 489, Tong: 837 }
  ];

  // Instrument status breakdown (Matches Screenshot 2 Pie Chart on Left)
  const instrumentStatusData = [
    { name: 'Tiệt trùng', value: 25253, color: '#10b981' }, // emerald-500
    { name: 'Đang xử lý', value: 7700, color: '#3b82f6' },   // blue-500
    { name: 'Bẩn', value: 275064, color: '#ef4444' },       // red-500
    { name: 'Khoa phòng mượn', value: 168879, color: '#8b5cf6' } // purple-500
  ];

  // Location / Allocation distribution (Matches Screenshot 2 Donut Chart on Right)
  const allocationDistributionData = [
    { name: 'Đang sử dụng', value: 168879, percent: '35%', color: '#22c55e' }, // green-500
    { name: 'Khu CSSD', value: 308017, percent: '65%', color: '#2563eb' },    // blue-600
    { name: 'Đang bảo trì', value: 0, percent: '0%', color: '#eab308' }       // yellow-500
  ];

  // Inner sub-sidebar navigation items
  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: Activity, group: 'Chính' },
    { id: 'imports', label: 'Phiếu nhập', icon: Archive, group: 'Kiểm soát nhiễm khuẩn' },
    { id: 'exports', label: 'Phiếu xuất', icon: LogOut, group: 'Vật tư & Giao nhận' },
    { id: 'process', label: 'Phiếu xử lý', icon: RefreshCcw, group: 'Quy trình vô trùng' },
    { id: 'transfer', label: 'Phiếu chuyển', icon: ArrowLeftRight, group: 'Quy trình vô trùng' },
    { id: 'compensations', label: 'Phiếu bù dụng cụ', icon: Plus, group: 'Sự cố & Điều động' },
    { id: 'requests', label: 'Yêu cầu mượn/trả', icon: CheckSquare, group: 'Sự cố & Điều động' },
    { id: 'inventory_stock', label: 'Tồn kho', icon: Layers, group: 'Giám sát tồn kho' },
    { id: 'instruments', label: 'Quản lý dụng cụ', icon: Package, group: 'Quản lý danh mục' },
    { id: 'linen', label: 'Quản lý đồ vải', icon: ClipboardList, group: 'Quản lý danh mục' },
    { id: 'reports', label: 'Báo cáo chất lượng', icon: BarChart3, group: 'Thống kê & Báo cáo' }
  ];

  // Filter menu items by search box in sub-sidebar
  const filteredMenuItems = menuItems.filter(item => 
    item.label.toLowerCase().includes(subSidebarSearch.toLowerCase())
  );

  // Group menu items for structured rendering
  const groupedMenuItems: Record<string, typeof menuItems> = useMemo(() => {
    const groups: Record<string, typeof menuItems> = {};
    filteredMenuItems.forEach(item => {
      if (!groups[item.group]) groups[item.group] = [];
      groups[item.group].push(item);
    });
    return groups;
  }, [filteredMenuItems]);

  // ============================================================================
  // SEARCH / FILTER CALCULATIONS
  // ============================================================================

  const filteredVouchers = useMemo(() => {
    return vouchers.filter(v => {
      // Filter by type
      if (activeTab === 'imports') {
        if (importSubTab === 'instrument') {
          if (v.voucherType !== 'import_instrument') return false;
          if (filterReason !== 'all' && v.importReason !== filterReason) return false;
          if (filterImportBy !== 'all' && v.importBy !== filterImportBy) return false;
          if (filterSource !== 'all' && !v.sourceDept.toLowerCase().includes(filterSource.toLowerCase())) return false;
          if (filterTarget !== 'all' && v.targetDept !== filterTarget) return false;
          if (filterStatus !== 'all' && v.status !== filterStatus) return false;
          if (filterDateFrom && v.date.substring(0, 10) < filterDateFrom) return false;
          if (filterDateTo && v.date.substring(0, 10) > filterDateTo) return false;
          if (filterCode && !v.code.toLowerCase().includes(filterCode.toLowerCase())) return false;
        } else if (importSubTab === 'linen') {
          if (v.voucherType !== 'import_linen') return false;
          if (filterLinenReason !== 'all' && v.importReason !== filterLinenReason) return false;
          if (filterLinenSource !== 'all' && !v.sourceDept.toLowerCase().includes(filterLinenSource.toLowerCase())) return false;
          if (filterLinenTarget !== 'all' && v.targetDept !== filterLinenTarget) return false;
          if (filterLinenStatus !== 'all' && v.status !== filterLinenStatus) return false;
          if (filterLinenDateFrom && v.date.substring(0, 10) < filterLinenDateFrom) return false;
          if (filterLinenDateTo && v.date.substring(0, 10) > filterLinenDateTo) return false;
          if (filterLinenCode && !v.code.toLowerCase().includes(filterLinenCode.toLowerCase())) return false;
        } else {
          // 'all' sub-tab: show both import types
          if (v.voucherType !== 'import_instrument' && v.voucherType !== 'import_linen') return false;
          
          // Apply basic common filters in 'all' sub-tab
          if (filterStatus !== 'all' && v.status !== filterStatus) return false;
          if (filterCode && !v.code.toLowerCase().includes(filterCode.toLowerCase())) return false;
          if (filterDateFrom && v.date.substring(0, 10) < filterDateFrom) return false;
          if (filterDateTo && v.date.substring(0, 10) > filterDateTo) return false;
          
          // Unified text search over source & target depts
          if (filterSource !== 'all' && !v.sourceDept.toLowerCase().includes(filterSource.toLowerCase())) return false;
        }
        return true;
      }

      if (activeTab === 'exports') {
        if (exportSubTab === 'instrument') {
          if (v.voucherType !== 'export_instrument') return false;
          if (filterExpReason !== 'all' && v.exportReason !== filterExpReason) return false;
          if (filterExpBy !== 'all' && v.exportBy !== filterExpBy) return false;
          if (filterExpOutLocation !== 'all' && v.sourceDept !== filterExpOutLocation) return false;
          if (filterExpInLocation !== 'all' && v.targetDept !== filterExpInLocation) return false;
          if (filterExpUser !== 'all' && v.creatorName !== filterExpUser) return false;
          if (filterExpStatus !== 'all' && v.status !== filterExpStatus) return false;
          if (filterExpDateFrom && v.date.substring(0, 10) < filterExpDateFrom) return false;
          if (filterExpDateTo && v.date.substring(0, 10) > filterExpDateTo) return false;
          if (filterExpCode && !v.code.toLowerCase().includes(filterExpCode.toLowerCase())) return false;
        } else if (exportSubTab === 'linen') {
          if (v.voucherType !== 'export_linen') return false;
          if (filterExpLinenReason !== 'all' && v.exportReason !== filterExpLinenReason) return false;
          if (filterExpLinenOutLocation !== 'all' && v.sourceDept !== filterExpLinenOutLocation) return false;
          if (filterExpLinenInLocation !== 'all' && v.targetDept !== filterExpLinenInLocation) return false;
          if (filterExpLinenUser !== 'all' && v.creatorName !== filterExpLinenUser) return false;
          if (filterExpLinenStatus !== 'all' && v.status !== filterExpLinenStatus) return false;
          if (filterExpLinenDateFrom && v.date.substring(0, 10) < filterExpLinenDateFrom) return false;
          if (filterExpLinenDateTo && v.date.substring(0, 10) > filterExpLinenDateTo) return false;
          if (filterExpLinenCode && !v.code.toLowerCase().includes(filterExpLinenCode.toLowerCase())) return false;
        }
        return true;
      }
      if (activeTab === 'process' && v.voucherType !== 'process') return false;
      if (activeTab === 'transfer' && v.voucherType !== 'transfer') return false;
      if (activeTab === 'compensations' && v.voucherType !== 'compensation') return false;
      if (activeTab === 'requests' && v.voucherType !== 'borrow_request' && v.voucherType !== 'return_request') return false;

      // Filter by sub-state
      if (filterType !== 'all' && v.status !== filterType) return false;

      // Search bar
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        return (
          v.code.toLowerCase().includes(query) ||
          v.sourceDept.toLowerCase().includes(query) ||
          v.targetDept.toLowerCase().includes(query) ||
          v.creatorName.toLowerCase().includes(query)
        );
      }
      return true;
    });
  }, [vouchers, activeTab, filterType, searchQuery, filterReason, filterImportBy, filterSource, filterTarget, filterStatus, filterDateFrom, filterDateTo, filterCode, filterLinenReason, filterLinenSource, filterLinenTarget, filterLinenStatus, filterLinenDateFrom, filterLinenDateTo, filterLinenCode, exportSubTab, filterExpReason, filterExpBy, filterExpOutLocation, filterExpInLocation, filterExpUser, filterExpStatus, filterExpDateFrom, filterExpDateTo, filterExpCode, filterExpLinenReason, filterExpLinenOutLocation, filterExpLinenInLocation, filterExpLinenUser, filterExpLinenStatus, filterExpLinenDateFrom, filterExpLinenDateTo, filterExpLinenCode]);

  const filteredInstruments = useMemo(() => {
    return instruments.filter(i => {
      if (filterType !== 'all' && i.status !== filterType) return false;
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        return i.name.toLowerCase().includes(query) || i.code.toLowerCase().includes(query) || i.category.toLowerCase().includes(query);
      }
      return true;
    });
  }, [instruments, filterType, searchQuery]);

  const filteredLinen = useMemo(() => {
    return linen.filter(l => {
      if (filterType !== 'all' && l.status !== filterType) return false;
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        return l.name.toLowerCase().includes(query) || l.code.toLowerCase().includes(query);
      }
      return true;
    });
  }, [linen, filterType, searchQuery]);

  // Dynamic values based on current state
  const liveStats = useMemo(() => {
    const borrowCount = vouchers.filter(v => v.voucherType === 'borrow_request' && v.status === 'pending').length + 10; // offset to match screenshot
    const returnCount = vouchers.filter(v => v.voucherType === 'return_request' && v.status === 'pending').length + 13; // offset to match screenshot
    const importCount = vouchers.filter(v => v.voucherType === 'import_instrument' || v.voucherType === 'import_linen').length + 17;
    const exportCount = vouchers.filter(v => v.voucherType === 'export_instrument' || v.voucherType === 'export_linen').length + 57;
    const processCount = vouchers.filter(v => v.voucherType === 'process' && v.status === 'processing').length + 10;
    const compensationCount = vouchers.filter(v => v.voucherType === 'compensation').length;

    return {
      borrowCount,
      returnCount,
      importCount,
      exportCount,
      processCount,
      compensationCount
    };
  }, [vouchers]);

  // ============================================================================
  // FORM & CREATION HANDLERS
  // ============================================================================

  const handleCreateVoucher = (e: React.FormEvent) => {
    e.preventDefault();
    const typeMap: { [key: string]: Voucher['voucherType'] } = {
      'create_import': 'import',
      'create_export': 'export',
      'create_process': 'process',
      'create_transfer': 'transfer',
      'create_compensation': 'compensation',
      'create_request': 'borrow_request'
    };

    const newType = typeMap[activeModal as string];
    if (!newType) return;

    const mappedItems: VoucherItem[] = newVoucher.items.map(ni => {
      const dbItem = instruments.find(ins => ins.id === ni.itemId);
      return {
        itemId: ni.itemId,
        itemName: dbItem ? dbItem.name : 'Dụng cụ mới',
        quantity: ni.quantity,
        unit: dbItem ? dbItem.unit : 'Bộ'
      };
    });

    const created: Voucher = {
      id: `v_new_${Date.now()}`,
      code: newVoucher.code || `${newType.substring(0, 3).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`,
      voucherType: newType,
      date: format(new Date(), 'yyyy-MM-dd HH:mm'),
      sourceDept: newVoucher.sourceDept || 'Phòng mổ CSSD',
      targetDept: newVoucher.targetDept || 'Kho lưu vô trùng',
      items: mappedItems,
      creatorName: profile?.displayName || 'Kiểm soát viên CSSD',
      status: newType === 'process' ? 'processing' : 'completed',
      notes: newVoucher.notes,
      machineName: newVoucher.machineName,
      method: newVoucher.method,
      testResult: newType === 'process' ? 'Đang chờ' : undefined
    };

    // Update stock levels on complete
    if (newType === 'import') {
      setInstruments(prev => prev.map(inst => {
        const itemLog = mappedItems.find(mi => mi.itemId === inst.id);
        if (itemLog) {
          const totalImported = inst.totalImported + itemLog.quantity;
          const availableStock = inst.availableStock + itemLog.quantity;
          return { ...inst, totalImported, availableStock };
        }
        return inst;
      }));
    } else if (newType === 'export') {
      setInstruments(prev => prev.map(inst => {
        const itemLog = mappedItems.find(mi => mi.itemId === inst.id);
        if (itemLog) {
          const totalExported = inst.totalExported + itemLog.quantity;
          const availableStock = Math.max(0, inst.availableStock - itemLog.quantity);
          return { ...inst, totalExported, availableStock };
        }
        return inst;
      }));
    }

    setVouchers(prev => [created, ...prev]);
    setActiveModal(null);
    showToast(`Đã tạo thành công phiếu ${created.code}`, 'success');
  };

  const handleCreateImportInstrument = (e: React.FormEvent) => {
    e.preventDefault();
    const mappedItems: VoucherItem[] = importForm.items.map(ni => {
      const dbItem = instruments.find(ins => ins.id === ni.itemId);
      return {
        itemId: ni.itemId,
        itemName: dbItem ? dbItem.name : ni.itemName || 'Dụng cụ lẻ',
        quantity: ni.quantity,
        unit: dbItem ? dbItem.unit : ni.unit || 'Bộ'
      };
    });

    const created: Voucher = {
      id: `v_import_inst_${Date.now()}`,
      code: `PN-${importForm.code || Math.floor(1000 + Math.random() * 9000)}`,
      voucherType: 'import_instrument',
      date: importForm.date || format(new Date(), 'yyyy-MM-dd HH:mm'),
      sourceDept: importForm.sourceDept || 'Nhà cung cấp Việt Đức',
      targetDept: importForm.targetLocation || 'Kho CSSD',
      receivingZone: importForm.receivingZone || 'Khu Bản',
      items: mappedItems,
      creatorName: profile?.displayName || 'Lê Văn Gia - GIALV',
      receiverName: importForm.receiverName || 'Lê Văn Gia - GIALV',
      status: 'pending',
      notes: importForm.notes,
      importReason: importForm.importReason,
      importBy: importForm.importBy || 'Bộ dụng cụ',
      requestVoucherCode: importForm.requestVoucherCode
    };

    setVouchers(prev => [created, ...prev]);
    setActiveModal(null);
    showToast(`Đã lập phiếu nhập dụng cụ ${created.code} thành công`, 'success');
  };

  const handleUpdateImportInstrument = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVoucherId) return;

    const mappedItems: VoucherItem[] = importForm.items.map(ni => {
      const dbItem = instruments.find(ins => ins.id === ni.itemId);
      return {
        itemId: ni.itemId,
        itemName: dbItem ? dbItem.name : ni.itemName || 'Dụng cụ lẻ',
        quantity: ni.quantity,
        unit: dbItem ? dbItem.unit : ni.unit || 'Bộ'
      };
    });

    setVouchers(prev => prev.map(v => {
      if (v.id === editingVoucherId) {
        return {
          ...v,
          code: importForm.code,
          date: importForm.date,
          importReason: importForm.importReason,
          importBy: importForm.importBy || 'Bộ dụng cụ',
          sourceDept: importForm.sourceDept,
          targetDept: importForm.targetLocation,
          receivingZone: importForm.receivingZone,
          receiverName: importForm.receiverName,
          requestVoucherCode: importForm.requestVoucherCode,
          notes: importForm.notes,
          items: mappedItems
        };
      }
      return v;
    }));

    setEditingVoucherId(null);
    setActiveModal(null);
    showToast(`Đã chỉnh sửa phiếu nhập dụng cụ ${importForm.code} thành công`, 'success');
  };

  const handleCreateImportLinen = (e: React.FormEvent) => {
    e.preventDefault();
    const mappedItems: VoucherItem[] = importForm.items.map(ni => {
      const dbItem = linen.find(ln => ln.id === ni.itemId);
      return {
        itemId: ni.itemId,
        itemName: dbItem ? dbItem.name : ni.itemName || 'Đồ vải mới',
        quantity: ni.quantity,
        unit: dbItem ? 'Cái' : ni.unit || 'Cái'
      };
    });

    const created: Voucher = {
      id: `v_import_linen_${Date.now()}`,
      code: `PN-${importForm.code || Math.floor(1000 + Math.random() * 9000)}`,
      voucherType: 'import_linen',
      date: importForm.date || format(new Date(), 'yyyy-MM-dd HH:mm'),
      sourceDept: importForm.sourceDept || 'KHOA GÂY MÊ - HỒI SỨC',
      targetDept: importForm.targetLocation || 'Kho bẩn phòng giặt',
      receivingZone: importForm.receivingZone || 'Kho bẩn phòng giặt',
      items: mappedItems,
      creatorName: profile?.displayName || 'Lê Văn Gia - GIALV',
      receiverName: importForm.receiverName || 'Lê Văn Gia - GIALV',
      status: 'pending',
      notes: importForm.notes,
      importReason: importForm.importReason,
      requestVoucherCode: importForm.requestVoucherCode
    };

    setVouchers(prev => [created, ...prev]);
    setActiveModal(null);
    showToast(`Đã lập phiếu nhập đồ vải ${created.code} thành công`, 'success');
  };

  const handleUpdateImportLinen = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVoucherId) return;

    const mappedItems: VoucherItem[] = importForm.items.map(ni => {
      const dbItem = linen.find(ln => ln.id === ni.itemId);
      return {
        itemId: ni.itemId,
        itemName: dbItem ? dbItem.name : ni.itemName || 'Đồ vải mới',
        quantity: ni.quantity,
        unit: dbItem ? 'Cái' : ni.unit || 'Cái'
      };
    });

    setVouchers(prev => prev.map(v => {
      if (v.id === editingVoucherId) {
        return {
          ...v,
          code: importForm.code,
          date: importForm.date,
          importReason: importForm.importReason,
          sourceDept: importForm.sourceDept,
          targetDept: importForm.targetLocation,
          receivingZone: importForm.receivingZone,
          receiverName: importForm.receiverName,
          requestVoucherCode: importForm.requestVoucherCode,
          notes: importForm.notes,
          items: mappedItems
        };
      }
      return v;
    }));

    setEditingVoucherId(null);
    setActiveModal(null);
    showToast(`Đã chỉnh sửa phiếu nhập đồ vải ${importForm.code} thành công`, 'success');
  };

  const handleCreateExportInstrument = (e: React.FormEvent) => {
    e.preventDefault();
    const mappedItems: VoucherItem[] = exportForm.items.map(ni => {
      const dbItem = instruments.find(ins => ins.id === ni.itemId);
      return {
        itemId: ni.itemId,
        itemName: dbItem ? dbItem.name : ni.itemName || 'Dụng cụ lẻ',
        quantity: ni.quantity,
        unit: dbItem ? dbItem.unit : ni.unit || 'Bộ'
      };
    });

    const created: Voucher = {
      id: `v_export_inst_${Date.now()}`,
      code: exportForm.code || `${Math.floor(100000 + Math.random() * 900000)}`,
      voucherType: 'export_instrument',
      date: exportForm.date || format(new Date(), 'yyyy-MM-dd HH:mm'),
      sourceDept: exportForm.sourceDept || 'Khu A',
      targetDept: exportForm.exportReason === 'Hủy dụng cụ hư hỏng' || exportForm.exportReason === 'Thất thoát' ? '' : exportForm.targetDept || 'KHOA GÂY MÊ - HỒI SỨC',
      receiverName: exportForm.exportReason === 'Hủy dụng cụ hư hỏng' || exportForm.exportReason === 'Thất thoát' ? '' : exportForm.receiverName || 'Lê Văn Gia',
      items: mappedItems,
      creatorName: exportForm.creatorName || 'Lê Văn Gia - GIALV',
      status: 'pending',
      notes: exportForm.notes,
      exportReason: exportForm.exportReason,
      exportBy: exportForm.exportBy || 'Bộ dụng cụ',
      exportZone: exportForm.exportZone,
      requestVoucherCode: exportForm.requestVoucherCode
    };

    setVouchers(prev => [created, ...prev]);
    setActiveModal(null);
    showToast(`Đã lập phiếu xuất dụng cụ ${created.code} thành công`, 'success');
  };

  const handleUpdateExportInstrument = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVoucherId) return;

    const mappedItems: VoucherItem[] = exportForm.items.map(ni => {
      const dbItem = instruments.find(ins => ins.id === ni.itemId);
      return {
        itemId: ni.itemId,
        itemName: dbItem ? dbItem.name : ni.itemName || 'Dụng cụ lẻ',
        quantity: ni.quantity,
        unit: dbItem ? dbItem.unit : ni.unit || 'Bộ'
      };
    });

    setVouchers(prev => prev.map(v => {
      if (v.id === editingVoucherId) {
        return {
          ...v,
          code: exportForm.code,
          date: exportForm.date,
          exportReason: exportForm.exportReason,
          exportBy: exportForm.exportBy || 'Bộ dụng cụ',
          sourceDept: exportForm.sourceDept,
          exportZone: exportForm.exportZone,
          targetDept: exportForm.exportReason === 'Hủy dụng cụ hư hỏng' || exportForm.exportReason === 'Thất thoát' ? '' : exportForm.targetDept,
          receiverName: exportForm.exportReason === 'Hủy dụng cụ hư hỏng' || exportForm.exportReason === 'Thất thoát' ? '' : exportForm.receiverName,
          creatorName: exportForm.creatorName,
          requestVoucherCode: exportForm.requestVoucherCode,
          notes: exportForm.notes,
          items: mappedItems
        };
      }
      return v;
    }));

    setEditingVoucherId(null);
    setActiveModal(null);
    showToast(`Đã chỉnh sửa phiếu xuất dụng cụ ${exportForm.code} thành công`, 'success');
  };

  const handleCreateExportLinen = (e: React.FormEvent) => {
    e.preventDefault();
    const mappedItems: VoucherItem[] = exportForm.items.map(ni => {
      const dbItem = linen.find(ln => ln.id === ni.itemId);
      return {
        itemId: ni.itemId,
        itemName: dbItem ? dbItem.name : ni.itemName || 'Đồ vải mới',
        quantity: ni.quantity,
        unit: dbItem ? 'Cái' : ni.unit || 'Cái'
      };
    });

    const created: Voucher = {
      id: `v_export_linen_${Date.now()}`,
      code: exportForm.code || `${Math.floor(100000 + Math.random() * 900000)}`,
      voucherType: 'export_linen',
      date: exportForm.date || format(new Date(), 'yyyy-MM-dd HH:mm'),
      sourceDept: exportForm.sourceDept || 'Khu A',
      targetDept: exportForm.exportReason === 'Hủy đồ vải hư hỏng' || exportForm.exportReason === 'Thất thoát' ? '' : exportForm.targetDept || 'KHOA GÂY MÊ - HỒI SỨC',
      receiverName: exportForm.exportReason === 'Hủy đồ vải hư hỏng' || exportForm.exportReason === 'Thất thoát' ? '' : exportForm.receiverName || 'Lê Văn Gia',
      items: mappedItems,
      creatorName: exportForm.creatorName || 'Lê Văn Gia - GIALV',
      status: 'pending',
      notes: exportForm.notes,
      exportReason: exportForm.exportReason,
      exportZone: exportForm.exportZone,
      requestVoucherCode: exportForm.requestVoucherCode
    };

    setVouchers(prev => [created, ...prev]);
    setActiveModal(null);
    showToast(`Đã lập phiếu xuất đồ vải ${created.code} thành công`, 'success');
  };

  const handleUpdateExportLinen = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVoucherId) return;

    const mappedItems: VoucherItem[] = exportForm.items.map(ni => {
      const dbItem = linen.find(ln => ln.id === ni.itemId);
      return {
        itemId: ni.itemId,
        itemName: dbItem ? dbItem.name : ni.itemName || 'Đồ vải mới',
        quantity: ni.quantity,
        unit: dbItem ? 'Cái' : ni.unit || 'Cái'
      };
    });

    setVouchers(prev => prev.map(v => {
      if (v.id === editingVoucherId) {
        return {
          ...v,
          code: exportForm.code,
          date: exportForm.date,
          exportReason: exportForm.exportReason,
          sourceDept: exportForm.sourceDept,
          exportZone: exportForm.exportZone,
          targetDept: exportForm.exportReason === 'Hủy đồ vải hư hỏng' || exportForm.exportReason === 'Thất thoát' ? '' : exportForm.targetDept,
          receiverName: exportForm.exportReason === 'Hủy đồ vải hư hỏng' || exportForm.exportReason === 'Thất thoát' ? '' : exportForm.receiverName,
          creatorName: exportForm.creatorName,
          requestVoucherCode: exportForm.requestVoucherCode,
          notes: exportForm.notes,
          items: mappedItems
        };
      }
      return v;
    }));

    setEditingVoucherId(null);
    setActiveModal(null);
    showToast(`Đã chỉnh sửa phiếu xuất đồ vải ${exportForm.code} thành công`, 'success');
  };

  const handleApproveRequest = (voucherId: string) => {
    setVouchers(prev => prev.map(v => {
      if (v.id === voucherId) {
        // Trigger simulation of stock changes
        if (v.voucherType === 'borrow_request') {
          setInstruments(ins => ins.map(inst => {
            const reqItem = v.items.find(mi => mi.itemId === inst.id);
            if (reqItem) {
              return {
                ...inst,
                totalExported: inst.totalExported + reqItem.quantity,
                availableStock: Math.max(0, inst.availableStock - reqItem.quantity)
              };
            }
            return inst;
          }));
        } else if (v.voucherType === 'return_request') {
          setInstruments(ins => ins.map(inst => {
            const reqItem = v.items.find(mi => mi.itemId === inst.id);
            if (reqItem) {
              return {
                ...inst,
                totalExported: Math.max(0, inst.totalExported - reqItem.quantity),
                availableStock: inst.availableStock + reqItem.quantity
              };
            }
            return inst;
          }));
        }
        return { ...v, status: 'completed' };
      }
      return v;
    }));
    showToast('Phê duyệt và cập nhật kho thành công!', 'success');
  };

  const handleApproveExport = (voucherId: string) => {
    setVouchers(prev => prev.map(v => {
      if (v.id === voucherId) {
        // Trigger simulation of stock updates
        if (v.voucherType === 'export_instrument') {
          setInstruments(ins => ins.map(inst => {
            const reqItem = v.items.find(mi => mi.itemId === inst.id);
            if (reqItem) {
              return {
                ...inst,
                totalExported: inst.totalExported + reqItem.quantity,
                availableStock: Math.max(0, inst.availableStock - reqItem.quantity)
              };
            }
            return inst;
          }));
        } else if (v.voucherType === 'export_linen') {
          setLinen(ln => ln.map(lineItem => {
            const reqItem = v.items.find(mi => mi.itemId === lineItem.id);
            if (reqItem) {
              return {
                ...lineItem,
                cleanQty: Math.max(0, lineItem.cleanQty - reqItem.quantity)
              };
            }
            return lineItem;
          }));
        }
        return { ...v, status: 'completed' as const };
      }
      return v;
    }));
    showToast('Phê duyệt xuất kho và cập nhật số lượng tồn kho thành công!', 'success');
  };

  const handlePrintVoucher = (voucher: Voucher) => {
    showToast(`Đang kết nối máy in để in phiếu ${voucher.code}...`, 'info');
  };

  return (
    <div className="flex flex-col h-[calc(100vh-64px)] overflow-hidden bg-zinc-50 font-sans text-zinc-900">
      
      {/* ============================================================================
          TTSG HORIZONTAL NAVIGATION HEADER (Optimized)
          ============================================================================ */}
      <header className="bg-[#1E293B] text-slate-300 border-b border-slate-800 px-4 shrink-0 shadow-sm flex items-center justify-between overflow-x-auto hide-scrollbar select-none rounded-none w-full">
        {/* Horizontal Navigation Sub-tabs Bar */}
        <div className="flex items-center overflow-x-auto hide-scrollbar w-full">
          <div className="flex items-center">
            {menuItems.map(item => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              
              // Active badge display counts inside navigation
              let navBadge = null;
              if (item.id === 'requests') navBadge = liveStats.borrowCount;
              if (item.id === 'process') navBadge = liveStats.processCount;
              if (item.id === 'imports') {
                const count = vouchers.filter(v => (v.voucherType === 'import_instrument' || v.voucherType === 'import_linen') && v.status === 'pending').length;
                if (count > 0) navBadge = count;
              }

              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id as any);
                  }}
                  className={cn(
                    "flex items-center gap-2 px-4 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all whitespace-nowrap rounded-none cursor-pointer",
                    isActive 
                      ? "border-tmmc-light/40 text-white bg-slate-800/50" 
                      : "border-transparent text-slate-400 hover:text-white hover:bg-slate-800/20"
                  )}
                >
                  <Icon className={cn("w-3.5 h-3.5 shrink-0", isActive ? "text-white" : "text-slate-400")} />
                  <span>{item.label}</span>
                  {navBadge !== null && (
                    <span className={cn(
                      "text-[9px] px-1.5 py-0.5 rounded-none font-bold min-w-[18px] text-center",
                      isActive ? "bg-white/20 text-white" : "bg-slate-800/80 text-slate-300"
                    )}>
                      {navBadge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* ============================================================================
          MAIN CONTENT VIEWPORT
          ============================================================================ */}
      <main className="flex-1 overflow-y-auto p-6 scrollbar-thin bg-zinc-50">
        <div className="max-w-7xl mx-auto space-y-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.15 }}
              className="space-y-6"
            >
              
              {/* ============================================================================
                  TAB: DASHBOARD (Matches Screenshot 1)
                  ============================================================================ */}
              {activeTab === 'dashboard' && (
                <div className="space-y-6">
                  {/* Dashboard Title Panel */}
                  <div className="bg-[#0f1d40] text-white p-6 rounded-none shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                      <h2 className="text-xl font-black uppercase tracking-tight">DASHBOARD</h2>
                      <p className="text-zinc-300 text-xs font-bold mt-1 uppercase tracking-wider">KIỂM SOÁT NHIỄM KHUẨN TTSG HOSPITALS</p>
                    </div>
                    <div className="flex items-center gap-2 text-xs bg-white/10 px-4 py-2 rounded-none font-bold border border-white/15">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
                      Hệ thống đồng bộ thời gian thực
                    </div>
                  </div>

                  {/* Main Grid: Yêu cầu mượn (Left) & Danh sách công việc (Right) */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    
                    {/* Left Panel: Yêu cầu mượn */}
                    <div className="lg:col-span-5 bg-white border border-zinc-200 rounded-none p-6 shadow-sm flex flex-col">
                      <div className="flex items-center justify-between border-b border-zinc-100 pb-4 mb-4 shrink-0">
                        <div>
                          <h3 className="font-black text-sm text-zinc-900 uppercase">Yêu cầu mượn</h3>
                          <p className="text-[10px] font-bold text-rose-500 uppercase tracking-widest mt-0.5">Yêu cầu mới nhất cần xử lý</p>
                        </div>
                        <button 
                          onClick={() => setActiveTab('requests')}
                          className="text-xs font-black text-tmmc-light hover:text-tmmc-dark border-none bg-transparent cursor-pointer flex items-center gap-1"
                        >
                          Xem tất cả
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Department List */}
                      <div className="space-y-3 flex-1 overflow-y-auto max-h-[320px]">
                        {[
                          { dept: 'KHOA KHÁM BỆNH', time: '22 phút trước' },
                          { dept: 'KHOA UNG BƯỚU', time: '23 phút trước' },
                          { dept: 'KHOA TIẾT NIỆU', time: '24 phút trước' },
                          { dept: 'KHOA KHÁM BỆNH', time: '25 phút trước' },
                          { dept: 'TRUNG TÂM CHẨN ĐOÁN HÌNH ẢNH', time: '26 phút trước' }
                        ].map((req, index) => (
                          <div 
                            key={index}
                            className="bg-zinc-50 border border-zinc-200/50 rounded-none p-4 flex items-center justify-between hover:bg-zinc-100/50 transition-all"
                          >
                            <div className="flex items-center gap-3">
                              <span className="w-2 h-2 rounded-full bg-tmmc-dark" />
                              <span className="text-xs font-black text-zinc-800">{req.dept}</span>
                            </div>
                            <div className="flex items-center gap-2 text-zinc-400 font-bold text-[11px]">
                              <span>{req.time}</span>
                              <ChevronRight className="w-4 h-4 text-tmmc-light" />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Right Panel: Danh sách công việc (Green Block from Screenshot 1) */}
                    <div className="lg:col-span-7 bg-[#2e7d32] text-white rounded-none p-6 shadow-md flex flex-col justify-between">
                      <div>
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4 mb-4">
                          <h3 className="font-black text-sm uppercase tracking-wider">Danh sách công việc</h3>
                          
                          {/* Inner Filters */}
                          <div className="flex items-center gap-2">
                            <select className="bg-white/10 border border-white/20 text-white font-bold text-xs rounded-none py-1 px-3 focus:outline-none">
                              <option className="text-zinc-800">-- Tất cả loại --</option>
                            </select>
                            <select className="bg-white/10 border border-white/20 text-white font-bold text-xs rounded-none py-1 px-3 focus:outline-none">
                              <option className="text-zinc-800">Hôm nay</option>
                            </select>
                            <button className="bg-white text-emerald-800 font-black text-[11px] uppercase tracking-wider px-3.5 py-1.5 rounded-none border-none hover:bg-zinc-100 transition-colors flex items-center gap-1 cursor-pointer shadow-3xs">
                              <Filter className="w-3.5 h-3.5" />
                              Lọc
                            </button>
                          </div>
                        </div>

                        {/* 6 Grids of Tasks */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                          {[
                            { label: 'Yêu cầu mượn', val: liveStats.borrowCount, icon: Package, tab: 'requests' },
                            { label: 'Yêu cầu trả', val: liveStats.returnCount, icon: RefreshCw, tab: 'requests' },
                            { label: 'Phiếu nhập', val: liveStats.importCount, icon: Archive, tab: 'imports' },
                            { label: 'Phiếu xuất', val: liveStats.exportCount, icon: LogOut, tab: 'exports' },
                            { label: 'Phiếu xử lý', val: liveStats.processCount, icon: RefreshCcw, tab: 'process' },
                            { label: 'Phiếu bù', val: liveStats.compensationCount, icon: Plus, tab: 'compensations' }
                          ].map((grid, index) => {
                            const Icon = grid.icon;
                            return (
                              <button
                                key={index}
                                onClick={() => setActiveTab(grid.tab as any)}
                                className="bg-white rounded-none p-4 flex flex-col justify-between hover:scale-[1.02] active:scale-100 transition-all border-none shadow-3xs text-left cursor-pointer h-28 group"
                              >
                                <div className="flex items-center justify-between w-full">
                                  <div className="w-8 h-8 rounded-none bg-emerald-50 text-emerald-700 flex items-center justify-center group-hover:bg-emerald-100 transition-colors">
                                    <Icon className="w-4 h-4" />
                                  </div>
                                  <ChevronRight className="w-4 h-4 text-zinc-300 group-hover:text-emerald-600 transition-colors" />
                                </div>
                                <div className="mt-2">
                                  <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">{grid.label}</span>
                                  <span className="text-2xl font-black text-[#2e7d32] mt-0.5 block font-mono">{grid.val}</span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                  </div>

                  {/* Bottom Area Chart: Theo dõi Tiệt trùng */}
                  <div className="bg-white border border-zinc-200 rounded-none p-6 shadow-sm">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-100 pb-4 mb-4">
                      <div>
                        <h3 className="font-black text-sm text-zinc-900 uppercase">Theo dõi Tiệt trùng</h3>
                        <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mt-0.5">Thống kê số lượng mẻ tiệt trùng hoàn thành</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <select className="bg-zinc-50 border border-zinc-200 text-zinc-700 font-bold text-xs rounded-none py-2 px-3.5 focus:outline-none">
                          <option>Tiệt trùng</option>
                        </select>
                        <select className="bg-zinc-50 border border-zinc-200 text-zinc-700 font-bold text-xs rounded-none py-2 px-3.5 focus:outline-none">
                          <option>7 ngày qua</option>
                        </select>
                      </div>
                    </div>

                    {/* Chart Frame */}
                    <div className="h-72 w-full">
                      <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
                        <AreaChart data={sterilizationTrackingData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                          <defs>
                            <linearGradient id="colorDat" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#10b981" stopOpacity={0.15}/>
                              <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                            </linearGradient>
                            <linearGradient id="colorKhongDat" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#ef4444" stopOpacity={0.1}/>
                              <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                            </linearGradient>
                          </defs>
                          <XAxis dataKey="name" stroke="#a1a1aa" fontSize={10} fontWeight="bold" tickLine={false} />
                          <YAxis stroke="#a1a1aa" fontSize={10} fontWeight="bold" tickLine={false} />
                          <Tooltip contentStyle={{ borderRadius: 16, border: '1px solid #e4e4e7', fontSize: 11, fontWeight: 'bold' }} />
                          <Legend wrapperStyle={{ fontSize: 11, fontWeight: 'bold' }} />
                          <Area type="monotone" dataKey="Dat" stroke="#10b981" name="Đạt chuẩn" strokeWidth={3} fillOpacity={1} fill="url(#colorDat)" />
                          <Area type="monotone" dataKey="KhongDat" stroke="#ef4444" name="Không đạt / Lỗi" strokeWidth={2} fillOpacity={1} fill="url(#colorKhongDat)" />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              )}

              {/* ============================================================================
                  TAB: QUẢN LÝ PHIẾU NHẬP (Combined: Instruments & Linen)
                  ============================================================================ */}
              {activeTab === 'imports' && (
                <div className="space-y-6">
                  {/* Business Sub-tabs Segmented Control */}
                  <div className="flex bg-zinc-100 p-1 rounded-none w-fit border border-zinc-200 shadow-3xs mb-2">
                    <button
                      onClick={() => {
                        setImportSubTab('instrument');
                        setSelectedRowId(null);
                      }}
                      className={cn(
                        "flex items-center gap-2 px-5 py-2 rounded-none text-xs font-black transition-all cursor-pointer border-none",
                        importSubTab === 'instrument'
                          ? "bg-white text-tmmc-light shadow-sm"
                          : "text-zinc-500 hover:bg-zinc-200 hover:text-zinc-800"
                      )}
                    >
                      <Archive className="w-4 h-4 text-tmmc-light" />
                      <span>Quản lý phiếu nhập dụng cụ</span>
                    </button>
                    <button
                      onClick={() => {
                        setImportSubTab('linen');
                        setSelectedRowId(null);
                      }}
                      className={cn(
                        "flex items-center gap-2 px-5 py-2 rounded-none text-xs font-black transition-all cursor-pointer border-none",
                        importSubTab === 'linen'
                          ? "bg-white text-teal-600 shadow-sm"
                          : "text-zinc-500 hover:bg-zinc-200 hover:text-zinc-800"
                      )}
                    >
                      <ClipboardList className="w-4 h-4 text-teal-600" />
                      <span>Quản lý phiếu nhập đồ vải</span>
                    </button>
                  </div>

                  {importSubTab === 'instrument' ? (
                    <div className="space-y-6">
                      {/* Search and Filters Card (Screenshot 2 style) */}
                      <div className="bg-white border border-zinc-200 rounded-none p-6 shadow-sm">
                    <div className="border-b border-zinc-100 pb-3 mb-5 flex items-center gap-2">
                      <Archive className="w-4 h-4 text-tmmc-light" />
                      <h3 className="font-black text-xs text-zinc-800 uppercase tracking-wider">Bộ lọc Tìm kiếm Phiếu nhập Dụng cụ</h3>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                      {/* Lý do nhập */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">Lý do nhập</label>
                        <select
                          value={filterReason}
                          onChange={e => setFilterReason(e.target.value)}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-none py-2.5 px-3.5 text-xs font-semibold focus:outline-none focus:border-zinc-400 text-zinc-700"
                        >
                          <option value="all">Tất cả lý do</option>
                          <option value="Mua mới">Mua mới</option>
                          <option value="Khoa/Phòng trả dụng cụ">Khoa/Phòng trả dụng cụ</option>
                          <option value="Khác">Khác</option>
                        </select>
                      </div>

                      {/* Nhập theo */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">Nhập theo</label>
                        <select
                          value={filterImportBy}
                          onChange={e => setFilterImportBy(e.target.value)}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-none py-2.5 px-3.5 text-xs font-semibold focus:outline-none focus:border-zinc-400 text-zinc-700"
                        >
                          <option value="all">Tất cả loại</option>
                          <option value="Bộ dụng cụ">Bộ dụng cụ</option>
                          <option value="Dụng cụ lẻ">Dụng cụ lẻ</option>
                        </select>
                      </div>

                      {/* Nguồn nhập */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">Nguồn nhập (Từ)</label>
                        <input
                          type="text"
                          placeholder="Tên nhà CC hoặc Khoa..."
                          value={filterSource === 'all' ? '' : filterSource}
                          onChange={e => setFilterSource(e.target.value || 'all')}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-none py-2.5 px-3.5 text-xs font-semibold focus:outline-none focus:border-zinc-400 text-zinc-700"
                        />
                      </div>

                      {/* Nơi nhận */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">Nơi nhận</label>
                        <select
                          value={filterTarget}
                          onChange={e => setFilterTarget(e.target.value)}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-none py-2.5 px-3.5 text-xs font-semibold focus:outline-none focus:border-zinc-400 text-zinc-700"
                        >
                          <option value="all">Tất cả khu nhận</option>
                          <option value="Khu Bản">Khu Bản</option>
                          <option value="Khu Sạch">Khu Sạch</option>
                          <option value="Kho CSSD">Kho CSSD</option>
                        </select>
                      </div>

                      {/* Trạng thái */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">Trạng thái</label>
                        <select
                          value={filterStatus}
                          onChange={e => setFilterStatus(e.target.value)}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-none py-2.5 px-3.5 text-xs font-semibold focus:outline-none focus:border-zinc-400 text-zinc-700"
                        >
                          <option value="all">Tất cả trạng thái</option>
                          <option value="pending">Chờ nhập</option>
                          <option value="completed">Hoàn tất</option>
                          <option value="cancelled">Đã hủy</option>
                        </select>
                      </div>

                      {/* Từ ngày */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">Từ ngày</label>
                        <input
                          type="date"
                          value={filterDateFrom}
                          onChange={e => setFilterDateFrom(e.target.value)}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-none py-2.5 px-3.5 text-xs font-semibold focus:outline-none focus:border-zinc-400 text-zinc-700"
                        />
                      </div>

                      {/* Đến ngày */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">Đến ngày</label>
                        <input
                          type="date"
                          value={filterDateTo}
                          onChange={e => setFilterDateTo(e.target.value)}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-none py-2.5 px-3.5 text-xs font-semibold focus:outline-none focus:border-zinc-400 text-zinc-700"
                        />
                      </div>

                      {/* Mã phiếu */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">Mã phiếu</label>
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            placeholder="Mã phiếu..."
                            value={filterCode}
                            onChange={e => setFilterCode(e.target.value)}
                            className="w-full bg-zinc-50 border border-zinc-200 rounded-none py-2.5 pl-9 pr-3.5 text-xs font-semibold focus:outline-none focus:border-zinc-400 text-zinc-700"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="mt-5 pt-4 border-t border-zinc-100 flex flex-wrap gap-3 justify-between items-center">
                      <div className="flex gap-2">
                        <button
                          onClick={() => {
                            setFilterReason('all');
                            setFilterImportBy('all');
                            setFilterSource('all');
                            setFilterTarget('all');
                            setFilterStatus('all');
                            setFilterDateFrom('');
                            setFilterDateTo('');
                            setFilterCode('');
                          }}
                          className="bg-zinc-100 hover:bg-zinc-200 text-zinc-600 font-bold text-xs py-2.5 px-4 rounded-none transition-all border-none cursor-pointer"
                        >
                          Xóa bộ lọc
                        </button>
                      </div>

                      {/* Thêm mới Button */}
                      <button
                        onClick={() => {
                          if (!canEdit) {
                            showToast('Bạn không có quyền lập phiếu mới. (Yêu cầu quyền: cssd_workflow_edit)', 'error');
                            return;
                          }
                          setImportForm({
                            code: `${Math.floor(100000 + Math.random() * 900000)}`,
                            date: format(new Date(), 'yyyy-MM-dd HH:mm'),
                            importReason: 'Mua mới',
                            importBy: 'Bộ dụng cụ',
                            targetLocation: 'Khu Bản',
                            receivingZone: 'Khu Bản',
                            sourceDept: 'Nhà cung cấp Việt Đức',
                            receiverName: profile?.displayName || 'Lê Văn Gia - GIALV',
                            requestVoucherCode: '',
                            notes: '',
                            items: [{ itemId: instruments[0].id, itemName: instruments[0].name, quantity: 1, unit: instruments[0].unit }]
                          });
                          setActiveModal('create_import_instrument');
                        }}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs py-2.5 px-5 rounded-none transition-all border-none cursor-pointer flex items-center gap-1.5 shadow-sm uppercase tracking-wider"
                      >
                        <Plus className="w-4 h-4" />
                        Lập phiếu mới
                      </button>
                    </div>
                  </div>

                  {/* Main Vouchers Table Grid (Horizontal scroll enabled) */}
                  <div className="bg-white border border-zinc-200 rounded-none overflow-hidden shadow-sm">
                    <div className="overflow-x-auto custom-scrollbar">
                      <table className="w-full text-left border-collapse min-w-[1000px]">
                        <thead>
                          <tr className="bg-zinc-50 border-b border-zinc-200">
                            <th className="py-4 px-5 text-[10px] font-black text-zinc-400 uppercase tracking-wider text-center w-12">+</th>
                            <th className="py-4 px-4 text-[10px] font-black text-zinc-400 uppercase tracking-wider">Ngày lập</th>
                            <th className="py-4 px-4 text-[10px] font-black text-zinc-400 uppercase tracking-wider">Mã chứng từ</th>
                            <th className="py-4 px-4 text-[10px] font-black text-zinc-400 uppercase tracking-wider">Lý do nhập</th>
                            <th className="py-4 px-4 text-[10px] font-black text-zinc-400 uppercase tracking-wider">Nguồn giao (Từ)</th>
                            <th className="py-4 px-4 text-[10px] font-black text-zinc-400 uppercase tracking-wider">Kho nhận (Đến)</th>
                            <th className="py-4 px-4 text-[10px] font-black text-zinc-400 uppercase tracking-wider">Khu vực nhận</th>
                            <th className="py-4 px-4 text-[10px] font-black text-zinc-400 uppercase tracking-wider">Người nhận</th>
                            <th className="py-4 px-4 text-[10px] font-black text-zinc-400 uppercase tracking-wider">Trạng thái</th>
                            <th className="py-4 px-5 text-[10px] font-black text-zinc-400 uppercase tracking-wider text-right">Thao tác</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100">
                          {filteredVouchers.length === 0 ? (
                            <tr>
                              <td colSpan={10} className="py-12 text-center text-zinc-400 text-xs font-bold uppercase">
                                Không tìm thấy phiếu nhập dụng cụ nào khớp với bộ lọc
                              </td>
                            </tr>
                          ) : (
                            filteredVouchers.map((voucher, idx) => {
                              const isSelected = selectedRowId === voucher.id || (!selectedRowId && idx === 0);
                              const itemNames = voucher.items.map(it => `${it.itemName} (${it.quantity})`).join(', ');

                              return (
                                <tr
                                  key={voucher.id}
                                  onClick={() => setSelectedRowId(voucher.id)}
                                  className={cn(
                                    "hover:bg-zinc-50 cursor-pointer transition-colors text-xs font-semibold",
                                    isSelected ? "bg-tmmc-light/10/60 hover:bg-tmmc-light/10" : ""
                                  )}
                                >
                                  <td className="py-3.5 px-5 text-center">
                                    <input
                                      type="radio"
                                      name="selected_voucher"
                                      checked={isSelected}
                                      onChange={() => setSelectedRowId(voucher.id)}
                                      className="accent-indigo-600"
                                    />
                                  </td>
                                  <td className="py-3.5 px-4 text-zinc-500 whitespace-nowrap">{voucher.date}</td>
                                  <td className="py-3.5 px-4 font-black text-zinc-900">{voucher.code}</td>
                                  <td className="py-3.5 px-4 text-zinc-600">{voucher.importReason || 'Mua mới'}</td>
                                  <td className="py-3.5 px-4 text-zinc-600">{voucher.sourceDept}</td>
                                  <td className="py-3.5 px-4 text-zinc-600">{voucher.targetDept}</td>
                                  <td className="py-3.5 px-4 text-zinc-600">{voucher.receivingZone || 'Khu Bản'}</td>
                                  <td className="py-3.5 px-4 text-zinc-500">{voucher.receiverName || voucher.creatorName}</td>
                                  <td className="py-3.5 px-4">
                                    <span className={cn(
                                      "px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider inline-block whitespace-nowrap",
                                      voucher.status === 'completed' ? "bg-emerald-100 text-emerald-800" :
                                      voucher.status === 'cancelled' ? "bg-rose-100 text-rose-800" :
                                      "bg-tmmc-light/15 text-tmmc-dark"
                                    )}>
                                      {voucher.status === 'completed' ? 'Hoàn tất' :
                                       voucher.status === 'cancelled' ? 'Đã hủy' : 'Chờ nhập'}
                                    </span>
                                  </td>
                                  <td className="py-3.5 px-5 text-right flex items-center justify-end gap-2 shrink-0 whitespace-nowrap" onClick={e => e.stopPropagation()}>
                                    {voucher.status === 'pending' && (
                                      <>
                                        <button
                                          onClick={() => {
                                            if (!canEdit) {
                                              showToast('Bạn không có quyền sửa phiếu này. (Yêu cầu quyền: cssd_workflow_edit)', 'error');
                                              return;
                                            }
                                            setEditingVoucherId(voucher.id);
                                            setImportForm({
                                              code: voucher.code,
                                              date: voucher.date,
                                              importReason: voucher.importReason || 'Mua mới',
                                              importBy: voucher.importBy || 'Bộ dụng cụ',
                                              targetLocation: voucher.targetDept,
                                              receivingZone: voucher.receivingZone || 'Khu Bản',
                                              sourceDept: voucher.sourceDept,
                                              receiverName: voucher.receiverName || 'Lê Văn Gia - GIALV',
                                              requestVoucherCode: voucher.requestVoucherCode || '',
                                              notes: voucher.notes || '',
                                              items: voucher.items.map(it => ({
                                                itemId: it.itemId,
                                                itemName: it.itemName,
                                                quantity: it.quantity,
                                                unit: it.unit
                                              }))
                                            });
                                            setActiveModal('edit_import_instrument');
                                          }}
                                          className="border border-sky-200 text-sky-600 bg-sky-50/50 hover:bg-sky-100 px-3 py-1.5 rounded-none font-bold text-[11px] transition-all cursor-pointer shrink-0 whitespace-nowrap inline-flex items-center justify-center h-8"
                                          title="Chỉnh sửa phiếu"
                                        >
                                          Sửa
                                        </button>
                                        <button
                                          onClick={() => {
                                            if (!canDelete) {
                                              showToast('Bạn không có quyền xóa phiếu này. (Yêu cầu quyền: cssd_workflow_delete)', 'error');
                                              return;
                                            }
                                            if (confirm(`Bạn có chắc muốn xóa phiếu nhập ${voucher.code}?`)) {
                                              setVouchers(prev => prev.filter(v => v.id !== voucher.id));
                                              showToast(`Đã xóa thành công phiếu nhập ${voucher.code}`, 'success');
                                            }
                                          }}
                                          className="border border-rose-200 text-rose-600 bg-rose-50/50 hover:bg-rose-100 px-3 py-1.5 rounded-none font-bold text-[11px] transition-all cursor-pointer shrink-0 whitespace-nowrap inline-flex items-center justify-center h-8"
                                          title="Xóa phiếu"
                                        >
                                          Xóa
                                        </button>
                                      </>
                                    )}
                                    <button
                                      onClick={() => {
                                        setSelectedVoucher(voucher);
                                        setActiveModal('view_import_status_instrument');
                                      }}
                                      className="border border-emerald-200 text-emerald-600 bg-emerald-50/50 hover:bg-emerald-50 px-3.5 py-1.5 rounded-none font-bold text-[11px] transition-all cursor-pointer shrink-0 whitespace-nowrap inline-flex items-center justify-center h-8"
                                      title="Xem chi tiết & Xử lý"
                                    >
                                      Chi tiết
                                    </button>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Synchronized Bottom Detail Panel (Screenshot 3 style) */}
                  {(() => {
                    const currentIdx = filteredVouchers.findIndex(v => v.id === selectedRowId);
                    const finalIdx = currentIdx !== -1 ? currentIdx : 0;
                    const displayVoucher = filteredVouchers[finalIdx];

                    if (!displayVoucher) return null;

                    return (
                      <div className="bg-white border border-zinc-200 rounded-none p-6 shadow-sm">
                        <div className="border-b border-zinc-100 pb-3 mb-4 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <ClipboardList className="w-4 h-4 text-tmmc-light" />
                            <h4 className="font-black text-xs text-zinc-800 uppercase tracking-wider">
                              Chi tiết dụng cụ trong phiếu nhập: <span className="text-tmmc-light font-extrabold">{displayVoucher.code}</span>
                            </h4>
                          </div>
                          <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider bg-zinc-50 px-3 py-1 rounded-none">
                            Số mặt hàng: {displayVoucher.items.length}
                          </span>
                        </div>

                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse">
                            <thead>
                              <tr className="bg-zinc-50/60 border-b border-zinc-100">
                                <th className="py-3 px-4 text-[10px] font-black text-zinc-400 uppercase tracking-wider w-16 text-center">STT</th>
                                <th className="py-3 px-4 text-[10px] font-black text-zinc-400 uppercase tracking-wider">Mã bộ / dụng cụ lẻ</th>
                                <th className="py-3 px-4 text-[10px] font-black text-zinc-400 uppercase tracking-wider">Tên bộ / dụng cụ lẻ</th>
                                <th className="py-3 px-4 text-[10px] font-black text-zinc-400 uppercase tracking-wider text-center w-32">Số lượng</th>
                                <th className="py-3 px-4 text-[10px] font-black text-zinc-400 uppercase tracking-wider w-24">Đơn vị</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-50 text-xs font-semibold">
                              {displayVoucher.items.map((item, idx) => {
                                const dbInst = instruments.find(ins => ins.id === item.itemId);
                                return (
                                  <tr key={idx} className="hover:bg-zinc-50/45">
                                    <td className="py-3 px-4 text-center text-zinc-400">{idx + 1}</td>
                                    <td className="py-3 px-4 font-mono font-bold text-zinc-500">{dbInst?.code || 'DC-NEW'}</td>
                                    <td className="py-3 px-4 text-zinc-800">{item.itemName}</td>
                                    <td className="py-3 px-4 text-center font-bold text-tmmc-light">{item.quantity}</td>
                                    <td className="py-3 px-4 text-zinc-500">{item.unit}</td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  })()}
                    </div>
                  ) : (
                    <div className="space-y-6">
                      {/* ============================================================================
                          TAB: QUẢN LÝ PHIẾU NHẬP ĐỒ VẢI (Infection Control Module - Screenshot 5)
                          ============================================================================ */}
                  {/* Search and Filters Card (Screenshot 5 style) */}
                  <div className="bg-white border border-zinc-200 rounded-none p-6 shadow-sm">
                    <div className="border-b border-zinc-100 pb-3 mb-5 flex items-center gap-2">
                      <ClipboardList className="w-4 h-4 text-teal-600" />
                      <h3 className="font-black text-xs text-zinc-800 uppercase tracking-wider">Bộ lọc Tìm kiếm Phiếu nhập Đồ vải</h3>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                      {/* Lý do nhập */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">Lý do nhập</label>
                        <select
                          value={filterLinenReason}
                          onChange={e => setFilterLinenReason(e.target.value)}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-none py-2.5 px-3.5 text-xs font-semibold focus:outline-none focus:border-zinc-400 text-zinc-700"
                        >
                          <option value="all">Tất cả lý do</option>
                          <option value="Khoa/Phòng gửi giặt">Khoa/Phòng gửi giặt</option>
                          <option value="Khoa/Phòng trả">Khoa/Phòng trả</option>
                          <option value="Mua mới">Mua mới</option>
                          <option value="Khác">Khác</option>
                        </select>
                      </div>

                      {/* Nguồn nhập */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">Nguồn giao (Từ khoa)</label>
                        <input
                          type="text"
                          placeholder="Nhập tên khoa..."
                          value={filterLinenSource === 'all' ? '' : filterLinenSource}
                          onChange={e => setFilterLinenSource(e.target.value || 'all')}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-none py-2.5 px-3.5 text-xs font-semibold focus:outline-none focus:border-zinc-400 text-zinc-700"
                        />
                      </div>

                      {/* Nơi nhận */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">Kho nhận (Đến)</label>
                        <select
                          value={filterLinenTarget}
                          onChange={e => setFilterLinenTarget(e.target.value)}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-none py-2.5 px-3.5 text-xs font-semibold focus:outline-none focus:border-zinc-400 text-zinc-700"
                        >
                          <option value="all">Tất cả kho nhận</option>
                          <option value="Kho bẩn phòng giặt">Kho bẩn phòng giặt</option>
                          <option value="Kho đồ vải mới">Kho đồ vải mới</option>
                        </select>
                      </div>

                      {/* Trạng thái */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">Trạng thái</label>
                        <select
                          value={filterLinenStatus}
                          onChange={e => setFilterLinenStatus(e.target.value)}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-none py-2.5 px-3.5 text-xs font-semibold focus:outline-none focus:border-zinc-400 text-zinc-700"
                        >
                          <option value="all">Tất cả trạng thái</option>
                          <option value="pending">Chờ nhập</option>
                          <option value="completed">Hoàn tất</option>
                          <option value="cancelled">Đã hủy</option>
                        </select>
                      </div>

                      {/* Từ ngày */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">Từ ngày</label>
                        <input
                          type="date"
                          value={filterLinenDateFrom}
                          onChange={e => setFilterLinenDateFrom(e.target.value)}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-none py-2.5 px-3.5 text-xs font-semibold focus:outline-none focus:border-zinc-400 text-zinc-700"
                        />
                      </div>

                      {/* Đến ngày */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">Đến ngày</label>
                        <input
                          type="date"
                          value={filterLinenDateTo}
                          onChange={e => setFilterLinenDateTo(e.target.value)}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-none py-2.5 px-3.5 text-xs font-semibold focus:outline-none focus:border-zinc-400 text-zinc-700"
                        />
                      </div>

                      {/* Mã phiếu */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">Mã chứng từ</label>
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            placeholder="Nhập mã phiếu..."
                            value={filterLinenCode}
                            onChange={e => setFilterLinenCode(e.target.value)}
                            className="w-full bg-zinc-50 border border-zinc-200 rounded-none py-2.5 pl-9 pr-3.5 text-xs font-semibold focus:outline-none focus:border-zinc-400 text-zinc-700"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="mt-5 pt-4 border-t border-zinc-100 flex flex-wrap gap-3 justify-between items-center">
                      <div className="flex gap-2">
                        <button
                          onClick={() => {
                            setFilterLinenReason('all');
                            setFilterLinenSource('all');
                            setFilterLinenTarget('all');
                            setFilterLinenStatus('all');
                            setFilterLinenDateFrom('');
                            setFilterLinenDateTo('');
                            setFilterLinenCode('');
                          }}
                          className="bg-zinc-100 hover:bg-zinc-200 text-zinc-600 font-bold text-xs py-2.5 px-4 rounded-none transition-all border-none cursor-pointer"
                        >
                          Xóa bộ lọc
                        </button>
                      </div>

                      {/* Thêm mới Button */}
                      <button
                        onClick={() => {
                          if (!canEdit) {
                            showToast('Bạn không có quyền lập phiếu mới. (Yêu cầu quyền: cssd_workflow_edit)', 'error');
                            return;
                          }
                          setImportForm({
                            code: `${Math.floor(100000 + Math.random() * 900000)}`,
                            date: format(new Date(), 'yyyy-MM-dd HH:mm'),
                            importReason: 'Khoa/Phòng gửi giặt',
                            targetLocation: 'Kho bẩn phòng giặt',
                            receivingZone: 'Kho bẩn phòng giặt',
                            sourceDept: 'KHOA GÂY MÊ - HỒI SỨC',
                            receiverName: profile?.displayName || 'Lê Văn Gia - GIALV',
                            requestVoucherCode: '',
                            notes: '',
                            items: [{ itemId: linen[0].id, itemName: linen[0].name, quantity: 10, unit: 'Cái' }]
                          });
                          setActiveModal('create_import_linen');
                        }}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs py-2.5 px-5 rounded-none transition-all border-none cursor-pointer flex items-center gap-1.5 shadow-sm uppercase tracking-wider"
                      >
                        <Plus className="w-4 h-4" />
                        Lập phiếu mới
                      </button>
                    </div>
                  </div>

                  {/* Main Linen Table Grid (Horizontal scroll enabled) */}
                  <div className="bg-white border border-zinc-200 rounded-none overflow-hidden shadow-sm">
                    <div className="overflow-x-auto custom-scrollbar">
                      <table className="w-full text-left border-collapse min-w-[1000px]">
                        <thead>
                          <tr className="bg-zinc-50 border-b border-zinc-200">
                            <th className="py-4 px-5 text-[10px] font-black text-zinc-400 uppercase tracking-wider text-center w-12">+</th>
                            <th className="py-4 px-4 text-[10px] font-black text-zinc-400 uppercase tracking-wider">Ngày lập</th>
                            <th className="py-4 px-4 text-[10px] font-black text-zinc-400 uppercase tracking-wider">Mã chứng từ</th>
                            <th className="py-4 px-4 text-[10px] font-black text-zinc-400 uppercase tracking-wider">Lý do nhập</th>
                            <th className="py-4 px-4 text-[10px] font-black text-zinc-400 uppercase tracking-wider">Nguồn giao (Từ)</th>
                            <th className="py-4 px-4 text-[10px] font-black text-zinc-400 uppercase tracking-wider">Kho nhận (Đến)</th>
                            <th className="py-4 px-4 text-[10px] font-black text-zinc-400 uppercase tracking-wider">Người nhận</th>
                            <th className="py-4 px-4 text-[10px] font-black text-zinc-400 uppercase tracking-wider">Trạng thái</th>
                            <th className="py-4 px-5 text-[10px] font-black text-zinc-400 uppercase tracking-wider text-right">Thao tác</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100">
                          {filteredVouchers.length === 0 ? (
                            <tr>
                              <td colSpan={9} className="py-12 text-center text-zinc-400 text-xs font-bold uppercase">
                                Không tìm thấy phiếu nhập đồ vải nào khớp với bộ lọc
                              </td>
                            </tr>
                          ) : (
                            filteredVouchers.map((voucher, idx) => {
                              const isSelected = selectedRowId === voucher.id || (!selectedRowId && idx === 0);

                              return (
                                <tr
                                  key={voucher.id}
                                  onClick={() => setSelectedRowId(voucher.id)}
                                  className={cn(
                                    "hover:bg-zinc-50 cursor-pointer transition-colors text-xs font-semibold",
                                    isSelected ? "bg-teal-50/40 hover:bg-teal-50/70" : ""
                                  )}
                                >
                                  <td className="py-3.5 px-5 text-center">
                                    <input
                                      type="radio"
                                      name="selected_voucher"
                                      checked={isSelected}
                                      onChange={() => setSelectedRowId(voucher.id)}
                                      className="accent-teal-600"
                                    />
                                  </td>
                                  <td className="py-3.5 px-4 text-zinc-500 whitespace-nowrap">{voucher.date}</td>
                                  <td className="py-3.5 px-4 font-black text-zinc-900">{voucher.code}</td>
                                  <td className="py-3.5 px-4 text-zinc-600">
                                    <span className={cn(
                                      "px-2 py-0.5 rounded font-black whitespace-nowrap",
                                      voucher.importReason === 'Khoa/Phòng gửi giặt' ? "text-amber-700 bg-amber-50" : "text-zinc-700"
                                    )}>
                                      {voucher.importReason || 'Khoa/Phòng gửi giặt'}
                                    </span>
                                  </td>
                                  <td className="py-3.5 px-4 text-zinc-600">{voucher.sourceDept}</td>
                                  <td className="py-3.5 px-4 text-zinc-600">{voucher.targetDept}</td>
                                  <td className="py-3.5 px-4 text-zinc-500">{voucher.receiverName || voucher.creatorName}</td>
                                  <td className="py-3.5 px-4">
                                    <span className={cn(
                                      "px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider inline-block whitespace-nowrap",
                                      voucher.status === 'completed' ? "bg-emerald-100 text-emerald-800" :
                                      voucher.status === 'cancelled' ? "bg-rose-100 text-rose-800" :
                                      "bg-tmmc-light/15 text-tmmc-dark"
                                    )}>
                                      {voucher.status === 'completed' ? 'Hoàn tất' :
                                       voucher.status === 'cancelled' ? 'Đã hủy' : 'Chờ nhập'}
                                    </span>
                                  </td>
                                  <td className="py-3.5 px-5 text-right flex items-center justify-end gap-2 shrink-0 whitespace-nowrap" onClick={e => e.stopPropagation()}>
                                    {voucher.status === 'pending' && (
                                      <>
                                        <button
                                          onClick={() => {
                                            if (!canEdit) {
                                              showToast('Bạn không có quyền sửa phiếu này. (Yêu cầu quyền: cssd_workflow_edit)', 'error');
                                              return;
                                            }
                                            setEditingVoucherId(voucher.id);
                                            setImportForm({
                                              code: voucher.code,
                                              date: voucher.date,
                                              importReason: voucher.importReason || 'Khoa/Phòng gửi giặt',
                                              targetLocation: voucher.targetDept,
                                              receivingZone: voucher.receivingZone || 'Kho bẩn phòng giặt',
                                              sourceDept: voucher.sourceDept,
                                              receiverName: voucher.receiverName || 'Lê Văn Gia - GIALV',
                                              requestVoucherCode: voucher.requestVoucherCode || '',
                                              notes: voucher.notes || '',
                                              items: voucher.items.map(it => ({
                                                itemId: it.itemId,
                                                itemName: it.itemName,
                                                quantity: it.quantity,
                                                unit: it.unit
                                              }))
                                            });
                                            setActiveModal('edit_import_linen');
                                          }}
                                          className="border border-sky-200 text-sky-600 bg-sky-50/50 hover:bg-sky-100 px-3 py-1.5 rounded-none font-bold text-[11px] transition-all cursor-pointer shrink-0 whitespace-nowrap inline-flex items-center justify-center h-8"
                                          title="Chỉnh sửa phiếu"
                                        >
                                          Sửa
                                        </button>
                                        <button
                                          onClick={() => {
                                            if (!canDelete) {
                                              showToast('Bạn không có quyền xóa phiếu này. (Yêu cầu quyền: cssd_workflow_delete)', 'error');
                                              return;
                                            }
                                            if (confirm(`Bạn có chắc muốn xóa phiếu nhập đồ vải ${voucher.code}?`)) {
                                              setVouchers(prev => prev.filter(v => v.id !== voucher.id));
                                              showToast(`Đã xóa thành công phiếu nhập ${voucher.code}`, 'success');
                                            }
                                          }}
                                          className="border border-rose-200 text-rose-600 bg-rose-50/50 hover:bg-rose-100 px-3 py-1.5 rounded-none font-bold text-[11px] transition-all cursor-pointer shrink-0 whitespace-nowrap inline-flex items-center justify-center h-8"
                                          title="Xóa phiếu"
                                        >
                                          Xóa
                                        </button>
                                      </>
                                    )}
                                    <button
                                      onClick={() => {
                                        setSelectedVoucher(voucher);
                                        setActiveModal('view_import_status_linen');
                                      }}
                                      className="border border-teal-200 text-teal-600 bg-teal-50/50 hover:bg-teal-50 px-3.5 py-1.5 rounded-none font-bold text-[11px] transition-all cursor-pointer shrink-0 whitespace-nowrap inline-flex items-center justify-center h-8"
                                      title="Xem chi tiết & Xử lý"
                                    >
                                      Chi tiết
                                    </button>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Synchronized Bottom Detail Panel (Linen items list) */}
                  {(() => {
                    const currentIdx = filteredVouchers.findIndex(v => v.id === selectedRowId);
                    const finalIdx = currentIdx !== -1 ? currentIdx : 0;
                    const displayVoucher = filteredVouchers[finalIdx];

                    if (!displayVoucher) return null;

                    return (
                      <div className="bg-white border border-zinc-200 rounded-none p-6 shadow-sm">
                        <div className="border-b border-zinc-100 pb-3 mb-4 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <ClipboardList className="w-4 h-4 text-teal-600" />
                            <h4 className="font-black text-xs text-zinc-800 uppercase tracking-wider">
                              Chi tiết đồ vải trong phiếu nhập: <span className="text-teal-600 font-extrabold">{displayVoucher.code}</span>
                            </h4>
                          </div>
                          <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider bg-zinc-50 px-3 py-1 rounded-none">
                            Số mặt hàng: {displayVoucher.items.length}
                          </span>
                        </div>

                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse">
                            <thead>
                              <tr className="bg-zinc-50/60 border-b border-zinc-100">
                                <th className="py-3 px-4 text-[10px] font-black text-zinc-400 uppercase tracking-wider w-16 text-center">STT</th>
                                <th className="py-3 px-4 text-[10px] font-black text-zinc-400 uppercase tracking-wider">Tên mặt hàng đồ vải</th>
                                <th className="py-3 px-4 text-[10px] font-black text-zinc-400 uppercase tracking-wider">Mã đồ vải</th>
                                <th className="py-3 px-4 text-[10px] font-black text-zinc-400 uppercase tracking-wider text-center w-32">Số lượng bàn giao</th>
                                <th className="py-3 px-4 text-[10px] font-black text-zinc-400 uppercase tracking-wider w-24">Đơn vị</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-50 text-xs font-semibold">
                              {displayVoucher.items.map((item, idx) => {
                                const dbLinen = linen.find(ln => ln.id === item.itemId);
                                return (
                                  <tr key={idx} className="hover:bg-zinc-50/45">
                                    <td className="py-3 px-4 text-center text-zinc-400">{idx + 1}</td>
                                    <td className="py-3 px-4 text-zinc-800">{item.itemName}</td>
                                    <td className="py-3 px-4 font-mono font-bold text-zinc-500">{dbLinen?.code || item.itemId || 'DV-NEW'}</td>
                                    <td className="py-3 px-4 text-center font-bold text-teal-600">{item.quantity}</td>
                                    <td className="py-3 px-4 text-zinc-500">{item.unit || 'Cái'}</td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  })()}
                    </div>
                  )}
                </div>
              )}

              {/* ============================================================================
                  TAB: PHIẾU NHẬP / XUẤT / CHUYỂN / BÙ / XỬ LÝ (CRUD-style tables)
                  ============================================================================ */}
              {['exports', 'process', 'transfer', 'compensations', 'requests'].includes(activeTab) && (
                <div className="space-y-6">
                  
                  {/* Action Bar */}
                  <div className="bg-white border border-zinc-200 rounded-none p-5 shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
                    <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
                      <div className="relative flex-1 md:w-80 min-w-[240px]">
                        <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          placeholder="Tìm kiếm phiếu..."
                          value={searchQuery}
                          onChange={e => setSearchQuery(e.target.value)}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-none py-2.5 pl-10 pr-4 text-xs font-semibold focus:outline-none focus:border-zinc-400 text-zinc-800"
                        />
                      </div>

                      <select 
                        value={filterType}
                        onChange={e => setFilterType(e.target.value)}
                        className="bg-zinc-50 border border-zinc-200 text-zinc-700 font-bold text-xs rounded-none py-2.5 px-3.5 focus:outline-none cursor-pointer"
                      >
                        <option value="all">Tất cả trạng thái</option>
                        <option value="pending">Chờ duyệt</option>
                        <option value="completed">Đã hoàn tất</option>
                        {activeTab === 'process' && <option value="processing">Đang xử lý</option>}
                      </select>
                    </div>

                    {/* Plus Actions */}
                    <button
                      onClick={() => {
                        setNewVoucher({
                          code: `${activeTab === 'imports' ? 'PN' : activeTab === 'exports' ? 'PX' : activeTab === 'process' ? 'PXL' : activeTab === 'transfer' ? 'PLC' : 'PB'}-${Math.floor(1000 + Math.random() * 9000)}`,
                          sourceDept: activeTab === 'imports' ? 'Nhà cung cấp Việt Đức' : 'Kho lưu vô trùng CSSD',
                          targetDept: activeTab === 'exports' ? 'KHOA GÂY MÊ HỒI SỨC - KHU C' : 'Kho CSSD',
                          notes: '',
                          machineName: 'Lò hấp Getinge 01',
                          method: 'Hấp ướt Autoclave 134°C',
                          items: [{ itemId: instruments[0].id, quantity: 1 }]
                        });
                        setActiveModal(`create_${activeTab.replace('s', '')}` as any);
                      }}
                      className="bg-tmmc-dark hover:bg-tmmc-dark text-white font-black text-xs py-3 px-5 rounded-none transition-all border-none cursor-pointer flex items-center gap-1.5 shadow-sm uppercase tracking-wider"
                    >
                      <Plus className="w-4 h-4" />
                      Lập phiếu mới
                    </button>
                  </div>

                  {/* Main List Table */}
                  <div className="bg-white border border-zinc-200 rounded-none overflow-hidden shadow-sm">
                    <div className="overflow-x-auto custom-scrollbar">
                      <table className="w-full text-left border-collapse min-w-[1000px]">
                        <thead>
                          <tr className="bg-zinc-50 border-b border-zinc-200">
                            <th className="py-4 px-5 text-[10px] font-black text-zinc-400 uppercase tracking-wider">Mã phiếu</th>
                            <th className="py-4 px-4 text-[10px] font-black text-zinc-400 uppercase tracking-wider">Ngày lập</th>
                            <th className="py-4 px-4 text-[10px] font-black text-zinc-400 uppercase tracking-wider">Nguồn / Khoa gửi</th>
                            <th className="py-4 px-4 text-[10px] font-black text-zinc-400 uppercase tracking-wider">Đích / Khoa nhận</th>
                            <th className="py-4 px-4 text-[10px] font-black text-zinc-400 uppercase tracking-wider">Mặt hàng bàn giao</th>
                            {activeTab === 'process' && (
                              <>
                                <th className="py-4 px-4 text-[10px] font-black text-zinc-400 uppercase tracking-wider">Máy & Phương pháp</th>
                                <th className="py-4 px-4 text-[10px] font-black text-zinc-400 uppercase tracking-wider">Kết quả chỉ thị</th>
                              </>
                            )}
                            <th className="py-4 px-4 text-[10px] font-black text-zinc-400 uppercase tracking-wider">Người lập</th>
                            <th className="py-4 px-4 text-[10px] font-black text-zinc-400 uppercase tracking-wider">Trạng thái</th>
                            <th className="py-4 px-5 text-[10px] font-black text-zinc-400 uppercase tracking-wider text-right">Thao tác</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-150">
                          {filteredVouchers.map(v => (
                            <tr key={v.id} className="hover:bg-zinc-50/50 transition-all">
                              <td className="py-4 px-5 font-black text-xs text-zinc-900">{v.code}</td>
                              <td className="py-4 px-4 text-xs font-bold text-zinc-400">{v.date}</td>
                              <td className="py-4 px-4 text-xs font-bold text-zinc-700">{v.sourceDept}</td>
                              <td className="py-4 px-4 text-xs font-bold text-tmmc-light">{v.targetDept}</td>
                              <td className="py-4 px-4 text-xs font-black text-zinc-800">
                                {v.items.map(it => `${it.itemName} (${it.quantity} ${it.unit})`).join(', ')}
                              </td>
                              {activeTab === 'process' && (
                                <>
                                  <td className="py-4 px-4 text-xs">
                                    <div className="font-bold text-zinc-700">{v.machineName}</div>
                                    <div className="text-[10px] text-zinc-400 font-medium">{v.method}</div>
                                  </td>
                                  <td className="py-4 px-4">
                                    <span className={cn(
                                      "text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-none",
                                      v.testResult === 'Đạt' ? "bg-emerald-100 text-emerald-800" : v.testResult === 'Không đạt' ? "bg-rose-100 text-rose-800" : "bg-zinc-100 text-zinc-500"
                                    )}>
                                      {v.testResult || 'Đang chờ'}
                                    </span>
                                  </td>
                                </>
                              )}
                              <td className="py-4 px-4 text-xs font-bold text-zinc-500">{v.creatorName}</td>
                              <td className="py-4 px-4">
                                <span className={cn(
                                  "text-[9px] font-black uppercase tracking-wider px-2.5 py-1 rounded-none whitespace-nowrap inline-flex items-center justify-center min-w-[75px] text-center",
                                  v.status === 'completed' ? "bg-emerald-100 text-emerald-800" : v.status === 'pending' ? "bg-amber-100 text-amber-800" : "bg-tmmc-light/15 text-tmmc-dark"
                                )}>
                                  {v.status === 'completed' ? 'Hoàn tất' : v.status === 'pending' ? 'Chờ duyệt' : 'Đang xử lý'}
                                </span>
                              </td>
                              <td className="py-4 px-5 text-right flex items-center justify-end gap-1.5">
                                <button
                                  onClick={() => {
                                    setSelectedVoucher(v);
                                    setActiveModal('view_voucher');
                                  }}
                                  className="w-8 h-8 rounded-none bg-zinc-100 hover:bg-zinc-200 text-zinc-700 flex items-center justify-center transition-colors border-none cursor-pointer"
                                  title="Chi tiết phiếu"
                                >
                                  <Eye className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handlePrintVoucher(v)}
                                  className="w-8 h-8 rounded-none bg-tmmc-light/10 hover:bg-tmmc-light/15 text-tmmc-light flex items-center justify-center transition-colors border-none cursor-pointer"
                                  title="In phiếu"
                                >
                                  <Printer className="w-4 h-4" />
                                </button>
                                {v.status === 'pending' && (
                                  <button
                                    onClick={() => handleApproveRequest(v.id)}
                                    className="w-8 h-8 rounded-none bg-emerald-50 hover:bg-emerald-100 text-emerald-600 flex items-center justify-center transition-colors border-none cursor-pointer"
                                    title={v.voucherType === 'borrow_request' ? 'Duyệt cấp phát mượn' : 'Duyệt nhận dụng cụ trả'}
                                  >
                                    <Check className="w-4 h-4" />
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {filteredVouchers.length === 0 && (
                        <div className="py-12 text-center text-zinc-400 text-xs font-bold">
                          Không tìm thấy phiếu nào phù hợp với bộ lọc hiện tại.
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* ============================================================================
                  TAB: QUẢN LÝ PHIẾU XUẤT (Combined: Instruments & Linen)
                  ============================================================================ */}
              {activeTab === 'exports' && (
                <div className="space-y-6">
                  {/* Business Sub-tabs Segmented Control */}
                  <div className="flex bg-zinc-100 p-1 rounded-none w-fit border border-zinc-200 shadow-3xs mb-2">
                    <button
                      onClick={() => {
                        setExportSubTab('instrument');
                        setSelectedRowId(null);
                      }}
                      className={cn(
                        "flex items-center gap-2 px-5 py-2 rounded-none text-xs font-black transition-all cursor-pointer border-none",
                        exportSubTab === 'instrument'
                          ? "bg-white text-tmmc-light shadow-sm"
                          : "text-zinc-500 hover:bg-zinc-200 hover:text-zinc-800"
                      )}
                    >
                      <LogOut className="w-4 h-4 text-tmmc-light" />
                      <span>Quản lý phiếu xuất dụng cụ</span>
                    </button>
                    <button
                      onClick={() => {
                        setExportSubTab('linen');
                        setSelectedRowId(null);
                      }}
                      className={cn(
                        "flex items-center gap-2 px-5 py-2 rounded-none text-xs font-black transition-all cursor-pointer border-none",
                        exportSubTab === 'linen'
                          ? "bg-white text-teal-600 shadow-sm"
                          : "text-zinc-500 hover:bg-zinc-200 hover:text-zinc-800"
                      )}
                    >
                      <ClipboardList className="w-4 h-4 text-teal-600" />
                      <span>Quản lý phiếu xuất đồ vải</span>
                    </button>
                  </div>

                  {exportSubTab === 'instrument' ? (
                    <div className="space-y-6">
                      {/* Search and Filters Card */}
                      <div className="bg-white border border-zinc-200 rounded-none p-6 shadow-sm">
                        <div className="border-b border-zinc-100 pb-3 mb-5 flex items-center gap-2">
                          <LogOut className="w-4 h-4 text-tmmc-light" />
                          <h3 className="font-black text-xs text-zinc-800 uppercase tracking-wider">Bộ lọc Tìm kiếm Phiếu xuất Dụng cụ</h3>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
                          {/* Lý do xuất */}
                          <div className="flex flex-col gap-1.5">
                            <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">Lý do xuất</label>
                            <select
                              value={filterExpReason}
                              onChange={e => setFilterExpReason(e.target.value)}
                              className="bg-zinc-50 border border-zinc-200 text-zinc-700 font-bold text-xs rounded-none py-2.5 px-4 focus:outline-none cursor-pointer"
                            >
                              <option value="all">Tất cả lý do</option>
                              <option value="Khoa / phòng mượn">Khoa / phòng mượn</option>
                              <option value="Hủy dụng cụ hư hỏng">Hủy dụng cụ hư hỏng</option>
                              <option value="Bảo dưỡng">Bảo dưỡng</option>
                              <option value="Thất thoát">Thất thoát</option>
                            </select>
                          </div>

                          {/* Xuất theo */}
                          <div className="flex flex-col gap-1.5">
                            <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">Xuất theo</label>
                            <select
                              value={filterExpBy}
                              onChange={e => setFilterExpBy(e.target.value)}
                              className="bg-zinc-50 border border-zinc-200 text-zinc-700 font-bold text-xs rounded-none py-2.5 px-4 focus:outline-none cursor-pointer"
                            >
                              <option value="all">Tất cả hình thức</option>
                              <option value="Bộ dụng cụ">Bộ dụng cụ</option>
                              <option value="Dụng cụ lẻ">Dụng cụ lẻ</option>
                            </select>
                          </div>

                          {/* Nơi xuất */}
                          <div className="flex flex-col gap-1.5">
                            <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">Nơi xuất</label>
                            <select
                              value={filterExpOutLocation}
                              onChange={e => setFilterExpOutLocation(e.target.value)}
                              className="bg-zinc-50 border border-zinc-200 text-zinc-700 font-bold text-xs rounded-none py-2.5 px-4 focus:outline-none cursor-pointer"
                            >
                              <option value="all">Tất cả nơi xuất</option>
                              <option value="Khu A">Khu A</option>
                              <option value="Khu B">Khu B</option>
                              <option value="Khu C">Khu C</option>
                              <option value="Kho lưu vô trùng CSSD">Kho lưu vô trùng CSSD</option>
                            </select>
                          </div>

                          {/* Nơi nhận */}
                          <div className="flex flex-col gap-1.5">
                            <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">Nơi nhận</label>
                            <select
                              value={filterExpInLocation}
                              onChange={e => setFilterExpInLocation(e.target.value)}
                              className="bg-zinc-50 border border-zinc-200 text-zinc-700 font-bold text-xs rounded-none py-2.5 px-4 focus:outline-none cursor-pointer"
                            >
                              <option value="all">Tất cả khoa phòng</option>
                              <option value="KHOA GÂY MÊ - HỒI SỨC">KHOA GÂY MÊ - HỒI SỨC</option>
                              <option value="KHOA SƠ SINH">KHOA SƠ SINH</option>
                              <option value="CÔNG TY BẢO DƯỠNG ABC">CÔNG TY BẢO DƯỠNG ABC</option>
                              <option value="TRUNG TÂM HỖ TRỢ SINH SẢN">TRUNG TÂM HỖ TRỢ SINH SẢN</option>
                            </select>
                          </div>

                          {/* Trạng thái */}
                          <div className="flex flex-col gap-1.5">
                            <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">Trạng thái</label>
                            <select
                              value={filterExpStatus}
                              onChange={e => setFilterExpStatus(e.target.value)}
                              className="bg-zinc-50 border border-zinc-200 text-zinc-700 font-bold text-xs rounded-none py-2.5 px-4 focus:outline-none cursor-pointer"
                            >
                              <option value="all">Tất cả</option>
                              <option value="pending">Chờ xử lý</option>
                              <option value="completed">Đã xuất</option>
                              <option value="cancelled">Đã hủy</option>
                            </select>
                          </div>

                          {/* Từ ngày */}
                          <div className="flex flex-col gap-1.5">
                            <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">Từ ngày</label>
                            <input
                              type="date"
                              value={filterExpDateFrom}
                              onChange={e => setFilterExpDateFrom(e.target.value)}
                              className="bg-zinc-50 border border-zinc-200 text-zinc-700 font-semibold text-xs rounded-none py-2 px-4 focus:outline-none"
                            />
                          </div>

                          {/* Đến ngày */}
                          <div className="flex flex-col gap-1.5">
                            <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">Đến ngày</label>
                            <input
                              type="date"
                              value={filterExpDateTo}
                              onChange={e => setFilterExpDateTo(e.target.value)}
                              className="bg-zinc-50 border border-zinc-200 text-zinc-700 font-semibold text-xs rounded-none py-2 px-4 focus:outline-none"
                            />
                          </div>

                          {/* Mã phiếu */}
                          <div className="flex flex-col gap-1.5 md:col-span-2">
                            <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">Mã phiếu</label>
                            <div className="relative">
                              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                              <input
                                type="text"
                                placeholder="Tìm kiếm theo mã phiếu mượn/xuất..."
                                value={filterExpCode}
                                onChange={e => setFilterExpCode(e.target.value)}
                                className="w-full bg-zinc-50 border border-zinc-200 text-zinc-800 font-semibold text-xs rounded-none py-2.5 pl-10 pr-4 focus:outline-none"
                              />
                            </div>
                          </div>

                          {/* Action Button */}
                          <div className="flex items-end justify-end">
                            <button
                              onClick={() => {
                                setExportForm({
                                  code: `${Math.floor(100000 + Math.random() * 900000)}`,
                                  date: format(new Date(), 'yyyy-MM-dd HH:mm'),
                                  exportReason: 'Khoa / phòng mượn',
                                  exportBy: 'Bộ dụng cụ',
                                  sourceDept: 'Khu A',
                                  exportZone: 'Khu Vô Trùng',
                                  targetDept: 'KHOA GÂY MÊ - HỒI SỨC',
                                  receiverName: 'Lê Văn Gia',
                                  creatorName: 'Lê Văn Gia - GIALV',
                                  requestVoucherCode: '',
                                  notes: '',
                                  items: [{ itemId: 'inst_1', itemName: 'ĐẠI PHẪU 03', quantity: 1, unit: 'Bộ' }]
                                });
                                setEditingVoucherId(null);
                                setActiveModal('create_export_instrument');
                              }}
                              className="bg-tmmc-dark hover:bg-tmmc-dark text-white font-black text-xs py-3 px-5 rounded-none transition-all border-none cursor-pointer flex items-center gap-1.5 shadow-md shadow-indigo-600/10 uppercase tracking-wider w-full justify-center h-[38px]"
                            >
                              <Plus className="w-4 h-4 shrink-0" />
                              Lập phiếu xuất dụng cụ
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Export Vouchers Table */}
                      <div className="bg-white border border-zinc-200 rounded-none shadow-sm overflow-hidden">
                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="bg-zinc-50/50 border-b border-zinc-200 text-zinc-500 font-black uppercase tracking-wider font-bold">
                                <th className="py-4 px-5 text-center w-10">STT</th>
                                <th className="py-4 px-4 w-12 text-center">Chi tiết</th>
                                <th className="py-4 px-4">Ngày xuất</th>
                                <th className="py-4 px-4">Mã phiếu</th>
                                <th className="py-4 px-4">Lý do xuất</th>
                                <th className="py-4 px-4">Xuất theo</th>
                                <th className="py-4 px-4">Nơi xuất</th>
                                <th className="py-4 px-4">Nơi nhận</th>
                                <th className="py-4 px-4">Người nhận</th>
                                <th className="py-4 px-4">Người xuất</th>
                                <th className="py-4 px-4">Mã phiếu yêu cầu</th>
                                <th className="py-4 px-4">Trạng thái</th>
                                <th className="py-4 px-5 text-right">Thao tác</th>
                              </tr>
                            </thead>
                            <tbody>
                              {filteredVouchers.length === 0 ? (
                                <tr>
                                  <td colSpan={13} className="py-12 text-center text-zinc-400 text-xs font-bold">
                                    Không tìm thấy phiếu xuất dụng cụ nào phù hợp với bộ lọc hiện tại.
                                  </td>
                                </tr>
                              ) : (
                                filteredVouchers.map((voucher, idx) => {
                                  const isSelected = selectedRowId === voucher.id || (!selectedRowId && idx === 0);
                                  return (
                                    <tr
                                      key={voucher.id}
                                      onClick={() => setSelectedRowId(voucher.id)}
                                      className={cn(
                                        "border-b border-zinc-100 hover:bg-zinc-50/80 cursor-pointer transition-all",
                                        isSelected ? "bg-tmmc-light/5" : ""
                                      )}
                                    >
                                      <td className="py-3.5 px-5 text-center font-bold text-zinc-400">{idx + 1}</td>
                                      <td className="py-3.5 px-5 text-center">
                                        <input
                                          type="radio"
                                          name="selected_export_voucher"
                                          checked={isSelected}
                                          onChange={() => setSelectedRowId(voucher.id)}
                                          className="accent-indigo-600"
                                        />
                                      </td>
                                      <td className="py-3.5 px-4 text-zinc-500 whitespace-nowrap">{voucher.date}</td>
                                      <td className="py-3.5 px-4 font-black text-zinc-900">{voucher.code}</td>
                                      <td className="py-3.5 px-4 text-zinc-600">{voucher.exportReason || 'Khoa / phòng mượn'}</td>
                                      <td className="py-3.5 px-4 text-zinc-600">{voucher.exportBy || 'Bộ dụng cụ'}</td>
                                      <td className="py-3.5 px-4 text-zinc-600">{voucher.sourceDept}</td>
                                      <td className="py-3.5 px-4 text-zinc-600">{voucher.targetDept || '---'}</td>
                                      <td className="py-3.5 px-4 text-zinc-600">{voucher.receiverName || '---'}</td>
                                      <td className="py-3.5 px-4 text-zinc-500">{voucher.creatorName}</td>
                                      <td className="py-3.5 px-4 text-zinc-500 font-mono">{voucher.requestVoucherCode || '---'}</td>
                                      <td className="py-3.5 px-4">
                                        <span className={cn(
                                          "px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider inline-block whitespace-nowrap",
                                          voucher.status === 'completed' ? "bg-emerald-100 text-emerald-800" :
                                          voucher.status === 'cancelled' ? "bg-rose-100 text-rose-800" :
                                          "bg-tmmc-light/15 text-tmmc-dark"
                                        )}>
                                          {voucher.status === 'completed' ? 'Đã xuất' :
                                           voucher.status === 'cancelled' ? 'Đã hủy' : 'Chờ xử lý'}
                                        </span>
                                      </td>
                                      <td className="py-3.5 px-5 text-right flex items-center justify-end gap-2 shrink-0 whitespace-nowrap" onClick={e => e.stopPropagation()}>
                                        {voucher.status === 'pending' && (
                                          <>
                                            <button
                                              onClick={() => {
                                                handleApproveExport(voucher.id);
                                              }}
                                              className="border border-emerald-200 text-emerald-600 bg-emerald-50/50 hover:bg-emerald-100 px-3 py-1.5 rounded-none font-bold text-[11px] transition-all cursor-pointer shrink-0 whitespace-nowrap inline-flex items-center justify-center h-8"
                                              title="Duyệt xuất dụng cụ"
                                            >
                                              Xác nhận
                                            </button>
                                            <button
                                              onClick={() => {
                                                if (!canEdit) {
                                                  showToast('Bạn không có quyền sửa phiếu này.', 'error');
                                                  return;
                                                }
                                                setEditingVoucherId(voucher.id);
                                                setExportForm({
                                                  code: voucher.code,
                                                  date: voucher.date,
                                                  exportReason: voucher.exportReason || 'Khoa / phòng mượn',
                                                  exportBy: voucher.exportBy || 'Bộ dụng cụ',
                                                  sourceDept: voucher.sourceDept,
                                                  exportZone: voucher.exportZone || 'Khu Vô Trùng',
                                                  targetDept: voucher.targetDept,
                                                  receiverName: voucher.receiverName || 'Lê Văn Gia',
                                                  creatorName: voucher.creatorName,
                                                  requestVoucherCode: voucher.requestVoucherCode || '',
                                                  notes: voucher.notes || '',
                                                  items: voucher.items.map(it => ({
                                                    itemId: it.itemId,
                                                    itemName: it.itemName,
                                                    quantity: it.quantity,
                                                    unit: it.unit
                                                  }))
                                                });
                                                setActiveModal('edit_export_instrument');
                                              }}
                                              className="border border-sky-200 text-sky-600 bg-sky-50/50 hover:bg-sky-100 px-3 py-1.5 rounded-none font-bold text-[11px] transition-all cursor-pointer shrink-0 whitespace-nowrap inline-flex items-center justify-center h-8"
                                              title="Chỉnh sửa phiếu"
                                            >
                                              Sửa
                                            </button>
                                            <button
                                              onClick={() => {
                                                if (confirm(`Bạn có chắc muốn hủy phiếu xuất dụng cụ ${voucher.code}?`)) {
                                                  setVouchers(prev => prev.map(v => v.id === voucher.id ? { ...v, status: 'cancelled' } : v));
                                                  showToast(`Đã hủy phiếu xuất dụng cụ ${voucher.code}`, 'success');
                                                }
                                              }}
                                              className="border border-rose-200 text-rose-600 bg-rose-50/50 hover:bg-rose-100 px-3 py-1.5 rounded-none font-bold text-[11px] transition-all cursor-pointer shrink-0 whitespace-nowrap inline-flex items-center justify-center h-8"
                                              title="Hủy phiếu"
                                            >
                                              Hủy
                                            </button>
                                          </>
                                        )}
                                        <button
                                          onClick={() => {
                                            handlePrintVoucher(voucher);
                                          }}
                                          className="border border-zinc-200 text-zinc-600 bg-zinc-50 hover:bg-zinc-100 px-3 py-1.5 rounded-none font-bold text-[11px] transition-all cursor-pointer shrink-0 whitespace-nowrap inline-flex items-center justify-center h-8"
                                          title="In phiếu xuất"
                                        >
                                          In phiếu
                                        </button>
                                      </td>
                                    </tr>
                                  );
                                })
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {/* Dynamic Detail Panel */}
                      {(() => {
                        const currentIdx = filteredVouchers.findIndex(v => v.id === selectedRowId);
                        const finalIdx = currentIdx !== -1 ? currentIdx : 0;
                        const displayVoucher = filteredVouchers[finalIdx];

                        if (!displayVoucher) return null;

                        return (
                          <div className="bg-white border border-zinc-200 rounded-none p-6 shadow-sm">
                            <div className="border-b border-zinc-100 pb-3 mb-4 flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <ClipboardList className="w-4 h-4 text-tmmc-light" />
                                <h4 className="font-black text-xs text-zinc-800 uppercase tracking-wider">
                                  Danh sách dụng cụ xuất: <span className="text-tmmc-light font-extrabold">{displayVoucher.code}</span>
                                </h4>
                              </div>
                              <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider bg-zinc-50 px-3 py-1 rounded-none">
                                Số sản phẩm: {displayVoucher.items.length}
                              </span>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 bg-zinc-50/50 p-4 rounded-none border border-zinc-150 mb-5">
                              <div>
                                <span className="text-[10px] font-bold text-zinc-400 block mb-1">Mã phiếu</span>
                                <span className="font-black text-sm text-zinc-800">{displayVoucher.code}</span>
                              </div>
                              <div>
                                <span className="text-[10px] font-bold text-zinc-400 block mb-1">Ngày lập phiếu</span>
                                <span className="font-semibold text-zinc-700">{displayVoucher.date}</span>
                              </div>
                              <div>
                                <span className="text-[10px] font-bold text-zinc-400 block mb-1">Kho xuất</span>
                                <span className="font-semibold text-zinc-700">{displayVoucher.sourceDept}</span>
                              </div>
                              <div>
                                <span className="text-[10px] font-bold text-zinc-400 block mb-1">Khoa phòng nhận</span>
                                <span className="font-semibold text-zinc-700">{displayVoucher.targetDept || '---'}</span>
                              </div>
                              <div>
                                <span className="text-[10px] font-bold text-zinc-400 block mb-1">Người mượn / người nhận</span>
                                <span className="font-semibold text-zinc-700">{displayVoucher.receiverName || '---'}</span>
                              </div>
                              <div>
                                <span className="text-[10px] font-bold text-zinc-400 block mb-1">Người lập phiếu</span>
                                <span className="font-semibold text-zinc-700">{displayVoucher.creatorName}</span>
                              </div>
                            </div>

                            <div className="border border-zinc-200 rounded-none overflow-hidden">
                              <table className="w-full text-left text-xs border-collapse">
                                <thead>
                                  <tr className="bg-zinc-50 border-b border-zinc-200 text-zinc-500 font-black uppercase tracking-wider">
                                    <th className="py-3 px-4 w-10 text-center">STT</th>
                                    <th className="py-3 px-4">Mã dụng cụ</th>
                                    <th className="py-3 px-4">Tên dụng cụ / Bộ dụng cụ</th>
                                    <th className="py-3 px-4 text-center w-28">Số lượng xuất</th>
                                    <th className="py-3 px-4 text-center w-24">Đơn vị</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-zinc-100">
                                  {displayVoucher.items.map((item, idx) => (
                                    <tr key={item.itemId} className="hover:bg-zinc-50/50">
                                      <td className="py-3 px-4 text-center font-bold text-zinc-400">{idx + 1}</td>
                                      <td className="py-3 px-4 font-mono text-zinc-500">{item.itemId}</td>
                                      <td className="py-3 px-4 font-extrabold text-zinc-800">{item.itemName}</td>
                                      <td className="py-3 px-4 text-center font-black text-tmmc-light bg-tmmc-light/5">{item.quantity}</td>
                                      <td className="py-3 px-4 text-center text-zinc-500">{item.unit || 'Bộ'}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  ) : (
                    <div className="space-y-6">
                      {/* Linen Search and Filters Card */}
                      <div className="bg-white border border-zinc-200 rounded-none p-6 shadow-sm">
                        <div className="border-b border-zinc-100 pb-3 mb-5 flex items-center gap-2">
                          <ClipboardList className="w-4 h-4 text-teal-600" />
                          <h3 className="font-black text-xs text-zinc-800 uppercase tracking-wider">Bộ lọc Tìm kiếm Phiếu xuất Đồ vải</h3>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
                          {/* Lý do xuất */}
                          <div className="flex flex-col gap-1.5">
                            <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">Lý do xuất</label>
                            <select
                              value={filterExpLinenReason}
                              onChange={e => setFilterExpLinenReason(e.target.value)}
                              className="bg-zinc-50 border border-zinc-200 text-zinc-700 font-bold text-xs rounded-none py-2.5 px-4 focus:outline-none cursor-pointer"
                            >
                              <option value="all">Tất cả lý do</option>
                              <option value="Khoa / phòng mượn">Khoa / phòng mượn</option>
                              <option value="Hủy đồ vải hư hỏng">Hủy đồ vải hư hỏng</option>
                              <option value="Thất thoát">Thất thoát</option>
                            </select>
                          </div>

                          {/* Nơi xuất */}
                          <div className="flex flex-col gap-1.5">
                            <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">Nơi xuất</label>
                            <select
                              value={filterExpLinenOutLocation}
                              onChange={e => setFilterExpLinenOutLocation(e.target.value)}
                              className="bg-zinc-50 border border-zinc-200 text-zinc-700 font-bold text-xs rounded-none py-2.5 px-4 focus:outline-none cursor-pointer"
                            >
                              <option value="all">Tất cả nơi xuất</option>
                              <option value="Khu A">Khu A</option>
                              <option value="Khu B">Khu B</option>
                              <option value="Kho lưu vô trùng">Kho lưu vô trùng</option>
                            </select>
                          </div>

                          {/* Nơi nhận */}
                          <div className="flex flex-col gap-1.5">
                            <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">Nơi nhận</label>
                            <select
                              value={filterExpLinenInLocation}
                              onChange={e => setFilterExpLinenInLocation(e.target.value)}
                              className="bg-zinc-50 border border-zinc-200 text-zinc-700 font-bold text-xs rounded-none py-2.5 px-4 focus:outline-none cursor-pointer"
                            >
                              <option value="all">Tất cả khoa phòng</option>
                              <option value="KHOA GÂY MÊ - HỒI SỨC">KHOA GÂY MÊ - HỒI SỨC</option>
                              <option value="KHOA SƠ SINH">KHOA SƠ SINH</option>
                            </select>
                          </div>

                          {/* Trạng thái */}
                          <div className="flex flex-col gap-1.5">
                            <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">Trạng thái</label>
                            <select
                              value={filterExpLinenStatus}
                              onChange={e => setFilterExpLinenStatus(e.target.value)}
                              className="bg-zinc-50 border border-zinc-200 text-zinc-700 font-bold text-xs rounded-none py-2.5 px-4 focus:outline-none cursor-pointer"
                            >
                              <option value="all">Tất cả</option>
                              <option value="pending">Chờ xử lý</option>
                              <option value="completed">Đã xuất</option>
                              <option value="cancelled">Đã hủy</option>
                            </select>
                          </div>

                          {/* Từ ngày */}
                          <div className="flex flex-col gap-1.5">
                            <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">Từ ngày</label>
                            <input
                              type="date"
                              value={filterExpLinenDateFrom}
                              onChange={e => setFilterExpLinenDateFrom(e.target.value)}
                              className="bg-zinc-50 border border-zinc-200 text-zinc-700 font-semibold text-xs rounded-none py-2 px-4 focus:outline-none"
                            />
                          </div>

                          {/* Đến ngày */}
                          <div className="flex flex-col gap-1.5">
                            <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">Đến ngày</label>
                            <input
                              type="date"
                              value={filterExpLinenDateTo}
                              onChange={e => setFilterExpLinenDateTo(e.target.value)}
                              className="bg-zinc-50 border border-zinc-200 text-zinc-700 font-semibold text-xs rounded-none py-2 px-4 focus:outline-none"
                            />
                          </div>

                          {/* Mã phiếu */}
                          <div className="flex flex-col gap-1.5 md:col-span-2">
                            <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">Mã phiếu</label>
                            <div className="relative">
                              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                              <input
                                type="text"
                                placeholder="Tìm kiếm theo mã phiếu trả/mã phiếu xuất..."
                                value={filterExpLinenCode}
                                onChange={e => setFilterExpLinenCode(e.target.value)}
                                className="w-full bg-zinc-50 border border-zinc-200 text-zinc-800 font-semibold text-xs rounded-none py-2.5 pl-10 pr-4 focus:outline-none"
                              />
                            </div>
                          </div>

                          {/* Action Button */}
                          <div className="flex items-end justify-end">
                            <button
                              onClick={() => {
                                setExportForm({
                                  code: `${Math.floor(100000 + Math.random() * 900000)}`,
                                  date: format(new Date(), 'yyyy-MM-dd HH:mm'),
                                  exportReason: 'Khoa / phòng mượn',
                                  sourceDept: 'Khu A',
                                  exportZone: 'Khu Vô Trùng',
                                  targetDept: 'KHOA GÂY MÊ - HỒI SỨC',
                                  receiverName: 'Lê Văn Gia',
                                  creatorName: 'Lê Văn Gia - GIALV',
                                  requestVoucherCode: '',
                                  notes: '',
                                  items: [{ itemId: 'lin_item_1', itemName: 'Khăn lau mặt (35x50 cm)', quantity: 5, unit: 'Cái' }]
                                });
                                setEditingVoucherId(null);
                                setActiveModal('create_export_linen');
                              }}
                              className="bg-teal-600 hover:bg-teal-700 text-white font-black text-xs py-3 px-5 rounded-none transition-all border-none cursor-pointer flex items-center gap-1.5 shadow-md shadow-teal-600/10 uppercase tracking-wider w-full justify-center h-[38px]"
                            >
                              <Plus className="w-4 h-4 shrink-0" />
                              Lập phiếu xuất đồ vải
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Linen Export Vouchers Table */}
                      <div className="bg-white border border-zinc-200 rounded-none shadow-sm overflow-hidden">
                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="bg-zinc-50/50 border-b border-zinc-200 text-zinc-500 font-black uppercase tracking-wider font-bold">
                                <th className="py-4 px-5 text-center w-10">STT</th>
                                <th className="py-4 px-4 w-12 text-center">Chi tiết</th>
                                <th className="py-4 px-4">Ngày xuất</th>
                                <th className="py-4 px-4">Mã phiếu</th>
                                <th className="py-4 px-4">Lý do xuất</th>
                                <th className="py-4 px-4">Nơi xuất</th>
                                <th className="py-4 px-4">Nơi mượn / Nơi nhận</th>
                                <th className="py-4 px-4">Người nhận</th>
                                <th className="py-4 px-4">Người xuất</th>
                                <th className="py-4 px-4">Mã phiếu trả đồ vải</th>
                                <th className="py-4 px-4">Trạng thái</th>
                                <th className="py-4 px-5 text-right">Thao tác</th>
                              </tr>
                            </thead>
                            <tbody>
                              {filteredVouchers.length === 0 ? (
                                <tr>
                                  <td colSpan={12} className="py-12 text-center text-zinc-400 text-xs font-bold">
                                    Không tìm thấy phiếu xuất đồ vải nào phù hợp với bộ lọc hiện tại.
                                  </td>
                                </tr>
                              ) : (
                                filteredVouchers.map((voucher, idx) => {
                                  const isSelected = selectedRowId === voucher.id || (!selectedRowId && idx === 0);
                                  return (
                                    <tr
                                      key={voucher.id}
                                      onClick={() => setSelectedRowId(voucher.id)}
                                      className={cn(
                                        "border-b border-zinc-100 hover:bg-zinc-50/80 cursor-pointer transition-all",
                                        isSelected ? "bg-teal-50/30" : ""
                                      )}
                                    >
                                      <td className="py-3.5 px-5 text-center font-bold text-zinc-400">{idx + 1}</td>
                                      <td className="py-3.5 px-5 text-center">
                                        <input
                                          type="radio"
                                          name="selected_export_linen_voucher"
                                          checked={isSelected}
                                          onChange={() => setSelectedRowId(voucher.id)}
                                          className="accent-teal-600"
                                        />
                                      </td>
                                      <td className="py-3.5 px-4 text-zinc-500 whitespace-nowrap">{voucher.date}</td>
                                      <td className="py-3.5 px-4 font-black text-zinc-900">{voucher.code}</td>
                                      <td className="py-3.5 px-4 text-zinc-600">{voucher.exportReason || 'Khoa / phòng mượn'}</td>
                                      <td className="py-3.5 px-4 text-zinc-600">{voucher.sourceDept}</td>
                                      <td className="py-3.5 px-4 text-zinc-600">{voucher.targetDept || '---'}</td>
                                      <td className="py-3.5 px-4 text-zinc-600">{voucher.receiverName || '---'}</td>
                                      <td className="py-3.5 px-4 text-zinc-500">{voucher.creatorName}</td>
                                      <td className="py-3.5 px-4 text-zinc-500 font-mono">{voucher.requestVoucherCode || '---'}</td>
                                      <td className="py-3.5 px-4">
                                        <span className={cn(
                                          "px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider inline-block whitespace-nowrap",
                                          voucher.status === 'completed' ? "bg-emerald-100 text-emerald-800" :
                                          voucher.status === 'cancelled' ? "bg-rose-100 text-rose-800" :
                                          "bg-tmmc-light/15 text-tmmc-dark"
                                        )}>
                                          {voucher.status === 'completed' ? 'Đã xuất' :
                                           voucher.status === 'cancelled' ? 'Đã hủy' : 'Chờ xử lý'}
                                        </span>
                                      </td>
                                      <td className="py-3.5 px-5 text-right flex items-center justify-end gap-2 shrink-0 whitespace-nowrap" onClick={e => e.stopPropagation()}>
                                        {voucher.status === 'pending' && (
                                          <>
                                            <button
                                              onClick={() => {
                                                handleApproveExport(voucher.id);
                                              }}
                                              className="border border-emerald-200 text-emerald-600 bg-emerald-50/50 hover:bg-emerald-100 px-3 py-1.5 rounded-none font-bold text-[11px] transition-all cursor-pointer shrink-0 whitespace-nowrap inline-flex items-center justify-center h-8"
                                              title="Duyệt xuất đồ vải"
                                            >
                                              Xác nhận
                                            </button>
                                            <button
                                              onClick={() => {
                                                if (!canEdit) {
                                                  showToast('Bạn không có quyền sửa phiếu này.', 'error');
                                                  return;
                                                }
                                                setEditingVoucherId(voucher.id);
                                                setExportForm({
                                                  code: voucher.code,
                                                  date: voucher.date,
                                                  exportReason: voucher.exportReason || 'Khoa / phòng mượn',
                                                  sourceDept: voucher.sourceDept,
                                                  exportZone: voucher.exportZone || 'Khu Vô Trùng',
                                                  targetDept: voucher.targetDept,
                                                  receiverName: voucher.receiverName || 'Lê Văn Gia',
                                                  creatorName: voucher.creatorName,
                                                  requestVoucherCode: voucher.requestVoucherCode || '',
                                                  notes: voucher.notes || '',
                                                  items: voucher.items.map(it => ({
                                                    itemId: it.itemId,
                                                    itemName: it.itemName,
                                                    quantity: it.quantity,
                                                    unit: it.unit
                                                  }))
                                                });
                                                setActiveModal('edit_export_linen');
                                              }}
                                              className="border border-sky-200 text-sky-600 bg-sky-50/50 hover:bg-sky-100 px-3 py-1.5 rounded-none font-bold text-[11px] transition-all cursor-pointer shrink-0 whitespace-nowrap inline-flex items-center justify-center h-8"
                                              title="Chỉnh sửa phiếu"
                                            >
                                              Sửa
                                            </button>
                                            <button
                                              onClick={() => {
                                                if (confirm(`Bạn có chắc muốn hủy phiếu xuất đồ vải ${voucher.code}?`)) {
                                                  setVouchers(prev => prev.map(v => v.id === voucher.id ? { ...v, status: 'cancelled' } : v));
                                                  showToast(`Đã hủy phiếu xuất đồ vải ${voucher.code}`, 'success');
                                                }
                                              }}
                                              className="border border-rose-200 text-rose-600 bg-rose-50/50 hover:bg-rose-100 px-3 py-1.5 rounded-none font-bold text-[11px] transition-all cursor-pointer shrink-0 whitespace-nowrap inline-flex items-center justify-center h-8"
                                              title="Hủy phiếu"
                                            >
                                              Hủy
                                            </button>
                                          </>
                                        )}
                                        <button
                                          onClick={() => {
                                            handlePrintVoucher(voucher);
                                          }}
                                          className="border border-zinc-200 text-zinc-600 bg-zinc-50 hover:bg-zinc-100 px-3 py-1.5 rounded-none font-bold text-[11px] transition-all cursor-pointer shrink-0 whitespace-nowrap inline-flex items-center justify-center h-8"
                                          title="In phiếu xuất"
                                        >
                                          In phiếu
                                        </button>
                                      </td>
                                    </tr>
                                  );
                                })
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {/* Linen Dynamic Detail Panel */}
                      {(() => {
                        const currentIdx = filteredVouchers.findIndex(v => v.id === selectedRowId);
                        const finalIdx = currentIdx !== -1 ? currentIdx : 0;
                        const displayVoucher = filteredVouchers[finalIdx];

                        if (!displayVoucher) return null;

                        return (
                          <div className="bg-white border border-zinc-200 rounded-none p-6 shadow-sm">
                            <div className="border-b border-zinc-100 pb-3 mb-4 flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <ClipboardList className="w-4 h-4 text-teal-600" />
                                <h4 className="font-black text-xs text-zinc-800 uppercase tracking-wider">
                                  Danh sách đồ vải xuất: <span className="text-teal-600 font-extrabold">{displayVoucher.code}</span>
                                </h4>
                              </div>
                              <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider bg-zinc-50 px-3 py-1 rounded-none">
                                Số sản phẩm: {displayVoucher.items.length}
                              </span>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 bg-zinc-50/50 p-4 rounded-none border border-zinc-150 mb-5">
                              <div>
                                <span className="text-[10px] font-bold text-zinc-400 block mb-1">Mã phiếu</span>
                                <span className="font-black text-sm text-zinc-800">{displayVoucher.code}</span>
                              </div>
                              <div>
                                <span className="text-[10px] font-bold text-zinc-400 block mb-1">Ngày lập phiếu</span>
                                <span className="font-semibold text-zinc-700">{displayVoucher.date}</span>
                              </div>
                              <div>
                                <span className="text-[10px] font-bold text-zinc-400 block mb-1">Kho xuất</span>
                                <span className="font-semibold text-zinc-700">{displayVoucher.sourceDept}</span>
                              </div>
                              <div>
                                <span className="text-[10px] font-bold text-zinc-400 block mb-1">Khoa phòng nhận</span>
                                <span className="font-semibold text-zinc-700">{displayVoucher.targetDept || '---'}</span>
                              </div>
                              <div>
                                <span className="text-[10px] font-bold text-zinc-400 block mb-1">Người nhận</span>
                                <span className="font-semibold text-zinc-700">{displayVoucher.receiverName || '---'}</span>
                              </div>
                              <div>
                                <span className="text-[10px] font-bold text-zinc-400 block mb-1">Người lập phiếu</span>
                                <span className="font-semibold text-zinc-700">{displayVoucher.creatorName}</span>
                              </div>
                            </div>

                            <div className="border border-zinc-200 rounded-none overflow-hidden">
                              <table className="w-full text-left text-xs border-collapse">
                                <thead>
                                  <tr className="bg-zinc-50 border-b border-zinc-200 text-zinc-500 font-black uppercase tracking-wider font-bold">
                                    <th className="py-3 px-4 w-10 text-center">STT</th>
                                    <th className="py-3 px-4">Mã đồ vải</th>
                                    <th className="py-3 px-4">Tên đồ vải</th>
                                    <th className="py-3 px-4 text-center w-28">Số lượng xuất</th>
                                    <th className="py-3 px-4 text-center w-24">Đơn vị</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-zinc-100">
                                  {displayVoucher.items.map((item, idx) => (
                                    <tr key={item.itemId} className="hover:bg-zinc-50/50">
                                      <td className="py-3 px-4 text-center font-bold text-zinc-400">{idx + 1}</td>
                                      <td className="py-3 px-4 font-mono text-zinc-500">{item.itemId}</td>
                                      <td className="py-3 px-4 font-extrabold text-zinc-800">{item.itemName}</td>
                                      <td className="py-3 px-4 text-center font-black text-teal-600 bg-teal-50/20">{item.quantity}</td>
                                      <td className="py-3 px-4 text-center text-zinc-500">{item.unit || 'Cái'}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </div>
              )}

              {/* ============================================================================
                  TAB: TỒN KHO (Matches Screenshot 3)
                  ============================================================================ */}
              {activeTab === 'inventory_stock' && (
                <div className="space-y-6">
                  
                  {/* Action filter bar */}
                  <div className="bg-white border border-zinc-200 rounded-none p-5 shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
                    <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
                      <select className="bg-zinc-50 border border-zinc-200 text-zinc-700 font-bold text-xs rounded-none py-2.5 px-4 focus:outline-none cursor-pointer">
                        <option>Bộ dụng cụ</option>
                        <option>Đồ vải</option>
                      </select>
                      
                      <div className="relative flex-1 md:w-80 min-w-[240px]">
                        <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          placeholder="Tìm danh sách dụng cụ..."
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-none py-2.5 pl-10 pr-4 text-xs font-semibold focus:outline-none focus:border-zinc-400 text-zinc-800"
                        />
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <span className="text-xs font-bold text-zinc-500 bg-zinc-100 px-4 py-2 rounded-none flex items-center gap-1.5">
                        <Activity className="w-3.5 h-3.5 text-tmmc-light animate-pulse" />
                        Kiểm kê số liệu thời gian thực
                      </span>
                    </div>
                  </div>

                  {/* Split Stock Panel columns */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    
                    {/* Left Column: Khoa/Phòng mượn */}
                    <div className="bg-white border border-zinc-200 rounded-none p-6 shadow-sm flex flex-col">
                      <div className="flex items-center justify-between border-b border-zinc-100 pb-4 mb-4">
                        <h3 className="font-black text-sm text-zinc-800 uppercase tracking-tight">Khoa/phòng mượn</h3>
                        <Badge variant="info">Tổng mượn</Badge>
                      </div>

                      <div className="space-y-4 max-h-[500px] overflow-y-auto pr-2 scrollbar-thin">
                        {deptBorrowCounts.map((dept, index) => {
                          const maxVal = 70957; // highest value for max bar calculation
                          const widthPct = Math.max(2, Math.min(100, (dept.value / maxVal) * 100));
                          
                          return (
                            <div key={index} className="space-y-1.5">
                              <div className="flex items-center justify-between text-xs font-bold">
                                <span className="text-zinc-600 truncate max-w-sm">{dept.name}</span>
                                <span className="text-zinc-900 font-mono font-black">{dept.value.toLocaleString()}</span>
                              </div>
                              <div className="w-full bg-zinc-100 h-2 rounded-full overflow-hidden">
                                <div 
                                  className="bg-tmmc-dark h-full rounded-full transition-all duration-500" 
                                  style={{ width: `${widthPct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Right Column: Khu CSSD */}
                    <div className="bg-white border border-zinc-200 rounded-none p-6 shadow-sm flex flex-col">
                      <div className="flex items-center justify-between border-b border-zinc-100 pb-4 mb-4">
                        <h3 className="font-black text-sm text-zinc-800 uppercase tracking-tight">Khu CSSD</h3>
                        <Badge variant="success">Tổng xử lý</Badge>
                      </div>

                      <div className="space-y-6">
                        {/* 1. Khu Sạch */}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-xs font-bold">
                            <span className="text-zinc-600 uppercase tracking-wide">Khu Sạch</span>
                            <span className="text-zinc-900 font-mono font-black text-sm">{cssdStockZones.clean.toLocaleString()}</span>
                          </div>
                          <div className="w-full bg-zinc-100 h-3.5 rounded-full overflow-hidden">
                            <div 
                              className="bg-sky-400 h-full rounded-full transition-all duration-500" 
                              style={{ width: `${(cssdStockZones.clean / cssdStockZones.dirty) * 100}%` }}
                            />
                          </div>
                        </div>

                        {/* 2. Khu Bẩn */}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-xs font-bold">
                            <span className="text-zinc-600 uppercase tracking-wide">Khu Bẩn</span>
                            <span className="text-zinc-900 font-mono font-black text-sm">{cssdStockZones.dirty.toLocaleString()}</span>
                          </div>
                          <div className="w-full bg-zinc-100 h-3.5 rounded-full overflow-hidden">
                            <div 
                              className="bg-tmmc-dark h-full rounded-full transition-all duration-500" 
                              style={{ width: '100%' }}
                            />
                          </div>
                        </div>

                        {/* 3. Khu Vô Trùng */}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-xs font-bold">
                            <span className="text-zinc-600 uppercase tracking-wide">Khu Vô Trùng</span>
                            <span className="text-zinc-900 font-mono font-black text-sm">{cssdStockZones.sterile.toLocaleString()}</span>
                          </div>
                          <div className="w-full bg-zinc-100 h-3.5 rounded-full overflow-hidden">
                            <div 
                              className="bg-indigo-400 h-full rounded-full transition-all duration-500" 
                              style={{ width: `${(cssdStockZones.sterile / cssdStockZones.dirty) * 100}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Quick advice box */}
                      <div className="mt-8 bg-zinc-50 border border-zinc-200/55 rounded-none p-5 flex items-start gap-3">
                        <Info className="w-5 h-5 text-tmmc-light shrink-0 mt-0.5" />
                        <div className="text-xs">
                          <h4 className="font-black text-zinc-800">Thông tin vận hành CSSD</h4>
                          <p className="text-zinc-500 mt-1 leading-relaxed">
                            Mức tồn kho bẩn đang chiếm ưu thế lớn trong quy trình luân chuyển. Đề xuất tăng cường các mẻ hấp sấy bằng thiết bị Getinge Autoclave để chuyển hóa nhanh sang khu vô trùng.
                          </p>
                        </div>
                      </div>
                    </div>

                  </div>
                </div>
              )}

              {/* ============================================================================
                  TAB: QUẢN LÝ DỤNG CỤ
                  ============================================================================ */}
              {activeTab === 'instruments' && (
                <div className="space-y-6">
                  {/* Action Bar */}
                  <div className="bg-white border border-zinc-200 rounded-none p-5 shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
                    <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
                      <div className="relative flex-1 md:w-80 min-w-[240px]">
                        <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          placeholder="Tìm kiếm dụng cụ..."
                          value={searchQuery}
                          onChange={e => setSearchQuery(e.target.value)}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-none py-2.5 pl-10 pr-4 text-xs font-semibold focus:outline-none focus:border-zinc-400 text-zinc-800"
                        />
                      </div>
                    </div>

                    <button
                      onClick={() => setActiveModal('add_instrument')}
                      className="bg-tmmc-dark hover:bg-tmmc-dark text-white font-black text-xs py-3 px-5 rounded-none transition-all border-none cursor-pointer flex items-center gap-1.5 shadow-sm uppercase tracking-wider"
                    >
                      <Plus className="w-4 h-4" />
                      Thêm dụng cụ mới
                    </button>
                  </div>

                  {/* Instrument Table */}
                  <div className="bg-white border border-zinc-200 rounded-none overflow-hidden shadow-sm">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-zinc-50 border-b border-zinc-200">
                            <th className="py-4 px-5 text-xs font-black text-zinc-400 uppercase tracking-wider">Mã dụng cụ</th>
                            <th className="py-4 px-4 text-xs font-black text-zinc-400 uppercase tracking-wider">Tên dụng cụ</th>
                            <th className="py-4 px-4 text-xs font-black text-zinc-400 uppercase tracking-wider">Họ danh mục</th>
                            <th className="py-4 px-4 text-xs font-black text-zinc-400 uppercase tracking-wider">Đơn vị</th>
                            <th className="py-4 px-4 text-xs font-black text-zinc-400 uppercase tracking-wider">Tổng nhập</th>
                            <th className="py-4 px-4 text-xs font-black text-zinc-400 uppercase tracking-wider">Đang mượn / Cấp mổ</th>
                            <th className="py-4 px-4 text-xs font-black text-zinc-400 uppercase tracking-wider">Tồn kho sạch</th>
                            <th className="py-4 px-4 text-xs font-black text-zinc-400 uppercase tracking-wider">Trạng thái an toàn</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-150">
                          {filteredInstruments.map(i => (
                            <tr key={i.id} className="hover:bg-zinc-50/50 transition-all">
                              <td className="py-4 px-5 font-black text-xs text-zinc-950">{i.code}</td>
                              <td className="py-4 px-4 text-xs font-black text-zinc-800">{i.name}</td>
                              <td className="py-4 px-4 text-xs font-bold text-zinc-500">{i.category}</td>
                              <td className="py-4 px-4 text-xs font-bold text-zinc-400">{i.unit}</td>
                              <td className="py-4 px-4 text-xs font-bold text-zinc-900">{i.totalImported.toLocaleString()}</td>
                              <td className="py-4 px-4 text-xs font-black text-tmmc-light">{i.totalExported.toLocaleString()}</td>
                              <td className="py-4 px-4 text-xs font-black text-emerald-600">{i.availableStock.toLocaleString()}</td>
                              <td className="py-4 px-4">
                                <Badge variant={i.status === 'Sẵn sàng' ? 'success' : i.status === 'Thiếu hụt' ? 'warning' : 'error'}>
                                  {i.status}
                                </Badge>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* ============================================================================
                  TAB: QUẢN LÝ ĐỒ VẢI
                  ============================================================================ */}
              {activeTab === 'linen' && (
                <div className="space-y-6">
                  {/* Action Bar */}
                  <div className="bg-white border border-zinc-200 rounded-none p-5 shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
                    <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
                      <div className="relative flex-1 md:w-80 min-w-[240px]">
                        <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          placeholder="Tìm đồ vải..."
                          value={searchQuery}
                          onChange={e => setSearchQuery(e.target.value)}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-none py-2.5 pl-10 pr-4 text-xs font-semibold focus:outline-none focus:border-zinc-400 text-zinc-800"
                        />
                      </div>
                    </div>

                    <button
                      onClick={() => setActiveModal('add_linen')}
                      className="bg-tmmc-dark hover:bg-tmmc-dark text-white font-black text-xs py-3 px-5 rounded-none transition-all border-none cursor-pointer flex items-center gap-1.5 shadow-sm uppercase tracking-wider"
                    >
                      <Plus className="w-4 h-4" />
                      Thêm đồ vải mới
                    </button>
                  </div>

                  {/* Linen Table */}
                  <div className="bg-white border border-zinc-200 rounded-none overflow-hidden shadow-sm">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-zinc-50 border-b border-zinc-200">
                            <th className="py-4 px-5 text-xs font-black text-zinc-400 uppercase tracking-wider">Mã đồ vải</th>
                            <th className="py-4 px-4 text-xs font-black text-zinc-400 uppercase tracking-wider">Tên vật phẩm vải</th>
                            <th className="py-4 px-4 text-xs font-black text-zinc-400 uppercase tracking-wider">Tổng số lượng tồn</th>
                            <th className="py-4 px-4 text-xs font-black text-zinc-400 uppercase tracking-wider">Lưu kho vô trùng sạch</th>
                            <th className="py-4 px-4 text-xs font-black text-zinc-400 uppercase tracking-wider">Bẩn chờ giặt</th>
                            <th className="py-4 px-4 text-xs font-black text-zinc-400 uppercase tracking-wider">Đang giặt hấp</th>
                            <th className="py-4 px-4 text-xs font-black text-zinc-400 uppercase tracking-wider">Tuổi thọ tái dùng (Lần)</th>
                            <th className="py-4 px-4 text-xs font-black text-zinc-400 uppercase tracking-wider">Trạng thái</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-150">
                          {filteredLinen.map(l => (
                            <tr key={l.id} className="hover:bg-zinc-50/50 transition-all">
                              <td className="py-4 px-5 font-black text-xs text-zinc-900">{l.code}</td>
                              <td className="py-4 px-4 text-xs font-black text-zinc-800">{l.name}</td>
                              <td className="py-4 px-4 text-xs font-bold text-zinc-900">{l.totalQty.toLocaleString()}</td>
                              <td className="py-4 px-4 text-xs font-black text-emerald-600">{l.cleanQty.toLocaleString()}</td>
                              <td className="py-4 px-4 text-xs font-black text-rose-500">{l.dirtyQty.toLocaleString()}</td>
                              <td className="py-4 px-4 text-xs font-black text-tmmc-light">{l.inWashing.toLocaleString()}</td>
                              <td className="py-4 px-4 text-xs font-bold text-zinc-500">{l.reusableTimes}</td>
                              <td className="py-4 px-4">
                                <Badge variant={l.status === 'Sẵn dùng' ? 'success' : 'error'}>
                                  {l.status}
                                </Badge>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* ============================================================================
                  TAB: BÁO CÁO CHẤT LƯỢNG (Matches Screenshot 2)
                  ============================================================================ */}
              {activeTab === 'reports' && (
                <div className="space-y-6">
                  
                  {/* Composed Chart: Tổng mượn theo tháng */}
                  <div className="bg-white border border-zinc-200 rounded-none p-6 shadow-sm">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-100 pb-4 mb-4">
                      <div>
                        <h3 className="font-black text-sm text-zinc-900 uppercase">Tổng mượn theo tháng</h3>
                        <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mt-0.5">Tổng số lần mượn hoàn thành theo tháng</p>
                      </div>
                      
                      {/* Filter controls */}
                      <div className="flex flex-wrap items-center gap-2">
                        <select className="bg-zinc-50 border border-zinc-200 text-zinc-700 font-bold text-xs rounded-none py-2 px-3 focus:outline-none">
                          <option>Tất cả</option>
                        </select>
                        <select className="bg-zinc-50 border border-zinc-200 text-zinc-700 font-bold text-xs rounded-none py-2 px-3 focus:outline-none">
                          <option>Xem theo Phiếu</option>
                        </select>
                        <div className="flex items-center gap-1.5 bg-zinc-50 border border-zinc-200 text-zinc-500 font-bold text-xs rounded-none py-2 px-3">
                          <span>02-2026</span>
                          <span>-</span>
                          <span>07-2026</span>
                        </div>
                      </div>
                    </div>

                    {/* Chart Container */}
                    <div className="h-80 w-full">
                      <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
                        <ComposedChart data={monthlyBorrowingData} margin={{ top: 10, right: -10, left: -20, bottom: 0 }}>
                          <XAxis dataKey="name" stroke="#a1a1aa" fontSize={10} fontWeight="bold" tickLine={false} />
                          <YAxis stroke="#a1a1aa" fontSize={10} fontWeight="bold" tickLine={false} />
                          <Tooltip contentStyle={{ borderRadius: 16, border: '1px solid #e4e4e7', fontSize: 11, fontWeight: 'bold' }} />
                          <Legend wrapperStyle={{ fontSize: 11, fontWeight: 'bold' }} />
                          {/* Stacked Bars */}
                          <Bar dataKey="BoDungCu" name="Bộ dụng cụ" stackId="a" fill="#4caf50" radius={[0, 0, 0, 0]} />
                          <Bar dataKey="DoVai" name="Đồ vải" stackId="a" fill="#0079c4" radius={[4, 4, 0, 0]} />
                          {/* Total Line overlay */}
                          <Line type="monotone" dataKey="Tong" name="Tổng mượn" stroke="#ffb300" strokeWidth={4} dot={{ r: 4, strokeWidth: 2, fill: '#fff' }} />
                        </ComposedChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Two columns of pie charts */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    
                    {/* Pie Chart: Trạng thái Dụng cụ */}
                    <div className="bg-white border border-zinc-200 rounded-none p-6 shadow-sm flex flex-col justify-between">
                      <div className="border-b border-zinc-100 pb-4 mb-4">
                        <h3 className="font-black text-sm text-zinc-800 uppercase">Trạng thái Dụng cụ</h3>
                        <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mt-0.5">Phân bố số lượng dụng cụ theo trạng thái</p>
                      </div>

                      <div className="flex flex-col sm:flex-row items-center justify-around gap-6">
                        <div className="h-44 w-44 shrink-0">
                          <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
                            <PieChart>
                              <Pie
                                data={instrumentStatusData}
                                cx="50%"
                                cy="50%"
                                innerRadius={50}
                                outerRadius={80}
                                paddingAngle={3}
                                dataKey="value"
                              >
                                {instrumentStatusData.map((entry, index) => (
                                  <Cell key={`cell-${index}`} fill={entry.color} />
                                ))}
                              </Pie>
                              <Tooltip contentStyle={{ fontSize: 11, borderRadius: 12 }} />
                            </PieChart>
                          </ResponsiveContainer>
                        </div>

                        {/* Custom Legend (Values from screenshot) */}
                        <div className="space-y-2 w-full">
                          {instrumentStatusData.map((item, index) => (
                            <div key={index} className="flex items-center justify-between text-xs font-bold">
                              <div className="flex items-center gap-2">
                                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                                <span className="text-zinc-600">{item.name}</span>
                              </div>
                              <span className="text-zinc-950 font-mono">{item.value.toLocaleString()}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Donut Chart: Vị trí Dụng cụ / Phân bổ */}
                    <div className="bg-white border border-zinc-200 rounded-none p-6 shadow-sm flex flex-col justify-between">
                      <div className="border-b border-zinc-100 pb-4 mb-4">
                        <h3 className="font-black text-sm text-zinc-800">Cơ cấu vị trí phân bổ</h3>
                        <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mt-0.5">Phần trăm số lượng dụng cụ theo vị trí thực tế</p>
                      </div>

                      <div className="flex flex-col sm:flex-row items-center justify-around gap-6">
                        <div className="h-44 w-44 shrink-0 relative">
                          <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
                            <PieChart>
                              <Pie
                                data={allocationDistributionData}
                                cx="50%"
                                cy="50%"
                                innerRadius={55}
                                outerRadius={75}
                                paddingAngle={3}
                                dataKey="value"
                              >
                                {allocationDistributionData.map((entry, index) => (
                                  <Cell key={`cell-${index}`} fill={entry.color} />
                                ))}
                              </Pie>
                              <Tooltip contentStyle={{ fontSize: 11, borderRadius: 12 }} />
                            </PieChart>
                          </ResponsiveContainer>
                          {/* Inner percentage total */}
                          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                            <span className="text-lg font-black text-zinc-900">476,896</span>
                            <span className="text-[9px] font-black uppercase text-zinc-400 tracking-wider">Tổng cộng</span>
                          </div>
                        </div>

                        {/* Custom Legend */}
                        <div className="space-y-2 w-full">
                          {allocationDistributionData.map((item, index) => (
                            <div key={index} className="flex items-center justify-between text-xs font-bold">
                              <div className="flex items-center gap-2">
                                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                                <span className="text-zinc-600">{item.name}</span>
                              </div>
                              <div className="text-right">
                                <span className="text-zinc-950 font-mono block">{item.value.toLocaleString()}</span>
                                <span className="text-[9px] font-mono text-zinc-400 block">{item.percent}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                  </div>
                </div>
              )}

              {/* ============================================================================
                  TAB: DANH MỤC CẤU HÌNH
                  ============================================================================ */}
              {activeTab === 'catalog' && (
                <div className="bg-white border border-zinc-200 rounded-none p-6 shadow-sm space-y-6">
                  <div>
                    <h3 className="font-black text-sm text-zinc-900 uppercase">Danh mục cấu hình CSSD</h3>
                    <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mt-0.5">Quản lý cơ sở dữ liệu nền cho toàn bộ phân hệ kiểm soát nhiễm khuẩn</p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="border border-zinc-200 rounded-none p-4 space-y-3">
                      <div className="flex items-center gap-2 text-tmmc-light font-bold text-xs uppercase">
                        <Building className="w-4 h-4" />
                        Khoa phòng lâm sàng (17)
                      </div>
                      <div className="space-y-1.5 max-h-48 overflow-y-auto text-xs font-medium text-zinc-600">
                        {deptBorrowCounts.map((dept, i) => (
                          <div key={i} className="py-1 px-2 hover:bg-zinc-50 rounded-none border-b border-zinc-100/50">
                            {dept.name}
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="border border-zinc-200 rounded-none p-4 space-y-3">
                      <div className="flex items-center gap-2 text-tmmc-light font-bold text-xs uppercase">
                        <RefreshCcw className="w-4 h-4" />
                        Thiết bị tiệt trùng (3)
                      </div>
                      <div className="space-y-2 text-xs font-medium text-zinc-600">
                        <div className="p-2 border border-zinc-150 rounded-none bg-zinc-50">
                          <p className="font-bold text-zinc-800">Lò hấp Getinge 01</p>
                          <p className="text-[10px] text-zinc-400 mt-0.5">Hấp ướt Autoclave | Max 134°C</p>
                        </div>
                        <div className="p-2 border border-zinc-150 rounded-none bg-zinc-50">
                          <p className="font-bold text-zinc-800">Lò hấp Getinge 02</p>
                          <p className="text-[10px] text-zinc-400 mt-0.5">Hấp ướt Autoclave | Max 134°C</p>
                        </div>
                        <div className="p-2 border border-zinc-150 rounded-none bg-zinc-50">
                          <p className="font-bold text-zinc-800">Máy hấp Plasma Johnson</p>
                          <p className="text-[10px] text-zinc-400 mt-0.5">Hấp Plasma lạnh | Chuyên dụng nội soi</p>
                        </div>
                      </div>
                    </div>

                    <div className="border border-zinc-200 rounded-none p-4 space-y-3">
                      <div className="flex items-center gap-2 text-tmmc-light font-bold text-xs uppercase">
                        <Shield className="w-4 h-4" />
                        Chỉ thị sinh học / hoá học
                      </div>
                      <div className="space-y-2 text-xs font-medium text-zinc-600">
                        <div className="p-2 border border-zinc-150 rounded-none bg-zinc-50">
                          <p className="font-bold text-zinc-800">Chỉ thị sinh học 3M Attest 1292</p>
                          <p className="text-[10px] text-zinc-400 mt-0.5">Đọc kết quả sau 3 giờ</p>
                        </div>
                        <div className="p-2 border border-zinc-150 rounded-none bg-zinc-50">
                          <p className="font-bold text-zinc-800">Băng keo chỉ thị nhiệt độ</p>
                          <p className="text-[10px] text-zinc-400 mt-0.5">Thay đổi màu sắc vạch chỉ thị</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* ============================================================================
          MODAL OVERLAYS (Beautiful slide-up & fade modals)
          ============================================================================ */}
      <AnimatePresence>
        {activeModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setActiveModal(null)}
              className="absolute inset-0 bg-black/40 backdrop-blur-xs"
            />
            
            {/* Modal Body */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white rounded-none shadow-xl w-full max-w-xl overflow-hidden relative z-10 border border-zinc-150"
            >
              
              {/* Modal Header */}
              <div className="bg-[#0f1d40] text-white p-5 flex items-center justify-between">
                <div>
                  <h3 className="font-black text-sm uppercase tracking-wider">
                    {activeModal.startsWith('create_') ? 'Lập phiếu mới' : activeModal.startsWith('add_') ? 'Thêm mới danh mục' : 'Chi tiết thông tin'}
                  </h3>
                  <p className="text-[10px] text-zinc-300 font-bold mt-0.5 uppercase tracking-widest">Phân hệ kiểm soát CSSD</p>
                </div>
                <button 
                  onClick={() => setActiveModal(null)}
                  className="bg-white/10 hover:bg-white/20 text-white rounded-none w-8 h-8 flex items-center justify-center transition-colors border-none cursor-pointer text-xs"
                >
                  ✕
                </button>
              </div>

              {/* Modal Forms content */}
              <div className="p-6 overflow-y-auto max-h-[70vh] space-y-4">
                
                {/* 1. Create Voucher Forms (Import/Export/Process/Transfer/Compensation/Request) */}
                {activeModal.startsWith('create_') && (
                  <form onSubmit={handleCreateVoucher} className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <Input 
                        label="Mã phiếu (Tự động)" 
                        value={newVoucher.code} 
                        onChange={e => setNewVoucher({...newVoucher, code: e.target.value})}
                      />
                      <Input 
                        label="Ngày lập (Mặc định)" 
                        value={format(new Date(), 'yyyy-MM-dd')} 
                        disabled
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <Input 
                        label={activeModal === 'create_import' ? 'Nhà cung cấp / Nguồn bẩn' : 'Khu vực nguồn'} 
                        value={newVoucher.sourceDept} 
                        onChange={e => setNewVoucher({...newVoucher, sourceDept: e.target.value})}
                        required
                      />
                      <Input 
                        label={activeModal === 'create_export' ? 'Khoa nhận lâm sàng' : 'Khu vực đích'} 
                        value={newVoucher.targetDept} 
                        onChange={e => setNewVoucher({...newVoucher, targetDept: e.target.value})}
                        required
                      />
                    </div>

                    {activeModal === 'create_process' && (
                      <div className="grid grid-cols-2 gap-4">
                        <Input 
                          label="Tên máy tiệt trùng" 
                          value={newVoucher.machineName} 
                          onChange={e => setNewVoucher({...newVoucher, machineName: e.target.value})}
                        />
                        <Input 
                          label="Phương pháp chỉ định" 
                          value={newVoucher.method} 
                          onChange={e => setNewVoucher({...newVoucher, method: e.target.value})}
                        />
                      </div>
                    )}

                    {/* Voucher Items List */}
                    <div className="space-y-2 border border-zinc-150 rounded-none p-4 bg-zinc-50">
                      <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block">Danh sách dụng cụ bàn giao</span>
                      {newVoucher.items.map((it, idx) => (
                        <div key={idx} className="flex gap-2 items-center">
                          <select 
                            value={it.itemId}
                            onChange={e => {
                              const updated = [...newVoucher.items];
                              updated[idx].itemId = e.target.value;
                              setNewVoucher({...newVoucher, items: updated});
                            }}
                            className="bg-white border border-zinc-200 text-xs rounded-none py-2 px-3 focus:outline-none flex-1 font-bold text-zinc-700"
                          >
                            <option value="">Chọn dụng cụ...</option>
                            {instruments.map(ins => (
                              <option key={ins.id} value={ins.id}>{ins.name} ({ins.unit})</option>
                            ))}
                          </select>
                          <input 
                            type="number" 
                            min="1"
                            value={it.quantity}
                            onChange={e => {
                              const updated = [...newVoucher.items];
                              updated[idx].quantity = parseInt(e.target.value) || 1;
                              setNewVoucher({...newVoucher, items: updated});
                            }}
                            className="bg-white border border-zinc-200 text-xs rounded-none py-2 px-3 focus:outline-none w-20 text-center font-bold"
                          />
                          {newVoucher.items.length > 1 && (
                            <button 
                              type="button" 
                              onClick={() => {
                                const updated = newVoucher.items.filter((_, i) => i !== idx);
                                setNewVoucher({...newVoucher, items: updated});
                              }}
                              className="text-rose-500 hover:text-rose-700 border-none bg-transparent cursor-pointer"
                            >
                              ✕
                            </button>
                          )}
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() => setNewVoucher({...newVoucher, items: [...newVoucher.items, { itemId: '', quantity: 1 }]})}
                        className="text-xs font-black text-tmmc-light hover:text-tmmc-dark border-none bg-transparent cursor-pointer mt-1 flex items-center gap-1"
                      >
                        + Thêm mặt hàng
                      </button>
                    </div>

                    <Input 
                      label="Ghi chú / Lý do vận chuyển" 
                      value={newVoucher.notes} 
                      onChange={e => setNewVoucher({...newVoucher, notes: e.target.value})}
                    />

                    <div className="flex items-center justify-end gap-2.5 pt-4">
                      <Button variant="outline" type="button" onClick={() => setActiveModal(null)}>Hủy bỏ</Button>
                      <Button variant="primary" type="submit">Xác nhận & lưu</Button>
                    </div>
                  </form>
                )}

                {/* 2. Add Instrument Form */}
                {activeModal === 'add_instrument' && (
                  <form 
                    onSubmit={e => {
                      e.preventDefault();
                      const added: Instrument = {
                        id: `inst_${Date.now()}`,
                        code: newInstrument.code || `DC-${Math.floor(100 + Math.random() * 900)}`,
                        name: newInstrument.name,
                        category: newInstrument.category,
                        unit: newInstrument.unit,
                        totalImported: newInstrument.totalImported,
                        totalExported: 0,
                        availableStock: newInstrument.totalImported,
                        warningLimit: newInstrument.warningLimit,
                        status: 'Sẵn sàng'
                      };
                      setInstruments(prev => [...prev, added]);
                      setActiveModal(null);
                      showToast(`Đã thêm dụng cụ ${added.name}`, 'success');
                    }}
                    className="space-y-4"
                  >
                    <Input 
                      label="Tên dụng cụ y tế" 
                      value={newInstrument.name}
                      onChange={e => setNewInstrument({...newInstrument, name: e.target.value})}
                      required
                    />
                    <div className="grid grid-cols-2 gap-4">
                      <Input 
                        label="Mã dụng cụ" 
                        value={newInstrument.code}
                        onChange={e => setNewInstrument({...newInstrument, code: e.target.value})}
                      />
                      <Input 
                        label="Đơn vị tính (Bộ / Cái)" 
                        value={newInstrument.unit}
                        onChange={e => setNewInstrument({...newInstrument, unit: e.target.value})}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <Input 
                        label="Số lượng nhập kho ban đầu" 
                        type="number"
                        value={newInstrument.totalImported}
                        onChange={e => setNewInstrument({...newInstrument, totalImported: parseInt(e.target.value) || 0})}
                      />
                      <Input 
                        label="Ngưỡng cảnh báo thiếu hụt" 
                        type="number"
                        value={newInstrument.warningLimit}
                        onChange={e => setNewInstrument({...newInstrument, warningLimit: parseInt(e.target.value) || 0})}
                      />
                    </div>
                    <div className="flex items-center justify-end gap-2.5 pt-4">
                      <Button variant="outline" type="button" onClick={() => setActiveModal(null)}>Hủy bỏ</Button>
                      <Button variant="primary" type="submit">Lưu danh mục</Button>
                    </div>
                  </form>
                )}

                {/* 3. Add Linen Form */}
                {activeModal === 'add_linen' && (
                  <form 
                    onSubmit={e => {
                      e.preventDefault();
                      const added: LinenItem = {
                        id: `lin_${Date.now()}`,
                        code: newLinen.code || `DV-${Math.floor(100 + Math.random() * 900)}`,
                        name: newLinen.name,
                        totalQty: newLinen.totalQty,
                        cleanQty: newLinen.totalQty,
                        dirtyQty: 0,
                        inWashing: 0,
                        reusableTimes: newLinen.reusableTimes,
                        status: 'Sẵn dùng'
                      };
                      setLinen(prev => [...prev, added]);
                      setActiveModal(null);
                      showToast(`Đã thêm đồ vải ${added.name}`, 'success');
                    }}
                    className="space-y-4"
                  >
                    <Input 
                      label="Tên vật phẩm vải phẫu thuật" 
                      value={newLinen.name}
                      onChange={e => setNewLinen({...newLinen, name: e.target.value})}
                      required
                    />
                    <div className="grid grid-cols-2 gap-4">
                      <Input 
                        label="Mã đồ vải" 
                        value={newLinen.code}
                        onChange={e => setNewLinen({...newLinen, code: e.target.value})}
                      />
                      <Input 
                        label="Tổng số lượng cấp mới" 
                        type="number"
                        value={newLinen.totalQty}
                        onChange={e => setNewLinen({...newLinen, totalQty: parseInt(e.target.value) || 0})}
                      />
                    </div>
                    <Input 
                      label="Số lần tái sử dụng định mức (Vòng đời giặt hấp)" 
                      type="number"
                      value={newLinen.reusableTimes}
                      onChange={e => setNewLinen({...newLinen, reusableTimes: parseInt(e.target.value) || 0})}
                    />
                    <div className="flex items-center justify-end gap-2.5 pt-4">
                      <Button variant="outline" type="button" onClick={() => setActiveModal(null)}>Hủy bỏ</Button>
                      <Button variant="primary" type="submit">Lưu danh mục</Button>
                    </div>
                  </form>
                )}

                {/* 4. View Voucher Detail */}
                {activeModal === 'view_voucher' && selectedVoucher && (
                  <div className="space-y-5">
                    <div className="flex justify-between items-center bg-zinc-50 p-4 rounded-none border border-zinc-150">
                      <div>
                        <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Mã chứng từ</span>
                        <span className="text-sm font-black text-zinc-900">{selectedVoucher.code}</span>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Ngày lập phiếu</span>
                        <span className="text-xs font-bold text-zinc-700">{selectedVoucher.date}</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Nguồn bàn giao</span>
                        <span className="text-xs font-bold text-zinc-800">{selectedVoucher.sourceDept}</span>
                      </div>
                      <div>
                        <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Đích bàn giao nhận</span>
                        <span className="text-xs font-bold text-tmmc-light">{selectedVoucher.targetDept}</span>
                      </div>
                    </div>

                    <div className="border border-zinc-150 rounded-none p-4 space-y-3 bg-zinc-50">
                      <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Danh mục dụng cụ y tế</span>
                      <div className="divide-y divide-zinc-150">
                        {selectedVoucher.items.map((it, i) => (
                          <div key={i} className="py-2.5 flex justify-between text-xs font-bold text-zinc-800">
                            <span>{it.itemName}</span>
                            <span>{it.quantity} {it.unit}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {selectedVoucher.notes && (
                      <div>
                        <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Ghi chú nội dung</span>
                        <span className="text-xs font-medium text-zinc-500 mt-1 block">{selectedVoucher.notes}</span>
                      </div>
                    )}

                    <div className="flex items-center justify-between border-t border-zinc-150 pt-4">
                      <div className="text-xs text-zinc-400 font-bold">
                        Được tạo bởi: <span className="text-zinc-700">{selectedVoucher.creatorName}</span>
                      </div>
                      <div className="flex gap-2">
                        <Button variant="outline" onClick={() => setActiveModal(null)}>Đóng lại</Button>
                        <Button variant="secondary" onClick={() => handlePrintVoucher(selectedVoucher)}>
                          <Printer className="w-4 h-4" />
                          In phiếu
                        </Button>
                      </div>
                    </div>
                  </div>
                )}

                {/* 5. Create/Edit Instrument Import Voucher */}
                {(activeModal === 'create_import_instrument' || activeModal === 'edit_import_instrument') && (
                  <form onSubmit={activeModal === 'create_import_instrument' ? handleCreateImportInstrument : handleUpdateImportInstrument} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Input 
                        label="Mã phiếu nhập" 
                        value={importForm.code}
                        onChange={e => setImportForm({...importForm, code: e.target.value})}
                        required
                        placeholder="Mã phiếu (Ví dụ: 104825)"
                      />
                      <Input 
                        label="Ngày lập" 
                        type="datetime-local"
                        value={importForm.date.replace(' ', 'T')}
                        onChange={e => setImportForm({...importForm, date: e.target.value.replace('T', ' ')})}
                        required
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Lý do nhập</label>
                        <select
                          value={importForm.importReason}
                          onChange={e => setImportForm({...importForm, importReason: e.target.value})}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-none py-2.5 px-3.5 text-xs font-semibold focus:outline-none focus:border-zinc-400 text-zinc-700"
                        >
                          <option value="Mua mới">Mua mới</option>
                          <option value="Khoa/Phòng trả dụng cụ">Khoa/Phòng trả dụng cụ</option>
                          <option value="Khác">Khác</option>
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Nhập theo</label>
                        <select
                          value={importForm.importBy}
                          onChange={e => setImportForm({...importForm, importBy: e.target.value})}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-none py-2.5 px-3.5 text-xs font-semibold focus:outline-none focus:border-zinc-400 text-zinc-700"
                        >
                          <option value="Bộ dụng cụ">Bộ dụng cụ</option>
                          <option value="Dụng cụ lẻ">Dụng cụ lẻ</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Input 
                        label="Nguồn nhập (Từ)" 
                        value={importForm.sourceDept}
                        onChange={e => setImportForm({...importForm, sourceDept: e.target.value})}
                        required
                        placeholder="Ví dụ: Nhà cung cấp Việt Đức"
                      />
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Nơi nhận (Đến)</label>
                        <select
                          value={importForm.targetLocation}
                          onChange={e => setImportForm({...importForm, targetLocation: e.target.value})}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-none py-2.5 px-3.5 text-xs font-semibold focus:outline-none focus:border-zinc-400 text-zinc-700"
                        >
                          <option value="Kho CSSD">Kho CSSD</option>
                          <option value="Khu Bản">Khu Bản</option>
                          <option value="Khu Sạch">Khu Sạch</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Input 
                        label="Khu vực nhận chi tiết" 
                        value={importForm.receivingZone}
                        onChange={e => setImportForm({...importForm, receivingZone: e.target.value})}
                        required
                        placeholder="Ví dụ: Khu Bản, Khu giao nhận..."
                      />
                      <Input 
                        label="Người nhận bàn giao" 
                        value={importForm.receiverName}
                        onChange={e => setImportForm({...importForm, receiverName: e.target.value})}
                        required
                      />
                    </div>

                    <Input 
                      label="Mã số phiếu yêu cầu liên quan (Nếu có)" 
                      value={importForm.requestVoucherCode}
                      onChange={e => setImportForm({...importForm, requestVoucherCode: e.target.value})}
                      placeholder="Ví dụ: YCM-9382"
                    />

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Ghi chú nội dung</label>
                      <textarea
                        value={importForm.notes}
                        onChange={e => setImportForm({...importForm, notes: e.target.value})}
                        rows={2}
                        className="w-full bg-zinc-50 border border-zinc-200 rounded-none py-2.5 px-3.5 text-xs font-semibold focus:outline-none focus:border-zinc-400 text-zinc-700"
                        placeholder="Nội dung ghi chú bàn giao..."
                      />
                    </div>

                    {/* Dynamic Items Panel */}
                    <div className="border border-zinc-150 rounded-none p-4 bg-zinc-50/50 space-y-3">
                      <div className="flex items-center justify-between border-b border-zinc-100 pb-2">
                        <span className="text-[10px] font-black text-zinc-500 uppercase tracking-wider">Danh mục dụng cụ y tế bàn giao</span>
                        <button
                          type="button"
                          onClick={() => setImportForm({
                            ...importForm,
                            items: [...importForm.items, { itemId: instruments[0].id, itemName: instruments[0].name, quantity: 1, unit: instruments[0].unit }]
                          })}
                          className="bg-tmmc-light/10 hover:bg-tmmc-light/15 text-tmmc-light font-bold text-[10px] uppercase tracking-wider px-3 py-1.5 rounded-none border-none cursor-pointer flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" /> Thêm dòng
                        </button>
                      </div>

                      <div className="space-y-2 max-h-48 overflow-y-auto">
                        {importForm.items.map((row, idx) => (
                          <div key={idx} className="flex gap-2 items-center">
                            <select
                              value={row.itemId}
                              onChange={e => {
                                const selected = instruments.find(ins => ins.id === e.target.value);
                                const newItems = [...importForm.items];
                                newItems[idx] = {
                                  itemId: e.target.value,
                                  itemName: selected ? selected.name : '',
                                  quantity: row.quantity,
                                  unit: selected ? selected.unit : 'Bộ'
                                };
                                setImportForm({...importForm, items: newItems});
                              }}
                              className="flex-1 bg-white border border-zinc-200 rounded-none py-2 px-3 text-xs font-semibold text-zinc-700"
                            >
                              {instruments.map(ins => (
                                <option key={ins.id} value={ins.id}>{ins.name} ({ins.code})</option>
                              ))}
                            </select>
                            <input
                              type="number"
                              min={1}
                              value={row.quantity}
                              onChange={e => {
                                const newItems = [...importForm.items];
                                newItems[idx].quantity = parseInt(e.target.value) || 1;
                                setImportForm({...importForm, items: newItems});
                              }}
                              className="w-20 bg-white border border-zinc-200 rounded-none py-2 px-3 text-xs font-semibold text-center text-zinc-700"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (importForm.items.length === 1) {
                                  showToast('Phải có ít nhất một mặt hàng bàn giao trong phiếu', 'error');
                                  return;
                                }
                                setImportForm({
                                  ...importForm,
                                  items: importForm.items.filter((_, i) => i !== idx)
                                });
                              }}
                              className="text-rose-500 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 p-2 rounded-none border-none cursor-pointer shrink-0"
                            >
                              ✕
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-4 border-t border-zinc-100">
                      <Button variant="outline" type="button" onClick={() => {
                        setEditingVoucherId(null);
                        setActiveModal(null);
                      }}>Hủy bỏ</Button>
                      <Button variant="primary" type="submit">Lưu chứng từ</Button>
                    </div>
                  </form>
                )}

                {/* 6. Create/Edit Linen Import Voucher */}
                {(activeModal === 'create_import_linen' || activeModal === 'edit_import_linen') && (
                  <form onSubmit={activeModal === 'create_import_linen' ? handleCreateImportLinen : handleUpdateImportLinen} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Input 
                        label="Mã chứng từ đồ vải" 
                        value={importForm.code}
                        onChange={e => setImportForm({...importForm, code: e.target.value})}
                        required
                        placeholder="Mã phiếu (Ví dụ: 204918)"
                      />
                      <Input 
                        label="Ngày lập" 
                        type="datetime-local"
                        value={importForm.date.replace(' ', 'T')}
                        onChange={e => setImportForm({...importForm, date: e.target.value.replace('T', ' ')})}
                        required
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Lý do nhập</label>
                        <select
                          value={importForm.importReason}
                          onChange={e => setImportForm({...importForm, importReason: e.target.value})}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-none py-2.5 px-3.5 text-xs font-semibold focus:outline-none focus:border-zinc-400 text-zinc-700"
                        >
                          <option value="Khoa/Phòng gửi giặt">Khoa/Phòng gửi giặt</option>
                          <option value="Khoa/Phòng trả">Khoa/Phòng trả</option>
                          <option value="Mua mới">Mua mới</option>
                          <option value="Khác">Khác</option>
                        </select>
                      </div>

                      <Input 
                        label="Nguồn giao (Khoa gửi)" 
                        value={importForm.sourceDept}
                        onChange={e => setImportForm({...importForm, sourceDept: e.target.value})}
                        required
                        placeholder="Ví dụ: KHOA GÂY MÊ HỒI SỨC"
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Kho nhận (Đến)</label>
                        <select
                          value={importForm.targetLocation}
                          onChange={e => setImportForm({...importForm, targetLocation: e.target.value})}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-none py-2.5 px-3.5 text-xs font-semibold focus:outline-none focus:border-zinc-400 text-zinc-700"
                        >
                          <option value="Kho bẩn phòng giặt">Kho bẩn phòng giặt</option>
                          <option value="Kho đồ vải mới">Kho đồ vải mới</option>
                        </select>
                      </div>

                      <Input 
                        label="Khu vực nhận chi tiết" 
                        value={importForm.receivingZone}
                        onChange={e => setImportForm({...importForm, receivingZone: e.target.value})}
                        required
                        placeholder="Ví dụ: Khu giặt đồ vải bẩn"
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Input 
                        label="Người nhận bàn giao" 
                        value={importForm.receiverName}
                        onChange={e => setImportForm({...importForm, receiverName: e.target.value})}
                        required
                      />
                      <Input 
                        label="Mã số phiếu yêu cầu liên quan (Nếu có)" 
                        value={importForm.requestVoucherCode}
                        onChange={e => setImportForm({...importForm, requestVoucherCode: e.target.value})}
                        placeholder="Ví dụ: YCM-3401"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Ghi chú nội dung</label>
                      <textarea
                        value={importForm.notes}
                        onChange={e => setImportForm({...importForm, notes: e.target.value})}
                        rows={2}
                        className="w-full bg-zinc-50 border border-zinc-200 rounded-none py-2.5 px-3.5 text-xs font-semibold focus:outline-none focus:border-zinc-400 text-zinc-700"
                        placeholder="Nội dung ghi chú đồ vải bàn giao..."
                      />
                    </div>

                    {/* Dynamic Linen Items Panel */}
                    <div className="border border-zinc-150 rounded-none p-4 bg-zinc-50/50 space-y-3">
                      <div className="flex items-center justify-between border-b border-zinc-100 pb-2">
                        <span className="text-[10px] font-black text-zinc-500 uppercase tracking-wider">Danh mục đồ vải bàn giao</span>
                        <button
                          type="button"
                          onClick={() => setImportForm({
                            ...importForm,
                            items: [...importForm.items, { itemId: linen[0].id, itemName: linen[0].name, quantity: 10, unit: 'Cái' }]
                          })}
                          className="bg-teal-50 hover:bg-teal-100 text-teal-600 font-bold text-[10px] uppercase tracking-wider px-3 py-1.5 rounded-none border-none cursor-pointer flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" /> Thêm dòng
                        </button>
                      </div>

                      <div className="space-y-2 max-h-48 overflow-y-auto">
                        {importForm.items.map((row, idx) => (
                          <div key={idx} className="flex gap-2 items-center">
                            <select
                              value={row.itemId}
                              onChange={e => {
                                const selected = linen.find(ln => ln.id === e.target.value);
                                const newItems = [...importForm.items];
                                newItems[idx] = {
                                  itemId: e.target.value,
                                  itemName: selected ? selected.name : '',
                                  quantity: row.quantity,
                                  unit: 'Cái'
                                };
                                setImportForm({...importForm, items: newItems});
                              }}
                              className="flex-1 bg-white border border-zinc-200 rounded-none py-2 px-3 text-xs font-semibold text-zinc-700"
                            >
                              {linen.map(ln => (
                                <option key={ln.id} value={ln.id}>{ln.name} ({ln.code})</option>
                              ))}
                            </select>
                            <input
                              type="number"
                              min={1}
                              value={row.quantity}
                              onChange={e => {
                                const newItems = [...importForm.items];
                                newItems[idx].quantity = parseInt(e.target.value) || 1;
                                setImportForm({...importForm, items: newItems});
                              }}
                              className="w-20 bg-white border border-zinc-200 rounded-none py-2 px-3 text-xs font-semibold text-center text-zinc-700"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (importForm.items.length === 1) {
                                  showToast('Phải có ít nhất một mặt hàng bàn giao trong phiếu', 'error');
                                  return;
                                }
                                setImportForm({
                                  ...importForm,
                                  items: importForm.items.filter((_, i) => i !== idx)
                                });
                              }}
                              className="text-rose-500 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 p-2 rounded-none border-none cursor-pointer shrink-0"
                            >
                              ✕
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-4 border-t border-zinc-100">
                      <Button variant="outline" type="button" onClick={() => {
                        setEditingVoucherId(null);
                        setActiveModal(null);
                      }}>Hủy bỏ</Button>
                      <Button variant="primary" type="submit">Lưu chứng từ</Button>
                    </div>
                  </form>
                )}

                {/* 6.1 Create/Edit Instrument Export Voucher */}
                {(activeModal === 'create_export_instrument' || activeModal === 'edit_export_instrument') && (
                  <form onSubmit={activeModal === 'create_export_instrument' ? handleCreateExportInstrument : handleUpdateExportInstrument} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Input 
                        label="Mã phiếu xuất dụng cụ" 
                        value={exportForm.code}
                        onChange={e => setExportForm({...exportForm, code: e.target.value})}
                        required
                        placeholder="Mã phiếu (Ví dụ: 304825)"
                      />
                      <Input 
                        label="Ngày xuất" 
                        type="datetime-local"
                        value={exportForm.date.replace(' ', 'T')}
                        onChange={e => setExportForm({...exportForm, date: e.target.value.replace('T', ' ')})}
                        required
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Lý do xuất</label>
                        <select
                          value={exportForm.exportReason}
                          onChange={e => setExportForm({...exportForm, exportReason: e.target.value})}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-none py-2.5 px-3.5 text-xs font-semibold focus:outline-none focus:border-zinc-400 text-zinc-700"
                        >
                          <option value="Khoa / phòng mượn">Khoa / phòng mượn</option>
                          <option value="Hủy dụng cụ hư hỏng">Hủy dụng cụ hư hỏng</option>
                          <option value="Bảo dưỡng">Bảo dưỡng</option>
                          <option value="Thất thoát">Thất thoát</option>
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Xuất theo</label>
                        <select
                          value={exportForm.exportBy}
                          onChange={e => setExportForm({...exportForm, exportBy: e.target.value})}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-none py-2.5 px-3.5 text-xs font-semibold focus:outline-none focus:border-zinc-400 text-zinc-700"
                        >
                          <option value="Bộ dụng cụ">Bộ dụng cụ</option>
                          <option value="Dụng cụ lẻ">Dụng cụ lẻ</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Nơi xuất</label>
                        <select
                          value={exportForm.sourceDept}
                          onChange={e => setExportForm({...exportForm, sourceDept: e.target.value})}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-none py-2.5 px-3.5 text-xs font-semibold focus:outline-none focus:border-zinc-400 text-zinc-700"
                        >
                          <option value="Khu A">Khu A</option>
                          <option value="Khu B">Khu B</option>
                          <option value="Khu C">Khu C</option>
                          <option value="Kho lưu vô trùng CSSD">Kho lưu vô trùng CSSD</option>
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Khu vực xuất chi tiết</label>
                        <select
                          value={exportForm.exportZone}
                          onChange={e => setExportForm({...exportForm, exportZone: e.target.value})}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-none py-2.5 px-3.5 text-xs font-semibold focus:outline-none focus:border-zinc-400 text-zinc-700"
                        >
                          <option value="Khu Vô Trùng">Khu Vô Trùng</option>
                          <option value="Khu Lưu Trữ">Khu Lưu Trữ</option>
                          <option value="Kho CSSD">Kho CSSD</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Nơi nhận</label>
                        <select
                          value={exportForm.targetDept}
                          onChange={e => setExportForm({...exportForm, targetDept: e.target.value})}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-none py-2.5 px-3.5 text-xs font-semibold focus:outline-none focus:border-zinc-400 text-zinc-700"
                        >
                          <option value="KHOA GÂY MÊ - HỒI SỨC">KHOA GÂY MÊ - HỒI SỨC</option>
                          <option value="KHOA SƠ SINH">KHOA SƠ SINH</option>
                          <option value="CÔNG TY BẢO DƯỠNG ABC">CÔNG TY BẢO DƯỠNG ABC</option>
                          <option value="TRUNG TÂM HỖ TRỢ SINH SẢN">TRUNG TÂM HỖ TRỢ SINH SẢN</option>
                        </select>
                      </div>

                      <Input 
                        label="Người mượn / nhận bàn giao" 
                        value={exportForm.receiverName}
                        onChange={e => setExportForm({...exportForm, receiverName: e.target.value})}
                        required
                        placeholder="Nhập họ tên người nhận"
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Input 
                        label="Người lập phiếu xuất" 
                        value={exportForm.creatorName}
                        onChange={e => setExportForm({...exportForm, creatorName: e.target.value})}
                        required
                      />
                      <Input 
                        label="Mã phiếu yêu cầu liên quan (Nếu có)" 
                        value={exportForm.requestVoucherCode}
                        onChange={e => setExportForm({...exportForm, requestVoucherCode: e.target.value})}
                        placeholder="Ví dụ: YCM-3401"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Ghi chú nội dung</label>
                      <textarea
                        value={exportForm.notes}
                        onChange={e => setExportForm({...exportForm, notes: e.target.value})}
                        rows={2}
                        className="w-full bg-zinc-50 border border-zinc-200 rounded-none py-2.5 px-3.5 text-xs font-semibold focus:outline-none focus:border-zinc-400 text-zinc-700"
                        placeholder="Ghi chú thêm thông tin xuất kho..."
                      />
                    </div>

                    {/* Dynamic Items Panel */}
                    <div className="border border-zinc-150 rounded-none p-4 bg-zinc-50/50 space-y-3">
                      <div className="flex items-center justify-between border-b border-zinc-100 pb-2">
                        <span className="text-[10px] font-black text-zinc-500 uppercase tracking-wider">Danh mục dụng cụ xuất</span>
                        <button
                          type="button"
                          onClick={() => setExportForm({
                            ...exportForm,
                            items: [...exportForm.items, { itemId: instruments[0].id, itemName: instruments[0].name, quantity: 1, unit: 'Bộ' }]
                          })}
                          className="bg-tmmc-light/10 hover:bg-tmmc-light/15 text-tmmc-light font-bold text-[10px] uppercase tracking-wider px-3 py-1.5 rounded-none border-none cursor-pointer flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" /> Thêm dụng cụ
                        </button>
                      </div>

                      <div className="space-y-2 max-h-48 overflow-y-auto">
                        {exportForm.items.map((row, idx) => (
                          <div key={idx} className="flex gap-2 items-center">
                            <select
                              value={row.itemId}
                              onChange={e => {
                                const selected = instruments.find(ins => ins.id === e.target.value);
                                const newItems = [...exportForm.items];
                                newItems[idx] = {
                                  itemId: e.target.value,
                                  itemName: selected ? selected.name : '',
                                  quantity: row.quantity,
                                  unit: 'Bộ'
                                };
                                setExportForm({...exportForm, items: newItems});
                              }}
                              className="flex-1 bg-white border border-zinc-200 rounded-none py-2 px-3 text-xs font-semibold text-zinc-700"
                            >
                              {instruments.map(ins => (
                                <option key={ins.id} value={ins.id}>{ins.name} ({ins.code})</option>
                              ))}
                            </select>
                            <input
                              type="number"
                              min={1}
                              value={row.quantity}
                              onChange={e => {
                                const newItems = [...exportForm.items];
                                newItems[idx].quantity = parseInt(e.target.value) || 1;
                                setExportForm({...exportForm, items: newItems});
                              }}
                              className="w-20 bg-white border border-zinc-200 rounded-none py-2 px-3 text-xs font-semibold text-center text-zinc-700"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (exportForm.items.length === 1) {
                                  showToast('Phải có ít nhất một mặt hàng xuất trong phiếu', 'error');
                                  return;
                                }
                                setExportForm({
                                  ...exportForm,
                                  items: exportForm.items.filter((_, i) => i !== idx)
                                });
                              }}
                              className="text-rose-500 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 p-2 rounded-none border-none cursor-pointer shrink-0"
                            >
                              ✕
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-4 border-t border-zinc-100">
                      <Button variant="outline" type="button" onClick={() => {
                        setEditingVoucherId(null);
                        setActiveModal(null);
                      }}>Hủy bỏ</Button>
                      <Button variant="primary" type="submit">Xác nhận tạo phiếu</Button>
                    </div>
                  </form>
                )}

                {/* 6.2 Create/Edit Linen Export Voucher */}
                {(activeModal === 'create_export_linen' || activeModal === 'edit_export_linen') && (
                  <form onSubmit={activeModal === 'create_export_linen' ? handleCreateExportLinen : handleUpdateExportLinen} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Input 
                        label="Mã phiếu xuất đồ vải" 
                        value={exportForm.code}
                        onChange={e => setExportForm({...exportForm, code: e.target.value})}
                        required
                        placeholder="Mã phiếu (Ví dụ: 404825)"
                      />
                      <Input 
                        label="Ngày xuất" 
                        type="datetime-local"
                        value={exportForm.date.replace(' ', 'T')}
                        onChange={e => setExportForm({...exportForm, date: e.target.value.replace('T', ' ')})}
                        required
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Lý do xuất</label>
                        <select
                          value={exportForm.exportReason}
                          onChange={e => setExportForm({...exportForm, exportReason: e.target.value})}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-none py-2.5 px-3.5 text-xs font-semibold focus:outline-none focus:border-zinc-400 text-zinc-700"
                        >
                          <option value="Khoa / phòng mượn">Khoa / phòng mượn</option>
                          <option value="Hủy đồ vải hư hỏng">Hủy đồ vải hư hỏng</option>
                          <option value="Thất thoát">Thất thoát</option>
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Nơi xuất</label>
                        <select
                          value={exportForm.sourceDept}
                          onChange={e => setExportForm({...exportForm, sourceDept: e.target.value})}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-none py-2.5 px-3.5 text-xs font-semibold focus:outline-none focus:border-zinc-400 text-zinc-700"
                        >
                          <option value="Khu A">Khu A</option>
                          <option value="Khu B">Khu B</option>
                          <option value="Kho lưu vô trùng">Kho lưu vô trùng</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Khu vực xuất chi tiết</label>
                        <select
                          value={exportForm.exportZone}
                          onChange={e => setExportForm({...exportForm, exportZone: e.target.value})}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-none py-2.5 px-3.5 text-xs font-semibold focus:outline-none focus:border-zinc-400 text-zinc-700"
                        >
                          <option value="Khu Vô Trùng">Khu Vô Trùng</option>
                          <option value="Khu Lưu Trữ">Khu Lưu Trữ</option>
                          <option value="Kho CSSD">Kho CSSD</option>
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Nơi nhận</label>
                        <select
                          value={exportForm.targetDept}
                          onChange={e => setExportForm({...exportForm, targetDept: e.target.value})}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-none py-2.5 px-3.5 text-xs font-semibold focus:outline-none focus:border-zinc-400 text-zinc-700"
                        >
                          <option value="KHOA GÂY MÊ - HỒI SỨC">KHOA GÂY MÊ - HỒI SỨC</option>
                          <option value="KHOA SƠ SINH">KHOA SƠ SINH</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Input 
                        label="Người nhận đồ vải" 
                        value={exportForm.receiverName}
                        onChange={e => setExportForm({...exportForm, receiverName: e.target.value})}
                        required
                        placeholder="Nhập họ tên người nhận"
                      />
                      <Input 
                        label="Người lập phiếu xuất" 
                        value={exportForm.creatorName}
                        onChange={e => setExportForm({...exportForm, creatorName: e.target.value})}
                        required
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Input 
                        label="Mã phiếu trả đồ vải liên quan (Nếu có)" 
                        value={exportForm.requestVoucherCode}
                        onChange={e => setExportForm({...exportForm, requestVoucherCode: e.target.value})}
                        placeholder="Ví dụ: PT-5491"
                      />
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Ghi chú nội dung</label>
                        <textarea
                          value={exportForm.notes}
                          onChange={e => setExportForm({...exportForm, notes: e.target.value})}
                          rows={2}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-none py-2.5 px-3.5 text-xs font-semibold focus:outline-none focus:border-zinc-400 text-zinc-700"
                          placeholder="Ghi chú thêm thông tin xuất kho..."
                        />
                      </div>
                    </div>

                    {/* Dynamic Linen Items Panel */}
                    <div className="border border-zinc-150 rounded-none p-4 bg-zinc-50/50 space-y-3">
                      <div className="flex items-center justify-between border-b border-zinc-100 pb-2">
                        <span className="text-[10px] font-black text-zinc-500 uppercase tracking-wider">Danh mục đồ vải xuất</span>
                        <button
                          type="button"
                          onClick={() => setExportForm({
                            ...exportForm,
                            items: [...exportForm.items, { itemId: linen[0].id, itemName: linen[0].name, quantity: 5, unit: 'Cái' }]
                          })}
                          className="bg-teal-50 hover:bg-teal-100 text-teal-600 font-bold text-[10px] uppercase tracking-wider px-3 py-1.5 rounded-none border-none cursor-pointer flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" /> Thêm đồ vải
                        </button>
                      </div>

                      <div className="space-y-2 max-h-48 overflow-y-auto">
                        {exportForm.items.map((row, idx) => (
                          <div key={idx} className="flex gap-2 items-center">
                            <select
                              value={row.itemId}
                              onChange={e => {
                                const selected = linen.find(ln => ln.id === e.target.value);
                                const newItems = [...exportForm.items];
                                newItems[idx] = {
                                  itemId: e.target.value,
                                  itemName: selected ? selected.name : '',
                                  quantity: row.quantity,
                                  unit: 'Cái'
                                };
                                setExportForm({...exportForm, items: newItems});
                              }}
                              className="flex-1 bg-white border border-zinc-200 rounded-none py-2 px-3 text-xs font-semibold text-zinc-700"
                            >
                              {linen.map(ln => (
                                <option key={ln.id} value={ln.id}>{ln.name} ({ln.code})</option>
                              ))}
                            </select>
                            <input
                              type="number"
                              min={1}
                              value={row.quantity}
                              onChange={e => {
                                const newItems = [...exportForm.items];
                                newItems[idx].quantity = parseInt(e.target.value) || 1;
                                setExportForm({...exportForm, items: newItems});
                              }}
                              className="w-20 bg-white border border-zinc-200 rounded-none py-2 px-3 text-xs font-semibold text-center text-zinc-700"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (exportForm.items.length === 1) {
                                  showToast('Phải có ít nhất một mặt hàng xuất trong phiếu', 'error');
                                  return;
                                }
                                setExportForm({
                                  ...exportForm,
                                  items: exportForm.items.filter((_, i) => i !== idx)
                                });
                              }}
                              className="text-rose-500 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 p-2 rounded-none border-none cursor-pointer shrink-0"
                            >
                              ✕
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-4 border-t border-zinc-100">
                      <Button variant="outline" type="button" onClick={() => {
                        setEditingVoucherId(null);
                        setActiveModal(null);
                      }}>Hủy bỏ</Button>
                      <Button variant="primary" type="submit">Xác nhận tạo phiếu</Button>
                    </div>
                  </form>
                )}

                {/* 7. Update Instrument Import Status Modal */}
                {activeModal === 'view_import_status_instrument' && selectedVoucher && (
                  <div className="space-y-5">
                    <div className="bg-[#0f1d40] text-white p-5 rounded-none flex items-center justify-between shadow-sm">
                      <div>
                        <span className="text-[9px] font-black text-zinc-300 uppercase tracking-widest block">Chi tiết Trạng thái Chứng từ nhập dụng cụ</span>
                        <h4 className="text-sm font-black mt-0.5">{selectedVoucher.code}</h4>
                      </div>
                      <span className={cn(
                        "px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider",
                        selectedVoucher.status === 'completed' ? "bg-emerald-500 text-white" :
                        selectedVoucher.status === 'cancelled' ? "bg-rose-500 text-white" : "bg-tmmc-dark text-white"
                      )}>
                        {selectedVoucher.status === 'completed' ? 'Hoàn tất' :
                         selectedVoucher.status === 'cancelled' ? 'Đã hủy' : 'Chờ nhập'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-4 text-xs">
                      <div>
                        <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Ngày lập phiếu</span>
                        <span className="font-bold text-zinc-700">{selectedVoucher.date}</span>
                      </div>
                      <div>
                        <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Lý do nhập</span>
                        <span className="font-bold text-zinc-700">{selectedVoucher.importReason || 'Mua mới'}</span>
                      </div>
                      <div>
                        <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Nguồn nhập (Từ)</span>
                        <span className="font-bold text-zinc-700">{selectedVoucher.sourceDept}</span>
                      </div>
                      <div>
                        <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Nơi nhận (Đến)</span>
                        <span className="font-bold text-zinc-700">{selectedVoucher.targetDept}</span>
                      </div>
                      <div>
                        <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Khu vực nhận chi tiết</span>
                        <span className="font-bold text-zinc-700">{selectedVoucher.receivingZone || 'Khu Bản'}</span>
                      </div>
                      <div>
                        <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Người nhận bàn giao</span>
                        <span className="font-bold text-zinc-700">{selectedVoucher.receiverName || 'Lê Văn Gia - GIALV'}</span>
                      </div>
                    </div>

                    <div className="border border-zinc-150 rounded-none p-4 bg-zinc-50 space-y-2">
                      <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Danh mục dụng cụ y tế bàn giao</span>
                      <div className="divide-y divide-zinc-150 max-h-36 overflow-y-auto">
                        {selectedVoucher.items.map((it, idx) => (
                          <div key={idx} className="py-2 flex justify-between text-xs font-bold text-zinc-800">
                            <span>{it.itemName}</span>
                            <span className="text-tmmc-light">{it.quantity} {it.unit}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {selectedVoucher.notes && (
                      <div>
                        <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Ghi chú</span>
                        <p className="text-xs text-zinc-500 font-semibold mt-1">{selectedVoucher.notes}</p>
                      </div>
                    )}

                    <div className="flex items-center justify-between border-t border-zinc-150 pt-4 mt-2">
                      <span className="text-[11px] font-bold text-zinc-400">
                        Người lập: <span className="text-zinc-600 font-extrabold">{selectedVoucher.creatorName}</span>
                      </span>
                      <div className="flex gap-2">
                        <Button variant="outline" onClick={() => setActiveModal(null)}>Đóng lại</Button>
                        {selectedVoucher.status === 'pending' && (
                          <>
                            <button
                              onClick={() => {
                                if (!canEdit) {
                                  showToast('Bạn không có quyền xử lý phiếu này. (Yêu cầu quyền: cssd_workflow_edit)', 'error');
                                  return;
                                }
                                // Complete status & update instrument stock levels
                                setVouchers(prev => prev.map(v => {
                                  if (v.id === selectedVoucher.id) {
                                    return { ...v, status: 'completed' };
                                  }
                                  return v;
                                }));
                                setInstruments(prev => prev.map(inst => {
                                  const itemLog = selectedVoucher.items.find(mi => mi.itemId === inst.id);
                                  if (itemLog) {
                                    return {
                                      ...inst,
                                      totalImported: inst.totalImported + itemLog.quantity,
                                      availableStock: inst.availableStock + itemLog.quantity
                                    };
                                  }
                                  return inst;
                                }));
                                setActiveModal(null);
                                showToast(`Đã duyệt nhập kho phiếu dụng cụ ${selectedVoucher.code} thành công và tăng kho lượng tồn`, 'success');
                              }}
                              className="bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs py-2 px-4 rounded-none transition-colors border-none cursor-pointer shadow-sm uppercase tracking-wider"
                            >
                              Duyệt nhập kho
                            </button>
                            <button
                              onClick={() => {
                                if (!canEdit) {
                                  showToast('Bạn không có quyền hủy phiếu này. (Yêu cầu quyền: cssd_workflow_edit)', 'error');
                                  return;
                                }
                                setVouchers(prev => prev.map(v => {
                                  if (v.id === selectedVoucher.id) {
                                    return { ...v, status: 'cancelled' };
                                  }
                                  return v;
                                }));
                                setActiveModal(null);
                                showToast(`Đã hủy phiếu dụng cụ ${selectedVoucher.code}`, 'success');
                              }}
                              className="bg-rose-500 hover:bg-rose-600 text-white font-black text-xs py-2 px-4 rounded-none transition-colors border-none cursor-pointer shadow-sm uppercase tracking-wider"
                            >
                              Hủy phiếu
                            </button>
                          </>
                        )}
                        <Button variant="secondary" onClick={() => handlePrintVoucher(selectedVoucher)}>
                          <Printer className="w-4 h-4" /> In phiếu
                        </Button>
                      </div>
                    </div>
                  </div>
                )}

                {/* 8. Update Linen Import Status Modal (Matches Screenshot 6) */}
                {activeModal === 'view_import_status_linen' && selectedVoucher && (
                  <div className="space-y-5">
                    <div className="bg-[#0f2d2b] text-white p-5 rounded-none flex items-center justify-between shadow-sm">
                      <div>
                        <span className="text-[9px] font-black text-zinc-300 uppercase tracking-widest block">Chi tiết Trạng thái Chứng từ nhập đồ vải</span>
                        <h4 className="text-sm font-black mt-0.5">{selectedVoucher.code}</h4>
                      </div>
                      <span className={cn(
                        "px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider",
                        selectedVoucher.status === 'completed' ? "bg-emerald-500 text-white" :
                        selectedVoucher.status === 'cancelled' ? "bg-rose-500 text-white" : "bg-tmmc-dark text-white"
                      )}>
                        {selectedVoucher.status === 'completed' ? 'Hoàn tất' :
                         selectedVoucher.status === 'cancelled' ? 'Đã hủy' : 'Chờ nhập'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-4 text-xs">
                      <div>
                        <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Ngày lập phiếu</span>
                        <span className="font-bold text-zinc-700">{selectedVoucher.date}</span>
                      </div>
                      <div>
                        <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Lý do nhập</span>
                        <span className="font-bold text-teal-600 uppercase tracking-widest">{selectedVoucher.importReason || 'Khoa/Phòng gửi giặt'}</span>
                      </div>
                      <div>
                        <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Nguồn giao (Từ)</span>
                        <span className="font-bold text-zinc-700">{selectedVoucher.sourceDept}</span>
                      </div>
                      <div>
                        <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Kho nhận (Đến)</span>
                        <span className="font-bold text-zinc-700">{selectedVoucher.targetDept}</span>
                      </div>
                      <div>
                        <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Khu vực nhận chi tiết</span>
                        <span className="font-bold text-zinc-700">{selectedVoucher.receivingZone || 'Kho bẩn phòng giặt'}</span>
                      </div>
                      <div>
                        <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Người nhận bàn giao</span>
                        <span className="font-bold text-zinc-700">{selectedVoucher.receiverName || 'Lê Văn Gia - GIALV'}</span>
                      </div>
                    </div>

                    <div className="border border-zinc-150 rounded-none p-4 bg-zinc-50 space-y-2">
                      <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Danh mục đồ vải bàn giao</span>
                      <div className="divide-y divide-zinc-150 max-h-36 overflow-y-auto">
                        {selectedVoucher.items.map((it, idx) => (
                          <div key={idx} className="py-2 flex justify-between text-xs font-bold text-zinc-800">
                            <span>{it.itemName}</span>
                            <span className="text-teal-600">{it.quantity} {it.unit}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {selectedVoucher.notes && (
                      <div>
                        <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Ghi chú</span>
                        <p className="text-xs text-zinc-500 font-semibold mt-1">{selectedVoucher.notes}</p>
                      </div>
                    )}

                    <div className="flex flex-col gap-3 border-t border-zinc-150 pt-4 mt-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-zinc-400">
                          Người lập: <span className="text-zinc-600 font-extrabold">{selectedVoucher.creatorName}</span>
                        </span>
                        <Button variant="outline" onClick={() => setActiveModal(null)}>Đóng lại</Button>
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-2 bg-zinc-50 p-3.5 rounded-none border border-zinc-150">
                        {selectedVoucher.status === 'pending' && (
                          <>
                            {selectedVoucher.importReason === 'Khoa/Phòng gửi giặt' && (
                              <button
                                onClick={() => {
                                  if (!canEdit) {
                                    showToast('Bạn không có quyền xử lý quy trình liên kết. (Yêu cầu quyền: cssd_workflow_edit)', 'error');
                                    return;
                                  }
                                  // Workflow: Nhập, xử lý & xuất (Completes import, creates processing voucher, creates export voucher)
                                  const updatedVouchers = vouchers.map(v => {
                                    if (v.id === selectedVoucher.id) {
                                      return { ...v, status: 'completed', receiverName: profile?.displayName || 'Lê Văn Gia - GIALV' };
                                    }
                                    return v;
                                  });

                                  // Create processing voucher
                                  const pxlCode = `PXL-${Math.floor(1000 + Math.random() * 9000)}`;
                                  const pxlVoucher = {
                                    id: `v_pxl_quick_${Date.now()}`,
                                    code: pxlCode,
                                    date: format(new Date(), 'yyyy-MM-dd HH:mm'),
                                    voucherType: 'process',
                                    sourceDept: 'Phòng giặt sấy CSSD',
                                    targetDept: 'Phòng giặt sấy CSSD',
                                    items: selectedVoucher.items.map(it => ({ ...it })),
                                    creatorName: profile?.displayName || 'Lê Văn Gia - GIALV',
                                    status: 'processing',
                                    notes: `Được tạo tự động từ quy trình Khoa/Phòng gửi giặt của phiếu nhập ${selectedVoucher.code}.`,
                                    machineName: 'Máy giặt công nghiệp Electrolux 02',
                                    method: 'Giặt sấy nhiệt độ cao & Khử khuẩn hóa chất'
                                  };

                                  // Create export voucher
                                  const pxCode = `PX-${Math.floor(1000 + Math.random() * 9000)}`;
                                  const pxVoucher = {
                                    id: `v_px_quick_${Date.now()}`,
                                    code: pxCode,
                                    date: format(new Date(), 'yyyy-MM-dd HH:mm'),
                                    voucherType: 'export',
                                    sourceDept: 'Kho lưu đồ vải sạch CSSD',
                                    targetDept: selectedVoucher.sourceDept, // Send back to original dept
                                    items: selectedVoucher.items.map(it => ({ ...it })),
                                    creatorName: profile?.displayName || 'Lê Văn Gia - GIALV',
                                    status: 'pending',
                                    notes: `Được xuất tự động trả lại cho khoa từ phiếu nhập ${selectedVoucher.code} sau giặt sấy.`
                                  };

                                  // Update linen stock values (Dirty increased, but immediately processed to washing)
                                  setLinen(prev => prev.map(ln => {
                                    const itemLog = selectedVoucher.items.find(mi => mi.itemId === ln.id);
                                    if (itemLog) {
                                      return {
                                        ...ln,
                                        dirtyQty: ln.dirtyQty + itemLog.quantity,
                                        inWashing: ln.inWashing + itemLog.quantity
                                      };
                                    }
                                    return ln;
                                  }));

                                  setVouchers([...updatedVouchers, pxlVoucher, pxVoucher]);
                                  setActiveModal(null);
                                  showToast(`Quy trình liên kết đồ vải hoàn tất! Đã duyệt nhập ${selectedVoucher.code}, lập phiếu xử lý ${pxlCode} & phiếu xuất trả ${pxCode}`, 'success');
                                }}
                                className="bg-amber-600 hover:bg-amber-700 text-white font-black text-xs py-2.5 px-4 rounded-none transition-colors border-none cursor-pointer shadow-sm uppercase tracking-wider flex items-center gap-1"
                                title="Nhập kho bẩn, tạo nhanh phiếu xử lý và phiếu xuất hoàn trả đồ vải"
                              >
                                <CheckCircle className="w-4 h-4" /> Nhập, xử lý & xuất
                              </button>
                            )}
                            <button
                              onClick={() => {
                                if (!canEdit) {
                                  showToast('Bạn không có quyền duyệt nhập kho phiếu này. (Yêu cầu quyền: cssd_workflow_edit)', 'error');
                                  return;
                                }
                                setVouchers(prev => prev.map(v => {
                                  if (v.id === selectedVoucher.id) {
                                    return { ...v, status: 'completed' };
                                  }
                                  return v;
                                }));
                                setLinen(prev => prev.map(ln => {
                                  const itemLog = selectedVoucher.items.find(mi => mi.itemId === ln.id);
                                  if (itemLog) {
                                    return {
                                      ...ln,
                                      dirtyQty: ln.dirtyQty + itemLog.quantity
                                    };
                                  }
                                  return ln;
                                }));
                                setActiveModal(null);
                                showToast(`Đã duyệt nhập kho phiếu đồ vải ${selectedVoucher.code} thành công và tăng kho lượng bẩn`, 'success');
                              }}
                              className="bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs py-2 px-3.5 rounded-none transition-colors border-none cursor-pointer shadow-sm uppercase tracking-wider"
                            >
                              Nhập kho
                            </button>
                            <button
                              onClick={() => {
                                if (!canEdit) {
                                  showToast('Bạn không có quyền hủy phiếu này. (Yêu cầu quyền: cssd_workflow_edit)', 'error');
                                  return;
                                }
                                setVouchers(prev => prev.map(v => {
                                  if (v.id === selectedVoucher.id) {
                                    return { ...v, status: 'cancelled' };
                                  }
                                  return v;
                                }));
                                setActiveModal(null);
                                showToast(`Đã hủy phiếu đồ vải ${selectedVoucher.code}`, 'success');
                              }}
                              className="bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs py-2 px-3.5 rounded-none transition-colors border-none cursor-pointer shadow-sm uppercase tracking-wider"
                            >
                              Hủy phiếu
                            </button>
                          </>
                        )}
                        <Button variant="secondary" onClick={() => handlePrintVoucher(selectedVoucher)}>
                          <Printer className="w-4 h-4" /> In phiếu
                        </Button>
                      </div>
                    </div>
                  </div>
                )}

                {/* 9. Update Instrument Export Status Modal */}
                {activeModal === 'view_export_status_instrument' && selectedVoucher && (
                  <div className="space-y-5">
                    <div className="bg-[#1e152a] text-white p-5 rounded-none flex items-center justify-between shadow-sm">
                      <div>
                        <span className="text-[9px] font-black text-zinc-300 uppercase tracking-widest block">Chi tiết Trạng thái Chứng từ xuất dụng cụ</span>
                        <h4 className="text-sm font-black mt-0.5">{selectedVoucher.code}</h4>
                      </div>
                      <span className={cn(
                        "px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider",
                        selectedVoucher.status === 'completed' ? "bg-emerald-500 text-white" :
                        selectedVoucher.status === 'cancelled' ? "bg-rose-500 text-white" : "bg-tmmc-dark text-white"
                      )}>
                        {selectedVoucher.status === 'completed' ? 'Hoàn tất' :
                         selectedVoucher.status === 'cancelled' ? 'Đã hủy' : 'Chờ duyệt'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-4 text-xs">
                      <div>
                        <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Ngày xuất phiếu</span>
                        <span className="font-bold text-zinc-700">{selectedVoucher.date}</span>
                      </div>
                      <div>
                        <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Lý do xuất</span>
                        <span className="font-bold text-tmmc-light uppercase tracking-widest">{selectedVoucher.exportReason || 'Khoa / phòng mượn'}</span>
                      </div>
                      <div>
                        <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Xuất theo</span>
                        <span className="font-bold text-zinc-700">{selectedVoucher.exportBy || 'Bộ dụng cụ'}</span>
                      </div>
                      <div>
                        <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Nơi xuất (Từ)</span>
                        <span className="font-bold text-zinc-700">{selectedVoucher.sourceDept}</span>
                      </div>
                      <div>
                        <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Khu vực xuất chi tiết</span>
                        <span className="font-bold text-zinc-700">{selectedVoucher.exportZone || 'Khu Vô Trùng'}</span>
                      </div>
                      <div>
                        <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Nơi nhận (Đến)</span>
                        <span className="font-bold text-zinc-700">{selectedVoucher.targetDept}</span>
                      </div>
                      <div>
                        <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Người nhận bàn giao</span>
                        <span className="font-bold text-zinc-700">{selectedVoucher.receiverName}</span>
                      </div>
                    </div>

                    <div className="border border-zinc-150 rounded-none p-4 bg-zinc-50 space-y-2">
                      <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Danh mục dụng cụ xuất kho</span>
                      <div className="divide-y divide-zinc-150 max-h-36 overflow-y-auto">
                        {selectedVoucher.items.map((it, idx) => (
                          <div key={idx} className="py-2 flex justify-between text-xs font-bold text-zinc-800">
                            <span>{it.itemName}</span>
                            <span className="text-tmmc-light">{it.quantity} {it.unit}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {selectedVoucher.notes && (
                      <div>
                        <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Ghi chú</span>
                        <p className="text-xs text-zinc-500 font-semibold mt-1">{selectedVoucher.notes}</p>
                      </div>
                    )}

                    <div className="flex items-center justify-between border-t border-zinc-150 pt-4 mt-2">
                      <span className="text-[11px] font-bold text-zinc-400">
                        Người lập: <span className="text-zinc-600 font-extrabold">{selectedVoucher.creatorName}</span>
                      </span>
                      <div className="flex gap-2">
                        <Button variant="outline" onClick={() => setActiveModal(null)}>Đóng lại</Button>
                        {selectedVoucher.status === 'pending' && (
                          <>
                            <button
                              onClick={() => {
                                if (!canEdit) {
                                  showToast('Bạn không có quyền xử lý phiếu này. (Yêu cầu quyền: cssd_workflow_edit)', 'error');
                                  return;
                                }
                                handleApproveExport(selectedVoucher.id);
                                setActiveModal(null);
                              }}
                              className="bg-tmmc-dark hover:bg-tmmc-dark text-white font-black text-xs py-2 px-4 rounded-none transition-colors border-none cursor-pointer shadow-sm uppercase tracking-wider"
                            >
                              Duyệt xuất kho
                            </button>
                            <button
                              onClick={() => {
                                if (!canEdit) {
                                  showToast('Bạn không có quyền hủy phiếu này. (Yêu cầu quyền: cssd_workflow_edit)', 'error');
                                  return;
                                }
                                setVouchers(prev => prev.map(v => {
                                  if (v.id === selectedVoucher.id) {
                                    return { ...v, status: 'cancelled' };
                                  }
                                  return v;
                                }));
                                setActiveModal(null);
                                showToast(`Đã hủy phiếu xuất dụng cụ ${selectedVoucher.code}`, 'success');
                              }}
                              className="bg-rose-500 hover:bg-rose-600 text-white font-black text-xs py-2 px-4 rounded-none transition-colors border-none cursor-pointer shadow-sm uppercase tracking-wider"
                            >
                              Hủy phiếu
                            </button>
                          </>
                        )}
                        <Button variant="secondary" onClick={() => handlePrintVoucher(selectedVoucher)}>
                          <Printer className="w-4 h-4" /> In phiếu
                        </Button>
                      </div>
                    </div>
                  </div>
                )}

                {/* 10. Update Linen Export Status Modal */}
                {activeModal === 'view_export_status_linen' && selectedVoucher && (
                  <div className="space-y-5">
                    <div className="bg-[#122822] text-white p-5 rounded-none flex items-center justify-between shadow-sm">
                      <div>
                        <span className="text-[9px] font-black text-zinc-300 uppercase tracking-widest block">Chi tiết Trạng thái Chứng từ xuất đồ vải</span>
                        <h4 className="text-sm font-black mt-0.5">{selectedVoucher.code}</h4>
                      </div>
                      <span className={cn(
                        "px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider",
                        selectedVoucher.status === 'completed' ? "bg-emerald-500 text-white" :
                        selectedVoucher.status === 'cancelled' ? "bg-rose-500 text-white" : "bg-tmmc-dark text-white"
                      )}>
                        {selectedVoucher.status === 'completed' ? 'Hoàn tất' :
                         selectedVoucher.status === 'cancelled' ? 'Đã hủy' : 'Chờ duyệt'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-4 text-xs">
                      <div>
                        <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Ngày xuất phiếu</span>
                        <span className="font-bold text-zinc-700">{selectedVoucher.date}</span>
                      </div>
                      <div>
                        <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Lý do xuất</span>
                        <span className="font-bold text-teal-600 uppercase tracking-widest">{selectedVoucher.exportReason || 'Khoa / phòng mượn'}</span>
                      </div>
                      <div>
                        <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Nơi xuất (Từ)</span>
                        <span className="font-bold text-zinc-700">{selectedVoucher.sourceDept}</span>
                      </div>
                      <div>
                        <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Khu vực xuất chi tiết</span>
                        <span className="font-bold text-zinc-700">{selectedVoucher.exportZone || 'Khu Vô Trùng'}</span>
                      </div>
                      <div>
                        <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Nơi nhận (Đến)</span>
                        <span className="font-bold text-zinc-700">{selectedVoucher.targetDept}</span>
                      </div>
                      <div>
                        <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Người nhận bàn giao</span>
                        <span className="font-bold text-zinc-700">{selectedVoucher.receiverName}</span>
                      </div>
                    </div>

                    <div className="border border-zinc-150 rounded-none p-4 bg-zinc-50 space-y-2">
                      <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Danh mục đồ vải xuất kho</span>
                      <div className="divide-y divide-zinc-150 max-h-36 overflow-y-auto">
                        {selectedVoucher.items.map((it, idx) => (
                          <div key={idx} className="py-2 flex justify-between text-xs font-bold text-zinc-800">
                            <span>{it.itemName}</span>
                            <span className="text-teal-600">{it.quantity} {it.unit}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {selectedVoucher.notes && (
                      <div>
                        <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Ghi chú</span>
                        <p className="text-xs text-zinc-500 font-semibold mt-1">{selectedVoucher.notes}</p>
                      </div>
                    )}

                    <div className="flex items-center justify-between border-t border-zinc-150 pt-4 mt-2">
                      <span className="text-[11px] font-bold text-zinc-400">
                        Người lập: <span className="text-zinc-600 font-extrabold">{selectedVoucher.creatorName}</span>
                      </span>
                      <div className="flex gap-2">
                        <Button variant="outline" onClick={() => setActiveModal(null)}>Đóng lại</Button>
                        {selectedVoucher.status === 'pending' && (
                          <>
                            <button
                              onClick={() => {
                                if (!canEdit) {
                                  showToast('Bạn không có quyền xử lý phiếu này. (Yêu cầu quyền: cssd_workflow_edit)', 'error');
                                  return;
                                }
                                handleApproveExport(selectedVoucher.id);
                                setActiveModal(null);
                              }}
                              className="bg-teal-600 hover:bg-teal-700 text-white font-black text-xs py-2 px-4 rounded-none transition-colors border-none cursor-pointer shadow-sm uppercase tracking-wider"
                            >
                              Duyệt xuất kho
                            </button>
                            <button
                              onClick={() => {
                                if (!canEdit) {
                                  showToast('Bạn không có quyền hủy phiếu này. (Yêu cầu quyền: cssd_workflow_edit)', 'error');
                                  return;
                                }
                                setVouchers(prev => prev.map(v => {
                                  if (v.id === selectedVoucher.id) {
                                    return { ...v, status: 'cancelled' };
                                  }
                                  return v;
                                }));
                                setActiveModal(null);
                                showToast(`Đã hủy phiếu xuất đồ vải ${selectedVoucher.code}`, 'success');
                              }}
                              className="bg-rose-50 hover:bg-rose-600 text-white font-black text-xs py-2 px-4 rounded-none transition-colors border-none cursor-pointer shadow-sm uppercase tracking-wider"
                            >
                              Hủy phiếu
                            </button>
                          </>
                        )}
                        <Button variant="secondary" onClick={() => handlePrintVoucher(selectedVoucher)}>
                          <Printer className="w-4 h-4" /> In phiếu
                        </Button>
                      </div>
                    </div>
                  </div>
                )}

              </div>

            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
};
