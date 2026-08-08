import * as XLSX from 'xlsx';
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Monitor, 
  Plus, 
  Search, 
  Filter, 
  Laptop, 
  Printer, 
  Network, 
  MoreHorizontal,
  User,
  Calendar,
  Tag,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Settings,
  ArrowUpRight,
  ClipboardList,
  Layers,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  FolderTree,
  Edit,
  Trash2,
  FileText,
  History,
  Download,
  Upload,
  BarChart3,
  RotateCcw,
  MoveRight,
  FileSpreadsheet,
  X,
  Home,
  Building2,
  RefreshCw,
  Zap,
  MapPin,
  ShieldCheck,
  LayoutGrid,
  Table,
  Eye
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  collection, 
  onSnapshot, 
  addDoc, 
  updateDoc, 
  deleteDoc,
  doc, 
  serverTimestamp, 
  query,
  orderBy
} from 'firebase/firestore';
import { db, handleDbError as handleFirestoreError } from '../lib/db';
import { Asset, AssetStatus, AssetCategory, PresetAsset, UserProfile, Department, OperationType } from '../types';
import { Card, Badge, Button, Input, Modal, Select, Textarea, ConfirmModal, SearchableSelect } from './UI';
import { AuditModal } from './AuditModal';
import { useToast } from './Toast';
import { cn, getTreeSortedDepartments, generateSystemCode } from '../lib/utils';
import { format } from 'date-fns';
import { LOGO_BASE64 } from '../lib/logo';

// ... (rest of imports)

interface AssetManagementProps {
  users: UserProfile[];
  departments: Department[];
  currentUser: UserProfile;
}

interface DebouncedSearchInputProps {
  placeholder: string;
  value: string;
  onChange: (val: string) => void;
  className?: string;
  icon?: React.ReactNode;
  containerClassName?: string;
}

const DebouncedSearchInput: React.FC<DebouncedSearchInputProps> = ({
  placeholder,
  value,
  onChange,
  className,
  icon,
  containerClassName = "relative flex-1"
}) => {
  const [localVal, setLocalVal] = useState(value);

  useEffect(() => {
    setLocalVal(value);
  }, [value]);

  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });

  useEffect(() => {
    const handler = setTimeout(() => {
      if (localVal !== value) {
        onChangeRef.current(localVal);
      }
    }, 200);
    return () => clearTimeout(handler);
  }, [localVal, value]);

  return (
    <div className={containerClassName}>
      {icon}
      <input
        type="text"
        placeholder={placeholder}
        className={className}
        value={localVal}
        onChange={(e) => setLocalVal(e.target.value)}
      />
    </div>
  );
};

interface AddAssetModalContentProps {
  assets: Asset[];
  assetCategories: any[];
  departments: any[];
  users: any[];
  currentUser: any;
  presetAssets: any[];
  sortedUnits: any[];
  onSave: (importMode: 'single' | 'batch', newAsset: any, batchImportAssets: any[]) => Promise<void>;
  onCancel: () => void;
  getDescendantCategoryIds: (catId: string) => string[];
  getFullCategoryPath: (categoryId: string) => string;
}

const AddAssetModalContent: React.FC<AddAssetModalContentProps> = ({
  assets,
  assetCategories,
  departments,
  users,
  currentUser,
  presetAssets,
  sortedUnits,
  onSave,
  onCancel,
  getDescendantCategoryIds,
  getFullCategoryPath
}) => {
  const [importMode, setImportMode] = useState<'single' | 'batch'>('single');
  const [newAsset, setNewAsset] = useState({
    name: '',
    type: 'hardware',
    serialNumber: '',
    categoryId: '',
    status: 'available',
    departmentId: '',
    notes: '',
    purchaseDate: format(new Date(), 'yyyy-MM-dd'),
    content: '',
    voucherDate: format(new Date(), 'yyyy-MM-dd'),
    voucherId: '',
    inventoryId: '',
    quantity: 1,
    unit: 'Cái',
    prNumber: '',
    poNumber: '',
    documentUrl: ''
  });

  const [batchImportAssets, setBatchImportAssets] = useState<any[]>([
    { name: '', categoryId: '', serialNumber: '', inventoryId: generateSystemCode('MKK'), quantity: 1, unit: 'Cái', status: 'available', notes: '', isCustom: false, departmentId: '', userId: '' }
  ]);

  const [newAssetIsCustom, setNewAssetIsCustom] = useState(false);
  const [showQuickAddCategory, setShowQuickAddCategory] = useState(false);
  const [showBatchQuickAddCategory, setShowBatchQuickAddCategory] = useState(false);
  const [quickCategoryName, setQuickCategoryName] = useState('');
  const [quickCategoryParentId, setQuickCategoryParentId] = useState('');

  const isNewAssetSNDuplicate = useMemo(() => {
    if (!newAsset.serialNumber || newAsset.serialNumber.trim() === '') return false;
    const sn = newAsset.serialNumber.trim().toLowerCase();
    if (sn === 'n/a' || sn === 'chưa rõ') return false;
    return assets.some(a => !a.isLiquidated && a.serialNumber && a.serialNumber.trim().toLowerCase() === sn);
  }, [newAsset.serialNumber, assets]);

  const handleQuickCreateCategory = async (isBatch: boolean = false) => {
    if (!quickCategoryName.trim()) {
      alert('Vui lòng nhập tên danh mục');
      return;
    }
    try {
      const docRef = await addDoc(collection(db, 'assetCategories'), {
        name: quickCategoryName.trim(),
        parentId: quickCategoryParentId || null,
        createdAt: serverTimestamp()
      });
      if (isBatch) {
        setShowBatchQuickAddCategory(false);
      } else {
        setNewAsset(prev => ({ ...prev, categoryId: docRef.id }));
        setShowQuickAddCategory(false);
      }
      setQuickCategoryName('');
      setQuickCategoryParentId('');
    } catch (err) {
      console.error('Error creating category:', err);
    }
  };

  const addBatchImportRow = () => {
    setBatchImportAssets(prev => [
      ...prev,
      { name: '', categoryId: '', serialNumber: '', inventoryId: generateSystemCode('MKK'), quantity: 1, unit: 'Cái', status: 'available', notes: '', isCustom: false, departmentId: '', userId: '' }
    ]);
  };

  const updateBatchImportRow = (idx: number, key: string, val: any) => {
    setBatchImportAssets(prev => prev.map((row, i) => i === idx ? { ...row, [key]: val } : row));
  };

  const removeBatchImportRow = (idx: number) => {
    setBatchImportAssets(prev => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(importMode, newAsset, batchImportAssets);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex border-b border-zinc-150">
        <button
          type="button"
          className={cn(
            "flex-1 py-3 text-xs font-black uppercase tracking-wider border-b-2 transition-all",
            importMode === 'single' ? "border-tmmc-dark text-tmmc-light" : "border-transparent text-zinc-400 hover:text-zinc-650"
          )}
          onClick={() => setImportMode('single')}
        >
          Nhập đơn lẻ (1 Tài sản)
        </button>
        <button
          type="button"
          className={cn(
            "flex-1 py-3 text-xs font-black uppercase tracking-wider border-b-2 transition-all",
            importMode === 'batch' ? "border-tmmc-dark text-tmmc-light" : "border-transparent text-zinc-400 hover:text-zinc-650"
          )}
          onClick={() => setImportMode('batch')}
        >
          Nhập hàng loạt (Nhiều tài sản / Theo lô)
        </button>
      </div>

      <div className="bg-tmmc-light/5 p-4 rounded-none border border-tmmc-light/10">
        <h4 className="text-[10px] font-black text-tmmc-light uppercase tracking-[0.2em] mb-4">I. THÔNG TIN PHIẾU NHẬP</h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Input 
            label="Nội dung nhập" 
            placeholder="VD: Nhập lô máy tính mới..." 
            value={newAsset.content}
            onChange={e => setNewAsset({...newAsset, content: e.target.value})}
          />
          <Input 
            type="date"
            label="Ngày lập phiếu" 
            value={newAsset.voucherDate}
            onChange={e => setNewAsset({...newAsset, voucherDate: e.target.value})}
          />
          <Input 
            label="Mã phiếu" 
            placeholder="VD: PN-001..." 
            value={newAsset.voucherId}
            onChange={e => setNewAsset({...newAsset, voucherId: e.target.value})}
          />
        </div>
      </div>

      {importMode === 'batch' ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-[10px] font-black text-zinc-400 uppercase tracking-[0.2em]">II. DANH SÁCH THIẾT BI NHẬP LÔ</h4>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowBatchQuickAddCategory(!showBatchQuickAddCategory)}
                className="h-8 px-3 rounded-none text-[9px] font-black uppercase tracking-wider text-rose-600 border-rose-200 hover:bg-rose-50 flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Thêm nhanh danh mục
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={addBatchImportRow}
                className="h-8 px-3 rounded-none text-[9px] font-black uppercase tracking-wider text-tmmc-light border-blue-250 hover:bg-tmmc-light/10 flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Thêm thiết bị
              </Button>
            </div>
          </div>

          {showBatchQuickAddCategory && (
            <div className="bg-rose-50/40 p-4 rounded-none border border-rose-100 flex flex-col gap-2.5 animate-in fade-in duration-205">
              <h5 className="text-[9px] font-black text-rose-600 uppercase tracking-widest">Tạo nhanh danh mục phục vụ nhập lô</h5>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Tên danh mục mới..."
                  value={quickCategoryName}
                  onChange={(e) => setQuickCategoryName(e.target.value)}
                  className="w-full bg-white border border-rose-200 rounded-none px-2.5 py-1.5 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-rose-500/15"
                  required
                />
                <select
                  value={quickCategoryParentId}
                  onChange={(e) => setQuickCategoryParentId(e.target.value)}
                  className="w-full bg-white border border-rose-200 rounded-none px-2.5 py-1.5 text-xs font-bold focus:outline-none"
                >
                  <option value="">Không có cha (Danh mục gốc)</option>
                  {assetCategories
                    .sort((a,b) => a.name.localeCompare(b.name, 'vi', { numeric: true, sensitivity: 'base' }))
                    .map(c => (
                      <option key={c.id} value={c.id}>{getFullCategoryPath(c.id)}</option>
                    ))}
                </select>
              </div>
              <div className="flex justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowBatchQuickAddCategory(false);
                    setQuickCategoryName('');
                    setQuickCategoryParentId('');
                  }}
                  className="bg-zinc-100 hover:bg-zinc-200 text-[10px] font-black uppercase px-2.5 py-1 rounded-none"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickCreateCategory(true)}
                  className="bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-black uppercase px-2.5 py-1 rounded-none"
                >
                  Tạo & Cập nhật danh sách
                </button>
              </div>
            </div>
          )}

          <div className="overflow-x-auto rounded-none border border-zinc-100 bg-zinc-50/50 p-2 max-h-[350px] overflow-y-auto">
            <table className="w-full text-left border-collapse min-w-[1100px]">
              <thead>
                <tr className="border-b border-zinc-200">
                  <th className="p-2 text-[9px] font-black text-zinc-400 uppercase w-48">Tên thiết bị *</th>
                  <th className="p-2 text-[9px] font-black text-zinc-400 uppercase min-w-[130px]">Danh mục *</th>
                  <th className="p-2 text-[9px] font-black text-zinc-400 uppercase w-24">Serial</th>
                  <th className="p-2 text-[9px] font-black text-zinc-400 uppercase w-12 text-center">SL</th>
                  <th className="p-2 text-[9px] font-black text-zinc-400 uppercase w-12 text-center">ĐVT</th>
                  <th className="p-2 text-[9px] font-black text-zinc-400 uppercase w-24">Mã kiểm kê</th>
                  <th className="p-2 text-[9px] font-black text-zinc-400 uppercase min-w-[160px]">Bàn giao Khoa/Phòng</th>
                  <th className="p-2 text-[9px] font-black text-zinc-400 uppercase min-w-[140px]">Người sử dụng</th>
                  <th className="p-2 text-[9px] font-black text-zinc-400 uppercase min-w-[100px]">Ghi chú</th>
                  <th className="p-2 text-[9px] font-black text-zinc-400 uppercase text-center w-10">Xóa</th>
                </tr>
              </thead>
              <tbody>
                {batchImportAssets.map((row, idx) => (
                  <tr key={idx} className="border-b border-zinc-100 last:border-none">
                    <td className="p-1">
                      <input
                        type="text"
                        required
                        placeholder="Nhập tên hoặc chọn mẫu..."
                        list={`presets-${idx}`}
                        value={row.name || ''}
                        onChange={e => {
                          const val = e.target.value;
                          updateBatchImportRow(idx, 'name', val);
                          const matched = presetAssets.find(p => p.name.toLowerCase().trim() === val.toLowerCase().trim());
                          if (matched) {
                            updateBatchImportRow(idx, 'categoryId', matched.categoryId);
                            updateBatchImportRow(idx, 'unit', matched.unit || 'Cái');
                          }
                        }}
                        className="w-full bg-white border border-zinc-200 rounded px-2 py-1 text-[11px] font-bold focus:outline-none focus:ring-1 focus:ring-tmmc-light"
                      />
                      <datalist id={`presets-${idx}`}>
                        {(() => {
                          let list = presetAssets;
                          if (row.categoryId) {
                            const descIds = getDescendantCategoryIds(row.categoryId);
                            list = presetAssets.filter(p => descIds.includes(p.categoryId));
                          }
                          return list
                            .sort((a,b) => a.name.localeCompare(b.name, 'vi'))
                            .map(p => (
                              <option key={p.id} value={p.name}>
                                {p.name}
                              </option>
                            ));
                        })()}
                      </datalist>
                    </td>
                    <td className="p-1 min-w-[200px]">
                      <SearchableSelect
                        placeholder="-- Chọn danh mục --"
                        options={assetCategories
                          .sort((a,b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
                          .map(c => ({ label: getFullCategoryPath(c.id), value: c.id }))}
                        value={row.categoryId}
                        onChange={val => updateBatchImportRow(idx, 'categoryId', val)}
                        inputClassName="!py-1 !px-1.5 !h-8 !text-[11px] font-bold"
                      />
                    </td>
                    <td className="p-1">
                      <input
                        type="text"
                        placeholder="S/N"
                        value={row.serialNumber}
                        onChange={e => updateBatchImportRow(idx, 'serialNumber', e.target.value)}
                        className="w-full bg-white border border-zinc-200 rounded px-2 py-1 text-[11px] font-bold focus:outline-none"
                      />
                    </td>
                    <td className="p-1">
                      <input
                        type="number"
                        required
                        min={1}
                        value={row.quantity}
                        onChange={e => updateBatchImportRow(idx, 'quantity', parseInt(e.target.value) || 0)}
                        className="w-full bg-white border border-zinc-200 rounded px-2 py-1 text-[11px] font-black text-center focus:outline-none"
                      />
                    </td>
                    <td className="p-1">
                      <input
                        type="text"
                        value={row.unit}
                        onChange={e => updateBatchImportRow(idx, 'unit', e.target.value)}
                        className="w-full bg-white border border-zinc-200 rounded px-2 py-1 text-[11px] font-bold text-center focus:outline-none"
                      />
                    </td>
                    <td className="p-1">
                      <input
                        type="text"
                        placeholder="Mã kiểm kê"
                        value={row.inventoryId}
                        onChange={e => updateBatchImportRow(idx, 'inventoryId', e.target.value)}
                        className="w-full bg-white border border-zinc-200 rounded px-2 py-1 text-[11px] font-bold focus:outline-none"
                      />
                    </td>
                    <td className="p-1">
                      <select
                        value={row.departmentId || ''}
                        onChange={e => {
                          const deptId = e.target.value;
                          updateBatchImportRow(idx, 'departmentId', deptId);
                          updateBatchImportRow(idx, 'userId', '');
                        }}
                        className="w-full bg-white border border-zinc-200 rounded px-1.5 py-1 text-[11px] font-semibold focus:outline-none focus:ring-1 focus:ring-tmmc-light"
                      >
                        <option value="">📥 Đưa vào Kho tổng (Mặc định)</option>
                        {sortedUnits.map(d => (
                          <option key={d.id} value={d.id}>{d.fullPath}</option>
                        ))}
                      </select>
                    </td>
                    <td className="p-1">
                      <select
                        value={row.userId || ''}
                        onChange={e => updateBatchImportRow(idx, 'userId', e.target.value)}
                        className="w-full bg-white border border-zinc-200 rounded px-1.5 py-1 text-[11px] font-semibold focus:outline-none focus:ring-1 focus:ring-tmmc-light"
                      >
                        <option value="">👤 Không có (Mặc định)</option>
                        {(row.departmentId 
                          ? users.filter(u => u.departmentId === row.departmentId) 
                          : users
                        ).map(u => (
                          <option key={u.uid} value={u.uid}>{u.displayName}</option>
                        ))}
                      </select>
                    </td>
                    <td className="p-1">
                      <input
                        type="text"
                        placeholder="..."
                        value={row.notes}
                        onChange={e => updateBatchImportRow(idx, 'notes', e.target.value)}
                        className="w-full bg-white border border-zinc-200 rounded px-2 py-1 text-[11px] font-medium focus:outline-none"
                      />
                    </td>
                    <td className="p-1 text-center">
                      <button
                        type="button"
                        disabled={batchImportAssets.length <= 1}
                        onClick={() => removeBatchImportRow(idx)}
                        className="text-rose-500 hover:text-rose-700 disabled:opacity-30 p-1 transition-colors"
                      >
                        <Trash2 className="w-4 h-4 mx-auto" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <>
          <div className="space-y-4">
            <h4 className="text-[10px] font-black text-zinc-400 uppercase tracking-[0.2em]">II. THÔNG TIN CHI TIẾT TÀI SẢN</h4>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5 flex flex-col justify-end">
                <SearchableSelect
                  label="Tên tài sản (Theo thiết bị mẫu) *"
                  placeholder="-- Gõ tìm kiếm hoặc chọn mẫu... --"
                  options={[
                    ...(newAsset.categoryId 
                      ? (() => {
                          const descendantIds = getDescendantCategoryIds(newAsset.categoryId);
                          return presetAssets.filter(p => descendantIds.includes(p.categoryId));
                        })()
                      : presetAssets
                    )
                      .sort((a,b) => a.name.localeCompare(b.name, 'vi'))
                      .map(p => ({
                        label: `${p.name} (${getFullCategoryPath(p.categoryId)})`,
                        value: p.id
                      })),
                    { label: '✍️ NHẬP TÊN TÙY CHỈNH KHO...', value: '__custom__' }
                  ]}
                  value={newAssetIsCustom ? '__custom__' : (presetAssets.find(p => p.name === newAsset.name)?.id || '')}
                  onChange={val => {
                    if (val === '__custom__') {
                      setNewAssetIsCustom(true);
                      setNewAsset(prev => ({ ...prev, name: '' }));
                    } else if (val) {
                      setNewAssetIsCustom(false);
                      const preset = presetAssets.find(p => p.id === val);
                      if (preset) {
                        setNewAsset(prev => ({
                          ...prev,
                          name: preset.name,
                          categoryId: preset.categoryId,
                          unit: preset.unit || prev.unit || 'Cái'
                        }));
                      }
                    } else {
                      setNewAssetIsCustom(false);
                      setNewAsset(prev => ({ ...prev, name: '' }));
                    }
                  }}
                />
              </div>

              {newAssetIsCustom ? (
                <Input 
                  label="Nhập Tên tùy chỉnh" 
                  placeholder="VD: Thiết bị đặc thù riêng biệt..." 
                  value={newAsset.name}
                  onChange={e => {
                    const value = e.target.value;
                    setNewAsset(prev => ({ ...prev, name: value }));
                  }}
                  required
                />
              ) : (
                <div className="space-y-1.5 flex flex-col justify-end">
                  <label className="text-xs font-bold text-zinc-400 uppercase tracking-widest">Tên thiết bị đã đồng bộ</label>
                  <div className="bg-zinc-100 border border-zinc-200 text-zinc-700 font-bold px-2.5 py-1.5 rounded-none text-xs leading-none select-none h-[34px] flex items-center">
                    {newAsset.name || '(Chưa chọn thiết bị mẫu)'}
                  </div>
                </div>
              )}

              <div className="space-y-1.5 flex flex-col justify-end col-span-1 md:col-span-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Danh mục tài sản</label>
                  <button
                    type="button"
                    onClick={() => setShowQuickAddCategory(!showQuickAddCategory)}
                    className="text-[10px] font-bold text-tmmc-light hover:text-tmmc-dark transition-colors uppercase tracking-wider flex items-center gap-0.5"
                  >
                    <Plus className="w-3 h-3" /> THÊM NHANH DANH MỤC
                  </button>
                </div>
                {showQuickAddCategory ? (
                  <div className="bg-tmmc-light/5 p-3 rounded-none border border-tmmc-light/20 flex flex-col gap-2 animate-in fade-in duration-200">
                    <div className="grid grid-cols-1 gap-2">
                      <input
                        type="text"
                        placeholder="Tên danh mục mới..."
                        value={quickCategoryName}
                        onChange={(e) => setQuickCategoryName(e.target.value)}
                        className="w-full bg-white border border-zinc-200 rounded-none px-2.5 py-1.5 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-tmmc-light/15"
                        required
                      />
                      <select
                        value={quickCategoryParentId}
                        onChange={(e) => setQuickCategoryParentId(e.target.value)}
                        className="w-full bg-white border border-zinc-200 rounded-none px-2 py-1.5 text-xs font-bold focus:outline-none"
                      >
                        <option value="">Không có cha (Gốc)</option>
                        {assetCategories
                          .sort((a,b) => a.name.localeCompare(b.name, 'vi', { numeric: true, sensitivity: 'base' }))
                          .map(c => (
                            <option key={c.id} value={c.id}>{getFullCategoryPath(c.id)}</option>
                          ))}
                      </select>
                    </div>
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setShowQuickAddCategory(false);
                          setQuickCategoryName('');
                          setQuickCategoryParentId('');
                        }}
                        className="bg-zinc-100 hover:bg-zinc-200 text-[10px] font-black uppercase px-2 py-1 rounded-none"
                      >
                        Hủy
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickCreateCategory(false)}
                        className="bg-tmmc-dark hover:bg-tmmc-dark/90 text-white text-[10px] font-black uppercase px-2 py-1 rounded-none"
                      >
                        Tạo
                      </button>
                    </div>
                  </div>
                ) : (
                  <SearchableSelect 
                    placeholder="-- Chọn danh mục tài sản --"
                    options={assetCategories
                      .sort((a,b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
                      .map(c => ({ label: getFullCategoryPath(c.id), value: c.id }))}
                    value={newAsset.categoryId}
                    onChange={val => setNewAsset({...newAsset, categoryId: val})}
                    inputClassName="!py-1.5 !h-[34px] !text-xs font-bold"
                  />
                )}
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <Input 
                label="Mã kiểm kê" 
                placeholder="VD: CC-00123" 
                value={newAsset.inventoryId}
                onChange={e => setNewAsset({...newAsset, inventoryId: e.target.value})}
              />
              <div>
                <Input 
                  label="Serial Number" 
                  placeholder="Nhập mã serial..." 
                  value={newAsset.serialNumber}
                  onChange={e => setNewAsset({...newAsset, serialNumber: e.target.value})}
                />
                {isNewAssetSNDuplicate && (
                  <p className="text-[9px] font-bold text-amber-600 mt-1 flex items-center gap-1 animate-pulse">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" /> S/N này đã tồn tại!
                  </p>
                )}
              </div>
              <Input 
                type="number"
                label="Số lượng" 
                value={newAsset.quantity}
                onChange={e => setNewAsset({...newAsset, quantity: parseInt(e.target.value) || 0})}
              />
              <Input 
                label="Đơn vị tính" 
                placeholder="VD: Cái, Bộ..." 
                value={newAsset.unit}
                onChange={e => setNewAsset({...newAsset, unit: e.target.value})}
              />
            </div>
          </div>

          <div className="space-y-4">
            <h4 className="text-[10px] font-black text-zinc-400 uppercase tracking-[0.2em]">IV. THÔNG TIN CHỨNG TỪ & KHÁC</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Select 
                label="Trạng thái ban đầu"
                options={[
                  { label: 'Sẵn có', value: 'available' },
                  { label: 'Đang bảo trì', value: 'maintenance' },
                  { label: 'Hỏng', value: 'broken' }
                ]}
                value={newAsset.status}
                onChange={e => setNewAsset({...newAsset, status: e.target.value as any})}
                required
              />
              <Input 
                type="date"
                label="Ngày mua" 
                value={newAsset.purchaseDate}
                onChange={e => setNewAsset({...newAsset, purchaseDate: e.target.value})}
              />
            </div>
            <Textarea 
              label="Ghi chú" 
              placeholder="Thông tin thêm về cấu hình, tình trạng..." 
              value={newAsset.notes}
              onChange={e => setNewAsset({...newAsset, notes: e.target.value})}
            />
          </div>
        </>
      )}

      <div className="space-y-4">
        <h4 className="text-[10px] font-black text-zinc-400 uppercase tracking-[0.2em]">III. VỊ TRÍ & BÀN GIAO BAN ĐẦU (MẶC ĐỊNH LƯU KHO TỔNG)</h4>
        <p className="text-[11px] text-zinc-500 font-bold bg-zinc-50 p-3 rounded-none border border-zinc-150 leading-relaxed">
          💡 Mặc định tài sản mới nhập kho sẽ được đưa thẳng vào <strong>Quản lý tồn kho (Kho tổng)</strong>. Bạn chỉ chọn Khoa/Phòng ban nhận bàn giao bên dưới nếu muốn phân bổ ngay lập tức khi nhập kho.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Select 
            label="Khoa/Phòng ban nhận bàn giao (Để trống nếu lưu Kho tổng)"
            options={[
              { label: '📥 Đưa vào Quản lý tồn kho (Kho tổng) - MẶC ĐỊNH', value: '' },
              ...sortedUnits.map(d => ({ label: d.fullPath, value: d.id }))
            ]}
            value={newAsset.departmentId}
            onChange={e => {
              const deptId = e.target.value;
              const unit = departments.find(d => d.id === deptId);
              const floorId = unit?.parentId || '';
              const floor = departments.find(d => d.id === floorId);
              const buildingId = floor?.parentId || '';
              setNewAsset({
                ...newAsset, 
                departmentId: deptId,
                floorId,
                buildingId
              });
            }}
          />
          <Select 
            label="Người sử dụng (Cá nhân)"
            options={[
              { label: 'Không bàn giao cho cá nhân riêng biệt', value: '' },
              ...users.map(u => ({ label: u.displayName, value: u.uid }))
            ]}
            value={newAsset.userId || ''}
            onChange={e => setNewAsset({...newAsset, userId: e.target.value || null})}
          />
        </div>
      </div>

      <div className="space-y-4">
        <h4 className="text-[10px] font-black text-zinc-400 uppercase tracking-[0.2em]">IV. THÔNG TIN CHỨNG TỪ PHIẾU NHẬP MUA SẮM</h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Input 
            label="PR Number" 
            placeholder="VD: PR-2024-001" 
            value={newAsset.prNumber}
            onChange={e => setNewAsset({...newAsset, prNumber: e.target.value})}
          />
          <Input 
            label="PO Number" 
            placeholder="VD: PO-2024-001" 
            value={newAsset.poNumber}
            onChange={e => setNewAsset({...newAsset, poNumber: e.target.value})}
          />
          <Input 
            label="Chứng từ (Link tài liệu)" 
            placeholder="http://..." 
            value={newAsset.documentUrl}
            onChange={e => setNewAsset({...newAsset, documentUrl: e.target.value})}
          />
        </div>
      </div>

      <div className="flex justify-end gap-3 pt-4 border-t border-zinc-100">
        <Button
          type="button"
          variant="ghost"
          onClick={onCancel}
        >
          HỦY
        </Button>
        <Button
          type="submit"
          className="px-8 shadow-xl shadow-none"
        >
          LƯU PHIẾU NHẬP
        </Button>
      </div>
    </form>
  );
};

interface EditAssetModalContentProps {
  asset: Asset;
  assets: Asset[];
  sortedUnits: any[];
  departments: any[];
  users: any[];
  isOwner: boolean;
  onSave: (updatedAsset: Asset) => Promise<void>;
  onCancel: () => void;
  onDeleteClick: () => void;
  printHandoverReport: (asset: Asset) => void;
  getCategoryIcon: (categoryName: string) => React.ReactNode;
  getFullCategoryPath: (categoryId: string) => string;
  assetCategories: any[];
}

const EditAssetModalContent: React.FC<EditAssetModalContentProps> = ({
  asset,
  assets,
  sortedUnits,
  departments,
  users,
  isOwner,
  onSave,
  onCancel,
  onDeleteClick,
  printHandoverReport,
  getCategoryIcon,
  getFullCategoryPath,
  assetCategories
}) => {
  const [localAsset, setLocalAsset] = useState<Asset>({ ...asset });

  useEffect(() => {
    setLocalAsset({ ...asset });
  }, [asset]);

  const isEditingAssetSNDuplicate = useMemo(() => {
    if (!localAsset.serialNumber || localAsset.serialNumber.trim() === '') return false;
    const sn = localAsset.serialNumber.trim().toLowerCase();
    if (sn === 'n/a' || sn === 'chưa rõ') return false;
    return assets.some(a => !a.isLiquidated && a.id !== localAsset.id && a.serialNumber && a.serialNumber.trim().toLowerCase() === sn);
  }, [localAsset.serialNumber, localAsset.id, assets]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(localAsset);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="bg-zinc-50 p-6 rounded-none flex items-center gap-6 border border-zinc-100 shadow-sm">
         <div className="w-16 h-16 bg-white rounded-none shadow-sm flex items-center justify-center text-tmmc-light shrink-0 aspect-square">
            {React.cloneElement(getCategoryIcon(assetCategories.find(c => c.id === localAsset.categoryId)?.name || '') as React.ReactElement, { className: 'w-8 h-8' })}
         </div>
         <div className="min-w-0 flex-1">
            <h5 className="font-black text-2xl text-zinc-900 uppercase leading-none truncate mb-1">{localAsset.name}</h5>
            <div className="flex flex-wrap items-center gap-3">
              <Badge variant="info">{localAsset.type.toUpperCase()}</Badge>
              <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest bg-white px-2 py-0.5 rounded-none border border-zinc-100">
                {getFullCategoryPath(localAsset.categoryId)}
              </span>
              <span className="text-[10px] font-black text-tmmc-light uppercase tracking-widest bg-tmmc-light/10 px-2 py-0.5 rounded-none">
                S/N: {localAsset.serialNumber || 'N/A'}
              </span>
            </div>
         </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="space-y-4">
          <h4 className="text-[10px] font-black text-zinc-400 uppercase tracking-[0.2em]">I. THÔNG TIN CHI TIẾT</h4>
          <Input 
            label="Tên tài sản" 
            value={localAsset.name}
            onChange={e => setLocalAsset({...localAsset, name: e.target.value})}
          />
          <div className="grid grid-cols-2 gap-4">
             <Input 
              label="Mã kiểm kê" 
              value={localAsset.inventoryId || ''}
              onChange={e => setLocalAsset({...localAsset, inventoryId: e.target.value})}
            />
            <Input 
              label="Mã phiếu nhập" 
              value={localAsset.voucherId || ''}
              onChange={e => setLocalAsset({...localAsset, voucherId: e.target.value})}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input 
              type="number"
              label="Số lượng" 
              value={localAsset.quantity || 0}
              onChange={e => setLocalAsset({...localAsset, quantity: parseInt(e.target.value) || 0})}
            />
            <Input 
              label="Đơn vị tính" 
              value={localAsset.unit || ''}
              onChange={e => setLocalAsset({...localAsset, unit: e.target.value})}
            />
          </div>
          <div>
            <Input 
              label="Số Serial / Số S/N" 
              value={localAsset.serialNumber || ''}
              onChange={e => setLocalAsset({...localAsset, serialNumber: e.target.value})}
              placeholder="Nhập số serial..."
            />
            {isEditingAssetSNDuplicate && (
              <p className="text-[9px] font-bold text-amber-600 mt-1 flex items-center gap-1 animate-pulse">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" /> S/N này đã tồn tại trên một thiết bị khác!
              </p>
            )}
          </div>
          <Textarea 
            label="Nội dung/Mô tả" 
            value={localAsset.content || ''}
            onChange={e => setLocalAsset({...localAsset, content: e.target.value})}
            className="min-h-[80px]"
          />
        </div>

        <div className="space-y-4">
          <h4 className="text-[10px] font-black text-zinc-400 uppercase tracking-[0.2em]">II. VẬN HÀNH & PHÂN BỔ</h4>
          <div className="grid grid-cols-2 gap-4">
            <Select 
              label="Trạng thái"
              options={[
                { label: 'Sẵn có', value: 'available' },
                { label: 'Đang sử dụng', value: 'in-use' },
                { label: 'Bảo trì', value: 'maintenance' },
                { label: 'Hỏng', value: 'broken' }
              ]}
              value={localAsset.status}
              onChange={e => setLocalAsset({...localAsset, status: e.target.value as AssetStatus})}
            />
            <Input 
              type="date"
              label="Ngày mua" 
              value={localAsset.purchaseDate || ''}
              onChange={e => setLocalAsset({...localAsset, purchaseDate: e.target.value})}
            />
          </div>
           <Select 
            label="Đơn vị thụ hưởng (Khoa/Phòng)"
            options={[
              { label: 'Chưa bàn giao khoa phòng', value: '' },
              ...sortedUnits.map(d => ({ label: d.fullPath, value: d.id }))
            ]}
            value={localAsset.departmentId || ''}
            onChange={e => {
              const deptId = e.target.value;
              const unit = departments.find(d => d.id === deptId);
              const floorId = unit?.parentId || '';
              const floor = departments.find(d => d.id === floorId);
              const buildingId = floor?.parentId || '';
              setLocalAsset({
                ...localAsset, 
                departmentId: deptId,
                floorId,
                buildingId,
                userId: null, // Reset người nhận máy nếu đổi khoa phòng
                status: deptId ? 'in-use' : 'available' // Tự động gán Đang sử dụng nếu phân bổ khoa phòng, Sẵn có nếu thu hồi về Kho tổng
              });
            }}
          />
          <Select 
            label="Người nhận máy (Cá nhân)"
            options={[
              { label: 'Không có người dùng cá biệt', value: '' },
              ...(localAsset.departmentId 
                ? (users.filter(u => u.departmentId === localAsset.departmentId).length > 0 
                    ? users.filter(u => u.departmentId === localAsset.departmentId) 
                    : users) 
                : users
              ).map(u => ({ label: u.displayName, value: u.uid }))
            ]}
            value={localAsset.userId || ''}
            onChange={e => setLocalAsset({
              ...localAsset, 
              userId: e.target.value || null,
              status: e.target.value ? 'in-use' : localAsset.status
            })}
          />
          <Input 
            label="Vị trí thực tế (Phòng / Ghi chú vị trí)" 
            value={localAsset.location || ''}
            onChange={e => setLocalAsset({...localAsset, location: e.target.value})}
            placeholder="Ví dụ: Phòng 302, Tủ số 2..."
          />
          <div className="grid grid-cols-2 gap-4">
            <Input 
              label="PR Number" 
              value={localAsset.prNumber || ''}
              onChange={e => setLocalAsset({...localAsset, prNumber: e.target.value})}
            />
            <Input 
              label="PO Number" 
              value={localAsset.poNumber || ''}
              onChange={e => setLocalAsset({...localAsset, poNumber: e.target.value})}
            />
          </div>
        </div>
      </div>
      
      <div className="space-y-4 pt-4 border-t border-zinc-100">
         <Input 
          label="Chứng từ (Link tài liệu)" 
          value={localAsset.documentUrl || ''}
          onChange={e => setLocalAsset({...localAsset, documentUrl: e.target.value})}
        />
         <Textarea 
          label="Ghi chú" 
          placeholder="Thông tin thêm về cấu hình, tình trạng..."
          value={localAsset.notes || ''}
          onChange={e => setLocalAsset({...localAsset, notes: e.target.value})}
        />
      </div>

      <div className="flex justify-end gap-3 pt-4 border-t border-zinc-100">
        <Button type="button" variant="outline" className="gap-2 h-10 px-4 text-xs font-black border-none" onClick={() => printHandoverReport(localAsset)}>
          <Printer className="w-4 h-4" /> IN BIÊN BẢN
        </Button>
        <div className="flex-1" />
        <Button type="button" variant="ghost" onClick={onCancel}>Hủy</Button>
        {isOwner && (
          <Button 
            type="button" 
            variant="outline" 
            className="text-rose-600 border-rose-200 hover:bg-rose-50"
            onClick={onDeleteClick}
          >
            XÓA
          </Button>
        )}
        <Button type="submit" className="px-8 shadow-xl shadow-none">CẬP NHẬT</Button>
      </div>
    </form>
  );
};

/**
 * Thành phần chính Quản lý tài sản (AssetManagement)
 * Chịu trách nhiệm hiển thị Dashboard, danh sách tài sản, kiểm kê và báo cáo.
 */
export const AssetManagement: React.FC<AssetManagementProps> = ({ users, departments, currentUser }) => {
  const { showToast } = useToast();

  // Helper to check if an asset is located in the warehouse ("Kho tổng")
  const isAssetInWarehouse = (asset: any) => {
    if (!asset) return false;
    const deptId = asset.departmentId;
    return !deptId || 
           deptId === 'null' || 
           deptId === 'undefined' || 
           deptId === 'warehouse' || 
           deptId === 'Kho tổng' || 
           deptId.toString().trim() === '';
  };
  // Quyền truy cập: Chỉ chủ sở hữu, nhân viên IT hoặc email cụ thể được phép quản lý sâu
  const isOwner = currentUser.role === 'owner' || 
                  currentUser.role === 'it_staff' || 
                  currentUser.email === 'nguyendinhtri1987@gmail.com' ||
                  (currentUser.roles && (currentUser.roles.includes('owner') || currentUser.roles.includes('it_staff')));
  
  // -- CÁC TRẠNG THÁI (STATE) CỦA COMPONENT --
  
  // Dữ liệu chính
  const [assets, setAssets] = useState<Asset[]>(() => {
    try {
      const saved = localStorage.getItem('asset_management_assets');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('asset_management_assets', JSON.stringify(assets));
    } catch (e) {
      console.error('Error saving assets to localStorage:', e);
    }
  }, [assets]);

  const [assetCategories, setAssetCategories] = useState<AssetCategory[]>([]); // Danh mục tài sản
  const [presetAssets, setPresetAssets] = useState<PresetAsset[]>([]); // Danh mục thiết bị mẫu sẵn

  const [movements, setMovements] = useState<any[]>(() => {
    try {
      const saved = localStorage.getItem('asset_management_movements');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('asset_management_movements', JSON.stringify(movements));
    } catch (e) {
      console.error('Error saving movements to localStorage:', e);
    }
  }, [movements]);

  const [inventories, setInventories] = useState<any[]>([]); // Danh sách kiểm kê
  
  // Trạng thái modal và giao diện
  const [isModalOpen, setIsModalOpen] = useState(false); // Modal thêm/sửa tài sản
  const [isDuplicateSNModalOpen, setIsDuplicateSNModalOpen] = useState(false); // Modal sửa lỗi trùng S/N
  const [localDupSns, setLocalDupSns] = useState<{[key: string]: string}>({});
  const [savingAssetId, setSavingAssetId] = useState<string | null>(null);
  const [dupAssetToDelete, setDupAssetToDelete] = useState<Asset | null>(null);
  const [isCleaningSync, setIsCleaningSync] = useState(false);
  const [showCleanSyncConfirm, setShowCleanSyncConfirm] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false); // Modal danh mục
  const [categoryModalTab, setCategoryModalTab] = useState<'tree' | 'presets'>('tree'); // Tab hoạt động trong modal danh mục hợp nhất
  const [showQuickAddCategory, setShowQuickAddCategory] = useState(false);
  const [showBatchQuickAddCategory, setShowBatchQuickAddCategory] = useState(false);
  const [quickCategoryName, setQuickCategoryName] = useState('');
  const [quickCategoryParentId, setQuickCategoryParentId] = useState('');
  const [isReportsModalOpen, setIsReportsModalOpen] = useState(false); // Modal báo cáo

  // Quản lý mẫu thiết bị sẵn
  const [newPresetAsset, setNewPresetAsset] = useState<Partial<PresetAsset>>({ name: '', categoryId: '', unit: 'Cái' });
  const [editingPresetAsset, setEditingPresetAsset] = useState<PresetAsset | null>(null);
  const [presetSearch, setPresetSearch] = useState('');
  const [localPresetSearch, setLocalPresetSearch] = useState('');

  useEffect(() => {
    const handler = setTimeout(() => {
      setPresetSearch(localPresetSearch);
    }, 200);
    return () => clearTimeout(handler);
  }, [localPresetSearch]);

  useEffect(() => {
    setLocalPresetSearch(presetSearch);
  }, [presetSearch]);
  
  // Trạng thái báo cáo
  const [activeReportTab, setActiveReportTab] = useState<'xnt' | 'allocation' | 'category_summary'>('xnt');
  const [reportStartDate, setReportStartDate] = useState(format(new Date(new Date().getFullYear(), 0, 1), 'yyyy-MM-dd'));
  const [reportEndDate, setReportEndDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [reportDeptId, setReportDeptId] = useState('all');
  
  // Trạng thái tối ưu hóa phân trang & tìm kiếm cho báo cáo
  const [xntSearchQuery, setXntSearchQuery] = useState('');
  const [xntPage, setXntPage] = useState(1);
  const [allocSearchQuery, setAllocSearchQuery] = useState('');
  const [allocPage, setAllocPage] = useState(1);
  const [catSearchQuery, setCatSearchQuery] = useState('');
  const [catPage, setCatPage] = useState(1);
  const reportItemsPerPage = 10;
  
  // Bộ nhớ đệm lựa chọn và tìm kiếm
  const [selectedInventories, setSelectedInventories] = useState<string[]>([]);
  const [selectedSummaryAssets, setSelectedSummaryAssets] = useState<string[]>([]);
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);
  const [syncAllMode, setSyncAllMode] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  
  // Chuyển tab trong giao diện quản lý chính
  const [activeTab, setActiveTab] = useState<'allocation' | 'inventory' | 'history' | 'audit'>('allocation');
  const [collapsedNodes, setCollapsedNodes] = useState<Record<string, boolean>>({});
  const [auditSubTab, setAuditSubTab] = useState<'sheets' | 'summary' | 'report'>('sheets');
  const [reportSource, setReportSource] = useState<'system' | 'inventory'>('system');
  const [reportActiveSection, setReportActiveSection] = useState<'overview' | 'tree'>('overview');
  const [expandedReportNodes, setExpandedReportNodes] = useState<Record<string, boolean>>({});
  const [selectedReportDetail, setSelectedReportDetail] = useState<{
    title: string;
    filters: {
      simpleCategoryName?: string;
      departmentName?: string;
      modelName?: string;
    };
  } | null>(null);
  const [detailSearchTerm, setDetailSearchTerm] = useState('');
  const [localDetailSearchTerm, setLocalDetailSearchTerm] = useState('');

  useEffect(() => {
    const handler = setTimeout(() => {
      setDetailSearchTerm(localDetailSearchTerm);
    }, 200);
    return () => clearTimeout(handler);
  }, [localDetailSearchTerm]);

  useEffect(() => {
    setLocalDetailSearchTerm(detailSearchTerm);
  }, [detailSearchTerm]);

  const expandAllNodes = (keys: string[]) => {
    const updated: Record<string, boolean> = {};
    keys.forEach(k => { updated[k] = true; });
    setExpandedReportNodes(updated);
  };

  const collapseAllNodes = () => {
    setExpandedReportNodes({});
  };
  
  // Tìm kiếm lịch sử
  const [historySearchQuery, setHistorySearchQuery] = useState('');
  const [historyPage, setHistoryPage] = useState(1);
  const historyPageSize = 25;

  const [historyTypeFilter, setHistoryTypeFilter] = useState<string>('all');
  const [historyVoucherFilter, setHistoryVoucherFilter] = useState<string>('all');

  useEffect(() => {
    setHistoryPage(1);
  }, [historySearchQuery, historyTypeFilter, historyVoucherFilter, reportStartDate, reportEndDate]);

  // Lưu trạng thái xuất/nhập/kiểm kê tài sản
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [isReturnModalOpen, setIsReturnModalOpen] = useState(false);
  const [exportAssetId, setExportAssetId] = useState('');
  const [exportType, setExportType] = useState<'allocation' | 'liquidate' | 'broken'>('allocation');
  const [exportQuantity, setExportQuantity] = useState<number>(1);
  const [exportDeptId, setExportDeptId] = useState('');
  const [exportUserId, setExportUserId] = useState('');
  const [exportNotes, setExportNotes] = useState('');

  // Trạng thái thu hồi tài sản đóng vai trò lưu trữ cục bộ
  const [returnDeptId, setReturnDeptId] = useState('');
  const [returnAssetId, setReturnAssetId] = useState('');
  const [returnQuantity, setReturnQuantity] = useState<number>(1);
  const [returnNotes, setReturnNotes] = useState('');
  const [returnAssetSearch, setReturnAssetSearch] = useState('');
  const [localReturnAssetSearch, setLocalReturnAssetSearch] = useState('');

  useEffect(() => {
    const handler = setTimeout(() => {
      setReturnAssetSearch(localReturnAssetSearch);
    }, 200);
    return () => clearTimeout(handler);
  }, [localReturnAssetSearch]);

  useEffect(() => {
    setLocalReturnAssetSearch(returnAssetSearch);
  }, [returnAssetSearch]);
  const [selectedReturnAssets, setSelectedReturnAssets] = useState<{[id: string]: { checked: boolean, quantity: number }}>({});
  const [returnRecipientId, setReturnRecipientId] = useState('');
  const [returnRecipientName, setReturnRecipientName] = useState('');
  const [isCustomReturnRecipient, setIsCustomReturnRecipient] = useState(false);

  useEffect(() => {
    if (!returnDeptId) {
      setSelectedReturnAssets({});
      return;
    }
    const initial: {[id: string]: { checked: boolean, quantity: number }} = {};
    const filtered = assets.filter(a => !a.isLiquidated && a.departmentId === returnDeptId && (a.quantity === undefined || a.quantity === null || a.quantity > 0));
    filtered.forEach(a => {
      initial[a.id] = { checked: false, quantity: a.quantity || 1 };
    });
    setSelectedReturnAssets(initial);
    setReturnAssetSearch('');
  }, [returnDeptId, assets]);

  // Trạng thái luân chuyển thiết bị giữa các phòng ban
  const [transferFromDeptId, setTransferFromDeptId] = useState('');
  const [transferAssetId, setTransferAssetId] = useState('');
  const [transferQuantity, setTransferQuantity] = useState<number>(1);
  const [transferToDeptId, setTransferToDeptId] = useState('');
  const [transferToUserId, setTransferToUserId] = useState('');
  const [transferNotes, setTransferNotes] = useState('');
  const [transferAssetSearch, setTransferAssetSearch] = useState('');
  const [localTransferAssetSearch, setLocalTransferAssetSearch] = useState('');

  useEffect(() => {
    const handler = setTimeout(() => {
      setTransferAssetSearch(localTransferAssetSearch);
    }, 200);
    return () => clearTimeout(handler);
  }, [localTransferAssetSearch]);

  useEffect(() => {
    setLocalTransferAssetSearch(transferAssetSearch);
  }, [transferAssetSearch]);
  const [showAllUsersForTransfer, setShowAllUsersForTransfer] = useState(false);

  // Trạng thái xử lý theo lô (Batch mode)
  const [importMode, setImportMode] = useState<'single' | 'batch'>('single');
  const [batchImportAssets, setBatchImportAssets] = useState<any[]>([
    { name: '', categoryId: '', serialNumber: '', inventoryId: '', quantity: 1, unit: 'Cái', status: 'available', notes: '', isCustom: false, departmentId: '', userId: '' }
  ]);

  const [exportMode, setExportMode] = useState<'single' | 'batch'>('single');
  const [batchExportAssets, setBatchExportAssets] = useState<any[]>([]);
  const [selectedBatchExportAssetId, setSelectedBatchExportAssetId] = useState('');
  const [selectedBatchExportQty, setSelectedBatchExportQty] = useState(1);
  
  const [newAsset, setNewAsset] = useState<Partial<Asset>>({
    name: '',
    type: 'hardware',
    serialNumber: '',
    categoryId: '',
    status: 'available',
    departmentId: '',
    notes: '',
    purchaseDate: format(new Date(), 'yyyy-MM-dd'),
    content: '',
    voucherDate: format(new Date(), 'yyyy-MM-dd'),
    voucherId: '',
    inventoryId: '',
    quantity: 1,
    unit: 'Cái',
    prNumber: '',
    poNumber: '',
    documentUrl: ''
  });
  const [newAssetIsCustom, setNewAssetIsCustom] = useState(false);

  const startNewImport = () => {
    setNewAssetIsCustom(false);
    setNewAsset({
      name: '',
      type: 'hardware',
      serialNumber: '',
      categoryId: '',
      status: 'available',
      departmentId: '',
      notes: '',
      purchaseDate: format(new Date(), 'yyyy-MM-dd'),
      content: '',
      voucherDate: format(new Date(), 'yyyy-MM-dd'),
      voucherId: generateSystemCode('PN'),
      inventoryId: generateSystemCode('MKK'),
      quantity: 1,
      unit: 'Cái',
      prNumber: '',
      poNumber: '',
      documentUrl: ''
    });
    setBatchImportAssets([
      { name: '', categoryId: '', serialNumber: '', inventoryId: generateSystemCode('MKK'), quantity: 1, unit: 'Cái', status: 'available', notes: '', isCustom: false, departmentId: '', userId: '' }
    ]);
    setIsModalOpen(true);
  };

  const [isAuditModalOpen, setIsAuditModalOpen] = useState(false);
  const [newAudit, setNewAudit] = useState<{
    id?: string;
    inventoryDate: string;
    department: string;
    auditor: string;
    deptRepresentative: string;
    notes?: string;
    assets: any[];
  }>({
    inventoryDate: format(new Date(), 'yyyy-MM-dd'),
    department: '',
    auditor: '',
    deptRepresentative: '',
    notes: '',
    assets: []
  });

  const [newCategory, setNewCategory] = useState({
    name: '',
    description: '',
    parentId: ''
  });

  const [editingAsset, setEditingAsset] = useState<Asset | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteCategoryConfirmId, setDeleteCategoryConfirmId] = useState<string | null>(null);
  const [deleteInventoryConfirmId, setDeleteInventoryConfirmId] = useState<string | null>(null);
  const [editingCategory, setEditingCategory] = useState<AssetCategory | null>(null);

  // Print Handover & Upload Voucher states
  const [isMovementDetailOpen, setIsMovementDetailOpen] = useState(false);
  const [selectedMovement, setSelectedMovement] = useState<any | null>(null);
  const selectedVoucherMovements = useMemo(() => {
    if (!selectedMovement || !selectedMovement.voucherId) return [];
    return movements.filter(m => m.voucherId === selectedMovement.voucherId);
  }, [selectedMovement, movements]);
  const [isDragging, setIsDragging] = useState(false);

  // Movement CRUD states
  const [isMovementModalOpen, setIsMovementModalOpen] = useState(false);
  const [editingMovement, setEditingMovement] = useState<any | null>(null);
  const [deleteMovementConfirmId, setDeleteMovementConfirmId] = useState<string | null>(null);
  const [movementForm, setMovementForm] = useState({
    voucherId: '',
    assetId: '',
    assetName: '',
    serialNumber: '',
    type: 'import',
    quantity: 1,
    unit: 'Cái',
    departmentId: '',
    recipientId: '',
    recipientName: '',
    userName: '',
    notes: '',
    details: '',
    documentUrl: '',
    createdAtDate: format(new Date(), 'yyyy-MM-dd')
  });

  useEffect(() => {
    const qAssets = collection(db, 'assets');
    const unsubscribeAssets = onSnapshot(qAssets, (snapshot) => {
      const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Asset));
      setAssets(prev => {
        const map = new Map<string, Asset>();
        list.forEach(item => map.set(item.id, item));
        prev.forEach(item => {
          if (!map.has(item.id)) {
            map.set(item.id, item);
          }
        });
        const merged = Array.from(map.values());
        merged.sort((a, b) => {
          const timeA = typeof (a as any).createdAt === 'number' ? (a as any).createdAt : ((a as any).createdAt?.seconds ? (a as any).createdAt.seconds * 1000 : 0);
          const timeB = typeof (b as any).createdAt === 'number' ? (b as any).createdAt : ((b as any).createdAt?.seconds ? (b as any).createdAt.seconds * 1000 : 0);
          return timeB - timeA;
        });
        return merged;
      });
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'assets');
    });

    const qCategories = query(collection(db, 'assetCategories'), orderBy('name', 'asc'));
    const unsubscribeCategories = onSnapshot(qCategories, (snapshot) => {
      setAssetCategories(
        snapshot.docs
          .map(doc => ({ id: doc.id, ...doc.data() } as AssetCategory))
          .filter(c => !c.deleted)
      );
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'assetCategories');
    });

    const qPresetAssets = query(collection(db, 'presetAssets'), orderBy('name', 'asc'));
    const unsubscribePresetAssets = onSnapshot(qPresetAssets, (snapshot) => {
      setPresetAssets(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as PresetAsset)));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'presetAssets');
    });

    return () => {
      unsubscribeAssets();
      unsubscribeCategories();
      unsubscribePresetAssets();
    };
  }, []);

  useEffect(() => {
    const qMovements = collection(db, 'assetMovements');
    const unsubscribeMovements = onSnapshot(qMovements, (snapshot) => {
      const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as any));
      setMovements(prev => {
        const map = new Map<string, any>();
        list.forEach(item => map.set(item.id, item));
        prev.forEach(item => {
          if (!map.has(item.id)) {
            map.set(item.id, item);
          }
        });
        const merged = Array.from(map.values());
        merged.sort((a, b) => {
          const timeA = typeof a.createdAt === 'number' ? a.createdAt : (a.createdAt?.seconds ? a.createdAt.seconds * 1000 : 0);
          const timeB = typeof b.createdAt === 'number' ? b.createdAt : (b.createdAt?.seconds ? b.createdAt.seconds * 1000 : 0);
          return timeB - timeA;
        });
        return merged;
      });
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'assetMovements');
    });
    return () => unsubscribeMovements();
  }, []);

  useEffect(() => {
    const qInventories = query(collection(db, 'inventories'), orderBy('createdAt', 'desc'));
    const unsubscribeInventories = onSnapshot(qInventories, (snapshot) => {
      setInventories(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as any)));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'inventories');
    });
    return () => unsubscribeInventories();
  }, []);

  const logMovement = async (
    asset: any,
    type: 'import' | 'handover' | 'return' | 'retire',
    details?: string,
    extraFields?: {
      quantity?: number;
      unit?: string;
      departmentId?: string;
      departmentName?: string;
      recipientId?: string;
      recipientName?: string;
      serialNumber?: string;
      notes?: string;
      createdAt?: any;
      voucherId?: string;
    }
  ) => {
    try {
      const q = extraFields?.quantity ?? asset?.quantity ?? 1;
      const u = extraFields?.unit ?? asset?.unit ?? 'Cái';
      const dId = extraFields?.departmentId ?? asset?.departmentId ?? '';
      const dName = extraFields?.departmentName || (dId ? (departments.find(d => d.id === dId)?.name || '') : '');
      const rId = extraFields?.recipientId ?? asset?.userId ?? '';
      const rName = extraFields?.recipientName || (rId ? (users.find(usr => usr.uid === rId)?.displayName || '') : '');
      const sNum = extraFields?.serialNumber ?? asset?.serialNumber ?? '';
      const nts = extraFields?.notes ?? asset?.notes ?? '';

      let vCode = extraFields?.voucherId || '';
      if (!vCode) {
        if (type === 'import') {
          vCode = asset.voucherId || generateSystemCode('PN');
        } else if (type === 'handover') {
          vCode = generateSystemCode('PX');
        } else if (type === 'return') {
          vCode = generateSystemCode('PT');
        } else if (type === 'retire') {
          vCode = generateSystemCode('PTL');
        }
      }

      const docRef = await addDoc(collection(db, 'assetMovements'), {
        assetId: asset.id || 'new',
        assetName: asset.name,
        type,
        details: details || '',
        userId: currentUser.uid,
        userName: currentUser.displayName,
        createdAt: extraFields?.createdAt || serverTimestamp(),
        quantity: q,
        unit: u,
        departmentId: dId,
        departmentName: dName,
        recipientId: rId,
        recipientName: rName,
        serialNumber: sNum,
        notes: nts,
        documentUrl: '',
        voucherId: vCode
      });
      const movementRecord = {
        id: docRef.id,
        assetId: asset.id || 'new',
        assetName: asset.name,
        type,
        details: details || '',
        userId: currentUser.uid,
        userName: currentUser.displayName,
        createdAt: extraFields?.createdAt || Date.now(),
        quantity: q,
        unit: u,
        departmentId: dId,
        departmentName: dName,
        recipientId: rId,
        recipientName: rName,
        serialNumber: sNum,
        notes: nts,
        documentUrl: '',
        voucherId: vCode
      };

      setMovements(prev => [movementRecord, ...prev.filter(m => m.id !== docRef.id)]);

      return docRef.id;
    } catch (err) {
      console.error("Failed to log movement", err);
      return null;
    }
  };

  const parseCreatedAt = (val: any): Date | null => {
    if (!val) return null;
    if (typeof val.toDate === 'function') return val.toDate();
    if (val.seconds) return new Date(val.seconds * 1000);
    if (val instanceof Date) return val;
    const d = new Date(val);
    return isNaN(d.getTime()) ? null : d;
  };

  const printMovementReceipt = (move: any) => {
    const dateObj = parseCreatedAt(move.createdAt) || new Date();
    const dateStr = `Hôm nay, ngày ${dateObj.getDate()} tháng ${dateObj.getMonth() + 1} năm ${dateObj.getFullYear()}`;

    let title = "BIÊN BẢN BÀN GIAO THIẾT BỊ CNTT";
    let benAGiaoLabel = "Bên A (Bên giao)";
    let benAGiaoValue = `${move.userName || 'Nguyễn Đình Trí'} - Chức vụ: Nhân viên IT`;
    let benBNhanLabel = "Bên B (Bên nhận)";
    let benBNhanValue = "";

    if (move.type === 'handover') {
      title = "BIÊN BẢN BÀN GIAO THIẾT BỊ";
      benBNhanValue = `${move.recipientName || '............................................'} - Khoa/Phòng: ${move.departmentName || getFullDeptPath(move.departmentId) || 'Chưa rõ'}`;
    } else if (move.type === 'import') {
      title = "BIÊN BẢN NHẬP KHO THIẾT BỊ";
      benAGiaoLabel = "Bên A (Bên giao/Nhà cung cấp)";
      benAGiaoValue = "....................................................................................";
      benBNhanLabel = "Bên B (Bên nhận)";
      benBNhanValue = `${move.userName || 'Phòng CNTT'} - Bộ phận: Phòng CNTT - BV ĐK Tâm Trí Sài Gòn`;
    } else if (move.type === 'return') {
      title = "BIÊN BẢN THU HỒI / TRẢ THIẾT BỊ";
      benAGiaoLabel = "Bên A (Người bàn giao)";
      benAGiaoValue = `${move.recipientName || '............................................'} - Khoa/Phòng: ${move.departmentName || getFullDeptPath(move.departmentId) || 'Chưa rõ'}`;
      benBNhanLabel = "Bên B (Người tiếp nhận)";
      benBNhanValue = `${move.userName || 'Phòng CNTT'} - Chức vụ: Nhân viên IT`;
    } else if (move.type === 'retire') {
      title = "BIÊN BẢN THANH LÝ THIẾT BỊ CNTT";
      benAGiaoLabel = "Bên A (Bên giao/Phòng CNTT)";
      benAGiaoValue = `${move.userName || 'Phòng CNTT'} - Chức vụ: Nhân viên IT`;
      benBNhanLabel = "Bên B (Bên nhận/Hội đồng thanh lý)";
      benBNhanValue = "....................................................................................";
    }

    const related = movements.filter(m => m.voucherId === move.voucherId && move.voucherId);
    const printItems = related.length > 0 ? related : [move];

    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const contentHtml = (lienNum: number) => `
      <div class="lien" style="position: relative; box-sizing: border-box; font-family: 'Times New Roman', serif; padding: 25px 35px; min-height: 520px; font-size: 11.5px; color: #000; line-height: 1.4;">
        <table style="width: 100%; border-collapse: collapse; border: none; margin-bottom: 12px;">
          <tr>
            <td style="width: 45%; border: none; text-align: center; vertical-align: top; padding: 0;">
              <img src="${LOGO_BASE64}" alt="Logo Tâm Trí" style="height: 40px; max-width: 180px; object-fit: contain; display: block; margin: 0 auto 4px auto;" />
              <p style="margin: 2px 0 0 0; font-size: 8px; font-weight: bold;">171/3 Đường Trường Chinh, Phường Đông Hưng Thuận, Thành phố Hồ Chí Minh</p>
            </td>
            <td style="width: 55%; border: none; text-align: center; vertical-align: top; padding: 0;">
              <p style="margin: 0; font-weight: bold; text-transform: uppercase; font-size: 10.5px;">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</p>
              <p style="margin: 3px 0 0 0; font-size: 9.5px; text-decoration: underline; font-weight: bold;">Độc lập – Tự do – Hạnh phúc</p>
            </td>
          </tr>
        </table>

        <div style="text-align: center; margin-bottom: 15px;">
          <h2 style="margin: 0; font-size: 15px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.5px;">${title} (LIÊN ${lienNum})</h2>
          <p style="margin: 3px 0 0 0; font-weight: bold; font-size: 10px; font-family: monospace; color: #333;">Mã phiếu: ${move.voucherId || move.id || 'N/A'}</p>
          <p style="margin: 4px 0 0 0; font-style: italic; font-size: 11px;">${dateStr}</p>
        </div>

        <div style="margin-bottom: 12px; line-height: 1.6;">
          <p style="margin: 2px 0;"><span style="font-weight: bold; min-width: 140px; display: inline-block;">${benAGiaoLabel}:</span> ${benAGiaoValue}</p>
          <p style="margin: 2px 0;"><span style="font-weight: bold; min-width: 140px; display: inline-block;">${benBNhanLabel}:</span> ${benBNhanValue}</p>
        </div>

        <table style="width: 100%; border-collapse: collapse; margin-bottom: 12px; border: 1px solid #000;">
          <thead>
            <tr style="background-color: #f3f4f6; -webkit-print-color-adjust: exact; print-color-adjust: exact;">
              <th style="border: 1px solid #000; padding: 6px 4px; text-align: center; font-weight: bold; font-size: 10px; width: 6%;">TT</th>
              <th style="border: 1px solid #000; padding: 6px 8px; text-align: left; font-weight: bold; font-size: 10px;">NỘI DUNG / QUY CÁCH</th>
              <th style="border: 1px solid #000; padding: 6px 4px; text-align: center; font-weight: bold; font-size: 10px; width: 10%;">SL</th>
              <th style="border: 1px solid #000; padding: 6px 4px; text-align: center; font-weight: bold; font-size: 10px; width: 12%;">ĐVT</th>
              <th style="border: 1px solid #000; padding: 6px 8px; text-align: left; font-weight: bold; font-size: 10px; width: 18%;">GHI CHÚ</th>
            </tr>
          </thead>
          <tbody>
            ${printItems.map((item, idx) => `
              <tr>
                <td style="border: 1px solid #000; padding: 6px 4px; text-align: center;">${idx + 1}</td>
                <td style="border: 1px solid #000; padding: 6px 8px; font-weight: 600;">
                  ${item.assetName}
                  ${item.serialNumber ? `<span style="font-weight: normal; font-size: 9.5px; display: block; margin-top: 2px;">S/N: ${item.serialNumber}</span>` : ''}
                </td>
                <td style="border: 1px solid #000; padding: 6px 4px; text-align: center; font-weight: bold;">${item.quantity || 1}</td>
                <td style="border: 1px solid #000; padding: 6px 4px; text-align: center;">${item.unit || 'Cái'}</td>
                <td style="border: 1px solid #000; padding: 6px 8px;">${item.notes || 'Mới'}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        <p style="margin: 0 0 15px 0; font-style: italic; font-size: 10px; line-height: 1.4;">
          * Ghi chú: Hai bên cùng tiến hành giao nhận tài sản/ trang thiết bị như trên. Bên nhận có trách nhiệm giữ gìn tài sản. Nếu làm hư hỏng, mất mát có trách nhiệm bồi thường theo quy định của Bệnh viện.
        </p>

        <div style="margin-top: 20px; display: table; width: 100%;">
          <div style="display: table-cell; width: 50%; text-align: center; font-size: 11px;">
            <p style="margin: 0; font-weight: bold; text-transform: uppercase;">BÊN GIAO (Bên A)</p>
            <p style="margin: 4px 0 0 0; font-style: italic; font-size: 10px; color: #555;">(Ký, ghi rõ họ tên)</p>
            <div style="margin-top: 60px; font-weight: bold;">${move.type === 'import' ? '' : (move.type === 'return' ? (move.recipientName || '') : (move.userName || ''))}</div>
          </div>
          <div style="display: table-cell; width: 50%; text-align: center; font-size: 11px;">
            <p style="margin: 0; font-weight: bold; text-transform: uppercase;">BÊN NHẬN (Bên B)</p>
            <p style="margin: 4px 0 0 0; font-style: italic; font-size: 10px; color: #555;">(Ký, ghi rõ họ tên)</p>
            <div style="margin-top: 60px; font-weight: bold;">${move.type === 'handover' ? (move.recipientName || '') : move.type === 'return' ? (move.userName || '') : ''}</div>
          </div>
        </div>
      </div>
    `;

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <title>IN BIÊN BẢN - ${move.assetName}</title>
          <style>
            @page {
              size: A4 portrait;
              margin: 0;
            }
            body {
              margin: 0;
              padding: 0;
              background-color: #fff;
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
            .dashed-separator {
              border-top: 1px dashed #666;
              width: 100%;
              height: 1px;
              margin: 5px 0;
            }
            @media print {
              body {
                width: 210mm;
                height: 297mm;
              }
            }
          </style>
        </head>
        <body>
          ${contentHtml(1)}
          <div class="dashed-separator"></div>
          ${contentHtml(2)}
          <script>
            window.onload = function() {
              window.print();
              setTimeout(function() { window.close(); }, 1000);
            }
          </script>
        </body>
      </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
  };

  const handleFileDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (!selectedMovement) return;
    const file = e.dataTransfer.files[0];
    if (file) {
      await uploadDocument(file);
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!selectedMovement) return;
    const file = e.target.files?.[0];
    if (file) {
      await uploadDocument(file);
    }
  };

  const uploadDocument = async (file: File) => {
    if (!selectedMovement) return;
    try {
      const reader = new FileReader();
      reader.onload = async (event) => {
        const base64Data = event.target?.result as string;
        
        await updateDoc(doc(db, 'assetMovements', selectedMovement.id), {
          documentUrl: base64Data
        });

        setSelectedMovement(prev => prev ? { ...prev, documentUrl: base64Data } : null);

        if (selectedMovement.assetId && selectedMovement.assetId !== 'new') {
          try {
            await updateDoc(doc(db, 'assets', selectedMovement.assetId), {
              documentUrl: base64Data
            });
          } catch (errAsset) {
            console.warn("Could not sync document to asset", errAsset);
          }
        }

        showToast('Tải lên chứng từ thành công!', 'success');
      };
      reader.readAsDataURL(file);
    } catch (err) {
      console.error(err);
      showToast('Tải lên chứng từ thất bại', 'error');
    }
  };

  const handleDeleteDocument = async () => {
    if (!selectedMovement) return;
    try {
      await updateDoc(doc(db, 'assetMovements', selectedMovement.id), {
        documentUrl: ''
      });
      setSelectedMovement(prev => prev ? { ...prev, documentUrl: '' } : null);
      showToast('Đã xóa chứng từ', 'success');
    } catch (err) {
      console.error(err);
      showToast('Không thể xóa chứng từ', 'error');
    }
  };

  const openAddMovementModal = () => {
    setEditingMovement(null);
    setMovementForm({
      voucherId: '',
      assetId: '',
      assetName: '',
      serialNumber: '',
      type: 'import',
      quantity: 1,
      unit: 'Cái',
      departmentId: '',
      recipientId: '',
      recipientName: '',
      userName: currentUser.displayName || '',
      notes: '',
      details: '',
      documentUrl: '',
      createdAtDate: format(new Date(), 'yyyy-MM-dd')
    });
    setIsMovementModalOpen(true);
  };

  const openEditMovementModal = (move: any) => {
    setEditingMovement(move);
    const dateObj = parseCreatedAt(move.createdAt) || new Date();
    setMovementForm({
      voucherId: move.voucherId || '',
      assetId: move.assetId || '',
      assetName: move.assetName || '',
      serialNumber: move.serialNumber || '',
      type: move.type || 'import',
      quantity: move.quantity || 1,
      unit: move.unit || 'Cái',
      departmentId: move.departmentId || '',
      recipientId: move.recipientId || '',
      recipientName: move.recipientName || '',
      userName: move.userName || '',
      notes: move.notes || '',
      details: move.details || '',
      documentUrl: move.documentUrl || '',
      createdAtDate: format(dateObj, 'yyyy-MM-dd')
    });
    setIsMovementModalOpen(true);
  };

  const handleSaveMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!movementForm.assetName) {
      showToast('Vui lòng nhập tên thiết bị', 'error');
      return;
    }
    try {
      const selectedDept = departments.find(d => d.id === movementForm.departmentId);
      const selectedRecipient = users.find(u => u.uid === movementForm.recipientId);

      const defaultVCode = movementForm.type === 'import' ? generateSystemCode('PN') :
                           movementForm.type === 'handover' ? generateSystemCode('PX') :
                           movementForm.type === 'return' ? generateSystemCode('PT') : generateSystemCode('PTL');

      const dataToSave: any = {
        voucherId: movementForm.voucherId.trim() || defaultVCode,
        assetId: movementForm.assetId || 'new',
        assetName: movementForm.assetName.trim(),
        serialNumber: movementForm.serialNumber.trim() || '',
        type: movementForm.type,
        quantity: Number(movementForm.quantity) || 1,
        unit: movementForm.unit.trim() || 'Cái',
        departmentId: movementForm.departmentId || '',
        departmentName: selectedDept ? selectedDept.name : '',
        recipientId: movementForm.recipientId || '',
        recipientName: movementForm.recipientName.trim() || (selectedRecipient ? selectedRecipient.displayName : ''),
        userName: movementForm.userName.trim() || currentUser.displayName || 'Bác sĩ / Kỹ sư',
        userId: currentUser.uid,
        notes: movementForm.notes.trim() || '',
        details: movementForm.details.trim() || '',
        documentUrl: movementForm.documentUrl.trim() || '',
      };

      // Set custom createdAt date
      if (movementForm.createdAtDate) {
        dataToSave.createdAt = new Date(movementForm.createdAtDate + 'T12:00:00');
      } else {
        dataToSave.createdAt = serverTimestamp();
      }

      if (editingMovement) {
        await updateDoc(doc(db, 'assetMovements', editingMovement.id), dataToSave);
        showToast('Đã cập nhật phiếu thành công!', 'success');
      } else {
        await addDoc(collection(db, 'assetMovements'), dataToSave);
        showToast('Đã tạo phiếu giao dịch thành công!', 'success');
      }

      setIsMovementModalOpen(false);
      setEditingMovement(null);
    } catch (err) {
      console.error(err);
      handleFirestoreError(err, editingMovement ? OperationType.UPDATE : OperationType.CREATE, 'assetMovements');
      showToast('Lỗi khi lưu phiếu giao dịch', 'error');
    }
  };

  const handleDeleteMovement = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'assetMovements', id));
      showToast('Đã xóa phiếu giao dịch thành công!', 'success');
    } catch (err) {
      console.error(err);
      handleFirestoreError(err, OperationType.DELETE, `assetMovements/${id}`);
      showToast('Không thể xóa phiếu', 'error');
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addDoc(collection(db, 'assetCategories'), {
        ...newCategory,
        createdAt: serverTimestamp()
      });
      setNewCategory({ name: '', description: '', parentId: '' });
      setIsCategoryModalOpen(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'assetCategories');
    }
  };

  const handleQuickCreateCategory = async (isBatch: boolean = false) => {
    if (!quickCategoryName.trim()) {
      showToast('Vui lòng nhập tên danh mục', 'error');
      return;
    }
    try {
      const docRef = await addDoc(collection(db, 'assetCategories'), {
        name: quickCategoryName.trim(),
        parentId: quickCategoryParentId || null,
        createdAt: serverTimestamp()
      });
      if (isBatch) {
        setShowBatchQuickAddCategory(false);
      } else {
        setNewAsset(prev => ({ ...prev, categoryId: docRef.id }));
        setShowQuickAddCategory(false);
      }
      setQuickCategoryName('');
      setQuickCategoryParentId('');
      showToast('Đã thêm danh mục mới và tự động cập nhật!', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'assetCategories');
    }
  };

  const handleSavePresetAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPresetAsset.name?.trim() || !newPresetAsset.categoryId || !newPresetAsset.unit?.trim()) {
      showToast('Vui lòng nhập đầy đủ tên, danh mục và đơn vị tính!', 'error');
      return;
    }
    try {
      if (editingPresetAsset) {
        await updateDoc(doc(db, 'presetAssets', editingPresetAsset.id), {
          name: newPresetAsset.name.trim(),
          categoryId: newPresetAsset.categoryId,
          unit: newPresetAsset.unit.trim()
        });
        showToast('Đã cập nhật mẫu thiết bị thành công!', 'success');
      } else {
        await addDoc(collection(db, 'presetAssets'), {
          name: newPresetAsset.name.trim(),
          categoryId: newPresetAsset.categoryId,
          unit: newPresetAsset.unit.trim(),
          createdAt: serverTimestamp()
        });
        showToast('Đã thêm mẫu thiết bị vào danh mục sẵn!', 'success');
      }
      setNewPresetAsset({ name: '', categoryId: '', unit: 'Cái' });
      setEditingPresetAsset(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'presetAssets');
    }
  };

  const handleEditPresetAsset = (preset: PresetAsset) => {
    setEditingPresetAsset(preset);
    setNewPresetAsset({
      name: preset.name,
      categoryId: preset.categoryId,
      unit: preset.unit
    });
  };

  const handleDeletePresetAsset = async (id: string) => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa mẫu thiết bị này khỏi danh mục sẵn?')) return;
    try {
      await deleteDoc(doc(db, 'presetAssets', id));
      showToast('Đã xóa mẫu thiết bị khỏi danh mục sẵn', 'success');
      if (editingPresetAsset?.id === id) {
        setNewPresetAsset({ name: '', categoryId: '', unit: 'Cái' });
        setEditingPresetAsset(null);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'presetAssets');
    }
  };

  const handleSyncPresetsFromActualAssets = async () => {
    try {
      const availableAssets = assets.filter(a => a.name?.trim() && a.categoryId);
      if (availableAssets.length === 0) {
        showToast('Không tìm thấy tài sản thực tế khả dụng (có tên và danh mục) để đồng bộ!', 'error');
        return;
      }

      // Nhận diện các thiết bị mẫu độc nhất từ kho tài sản thực tế
      const uniqueDeviceMap = new Map<string, { name: string; categoryId: string; unit: string }>();
      availableAssets.forEach(a => {
        const key = `${a.name.trim().toLowerCase()}_${a.categoryId}`;
        if (!uniqueDeviceMap.has(key)) {
          uniqueDeviceMap.set(key, {
            name: a.name.trim(),
            categoryId: a.categoryId,
            unit: a.unit?.trim() || 'Cái'
          });
        }
      });

      // Lọc các thiết bị đã tồn tại trong danh sách mẫu chuẩn
      const currentPresetKeys = new Set(presetAssets.map(p => `${p.name.trim().toLowerCase()}_${p.categoryId}`));
      const toSync = Array.from(uniqueDeviceMap.values()).filter(d => !currentPresetKeys.has(`${d.name.toLowerCase()}_${d.categoryId}`));

      if (toSync.length === 0) {
        showToast('Tất cả dòng thiết bị từ danh mục tài sản thực tế đã được đồng bộ sang danh sách mẫu chuẩn rồi!', 'info');
        return;
      }

      let count = 0;
      for (const item of toSync) {
        await addDoc(collection(db, 'presetAssets'), {
          name: item.name,
          categoryId: item.categoryId,
          unit: item.unit,
          createdAt: serverTimestamp()
        });
        count++;
      }

      showToast(`Đồng bộ thành công ${count} mẫu thiết bị chuẩn từ kho tài sản thực tế đang lưu hoạt động!`, 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'presetAssets');
    }
  };

  const handleUpdateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCategory) return;
    try {
      await updateDoc(doc(db, 'assetCategories', editingCategory.id), {
        name: editingCategory.name,
        description: editingCategory.description,
        parentId: editingCategory.parentId || null
      });
      setEditingCategory(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `assetCategories/${editingCategory.id}`);
    }
  };

  const handleSaveAudit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (newAudit.id) {
        // Update
        const { id, ...auditData } = newAudit;
        await updateDoc(doc(db, 'inventories', id!), {
          ...auditData,
          updatedAt: serverTimestamp()
        });
        showToast('Đã cập nhật phiếu kiểm kê thành công!', 'success');
      } else {
        // Create
        await addDoc(collection(db, 'inventories'), {
          ...newAudit,
          createdAt: serverTimestamp()
        });
        showToast('Đã tạo phiếu kiểm kê thành công!', 'success');
      }
      setIsAuditModalOpen(false);
      setNewAudit({
        inventoryDate: format(new Date(), 'yyyy-MM-dd'),
        department: '',
        auditor: '',
        deptRepresentative: '',
        notes: '',
        assets: []
      });
    } catch (err) {
      handleFirestoreError(err, newAudit.id ? OperationType.UPDATE : OperationType.CREATE, 'inventories');
    }
  };

  const deleteInventory = async (id: string) => {
    console.log("Attempting to delete inventory document ID:", id);
    try {
      console.log("Calling deleteDoc for:", id);
      const docRef = doc(db, 'inventories', id);
      await deleteDoc(docRef);
      console.log("deleteDoc successful");
      showToast('Đã xoá phiếu kiểm kê thành công!', 'success');
    } catch (err) {
      console.error("Delete inventory error details:", err);
      handleFirestoreError(err, OperationType.DELETE, 'inventories');
    }
  };

  const mapStatusActualToSystem = (status: string): AssetStatus => {
    switch (status) {
      case 'Đang sử dụng': return 'in-use';
      case 'Dự phòng': return 'available';
      case 'Hư hỏng':
      case 'Đề nghị thanh lý':
      case 'Mất/không tìm thấy':
        return 'broken';
      case 'Chờ sửa chữa': return 'maintenance';
      default: return 'in-use';
    }
  };

  const handleSyncSelectedSummaryAssets = async () => {
    setIsSyncing(true);
    try {
      let successCount = 0;
      
      const targets = syncAllMode 
        ? filteredFlatAuditedAssets.map(item => item.syncKey)
        : selectedSummaryAssets;

      if (targets.length === 0) {
        showToast('Không có thiết bị khả dụng để đồng bộ!', 'warning');
        setIsSyncing(false);
        return;
      }
      
      const resolveDeptId = (deptIdOrName: string) => {
        if (!deptIdOrName) return '';
        const matchById = departments.find(d => d.id === deptIdOrName);
        if (matchById) return matchById.id;
        const matchByName = departments.find(d => d.name?.toLowerCase().trim() === deptIdOrName.toLowerCase().trim());
        if (matchByName) return matchByName.id;
        return deptIdOrName;
      };

      const resolveCategoryId = (catIdOrName: string) => {
        if (!catIdOrName) return '';
        const matchById = assetCategories.find(c => c.id === catIdOrName);
        if (matchById) return matchById.id;
        const matchByName = assetCategories.find(c => c.name?.toLowerCase().trim() === catIdOrName.toLowerCase().trim());
        if (matchByName) return matchByName.id;
        return catIdOrName;
      };

      const getLevels = (deptId: string) => {
        if (!deptId) return { floorId: '', buildingId: '' };
        const resolvedId = resolveDeptId(deptId);
        const unit = departments.find(d => d.id === resolvedId);
        const fId = unit?.parentId || '';
        const floorObj = departments.find(d => d.id === fId);
        const bId = floorObj?.parentId || '';
        return { floorId: fId, buildingId: bId };
      };

      for (const key of targets) {
        const item = flatAuditedAssets.find(i => i.syncKey === key);
        if (!item) continue;
        
        const inventoryTimestamp = (() => {
          if (item.inventoryCreatedAt) return item.inventoryCreatedAt;
          if (item.inventoryDate) {
            const d = new Date(item.inventoryDate);
            if (!isNaN(d.getTime())) return d;
          }
          return serverTimestamp();
        })();

        const mappedStatus = mapStatusActualToSystem(item.statusActual);
        const resolvedDeptId = resolveDeptId(item.inventoryDeptId || '');
        const resolvedCatId = resolveCategoryId(item.deviceType || '');
        const { floorId, buildingId } = getLevels(resolvedDeptId);
        
        if (item.systemAsset) {
          const oldDeptId = item.systemAsset.departmentId || '';
          
          const syncNotes = `[Đồng bộ kiểm kê ${item.inventoryDate}]: Cập nhật vị trí là ${item.locationActual}. Trạng thái thực tế: ${item.statusActual}. ${item.assetNotes || ''}`;
          
          await updateDoc(doc(db, 'assets', item.systemAsset.id), {
            departmentId: resolvedDeptId,
            floorId: floorId || null,
            buildingId: buildingId || null,
            userId: item.userActual || null,
            status: mappedStatus,
            location: item.locationActual && item.locationActual !== 'N/A' && item.locationActual !== 'Chưa rõ' ? item.locationActual : (item.systemAsset.location || ''),
            notes: item.assetNotes ? `${item.systemAsset.notes || ''}\n${syncNotes}` : (item.systemAsset.notes || ''),
            serialNumber: item.serialActual !== 'N/A' && item.serialActual && item.serialActual !== 'Chưa rõ' ? item.serialActual : (item.systemAsset.serialNumber || ''),
            updatedAt: serverTimestamp()
          });
          
          if (oldDeptId !== resolvedDeptId) {
            await logMovement(
              item.systemAsset,
              'handover',
              `Đồng bộ vị trí kiểm kê đối chiếu. Chuyển từ bộ phận cũ sang ${item.inventoryDeptName}. Vị trí ghi nhận: ${item.locationActual}`,
              {
                departmentId: resolvedDeptId,
                departmentName: item.inventoryDeptName,
                recipientId: item.userActual || '',
                serialNumber: item.serialActual !== 'N/A' && item.serialActual !== 'Chưa rõ' ? item.serialActual : item.systemAsset.serialNumber,
                notes: `Tự động luân chuyển khoa phòng qua kết quả kiểm kê`,
                createdAt: inventoryTimestamp
              }
            );
          } else {
            await logMovement(
              item.systemAsset,
              'handover',
              `Đồng bộ kiểm kê đối chiếu tài sản tại chỗ (${item.inventoryDeptName}). Cập nhật trạng thái/người dùng thực tế.`,
              {
                departmentId: resolvedDeptId,
                departmentName: item.inventoryDeptName,
                recipientId: item.userActual || '',
                serialNumber: item.serialActual !== 'N/A' && item.serialActual !== 'Chưa rõ' ? item.serialActual : item.systemAsset.serialNumber,
                notes: `Cập nhật trạng thái thành ${item.statusActual}`,
                createdAt: inventoryTimestamp
              }
            );
          }
          
          successCount++;
        } else {
          // Double check to prevent duplicate assets: check if an asset with this serial number or inventoryId already exists in our active list
          const normalizeString = (str: string) => {
            if (!str) return '';
            return str.toString().trim().toLowerCase().replace(/[^a-z0-9]/g, '');
          };

          const hasSerial = item.serialActual && item.serialActual !== 'N/A' && item.serialActual !== 'Chưa rõ';
          const normalizedSerial = hasSerial ? normalizeString(item.serialActual) : '';
          const matchBySerial = hasSerial
            ? assets.find(a => a.serialNumber && normalizeString(a.serialNumber) === normalizedSerial)
            : null;

          const hasInventoryId = item.inventoryId && item.inventoryId !== 'N/A' && item.inventoryId !== 'Chưa rõ';
          const normalizedInvId = hasInventoryId ? normalizeString(item.inventoryId) : '';
          const matchByInvId = !matchBySerial && hasInventoryId
            ? assets.find(a => a.inventoryId && normalizeString(a.inventoryId) === normalizedInvId)
            : null;

          const doubleCheckAsset = matchBySerial || matchByInvId;

          if (doubleCheckAsset) {
            // Found a match! Instead of creating a duplicate asset, update it!
            const oldDeptId = doubleCheckAsset.departmentId || '';
            const syncNotes = `[Đồng bộ kiểm kê ${item.inventoryDate}]: Cập nhật vị trí là ${item.locationActual}. Trạng thái thực tế: ${item.statusActual}. ${item.assetNotes || ''}`;
            
            await updateDoc(doc(db, 'assets', doubleCheckAsset.id), {
              departmentId: resolvedDeptId,
              floorId: floorId || null,
              buildingId: buildingId || null,
              userId: item.userActual || null,
              status: mappedStatus,
              location: item.locationActual && item.locationActual !== 'N/A' && item.locationActual !== 'Chưa rõ' ? item.locationActual : (doubleCheckAsset.location || ''),
              notes: item.assetNotes ? `${doubleCheckAsset.notes || ''}\n${syncNotes}` : (doubleCheckAsset.notes || ''),
              serialNumber: item.serialActual !== 'N/A' && item.serialActual && item.serialActual !== 'Chưa rõ' ? item.serialActual : (doubleCheckAsset.serialNumber || ''),
              updatedAt: serverTimestamp()
            });

            if (oldDeptId !== resolvedDeptId) {
              await logMovement(
                doubleCheckAsset,
                'handover',
                `Đồng bộ vị trí kiểm kê đối chiếu. Chuyển từ bộ phận cũ sang ${item.inventoryDeptName}. Vị trí ghi nhận: ${item.locationActual}`,
                {
                  departmentId: resolvedDeptId,
                  departmentName: item.inventoryDeptName,
                  recipientId: item.userActual || '',
                  serialNumber: item.serialActual !== 'N/A' && item.serialActual !== 'Chưa rõ' ? item.serialActual : doubleCheckAsset.serialNumber,
                  notes: `Tự động luân chuyển khoa phòng qua kết quả kiểm kê`,
                  createdAt: inventoryTimestamp
                }
              );
            } else {
              await logMovement(
                doubleCheckAsset,
                'handover',
                `Đồng bộ kiểm kê đối chiếu tài sản tại chỗ (${item.inventoryDeptName}). Cập nhật trạng thái/người dùng thực tế.`,
                {
                  departmentId: resolvedDeptId,
                  departmentName: item.inventoryDeptName,
                  recipientId: item.userActual || '',
                  serialNumber: item.serialActual !== 'N/A' && item.serialActual !== 'Chưa rõ' ? item.serialActual : doubleCheckAsset.serialNumber,
                  notes: `Cập nhật trạng thái thành ${item.statusActual}`,
                  createdAt: inventoryTimestamp
                }
              );
            }
            successCount++;
          } else {
            // Truly a new surplus asset! Create a brand new asset in the system.
            const newDocRef = await addDoc(collection(db, 'assets'), {
              name: item.assetName,
              type: 'hardware',
              serialNumber: item.serialActual === 'N/A' || item.serialActual === 'Chưa rõ' ? '' : item.serialActual,
              categoryId: resolvedCatId,
              status: mappedStatus,
              departmentId: resolvedDeptId,
              floorId: floorId || null,
              buildingId: buildingId || null,
              userId: item.userActual || null,
              location: item.locationActual === 'N/A' || item.locationActual === 'Chưa rõ' ? '' : item.locationActual,
              quantity: 1,
              unit: 'Cái',
              notes: `[Được thêm mới từ đồng bộ kiểm kê phát hiện thừa]: Thực tế ghi nhận tại ${item.inventoryDeptName} - Vị trí: ${item.locationActual}. ${item.assetNotes || ''}`,
              createdAt: inventoryTimestamp,
              updatedAt: inventoryTimestamp
            });
            
            await logMovement(
              { id: newDocRef.id, name: item.assetName },
              'import',
              `Thiết bị thừa kiểm kê: Thêm mới tài sản thực tế ghi nhận tại ${item.inventoryDeptName}.`,
              {
                departmentId: resolvedDeptId,
                departmentName: item.inventoryDeptName,
                recipientId: item.userActual || '',
                serialNumber: item.serialActual === 'N/A' || item.serialActual === 'Chưa rõ' ? '' : item.serialActual,
                notes: `Mã phiếu kiểm kê: ${item.inventoryId}`,
                createdAt: inventoryTimestamp
              }
            );
            
            successCount++;
          }
        }
      }
      
      showToast(`Đồng bộ thành công ${successCount} tài sản vào Sơ đồ Phân bổ!`, 'success');
      setSelectedSummaryAssets([]);
      setIsSyncModalOpen(false);
    } catch (err) {
      console.error(err);
      showToast('Có lỗi xảy ra trong quá trình đồng bộ tài sản.', 'error');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleCleanSyncAssets = async () => {
    setIsCleaningSync(true);
    try {
      // Find all assets that were newly created from inventory sync
      const syncAssetsToDelete = assets.filter(a => {
        if (!a.notes) return false;
        const notesLower = a.notes.toLowerCase();
        return (
          notesLower.includes('được thêm mới từ đồng bộ kiểm kê') ||
          notesLower.includes('thiết bị thừa kiểm kê')
        );
      });

      if (syncAssetsToDelete.length === 0) {
        showToast('Không tìm thấy tài sản nào được đồng bộ thêm mới từ kiểm kê để xóa!', 'info');
        setIsCleaningSync(false);
        return;
      }

      let deletedCount = 0;
      for (const asset of syncAssetsToDelete) {
        // Delete the asset from Firestore
        await deleteDoc(doc(db, 'assets', asset.id));
        
        // Log movement for this deletion
        await logMovement(asset, 'retire', 'Xóa tài sản trùng/thừa được tạo từ đồng bộ kiểm kê để dọn dẹp hệ thống');
        deletedCount++;
      }

      showToast(`Đã dọn dẹp sạch sẽ: Xóa thành công ${deletedCount} tài sản đồng bộ từ kiểm kê!`, 'success');
    } catch (err: any) {
      console.error(err);
      showToast('Có lỗi xảy ra khi dọn dẹp tài sản đồng bộ.', 'error');
    } finally {
      setIsCleaningSync(false);
      setShowCleanSyncConfirm(false);
    }
  };

  const printSelectedInventories = (inventoriesToPrint: any[]) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    let content = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <title>BIÊN BẢN KIỂM KÊ TÀI SẢN</title>
          <style>
            @page {
              size: A4 portrait;
              margin: 15mm 15mm 15mm 15mm;
            }
            body {
              font-family: "Times New Roman", Times, serif;
              margin: 0;
              padding: 0;
              color: #000;
              line-height: 1.5;
              font-size: 13px;
              background-color: #fff;
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
            .inventory-sheet {
              box-sizing: border-box;
              width: 100%;
              page-break-after: always;
            }
            .inventory-sheet:last-of-type {
              page-break-after: avoid;
            }
            .header-table {
              width: 100%;
              border-collapse: collapse;
              border: none;
              margin-bottom: 20px;
            }
            .header-table td {
              border: none;
              padding: 0;
              vertical-align: top;
            }
            .logo-cell {
              width: 45%;
              text-align: center;
            }
            .logo-img {
              height: 120px;
              width: auto;
              margin-bottom: 6px;
              display: block;
              margin-left: auto;
              margin-right: auto;
            }
            .hospital-name {
              font-weight: bold;
              text-transform: uppercase;
              font-size: 10.5px;
              margin: 0;
              line-height: 1.3;
            }
            .hospital-address {
              font-size: 8px;
              margin: 4px 0 0 0;
              line-height: 1.3;
              font-weight: normal;
            }
            .country-cell {
              width: 55%;
              text-align: center;
            }
            .country-title {
              font-weight: bold;
              text-transform: uppercase;
              font-size: 11px;
              margin: 0;
              line-height: 1.3;
            }
            .country-subtitle {
              font-size: 10px;
              font-weight: bold;
              margin: 4px 0 0 0;
              text-decoration: underline;
            }
            .title-block {
              text-align: center;
              margin: 25px 0 20px 0;
            }
            .main-title {
              margin: 0;
              font-size: 18px;
              font-weight: bold;
              text-transform: uppercase;
              letter-spacing: 0.5px;
            }
            .subtitle-date {
              margin: 5px 0 0 0;
              font-style: italic;
              font-size: 12.5px;
            }
            .info-section {
              margin-bottom: 18px;
              font-size: 13px;
              line-height: 1.6;
            }
            .info-p {
              margin: 3px 0;
            }
            table.content-table {
              width: 100%;
              border-collapse: collapse;
              margin: 15px 0;
              font-size: 12px;
            }
            table.content-table th {
              border: 1px solid #000;
              padding: 8px 6px;
              text-align: center;
              font-weight: bold;
              background-color: #f3f4f6;
              text-transform: uppercase;
              font-size: 10.5px;
            }
            table.content-table td {
              border: 1px solid #000;
              padding: 8px 6px;
              vertical-align: middle;
            }
            .text-center {
              text-align: center;
            }
            .note-text {
              font-style: italic;
              font-size: 11.5px;
              line-height: 1.5;
              margin: 12.5px 0 30px 0;
            }
            .footer-block {
              width: 100%;
              display: table;
              margin-top: 25px;
            }
            .signature-col {
              display: table-cell;
              width: 50%;
              text-align: center;
              font-size: 12.5px;
            }
            .sig-title {
              font-weight: bold;
              text-transform: uppercase;
              margin: 0;
            }
            .sig-note {
              font-style: italic;
              font-size: 11px;
              color: #444;
              margin: 3px 0 0 0;
            }
            .sig-space {
              height: 75px;
            }
            .sig-name {
              font-weight: bold;
              font-size: 12.5px;
              margin: 0;
            }
          </style>
        </head>
        <body>
    `;

    inventoriesToPrint.forEach(inv => {
      const parts = inv.inventoryDate.split('-');
      let dateStr = '';
      if (parts.length === 3) {
        dateStr = `Hôm nay, ngày ${parseInt(parts[2], 10)} tháng ${parseInt(parts[1], 10)} năm ${parts[0]}`;
      } else {
        const d = new Date(inv.inventoryDate || new Date());
        dateStr = `Hôm nay, ngày ${d.getDate()} tháng ${d.getMonth() + 1} năm ${d.getFullYear()}`;
      }

      content += `
        <div class="inventory-sheet">
          <table class="header-table">
            <tr>
              <td class="logo-cell">
                <img src="${LOGO_BASE64}" alt="Logo" class="logo-img">
                <p class="hospital-address">171/3 Đường Trường Chinh, Phường Đông Hưng Thuận, Thành phố Hồ Chí Minh</p>
              </td>
              <td class="country-cell">
                <p class="country-title">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</p>
                <p class="country-subtitle">Độc lập – Tự do – Hạnh phúc</p>
              </td>
            </tr>
          </table>

          <div class="title-block">
            <h2 class="main-title">BIÊN BẢN KIỂM KÊ TÀI SẢN</h2>
            <p class="subtitle-date">${dateStr}</p>
          </div>

          <div class="info-section">
            <p class="info-p"><strong>Bên A (Bên kiểm kê / Người kiểm kê):</strong> ${inv.auditor || currentUser.displayName}</p>
            <p class="info-p"><strong>Bên B (Bên được kiểm kê):</strong> Đại diện Khoa/Phòng ${departments.find(d => d.id === inv.department)?.name || inv.department} 
              ${inv.deptRepresentative ? ` - Đại diện: ${inv.deptRepresentative}` : ''}</p>
          </div>

          <table class="content-table">
            <thead>
              <tr>
                <th style="width: 5%;">TT</th>
                <th style="text-align: left; width: 40%;">TÊN TÀI SẢN / QUY CÁCH</th>
                <th style="width: 10%;">SL</th>
                <th style="width: 12%;">ĐVT</th>
                <th style="text-align: left; width: 33%;">Ghi chú thiết bị</th>
              </tr>
            </thead>
            <tbody>
              ${inv.assets && inv.assets.length > 0 ? inv.assets.map((a: any, i: number) => {
                const matchedAst = assets.find(ast => ast.id === a.assetName);
                const displayName = matchedAst ? matchedAst.name : (a.assetName || '');
                const displayCat = assetCategories.find(c => c.id === a.deviceType) 
                  ? getFullCategoryPath(a.deviceType) 
                  : (a.deviceType || 'N/A');
                return `
                <tr>
                  <td class="text-center">${i + 1}</td>
                  <td>
                    <span style="font-weight: bold; font-size: 12.5px;">${displayName}</span>
                    <span style="display: block; font-size: 9.5px; color: #444; margin-top: 2.5px;">
                      Loại: ${displayCat}${a.serialActual ? ` | S/N thực tế: ${a.serialActual}` : ''}
                      ${a.location ? ` | Vị trí: ${a.location}` : ''}
                    </span>
                  </td>
                  <td class="text-center" style="font-weight: bold;">1</td>
                  <td class="text-center">Cái</td>
                  <td>${a.notes || ''}</td>
                </tr>
                `;
              }).join('') : `
                <tr>
                  <td colspan="5" class="text-center" style="padding: 20px; font-style: italic; color: #666;">Không có tài sản nào trong danh sách kiểm kê này.</td>
                </tr>
              `}
            </tbody>
          </table>

          ${inv.notes ? `
          <div style="margin: 15px 0; border: 1.5px dashed #000; padding: 10px; font-size: 12px; background-color: #fafafa;">
            <strong>Ghi chú bổ sung:</strong> ${inv.notes}
          </div>
          ` : ''}

          <p class="note-text">
            * Ghi chú: Các bên cùng tiến hành thực hiện kiểm kê tài sản/ trang thiết bị hiện có tại bộ phận như trên. Người kiểm kê và Đại diện Khoa/Phòng cam kết, xác nhận và hoàn toàn chịu trách nhiệm về tính trung thực, chính xác của kết quả kiểm kê.
          </p>

          <div class="footer-block">
            <div class="signature-col">
              <p class="sig-title">ĐẠI DIỆN KHOA/PHÒNG (Bên B)</p>
              <p class="sig-note">(Ký và ghi rõ họ tên)</p>
              <div class="sig-space"></div>
              <p class="sig-name">${inv.deptRepresentative || '................................................'}</p>
            </div>
            <div class="signature-col">
              <p class="sig-title">NGƯỜI KIỂM KÊ (Bên A)</p>
              <p class="sig-note">(Ký và ghi rõ họ tên)</p>
              <div class="sig-space"></div>
              <p class="sig-name">${inv.auditor || currentUser.displayName}</p>
            </div>
          </div>
        </div>
      `;
    });

    content += `
          <script>
            window.onload = function() {
              window.print();
              setTimeout(function() { window.close(); }, 1200);
            };
          </script>
        </body>
      </html>
    `;

    printWindow.document.write(content);
    printWindow.document.close();
  };

  const addBatchImportRow = () => {
    setBatchImportAssets([
      ...batchImportAssets,
      { name: '', categoryId: '', serialNumber: '', inventoryId: generateSystemCode('MKK'), quantity: 1, unit: 'Cái', status: 'available', notes: '', isCustom: false, departmentId: '', userId: '' }
    ]);
  };

  const removeBatchImportRow = (index: number) => {
    setBatchImportAssets(batchImportAssets.filter((_, i) => i !== index));
  };

  const updateBatchImportRow = (index: number, field: string, val: any) => {
    setBatchImportAssets(batchImportAssets.map((row, i) => {
      if (i === index) {
        const updated = { ...row, [field]: val };
        if (field === 'name') {
          const matchedPreset = presetAssets.find(p => p.name.toLowerCase().trim() === String(val).toLowerCase().trim());
          const matched = assets.find(a => a.name.toLowerCase().trim() === String(val).toLowerCase().trim());
          if (matchedPreset) {
            updated.categoryId = matchedPreset.categoryId || updated.categoryId;
            updated.unit = matchedPreset.unit || updated.unit;
          } else if (matched) {
            updated.categoryId = matched.categoryId || updated.categoryId;
            updated.unit = matched.unit || updated.unit;
          }
        }
        return updated;
      }
      return row;
    }));
  };

  const addAssetToBatchExport = () => {
    if (!selectedBatchExportAssetId) return;
    const asset = warehouseAssets.find(a => a.id === selectedBatchExportAssetId);
    if (!asset) return;
    const maxQty = asset.quantity || 1;
    if (selectedBatchExportQty <= 0) {
      showToast('Số lượng phải lớn hơn 0', 'error');
      return;
    }
    if (selectedBatchExportQty > maxQty) {
      showToast(`Không đủ số lượng trong kho! Tối đa: ${maxQty}`, 'error');
      return;
    }
    
    const existingIndex = batchExportAssets.findIndex(b => b.assetId === selectedBatchExportAssetId);
    if (existingIndex > -1) {
      const currentBatchQty = batchExportAssets[existingIndex].quantity;
      if (currentBatchQty + selectedBatchExportQty > maxQty) {
        showToast(`Tổng số lượng xuất cho thiết bị này vượt quá số tồn kho (${maxQty})`, 'error');
        return;
      }
      setBatchExportAssets(
        batchExportAssets.map((item, idx) => 
          idx === existingIndex ? { ...item, quantity: item.quantity + selectedBatchExportQty } : item
        )
      );
    } else {
      setBatchExportAssets([...batchExportAssets, { 
        assetId: selectedBatchExportAssetId, 
        name: asset.name, 
        serialNumber: asset.serialNumber || '', 
        unit: asset.unit || 'Cái', 
        maxQty, 
        quantity: selectedBatchExportQty 
      }]);
    }
    setSelectedBatchExportAssetId('');
    setSelectedBatchExportQty(1);
  };

  const removeAssetFromBatchExport = (assetId: string) => {
    setBatchExportAssets(batchExportAssets.filter(item => item.assetId !== assetId));
  };

  // -- XỬ LÝ XUẤT KHO (PHÂN BỔ, THANH LÝ, HỎNG) --
  // Hàm này xử lý việc mang thiết bị trong kho tổng ra sử dụng hoặc chuyển tiếp
  const handleExportStock = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (exportMode === 'single') {
        // Kiểm tra đầu vào chế độ đơn lẻ
        if (!exportAssetId) {
          showToast('Vui lòng chọn tài sản để xuất kho!', 'error');
          return;
        }
        const warehouseAsset = assets.find(a => a.id === exportAssetId);
        if (!warehouseAsset) {
          showToast('Không tìm thấy tài sản trong kho!', 'error');
          return;
        }
        if (exportQuantity <= 0) {
          showToast('Số lượng xuất kho phải lớn hơn 0!', 'error');
          return;
        }
        const originalQty = warehouseAsset.quantity || 1;
        if (exportQuantity > originalQty) {
          showToast(`Không đủ số lượng trong kho! Tối đa: ${originalQty}`, 'error');
          return;
        }

        // Cập nhật số lượng của tài sản trong kho tổng hiện tại
        await updateDoc(doc(db, 'assets', exportAssetId), {
          quantity: Math.max(0, originalQty - exportQuantity),
          updatedAt: serverTimestamp()
        });

        // Tạo bản ghi mới dựa trên hình thức xuất
        if (exportType === 'allocation') {
          if (!exportDeptId) {
            showToast('Vui lòng chọn bộ phận tiếp nhận!', 'error');
            return;
          }
          const toDeptName = departments.find(d => d.id === exportDeptId)?.name || 'Chưa rõ';
          
          // Tạo tài sản được cấp phát mới tại phòng ban
          await addDoc(collection(db, 'assets'), {
            name: warehouseAsset.name,
            type: warehouseAsset.type,
            serialNumber: warehouseAsset.serialNumber,
            categoryId: warehouseAsset.categoryId,
            status: 'in-use',
            departmentId: exportDeptId,
            userId: exportUserId || null,
            quantity: exportQuantity,
            unit: warehouseAsset.unit || 'Cái',
            notes: exportNotes || '',
            purchaseDate: warehouseAsset.purchaseDate || null,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          });

          // Ghi nhận nhật ký di chuyển
          const movementId = await logMovement(
            warehouseAsset,
            'handover',
            `Cấp phát thiết bị về khoa phòng ${toDeptName}. Ghi chú: ${exportNotes}`,
            {
              quantity: exportQuantity,
              unit: warehouseAsset.unit || 'Cái',
              departmentId: exportDeptId,
              recipientId: exportUserId || '',
              notes: exportNotes
            }
          );

          if (movementId) {
            setSelectedMovement({
              id: movementId,
              assetId: warehouseAsset.id,
              assetName: warehouseAsset.name,
              type: 'handover',
              details: `Cấp phát thiết bị về khoa phòng ${toDeptName}. Ghi chú: ${exportNotes}`,
              userId: currentUser.uid,
              userName: currentUser.displayName,
              createdAt: null,
              quantity: exportQuantity,
              unit: warehouseAsset.unit || 'Cái',
              serialNumber: warehouseAsset.serialNumber || '',
              notes: exportNotes,
              documentUrl: ''
            });
            setIsMovementDetailOpen(true);
          }
          showToast('Đã xuất kho bàn giao về khoa phòng thành công!', 'success');
        } else if (exportType === 'liquidate') {
          // Ghi nhận thanh lý tài sản
          await addDoc(collection(db, 'assets'), {
            name: warehouseAsset.name,
            type: warehouseAsset.type,
            serialNumber: warehouseAsset.serialNumber,
            categoryId: warehouseAsset.categoryId,
            status: 'broken',
            isLiquidated: true,
            quantity: exportQuantity,
            unit: warehouseAsset.unit || 'Cái',
            notes: `[ĐÃ THANH LÝ]: ${exportNotes || ''}`,
            purchaseDate: warehouseAsset.purchaseDate || null,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          });

          const movementId = await logMovement(
            warehouseAsset,
            'retire',
            `Thanh lý tài sản phế phẩm trực tiếp từ kho tổng. Lý do: ${exportNotes || 'Không có'}`,
            {
              quantity: exportQuantity,
              unit: warehouseAsset.unit || 'Cái',
              notes: exportNotes
            }
          );
          
          if (movementId) {
            setSelectedMovement({
              id: movementId,
              assetId: warehouseAsset.id,
              assetName: warehouseAsset.name,
              type: 'retire',
              details: `Thanh lý tài sản từ kho tổng. Lí do: ${exportNotes || ''}`,
              userId: currentUser.uid,
              userName: currentUser.displayName,
              createdAt: null,
              quantity: exportQuantity,
              unit: warehouseAsset.unit || 'Cái',
              serialNumber: warehouseAsset.serialNumber || '',
              notes: exportNotes,
              documentUrl: ''
            });
            setIsMovementDetailOpen(true);
          }
          showToast('Đã xuất kho thanh lý thành công!', 'success');
        } else if (exportType === 'broken') {
          // Báo lỗi hỏng chuyển về kho hỏng / bảo trì
          await addDoc(collection(db, 'assets'), {
            name: warehouseAsset.name,
            type: warehouseAsset.type,
            serialNumber: warehouseAsset.serialNumber,
            categoryId: warehouseAsset.categoryId,
            status: 'broken',
            quantity: exportQuantity,
            unit: warehouseAsset.unit || 'Cái',
            notes: `[BÁO LỖI HỎNG TRỰC TIẾP TỪ KHO]: ${exportNotes || ''}`,
            purchaseDate: warehouseAsset.purchaseDate || null,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          });

          const movementId = await logMovement(
            warehouseAsset,
            'retire',
            `Báo lỗi hỏng trực tiếp từ kho tổng. Ghi chú: ${exportNotes || 'Không có'}`,
            {
              quantity: exportQuantity,
              unit: warehouseAsset.unit || 'Cái',
              notes: exportNotes
            }
          );

          if (movementId) {
            setSelectedMovement({
              id: movementId,
              assetId: warehouseAsset.id,
              assetName: warehouseAsset.name,
              type: 'retire',
              details: `Báo lỗi hỏng từ kho tổng. Ghi chú: ${exportNotes || ''}`,
              userId: currentUser.uid,
              userName: currentUser.displayName,
              createdAt: null,
              quantity: exportQuantity,
              unit: warehouseAsset.unit || 'Cái',
              serialNumber: warehouseAsset.serialNumber || '',
              notes: exportNotes,
              documentUrl: ''
            });
            setIsMovementDetailOpen(true);
          }
          showToast('Đã khai báo hỏng tài sản thành công!', 'success');
        }
      } else {
        // Chế độ lô (BATCH) xuất nhiều thiết bị một lúc
        if (batchExportAssets.length === 0) {
          showToast('Vui lòng thêm ít nhất một tài sản vào bảng xuất!', 'error');
          return;
        }
        if (exportType === 'allocation' && !exportDeptId) {
          showToast('Vui lòng chọn bộ phận tiếp nhận!', 'error');
          return;
        }

        const toDeptName = exportDeptId ? (departments.find(d => d.id === exportDeptId)?.name || 'Chưa rõ') : '';

        for (const item of batchExportAssets) {
          const warehouseAsset = assets.find(a => a.id === item.assetId);
          if (!warehouseAsset) continue;
          
          const originalQty = warehouseAsset.quantity || 1;
          const currentExportQty = item.quantity || 1;

          // Giảm số lượng tồn kho
          await updateDoc(doc(db, 'assets', item.assetId), {
            quantity: Math.max(0, originalQty - currentExportQty),
            updatedAt: serverTimestamp()
          });

          if (exportType === 'allocation') {
            // Thêm mới tài sản thuộc khoa phòng tiếp quản
            await addDoc(collection(db, 'assets'), {
              name: warehouseAsset.name,
              type: warehouseAsset.type,
              serialNumber: warehouseAsset.serialNumber,
              categoryId: warehouseAsset.categoryId,
              status: 'in-use',
              departmentId: exportDeptId,
              userId: exportUserId || null,
              quantity: currentExportQty,
              unit: warehouseAsset.unit || 'Cái',
              notes: exportNotes || '',
              purchaseDate: warehouseAsset.purchaseDate || null,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp()
            });

            // Ghi nhận lịch sử bàn giao lô thiết bị
            await logMovement(
              warehouseAsset,
              'handover',
              `Cấp phát tài sản lô về phòng ${toDeptName}. Ghi chú: ${exportNotes}`,
              {
                quantity: currentExportQty,
                unit: warehouseAsset.unit || 'Cái',
                departmentId: exportDeptId,
                recipientId: exportUserId || '',
                notes: exportNotes
              }
            );
          } else if (exportType === 'liquidate') {
            await addDoc(collection(db, 'assets'), {
              name: warehouseAsset.name,
              type: warehouseAsset.type,
              serialNumber: warehouseAsset.serialNumber,
              categoryId: warehouseAsset.categoryId,
              status: 'broken',
              isLiquidated: true,
              quantity: currentExportQty,
              unit: warehouseAsset.unit || 'Cái',
              notes: `[THANH LÝ LÔ]: ${exportNotes || ''}`,
              purchaseDate: warehouseAsset.purchaseDate || null,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp()
            });

            await logMovement(
              warehouseAsset,
              'retire',
              `Thanh lý tài sản lô trực tiếp từ kho. Lý do: ${exportNotes || 'Không có'}`,
              {
                quantity: currentExportQty,
                unit: warehouseAsset.unit || 'Cái',
                notes: exportNotes
              }
            );
          } else if (exportType === 'broken') {
            await addDoc(collection(db, 'assets'), {
              name: warehouseAsset.name,
              type: warehouseAsset.type,
              serialNumber: warehouseAsset.serialNumber,
              categoryId: warehouseAsset.categoryId,
              status: 'broken',
              quantity: currentExportQty,
              unit: warehouseAsset.unit || 'Cái',
              notes: `[HỎNG LÔ TRỰC TIẾP TỪ KHO]: ${exportNotes || ''}`,
              purchaseDate: warehouseAsset.purchaseDate || null,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp()
            });

            await logMovement(
              warehouseAsset,
              'retire',
              `Báo hỏng lô trực tiếp từ kho. Ghi chú: ${exportNotes || 'Không có'}`,
              {
                quantity: currentExportQty,
                unit: warehouseAsset.unit || 'Cái',
                notes: exportNotes
              }
            );
          }
        }

        showToast(`Đã thực hiện xuất kho thành công lô thiết bị!`, 'success');
        setBatchExportAssets([]);
      }

      setIsExportModalOpen(false);
      setExportAssetId('');
      setExportQuantity(1);
      setExportNotes('');
    } catch (err) {
      console.error(err);
      showToast('Có lỗi xảy ra khi thực hiện xuất kho!', 'error');
    }
  };

  // -- XỬ LÝ THU HỒI TÀI SẢN --
  // Đưa thiết bị từ trạng thái đang sử dụng tại phòng khoa về lại kho tổng, gỡ thông tin phòng ban (Hỗ trợ thu hồi hàng loạt)
  const handleReturnStock = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const selectedAssetsToReturn = Object.entries(selectedReturnAssets)
        .filter(([id, data]) => {
          const val = data as { checked: boolean; quantity: number };
          return val && val.checked && val.quantity > 0;
        })
        .map(([id, data]) => {
          const val = data as { checked: boolean; quantity: number };
          return { id, quantity: val.quantity };
        });

      if (selectedAssetsToReturn.length === 0) {
        showToast('Vui lòng chọn ít nhất một thiết bị để thu hồi!', 'error');
        return;
      }

      if (!returnDeptId) {
        showToast('Vui lòng chọn khoa / phòng trước!', 'error');
        return;
      }

      const fromDeptName = departments.find(d => d.id === returnDeptId)?.name || 'Chưa rõ';

      // 1. Tạo mã phiếu thu hồi dùng chung cho cả lô giao dịch
      const bulkVoucherId = generateSystemCode('PT');
      let representativeMovementId = '';
      let totalReturnQuantity = 0;

      for (const item of selectedAssetsToReturn) {
        const allocatedAsset = assets.find(a => a.id === item.id);
        if (!allocatedAsset) continue;

        const returnQty = item.quantity;
        const originalQty = allocatedAsset.quantity || 1;

        if (returnQty <= 0 || returnQty > originalQty) continue;

        totalReturnQuantity += returnQty;
        const finalAllocatedQty = originalQty - returnQty;

        if (finalAllocatedQty === 0) {
          // Gộp vào bản ghi ở kho tổng sẵn có hoặc cập nhật dòng hiện tại về kho tổng
          const matchedWarehouseAsset = assets.find(a => 
            !a.isLiquidated && 
            !a.departmentId && 
            a.categoryId === allocatedAsset.categoryId && 
            a.name === allocatedAsset.name && 
            a.serialNumber === allocatedAsset.serialNumber
          );

          if (matchedWarehouseAsset) {
            await updateDoc(doc(db, 'assets', matchedWarehouseAsset.id), {
              quantity: (matchedWarehouseAsset.quantity || 0) + returnQty,
              updatedAt: serverTimestamp()
            });
            await deleteDoc(doc(db, 'assets', item.id));
          } else {
            await updateDoc(doc(db, 'assets', item.id), {
              departmentId: '', 
              userId: null,
              status: 'available',
              notes: returnNotes ? `${allocatedAsset.notes || ''}\n[Thu hồi]: ${returnNotes}` : (allocatedAsset.notes || ''),
              updatedAt: serverTimestamp()
            });
          }
        } else {
          // Thu hồi một phần
          await updateDoc(doc(db, 'assets', item.id), {
            quantity: finalAllocatedQty,
            updatedAt: serverTimestamp()
          });

          const matchedWarehouseAsset = assets.find(a => 
            !a.isLiquidated && 
            !a.departmentId && 
            a.categoryId === allocatedAsset.categoryId && 
            a.name === allocatedAsset.name && 
            a.serialNumber === allocatedAsset.serialNumber
          );

          if (matchedWarehouseAsset) {
            await updateDoc(doc(db, 'assets', matchedWarehouseAsset.id), {
              quantity: (matchedWarehouseAsset.quantity || 0) + returnQty,
              updatedAt: serverTimestamp()
            });
          } else {
            await addDoc(collection(db, 'assets'), {
              name: allocatedAsset.name,
              type: allocatedAsset.type,
              serialNumber: allocatedAsset.serialNumber,
              categoryId: allocatedAsset.categoryId,
              status: 'available',
              departmentId: '',
              userId: null,
              quantity: returnQty,
              unit: allocatedAsset.unit || 'Cái',
              notes: returnNotes ? `[Thu hồi từ phòng ${fromDeptName}]: ${returnNotes}` : '',
              purchaseDate: allocatedAsset.purchaseDate || null,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp()
            });
          }
        }

        const recipientIdField = returnRecipientId === 'custom' ? '' : returnRecipientId;
        const recipientNameField = returnRecipientName;

        // Nhật ký luân chuyển sử dụng chung mã phiếu voucher
        const movementId = await logMovement(
          allocatedAsset, 
          'return', 
          `Thu hồi thiết bị về kho cứu trợ từ phòng ${fromDeptName}. Lý do: ${returnNotes || 'Không có'}`, 
          {
            quantity: returnQty,
            unit: allocatedAsset.unit || 'Cái',
            departmentId: allocatedAsset.departmentId,
            recipientId: recipientIdField,
            recipientName: recipientNameField,
            notes: returnNotes,
            voucherId: bulkVoucherId
          }
        );

        if (movementId && !representativeMovementId) {
          representativeMovementId = movementId;
        }
      }

      showToast(`Đã thu hồi thành công ${selectedAssetsToReturn.length} thiết bị từ khoa phòng ${fromDeptName} về kho tổng!`, 'success');

      if (representativeMovementId) {
        setSelectedMovement({
          id: representativeMovementId,
          assetId: 'multiple',
          assetName: 'Thu hồi thiết bị liên khoa phòng',
          type: 'return',
          details: `Thu hồi tài sản từ phòng ${fromDeptName}. Lý do: ${returnNotes || ''}`,
          userId: currentUser.uid,
          userName: currentUser.displayName,
          createdAt: null,
          quantity: totalReturnQuantity,
          unit: 'Thiết bị',
          serialNumber: '',
          notes: returnNotes,
          documentUrl: '',
          voucherId: bulkVoucherId,
          recipientId: returnRecipientId === 'custom' ? '' : returnRecipientId,
          recipientName: returnRecipientName,
          departmentId: returnDeptId,
          departmentName: fromDeptName
        });
        setIsMovementDetailOpen(true);
      }

      // Reset form states
      setIsReturnModalOpen(false);
      setReturnDeptId('');
      setReturnAssetId('');
      setReturnQuantity(1);
      setReturnNotes('');
      setReturnAssetSearch('');
      setSelectedReturnAssets({});
      setReturnRecipientId('');
      setReturnRecipientName('');
      setIsCustomReturnRecipient(false);
    } catch (error) {
      console.error(error);
      showToast('Có lỗi xảy ra trong quá trình thu hồi tài sản!', 'error');
    }
  };

  // -- XỬ LÝ LUÂN CHUYỂN TÀI SẢN --
  // Chuyển trực tiếp thiết bị từ Khoa phòng A sang Khoa phòng B (không cần thông qua nhập kho trung gian)
  const handleTransferStock = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (!transferAssetId) {
        showToast('Vui lòng chọn tài sản để luân chuyển!', 'error');
        return;
      }
      if (!transferToDeptId) {
        showToast('Vui lòng chọn phòng ban tiếp nhận mới!', 'error');
        return;
      }

      const sourceAsset = assets.find(a => a.id === transferAssetId);
      if (!sourceAsset) {
        showToast('Không tìm thấy tài sản nguồn!', 'error');
        return;
      }

      if (transferQuantity <= 0) {
        showToast('Số lượng luân chuyển phải lớn hơn 0!', 'error');
        return;
      }

      const originalQty = sourceAsset.quantity || 1;
      if (transferQuantity > originalQty) {
        showToast(`Số lượng luân chuyển vượt quá lượng hiện có (${originalQty})!`, 'error');
        return;
      }

      const fromDeptName = departments.find(d => d.id === sourceAsset.departmentId)?.name || 'Chưa rõ';
      const toDeptName = departments.find(d => d.id === transferToDeptId)?.name || 'Chưa rõ';
      const toUserName = transferToUserId ? (users.find(u => u.uid === transferToUserId)?.displayName || '') : '';

      // 1. Cập nhật cơ sở dữ liệu phân bổ
      if (transferQuantity === originalQty) {
        // Chuyển toàn bộ lượng thiết bị này: Đổi trực tiếp phòng ban sở hữu & người dùng
        await updateDoc(doc(db, 'assets', transferAssetId), {
          departmentId: transferToDeptId,
          userId: transferToUserId || null,
          status: 'in-use',
          notes: transferNotes ? `${sourceAsset.notes || ''}\n[Luân chuyển từ ${fromDeptName} sang ${toDeptName}]: ${transferNotes}` : (sourceAsset.notes || ''),
          updatedAt: serverTimestamp()
        });
      } else {
        // Luân chuyển một phần số lượng:
        // A. Giảm số lượng của tài sản ở phòng ban gốc
        await updateDoc(doc(db, 'assets', transferAssetId), {
          quantity: originalQty - transferQuantity,
          updatedAt: serverTimestamp()
        });

        // B. Tạo dòng thiết bị phân bổ mới tinh cho phòng ban đích
        await addDoc(collection(db, 'assets'), {
          name: sourceAsset.name,
          type: sourceAsset.type,
          serialNumber: sourceAsset.serialNumber,
          categoryId: sourceAsset.categoryId,
          status: 'in-use',
          departmentId: transferToDeptId,
          userId: transferToUserId || null,
          quantity: transferQuantity,
          unit: sourceAsset.unit || 'Cái',
          notes: transferNotes ? `[Luân chuyển từ phòng ${fromDeptName}]: ${transferNotes}` : '',
          purchaseDate: sourceAsset.purchaseDate || null,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      }

      // 2. Ghi nhật ký dịch động giao dịch
      const details = `Luân chuyển thiết bị giữa các phòng ban: Từ phòng [${fromDeptName}] sang phòng [${toDeptName}]. Nhân sự sử dụng: ${toUserName || 'Tập thể phòng ban'}. Lý do: ${transferNotes || 'Không có'}`;
      const movementId = await logMovement(
        sourceAsset,
        'handover', // Handover để hiển thị Biên bản và in ấn
        details,
        {
          quantity: transferQuantity,
          unit: sourceAsset.unit || 'Cái',
          departmentId: transferToDeptId,
          recipientId: transferToUserId || '',
          notes: transferNotes
        }
      );

      showToast(`Đã luân chuyển thành công ${transferQuantity} thiết bị đến phòng ${toDeptName}!`, 'success');

      if (movementId) {
        setSelectedMovement({
          id: movementId,
          assetId: sourceAsset.id,
          assetName: sourceAsset.name,
          type: 'handover',
          details: details,
          userId: currentUser.uid,
          userName: currentUser.displayName,
          createdAt: null,
          quantity: transferQuantity,
          unit: sourceAsset.unit || 'Cái',
          serialNumber: sourceAsset.serialNumber || '',
          notes: transferNotes,
          documentUrl: ''
        });
        setIsMovementDetailOpen(true);
      }

      // Reset form
      setIsTransferModalOpen(false);
      setTransferFromDeptId('');
      setTransferAssetId('');
      setTransferQuantity(1);
      setTransferToDeptId('');
      setTransferToUserId('');
      setTransferNotes('');
    } catch (error) {
      console.error(error);
      showToast('Có lỗi xảy ra trong quá trình luân chuyển tài sản!', 'error');
    }
  };


  const handleCreateAsset = async (mode: 'single' | 'batch', formAsset: any, bulkAssets: any[]) => {
    try {
      if (mode === 'batch') {
        if (bulkAssets.length === 0) {
          showToast('Vui lòng thêm ít nhất một tài sản vào bảng', 'error');
          return;
        }
        for (const [idx, item] of bulkAssets.entries()) {
          if (!item.name.trim()) {
            showToast(`Hàng số ${idx + 1}: Vui lòng nhập tên tài sản`, 'error');
            return;
          }
          if (!item.categoryId) {
            showToast(`Hàng số ${idx + 1}: Vui lòng chọn danh mục tài sản`, 'error');
            return;
          }
          if (item.quantity <= 0) {
            showToast(`Hàng số ${idx + 1}: Số lượng phải lớn hơn 0`, 'error');
            return;
          }
        }

        // Save batch
        const finalVoucherId = formAsset.voucherId?.trim() || generateSystemCode('PN');
        for (const item of bulkAssets) {
          const targetDeptId = item.departmentId !== undefined && item.departmentId !== '' ? item.departmentId : (formAsset.departmentId || '');
          const targetUserId = item.userId !== undefined && item.userId !== '' ? item.userId : (formAsset.userId || null);
          const finalStatus = targetDeptId ? 'in-use' : (item.status || 'available');

          const docRef = await addDoc(collection(db, 'assets'), {
            name: item.name,
            categoryId: item.categoryId,
            serialNumber: item.serialNumber || '',
            inventoryId: item.inventoryId?.trim() || generateSystemCode('MKK'),
            quantity: item.quantity,
            unit: item.unit || 'Cái',
            status: finalStatus,
            notes: item.notes || '',
            type: formAsset.type || 'hardware',
            departmentId: targetDeptId,
            userId: targetUserId,
            purchaseDate: formAsset.purchaseDate || null,
            content: formAsset.content || '',
            voucherDate: formAsset.voucherDate || null,
            voucherId: finalVoucherId,
            prNumber: formAsset.prNumber || '',
            poNumber: formAsset.poNumber || '',
            documentUrl: formAsset.documentUrl || '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          });

          await logMovement({ id: docRef.id, name: item.name }, 'import', `Nhập mới tài sản (Lô hàng): ${item.name}`, {
            quantity: item.quantity,
            unit: item.unit || 'Cái',
            serialNumber: item.serialNumber || '',
            departmentId: targetDeptId,
            recipientId: targetUserId || '',
            notes: item.notes || ''
          });
        }

        showToast(`Đã nhập kho thành công ${bulkAssets.length} tài sản!`, 'success');
        setIsModalOpen(false);
      } else {
        const finalVoucherId = formAsset.voucherId?.trim() || generateSystemCode('PN');
        const finalInventoryId = formAsset.inventoryId?.trim() || generateSystemCode('MKK');
        const docRef = await addDoc(collection(db, 'assets'), {
          ...formAsset,
          voucherId: finalVoucherId,
          inventoryId: finalInventoryId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
        
        const movementId = await logMovement({ id: docRef.id, ...formAsset, voucherId: finalVoucherId, inventoryId: finalInventoryId }, 'import', `Nhập mới tài sản: ${formAsset.name}`, {
          quantity: formAsset.quantity || 1,
          unit: formAsset.unit || 'Cái',
          serialNumber: formAsset.serialNumber || '',
          notes: formAsset.notes || ''
        });

        if (movementId) {
          setSelectedMovement({
            id: movementId,
            assetId: docRef.id,
            assetName: formAsset.name,
            type: 'import',
            details: `Nhập mới tài sản: ${formAsset.name}`,
            userId: currentUser.uid,
            userName: currentUser.displayName,
            createdAt: null,
            quantity: formAsset.quantity || 1,
            unit: formAsset.unit || 'Cái',
            serialNumber: formAsset.serialNumber || '',
            notes: formAsset.notes || '',
            documentUrl: ''
          });
          setIsMovementDetailOpen(true);
        }

        setIsModalOpen(false);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'assets');
    }
  };

  const handleDeleteAsset = async () => {
    if (!editingAsset) return;
    try {
      await deleteDoc(doc(db, 'assets', editingAsset.id));
      await logMovement(editingAsset, 'retire', 'Xóa tài sản khỏi hệ thống');
      showToast('Đã xóa tài sản', 'success');
      setEditingAsset(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `assets/${editingAsset.id}`);
    } finally {
      setShowDeleteConfirm(false);
    }
  };

  const handleDeleteCategory = async () => {
    if (!deleteCategoryConfirmId) return;
    try {
      await updateDoc(doc(db, 'assetCategories', deleteCategoryConfirmId), { deleted: true });
      showToast('Đã xóa danh mục', 'success');
      setDeleteCategoryConfirmId(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `assetCategories/${deleteCategoryConfirmId}`);
    }
  };

  const handleUpdateAsset = async (updatedAsset: Asset) => {
    try {
      const oldAsset = assets.find(a => a.id === updatedAsset.id);
      await updateDoc(doc(db, 'assets', updatedAsset.id), {
        ...updatedAsset,
        updatedAt: serverTimestamp()
      });

      if (oldAsset) {
        if (oldAsset.departmentId !== updatedAsset.departmentId) {
          const deptName = updatedAsset.departmentId ? getFullDeptPath(updatedAsset.departmentId) : 'Kho tổng';
          await logMovement(updatedAsset, 'handover', `Bàn giao/Chuyển kho: ${deptName}`);
        }
        if (oldAsset.userId !== updatedAsset.userId) {
          const userName = updatedAsset.userId ? users.find(u => u.uid === updatedAsset.userId)?.displayName : 'Trả máy';
          await logMovement(updatedAsset, updatedAsset.userId ? 'handover' : 'return', `Người sử dụng: ${userName}`);
        }
        if (oldAsset.status !== updatedAsset.status) {
          await logMovement(updatedAsset, 'return', `Trạng thái: ${updatedAsset.status}`);
        }
      }

      setEditingAsset(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `assets/${updatedAsset.id}`);
    }
  };

  const printHandoverReport = (asset: Asset) => {
    const user = users.find(u => u.uid === asset.userId);
    const dept = departments.find(d => d.id === asset.departmentId);
    
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const html = `
      <html>
        <head>
          <title>BIÊN BẢN BÀN GIAO TÀI SẢN</title>
          <style>
            body { font-family: 'Times New Roman', serif; padding: 40px; color: #333; line-height: 1.6; }
            .header { text-align: center; margin-bottom: 30px; }
            .header h1 { margin: 0; font-size: 20px; text-transform: uppercase; }
            .header p { margin: 5px 0; font-size: 14px; }
            .content { margin-top: 40px; }
            .section-title { font-weight: bold; text-decoration: underline; margin-bottom: 15px; display: block; }
            table { width: 100%; border-collapse: collapse; margin: 20px 0; }
            th, td { border: 1px solid #000; padding: 10px; text-align: left; }
            .footer { margin-top: 60px; display: flex; justify-content: space-between; }
            .signature { text-align: center; width: 45%; }
            .signature h3 { font-size: 14px; margin-bottom: 80px; }
            @media print { .no-print { display: none; } }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</h1>
            <p>Độc lập - Tự do - Hạnh phúc</p>
            <div style="margin: 20px 0; border-top: 1px solid #000; width: 100px; display: inline-block;"></div>
            <h1>BIÊN BẢN BÀN GIAO THIẾT BỊ CNTT</h1>
            <p>Ngày ...... tháng ...... năm 202...</p>
          </div>

          <div class="content">
            <p>Hôm nay, tại Phòng CNTT, chúng tôi gồm:</p>
            <p><strong>BÊN GIAO (PHÒNG CNTT):</strong> ${currentUser.displayName}</p>
            <p><strong>BÊN NHẬN (KHOA/PHÒNG):</strong> ${getFullDeptPath(asset.departmentId)}</p>
            <p><strong>NGƯỜI TIẾP NHẬN:</strong> ${user?.displayName || '...........................................'}</p>

            <span class="section-title">NỘI DUNG BÀN GIAO:</span>
            <table>
              <thead>
                <tr>
                  <th>STT</th>
                  <th>Tên thiết bị</th>
                  <th>Serial Number</th>
                  <th>Tình trạng</th>
                  <th>Ghi chú</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>1</td>
                  <td>${asset.name}</td>
                  <td>${asset.serialNumber || 'N/A'}</td>
                  <td>${asset.status === 'in-use' ? 'Hoạt động tốt' : 'Mới'}</td>
                  <td>${asset.notes || ''}</td>
                </tr>
              </tbody>
            </table>
            
            <p>Hai bên thống nhất bàn giao thiết bị nêu trên. Bên nhận có trách nhiệm quản lý, bảo quản và sử dụng đúng mục đích theo quy định của bệnh viện.</p>
          </div>

          <div class="footer">
            <div class="signature">
              <h3>BÊN NHẬN</h3>
              <p>(Ký, ghi rõ họ tên)</p>
            </div>
            <div class="signature">
              <h3>BÊN GIAO</h3>
              <p>(Ký, ghi rõ họ tên)</p>
            </div>
          </div>
          <script>
            window.onload = () => {
              window.print();
              setTimeout(() => { window.close(); }, 1000);
            }
          </script>
        </body>
      </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
  };

  const printXNTReport = (startDate: string, endDate: string) => {
    const reportMovements = movements.filter(m => {
      const date = parseCreatedAt(m.createdAt);
      if (!date) return false;
      const start = new Date(startDate);
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      return date >= start && date <= end;
    });

    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const html = `
      <html>
        <head>
          <title>BÁO CÁO CHI TIẾT NHẬP - XUẤT - TỒN</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 20px; font-size: 11px; }
            h1 { text-align: center; text-transform: uppercase; margin-bottom: 5px; }
            p.info { text-align: center; margin-bottom: 20px; color: #666; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; }
            th, td { border: 1px solid #333; padding: 6px; text-align: left; }
            th { background: #f4f4f4; text-transform: uppercase; font-weight: bold; }
            .footer { margin-top: 40px; display: flex; justify-content: space-around; }
            .sign-box { text-align: center; min-width: 150px; }
          </style>
        </head>
        <body>
          <h1>BÁO CÁO CHI TIẾT NHẬP - XUẤT - TỒN TÀI SẢN CNTT</h1>
          <p class="info">Từ ngày: ${format(new Date(startDate), 'dd/MM/yyyy')} đến ngày: ${format(new Date(endDate), 'dd/MM/yyyy')}</p>
          <table>
            <thead>
              <tr>
                <th style="width: 40px">STT</th>
                <th style="width: 100px">Ngày/Giờ</th>
                <th style="width: 80px">Giao dịch</th>
                <th>Tên tài sản</th>
                <th style="width: 100px">S/N</th>
                <th style="width: 100px">Người thực hiện</th>
                <th>Chi tiết biến động</th>
              </tr>
            </thead>
            <tbody>
              ${reportMovements.length > 0 ? reportMovements.map((m, idx) => {
                const asset = assets.find(a => a.id === m.assetId);
                const dateObj = parseCreatedAt(m.createdAt) || new Date();
                return `
                  <tr>
                    <td style="text-align: center">${idx + 1}</td>
                    <td>${format(dateObj, 'dd/MM/yyyy HH:mm')}</td>
                    <td style="text-align: center">${m.type.toUpperCase()}</td>
                    <td>${m.assetName}</td>
                    <td>${asset?.serialNumber || 'N/A'}</td>
                    <td>${m.userName}</td>
                    <td>${m.details}</td>
                  </tr>
                `;
              }).join('') : '<tr><td colspan="7" style="text-align: center; padding: 20px">Không có dữ liệu trong khoảng thời gian này</td></tr>'}
            </tbody>
          </table>
          <div class="footer">
            <div class="sign-box"><p>Người lập báo cáo</p><br><br><br><strong>${currentUser.displayName}</strong></div>
            <div class="sign-box"><p>Phòng CNTT</p><br><br><br><strong>.........................</strong></div>
            <div class="sign-box"><p>Ban Giám Đốc</p><br><br><br><strong>.........................</strong></div>
          </div>
          <script>
            window.onload = () => {
              window.print();
              setTimeout(() => { window.close(); }, 1000);
            }
          </script>
        </body>
      </html>
    `;
    printWindow.document.write(html);
    printWindow.document.close();
  };

  const exportToExcel = async (data: any[], fileName: string) => {
    
    const { utils, writeFile } = XLSX;
    const worksheet = utils.json_to_sheet(data);
    const workbook = utils.book_new();
    utils.book_append_sheet(workbook, worksheet, "Data");
    writeFile(workbook, `${fileName}.xlsx`);
  };

  const handleExportXNT = () => {
    const reportData = movements
      .filter(m => {
        const date = parseCreatedAt(m.createdAt);
        if (!date) return false;
        const start = reportStartDate ? new Date(reportStartDate + 'T00:00:00') : null;
        const end = reportEndDate ? new Date(reportEndDate + 'T23:59:59.999') : null;
        if (start && date < start) return false;
        if (end && date > end) return false;
        return true;
      })
      .map((m, idx) => {
        const dateObj = parseCreatedAt(m.createdAt) || new Date();
        return {
          'STT': idx + 1,
          'Ngày Giờ': format(dateObj, 'dd/MM/yyyy HH:mm'),
          'Loại Giao Dịch': m.type.toUpperCase(),
          'Tên Tài Sản': m.assetName,
          'Serial Number': assets.find(a => a.id === m.assetId)?.serialNumber || 'N/A',
          'Người Thực Hiện': m.userName,
          'Chi Tiết': m.details
        };
      });
    exportToExcel(reportData, `Bao_cao_NXT_${reportStartDate}_${reportEndDate}`);
  };

  const handleExportAllocation = () => {
    const reportAssets = reportDeptId === 'all' ? assets : assets.filter(a => a.departmentId === reportDeptId);
    const reportData = reportAssets.map((a, idx) => ({
      'STT': idx + 1,
      'Tên Tài Sản': a.name,
      'Loại': getFullCategoryPath(a.categoryId),
      'S/N': a.serialNumber || 'N/A',
      'Mã Kiểm Kê': a.inventoryId || 'N/A',
      'Trạng Thái': a.status.toUpperCase(),
      'Tòa Nhà': a.buildingId ? departments.find(d => d.id === a.buildingId)?.name : 'N/A',
      'Tầng': a.floorId ? departments.find(d => d.id === a.floorId)?.name : 'N/A',
      'Khoa/Phòng': a.departmentId ? departments.find(d => d.id === a.departmentId)?.name : 'Kho tổng',
      'Người Sử Dụng': users.find(u => u.uid === a.userId)?.displayName || 'Phòng ban share',
      'PR': a.prNumber || '',
      'PO': a.poNumber || '',
      'Ghi Chú': a.notes || ''
    }));
    exportToExcel(reportData, `Bao_cao_Phan_bo_Tai_san_${format(new Date(), 'yyyyMMdd')}`);
  };

  const printCategorySummaryReport = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert("Hãy cho phép mở tab mới để in báo cáo.");
      return;
    }

    const rowsHtml = categorySummaryData
      .filter(c => c.total > 0)
      .map((c, idx) => `
        <tr>
          <td style="text-align: center; padding: 8px;">${idx + 1}</td>
          <td style="padding: 8px; font-weight: bold;">${c.name}</td>
          <td style="padding: 8px; color: #71717A;">${c.fullPath}</td>
          <td style="text-align: center; padding: 8px; font-weight: bold; background: #F4F4F5;">${c.total}</td>
          <td style="text-align: center; padding: 8px; color: #059669; font-weight: bold;">${c.inUse}</td>
          <td style="text-align: center; padding: 8px; color: #2563EB; font-weight: bold;">${c.available}</td>
          <td style="text-align: center; padding: 8px; color: #D97706;">${c.other}</td>
        </tr>
      `).join('');

    const totalAll = categorySummaryData.reduce((acc, curr) => acc + curr.total, 0);
    const totalInUse = categorySummaryData.reduce((acc, curr) => acc + curr.inUse, 0);
    const totalAvailable = categorySummaryData.reduce((acc, curr) => acc + curr.available, 0);
    const totalOther = categorySummaryData.reduce((acc, curr) => acc + curr.other, 0);

    const html = `
      <html>
        <head>
          <title>BÁO CÁO TỔNG HỢP TÀI SẢN THEO LOẠI</title>
          <style>
            body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 40px; color: #18181B; }
            .header-table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
            .header-table td { border: none; padding: 0; }
            .title { text-align: center; margin-top: 20px; margin-bottom: 10px; text-transform: uppercase; letter-spacing: 1px; }
            .time { text-align: center; font-size: 13px; font-style: italic; color: #52525B; margin-bottom: 30px; }
            .report-table { width: 100%; border-collapse: collapse; margin-bottom: 40px; font-size: 13px; }
            .report-table th, .report-table td { border: 1px solid #D4D4D8; padding: 10px; }
            .report-table th { background-color: #F4F4F5; font-weight: bold; text-align: center; text-transform: uppercase; font-size: 12px; }
            .footer { margin-top: 50px; display: flex; justify-content: space-between; page-break-inside: avoid; }
            .sign-box { text-align: center; width: 30%; font-size: 14px; }
            .summary-card { background: #FAF9F6; border: 1px solid #E4E4E7; border-radius: 8px; padding: 15px; margin-bottom: 20px; display: flex; justify-content: space-around; text-align: center; }
            .summary-item h4 { margin: 0 0 5px 0; font-size: 11px; color: #71717A; text-transform: uppercase; }
            .summary-item p { margin: 0; font-size: 18px; font-weight: bold; color: #18181B; }
          </style>
        </head>
        <body>
          <table class="header-table">
            <tr>
              <td style="width: 45%; font-weight: bold; text-align: center; font-size: 14px;">
                TMMC TÂM TRÍ SÀI GÒN<br/>
                <span style="font-weight: normal; font-size: 12px;">PHÒNG CÔNG NGHỆ THÔNG TIN</span>
              </td>
              <td style="width: 55%; font-weight: bold; text-align: center; font-size: 14px;">
                CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM<br/>
                <span style="font-weight: normal; font-size: 12px; text-decoration: underline;">Độc lập - Tự do - Hạnh phúc</span>
              </td>
            </tr>
          </table>

          <h1 class="title">BÁO CÁO TỔNG HỢP TÀI SẢN THEO LOẠI THIẾT BỊ</h1>
          <div class="time">Ngày lập báo cáo: ${format(new Date(), 'dd/MM/yyyy HH:mm')}</div>

          <div class="summary-card">
            <div class="summary-item">
              <h4>Tổng số lượng</h4>
              <p>${totalAll}</p>
            </div>
            <div class="summary-item">
              <h4 style="color: #059669;">Đang sử dụng</h4>
              <p style="color: #059669;">${totalInUse}</p>
            </div>
            <div class="summary-item">
              <h4 style="color: #2563EB;">Sẵn có</h4>
              <p style="color: #2563EB;">${totalAvailable}</p>
            </div>
            <div class="summary-item">
              <h4 style="color: #D97706;">Bảo trì/Sửa chữa</h4>
              <p style="color: #D97706;">${totalOther}</p>
            </div>
          </div>

          <table class="report-table">
            <thead>
              <tr>
                <th style="width: 5%">STT</th>
                <th style="width: 25%">Tên Danh mục</th>
                <th style="width: 30%">Cây Thư mục</th>
                <th style="width: 10%">Tổng số lượng</th>
                <th style="width: 10%">Đang sử dụng</th>
                <th style="width: 10%">Sẵn có</th>
                <th style="width: 10%">Khác</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml ? rowsHtml : '<tr><td colspan="7" style="text-align: center; padding: 20px">Không có dữ liệu thiết bị nào trong hệ thống</td></tr>'}
            </tbody>
          </table>

          <div class="footer">
            <div class="sign-box"><p>Người lập báo cáo</p><br><br><br><strong>\${currentUser?.displayName || 'Cán bộ CNTT'}</strong></div>
            <div class="sign-box"><p>Phòng CNTT</p><br><br><br><strong>.........................</strong></div>
            <div class="sign-box"><p>Ban Giám Đốc</p><br><br><br><strong>.........................</strong></div>
          </div>
          <script>
            window.onload = () => {
              window.print();
              setTimeout(() => { window.close(); }, 1000);
            }
          </script>
        </body>
      </html>
    `;
    printWindow.document.write(html);
    printWindow.document.close();
  };

  const handleExportCategorySummary = () => {
    const reportData = categorySummaryData
      .filter(c => c.total > 0)
      .map((c, idx) => ({
        'STT': idx + 1,
        'Tên Danh Mục': c.name,
        'Cây Thư Mục': c.fullPath,
        'Tổng Số Lượng': c.total,
        'Đang Sử Dụng': c.inUse,
        'Sẵn Có': c.available,
        'Khác (Hỏng/Bảo Trì)': c.other
      }));
    exportToExcel(reportData, `Bao_cao_tong_hop_theo_loai_\${format(new Date(), 'yyyyMMdd_HHmm')}`);
  };

  const handleExportAuditSummaryExcel = () => {
    const reportData = filteredFlatAuditedAssets.map((item, idx) => ({
      'STT': idx + 1,
      'Ngày kiểm kê': item.inventoryDate,
      'Khoa/Phòng kiểm kê': item.inventoryDeptName,
      'Người kiểm kê': item.auditor,
      'Đại diện khoa/phòng': item.deptRepresentative || '',
      'Tên tài sản': item.assetName,
      'Loại máy thực tế': item.deviceTypeName,
      'S/N (Sổ sách)': item.systemSerial,
      'S/N (Thực tế)': item.serialActual,
      'Bộ phận phân bổ (Sổ sách)': item.systemDeptName,
      'Đại diện sử dụng (Sổ sách)': item.systemUserName,
      'Người bàn giao/Sử dụng (Thực tế)': item.userActualName,
      'Vị trí thực tế ghi nhận': item.locationActual,
      'Trạng thái gốc': item.systemStatus,
      'Tình trạng thực tế': item.statusActual,
      'Kết quả đối chiếu': item.comparisonResult,
      'Ghi chú tài sản': item.assetNotes || '',
      'Ghi chú phiếu': item.notes || ''
    }));
    exportToExcel(reportData, `Bao_cao_tong_hop_kiem_ke_${format(new Date(), 'yyyyMMdd')}`);
  };

  const printFlatAuditedAssets = (data: any[]) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    let content = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <title>BẢNG TỔNG HỢP CHI TIẾT TÀI SẢN KIỂM KÊ</title>
          <style>
            @page {
              size: A4 landscape;
              margin: 10mm;
            }
            body {
              font-family: "Times New Roman", Times, serif;
              margin: 0;
              padding: 0;
              color: #000;
              line-height: 1.3;
              font-size: 11px;
              background-color: #fff;
            }
            .header-table {
              width: 100%;
              border-collapse: collapse;
              border: none;
              margin-bottom: 20px;
            }
            .header-table td {
              border: none;
              padding: 0;
              vertical-align: top;
            }
            .logo-cell {
              width: 45%;
              text-align: center;
            }
            .logo-img {
              height: 96px;
            }
            .hospital-name {
              font-weight: bold;
              font-size: 11px;
              margin: 5px 0 0 0;
            }
            .country-cell {
              width: 55%;
              text-align: center;
            }
            .country-title {
              font-weight: bold;
              font-size: 11px;
              margin: 0;
            }
            .country-subtitle {
              font-weight: bold;
              font-size: 10px;
              margin: 3px 0 0 0;
            }
            .title-block {
              text-align: center;
              margin: 15px 0;
            }
            .main-title {
              font-size: 16px;
              font-weight: bold;
              margin: 0;
              text-transform: uppercase;
            }
            .subtitle {
              font-style: italic;
              font-size: 11px;
              margin: 5px 0 0 0;
            }
            table.content-table {
              width: 100%;
              border-collapse: collapse;
              margin: 10px 0;
            }
            table.content-table th {
              border: 1px solid #000;
              padding: 6px 4px;
              text-align: center;
              font-weight: bold;
              background-color: #f3f4f6;
              font-size: 9.5px;
            }
            table.content-table td {
              border: 1px solid #000;
              padding: 5px 4px;
              vertical-align: middle;
            }
            .text-center {
              text-align: center;
            }
          </style>
        </head>
        <body>
          <table class="header-table">
            <tr>
              <td class="logo-cell">
                <img src="${LOGO_BASE64}" alt="Logo" class="logo-img">
              </td>
              <td class="country-cell">
                <p class="country-title">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</p>
                <p class="country-subtitle">Độc lập – Tự do – Hạnh phúc</p>
              </td>
            </tr>
          </table>

          <div class="title-block">
            <h2 class="main-title">BẢNG TỔNG HỢP CHI TIẾT TÀI SẢN KIỂM KÊ</h2>
            <p class="subtitle">Tổng số: ${data.length} tài sản kiểm kê phát hiện</p>
          </div>

          <table class="content-table">
            <thead>
              <tr>
                <th rowspan="2">TT</th>
                <th colspan="3">Thông tin Phiếu Kiểm kê</th>
                <th colspan="2">Thông tin tài sản</th>
                <th colspan="3">Chi tiết Theo Sổ Sách</th>
                <th colspan="5">Ghi nhận Thực Tế</th>
                <th rowspan="2">Ghi chú tài sản</th>
                <th rowspan="2">KQ Đối chiếu</th>
              </tr>
              <tr>
                <th>Ngày</th>
                <th>Bộ phận</th>
                <th>Người KT</th>
                <th>Tên Tài Sản</th>
                <th>Loại máy</th>
                <th>S/N</th>
                <th>Phòng Ban</th>
                <th>Sử dụng</th>
                <th>S/N thực tế</th>
                <th>Người sdung</th>
                <th>Vị trí</th>
                <th>Tình trạng</th>
                <th>Ghi chú thiết bị</th>
              </tr>
            </thead>
            <tbody>
              ${data.map((item, idx) => `
                <tr>
                  <td class="text-center">${idx + 1}</td>
                  <td class="text-center">${item.inventoryDate || ''}</td>
                  <td>${item.inventoryDeptName || ''}</td>
                  <td>${item.auditor || ''}</td>
                  <td><strong>${item.assetName || ''}</strong></td>
                  <td>${item.deviceTypeName || ''}</td>
                  <td class="text-center">${item.systemSerial || 'N/A'}</td>
                  <td>${item.systemDeptName || ''}</td>
                  <td>${item.systemUserName || ''}</td>
                  <td class="text-center"><strong>${item.serialActual || 'N/A'}</strong></td>
                  <td>${item.userActualName || ''}</td>
                  <td>${item.locationActual || ''}</td>
                  <td>${item.statusActual || ''}</td>
                  <td>${item.assetNotes || ''}</td>
                  <td>${item.systemAssetNotes || ''}</td>
                  <td class="text-center"><strong>${item.comparisonResult || ''}</strong></td>
                </tr>
              `).join('')}
            </tbody>
          </table>

          <div style="margin-top: 30px; display: flex; justify-content: flex-end; padding-right: 50px;">
            <div style="text-align: center; width: 250px;">
              <p style="font-weight: bold; margin: 0; text-transform: uppercase;">Người Lập Bảng</p>
              <p style="font-style: italic; font-size: 10px; margin: 3px 0 60px 0;">(Ký và ghi rõ họ tên)</p>
              <p style="font-weight: bold; margin: 0;">${currentUser.displayName}</p>
            </div>
          </div>

          <script>
            window.onload = function() {
              window.print();
              setTimeout(function() { window.close(); }, 1200);
            };
          </script>
        </body>
      </html>
    `;

    printWindow.document.write(content);
    printWindow.document.close();
  };

  const printAllocationReport = (deptId: string) => {
    const reportAssets = deptId === 'all' ? assets : assets.filter(a => a.departmentId === deptId);
    const deptName = deptId === 'all' ? 'TẤT CẢ ĐƠN VỊ' : getFullDeptPath(deptId);

    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const html = `
      <html>
        <head>
          <title>BÁO CÁO PHÂN BỔ TÀI SẢN</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 20px; font-size: 12px; }
            h1 { text-align: center; text-transform: uppercase; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th, td { border: 1px solid #333; padding: 8px; text-align: left; }
            th { background: #f4f4f4; }
            .footer { margin-top: 30px; display: flex; justify-content: space-around; }
          </style>
        </head>
        <body>
          <h1>BÁO CÁO PHÂN BỔ TÀI SẢN CNTT</h1>
          <p style="text-align: center;">Đơn vị: ${deptName}</p>
          <table>
            <thead>
              <tr>
                <th>STT</th>
                <th>Tên tài sản</th>
                <th>Loại</th>
                <th>S/N</th>
                <th>Mã kiểm kê</th>
                <th>Trạng thái</th>
                <th>Đơn vị thụ hưởng</th>
                <th>Người sử dụng</th>
              </tr>
            </thead>
            <tbody>
              ${reportAssets.map((a, idx) => `
                <tr>
                  <td>${idx + 1}</td>
                  <td>${a.name}</td>
                  <td>${getFullCategoryPath(a.categoryId)}</td>
                  <td>${a.serialNumber || 'N/A'}</td>
                  <td>${a.inventoryId || 'N/A'}</td>
                  <td>${a.status.toUpperCase()}</td>
                  <td>${getFullDeptPath(a.departmentId)}</td>
                  <td>${users.find(u => u.uid === a.userId)?.displayName || 'Phòng ban'}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          <div class="footer">
            <div style="text-align: center;"><p>Người lập báo cáo</p><br><br><br><p>${currentUser.displayName}</p></div>
            <div style="text-align: center;"><p>Quản lý Đơn vị</p></div>
          </div>
          <script>
            window.onload = () => {
              window.print();
              setTimeout(() => { window.close(); }, 1000);
            }
          </script>
        </body>
      </html>
    `;
    printWindow.document.write(html);
    printWindow.document.close();
  };

  const activeAssets = useMemo(() => {
    return assets.filter(a => !a.isLiquidated);
  }, [assets]);

  const existingAssetNames = useMemo(() => {
    return Array.from(new Set(assets.map(a => a.name || ''))).sort((a, b) => String(a).localeCompare(String(b), 'vi', { sensitivity: 'base' }));
  }, [assets]);

  // Precomputed maps for O(1) lookups
  const deptPaths = useMemo(() => {
    const map: Record<string, string> = {};
    departments.forEach(d => {
      const unit = d;
      const floor = departments.find(f => f.id === unit.parentId);
      const building = floor ? departments.find(b => b.id === floor.parentId) : null;
      map[d.id] = [building?.name, floor?.name, unit.name].filter(Boolean).join(' > ');
    });
    return map;
  }, [departments]);

  const categoryPaths = useMemo(() => {
    const map: Record<string, string> = {};
    assetCategories.forEach(c => {
      const parent = assetCategories.find(p => p.id === c.parentId);
      map[c.id] = parent ? `${parent.name} > ${c.name}` : c.name;
    });
    return map;
  }, [assetCategories]);

  const getFullCategoryPath = (categoryId: string) => {
    return categoryPaths[categoryId] || 'Chưa phân loại';
  };

  const getFullDeptPath = (deptId: string) => {
    return deptPaths[deptId] || 'Chưa xác định';
  };

  useEffect(() => {
    setXntPage(1);
    setAllocPage(1);
    setCatPage(1);
  }, [activeReportTab]);

  useEffect(() => {
    setXntPage(1);
  }, [xntSearchQuery]);

  useEffect(() => {
    setAllocPage(1);
  }, [allocSearchQuery, reportDeptId]);

  useEffect(() => {
    setCatPage(1);
  }, [catSearchQuery]);

  // Dữ liệu tổng hợp theo loại thiết bị
  const categorySummaryData = useMemo(() => {
    const counts: Record<string, { total: number, inUse: number, available: number, other: number }> = {};
    
    // Khởi tạo bộ đếm cho tất cả danh mục hiện có
    assetCategories.forEach(c => {
      counts[c.id] = { total: 0, inUse: 0, available: 0, other: 0 };
    });

    // Duyệt qua tất cả tài sản để đếm số lượng
    assets.forEach(a => {
      if (a.isLiquidated) return;
      
      const cid = a.categoryId || 'unclassified';
      if (!counts[cid]) {
        counts[cid] = { total: 0, inUse: 0, available: 0, other: 0 };
      }
      
      counts[cid].total += 1;
      if (a.status === 'in-use') {
        counts[cid].inUse += 1;
      } else if (a.status === 'available') {
        counts[cid].available += 1;
      } else {
        counts[cid].other += 1;
      }
    });

    // Tạo danh sách tổng hợp
    return assetCategories.map(c => {
      const stats = counts[c.id] || { total: 0, inUse: 0, available: 0, other: 0 };
      return {
        id: c.id,
        name: c.name,
        fullPath: categoryPaths[c.id] || c.name,
        ...stats
      };
    }).sort((a, b) => b.total - a.total);
  }, [assets, assetCategories, categoryPaths]);

  // Bộ lọc tối ưu hóa cho báo cáo Nhập - Xuất - Tồn
  const filteredReportMovements = useMemo(() => {
    return movements
      .filter(m => {
        const date = parseCreatedAt(m.createdAt);
        if (!date) return false;
        const start = reportStartDate ? new Date(reportStartDate + 'T00:00:00') : null;
        const end = reportEndDate ? new Date(reportEndDate + 'T23:59:59.999') : null;
        if (start && date < start) return false;
        if (end && date > end) return false;
        
        if (xntSearchQuery) {
          const query = xntSearchQuery.toLowerCase().trim();
          const serial = assets.find(a => a.id === m.assetId)?.serialNumber || '';
          const assetName = m.assetName || '';
          const userName = m.userName || '';
          const details = m.details || '';
          const type = m.type || '';
          return assetName.toLowerCase().includes(query) || 
                 serial.toLowerCase().includes(query) || 
                 userName.toLowerCase().includes(query) || 
                 details.toLowerCase().includes(query) ||
                 type.toLowerCase().includes(query);
        }
        return true;
      });
  }, [movements, reportStartDate, reportEndDate, xntSearchQuery, assets]);

  const paginatedReportMovements = useMemo(() => {
    const startIndex = (xntPage - 1) * reportItemsPerPage;
    return filteredReportMovements.slice(startIndex, startIndex + reportItemsPerPage);
  }, [filteredReportMovements, xntPage]);

  // Bộ lọc tối ưu hóa cho báo cáo Phân bổ tài sản
  const filteredAllocationAssets = useMemo(() => {
    return assets
      .filter(a => !a.isLiquidated)
      .filter(a => reportDeptId === 'all' || a.departmentId === reportDeptId)
      .filter(a => {
        if (allocSearchQuery) {
          const query = allocSearchQuery.toLowerCase().trim();
          const name = a.name || '';
          const serial = a.serialNumber || '';
          const catPath = categoryPaths[a.categoryId] || '';
          const deptPath = deptPaths[a.departmentId] || '';
          const userObj = users.find(u => u.uid === a.userId);
          const userName = userObj?.displayName || '';
          const statusStr = a.status || '';
          return name.toLowerCase().includes(query) || 
                 serial.toLowerCase().includes(query) || 
                 catPath.toLowerCase().includes(query) || 
                 deptPath.toLowerCase().includes(query) || 
                 userName.toLowerCase().includes(query) ||
                 statusStr.toLowerCase().includes(query);
        }
        return true;
      });
  }, [assets, reportDeptId, allocSearchQuery, categoryPaths, deptPaths, users]);

  const paginatedAllocationAssets = useMemo(() => {
    const startIndex = (allocPage - 1) * reportItemsPerPage;
    return filteredAllocationAssets.slice(startIndex, startIndex + reportItemsPerPage);
  }, [filteredAllocationAssets, allocPage]);

  // Bộ lọc tối ưu hóa cho tổng hợp loại thiết bị
  const filteredCategorySummary = useMemo(() => {
    return categorySummaryData
      .filter(c => {
        if (catSearchQuery) {
          const query = catSearchQuery.toLowerCase().trim();
          const name = c.name || '';
          const fullPath = c.fullPath || '';
          return name.toLowerCase().includes(query) || fullPath.toLowerCase().includes(query);
        }
        return true;
      });
  }, [categorySummaryData, catSearchQuery]);

  const paginatedCategorySummary = useMemo(() => {
    const startIndex = (catPage - 1) * reportItemsPerPage;
    return filteredCategorySummary.slice(startIndex, startIndex + reportItemsPerPage);
  }, [filteredCategorySummary, catPage]);

  const getDescendantCategoryIds = useMemo(() => {
    const cache: Record<string, string[]> = {};
    return (catIdOrName: string): string[] => {
      if (!catIdOrName) return [];
      if (cache[catIdOrName]) return cache[catIdOrName];
      
      const rootCat = assetCategories.find(c => 
        c.id === catIdOrName || 
        (c.name && c.name.toLowerCase().trim() === catIdOrName.toLowerCase().trim())
      );

      const idsAndNames = new Set<string>();
      idsAndNames.add(catIdOrName);
      
      if (rootCat) {
        idsAndNames.add(rootCat.id);
        if (rootCat.name) idsAndNames.add(rootCat.name);
        
        const queue = [rootCat.id];
        let index = 0;
        while (index < queue.length) {
          const currentId = queue[index];
          const children = assetCategories.filter(c => c.parentId === currentId);
          for (const child of children) {
            if (!idsAndNames.has(child.id)) {
              idsAndNames.add(child.id);
              if (child.name) idsAndNames.add(child.name);
              queue.push(child.id);
            }
          }
          index++;
        }
      }
      
      const result = Array.from(idsAndNames);
      cache[catIdOrName] = result;
      return result;
    };
  }, [assetCategories]);

  const filteredAssets = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const isCatAll = filterCategory === 'all';
    const allowedCategoryTargets = !isCatAll 
      ? getDescendantCategoryIds(filterCategory).map(v => v.toLowerCase().trim())
      : [];
    const allowedCategorySet = new Set(allowedCategoryTargets);

    return activeAssets.filter(asset => {
      const matchesSearch = !q || 
                            asset.name.toLowerCase().includes(q) || 
                            (asset.serialNumber || '').toLowerCase().includes(q);
      const matchesCategory = isCatAll || 
                              allowedCategorySet.has((asset.categoryId || '').toLowerCase().trim());
      const matchesStatus = filterStatus === 'all' || 
                            asset.status === filterStatus ||
                            (filterStatus === 'maintenance-broken' && (asset.status === 'maintenance' || asset.status === 'broken'));
      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [activeAssets, searchQuery, filterCategory, filterStatus, getDescendantCategoryIds]);

  const warehouseAssets = useMemo(() => {
    const list = assets.filter(asset => {
      const isWarehouse = !asset.isLiquidated && isAssetInWarehouse(asset);
      const hasQty = asset.quantity === undefined || asset.quantity === null || asset.quantity > 0;
      return isWarehouse && hasQty;
    });
    return list.sort((a, b) => a.name.localeCompare(b.name, 'vi', { numeric: true, sensitivity: 'base' }));
  }, [assets]);

  const filteredWarehouseAssets = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const isCatAll = filterCategory === 'all';
    const allowedCategoryTargets = !isCatAll 
      ? getDescendantCategoryIds(filterCategory).map(v => v.toLowerCase().trim())
      : [];
    const allowedCategorySet = new Set(allowedCategoryTargets);

    return warehouseAssets.filter(asset => {
      const matchesSearch = !q || 
                            asset.name.toLowerCase().includes(q) || 
                            (asset.serialNumber || '').toLowerCase().includes(q) ||
                            (asset.inventoryId || '').toLowerCase().includes(q);
      const matchesCategory = isCatAll || 
                              allowedCategorySet.has((asset.categoryId || '').toLowerCase().trim());
      const matchesStatus = filterStatus === 'all' || 
                            asset.status === filterStatus ||
                            (filterStatus === 'maintenance-broken' && (asset.status === 'maintenance' || asset.status === 'broken'));
      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [warehouseAssets, searchQuery, filterCategory, filterStatus, getDescendantCategoryIds]);

  const filteredMovements = useMemo(() => {
    return movements.filter(m => {
      const q = historySearchQuery.toLowerCase().trim();
      if (q) {
        const matchName = (m.assetName || '').toLowerCase().includes(q);
        const matchDetails = (m.details || '').toLowerCase().includes(q);
        const matchSerialNumber = (m.serialNumber || '').toLowerCase().includes(q);
        const matchUserName = (m.userName || '').toLowerCase().includes(q);
        const matchRecipient = (m.recipientName || '').toLowerCase().includes(q);
        const matchDepartment = (m.departmentName || '').toLowerCase().includes(q);
        const matchNotes = (m.notes || '').toLowerCase().includes(q);
        if (!matchName && !matchDetails && !matchSerialNumber && !matchUserName && !matchRecipient && !matchDepartment && !matchNotes) {
          return false;
        }
      }

      if (historyTypeFilter !== 'all' && m.type !== historyTypeFilter) {
        return false;
      }

      if (historyVoucherFilter === 'has_doc' && !m.documentUrl) {
        return false;
      }
      if (historyVoucherFilter === 'no_doc' && m.documentUrl) {
        return false;
      }

      const date = parseCreatedAt(m.createdAt);
      if (date) {
        const start = reportStartDate ? new Date(reportStartDate + 'T00:00:00') : null;
        const end = reportEndDate ? new Date(reportEndDate + 'T23:59:59.999') : null;
        if (start && date < start) return false;
        if (end && date > end) return false;
      }

      return true;
    });
  }, [movements, historySearchQuery, historyTypeFilter, historyVoucherFilter, reportStartDate, reportEndDate]);

  const historyStats = useMemo(() => {
    const total = filteredMovements.length;
    const hasDoc = filteredMovements.filter(m => m.documentUrl).length;
    const missingDoc = total - hasDoc;
    return { total, hasDoc, missingDoc };
  }, [filteredMovements]);

  const paginatedMovements = useMemo(() => {
    const startIndex = (historyPage - 1) * historyPageSize;
    return filteredMovements.slice(startIndex, startIndex + historyPageSize);
  }, [filteredMovements, historyPage]);

  const getCategoryIcon = (categoryName: string) => {
    const lower = categoryName.toLowerCase();
    if (lower.includes('laptop') || lower.includes('máy tính')) return <Laptop className="w-5 h-5" />;
    if (lower.includes('màn hình')) return <Monitor className="w-5 h-5" />;
    if (lower.includes('máy in')) return <Printer className="w-5 h-5" />;
    if (lower.includes('mạng') || lower.includes('router') || lower.includes('switch')) return <Network className="w-5 h-5 text-tmmc-light" />;
    return <Settings className="w-5 h-5 text-zinc-500" />;
  };

  const stats = useMemo(() => ({
    total: activeAssets.length,
    inUse: activeAssets.filter(a => a.status === 'in-use').length,
    available: activeAssets.filter(a => a.status === 'available').length,
    maintenance: activeAssets.filter(a => a.status === 'maintenance' || a.status === 'broken').length
  }), [activeAssets]);

  const duplicateSNGroups = useMemo(() => {
    const groups: { [sn: string]: Asset[] } = {};
    assets.forEach(a => {
      if (!a.isLiquidated && a.serialNumber && a.serialNumber.trim() !== '' && a.serialNumber.toLowerCase() !== 'n/a' && a.serialNumber.toLowerCase() !== 'chưa rõ') {
        const snNorm = a.serialNumber.trim().toUpperCase();
        if (!groups[snNorm]) {
          groups[snNorm] = [];
        }
        groups[snNorm].push(a);
      }
    });
    
    const dupGroups: { [sn: string]: Asset[] } = {};
    let totalDupAssets = 0;
    Object.keys(groups).forEach(sn => {
      if (groups[sn].length > 1) {
        dupGroups[sn] = groups[sn];
        totalDupAssets += groups[sn].length;
      }
    });
    
    return {
      groups: dupGroups,
      totalGroups: Object.keys(dupGroups).length,
      totalAssets: totalDupAssets
    };
  }, [assets]);

  const isNewAssetSNDuplicate = useMemo(() => {
    if (!newAsset.serialNumber || newAsset.serialNumber.trim() === '') return false;
    const sn = newAsset.serialNumber.trim().toLowerCase();
    if (sn === 'n/a' || sn === 'chưa rõ') return false;
    return assets.some(a => !a.isLiquidated && a.serialNumber && a.serialNumber.trim().toLowerCase() === sn);
  }, [newAsset.serialNumber, assets]);

  const isEditingAssetSNDuplicate = useMemo(() => {
    if (!editingAsset || !editingAsset.serialNumber || editingAsset.serialNumber.trim() === '') return false;
    const sn = editingAsset.serialNumber.trim().toLowerCase();
    if (sn === 'n/a' || sn === 'chưa rõ') return false;
    return assets.some(a => !a.isLiquidated && a.id !== editingAsset.id && a.serialNumber && a.serialNumber.trim().toLowerCase() === sn);
  }, [editingAsset, assets]);

  const groupedAssets = useMemo(() => {
    const assetsByDept: Record<string, Asset[]> = {};
    filteredAssets.forEach(a => {
      if (a.departmentId) {
        if (!assetsByDept[a.departmentId]) {
          assetsByDept[a.departmentId] = [];
        }
        assetsByDept[a.departmentId].push(a);
      }
    });

    const buildings = departments.filter(d => d.type === 'building').sort((a,b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    return buildings.map(b => {
      const floors = departments.filter(d => d.type === 'floor' && d.parentId === b.id).sort((a,b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
      return {
        ...b,
        floors: floors.map(f => {
          const units = departments.filter(d => d.type === 'unit' && d.parentId === f.id).sort((a,b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
          return {
            ...f,
            units: units.map(u => ({
              ...u,
              assets: assetsByDept[u.id] || []
            }))
          };
        })
      };
    });
  }, [filteredAssets, departments]);

  const unassignedAssets = useMemo(() => {
    return filteredAssets.filter(a => isAssetInWarehouse(a) && (a.quantity === undefined || a.quantity === null || a.quantity > 0));
  }, [filteredAssets]);

  // Bộ lọc danh sách thiết bị đang phân bổ sử dụng tại khoa/phòng, được sắp xếp theo Đường dẫn Khoa/Phòng đầy đủ -> Tên thiết bị để người dùng dễ tra cứu trên select-option
  const allocatedAssets = useMemo(() => {
    const list = assets.filter(a => {
      const isAllocated = !a.isLiquidated && !isAssetInWarehouse(a);
      const hasQty = a.quantity === undefined || a.quantity === null || a.quantity > 0;
      return isAllocated && hasQty;
    });

    return list.sort((a, b) => {
      const pathA = getFullDeptPath(a.departmentId || '');
      const pathB = getFullDeptPath(b.departmentId || '');
      const deptCompare = pathA.localeCompare(pathB, 'vi', { numeric: true, sensitivity: 'base' });
      if (deptCompare !== 0) return deptCompare;
      return a.name.localeCompare(b.name, 'vi', { numeric: true, sensitivity: 'base' });
    });
  }, [assets, departments]);

  // Danh sách toàn bộ khoa phòng (unit) được sắp xếp một cách tối ưu theo đường dẫn cấu trúc đầy đủ (Tòa nhà > Tầng > Khoa) để tất cả các dropdown hiển thị trực quan và thống nhất
  const sortedUnits = useMemo(() => {
    const sortedOptions = getTreeSortedDepartments(departments);
    const idOrder = sortedOptions.map(opt => opt.value);
    
    return departments
      .filter(d => d.type === 'unit')
      .map(d => ({
        ...d,
        fullPath: getFullDeptPath(d.id)
      }))
      .sort((a, b) => {
        const indexA = idOrder.indexOf(a.id);
        const indexB = idOrder.indexOf(b.id);
        const valA = indexA === -1 ? 999999 : indexA;
        const valB = indexB === -1 ? 999999 : indexB;
        return valA - valB;
      });
  }, [departments]);

  // Tổng hợp dữ liệu tài sản kiểm kê phẳng từ tất cả các phiếu kiểm kê
  const flatAuditedAssets = useMemo(() => {
    // Để tránh việc nhiều dòng kiểm kê trùng tên (hoặc không rõ serial) cùng map vào một tài sản hệ thống duy nhất,
    // chúng ta sử dụng Set để đánh dấu các tài sản hệ thống đã được đối chiếu (claimed).
    const claimedAssetIds = new Set<string>();

    const normalizeString = (str: string) => {
      if (!str) return '';
      return str.toString().trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    };

    return inventories.flatMap((inv, invIndex) => {
      const deptName = departments.find(d => d.id === inv.department)?.name || inv.department || 'N/A';
      return (inv.assets || []).map((ast: any, astIndex: number) => {
        // Resolve original system asset if possible (first match by ID, then globally unique serial, then by name strictly within same department, then match name as final fallback)
        // CRITICAL OPTIMIZATION: Even if marked as "Thừa" (Surplus) in the audit, if there's an existing asset with the exact same system ID, Serial Number, or inventoryId in the database, we should match it! 
        // This prevents duplicate assets from being created when synchronizing, and instead updates the existing asset's location (allocation tree) correctly.
        const isSurplus = ast.comparisonResult === 'Thừa' || ast.comparisonResult === 'Thừa so với thực tế';
        
        let systemAsset: any = undefined;
        
        // 1. First priority: match by exact system ID if that is specified as the assetName in the inventory
        if (ast.assetName && assets.some(a => a.id === ast.assetName)) {
          const matchById = assets.find(a => a.id === ast.assetName);
          if (matchById && !claimedAssetIds.has(matchById.id)) {
            systemAsset = matchById;
          }
        }
        
        // 2. Second priority: match by normalized serial number if valid (Crucial to prevent duplicate serial numbers, even if marked as Surplus!)
        if (!systemAsset && ast.serialActual && ast.serialActual !== 'N/A' && ast.serialActual !== 'Chưa rõ') {
          const normalizedSerialActual = normalizeString(ast.serialActual);
          const matchBySerial = assets.find(a => 
            a.serialNumber && 
            normalizeString(a.serialNumber) === normalizedSerialActual && 
            !claimedAssetIds.has(a.id)
          );
          if (matchBySerial) {
            systemAsset = matchBySerial;
          }
        }

        // 3. Third priority: match by normalized inventoryId (Mã kiểm kê) if specified
        if (!systemAsset && ast.inventoryId && ast.inventoryId !== 'N/A' && ast.inventoryId !== 'Chưa rõ') {
          const normalizedInvIdActual = normalizeString(ast.inventoryId);
          const matchByInvId = assets.find(a => 
            a.inventoryId && 
            normalizeString(a.inventoryId) === normalizedInvIdActual && 
            !claimedAssetIds.has(a.id)
          );
          if (matchByInvId) {
            systemAsset = matchByInvId;
          }
        }
        
        // Only perform name-based loose matching for non-surplus expected assets (to avoid incorrect loose matches of surplus items)
        if (!systemAsset && !isSurplus) {
          // 4. Fourth priority: match by exact name within the inventoried department
          if (ast.assetName) {
            const matchByNameInDept = assets.find(a => 
              a.name === ast.assetName && 
              a.departmentId === inv.department && 
              !claimedAssetIds.has(a.id)
            );
            if (matchByNameInDept) {
              systemAsset = matchByNameInDept;
            }
          }
          
          // 5. Fifth priority: match by name anywhere in database
          if (!systemAsset && ast.assetName) {
            const matchByNameGlobal = assets.find(a => 
              a.name === ast.assetName && 
              !claimedAssetIds.has(a.id)
            );
            if (matchByNameGlobal) {
              systemAsset = matchByNameGlobal;
            }
          }
        }
        
        // Mark as claimed to avoid duplicate matches
        if (systemAsset) {
          claimedAssetIds.add(systemAsset.id);
        }
        
        // Original category path
        const systemCategoryName = systemAsset?.categoryId 
          ? (assetCategories.find(c => c.id === systemAsset.categoryId)?.name || 'N/A') 
          : 'N/A';
          
        // Originally allocated department
        const systemDeptName = systemAsset?.departmentId 
          ? (departments.find(d => d.id === systemAsset.departmentId)?.name || 'Kho tổng') 
          : 'Kho tổng';
          
        // Originally assigned user
        const systemUserName = systemAsset?.userId 
          ? (users.find(u => u.uid === systemAsset.userId)?.displayName || 'Chưa bàn giao') 
          : 'Chưa bàn giao';

        // Actual user name
        const actualUserObj = users.find(u => u.uid === ast.userActual);
        const actualUserName = actualUserObj ? actualUserObj.displayName : (ast.userActual || 'Chưa rõ');

        // Translate system status to Vietnamese
        let systemStatusVietnamese = 'N/A';
        if (systemAsset) {
          switch (systemAsset.status) {
            case 'available': systemStatusVietnamese = 'Sẵn có'; break;
            case 'in-use': systemStatusVietnamese = 'Đang sử dụng'; break;
            case 'maintenance': systemStatusVietnamese = 'Bảo trì'; break;
            case 'broken': systemStatusVietnamese = 'Hỏng'; break;
            default: systemStatusVietnamese = systemAsset.status;
          }
        }

        return {
          syncKey: `${inv.id}-${invIndex}-${astIndex}`,
          inventoryId: inv.id,
          inventoryDate: inv.inventoryDate,
          inventoryCreatedAt: inv.createdAt || null,
          inventoryDeptId: inv.department,
          inventoryDeptName: deptName,
          auditor: inv.auditor,
          deptRepresentative: inv.deptRepresentative,
          notes: inv.notes || '',
          
          // Actual input details
          assetIdentifier: ast.assetName,
          assetName: (() => {
            const rawName = systemAsset ? systemAsset.name : ast.assetName;
            if (!rawName) return 'Chưa rõ';
            const nameLower = rawName.trim().toLowerCase();
            if (nameLower === 'pc lắp ráp' || nameLower === 'lắp ra' || nameLower === 'máy tính lắp ráp') {
              return 'Máy tính lắp ráp';
            }
            return rawName;
          })(),
          deviceType: ast.deviceType,
          deviceTypeName: assetCategories.find(c => c.id === ast.deviceType) ? getFullCategoryPath(ast.deviceType) : ast.deviceType,
          locationActual: ast.location || 'N/A',
          serialActual: ast.serialActual || 'N/A',
          statusActual: ast.statusActual || 'N/A',
          comparisonResult: ast.comparisonResult || 'Khớp',
          userActual: ast.userActual || '',
          userActualName: actualUserName,
          assetNotes: ast.notes || '',

          // Original system asset details
          systemAsset,
          systemCategoryName,
          systemDeptName,
          systemUserName,
          systemSerial: systemAsset?.serialNumber || 'N/A',
          systemStatus: systemStatusVietnamese,
          systemAssetNotes: systemAsset?.notes || ''
        };
      });
    });
  }, [inventories, assets, departments, users, assetCategories]);

  // Bộ lọc cho danh sách tổng hợp tài sản kiểm kê
  const filteredFlatAuditedAssets = useMemo(() => {
    const isCatAll = filterCategory === 'all';
    const descIdsSet = !isCatAll ? new Set(getDescendantCategoryIds(filterCategory)) : null;
    const q = searchQuery.toLowerCase().trim();

    return flatAuditedAssets.filter(item => {
      // Category filter
      if (descIdsSet) {
        const deviceTypeMatched = descIdsSet.has(item.deviceType);
        const systemCategoryMatched = item.systemAsset?.categoryId ? descIdsSet.has(item.systemAsset.categoryId) : false;
        if (!deviceTypeMatched && !systemCategoryMatched) {
          return false;
        }
      }
      
      // Search query filter
      if (q) {
        const matchName = item.assetName?.toLowerCase().includes(q);
        const matchSerialActual = item.serialActual?.toLowerCase().includes(q);
        const matchSystemSerial = item.systemSerial?.toLowerCase().includes(q);
        const matchAuditor = item.auditor?.toLowerCase().includes(q);
        const matchDept = item.inventoryDeptName?.toLowerCase().includes(q);
        const matchLocation = item.locationActual?.toLowerCase().includes(q);
        const matchResult = item.comparisonResult?.toLowerCase().includes(q);
        
        return matchName || matchSerialActual || matchSystemSerial || matchAuditor || matchDept || matchLocation || matchResult;
      }
      
      return true;
    });
  }, [flatAuditedAssets, filterCategory, searchQuery, getDescendantCategoryIds]);

  const reportData = useMemo(() => {
    // 1. Build unified reporting items based on the chosen source
    const items: {
      id: string;
      inventoryId: string;
      name: string;
      categoryId: string;
      categoryName: string;
      simpleCategoryName: string;
      departmentId: string;
      departmentName: string;
      serialNumber: string;
      status: string;
      quantity: number;
      notes: string;
      // Inventory specific properties
      comparisonResult?: string;
      systemSerial?: string;
      systemDeptName?: string;
      systemStatus?: string;
      auditor?: string;
      userActualName?: string;
    }[] = [];

    if (reportSource === 'system') {
      // Live assets from DB
      assets.filter(a => !a.isLiquidated).forEach(a => {
        const dept = departments.find(d => d.id === a.departmentId);
        const cat = assetCategories.find(c => c.id === a.categoryId);
        const deptName = dept ? getFullDeptPath(a.departmentId) : 'Kho tổng / Chưa phân bổ';
        const catPath = cat ? getFullCategoryPath(a.categoryId) : 'Chưa phân loại';
        const simpleCatName = cat ? cat.name : 'Chưa phân loại';
        
        let assetName = a.name || 'Chưa rõ';
        const nameLower = assetName.trim().toLowerCase();
        if (nameLower === 'pc lắp ráp' || nameLower === 'lắp ra' || nameLower === 'máy tính lắp ráp') {
          assetName = 'Máy tính lắp ráp';
        }

        items.push({
          id: a.id,
          inventoryId: a.inventoryId || '',
          name: assetName,
          categoryId: a.categoryId || 'other',
          categoryName: catPath,
          simpleCategoryName: simpleCatName,
          departmentId: a.departmentId || 'warehouse',
          departmentName: deptName,
          serialNumber: a.serialNumber || 'N/A',
          status: a.status || 'available',
          quantity: a.quantity || 1,
          notes: a.notes || '',
        });
      });
    } else {
      // Flat audited assets from physical inventories
      flatAuditedAssets.forEach(item => {
        const cat = assetCategories.find(c => c.id === item.deviceType);
        const catPath = cat ? getFullCategoryPath(item.deviceType) : (item.deviceTypeName || 'Chưa phân loại');
        const simpleCatName = cat ? cat.name : (item.deviceTypeName || 'Chưa phân loại');
        
        items.push({
          id: item.syncKey,
          inventoryId: item.systemAsset?.inventoryId || '',
          name: item.assetName || 'Chưa rõ',
          categoryId: item.deviceType || 'other',
          categoryName: catPath,
          simpleCategoryName: simpleCatName,
          departmentId: item.inventoryDeptId || 'other',
          departmentName: item.inventoryDeptName || 'Chưa xác định',
          serialNumber: item.serialActual || 'N/A',
          status: item.statusActual || 'N/A',
          quantity: 1,
          notes: item.assetNotes || '',
          comparisonResult: item.comparisonResult || 'Khớp',
          systemSerial: item.systemSerial || 'N/A',
          systemDeptName: item.systemDeptName || 'N/A',
          systemStatus: item.systemStatus || 'N/A',
          auditor: item.auditor || '',
          userActualName: item.userActualName || '',
        });
      });
    }

    // 2. Aggregate categories (Overview stats)
    const categoryCounts: Record<string, { name: string, count: number, items: typeof items }> = {};
    let grandTotalCount = 0;

    items.forEach(item => {
      // Group by simple category name for clean visual cards (e.g. "Máy tính để bàn", "Màn hình", "Máy in", etc.)
      const catKey = item.simpleCategoryName;
      if (!categoryCounts[catKey]) {
        categoryCounts[catKey] = { name: catKey, count: 0, items: [] };
      }
      categoryCounts[catKey].count += item.quantity;
      categoryCounts[catKey].items.push(item);
      grandTotalCount += item.quantity;
    });

    const overviewCategories = Object.values(categoryCounts)
      .map(c => ({
        categoryName: c.name,
        count: c.count,
        percentage: grandTotalCount > 0 ? Math.round((c.count / grandTotalCount) * 100) : 0,
        // List sub-variations inside this category
        subModels: (() => {
          const subs: Record<string, number> = {};
          c.items.forEach(it => {
            subs[it.name] = (subs[it.name] || 0) + it.quantity;
          });
          return Object.entries(subs)
            .map(([name, qty]) => ({ name, count: qty }))
            .sort((a, b) => b.count - a.count);
        })()
      }))
      .sort((a, b) => b.count - a.count);

    // 3. Category -> Department Tree (Phân loại theo khoa phòng)
    const categoryTree: {
      categoryName: string;
      total: number;
      departments: { departmentName: string, count: number }[];
    }[] = [];

    Object.entries(categoryCounts).forEach(([catName, data]) => {
      const deptGroup: Record<string, number> = {};
      data.items.forEach(it => {
        deptGroup[it.departmentName] = (deptGroup[it.departmentName] || 0) + it.quantity;
      });

      const depts = Object.entries(deptGroup)
        .map(([deptName, qty]) => ({ departmentName: deptName, count: qty }))
        .sort((a, b) => b.count - a.count);

      categoryTree.push({
        categoryName: catName,
        total: data.count,
        departments: depts
      });
    });
    categoryTree.sort((a, b) => b.total - a.total);

    // 4. Department -> Category Tree
    const deptTreeGroup: Record<string, { total: number, categories: Record<string, number> }> = {};
    items.forEach(item => {
      const deptName = item.departmentName;
      const catName = item.simpleCategoryName;
      if (!deptTreeGroup[deptName]) {
        deptTreeGroup[deptName] = { total: 0, categories: {} };
      }
      deptTreeGroup[deptName].total += item.quantity;
      deptTreeGroup[deptName].categories[catName] = (deptTreeGroup[deptName].categories[catName] || 0) + item.quantity;
    });

    const deptTree = Object.entries(deptTreeGroup)
      .map(([deptName, d]) => ({
        departmentName: deptName,
        total: d.total,
        categories: Object.entries(d.categories)
          .map(([catName, qty]) => ({ categoryName: catName, count: qty }))
          .sort((a, b) => b.count - a.count)
      }))
      .sort((a, b) => b.total - a.total);

    // 5. PC Variations/Models breakdown
    const isPC = (it: typeof items[0]) => {
      const nameLower = it.name.toLowerCase();
      const catLower = it.categoryName.toLowerCase();
      const simpleCatLower = it.simpleCategoryName.toLowerCase();
      return (
        nameLower.includes('máy tính') ||
        nameLower.includes('pc') ||
        nameLower.includes('laptop') ||
        nameLower.includes('workstation') ||
        nameLower.includes('server') ||
        catLower.includes('máy tính') ||
        catLower.includes('laptop') ||
        catLower.includes('pc') ||
        simpleCatLower.includes('máy tính') ||
        simpleCatLower.includes('laptop') ||
        simpleCatLower.includes('pc')
      );
    };

    const pcItems = items.filter(isPC);
    const pcGroup: Record<string, { name: string, categoryName: string, count: number, serials: string[], locations: string[] }> = {};
    let totalPCs = 0;

    pcItems.forEach(it => {
      const modelKey = it.name.trim();
      if (!pcGroup[modelKey]) {
        pcGroup[modelKey] = {
          name: it.name,
          categoryName: it.simpleCategoryName,
          count: 0,
          serials: [],
          locations: []
        };
      }
      pcGroup[modelKey].count += it.quantity;
      totalPCs += it.quantity;
      if (it.serialNumber && it.serialNumber !== 'N/A' && !pcGroup[modelKey].serials.includes(it.serialNumber)) {
        pcGroup[modelKey].serials.push(it.serialNumber);
      }
      if (it.departmentName && !pcGroup[modelKey].locations.includes(it.departmentName)) {
        pcGroup[modelKey].locations.push(it.departmentName);
      }
    });

    const pcVariations = Object.values(pcGroup)
      .map(p => ({
        ...p,
        percentage: totalPCs > 0 ? Math.round((p.count / totalPCs) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);

    // Backward compatibility for basic table view inside the report UI
    const legacyCats: Record<string, { label: string, depts: Record<string, number>, total: number }> = {};
    const legacyDeptTotals: Record<string, number> = {};
    let legacyGrandTotal = 0;

    filteredFlatAuditedAssets.forEach(item => {
      const catLabel = item.systemAsset?.categoryId 
        ? (assetCategories.find(c => c.id === item.systemAsset!.categoryId)?.name || item.deviceType || 'Chưa phân loại')
        : (assetCategories.find(c => c.id === item.deviceType)?.name || item.deviceTypeName || 'Chưa phân loại');
        
      const deptLabel = item.inventoryDeptName || 'Chưa rõ';

      if (!legacyCats[catLabel]) {
        legacyCats[catLabel] = { label: catLabel, depts: {}, total: 0 };
      }
      
      legacyCats[catLabel].depts[deptLabel] = (legacyCats[catLabel].depts[deptLabel] || 0) + 1;
      legacyCats[catLabel].total++;
      
      legacyDeptTotals[deptLabel] = (legacyDeptTotals[deptLabel] || 0) + 1;
      legacyGrandTotal++;
    });

    const sortedCats = Object.values(legacyCats).sort((a, b) => a.label.localeCompare(b.label, 'vi'));
    const allDepts = Object.keys(legacyDeptTotals).sort((a, b) => a.localeCompare(b, 'vi'));

    return {
      items,
      overviewCategories,
      categoryTree,
      deptTree,
      pcVariations,
      totalPCs,
      grandTotalCount,
      // legacy properties to avoid breaks
      cats: sortedCats,
      allDepts,
      deptTotals: legacyDeptTotals,
      grandTotal: legacyGrandTotal
    };
  }, [reportSource, assets, flatAuditedAssets, assetCategories, departments, filteredFlatAuditedAssets]);

  const auditReportData = reportData;

  const detailedAssetsList = useMemo(() => {
    if (!selectedReportDetail) return [];
    const { filters } = selectedReportDetail;
    return (reportData.items || []).filter(it => {
      if (filters.simpleCategoryName && it.simpleCategoryName !== filters.simpleCategoryName) {
        return false;
      }
      if (filters.departmentName && it.departmentName !== filters.departmentName) {
        return false;
      }
      if (filters.modelName && it.name.trim() !== filters.modelName.trim()) {
        return false;
      }
      return true;
    });
  }, [selectedReportDetail, reportData.items]);

  const finalDetailedAssets = useMemo(() => {
    const term = detailSearchTerm.trim().toLowerCase();
    if (!term) return detailedAssetsList;
    return detailedAssetsList.filter(it => 
      it.name.toLowerCase().includes(term) ||
      it.serialNumber.toLowerCase().includes(term) ||
      it.inventoryId.toLowerCase().includes(term) ||
      it.departmentName.toLowerCase().includes(term)
    );
  }, [detailedAssetsList, detailSearchTerm]);

  const finalDetailedAssetsGrouped = useMemo(() => {
    const term = detailSearchTerm.trim().toLowerCase();
    const filtered = term
      ? detailedAssetsList.filter(it => it.name.toLowerCase().includes(term))
      : detailedAssetsList;

    const groups: Record<string, { name: string; quantity: number }> = {};
    filtered.forEach(it => {
      const name = it.name.trim();
      if (!groups[name]) {
        groups[name] = { name, quantity: 0 };
      }
      groups[name].quantity += it.quantity || 1;
    });

    return Object.values(groups).sort((a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name, 'vi', { numeric: true, sensitivity: 'base' }));
  }, [detailedAssetsList, detailSearchTerm]);

  const detailGroupedTotalCount = useMemo(() => {
    return finalDetailedAssetsGrouped.reduce((acc, it) => acc + it.quantity, 0);
  }, [finalDetailedAssetsGrouped]);

  // Tài sản sau khi lọc dựa trên Khoa/Phòng được chọn ở form Thu hồi
  const returnFilteredAssets = useMemo(() => {
    if (!returnDeptId) return [];
    return assets.filter(a => !a.isLiquidated && a.departmentId === returnDeptId && (a.quantity === undefined || a.quantity === null || a.quantity > 0))
                 .sort((a, b) => a.name.localeCompare(b.name, 'vi', { numeric: true, sensitivity: 'base' }));
  }, [assets, returnDeptId]);

  const returnFilteredAssetsWithSearch = useMemo(() => {
    if (!returnAssetSearch.trim()) return returnFilteredAssets;
    const query = returnAssetSearch.toLowerCase().trim();
    return returnFilteredAssets.filter(a => 
      a.name.toLowerCase().includes(query) || 
      (a.serialNumber && a.serialNumber.toLowerCase().includes(query))
    );
  }, [returnFilteredAssets, returnAssetSearch]);

  // Tài sản sau khi lọc dựa trên Khoa/Phòng được chọn ở form Luân chuyển (hỗ trợ tìm kiếm nhanh)
  const transferFilteredAssets = useMemo(() => {
    if (!transferFromDeptId) return [];
    let list = assets.filter(a => !a.isLiquidated && a.departmentId === transferFromDeptId && (a.quantity === undefined || a.quantity === null || a.quantity > 0));
    
    if (transferAssetSearch.trim()) {
      const s = transferAssetSearch.toLowerCase().trim();
      list = list.filter(a => 
        a.name.toLowerCase().includes(s) || 
        (a.serialNumber && a.serialNumber.toLowerCase().includes(s)) ||
        (a.inventoryId && a.inventoryId.toLowerCase().includes(s))
      );
    }
    
    return list.sort((a, b) => a.name.localeCompare(b.name, 'vi', { numeric: true, sensitivity: 'base' }));
  }, [assets, transferFromDeptId, transferAssetSearch]);

  // Cán bộ phụ trách mới thuộc phòng ban tiếp nhận của form Luân chuyển
  const destinationUsers = useMemo(() => {
    if (!transferToDeptId) return [];
    return users
      .filter(u => u.departmentId === transferToDeptId)
      .sort((a, b) => a.displayName.localeCompare(b.displayName, 'vi', { sensitivity: 'base' }));
  }, [users, transferToDeptId]);

  const selectedWarehouseAsset = assets.find(a => a.id === exportAssetId);

  const renderPagination = (currentPage: number, totalItems: number, onPageChange: (p: number) => void) => {
    const totalPages = Math.ceil(totalItems / reportItemsPerPage);
    if (totalPages <= 1) return null;

    return (
      <div className="flex items-center justify-between pt-4 border-t border-zinc-100 mt-4 bg-white px-1">
        <span className="text-[10px] font-bold text-zinc-400 uppercase">
          Hiển thị {Math.min(totalItems, (currentPage - 1) * reportItemsPerPage + 1)}-{Math.min(totalItems, currentPage * reportItemsPerPage)} trong số {totalItems} bản ghi
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onPageChange(Math.max(1, currentPage - 1))}
            disabled={currentPage === 1}
            className="p-1.5 rounded-none border border-zinc-200 hover:bg-zinc-50 disabled:opacity-40 disabled:hover:bg-transparent transition-all cursor-pointer text-zinc-500"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          
          <div className="flex items-center gap-1">
            {Array.from({ length: totalPages }).map((_, i) => {
              const pageNum = i + 1;
              const isSelected = pageNum === currentPage;
              
              if (totalPages > 6 && Math.abs(pageNum - currentPage) > 1 && pageNum !== 1 && pageNum !== totalPages) {
                if (pageNum === 2 || pageNum === totalPages - 1) {
                  return <span key={pageNum} className="text-zinc-400 text-xs px-1">...</span>;
                }
                return null;
              }

              return (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => onPageChange(pageNum)}
                  className={cn(
                    "w-7 h-7 rounded-none text-[10px] font-black transition-all cursor-pointer",
                    isSelected 
                      ? "bg-zinc-900 text-white shadow-sm" 
                      : "text-zinc-500 hover:bg-zinc-50 border border-transparent hover:border-zinc-200"
                  )}
                >
                  {pageNum}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
            disabled={currentPage === totalPages}
            className="p-1.5 rounded-none border border-zinc-200 hover:bg-zinc-50 disabled:opacity-40 disabled:hover:bg-transparent transition-all cursor-pointer text-zinc-500"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* 🚀 Header Tab Navigator matching the high quality Mua Hàng screen exactly */}
      <div className="bg-white border border-zinc-150 rounded-none p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="bg-tmmc-dark text-white p-2.5 rounded-none">
            <Monitor className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-md font-black text-zinc-950 font-sans tracking-tight uppercase">
              Quản lý Tài sản
            </h2>
            <p className="text-[11px] text-zinc-400 font-extrabold uppercase tracking-wider">
              Hệ thống theo dõi & Phân bổ trang thiết bị
            </p>
          </div>
        </div>

        {/* Custom Navigation Tab bar styled like Mua Hàng */}
        <div className="flex flex-wrap items-center bg-zinc-100 p-1.5 rounded-none border border-zinc-200/50 shadow-inner gap-1">
          <button
            onClick={startNewImport}
            className="px-4 py-2 rounded-none text-xs font-black transition-all flex items-center gap-1.5 text-zinc-600 hover:text-zinc-950 hover:bg-white hover:shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" /> NHẬP KHO
          </button>
          <button
            onClick={() => { setExportAssetId(''); setIsExportModalOpen(true); }}
            className="px-4 py-2 rounded-none text-xs font-black transition-all flex items-center gap-1.5 text-zinc-600 hover:text-zinc-950 hover:bg-white hover:shadow-sm"
          >
            <ArrowUpRight className="w-3.5 h-3.5" /> XUẤT KHO
          </button>
          <button
            onClick={() => setIsReturnModalOpen(true)}
            className="px-4 py-2 rounded-none text-xs font-black transition-all flex items-center gap-1.5 text-zinc-600 hover:text-zinc-950 hover:bg-white hover:shadow-sm"
          >
            <RotateCcw className="w-3.5 h-3.5" /> THU HỒI
          </button>
          <button
            onClick={() => setIsTransferModalOpen(true)}
            className="px-4 py-2 rounded-none text-xs font-black transition-all flex items-center gap-1.5 text-zinc-600 hover:text-zinc-950 hover:bg-white hover:shadow-sm"
          >
            <MoveRight className="w-3.5 h-3.5" /> LUÂN CHUYỂN
          </button>
          <button
            onClick={() => setIsReportsModalOpen(true)}
            className="px-4 py-2 rounded-none text-xs font-black transition-all flex items-center gap-1.5 text-zinc-600 hover:text-zinc-950 hover:bg-white hover:shadow-sm"
          >
            <BarChart3 className="w-3.5 h-3.5" /> BÁO CÁO
          </button>
          <button
            onClick={() => { setCategoryModalTab('tree'); setIsCategoryModalOpen(true); }}
            className="px-4 py-2 rounded-none text-xs font-black transition-all flex items-center gap-1.5 text-zinc-600 hover:text-zinc-950 hover:bg-white hover:shadow-sm"
          >
            <FolderTree className="w-3.5 h-3.5" /> DANH MỤC & MẪU SẴN
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatSummary 
          label="TỔNG TÀI SẢN" 
          value={stats.total} 
          icon={<ClipboardList className="w-4 h-4" />} 
          color="zinc" 
          onClick={() => { setActiveTab('allocation'); setFilterStatus('all'); setSearchQuery(''); }}
        />
        <StatSummary 
          label="ĐANG SỬ DỤNG" 
          value={stats.inUse} 
          icon={<CheckCircle2 className="w-4 h-4" />} 
          color="blue" 
          onClick={() => { setActiveTab('allocation'); setFilterStatus('in-use'); setSearchQuery(''); }}
        />
        <StatSummary 
          label="SẴN CÓ" 
          value={stats.available} 
          icon={<ArrowUpRight className="w-4 h-4" />} 
          color="emerald" 
          onClick={() => { setActiveTab('allocation'); setFilterStatus('available'); setSearchQuery(''); }}
        />
        <StatSummary 
          label="BẢO TRÌ/HỎNG" 
          value={stats.maintenance} 
          icon={<AlertCircle className="w-4 h-4" />} 
          color="rose" 
          onClick={() => { setActiveTab('allocation'); setFilterStatus('maintenance-broken'); setSearchQuery(''); }}
        />
      </div>

      {duplicateSNGroups.totalGroups > 0 && (
        <div className="bg-amber-50/70 border border-amber-200/80 rounded-none p-5 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-inner/5 animate-in fade-in duration-300">
          <div className="flex items-start gap-3">
            <div className="p-2.5 bg-amber-100 text-amber-700 rounded-none mt-0.5 shadow-sm">
              <AlertTriangle className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h5 className="text-xs font-black text-amber-900 uppercase tracking-wider">Phát hiện trùng khớp Serial Number (S/N)</h5>
              <p className="text-[10px] text-amber-700 font-bold mt-1 leading-relaxed">
                Hệ thống phát hiện có <span className="font-black text-amber-950 underline">{duplicateSNGroups.totalGroups} nhóm</span> Serial Number bị gán trùng cho <span className="font-black text-amber-950 underline">{duplicateSNGroups.totalAssets} thiết bị</span> khác nhau. Mỗi thiết bị thực tế cần một S/N duy nhất.
              </p>
            </div>
          </div>
          <Button 
            onClick={() => {
              const initialVals: {[key: string]: string} = {};
              Object.keys(duplicateSNGroups.groups).forEach(sn => {
                duplicateSNGroups.groups[sn].forEach(asset => {
                  initialVals[asset.id] = asset.serialNumber || '';
                });
              });
              setLocalDupSns(initialVals);
              setIsDuplicateSNModalOpen(true);
            }}
            className="bg-amber-600 hover:bg-amber-700 text-white text-[10px] font-black uppercase tracking-wider px-5 py-3 rounded-none border-none shadow-sm shadow-amber-200 shrink-0"
          >
            Khắc phục trùng S/N ngay
          </Button>
        </div>
      )}

      <div className="w-full bg-[#1E293B] text-slate-300 shrink-0 shadow-sm flex items-center justify-between overflow-x-auto hide-scrollbar rounded-none border-b border-slate-800">
        <div className="flex items-center">
          <button
            onClick={() => setActiveTab('allocation')}
            className={cn(
              "px-4 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all whitespace-nowrap rounded-none",
              activeTab === 'allocation'
                ? "border-tmmc-light/40 text-white bg-slate-800/50"
                : "border-transparent text-slate-400 hover:text-white hover:bg-slate-800/20"
            )}
          >
            Sơ đồ Phân bổ (Khoa/Phòng)
          </button>
          <button
            onClick={() => setActiveTab('inventory')}
            className={cn(
              "px-4 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all whitespace-nowrap rounded-none",
              activeTab === 'inventory'
                ? "border-tmmc-light/40 text-white bg-slate-800/50"
                : "border-transparent text-slate-400 hover:text-white hover:bg-slate-800/20"
            )}
          >
            Quản lý Tồn kho (Kho tổng)
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={cn(
              "px-4 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all whitespace-nowrap rounded-none",
              activeTab === 'history'
                ? "border-tmmc-light/40 text-white bg-slate-800/50"
                : "border-transparent text-slate-400 hover:text-white hover:bg-slate-800/20"
            )}
          >
            Nhật ký xuất/nhập & Chứng từ
          </button>
          <button
            onClick={() => setActiveTab('audit')}
            className={cn(
              "px-4 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all whitespace-nowrap rounded-none",
              activeTab === 'audit'
                ? "border-tmmc-light/40 text-white bg-slate-800/50"
                : "border-transparent text-slate-400 hover:text-white hover:bg-slate-800/20"
            )}
          >
            Kiểm kê
          </button>
        </div>
      </div>

      {activeTab !== 'history' && (
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3 bg-white p-3 rounded-none shadow-sm border border-zinc-100">
          <DebouncedSearchInput 
            placeholder="Tìm kiếm tài sản theo tên, serial number, ghi chú..." 
            className="w-full pl-11 pr-4 py-3 bg-zinc-50 border-none rounded-none text-xs font-black focus:ring-2 focus:ring-tmmc-light/10 outline-none transition-all placeholder:text-zinc-300"
            value={searchQuery}
            onChange={setSearchQuery}
            icon={<Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />}
          />
          <div className="flex items-center gap-2 shrink-0">
            <Select 
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              options={[
                { label: 'Tất cả loại', value: 'all' },
                ...assetCategories.map(c => ({ label: getFullCategoryPath(c.id), value: c.id }))
              ]}
              className="w-[165px] sm:w-[220px]"
              inputClassName="!py-2.5 !text-xs font-black bg-zinc-50/80 hover:bg-zinc-100/70 border-none rounded-none"
            />
            <Select 
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              options={[
                { label: 'Tất cả trạng thái', value: 'all' },
                { label: 'Sẵn có', value: 'available' },
                { label: 'Đang sử dụng', value: 'in-use' },
                { label: 'Bảo trì', value: 'maintenance' },
                { label: 'Hỏng', value: 'broken' },
                { label: 'Bảo trì / Hỏng', value: 'maintenance-broken' }
              ]}
              className="w-[155px] sm:w-[190px]"
              inputClassName="!py-2.5 !text-xs font-black bg-zinc-50/80 hover:bg-zinc-100/70 border-none rounded-none"
            />
          </div>
        </div>
      )}

      {activeTab === 'inventory' ? (
        <div className="space-y-6 animate-in fade-in duration-300">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-zinc-50 p-6 rounded-none border border-zinc-200/50">
            <div>
              <h3 className="text-sm font-black uppercase tracking-wider text-zinc-800 flex items-center gap-2">
                Hàng hóa & Thiết bị trong Kho tổng
              </h3>
              <p className="text-[10px] text-zinc-400 font-bold mt-1">Các thiết bị tồn kho chưa bàn giao khoa phòng, sẵn sàng để xuất hoặc phân bổ chuyển đi</p>
            </div>
            <div className="bg-emerald-500 text-white rounded-full py-1.5 px-4 font-black text-[10px] uppercase tracking-wider shadow-sm shadow-emerald-200">
              Có {filteredWarehouseAssets.length} loại thiết bị tồn kho
            </div>
          </div>

          <div className="overflow-x-auto rounded-none border border-zinc-100 bg-white shadow-sm">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-zinc-50 border-b border-zinc-150">
                  <th className="p-4 text-[10px] font-black text-zinc-500 uppercase tracking-wider">Tên tài sản</th>
                  <th className="p-4 text-[10px] font-black text-zinc-500 uppercase tracking-wider">Danh mục</th>
                  <th className="p-4 text-[10px] font-black text-zinc-500 uppercase tracking-wider text-center">Tồn kho</th>
                  <th className="p-4 text-[10px] font-black text-zinc-500 uppercase tracking-wider">Đơn vị</th>
                  <th className="p-4 text-[10px] font-black text-zinc-500 uppercase tracking-wider">Mã kiểm kê</th>
                  <th className="p-4 text-[10px] font-black text-zinc-500 uppercase tracking-wider">Serial Number</th>
                  <th className="p-4 text-[10px] font-black text-zinc-500 uppercase tracking-wider text-center">Hành động</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-50">
                {filteredWarehouseAssets.map((asset) => {
                  const cat = assetCategories.find(c => c.id === asset.categoryId);
                  return (
                    <tr key={asset.id} className="hover:bg-zinc-50/40 transition-colors">
                      <td className="p-4 min-w-[200px]">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-none bg-tmmc-light/10 text-tmmc-light flex items-center justify-center shrink-0">
                            {React.cloneElement(getCategoryIcon(cat?.name || '') as React.ReactElement, { className: 'w-4 h-4 text-tmmc-light' })}
                          </div>
                          <div>
                            <p className="text-xs font-black text-zinc-950 uppercase leading-snug">{asset.name}</p>
                            <p className="text-[9px] text-zinc-400 font-medium">Nhập ngày: {asset.purchaseDate || 'Chưa rõ'}</p>
                          </div>
                        </div>
                      </td>
                      <td className="p-4">
                        <span className="text-[10px] font-extrabold text-zinc-600 bg-zinc-100 px-2.5 py-1 rounded-none">
                          {getFullCategoryPath(asset.categoryId)}
                        </span>
                      </td>
                      <td className="p-4 text-center">
                        <span className="text-xs font-black text-tmmc-light bg-tmmc-light/10 px-3 py-1 rounded-none">
                          {asset.quantity || 1}
                        </span>
                      </td>
                      <td className="p-4 text-xs font-black text-zinc-600">
                        {asset.unit || 'Cái'}
                      </td>
                      <td className="p-4 text-[10px] font-bold text-zinc-500 uppercase">
                        {asset.inventoryId || '—'}
                      </td>
                      <td className="p-4 text-[10px] font-black text-zinc-500">
                        {asset.serialNumber || '—'}
                      </td>
                      <td className="p-4">
                        <div className="flex items-center justify-center gap-2">
                          <Button
                            onClick={() => {
                              setExportAssetId(asset.id);
                              setExportQuantity(1);
                              setExportType('allocation');
                              setIsExportModalOpen(true);
                            }}
                            className="bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-[10px] h-9 px-3.5 rounded-none flex items-center gap-1.5 transition-all shadow-md shadow-rose-200/50"
                          >
                            <ArrowUpRight className="w-3.5 h-3.5" /> XUẤT KHO
                          </Button>
                          <Button
                            onClick={() => setEditingAsset(asset)}
                            variant="outline"
                            className="text-[10px] h-9 px-3 rounded-none border-zinc-200 flex items-center gap-1"
                          >
                            Chi tiết
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredWarehouseAssets.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-24 text-center text-zinc-400">
                      <Monitor className="w-16 h-16 mx-auto mb-4 opacity-15" />
                      <p className="text-xs font-black uppercase tracking-widest leading-normal">Không có trang thiết bị tồn kho</p>
                      <p className="text-[10px] text-zinc-400 font-bold mt-1">Thay đổi bộ lọc tìm kiếm hoặc nạp thêm phiếu nhập kho mới</p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : activeTab === 'audit' ? (
        <div className="space-y-6 animate-in fade-in duration-300">
           <div className="bg-white p-6 rounded-none border border-zinc-100 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-100 pb-5 mb-5">
              <div>
                <h3 className="text-lg font-black text-zinc-900">Quản lý Kiểm kê Tài sản</h3>
                <p className="text-xs text-zinc-400 font-bold mt-1">Lập danh sách phiếu kiểm kê, bàn giao và đối chiếu hệ thống</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {auditSubTab === 'summary' ? (
                  <>
                    <Button 
                      onClick={() => printFlatAuditedAssets(filteredFlatAuditedAssets)}
                      disabled={filteredFlatAuditedAssets.length === 0}
                      className="h-10 px-6 rounded-none gap-2 font-black shadow-lg shadow-none text-xs text-white bg-tmmc-dark hover:bg-tmmc-dark/90 disabled:opacity-50"
                    >
                      <Printer className="w-4 h-4" /> IN BẢN TỔNG HỢP
                    </Button>
                    <Button 
                      onClick={handleExportAuditSummaryExcel}
                      disabled={filteredFlatAuditedAssets.length === 0}
                      className="h-10 px-6 rounded-none gap-2 font-black shadow-lg shadow-emerald-500/20 text-xs text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <Download className="w-4 h-4" /> XUẤT EXCEL TỔNG HỢP
                    </Button>
                  </>
                ) : (
                  <>
                    <Button 
                        onClick={() => printSelectedInventories(inventories.filter(i => selectedInventories.includes(i.id)))}
                        disabled={selectedInventories.length === 0}
                        className="h-10 px-6 rounded-none gap-2 font-black shadow-lg shadow-none text-xs text-white bg-tmmc-dark hover:bg-tmmc-dark/90 disabled:opacity-50"
                      >
                      <Printer className="w-4 h-4" /> IN BIÊN BẢN
                    </Button>
                    <Button 
                      onClick={() => {
                        setNewAudit({
                          inventoryDate: format(new Date(), 'yyyy-MM-dd'),
                          department: '',
                          auditor: currentUser.displayName,
                          deptRepresentative: departments.find(d => d.id === currentUser.departmentId)?.name || '',
                          notes: '',
                          assets: []
                        });
                        setIsAuditModalOpen(true);
                      }} 
                      className="h-10 px-6 rounded-none gap-2 font-black shadow-lg shadow-none text-xs text-white bg-tmmc-dark hover:bg-tmmc-dark/90"
                    >
                      <Plus className="w-4 h-4" /> TẠO PHIẾU KIỂM KÊ
                    </Button>
                  </>
                )}
              </div>
            </div>

            {/* Sub Tabs Selection */}
            <div className="w-full bg-[#1E293B] text-slate-300 shrink-0 shadow-sm flex items-center justify-between overflow-x-auto hide-scrollbar rounded-none border-b border-slate-800 mb-6">
              <div className="flex items-center">
                <button
                  onClick={() => setAuditSubTab('sheets')}
                  className={cn(
                    "px-4 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all whitespace-nowrap rounded-none",
                    auditSubTab === 'sheets'
                      ? "border-tmmc-light/40 text-white bg-slate-800/50"
                      : "border-transparent text-slate-400 hover:text-white hover:bg-slate-800/20"
                  )}
                >
                  Phiếu kiểm kê ({inventories.length})
                </button>
                <button
                  onClick={() => setAuditSubTab('summary')}
                  className={cn(
                    "px-4 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all whitespace-nowrap rounded-none",
                    auditSubTab === 'summary'
                      ? "border-tmmc-light/40 text-white bg-slate-800/50"
                      : "border-transparent text-slate-400 hover:text-white hover:bg-slate-800/20"
                  )}
                >
                  Bản tổng hợp tài sản kiểm kê ({flatAuditedAssets.length})
                </button>
                <button
                  onClick={() => setAuditSubTab('report')}
                  className={cn(
                    "px-4 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all whitespace-nowrap rounded-none",
                    auditSubTab === 'report'
                      ? "border-tmmc-light/40 text-white bg-slate-800/50"
                      : "border-transparent text-slate-400 hover:text-white hover:bg-slate-800/20"
                  )}
                >
                  Báo cáo
                </button>
              </div>
            </div>

            {auditSubTab === 'sheets' ? (
              <div className="overflow-x-auto rounded-none border border-zinc-100 bg-white p-2 animate-in fade-in duration-200">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-zinc-200 font-extrabold text-xs">
                      <th className="p-3 w-4">
                        <input type="checkbox" onChange={(e) => {
                          if (e.target.checked) setSelectedInventories(inventories.map(i => i.id));
                          else setSelectedInventories([]);
                        }} />
                      </th>
                      <th className="p-3 text-[10px] font-black text-zinc-400 uppercase">Ngày</th>
                      <th className="p-3 text-[10px] font-black text-zinc-400 uppercase">Khoa/Phòng</th>
                      <th className="p-3 text-[10px] font-black text-zinc-400 uppercase">Người kiểm kê</th>
                      <th className="p-3 text-[10px] font-black text-zinc-400 uppercase text-center">Tài sản</th>
                      <th className="p-3 text-[10px] font-black text-zinc-400 uppercase">Biên bản chữ ký</th>
                      <th className="p-3 text-[10px] font-black text-zinc-400 uppercase">Ghi chú</th>
                      <th className="p-3 text-[10px] font-black text-zinc-400 uppercase text-center">Hành động</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inventories.map((inv) => (
                      <tr key={inv.id} className="border-b border-zinc-50 hover:bg-zinc-50/20 transition-colors">
                        <td className="p-3">
                          <input type="checkbox" checked={selectedInventories.includes(inv.id)} onChange={() => {
                            if (selectedInventories.includes(inv.id)) setSelectedInventories(selectedInventories.filter(id => id !== inv.id));
                            else setSelectedInventories([...selectedInventories, inv.id]);
                          }} />
                        </td>
                        <td className="p-3 text-xs text-zinc-900 font-bold">{inv.inventoryDate}</td>
                        <td className="p-3 text-xs text-zinc-900 font-bold">{departments.find(d => d.id === inv.department)?.name || inv.department}</td>
                        <td className="p-3 text-xs text-zinc-900">{inv.auditor}</td>
                        <td className="p-3 text-xs text-center"><Badge variant="outline" className="font-extrabold">{inv.assets?.length || 0} tài sản</Badge></td>
                        <td className="p-3 text-xs">
                          {inv.signedReportUrl ? (
                            <a 
                              href={inv.signedReportUrl} 
                              target="_blank" 
                              rel="noreferrer" 
                              className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 text-emerald-600 border border-emerald-100 hover:bg-emerald-100 rounded-none text-[9px] font-black tracking-wider transition-colors"
                              title="Ấn để mở xem biên bản kiểm kê đã ký tên đóng dấu"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" /> ĐÃ ĐÍNH KÈM
                            </a>
                          ) : (
                            <button
                              onClick={() => {
                                setNewAudit(inv);
                                setIsAuditModalOpen(true);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-50 text-amber-600 border border-amber-100 hover:bg-amber-100 rounded-none text-[9px] font-black tracking-wider transition-colors animate-pulse"
                              title="Ấn để đính kèm hình ảnh biên bản chữ ký"
                            >
                              <Upload className="w-3 h-3 animate-bounce" /> ĐÍNH KÈM
                            </button>
                          )}
                        </td>
                        <td className="p-3 text-xs text-zinc-500 max-w-[200px] truncate" title={inv.notes}>{inv.notes || '—'}</td>
                        <td className="p-3 text-xs text-center flex gap-2 justify-center">
                            <Button variant="outline" size="sm" onClick={() => { setNewAudit(inv); setIsAuditModalOpen(true); }} className="text-zinc-700 h-7 text-[11px] rounded-none">Sửa</Button>
                            <Button variant="danger" size="sm" onClick={(e) => { e.stopPropagation(); setDeleteInventoryConfirmId(inv.id); }} className="h-7 text-[11px] rounded-none">Xoá</Button>
                        </td>
                      </tr>
                    ))}
                    {inventories.length === 0 && (
                      <tr>
                        <td colSpan={8} className="p-10 text-center text-zinc-400 text-xs font-bold uppercase tracking-wider">Chưa có dữ liệu kiểm kê nào.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            ) : auditSubTab === 'summary' ? (
              <div className="space-y-4 animate-in fade-in duration-200">
                {flatAuditedAssets.length > 0 && (
                  <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-tmmc-light/20 p-4 rounded-none flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm animate-in slide-in-from-top-2 duration-300">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-tmmc-dark text-white rounded-none flex items-center justify-center shrink-0 shadow-md shadow-none">
                        <RefreshCw className="w-4 h-4 animate-spin-slow" />
                      </div>
                      <div className="min-w-0 pr-2">
                        <h4 className="text-xs font-black text-blue-950 uppercase tracking-wider">Đồng bộ dữ liệu kiểm kê vào Sơ đồ Phân bổ</h4>
                        <p className="text-[10px] text-zinc-500 font-bold mt-0.5">
                          {selectedSummaryAssets.length > 0 ? (
                            <>
                              Đang chọn <strong className="text-tmmc-light text-xs">{selectedSummaryAssets.length} / {flatAuditedAssets.length}</strong> thiết bị để đồng bộ thông tin thực tế.
                            </>
                          ) : (
                            <>
                              Hệ thống có tổng cộng <strong className="text-tmmc-light text-xs">{flatAuditedAssets.length}</strong> thiết bị kiểm kê chi tiết sẵn sàng cập nhật trực tiếp.
                            </>
                          )}
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-2 flex-wrap">
                      {selectedSummaryAssets.length > 0 && (
                        <Button 
                          onClick={() => {
                            setSyncAllMode(false);
                            setIsSyncModalOpen(true);
                          }}
                          className="bg-tmmc-dark hover:bg-tmmc-dark/90 text-white text-[10px] font-black uppercase py-2 px-4 rounded-none h-9 flex items-center gap-1 border-none shadow-md shadow-none shrink-0"
                        >
                          <Zap className="w-3 h-3" /> ĐỒNG BỘ ĐÃ CHỌN ({selectedSummaryAssets.length})
                        </Button>
                      )}
                      <Button 
                        onClick={() => {
                          setSyncAllMode(true);
                          setIsSyncModalOpen(true);
                        }}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black uppercase py-2 px-4 rounded-none h-9 flex items-center gap-1 border-none shadow-md shadow-emerald-500/20 shrink-0"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" /> ĐỒNG BỘ TOÀN BỘ ({flatAuditedAssets.length})
                      </Button>
                      <Button 
                        disabled={isCleaningSync}
                        onClick={() => {
                          setShowCleanSyncConfirm(true);
                        }}
                        className="bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-black uppercase py-2 px-4 rounded-none h-9 flex items-center gap-1 border-none shadow-md shadow-rose-500/20 shrink-0"
                        title="Xóa toàn bộ các tài sản trùng/thừa được tạo từ đồng bộ kiểm kê trước đây"
                      >
                        {isCleaningSync ? (
                          <>
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" /> ĐANG DỌN SẠCH...
                          </>
                        ) : (
                          <>
                            <Trash2 className="w-3.5 h-3.5" /> DỌN SẠCH TÀI SẢN ĐỒNG BỘ
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                )}

                <div className="overflow-x-auto rounded-none border border-zinc-100 bg-white p-2">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-zinc-200 bg-zinc-50/50">
                        <th className="p-2.5 text-center w-10">
                          <input 
                            type="checkbox"
                            checked={
                              filteredFlatAuditedAssets.length > 0 && 
                              selectedSummaryAssets.length === filteredFlatAuditedAssets.length
                            }
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedSummaryAssets(filteredFlatAuditedAssets.map(item => item.syncKey));
                              } else {
                                setSelectedSummaryAssets([]);
                              }
                            }}
                          />
                        </th>
                        <th className="p-2.5 font-bold text-zinc-500 uppercase text-[9px] text-center w-8">STT</th>
                        <th className="p-2.5 font-bold text-zinc-500 uppercase text-[9px]">Phiếu Kiểm Kê</th>
                        <th className="p-2.5 font-bold text-zinc-500 uppercase text-[9px]">Tài sản / Loại máy</th>
                        <th className="p-2.5 font-bold text-zinc-500 uppercase text-[9px]">Số Serial (Sách vs Thực)</th>
                        <th className="p-2.5 font-bold text-zinc-500 uppercase text-[9px]">Phân bổ (Sách vs Thực)</th>
                        <th className="p-2.5 font-bold text-zinc-500 uppercase text-[9px]">Người dùng (Sách vs Thực)</th>
                        <th className="p-2.5 font-bold text-zinc-500 uppercase text-[9px]">Tình trạng (Gốc vs Thực)</th>
                        <th className="p-2.5 font-bold text-zinc-500 uppercase text-[9px] text-center w-24">Kết quả đối chiếu</th>
                        <th className="p-2.5 font-bold text-zinc-500 uppercase text-[9px]">Ghi chú thiết bị (Thực tế)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredFlatAuditedAssets.map((item, index) => {
                        let badgeVar: 'success' | 'warning' | 'error' | 'info' | 'purple' = 'success';
                        if (item.comparisonResult === 'Thừa' || item.comparisonResult === 'Thừa so với thực tế') badgeVar = 'warning';
                        else if (item.comparisonResult === 'Thiếu' || item.comparisonResult === 'Thiếu so với thực tế') badgeVar = 'error';
                        else if (item.comparisonResult === 'Sai lệch') badgeVar = 'purple';

                        return (
                          <tr key={item.syncKey} className="border-b border-zinc-50 hover:bg-zinc-50/50 transition-colors">
                            <td className="p-2.5 text-center">
                              <input 
                                type="checkbox"
                                checked={selectedSummaryAssets.includes(item.syncKey)}
                                onChange={() => {
                                  if (selectedSummaryAssets.includes(item.syncKey)) {
                                    setSelectedSummaryAssets(selectedSummaryAssets.filter(key => key !== item.syncKey));
                                  } else {
                                    setSelectedSummaryAssets([...selectedSummaryAssets, item.syncKey]);
                                  }
                                }}
                              />
                            </td>
                            <td className="p-2.5 text-center font-bold text-zinc-400">{index + 1}</td>
                            <td className="p-2.5">
                              <span className="font-bold text-zinc-800 block text-[11px]">{item.inventoryDeptName}</span>
                              <span className="text-[10px] text-zinc-400 block mt-0.5">Ngày: {item.inventoryDate} | Người lập: {item.auditor}</span>
                            </td>
                            <td className="p-2.5">
                              <span className="font-bold text-tmmc-light block text-[11px]">{item.assetName}</span>
                              <span className="text-[10px] text-zinc-400 block mt-0.5">Loại: {item.deviceTypeName}</span>
                            </td>
                            <td className="p-2.5 font-mono text-[10px]">
                              <span className="text-zinc-400 block">Sách: {item.systemSerial}</span>
                              <span className="text-zinc-800 font-bold block mt-0.5">Thực: {item.serialActual}</span>
                            </td>
                            <td className="p-2.5">
                              <span className="text-zinc-400 block">Sách: {item.systemDeptName}</span>
                              <span className="text-emerald-700 font-bold block mt-0.5">Thực: {item.locationActual}</span>
                            </td>
                            <td className="p-2.5">
                              <span className="text-zinc-400 block">Sách: {item.systemUserName}</span>
                              <span className="text-zinc-800 font-bold block mt-0.5">Thực: {item.userActualName}</span>
                            </td>
                            <td className="p-2.5">
                              <span className="text-zinc-400 block">Sách: {item.systemStatus}</span>
                              <span className="text-orange-700 font-bold block mt-0.5">Thực: {item.statusActual}</span>
                            </td>
                            <td className="p-2.5 text-center">
                              <Badge variant={badgeVar} className="px-1.5 py-0.5 text-[8px] font-black">{item.comparisonResult}</Badge>
                            </td>
                            <td className="p-2.5 text-zinc-500 font-bold max-w-[150px] truncate-none whitespace-normal text-[10px]" title={item.assetNotes}>{item.assetNotes || '—'}</td>
                          </tr>
                        );
                      })}
                      {filteredFlatAuditedAssets.length === 0 && (
                        <tr>
                          <td colSpan={10} className="p-10 text-center text-zinc-400 text-xs font-bold uppercase tracking-wider">
                            Không tìm thấy tài sản kiểm kê nào đúng với bộ lọc hiện tại.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="space-y-6 animate-in fade-in duration-300">
                {/* Custom Report Hub Banner */}
                <div className="bg-gradient-to-r from-zinc-900 to-zinc-800 p-6 rounded-none border border-zinc-700/30 text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
                  <div>
                    <span className="bg-tmmc-dark/20 text-blue-400 border border-tmmc-light/30 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest">
                      Hệ thống Thống kê & Phân tích
                    </span>
                    <h3 className="text-lg font-black tracking-tight mt-2 text-white">BÁO CÁO PHÂN TÍCH TRANG THIẾT BỊ</h3>
                    <p className="text-xs text-zinc-400 font-medium mt-1">
                      Thống kê tổng quan, sơ đồ cây phân bổ khoa phòng và phân loại chi tiết các dòng máy toàn viện
                    </p>
                  </div>
                  
                  {/* Data Source Switcher */}
                  <div className="bg-zinc-800/80 p-1.5 rounded-none border border-zinc-700/50 flex gap-1 self-start md:self-auto shadow-inner">
                    <button
                      onClick={() => setReportSource('system')}
                      className={cn(
                        "px-4 py-2 rounded-none text-xs font-black transition-all flex items-center gap-1.5",
                        reportSource === 'system'
                          ? "bg-tmmc-dark text-white shadow-md"
                          : "text-zinc-400 hover:text-white"
                      )}
                    >
                      <Layers className="w-3.5 h-3.5" /> TÀI SẢN HỆ THỐNG
                    </button>
                    <button
                      onClick={() => setReportSource('inventory')}
                      className={cn(
                        "px-4 py-2 rounded-none text-xs font-black transition-all flex items-center gap-1.5",
                        reportSource === 'inventory'
                          ? "bg-tmmc-dark text-white shadow-md"
                          : "text-zinc-400 hover:text-white"
                      )}
                    >
                      <ClipboardList className="w-3.5 h-3.5" /> THỰC TẾ KIỂM KÊ
                    </button>
                  </div>
                </div>

                {/* Sub Segment Tabs */}
                <div className="flex bg-zinc-100 p-1.5 rounded-none border border-zinc-200/50 shadow-inner gap-1">
                  <button
                    onClick={() => setReportActiveSection('overview')}
                    className={cn(
                      "flex-1 px-4 py-2.5 rounded-none text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-2",
                      reportActiveSection === 'overview'
                        ? "bg-white text-zinc-950 shadow-sm border border-zinc-200/20"
                        : "text-zinc-500 hover:text-zinc-950 hover:bg-white/40"
                    )}
                  >
                    <LayoutGrid className="w-4 h-4 text-tmmc-light" /> 1. Tổng quan Toàn viện
                  </button>
                  <button
                    onClick={() => setReportActiveSection('tree')}
                    className={cn(
                      "flex-1 px-4 py-2.5 rounded-none text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-2",
                      reportActiveSection === 'tree'
                        ? "bg-white text-zinc-950 shadow-sm border border-zinc-200/20"
                        : "text-zinc-500 hover:text-zinc-950 hover:bg-white/40"
                    )}
                  >
                    <FolderTree className="w-4 h-4 text-emerald-600" /> 2. Cây Phân bổ Khoa Phòng
                  </button>
                </div>

                {/* Sub Section: OVERVIEW (Toàn viện có bao nhiêu thiết bị từng loại) */}
                {reportActiveSection === 'overview' && (
                  <div className="space-y-4 animate-in fade-in duration-200">
                    <div className="bg-white p-6 rounded-none border border-zinc-100 shadow-sm">
                      <div className="flex items-center justify-between mb-6 pb-4 border-b border-zinc-100">
                        <div>
                          <h4 className="text-sm font-black text-zinc-800 uppercase tracking-wider">Tổng hợp Thiết bị toàn bệnh viện</h4>
                          <p className="text-[11px] text-zinc-400 font-bold mt-1">
                            Tổng số lượng thiết bị được ghi nhận: <span className="text-tmmc-light font-black">{reportData.grandTotalCount} cái</span> ({reportSource === 'system' ? 'Từ kho dữ liệu phân bổ' : 'Từ các phiếu kiểm kê thực tế'})
                          </p>
                        </div>
                        <span className="text-xs font-black bg-tmmc-light/10 text-tmmc-light px-3 py-1 rounded-none">
                          {reportData.overviewCategories.length} Nhóm ngành
                        </span>
                      </div>

                      {reportData.overviewCategories.length === 0 ? (
                        <div className="text-center py-10 text-zinc-400">
                          <Monitor className="w-12 h-12 mx-auto mb-3 opacity-20" />
                          <p className="text-xs font-black uppercase tracking-widest">Không tìm thấy tài sản nào</p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                          {reportData.overviewCategories.map(cat => {
                            const iconMap = (() => {
                              const low = cat.categoryName.toLowerCase();
                              if (low.includes('máy tính') || low.includes('pc') || low.includes('workstation')) return <Monitor className="w-6 h-6 text-tmmc-light" />;
                              if (low.includes('laptop') || low.includes('xách tay')) return <Laptop className="w-6 h-6 text-tmmc-light" />;
                              if (low.includes('màn hình')) return <Monitor className="w-6 h-6 text-amber-600" />;
                              if (low.includes('máy in')) return <Printer className="w-6 h-6 text-emerald-600" />;
                              if (low.includes('mạng') || low.includes('switch') || low.includes('router')) return <Network className="w-6 h-6 text-teal-600" />;
                              return <Layers className="w-6 h-6 text-zinc-600" />;
                            })();

                            return (
                              <div 
                                key={cat.categoryName} 
                                onClick={() => {
                                  setSelectedReportDetail({
                                    title: `Chi tiết loại thiết bị: ${cat.categoryName}`,
                                    filters: {
                                      simpleCategoryName: cat.categoryName
                                    }
                                  });
                                }}
                                className="bg-zinc-50/50 p-5 rounded-none border border-zinc-100/80 hover:border-tmmc-light/40 hover:bg-white hover:shadow-md cursor-pointer transition-all duration-300 flex flex-col justify-between group"
                              >
                                <div className="space-y-4">
                                  {/* Header card */}
                                  <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                      <div className="w-11 h-11 bg-white border border-zinc-100 rounded-none flex items-center justify-center shadow-sm group-hover:scale-105 transition-all">
                                        {iconMap}
                                      </div>
                                      <div>
                                        <h5 className="text-[12px] font-black text-zinc-800 leading-tight group-hover:text-tmmc-light transition-colors">{cat.categoryName}</h5>
                                        <p className="text-[10px] text-zinc-400 font-bold mt-0.5">Tỷ trọng: {cat.percentage}% toàn viện</p>
                                      </div>
                                    </div>
                                    <span className="text-xl font-black text-zinc-900 bg-white border border-zinc-100 px-3 py-1 rounded-none shadow-sm">
                                      {cat.count}
                                    </span>
                                  </div>

                                  {/* Progressive bar */}
                                  <div className="w-full bg-zinc-150 h-2 rounded-full overflow-hidden">
                                    <div 
                                      className="h-full bg-tmmc-dark rounded-none transition-all duration-500"
                                      style={{ width: `${cat.percentage}%` }}
                                    />
                                  </div>
                                </div>

                                {/* Inner breakdown models preview */}
                                <div className="mt-4 pt-3 border-t border-zinc-200/50 space-y-1.5">
                                  <div className="flex items-center justify-between">
                                    <p className="text-[9px] font-black tracking-wider text-zinc-400 uppercase">Top model phổ biến:</p>
                                    <span className="text-[9px] text-tmmc-light font-black uppercase tracking-wider group-hover:underline">Xem tất cả &rarr;</span>
                                  </div>
                                  <div className="max-h-24 overflow-y-auto space-y-1 pr-1">
                                    {cat.subModels.slice(0, 3).map(sub => (
                                      <div 
                                        key={sub.name} 
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setSelectedReportDetail({
                                            title: `Chi tiết dòng máy: ${sub.name}`,
                                            filters: {
                                              simpleCategoryName: cat.categoryName,
                                              modelName: sub.name
                                            }
                                          });
                                        }}
                                        className="flex items-center justify-between text-[10px] text-zinc-650 font-bold hover:text-tmmc-light hover:bg-tmmc-light/5 px-1.5 py-1 rounded cursor-pointer transition-all duration-150"
                                      >
                                        <span className="truncate max-w-[150px]" title={sub.name}>{sub.name}</span>
                                        <span className="bg-zinc-100/80 text-zinc-650 group-hover:bg-tmmc-light/15/50 px-1.5 py-0.5 rounded text-[9px] font-black">{sub.count} cái</span>
                                      </div>
                                    ))}
                                    {cat.subModels.length > 3 && (
                                      <p className="text-[9px] text-zinc-400 font-black italic mt-1">+ {cat.subModels.length - 3} model khác...</p>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Sub Section: TREE BREAKDOWN (Phân ra cây ra ở mỗi khoa phòng là bao nhiêu) */}
                {reportActiveSection === 'tree' && (
                  <div className="space-y-4 animate-in fade-in duration-200">
                    <div className="bg-white p-6 rounded-none border border-zinc-100 shadow-sm">
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-zinc-100 mb-6">
                        <div>
                          <h4 className="text-sm font-black text-zinc-800 uppercase tracking-wider">Cơ cấu phân bổ cây phân nhánh</h4>
                          <p className="text-[11px] text-zinc-400 font-bold mt-1">
                            Xem chi tiết số lượng thiết bị từng loại tại mỗi khoa phòng khoa học và trực quan
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-[10px] font-black rounded-none h-8"
                            onClick={() => {
                              const keys = reportData.categoryTree.map(t => `cat-${t.categoryName}`);
                              const deptKeys = reportData.deptTree.map(t => `dept-${t.departmentName}`);
                              expandAllNodes([...keys, ...deptKeys]);
                            }}
                          >
                            Mở rộng tất cả
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-[10px] font-black rounded-none h-8"
                            onClick={collapseAllNodes}
                          >
                            Thu gọn tất cả
                          </Button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {/* Column Left: Browse by Device Type */}
                        <div className="border border-zinc-100 rounded-none p-5 space-y-4">
                          <div className="flex items-center gap-2 pb-2 border-b border-zinc-50">
                            <Layers className="w-4 h-4 text-tmmc-light" />
                            <h5 className="text-[12px] font-black text-zinc-800 uppercase tracking-wider">Phân tích: LOẠI THIẾT BỊ &gt; KHOA PHÒNG</h5>
                          </div>

                          <div className="space-y-2 max-h-[500px] overflow-y-auto pr-2">
                            {reportData.categoryTree.map(node => {
                              const nodeKey = `cat-${node.categoryName}`;
                              const isExpanded = !!expandedReportNodes[nodeKey];

                              return (
                                <div key={node.categoryName} className="border border-zinc-100 rounded-none overflow-hidden shadow-sm hover:border-zinc-200/60 transition-all">
                                  <button
                                    onClick={() => setExpandedReportNodes(prev => ({ ...prev, [nodeKey]: !isExpanded }))}
                                    className="w-full bg-zinc-50 hover:bg-zinc-100/60 p-3 flex items-center justify-between transition-colors text-left"
                                  >
                                    <div className="flex items-center gap-2">
                                      {isExpanded ? <ChevronDown className="w-4 h-4 text-zinc-500" /> : <ChevronRight className="w-4 h-4 text-zinc-500" />}
                                      <span className="text-[11px] font-black text-zinc-800 uppercase tracking-wide">{node.categoryName}</span>
                                    </div>
                                    <span className="text-xs font-black text-tmmc-light bg-white px-2 py-0.5 rounded-none border border-zinc-100 shadow-sm">
                                      {node.total} cái
                                    </span>
                                  </button>

                                  {isExpanded && (
                                    <div className="p-3 bg-white divide-y divide-zinc-50">
                                      {node.departments.map(dept => (
                                        <div key={dept.departmentName} className="flex items-center justify-between py-1.5 text-[11px] text-zinc-700 font-bold hover:bg-zinc-50/40 px-2 rounded transition-colors">
                                          <div className="flex items-center gap-1.5">
                                            <Building2 className="w-3.5 h-3.5 text-zinc-400" />
                                            <span>{dept.departmentName}</span>
                                          </div>
                                          <span className="text-zinc-900 bg-zinc-100 px-2 py-0.5 rounded font-black text-[10px]">
                                            {dept.count} chiếc
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* Column Right: Browse by Department */}
                        <div className="border border-zinc-100 rounded-none p-5 space-y-4">
                          <div className="flex items-center gap-2 pb-2 border-b border-zinc-50">
                            <Building2 className="w-4 h-4 text-emerald-600" />
                            <h5 className="text-[12px] font-black text-zinc-800 uppercase tracking-wider">Phân tích: KHOA PHÒNG &gt; LOẠI THIẾT BỊ</h5>
                          </div>

                          <div className="space-y-2 max-h-[500px] overflow-y-auto pr-2">
                            {reportData.deptTree.map(node => {
                              const nodeKey = `dept-${node.departmentName}`;
                              const isExpanded = !!expandedReportNodes[nodeKey];

                              return (
                                <div key={node.departmentName} className="border border-zinc-100 rounded-none overflow-hidden shadow-sm hover:border-zinc-200/60 transition-all">
                                  <button
                                    onClick={() => setExpandedReportNodes(prev => ({ ...prev, [nodeKey]: !isExpanded }))}
                                    className="w-full bg-zinc-50 hover:bg-zinc-100/60 p-3 flex items-center justify-between transition-colors text-left"
                                  >
                                    <div className="flex items-center gap-2">
                                      {isExpanded ? <ChevronDown className="w-4 h-4 text-zinc-500" /> : <ChevronRight className="w-4 h-4 text-zinc-500" />}
                                      <span className="text-[11px] font-black text-zinc-800 uppercase tracking-wide truncate max-w-[200px]" title={node.departmentName}>
                                        {node.departmentName}
                                      </span>
                                    </div>
                                    <span className="text-xs font-black text-emerald-600 bg-white px-2 py-0.5 rounded-none border border-zinc-100 shadow-sm">
                                      {node.total} cái
                                    </span>
                                  </button>

                                  {isExpanded && (
                                    <div className="p-3 bg-white divide-y divide-zinc-50">
                                      {node.categories.map(cat => (
                                        <div key={cat.categoryName} className="flex items-center justify-between py-1.5 text-[11px] text-zinc-700 font-bold hover:bg-zinc-50/40 px-2 rounded transition-colors">
                                          <div className="flex items-center gap-1.5">
                                            <Layers className="w-3.5 h-3.5 text-zinc-400" />
                                            <span>{cat.categoryName}</span>
                                          </div>
                                          <span className="text-zinc-900 bg-zinc-100 px-2 py-0.5 rounded font-black text-[10px]">
                                            {cat.count} chiếc
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      ) : activeTab === 'history' ? (
        <div className="space-y-6 animate-in fade-in duration-300">
          {/* Header & Quick stats */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-tmmc-light/5 p-5 rounded-none border border-tmmc-light/10 flex items-center justify-between">
              <div>
                <p className="text-[9px] font-black uppercase tracking-wider text-tmmc-light">TỔNG SỐ GIAO DỊCH KHO</p>
                <h4 className="text-2xl font-black text-blue-950 mt-1">{historyStats.total} <span className="text-xs font-semibold text-tmmc-light">bản ghi</span></h4>
                <p className="text-[9px] text-tmmc-light font-bold mt-1">Trong khoảng thời gian đã chọn</p>
              </div>
              <div className="w-12 h-12 bg-tmmc-light/15 text-tmmc-light rounded-none flex items-center justify-center shadow-inner">
                <History className="w-6 h-6" />
              </div>
            </div>

            <div className="bg-emerald-50/50 p-5 rounded-none border border-emerald-100/50 flex items-center justify-between">
              <div>
                <p className="text-[9px] font-black uppercase tracking-wider text-emerald-500">ĐÃ ĐÍNH KÈM CHỨNG TỪ</p>
                <h4 className="text-2xl font-black text-emerald-950 mt-1">{historyStats.hasDoc} <span className="text-xs font-semibold text-emerald-600">biên bản</span></h4>
                <p className="text-[9px] text-emerald-500 font-bold mt-1">Đầy đủ file ký nhận / hóa đơn minh chứng</p>
              </div>
              <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-none flex items-center justify-center shadow-inner">
                <CheckCircle2 className="w-6 h-6" />
              </div>
            </div>

            <div className="bg-amber-50/60 p-5 rounded-none border border-amber-100/50 flex items-center justify-between">
              <div>
                <p className="text-[9px] font-black uppercase tracking-wider text-amber-500">THIẾU MINH CHỨNG - CẦN BỔ SUNG</p>
                <h4 className="text-2xl font-black text-amber-950 mt-1">{historyStats.missingDoc} <span className="text-xs font-semibold text-amber-600">biên bản</span></h4>
                <p className="text-[9px] text-amber-500 font-bold mt-1">Cần bổ sung ảnh chụp biên bản ký nhận giấy</p>
              </div>
              <div className="w-12 h-12 bg-amber-100 text-amber-600 rounded-none flex items-center justify-center shadow-inner">
                <AlertCircle className="w-6 h-6" />
              </div>
            </div>
          </div>

          {/* Action and Filter Hub */}
          <div className="bg-white p-5 rounded-none border border-zinc-100 shadow-sm space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-3 border-b border-zinc-105">
               <div>
                 <h4 className="text-xs font-black uppercase tracking-wider text-zinc-800">Bộ lọc thông tin & Kết xuất dữ liệu</h4>
                 <p className="text-[10px] text-zinc-400 font-bold mt-0.5">Tìm kiếm giao dịch và in ấn biên bản hóa đơn tương ứng</p>
               </div>
               <div className="flex items-center gap-2">
                 <Button 
                   variant="outline" 
                   onClick={() => printXNTReport(reportStartDate, reportEndDate)}
                   className="h-9 px-4 rounded-none text-[10px] font-black border-zinc-200 text-zinc-700 flex items-center gap-1.5 hover:bg-zinc-50"
                 >
                   <Printer className="w-3.5 h-3.5" /> IN BÁO CÁO XNT
                 </Button>
                 <Button 
                   onClick={handleExportXNT}
                   className="h-9 px-4 rounded-none text-[10px] font-black bg-emerald-600 hover:bg-emerald-700 text-white border-none flex items-center gap-1.5"
                 >
                   <FileSpreadsheet className="w-3.5 h-3.5" /> XUẤT FILE EXCEL
                 </Button>
                 <Button 
                   onClick={openAddMovementModal}
                   className="h-9 px-4 rounded-none text-[10px] font-black bg-tmmc-dark hover:bg-tmmc-dark/90 text-white border-none flex items-center gap-1.5"
                 >
                   <Plus className="w-3.5 h-3.5" /> THÊM PHIẾU GIAO DỊCH
                 </Button>
               </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-6 gap-3">
              <DebouncedSearchInput 
                placeholder="Tìm theo tên thiết bị, serial, người lập, nơi nhận..." 
                className="w-full pl-9 pr-3 py-2.5 bg-zinc-50 border border-zinc-100 rounded-none text-xs font-black focus:outline-none focus:ring-2 focus:ring-tmmc-light/10 placeholder:text-zinc-300"
                value={historySearchQuery}
                onChange={setHistorySearchQuery}
                icon={<Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-400" />}
                containerClassName="relative md:col-span-2"
              />

              <div>
                <select
                  value={historyTypeFilter}
                  onChange={(e) => setHistoryTypeFilter(e.target.value)}
                  className="w-full bg-zinc-50 border border-zinc-100 rounded-none px-3 py-2.5 text-[10px] font-black focus:outline-none focus:ring-2 focus:ring-tmmc-light/10"
                >
                  <option value="all">-- Tất cả giao dịch --</option>
                  <option value="import">Nhập kho mới</option>
                  <option value="handover">Bàn giao / Xuất kho</option>
                  <option value="return">Thu hồi / Trả lại</option>
                  <option value="retire">Thanh lý / Hủy bỏ</option>
                </select>
              </div>

              <div>
                <select
                  value={historyVoucherFilter}
                  onChange={(e) => setHistoryVoucherFilter(e.target.value)}
                  className="w-full bg-zinc-50 border border-zinc-100 rounded-none px-3 py-2.5 text-[10px] font-black focus:outline-none focus:ring-2 focus:ring-tmmc-light/10"
                >
                  <option value="all">-- Trạng thái chứng từ --</option>
                  <option value="has_doc">Đã đính kèm minh chứng</option>
                  <option value="no_doc">Chưa đính kèm minh chứng</option>
                </select>
              </div>

              <div className="md:col-span-2 flex items-center gap-2">
                <div className="flex-1">
                  <Input 
                    type="date" 
                    value={reportStartDate} 
                    onChange={e => setReportStartDate(e.target.value)} 
                    className="h-[38px] !py-0 text-[11px] rounded-none font-semibold" 
                    title="Từ ngày"
                  />
                </div>
                <span className="text-[10px] font-black text-zinc-400 uppercase shrink-0">đến</span>
                <div className="flex-1">
                  <Input 
                    type="date" 
                    value={reportEndDate} 
                    onChange={e => setReportEndDate(e.target.value)} 
                    className="h-[38px] !py-0 text-[11px] rounded-none font-semibold" 
                    title="Đến ngày"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* List of movements */}
          <div className="overflow-x-auto rounded-none border border-zinc-150/80 bg-white shadow-sm">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-zinc-50 border-b border-zinc-150">
                  <th className="p-4 text-[10px] font-black text-zinc-500 uppercase tracking-wider">Thời gian</th>
                  <th className="p-4 text-[10px] font-black text-zinc-500 uppercase tracking-wider">Giao dịch</th>
                  <th className="p-4 text-[10px] font-black text-zinc-500 uppercase tracking-wider">Thiết bị & Serial</th>
                  <th className="p-4 text-[10px] font-black text-zinc-500 uppercase tracking-wider text-center">Số lượng</th>
                  <th className="p-4 text-[10px] font-black text-zinc-500 uppercase tracking-wider">Nơi giao nhận</th>
                  <th className="p-4 text-[10px] font-black text-zinc-500 uppercase tracking-wider">Người lập</th>
                  <th className="p-4 text-[10px] font-black text-zinc-500 uppercase tracking-wider text-center">Chứng từ</th>
                  <th className="p-4 text-[10px] font-black text-zinc-500 uppercase tracking-wider text-center">Hành động</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {paginatedMovements.map((move) => (
                  <tr key={move.id} className="hover:bg-zinc-50/40 transition-colors">
                    <td className="p-4 text-[10px] font-bold text-zinc-500 whitespace-nowrap">
                      {move.createdAt?.toDate ? format(move.createdAt.toDate(), 'dd/MM/yyyy HH:mm') : 'Mới tạo'}
                    </td>
                    <td className="p-4 whitespace-nowrap">
                      <Badge className={cn(
                        "text-[8px] py-0.5 font-extrabold px-2 uppercase rounded-none border-none",
                        move.type === 'import' ? 'bg-emerald-50 text-emerald-600' :
                        move.type === 'handover' ? 'bg-tmmc-light/10 text-tmmc-light' :
                        move.type === 'return' ? 'bg-amber-50 text-amber-600' : 'bg-rose-50 text-rose-600'
                      )}>
                        {move.type === 'import' ? 'Nhập kho' :
                         move.type === 'handover' ? 'Bàn giao' :
                         move.type === 'return' ? 'Thu hồi' : 'Thanh lý'}
                      </Badge>
                    </td>
                    <td className="p-4">
                      <p className="text-xs font-black text-zinc-950 uppercase leading-snug">{move.assetName}</p>
                      {move.serialNumber && (
                        <p className="text-[9px] text-zinc-400 font-mono mt-0.5">S/N: {move.serialNumber}</p>
                      )}
                    </td>
                    <td className="p-4 text-center whitespace-nowrap">
                      <span className="text-xs font-black text-zinc-700 bg-zinc-100 px-2.5 py-0.5 rounded-none">
                        {move.quantity || 1} {move.unit || 'Cái'}
                      </span>
                    </td>
                    <td className="p-4">
                      {move.type === 'handover' || move.type === 'return' ? (
                        <div>
                           <p className="text-[10px] font-black text-zinc-800">{move.departmentName || 'Khoa/Phòng'}</p>
                           {move.recipientName && (
                             <p className="text-[9px] text-zinc-400 font-bold mt-0.5">
                               {move.type === 'return' ? 'Người giao' : 'Người nhận'}: {move.recipientName}
                             </p>
                           )}
                        </div>
                      ) : (
                        <span className="text-[9px] font-bold text-zinc-300 uppercase tracking-tighter">—</span>
                      )}
                    </td>
                    <td className="p-4 text-xs font-bold text-zinc-500 whitespace-nowrap">
                      {move.userName || 'Bác sĩ / Kỹ sư'}
                    </td>
                    <td className="p-4 text-center whitespace-nowrap">
                      {move.documentUrl ? (
                        <button
                          onClick={() => {
                            setSelectedMovement(move);
                            setIsMovementDetailOpen(true);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 text-emerald-600 border border-emerald-100 hover:bg-emerald-100 rounded-none text-[9px] font-black transition-colors"
                          title="Xem ảnh chứng từ"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> ĐÃ ĐÍNH KÈM
                        </button>
                      ) : (
                        <button
                          onClick={() => {
                            setSelectedMovement(move);
                            setIsMovementDetailOpen(true);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-50 text-amber-600 border border-amber-100 hover:bg-amber-100 rounded-none text-[9px] font-black transition-colors animate-pulse"
                          title="Bổ sung hình ảnh chứng từ"
                        >
                          <Upload className="w-3.5 h-3.5" /> TẢI LÊN FILE
                        </button>
                      )}
                    </td>
                    <td className="p-4 whitespace-nowrap">
                      <div className="flex items-center justify-center gap-1.5">
                        <Button
                          onClick={() => printMovementReceipt(move)}
                          variant="outline"
                          className="h-8 px-2.5 font-bold text-[8px] uppercase tracking-wider text-tmmc-light border-tmmc-light/20 hover:bg-tmmc-light/10 flex items-center gap-1 rounded-none"
                          title="In Biên bản giao nhận khổ A4"
                        >
                          <Printer className="w-3.5 h-3.5" /> IN BIÊN BẢN
                        </Button>
                        <Button
                          onClick={() => {
                            setSelectedMovement(move);
                            setIsMovementDetailOpen(true);
                          }}
                          className="h-8 px-2.5 font-black text-[8px] uppercase tracking-wider bg-zinc-900 hover:bg-zinc-800 text-white border-none rounded-none"
                        >
                          CHI TIẾT
                        </Button>
                        <Button
                          onClick={() => openEditMovementModal(move)}
                          variant="outline"
                          className="h-8 px-2.5 font-bold text-[8px] uppercase tracking-wider text-amber-600 border-amber-200 hover:bg-amber-50 flex items-center gap-1 rounded-none"
                          title="Sửa phiếu"
                        >
                          <Edit className="w-3.5 h-3.5" /> SỬA
                        </Button>
                        <Button
                          onClick={() => setDeleteMovementConfirmId(move.id)}
                          variant="outline"
                          className="h-8 px-2.5 font-bold text-[8px] uppercase tracking-wider text-rose-600 border-rose-200 hover:bg-rose-50 flex items-center gap-1 rounded-none"
                          title="Xóa phiếu"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> XÓA
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredMovements.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-24 text-center text-zinc-400">
                      <History className="w-16 h-16 mx-auto mb-4 opacity-15" />
                      <p className="text-xs font-black uppercase tracking-widest leading-normal">Không có bản ghi nhật ký kho nào</p>
                      <p className="text-[10px] text-zinc-400 font-bold mt-1">Thay đổi thời gian hoặc chuyển bộ lọc tìm kiếm để tải dữ liệu lịch sử</p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls */}
          {(() => {
            const totalHistoryPages = Math.ceil(filteredMovements.length / historyPageSize);
            if (totalHistoryPages <= 1) return null;
            return (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-zinc-50 p-4 rounded-none border border-zinc-150/50 mt-4">
                <span className="text-[10px] font-black text-zinc-500 uppercase tracking-wider">
                  Hiển thị {Math.min(filteredMovements.length, (historyPage - 1) * historyPageSize + 1)}-
                  {Math.min(filteredMovements.length, historyPage * historyPageSize)} trong số {filteredMovements.length} bản ghi
                </span>
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="outline"
                    onClick={() => setHistoryPage(prev => Math.max(1, prev - 1))}
                    disabled={historyPage === 1}
                    className="h-8 px-2.5 text-[10px] font-black border-zinc-200 text-zinc-700 disabled:opacity-40"
                  >
                    TRƯỚC
                  </Button>
                  {/* Intelligent Page Buttons */}
                  {(() => {
                    const pages = [];
                    const maxButtons = 5;
                    let startPage = Math.max(1, historyPage - Math.floor(maxButtons / 2));
                    let endPage = Math.min(totalHistoryPages, startPage + maxButtons - 1);

                    if (endPage - startPage + 1 < maxButtons) {
                      startPage = Math.max(1, endPage - maxButtons + 1);
                    }

                    if (startPage > 1) {
                      pages.push(
                        <Button
                          key={1}
                          variant={historyPage === 1 ? "default" : "outline"}
                          onClick={() => setHistoryPage(1)}
                          className={cn(
                            "h-8 w-8 p-0 text-[10px] font-black rounded-none",
                            historyPage === 1 ? "bg-zinc-950 text-white font-black" : "border-zinc-200 text-zinc-700 hover:bg-zinc-100"
                          )}
                        >
                          1
                        </Button>
                      );
                      if (startPage > 2) {
                        pages.push(<span key="ell-1" className="px-1 text-[10px] font-black text-zinc-400">...</span>);
                      }
                    }

                    for (let p = startPage; p <= endPage; p++) {
                      pages.push(
                        <Button
                          key={p}
                          variant={historyPage === p ? "default" : "outline"}
                          onClick={() => setHistoryPage(p)}
                          className={cn(
                            "h-8 w-8 p-0 text-[10px] font-black rounded-none",
                            historyPage === p ? "bg-zinc-950 text-white font-black" : "border-zinc-200 text-zinc-700 hover:bg-zinc-100"
                          )}
                        >
                          {p}
                        </Button>
                      );
                    }

                    if (endPage < totalHistoryPages) {
                      if (endPage < totalHistoryPages - 1) {
                        pages.push(<span key="ell-2" className="px-1 text-[10px] font-black text-zinc-400">...</span>);
                      }
                      pages.push(
                        <Button
                          key={totalHistoryPages}
                          variant={historyPage === totalHistoryPages ? "default" : "outline"}
                          onClick={() => setHistoryPage(totalHistoryPages)}
                          className={cn(
                            "h-8 w-8 p-0 text-[10px] font-black rounded-none",
                            historyPage === totalHistoryPages ? "bg-zinc-950 text-white font-black" : "border-zinc-200 text-zinc-700 hover:bg-zinc-100"
                          )}
                        >
                          {totalHistoryPages}
                        </Button>
                      );
                    }

                    return pages;
                  })()}
                  <Button
                    variant="outline"
                    onClick={() => setHistoryPage(prev => Math.min(totalHistoryPages, prev + 1))}
                    disabled={historyPage === totalHistoryPages}
                    className="h-8 px-2.5 text-[10px] font-black border-zinc-200 text-zinc-700 disabled:opacity-40"
                  >
                    SAU
                  </Button>
                </div>
              </div>
            );
          })()}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Compact Tree Header & Quick Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-zinc-50/50 p-3.5 rounded-none border border-zinc-150/60 shadow-sm">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-none bg-tmmc-light/10 border border-tmmc-light/20 flex items-center justify-center shrink-0">
                <FolderTree className="w-4 h-4 text-tmmc-light" />
              </div>
              <div className="min-w-0">
                <h3 className="text-xs font-black uppercase tracking-wider text-zinc-950 flex items-center gap-1.5 leading-none">
                  Sơ đồ phân bổ dạng cây
                </h3>
                <span className="text-[9px] text-zinc-400 font-bold mt-1.5 block leading-none">
                  Click dòng để đóng/mở nhánh nhanh • {groupedAssets.reduce((acc, b) => acc + b.floors.reduce((accF, f) => accF + f.units.reduce((accU, u) => accU + u.assets.length, 0), 0), 0)} thiết bị đã phân bổ
                </span>
              </div>
            </div>
            
            <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
              <button
                type="button"
                onClick={() => setCollapsedNodes({})}
                className="px-2.5 py-1.5 text-[9px] uppercase tracking-widest font-extrabold text-zinc-600 hover:text-zinc-950 hover:bg-zinc-50 active:bg-zinc-100 border border-zinc-200 rounded-none shadow-sm transition-all flex items-center gap-1 bg-white"
              >
                <ChevronDown className="w-3 h-3 text-zinc-500" /> Mở rộng
              </button>
              <button
                type="button"
                onClick={() => {
                  const collapsed: Record<string, boolean> = {};
                  groupedAssets.forEach(b => {
                    collapsed[b.id] = true;
                    b.floors.forEach(f => {
                      collapsed[f.id] = true;
                      f.units.forEach(u => {
                        collapsed[u.id] = true;
                      });
                    });
                  });
                  setCollapsedNodes(collapsed);
                }}
                className="px-2.5 py-1.5 text-[9px] uppercase tracking-widest font-extrabold text-zinc-600 hover:text-zinc-950 hover:bg-zinc-50 active:bg-zinc-100 border border-zinc-200 rounded-none shadow-sm transition-all flex items-center gap-1 bg-white"
              >
                <ChevronRight className="w-3 h-3 text-zinc-500" /> Thu gọn
              </button>
            </div>
          </div>

          {/* Tree Container */}
          <div className="bg-white rounded-none p-6 border border-zinc-150 shadow-sm space-y-4">
            {(() => {
              const isFiltering = searchQuery.trim() !== '' || filterCategory !== 'all' || filterStatus !== 'all';
              
              // Filter buildings that have matching assets if filtering
              const visibleBuildings = groupedAssets.filter(building => {
                if (!isFiltering) return true;
                const totalBuildingAssets = building.floors.reduce((acc, f) => acc + f.units.reduce((accU, u) => accU + u.assets.length, 0), 0);
                return totalBuildingAssets > 0;
              });

              if (visibleBuildings.length === 0) {
                return (
                  <p className="text-center text-xs font-bold text-zinc-400 uppercase tracking-wider py-12">
                    {isFiltering ? "Không tìm thấy thiết bị nào khớp với bộ lọc tìm kiếm" : "Không tìm thấy dữ liệu phân cấp tòa nhà nào"}
                  </p>
                );
              }

              return visibleBuildings.map(building => {
                const totalBuildingAssets = building.floors.reduce((acc, f) => acc + f.units.reduce((accU, u) => accU + u.assets.length, 0), 0);
                const isBuildingCollapsed = isFiltering ? false : !!collapsedNodes[building.id];
                
                // Filter floors of this building
                const visibleFloors = building.floors.filter(floor => {
                  if (!isFiltering) return true;
                  const totalFloorAssets = floor.units.reduce((accU, u) => accU + u.assets.length, 0);
                  return totalFloorAssets > 0;
                });

                return (
                  <div key={building.id} className="space-y-2 border-b border-zinc-100 last:border-b-0 pb-4 last:pb-0">
                    {/* Building Row (Root) */}
                    <div 
                      onClick={() => {
                        if (!isFiltering) {
                          setCollapsedNodes(prev => ({ ...prev, [building.id]: !prev[building.id] }));
                        }
                      }}
                      className={cn(
                        "flex items-center justify-between p-3 bg-zinc-900 text-white rounded-none select-none transition-all hover:bg-zinc-850 shadow-sm",
                        isFiltering ? "cursor-default" : "cursor-pointer"
                      )}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {!isFiltering && (
                          isBuildingCollapsed ? (
                            <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-zinc-400 shrink-0" />
                          )
                        )}
                        <div className="w-8 h-8 bg-tmmc-dark rounded-none flex items-center justify-center shrink-0 shadow-md">
                          <Home className="w-4 h-4 text-white" />
                        </div>
                        <div>
                          <h3 className="text-xs font-black uppercase tracking-wider leading-none">
                            {building.name}
                          </h3>
                          <span className="text-[7px] font-black uppercase opacity-65 tracking-widest mt-0.5 block">
                            Tòa nhà • {building.floors.length} Tầng lầu
                          </span>
                        </div>
                      </div>
                      <Badge variant="success" className="bg-tmmc-dark/20 text-blue-400 border-none border-tmmc-light/20 text-[9px] font-black tracking-widest uppercase">
                        {totalBuildingAssets} THIẾT BỊ
                      </Badge>
                    </div>

                    {/* Building Content (Floors) */}
                    {!isBuildingCollapsed && (
                      <div className="pl-4 border-l border-dashed border-zinc-200 space-y-2.5 mt-2 ml-4">
                        {visibleFloors.length === 0 && (
                          <p className="text-[10px] font-bold text-zinc-300 uppercase tracking-widest italic py-2 pl-4">
                            Chưa có tầng lầu
                          </p>
                        )}
                        {visibleFloors.map(floor => {
                          const isFloorCollapsed = isFiltering ? false : !!collapsedNodes[floor.id];
                          const totalFloorAssets = floor.units.reduce((accU, u) => accU + u.assets.length, 0);

                          // Filter units of this floor
                          const visibleUnits = floor.units.filter(unit => {
                            if (!isFiltering) return true;
                            return unit.assets.length > 0;
                          });

                          return (
                            <div key={floor.id} className="space-y-2">
                              {/* Floor Row */}
                              <div 
                                onClick={() => {
                                  if (!isFiltering) {
                                    setCollapsedNodes(prev => ({ ...prev, [floor.id]: !prev[floor.id] }));
                                  }
                                }}
                                className={cn(
                                  "flex items-center justify-between p-2.5 bg-zinc-50 hover:bg-zinc-100 border border-zinc-150 rounded-none select-none transition-all",
                                  isFiltering ? "cursor-default" : "cursor-pointer"
                                )}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  {!isFiltering && (
                                    isFloorCollapsed ? (
                                      <ChevronRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                                    ) : (
                                      <ChevronDown className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                                    )
                                  )}
                                  <div className="w-7 h-7 bg-emerald-50 rounded-none flex items-center justify-center shrink-0 border border-emerald-100">
                                    <Layers className="w-3.5 h-3.5 text-emerald-600" />
                                  </div>
                                  <h4 className="text-[11px] font-black text-zinc-800 uppercase tracking-widest">
                                    {floor.name}
                                  </h4>
                                </div>
                                <Badge variant="success" className="text-[8px] font-bold">
                                  {totalFloorAssets} thiết bị
                                </Badge>
                              </div>

                              {/* Floor Content (Units) */}
                              {!isFloorCollapsed && (
                                <div className="pl-4 border-l border-dashed border-zinc-200 space-y-2 ml-3.5">
                                  {visibleUnits.length === 0 && (
                                    <p className="text-[10px] font-bold text-zinc-300 uppercase tracking-widest italic py-2 pl-4">
                                      Chưa có khoa phòng
                                    </p>
                                  )}
                                  {visibleUnits.map(unit => {
                                    const isUnitCollapsed = isFiltering ? false : !!collapsedNodes[unit.id];
                                    const totalUnitAssets = unit.assets.length;

                                    return (
                                      <div key={unit.id} className="space-y-1.5">
                                        {/* Unit Row */}
                                        <div 
                                          onClick={() => {
                                            if (!isFiltering) {
                                              setCollapsedNodes(prev => ({ ...prev, [unit.id]: !prev[unit.id] }));
                                            }
                                          }}
                                          className={cn(
                                            "flex items-center justify-between p-2 bg-tmmc-light/5 hover:bg-tmmc-light/5 border border-tmmc-light/10 rounded-none select-none transition-all",
                                            isFiltering ? "cursor-default" : "cursor-pointer"
                                          )}
                                        >
                                          <div className="flex items-center gap-2 min-w-0">
                                            {!isFiltering && (
                                              isUnitCollapsed ? (
                                                <ChevronRight className="w-3 h-3 text-tmmc-light shrink-0" />
                                              ) : (
                                                <ChevronDown className="w-3 h-3 text-tmmc-light shrink-0" />
                                              )
                                            )}
                                            <div className="w-6 h-6 bg-tmmc-light/10 rounded-none flex items-center justify-center shrink-0">
                                              <Building2 className="w-3 h-3 text-tmmc-light" />
                                            </div>
                                            <h5 className="text-[10px] font-black text-zinc-900 uppercase tracking-wide leading-tight">
                                              {unit.name}
                                            </h5>
                                          </div>
                                          <span className="text-[8px] font-black text-tmmc-light bg-tmmc-light/10 px-2 py-0.5 rounded-none border border-blue-150/40">
                                            {totalUnitAssets} thiết bị
                                          </span>
                                        </div>

                                        {/* Unit Content (Assets) */}
                                        {!isUnitCollapsed && (
                                          <div className="pl-4 border-l border-dashed border-zinc-200 space-y-1 ml-3">
                                            {unit.assets.length === 0 && (
                                              <div className="py-2 text-[9px] font-bold text-zinc-300 uppercase tracking-widest italic pl-4">
                                                Khoa phòng trống thiết bị
                                              </div>
                                            )}
                                            {unit.assets.map((asset) => {
                                              const assignedUser = users.find(u => u.uid === asset.userId);
                                              const catName = assetCategories.find(c => c.id === asset.categoryId)?.name || 'Khác';
                                              
                                              return (
                                                <div
                                                  key={asset.id}
                                                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-2 bg-white hover:bg-zinc-50/50 border border-zinc-100 rounded-none transition-all shadow-sm ring-1 ring-zinc-50 animate-in fade-in duration-150"
                                                >
                                                  {/* Asset Name and Status */}
                                                  <div className="flex items-center gap-2.5 min-w-0">
                                                    <div className={cn(
                                                      "w-7 h-7 rounded-none flex items-center justify-center shrink-0 border",
                                                      asset.status === 'available' ? "bg-emerald-50 text-emerald-600 border-emerald-100" :
                                                      asset.status === 'in-use' ? "bg-tmmc-light/10 text-tmmc-light border-tmmc-light/20" : "bg-rose-50 text-rose-600 border-rose-100"
                                                    )}>
                                                      {React.cloneElement(getCategoryIcon(catName) as React.ReactElement, { className: 'w-3.5 h-3.5 shrink-0' })}
                                                    </div>
                                                    <div className="min-w-0">
                                                      <div className="flex items-center gap-1.5 flex-wrap">
                                                        <h6 className="text-[10px] font-black text-zinc-900 uppercase truncate leading-none">
                                                          {asset.name}
                                                        </h6>
                                                        <span className={cn(
                                                          "text-[7px] font-extrabold px-1 py-0.2 rounded uppercase leading-none",
                                                          asset.status === 'available' ? "bg-emerald-100 text-emerald-800" :
                                                          asset.status === 'in-use' ? "bg-tmmc-light/15 text-tmmc-dark" : "bg-rose-100 text-rose-800"
                                                        )}>
                                                          {asset.status === 'available' ? 'Sẵn có' : asset.status === 'in-use' ? 'Đang dùng' : asset.status === 'maintenance' ? 'Bảo trì' : 'Hỏng'}
                                                        </span>
                                                      </div>
                                                      <span className="text-[7px] font-bold text-zinc-400 bg-zinc-50 px-1 py-0.2 rounded uppercase tracking-tighter mt-0.5 inline-block font-mono">
                                                        {catName}
                                                      </span>
                                                    </div>
                                                  </div>

                                                  {/* Asset Metadata: Serial Number, Location, User */}
                                                  <div className="flex flex-wrap items-center gap-3 text-zinc-500 text-[9px] min-w-0 sm:mr-auto sm:ml-4">
                                                    <span className="flex items-center gap-1 font-bold">
                                                      <Tag className="w-3 h-3 text-zinc-300 shrink-0" /> S/N: {asset.serialNumber || 'Không có'}
                                                    </span>
                                                    <span className="flex items-center gap-1 font-bold text-emerald-800 bg-emerald-50/70 border border-emerald-100 rounded-none px-2 py-0.5">
                                                      <MapPin className="w-3 h-3 text-emerald-500 shrink-0" /> Vị trí: {asset.location || 'Khoa phòng'}
                                                    </span>
                                                    
                                                    {assignedUser ? (
                                                      <span className="flex items-center gap-1 bg-zinc-100 px-2 py-0.5 rounded-none font-bold text-zinc-600 font-mono">
                                                        <div className="w-3.5 h-3.5 rounded-full bg-zinc-200 flex items-center justify-center text-[5px] font-black overflow-hidden shrink-0">
                                                          {assignedUser.photoURL ? <img src={assignedUser.photoURL} alt="" /> : assignedUser.displayName.charAt(0)}
                                                        </div>
                                                        {assignedUser.displayName}
                                                      </span>
                                                    ) : (
                                                      <span className="text-[8px] font-black text-zinc-300 uppercase tracking-tighter">Sẵn sàng</span>
                                                    )}
                                                  </div>

                                                  {/* Asset Action Buttons */}
                                                  <div className="flex items-center gap-1 justify-end shrink-0 border-t sm:border-t-0 pt-2 sm:pt-0 border-zinc-50">
                                                    <button 
                                                      type="button"
                                                      title="Thu hồi về kho tổng" 
                                                      onClick={(e) => {
                                                        e.stopPropagation();
                                                        setReturnAssetId(asset.id);
                                                        setReturnQuantity(asset.quantity || 1);
                                                        setIsReturnModalOpen(true);
                                                      }} 
                                                      className="p-1 hover:bg-amber-100 bg-amber-50 rounded-none transition-colors text-amber-600 hover:text-amber-800"
                                                    >
                                                      <RotateCcw className="w-3 h-3" />
                                                    </button>

                                                    <button 
                                                      type="button"
                                                      title="Luân chuyển sang khoa phòng khác" 
                                                      onClick={(e) => {
                                                        e.stopPropagation();
                                                        setTransferAssetId(asset.id);
                                                        setTransferQuantity(asset.quantity || 1);
                                                        setIsTransferModalOpen(true);
                                                      }} 
                                                      className="p-1 hover:bg-tmmc-light/15 bg-tmmc-light/10 rounded-none transition-colors text-tmmc-light hover:text-tmmc-dark"
                                                    >
                                                      <MoveRight className="w-3 h-3" />
                                                    </button>

                                                    <button 
                                                      type="button"
                                                      title="Xem chi tiết & Cập nhật" 
                                                      onClick={(e) => {
                                                        e.stopPropagation();
                                                        setEditingAsset(asset);
                                                      }} 
                                                      className="p-1 hover:bg-tmmc-light/15 bg-tmmc-light/10 rounded-none transition-colors text-tmmc-light hover:text-tmmc-dark"
                                                    >
                                                      <ArrowUpRight className="w-3 h-3" />
                                                    </button>
                                                  </div>
                                                </div>
                                              );
                                            })}
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              });
            })()}
          </div>

          {unassignedAssets.length > 0 && (
            <div className="space-y-4 mt-8 pt-8 border-t border-dashed border-zinc-200">
              <div className="flex items-center gap-3 text-zinc-400 py-1">
                <AlertCircle className="w-4 h-4 text-zinc-500" />
                <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-600">Tài sản chưa bàn giao khoa phòng</h3>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
                {unassignedAssets.map((asset) => {
                  const assignedUser = users.find(u => u.uid === asset.userId);
                  const cat = assetCategories.find(c => c.id === asset.categoryId);
                  return (
                    <Card key={asset.id} className="p-3 bg-white border-zinc-100 shadow-sm group">
                      <div className="flex items-center justify-between mb-2">
                        <div className="text-zinc-300 scale-75 origin-left">{getCategoryIcon(cat?.name || '')}</div>
                        <button onClick={() => setEditingAsset(asset)} className="text-zinc-300 hover:text-tmmc-light transition-colors">
                          <ArrowUpRight className="w-3 h-3" />
                        </button>
                      </div>
                      <h5 className="font-black text-zinc-900 uppercase text-[9px] leading-tight mb-0.5 group-hover:text-tmmc-light transition-colors truncate">{asset.name}</h5>
                      <span className="text-[8px] font-bold text-zinc-400 block mb-2 truncate opacity-70 font-mono">{asset.serialNumber || 'NO SERIAL'}</span>
                      <div className="pt-2 border-t border-zinc-50 flex items-center justify-between">
                        <span className="text-[7px] font-black text-zinc-200 uppercase italic">Cần phân bổ</span>
                        {assignedUser && <div className="text-[7px] font-bold text-zinc-500 truncate max-w-[50px]">{assignedUser.displayName.split(' ').pop()}</div>}
                      </div>
                    </Card>
                  );
                })}
              </div>
            </div>
          )}

          {filteredAssets.length === 0 && groupedAssets.length === 0 && (
            <div className="py-24 text-center bg-zinc-50 rounded-none border-2 border-dashed border-zinc-200">
              <Monitor className="w-16 h-16 text-zinc-200 mx-auto mb-6" />
              <p className="text-xs font-black text-zinc-400 uppercase tracking-widest">Hệ thống chưa có danh mục tòa nhà hoặc tài sản</p>
            </div>
          )}
        </div>
      )}

      {/* Export Stock Modal */}
      <Modal isOpen={isExportModalOpen} onClose={() => setIsExportModalOpen(false)} title="PHIẾU XUẤT KHO THIẾT BỊ" maxWidth="max-w-3xl">
        <form onSubmit={handleExportStock} className="space-y-6">
          {/* Mode Switcher */}
          <div className="flex border-b border-rose-100">
            <button
              type="button"
              className={cn(
                "flex-1 py-3 text-xs font-black uppercase tracking-wider border-b-2 transition-all",
                exportMode === 'single' ? "border-rose-600 text-rose-600" : "border-transparent text-zinc-400 hover:text-rose-600"
              )}
              onClick={() => setExportMode('single')}
            >
              Xuất đơn lẻ (1 Tài sản)
            </button>
            <button
              type="button"
              className={cn(
                "flex-1 py-3 text-xs font-black uppercase tracking-wider border-b-2 transition-all",
                exportMode === 'batch' ? "border-rose-600 text-rose-600" : "border-transparent text-zinc-400 hover:text-rose-650"
              )}
              onClick={() => setExportMode('batch')}
            >
              Xuất hàng loạt (Nhiều tài sản cùng lúc)
            </button>
          </div>

          <div className="bg-rose-50/50 p-5 rounded-none border border-rose-100/50 space-y-4">
            <h4 className="text-[10px] font-black text-rose-600 uppercase tracking-[0.2em]">I. THÔNG TIN THIẾT BỊ XUẤT KHO</h4>
            
            {exportMode === 'batch' ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end bg-white p-3 rounded-none border border-rose-100">
                  <div className="md:col-span-6">
                    <label className="text-[9px] font-black uppercase tracking-wider text-zinc-500 mb-1.5 block">Chọn tài sản khả dụng *</label>
                    <select
                      value={selectedBatchExportAssetId}
                      onChange={(e) => {
                        setSelectedBatchExportAssetId(e.target.value);
                        setSelectedBatchExportQty(1);
                      }}
                      className="w-full bg-zinc-50 border border-zinc-200 rounded-none px-2.5 py-1.5 text-[11px] font-bold focus:outline-none"
                    >
                      <option value="">-- Click để chọn thiết bị khả dụng trong kho --</option>
                      {warehouseAssets.map(w => (
                        <option key={w.id} value={w.id}>
                          {w.name} (Tồn kho: {w.quantity || 1} {w.unit || 'cái'}) {w.serialNumber ? `[S/N: ${w.serialNumber}]` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-3">
                    <label className="text-[9px] font-black uppercase tracking-wider text-zinc-500 mb-1.5 block">Số lượng xuất *</label>
                    <input
                      type="number"
                      min={1}
                      value={selectedBatchExportQty}
                      onChange={(e) => setSelectedBatchExportQty(Number(e.target.value))}
                      className="w-full bg-zinc-50 border border-zinc-200 rounded-none px-2.5 py-1.5 text-[11px] font-black focus:outline-none"
                    />
                  </div>
                  <div className="md:col-span-3">
                    <Button
                      type="button"
                      onClick={addAssetToBatchExport}
                      disabled={!selectedBatchExportAssetId}
                      className="w-full h-9 bg-rose-600 hover:bg-rose-700 text-white rounded-none text-[10px] font-black uppercase tracking-wider flex items-center justify-center gap-1 shadow-md shadow-rose-200"
                    >
                      <Plus className="w-3.5 h-3.5" /> Thêm vào danh sách
                    </Button>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-none border border-zinc-100 bg-white p-2">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-zinc-200">
                        <th className="p-2 text-[9px] font-black text-zinc-400 uppercase">Tên tài sản</th>
                        <th className="p-2 text-[9px] font-black text-zinc-400 uppercase">Serial Number</th>
                        <th className="p-2 text-[9px] font-black text-zinc-400 uppercase text-center">Tồn kho</th>
                        <th className="p-2 text-[9px] font-black text-zinc-400 uppercase text-center w-24">SL Xuất</th>
                        <th className="p-2 text-[9px] font-black text-zinc-400 uppercase">Đơn vị</th>
                        <th className="p-2 text-[9px] font-black text-zinc-400 uppercase text-center w-12">Xóa</th>
                      </tr>
                    </thead>
                    <tbody>
                      {batchExportAssets.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="text-center p-6 text-[11px] font-bold text-zinc-400 uppercase tracking-wider">
                            Chưa có thiết bị nào trong danh sách xuất lô
                          </td>
                        </tr>
                      ) : (
                        batchExportAssets.map((item, idx) => (
                          <tr key={idx} className="border-b border-zinc-100 last:border-none">
                            <td className="p-2 text-[11px] font-black text-zinc-800">{item.name}</td>
                            <td className="p-2 text-[11px] font-bold text-zinc-500">{item.serialNumber || 'N/A'}</td>
                            <td className="p-2 text-[11px] font-black text-zinc-600 text-center">{item.maxQty}</td>
                            <td className="p-1">
                              <input
                                type="number"
                                min={1}
                                max={item.maxQty}
                                value={item.quantity}
                                onChange={(e) => {
                                  const val = Number(e.target.value);
                                  if (val > item.maxQty) {
                                    showToast(`Không đủ số lượng trong kho! Tối đa: ${item.maxQty}`, 'error');
                                    return;
                                  }
                                  setBatchExportAssets(batchExportAssets.map((b, i) => i === idx ? { ...b, quantity: val } : b));
                                }}
                                className="w-full bg-zinc-50/50 border border-zinc-200 rounded px-2 py-0.5 text-[11px] font-black text-center"
                              />
                            </td>
                            <td className="p-2 text-[11px] font-bold text-zinc-600">{item.unit}</td>
                            <td className="p-1 text-center">
                              <button
                                type="button"
                                onClick={() => removeAssetFromBatchExport(item.assetId)}
                                className="text-zinc-400 hover:text-rose-600 p-1 transition-colors"
                              >
                                <Trash2 className="w-4 h-4 mx-auto" />
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                <div>
                  <label className="text-[10px] font-black uppercase tracking-wider text-zinc-500 mb-1.5 block">Chọn tài sản trong kho tổng *</label>
                  <select
                    value={exportAssetId}
                    onChange={(e) => {
                      setExportAssetId(e.target.value);
                      setExportQuantity(1);
                    }}
                    className="w-full bg-white border border-zinc-200 rounded-none px-3 py-2 text-xs font-black focus:outline-none focus:ring-2 focus:ring-rose-500/10 focus:border-rose-500"
                    required={exportMode === 'single'}
                  >
                    <option value="">-- Click để chọn thiết bị khả dụng trong kho --</option>
                    {warehouseAssets.map(w => (
                      <option key={w.id} value={w.id}>
                        {w.name} (Tồn kho: {w.quantity || 1} {w.unit || 'cái'}) {w.serialNumber ? `[S/N: ${w.serialNumber}]` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-black uppercase tracking-wider text-zinc-500 mb-1.5 block">Số lượng xuất *</label>
                    <input
                      type="number"
                      min={1}
                      max={selectedWarehouseAsset ? (selectedWarehouseAsset.quantity || 1) : undefined}
                      value={exportQuantity}
                      onChange={(e) => setExportQuantity(Number(e.target.value))}
                      className="w-full bg-white border border-zinc-200 rounded-none px-3 py-2 text-xs font-black focus:outline-none focus:ring-2 focus:ring-rose-500/10 focus:border-rose-500"
                      required={exportMode === 'single'}
                    />
                    {selectedWarehouseAsset && (
                      <p className="text-[10px] font-bold text-tmmc-light mt-1">
                        Trữ lượng có sẵn: {selectedWarehouseAsset.quantity || 1} {selectedWarehouseAsset.unit || 'cái'}
                      </p>
                    )}
                    {selectedWarehouseAsset && exportQuantity > (selectedWarehouseAsset.quantity || 1) && (
                      <p className="text-[10px] font-black text-rose-600 mt-1 uppercase tracking-widest animate-pulse">
                        ⚠️ Lỗi: Không đủ hàng tồn kho!
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="text-[10px] font-black uppercase tracking-wider text-zinc-500 mb-1.5 block">Đơn vị tính</label>
                    <input
                      type="text"
                      value={selectedWarehouseAsset?.unit || 'Cái'}
                      className="w-full bg-zinc-50/50 border border-zinc-200 rounded-none px-3 py-2 text-xs font-black text-zinc-400 cursor-not-allowed"
                      disabled
                    />
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className="text-[10px] font-black uppercase tracking-wider text-zinc-500 mb-1.5 block">Hình thức xuất kho *</label>
              <select
                value={exportType}
                onChange={(e: any) => {
                  setExportType(e.target.value);
                  setExportDeptId('');
                  setExportUserId('');
                }}
                className="w-full bg-white border border-zinc-200 rounded-none px-3 py-2 text-xs font-black focus:outline-none focus:ring-2 focus:ring-rose-500/10 focus:border-rose-500"
                required
              >
                <option value="allocation">Phân bổ cấp phát (Bàn giao cá nhân/bộ phận)</option>
                <option value="liquidate">Thanh lý (Bán/vứt bỏ tài sản phế thải)</option>
                <option value="broken">Xác nhận báo lỗi / hỏng (Phân về kho hỏng)</option>
              </select>
            </div>
          </div>

          {(exportType === 'allocation' || exportType === 'transfer' || exportType === 'return') && (
            <div className="bg-tmmc-light/5 p-5 rounded-none border border-tmmc-light/10 space-y-4">
              <h4 className="text-[10px] font-black text-tmmc-light uppercase tracking-[0.2em]">II. THÔNG TIN BÀN GIAO</h4>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-black uppercase tracking-wider text-zinc-500 mb-1.5 block">Phòng ban bộ phận nhận *</label>
                  <SearchableSelect
                    options={sortedUnits.map(r => ({
                      label: r.fullPath,
                      value: r.id
                    }))}
                    value={exportDeptId}
                    onChange={(val) => setExportDeptId(val)}
                    placeholder="Tìm và chọn khoa phòng nhận..."
                  />
                </div>

                {exportType === 'allocation' && (
                  <div>
                    <label className="text-[10px] font-black uppercase tracking-wider text-zinc-500 mb-1.5 block">Cá nhân sử dụng (nếu có)</label>
                    <SearchableSelect
                      options={users.map(u => ({
                        label: `${u.displayName} (${u.email || ''})`,
                        value: u.uid
                      }))}
                      value={exportUserId}
                      onChange={(val) => setExportUserId(val)}
                      placeholder="Chọn cá nhân sử dụng..."
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <label className="text-[10px] font-black uppercase tracking-wider text-zinc-500 mb-1.5 block">Lý do xuất / Ghi chú</label>
            <textarea
              placeholder="Nhập ghi chú xuất kho chi tiết (VD: Bán thanh lý sắt vụn, bàn giao bổ sung phòng Hành chính...)"
              value={exportNotes}
              onChange={(e) => setExportNotes(e.target.value)}
              className="w-full bg-white border border-zinc-200 rounded-none px-3 py-2 text-xs font-black focus:outline-none focus:ring-2 focus:ring-rose-500/10 focus:border-rose-500 min-h-[80px]"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-zinc-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setIsExportModalOpen(false);
                setBatchExportAssets([]);
                setExportAssetId('');
              }}
              className="px-6 rounded-none font-bold text-xs animate-none"
            >
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={
                exportMode === 'batch'
                  ? batchExportAssets.length === 0 || ((exportType === 'allocation' || exportType === 'transfer') && !exportDeptId)
                  : !exportAssetId || exportQuantity <= 0 || (selectedWarehouseAsset && exportQuantity > (selectedWarehouseAsset.quantity || 1)) || ((exportType === 'allocation' || exportType === 'transfer') && !exportDeptId)
              }
              className="bg-rose-600 hover:bg-rose-700 text-white px-8 rounded-none font-black text-xs shadow-lg shadow-rose-250 disabled:opacity-40 animate-none"
            >
              XÁC NHẬN XUẤT KHO
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Lập phiếu thu hồi tài sản về kho tổng */}
      <Modal 
        isOpen={isReturnModalOpen} 
        onClose={() => { 
          setIsReturnModalOpen(false); 
          setReturnDeptId(''); 
          setReturnAssetId(''); 
          setReturnQuantity(1); 
          setReturnNotes(''); 
          setReturnAssetSearch('');
          setSelectedReturnAssets({});
          setReturnRecipientId('');
          setReturnRecipientName('');
          setIsCustomReturnRecipient(false);
        }} 
        title="THU HỒI THIẾT BỊ VỀ KHO TỔNG" 
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleReturnStock} className="space-y-5">
          <div className="bg-amber-50/50 p-5 rounded-none border border-amber-100/50 space-y-4">
            <h4 className="text-[10px] font-black text-amber-600 uppercase tracking-[0.15em] flex items-center gap-1.5">
              <RotateCcw className="w-3.5 h-3.5" /> THÔNG TIN PHIẾU THU HỒI TÀI SẢN
            </h4>
            
            <div>
              <label className="text-[10px] font-black uppercase tracking-wider text-zinc-500 mb-1.5 block">Chọn khoa / phòng hiện tại *</label>
              <SearchableSelect
                options={sortedUnits.map(r => ({
                  label: r.fullPath,
                  value: r.id
                }))}
                value={returnDeptId}
                onChange={(val) => {
                  setReturnDeptId(val);
                }}
                placeholder="Tìm và chọn khoa phòng..."
              />
            </div>

            {returnDeptId && (
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between gap-4">
                  <label className="text-[10px] font-black uppercase tracking-wider text-zinc-500 block">
                    Danh sách thiết bị phân bổ tại khoa phòng ({returnFilteredAssets.length}) *
                  </label>
                  
                  {returnFilteredAssets.length > 0 && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const allChecked = returnFilteredAssets.every(a => (selectedReturnAssets[a.id] as any)?.checked);
                          const updated = { ...selectedReturnAssets };
                          returnFilteredAssets.forEach(a => {
                            updated[a.id] = {
                              checked: !allChecked,
                              quantity: a.quantity || 1
                            };
                          });
                          setSelectedReturnAssets(updated);
                        }}
                        className="text-[9px] font-black text-amber-700 uppercase hover:underline"
                      >
                        {returnFilteredAssets.every(a => (selectedReturnAssets[a.id] as any)?.checked) ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
                      </button>
                    </div>
                  )}
                </div>

                {returnFilteredAssets.length > 0 ? (
                  <div className="space-y-2 border border-zinc-200 bg-white rounded-none p-3 max-h-[250px] overflow-y-auto">
                    <div className="relative mb-2">
                      <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-2" />
                      <input
                        type="text"
                        placeholder="Tìm nhanh thiết bị trong khoa phòng này..."
                        value={localReturnAssetSearch}
                        onChange={(e) => setLocalReturnAssetSearch(e.target.value)}
                        className="w-full bg-zinc-50 border border-zinc-200 rounded-none pl-9 pr-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/10 focus:border-amber-500"
                      />
                    </div>

                    <div className="divide-y divide-zinc-100">
                      {returnFilteredAssetsWithSearch.length > 0 ? (
                        returnFilteredAssetsWithSearch.map((a) => {
                          const isChecked = !!(selectedReturnAssets[a.id] as any)?.checked;
                          const currentQty = (selectedReturnAssets[a.id] as any)?.quantity ?? a.quantity ?? 1;
                          const assignedUser = users.find(u => u.uid === a.userId);

                          return (
                            <div key={a.id} className="py-2 flex items-center justify-between gap-4">
                              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                                <input
                                  type="checkbox"
                                  id={`chk-${a.id}`}
                                  checked={isChecked}
                                  onChange={(e) => {
                                    setSelectedReturnAssets({
                                      ...selectedReturnAssets,
                                      [a.id]: {
                                        checked: e.target.checked,
                                        quantity: a.quantity || 1
                                      }
                                    });
                                  }}
                                  className="mt-1 rounded border-zinc-300 text-amber-600 focus:ring-amber-500 h-3.5 w-3.5 cursor-pointer"
                                />
                                <label htmlFor={`chk-${a.id}`} className="min-w-0 flex-1 cursor-pointer">
                                  <p className="text-xs font-bold text-zinc-900 uppercase truncate">{a.name}</p>
                                  <div className="flex flex-wrap gap-x-2 gap-y-0.5 mt-0.5 text-[9px] font-bold text-zinc-500">
                                    {a.serialNumber && (
                                      <span className="font-mono bg-zinc-100 px-1 rounded">S/N: {a.serialNumber}</span>
                                    )}
                                    {assignedUser && (
                                      <span className="text-tmmc-light">Sử dụng: {assignedUser.displayName}</span>
                                    )}
                                    <span className="text-amber-700 font-extrabold">Sẵn có tại phòng: {a.quantity || 1} {a.unit || 'Cái'}</span>
                                  </div>
                                </label>
                              </div>

                              {isChecked && (
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <input
                                    type="number"
                                    min={1}
                                    max={a.quantity || 1}
                                    value={currentQty}
                                    onChange={(e) => {
                                      const val = Math.min(Number(e.target.value), a.quantity || 1);
                                      setSelectedReturnAssets({
                                        ...selectedReturnAssets,
                                        [a.id]: {
                                          checked: true,
                                          quantity: val > 0 ? val : 1
                                        }
                                      });
                                    }}
                                    className="w-16 bg-zinc-50 border border-zinc-200 rounded-none px-2 py-1 text-center text-xs font-black focus:outline-none focus:ring-2 focus:ring-amber-500/10 focus:border-amber-500"
                                    required
                                  />
                                  <span className="text-[10px] font-bold text-zinc-500">{a.unit || 'Cái'}</span>
                                </div>
                              )}
                            </div>
                          );
                        })
                      ) : (
                        <p className="text-center py-4 text-xs font-semibold text-zinc-400">Không tìm thấy thiết bị nào khớp từ khóa</p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="p-6 text-center border-2 border-dashed border-zinc-200 rounded-none bg-zinc-50/50">
                    <p className="text-xs font-semibold text-zinc-400">Không có thiết bị nào đang được phân bổ tại khoa phòng này.</p>
                  </div>
                )}
              </div>
            )}

            {/* Người giao (Bên giao) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-zinc-100 pt-4">
              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-zinc-500 mb-1.5 block">Người giao (Nhân sự bàn giao) *</label>
                <SearchableSelect
                  options={[
                    { label: '✍️ Tự nhập họ tên khác...', value: 'custom' },
                    ...users.map(u => ({
                      label: u.displayName,
                      value: u.uid
                    }))
                  ]}
                  value={returnRecipientId}
                  onChange={(val) => {
                    setReturnRecipientId(val);
                    if (val === 'custom') {
                      setIsCustomReturnRecipient(true);
                      setReturnRecipientName('');
                    } else {
                      setIsCustomReturnRecipient(false);
                      setReturnRecipientName(users.find(u => u.uid === val)?.displayName || '');
                    }
                  }}
                  placeholder="Chọn nhân sự bàn giao thiết bị..."
                />
              </div>

              {isCustomReturnRecipient && (
                <div className="animate-in fade-in slide-in-from-top-1 duration-200">
                  <label className="text-[10px] font-black uppercase tracking-wider text-zinc-500 mb-1.5 block">Nhập họ tên người giao *</label>
                  <input
                    type="text"
                    placeholder="Nhập đầy đủ họ tên người bàn giao..."
                    value={returnRecipientName}
                    onChange={(e) => setReturnRecipientName(e.target.value)}
                    className="w-full bg-white border border-zinc-200 rounded-none px-3 py-2 text-xs font-black focus:outline-none focus:ring-2 focus:ring-amber-500/10 focus:border-amber-500"
                    required
                  />
                </div>
              )}
            </div>
          </div>

          <div>
            <label className="text-[10px] font-black uppercase tracking-wider text-zinc-500 mb-1.5 block">Lý do thu hồi & Biên bản nội dung *</label>
            <textarea
              placeholder="Nhập chi tiết lý do (Ví dụ: Thu hồi trả rạp nâng cấp, thiết bị dư thừa do tinh giảm biên chế, chuyển giao về kho sửa lỗi phần mềm...)"
              value={returnNotes}
              onChange={(e) => setReturnNotes(e.target.value)}
              className="w-full bg-white border border-zinc-200 rounded-none px-3 py-2 text-xs font-black focus:outline-none focus:ring-2 focus:ring-amber-500/10 focus:border-amber-500 min-h-[90px]"
              required
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-zinc-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setIsReturnModalOpen(false);
                setReturnDeptId('');
                setReturnAssetId('');
                setReturnQuantity(1);
                setReturnNotes('');
                setReturnAssetSearch('');
                setSelectedReturnAssets({});
                setReturnRecipientId('');
                setReturnRecipientName('');
                setIsCustomReturnRecipient(false);
              }}
              className="px-6 rounded-none font-bold text-xs"
            >
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={
                !returnDeptId || 
                !returnNotes.trim() || 
                !returnRecipientName.trim() ||
                Object.values(selectedReturnAssets).filter(a => (a as any).checked).length === 0
              }
              className="px-8 bg-amber-600 hover:bg-amber-700 text-white rounded-none shadow-lg shadow-amber-500/20 text-xs font-black tracking-wider border-none"
            >
              XÁC NHẬN THU HỒI
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Luân chuyển thiết bị giữa các Khoa/Phòng trực tiếp */}
      <Modal 
        isOpen={isTransferModalOpen} 
        onClose={() => { 
          setIsTransferModalOpen(false); 
          setTransferFromDeptId('');
          setTransferAssetId(''); 
          setTransferQuantity(1); 
          setTransferToDeptId(''); 
          setTransferToUserId(''); 
          setTransferNotes(''); 
          setTransferAssetSearch('');
          setShowAllUsersForTransfer(false);
        }} 
        title="LUÂN CHUYỂN TÀI SẢN GIỮA PHÒNG BAN" 
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleTransferStock} className="space-y-4">
          {/* PHẦN I: THÔNG TIN THIẾT BỊ NGUỒN */}
          <div className="bg-tmmc-light/5 p-4 rounded-none border border-tmmc-light/10 space-y-4">
            <h4 className="text-[10px] font-black text-tmmc-light uppercase tracking-[0.15em] flex items-center gap-1.5">
              <MoveRight className="w-3.5 h-3.5" /> THÔNG TIN THIẾT BỊ NGUỒN
            </h4>
            
            <div>
              <label className="text-[10px] font-black uppercase tracking-wider text-zinc-500 mb-1.5 block">Chọn khoa / phòng xuất phát *</label>
              <SearchableSelect
                options={sortedUnits.map(r => ({
                  label: r.fullPath,
                  value: r.id
                }))}
                value={transferFromDeptId}
                onChange={(val) => {
                  setTransferFromDeptId(val);
                  setTransferAssetId(''); 
                  setTransferQuantity(1); 
                  setTransferAssetSearch('');
                }}
                placeholder="Tìm và chọn khoa phòng chuyển đi..."
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[10px] font-black uppercase tracking-wider text-zinc-500 block">
                  Chọn tài sản muốn điều chuyển *
                </label>
                {transferFromDeptId && transferFilteredAssets.length > 0 && (
                  <span className="text-[10px] font-bold text-zinc-400">
                    Tìm thấy: {transferFilteredAssets.length} thiết bị
                  </span>
                )}
              </div>
              
              <div className="space-y-2">
                {/* Tìm kiếm thiết bị trong khoa phòng nguồn */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Gõ tên thiết bị, serial number hoặc mã kiểm kê để lọc nhanh..."
                    value={localTransferAssetSearch}
                    onChange={(e) => setLocalTransferAssetSearch(e.target.value)}
                    className="w-full bg-white border border-zinc-200 rounded-none pl-9 pr-3 py-1.5 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-tmmc-light/15 focus:border-tmmc-light"
                    disabled={!transferFromDeptId}
                  />
                </div>

                {/* Danh sách scrollable hiển thị các thiết bị để click chọn */}
                <div className="border border-zinc-200 rounded-none bg-white overflow-hidden">
                  <div className="bg-zinc-50/70 border-b border-zinc-150 px-3 py-2 grid grid-cols-12 text-[9px] font-black text-zinc-400 uppercase tracking-widest">
                    <span className="col-span-5">Tên thiết bị</span>
                    <span className="col-span-3">Mã / Số Serial</span>
                    <span className="col-span-2 text-center">SL hiện có</span>
                    <span className="col-span-2 text-right">Người dùng</span>
                  </div>
                  
                  <div className="max-h-[160px] overflow-y-auto divide-y divide-zinc-100">
                    {!transferFromDeptId ? (
                      <div className="p-6 text-center text-xs text-zinc-400 font-bold italic">
                        ⚠️ Vui lòng chọn Khoa / Phòng xuất phát trước để tải danh sách tài sản
                      </div>
                    ) : transferFilteredAssets.length === 0 ? (
                      <div className="p-6 text-center text-xs text-zinc-400 font-bold italic">
                        🔍 Không có tài sản khả dụng tại phòng ban này
                      </div>
                    ) : (
                      transferFilteredAssets.map(a => {
                        const isSelected = transferAssetId === a.id;
                        const usr = users.find(u => u.uid === a.userId);
                        return (
                          <div
                            key={a.id}
                            onClick={() => {
                              setTransferAssetId(a.id);
                              setTransferQuantity(a.quantity || 1);
                            }}
                            className={cn(
                              "px-3 py-2 grid grid-cols-12 text-xs items-center cursor-pointer transition-all hover:bg-zinc-50/75",
                              isSelected ? "bg-tmmc-light/10/80 hover:bg-tmmc-light/10 border-l-[3px] border-tmmc-dark pl-[9px]" : "border-l-[3px] border-transparent"
                             )}
                          >
                            <div className="col-span-5 font-bold text-zinc-800 pr-2 truncate">
                              {a.name}
                            </div>
                            <div className="col-span-3 font-mono text-[10px] text-zinc-500 flex flex-col justify-center">
                              {a.serialNumber ? (
                                <span className="truncate">S/N: {a.serialNumber}</span>
                              ) : null}
                              {a.inventoryId ? (
                                <span className="truncate text-zinc-400">Code: {a.inventoryId}</span>
                              ) : null}
                              {!a.serialNumber && !a.inventoryId && <span className="text-zinc-300">-</span>}
                            </div>
                            <div className="col-span-2 text-center font-black text-zinc-700">
                              {a.quantity || 1} {a.unit || 'Cái'}
                            </div>
                            <div className="col-span-2 text-right text-[10px] font-bold text-zinc-500 truncate">
                              {usr ? (
                                <span className="bg-zinc-100 text-zinc-700 px-1.5 py-0.5 rounded-none" title={usr.displayName}>
                                  👤 {usr.displayName.split(' ').pop()}
                                </span>
                              ) : (
                                <span className="text-zinc-300 italic">Chưa giao</span>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            </div>

            {transferAssetId && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-in fade-in duration-250">
                <div>
                  <label className="text-[10px] font-black uppercase tracking-wider text-zinc-500 mb-1.5 block">Số lượng cần chuyển phòng *</label>
                  <input
                    type="number"
                    min={1}
                    max={assets.find(a => a.id === transferAssetId)?.quantity || 1}
                    value={transferQuantity}
                    onChange={(e) => setTransferQuantity(Number(e.target.value))}
                    className="w-full bg-white border border-zinc-200 rounded-none px-3 py-2 text-xs font-black focus:outline-none focus:ring-2 focus:ring-tmmc-light/10 focus:border-tmmc-light"
                    required
                  />
                  <p className="text-[10px] font-bold text-tmmc-light mt-1">
                    Hạn mức tối đa: {assets.find(a => a.id === transferAssetId)?.quantity || 1} {assets.find(a => a.id === transferAssetId)?.unit || 'cái'}
                  </p>
                </div>

                <div>
                  <label className="text-[10px] font-black uppercase tracking-wider text-zinc-500 mb-1.5 block">Đơn vị tính</label>
                  <input
                    type="text"
                    value={assets.find(a => a.id === transferAssetId)?.unit || 'Cái'}
                    className="w-full bg-zinc-50/50 border border-zinc-200 rounded-none px-3 py-2 text-xs font-black text-zinc-400 cursor-not-allowed"
                    disabled
                  />
                </div>
              </div>
            )}
          </div>

          {/* PHẦN II: KHU VỰC TIẾP NHẬN */}
          {transferAssetId && (
            <div className="bg-tmmc-light/5 p-4 rounded-none border border-tmmc-light/10 space-y-4 animate-in fade-in duration-250">
              <h4 className="text-[10px] font-black text-tmmc-light uppercase tracking-[0.15em]">ĐỊA ĐIỂM TIẾP NHẬN PHÒNG BAN MỚI</h4>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-black uppercase tracking-wider text-zinc-500 mb-1.5 block">Bộ phận / Khoa nhận điều chuyển *</label>
                  <SearchableSelect
                    options={sortedUnits.map(r => ({
                      label: r.fullPath,
                      value: r.id
                    }))}
                    value={transferToDeptId}
                    onChange={(val) => {
                      setTransferToDeptId(val);
                      setTransferToUserId(''); // Reset target user on dept switch
                    }}
                    placeholder="Tìm và chọn khoa phòng nhận..."
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-[10px] font-black uppercase tracking-wider text-zinc-500 block">
                      Cán bộ phụ trách mới (nếu có)
                    </label>
                    {transferToDeptId && (
                      <label className="flex items-center gap-1 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={showAllUsersForTransfer}
                          onChange={(e) => setShowAllUsersForTransfer(e.target.checked)}
                          className="rounded text-tmmc-light focus:ring-tmmc-light w-3 h-3 border-zinc-350"
                        />
                        <span className="text-[9px] font-black text-zinc-400 uppercase tracking-wider hover:text-zinc-600">Hiện tất cả</span>
                      </label>
                    )}
                  </div>
                  <SearchableSelect
                    options={(showAllUsersForTransfer || destinationUsers.length === 0 ? users : destinationUsers)
                      .sort((a,b) => a.displayName.localeCompare(b.displayName, 'vi'))
                      .map(u => {
                        const isOfDept = u.departmentId === transferToDeptId;
                        return {
                          label: `👤 ${u.displayName} (${u.email || ''}) ${!isOfDept && transferToDeptId ? "⚠️ [Khác bộ phận]" : ""}`,
                          value: u.uid
                        };
                      })}
                    value={transferToUserId}
                    onChange={(val) => setTransferToUserId(val)}
                    placeholder="Bàn giao tập thể bộ phận (Để trống)..."
                  />
                </div>
              </div>
            </div>
          )}

          <div>
            <label className="text-[10px] font-black uppercase tracking-wider text-zinc-500 mb-1.5 block">Lý do luân chuyển & Hồ sơ thuyết minh *</label>
            <textarea
              placeholder="Nhập ghi chú hoặc lý do chuyển giao (Ví dụ: Chuyển máy làm việc do điều chuyển cán bộ, sáp nhập cơ sở khoa thần kinh, hỗ trợ máy phụ trợ đợt cao điểm...)"
              value={transferNotes}
              onChange={(e) => setTransferNotes(e.target.value)}
              className="w-full bg-white border border-zinc-200 rounded-none px-3 py-2 text-xs font-black focus:outline-none focus:ring-2 focus:ring-tmmc-light/10 focus:border-tmmc-light min-h-[75px]"
              required
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-zinc-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setIsTransferModalOpen(false);
                setTransferFromDeptId('');
                setTransferAssetId('');
                setTransferQuantity(1);
                setTransferToDeptId('');
                setTransferToUserId('');
                setTransferNotes('');
                setTransferAssetSearch('');
                setShowAllUsersForTransfer(false);
              }}
              className="px-6 rounded-none font-bold text-xs"
            >
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={!transferAssetId || !transferToDeptId || transferQuantity <= 0 || !transferNotes.trim() || transferQuantity > (assets.find(a => a.id === transferAssetId)?.quantity || 1)}
              className="px-8 bg-tmmc-dark hover:bg-tmmc-dark text-white rounded-none shadow-lg shadow-none text-xs font-black tracking-wider border-none"
            >
              XÁC NHẬN CHUYỂN
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add Asset Modal */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="NHẬP KHO MỚI" maxWidth="max-w-4xl">
        <AddAssetModalContent
          assets={assets}
          assetCategories={assetCategories}
          departments={departments}
          users={users}
          currentUser={currentUser}
          presetAssets={presetAssets}
          sortedUnits={sortedUnits}
          onSave={handleCreateAsset}
          onCancel={() => setIsModalOpen(false)}
          getDescendantCategoryIds={getDescendantCategoryIds}
          getFullCategoryPath={getFullCategoryPath}
        />
      </Modal>

      {/* Category & Preset Management Modal (Merged) */}
      <Modal 
        isOpen={isCategoryModalOpen} 
        onClose={() => {
          setIsCategoryModalOpen(false);
          setEditingPresetAsset(null);
          setNewPresetAsset({ name: '', categoryId: '', unit: 'Cái' });
        }} 
        title="THIẾT LẬP DANH MỤC & THIẾT BỊ MẪU CHUẨN"
        maxWidth="max-w-3xl"
      >
        {/* Tab switcher */}
        <div className="flex bg-zinc-100 p-1.5 rounded-none mb-6">
          <button
            type="button"
            onClick={() => setCategoryModalTab('tree')}
            className={`flex-1 py-2 text-[11px] font-black uppercase tracking-wider rounded-none transition-all flex items-center justify-center gap-1.5 ${
              categoryModalTab === 'tree'
                ? 'bg-white text-blue-650 shadow-sm border border-zinc-150'
                : 'text-zinc-500 hover:text-zinc-805'
            }`}
          >
            <FolderTree className="w-3.5 h-3.5" /> Cấu trúc Danh mục
          </button>
          <button
            type="button"
            onClick={() => setCategoryModalTab('presets')}
            className={`flex-1 py-2 text-[11px] font-black uppercase tracking-wider rounded-none transition-all flex items-center justify-center gap-1.5 ${
              categoryModalTab === 'presets'
                ? 'bg-white text-blue-650 shadow-sm border border-zinc-150'
                : 'text-zinc-500 hover:text-zinc-805'
            }`}
          >
            <Layers className="w-3.5 h-3.5" /> Thiết bị mẫu chuẩn ({presetAssets.length})
          </button>
        </div>

        {categoryModalTab === 'tree' ? (
          <div className="space-y-8 animate-in fade-in duration-200">
            <form onSubmit={editingCategory ? handleUpdateCategory : handleCreateCategory} className="p-6 bg-zinc-50 rounded-none border border-zinc-100 space-y-4">
              <h4 className="text-xs font-black text-zinc-900 uppercase tracking-widest mb-2 flex items-center gap-2">
                <Plus className="w-4 h-4 text-tmmc-light" /> {editingCategory ? 'Cập nhật danh mục' : 'Thêm danh mục mới'}
              </h4>
              <div className="grid grid-cols-2 gap-4">
                <Input 
                  label="Tên danh mục" 
                  placeholder="VD: Máy tính, Laptop..." 
                  value={editingCategory ? editingCategory.name : newCategory.name}
                  onChange={e => editingCategory ? setEditingCategory({...editingCategory, name: e.target.value}) : setNewCategory({...newCategory, name: e.target.value})}
                  required
                />
                <Select 
                  label="Danh mục cha (Nếu có)"
                  options={[
                    { label: 'Không có (Danh mục chính)', value: '' },
                    ...assetCategories
                      .filter(c => editingCategory ? c.id !== editingCategory.id : true)
                      .map(c => ({ label: c.name, value: c.id }))
                  ]}
                  value={editingCategory ? (editingCategory.parentId || '') : newCategory.parentId}
                  onChange={e => editingCategory ? setEditingCategory({...editingCategory, parentId: e.target.value}) : setNewCategory({...newCategory, parentId: e.target.value})}
                />
              </div>
              <div className="flex justify-end gap-2">
                {editingCategory && (
                  <Button type="button" variant="ghost" className="text-xs h-9" onClick={() => setEditingCategory(null)}>Hủy</Button>
                )}
                <Button type="submit" className="text-xs h-9">{editingCategory ? 'CẬP NHẬT' : 'THÊM MỚI'}</Button>
              </div>
            </form>

            <div className="space-y-4">
              <h4 className="text-[10px] font-black text-zinc-400 uppercase tracking-[0.2em] px-2">Cấu trúc danh mục hiện có</h4>
              <div className="max-h-[300px] overflow-y-auto pr-2 space-y-2">
                {assetCategories.filter(c => !c.parentId).map(parent => (
                  <div key={parent.id} className="space-y-2">
                    <CategoryListItem 
                      category={parent} 
                      onEdit={setEditingCategory} 
                      onDelete={(id) => setDeleteCategoryConfirmId(id)} 
                    />
                    <div className="pl-6 border-l border-zinc-100 ml-4 space-y-2">
                      {assetCategories.filter(c => c.parentId === parent.id).map(child => (
                        <CategoryListItem 
                          key={child.id} 
                          category={child} 
                          onEdit={setEditingCategory} 
                          onDelete={(id) => setDeleteCategoryConfirmId(id)}
                        />
                      ))}
                    </div>
                  </div>
                ))}
                {assetCategories.length === 0 && (
                  <div className="py-12 text-center text-[10px] font-bold text-zinc-300 uppercase tracking-widest italic">Chưa có danh mục nào</div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-8 animate-in fade-in duration-200">
            <form onSubmit={handleSavePresetAsset} className="p-6 bg-tmmc-light/5 rounded-none border border-tmmc-light/20/30 space-y-4">
              <h4 className="text-xs font-black text-blue-900 uppercase tracking-widest mb-2 flex items-center gap-2">
                <Plus className="w-4 h-4 text-tmmc-light" /> {editingPresetAsset ? 'Cập nhật tài sản mẫu' : 'Thêm thiết bị mẫu sẵn mới'}
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input 
                  label="Tên thiết bị mẫu" 
                  placeholder="VD: Máy in Canon LBP 2900..." 
                  value={newPresetAsset.name}
                  onChange={e => setNewPresetAsset({...newPresetAsset, name: e.target.value})}
                  required
                />
                <div className="space-y-1.5 justify-end flex flex-col">
                  <SearchableSelect
                    label="Danh mục thiết bị"
                    placeholder="-- Chọn danh mục --"
                    options={assetCategories
                      .sort((a,b) => a.name.localeCompare(b.name, 'vi', { numeric: true, sensitivity: 'base' }))
                      .map(c => ({ label: getFullCategoryPath(c.id), value: c.id }))}
                    value={newPresetAsset.categoryId || ''}
                    onChange={val => setNewPresetAsset({...newPresetAsset, categoryId: val})}
                    inputClassName="!py-1.5 !h-[34px] !text-xs font-bold"
                  />
                </div>
                <Input 
                  label="Đơn vị tính (ĐVT)" 
                  placeholder="VD: Cái, Bộ, Chiếc..." 
                  value={newPresetAsset.unit}
                  onChange={e => setNewPresetAsset({...newPresetAsset, unit: e.target.value})}
                  required
                />
              </div>
              <div className="flex justify-end gap-2">
                {editingPresetAsset && (
                  <button 
                    type="button" 
                    className="bg-zinc-150 hover:bg-zinc-200 text-zinc-800 text-[10px] font-black uppercase px-3 py-1.5 rounded-none transition-colors"
                    onClick={() => {
                      setEditingPresetAsset(null);
                      setNewPresetAsset({ name: '', categoryId: '', unit: 'Cái' });
                    }}
                  >
                    Hủy sửa
                  </button>
                )}
                <Button type="submit" className="text-xs h-[34px]">
                  {editingPresetAsset ? 'CẬP NHẬT' : 'THÊM MẪU SẴN'}
                </Button>
              </div>
            </form>

            <div className="space-y-4">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-3 px-2">
                <div className="space-y-1">
                  <h4 className="text-[10px] font-black text-zinc-400 uppercase tracking-[0.2em] leading-none mb-0.5">Danh sách thiết bị sẵn đã cấu hình ({presetAssets.length})</h4>
                  {assets.length > 0 && (
                    <button
                      type="button"
                      onClick={handleSyncPresetsFromActualAssets}
                      className="text-[10px] font-bold text-tmmc-light hover:text-tmmc-dark transition-colors uppercase tracking-wider underline flex items-center gap-1 active:scale-95 duration-100 cursor-pointer"
                      title="Quét toàn bộ tài sản thực tế đã nhập để tạo mẫu nhanh tự động"
                    >
                      ⚡ Đồng bộ nhanh từ {assets.length} tài sản hiện có
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  placeholder="Tìm mẫu nhanh..."
                  value={localPresetSearch}
                  onChange={e => setLocalPresetSearch(e.target.value)}
                  className="bg-zinc-50 border border-zinc-200 rounded-none px-2.5 py-1 text-[11px] font-black focus:outline-none focus:ring-1 focus:ring-tmmc-light w-full md:w-48"
                />
              </div>

              <div className="max-h-[300px] overflow-y-auto border border-zinc-100 rounded-none bg-zinc-50/30 p-2 space-y-2">
                {presetAssets
                  .filter(p => !presetSearch || p.name.toLowerCase().includes(presetSearch.toLowerCase()) || getFullCategoryPath(p.categoryId).toLowerCase().includes(presetSearch.toLowerCase()))
                  .map(preset => {
                    const catPath = getFullCategoryPath(preset.categoryId);
                    return (
                      <div key={preset.id} className="flex items-center justify-between p-3 bg-white border border-zinc-100 rounded-none hover:shadow-sm transition-all duration-200">
                        <div className="min-w-0 pr-3">
                          <span className="text-xs font-black text-zinc-800 uppercase block leading-tight">{preset.name}</span>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-[9px] font-bold text-zinc-400 uppercase tracking-wider">{catPath}</span>
                            <span className="w-1.5 h-1.5 rounded-full bg-zinc-200" />
                            <span className="text-[9px] font-extrabold text-blue-650 uppercase tracking-wider">ĐVT: {preset.unit || 'Cái'}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleEditPresetAsset(preset)}
                            className="p-1 px-1.5 hover:bg-zinc-105 text-tmmc-light rounded transition-colors"
                            title="Sửa mẫu"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePresetAsset(preset.id)}
                            className="p-1 px-1.5 hover:bg-rose-50 text-rose-605 rounded transition-colors"
                            title="Xóa mẫu"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                {presetAssets.length === 0 && (
                  <div className="py-12 text-center text-[10px] font-bold text-zinc-300 uppercase tracking-widest italic">Chưa cấu hình thiết bị mẫu sẵn nào</div>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Edit/Allocate Asset Modal */}
      <Modal isOpen={!!editingAsset} onClose={() => setEditingAsset(null)} title="Thông tin tài sản & Phân bổ" maxWidth="max-w-4xl">
        {editingAsset && (
          <EditAssetModalContent
            asset={editingAsset}
            assets={assets}
            sortedUnits={sortedUnits}
            departments={departments}
            users={users}
            isOwner={isOwner}
            onSave={handleUpdateAsset}
            onCancel={() => setEditingAsset(null)}
            onDeleteClick={() => setShowDeleteConfirm(true)}
            printHandoverReport={printHandoverReport}
            getCategoryIcon={getCategoryIcon}
            getFullCategoryPath={getFullCategoryPath}
            assetCategories={assetCategories}
          />
        )}
      </Modal>



      {/* Reports Modal */}
      <Modal isOpen={isReportsModalOpen} onClose={() => setIsReportsModalOpen(false)} title="Hệ thống Báo cáo Tài sản" maxWidth="max-w-6xl">
        <div className="space-y-6">
          <div className="flex items-center gap-4 p-1 bg-zinc-100 rounded-none w-fit">
            <button 
              onClick={() => setActiveReportTab('xnt')}
              className={cn(
                "px-6 py-2 rounded-none text-xs font-black transition-all cursor-pointer",
                activeReportTab === 'xnt' ? "bg-white text-tmmc-light shadow-sm" : "text-zinc-400 hover:text-zinc-600"
              )}
            >
              NHẬP - XUẤT - TỒN
            </button>
            <button 
              onClick={() => setActiveReportTab('allocation')}
              className={cn(
                "px-6 py-2 rounded-none text-xs font-black transition-all cursor-pointer",
                activeReportTab === 'allocation' ? "bg-white text-emerald-600 shadow-sm" : "text-zinc-400 hover:text-zinc-600"
              )}
            >
              PHÂN BỔ TÀI SẢN
            </button>
            <button 
              onClick={() => setActiveReportTab('category_summary')}
              className={cn(
                "px-6 py-2 rounded-none text-xs font-black transition-all cursor-pointer",
                activeReportTab === 'category_summary' ? "bg-white text-tmmc-light shadow-sm" : "text-zinc-400 hover:text-zinc-600"
              )}
            >
              TỔNG HỢP THEO LOẠI
            </button>
          </div>

          <div className="bg-white rounded-none border border-zinc-100 p-6 space-y-6">
            {activeReportTab === 'xnt' ? (
              <div className="space-y-6 animate-in fade-in duration-200">
                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black text-zinc-400 uppercase">Từ ngày:</span>
                    <Input type="date" value={reportStartDate} onChange={e => setReportStartDate(e.target.value)} className="w-[140px] h-9 !py-0" />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black text-zinc-400 uppercase">Đến ngày:</span>
                    <Input type="date" value={reportEndDate} onChange={e => setReportEndDate(e.target.value)} className="w-[140px] h-9 !py-0" />
                  </div>
                  
                  {/* Tìm kiếm nhanh XNT */}
                  <div className="relative flex-1 max-w-xs">
                    <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-2.5" />
                    <Input
                      type="text"
                      placeholder="Tìm tài sản, serial, người..."
                      value={xntSearchQuery}
                      onChange={e => setXntSearchQuery(e.target.value)}
                      className="pl-9 pr-4 h-9 text-[11px] font-black !py-0 bg-zinc-50 border-zinc-200"
                    />
                  </div>

                  <div className="flex-1" />
                  <div className="flex items-center gap-2">
                    <Button variant="outline" className="h-9 px-4 gap-2 text-[10px]" onClick={() => printXNTReport(reportStartDate, reportEndDate)}>
                      <Printer className="w-3.5 h-3.5" /> IN BÁO CÁO
                    </Button>
                    <Button className="h-9 px-4 gap-2 text-[10px] bg-emerald-600 hover:bg-emerald-700" onClick={handleExportXNT}>
                      <FileSpreadsheet className="w-3.5 h-3.5" /> XUẤT EXCEL
                    </Button>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-none border border-zinc-100">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-zinc-50">
                      <tr>
                        <th className="p-3 text-[10px] font-black text-zinc-400 uppercase">Ngày giờ</th>
                        <th className="p-3 text-[10px] font-black text-zinc-400 uppercase">Giao dịch</th>
                        <th className="p-3 text-[10px] font-black text-zinc-400 uppercase">Tên tài sản</th>
                        <th className="p-3 text-[10px] font-black text-zinc-400 uppercase">Serial</th>
                        <th className="p-3 text-[10px] font-black text-zinc-400 uppercase">Người thực hiện</th>
                        <th className="p-3 text-[10px] font-black text-zinc-400 uppercase">Chi tiết</th>
                        <th className="p-3 text-[10px] font-black text-zinc-400 uppercase text-right">Biên bản</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-50">
                      {paginatedReportMovements.map(m => {
                        const dateObj = parseCreatedAt(m.createdAt) || new Date();
                        return (
                          <tr key={m.id} className="hover:bg-zinc-50/50 transition-colors">
                            <td className="p-3 text-[10px] font-bold text-zinc-500">{format(dateObj, 'dd/MM/yyyy HH:mm')}</td>
                            <td className="p-3">
                              <Badge className="text-[8px] py-0">{m.type.toUpperCase()}</Badge>
                            </td>
                            <td className="p-3 text-[10px] font-black text-zinc-900 uppercase">{m.assetName}</td>
                            <td className="p-3 text-[10px] font-bold text-zinc-400">{assets.find(a => a.id === m.assetId)?.serialNumber || 'N/A'}</td>
                            <td className="p-3 text-[10px] font-bold text-zinc-500">{m.userName}</td>
                            <td className="p-3 text-[10px] text-zinc-400">{m.details}</td>
                            <td className="p-3 text-right">
                              <Button
                                onClick={() => {
                                  setSelectedMovement(m);
                                  setIsMovementDetailOpen(true);
                                }}
                                variant="outline"
                                className="h-7 px-2 font-black text-[8px] uppercase tracking-wider inline-flex items-center gap-1 border-zinc-200 text-tmmc-light hover:bg-zinc-50"
                              >
                                <FileText className="w-3 h-3" /> Chi tiết
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                      {paginatedReportMovements.length === 0 && (
                        <tr>
                          <td colSpan={7} className="p-8 text-center text-[10px] font-bold text-zinc-350 uppercase tracking-widest italic">
                            Không tìm thấy giao dịch nào phù hợp
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                {renderPagination(xntPage, filteredReportMovements.length, setXntPage)}
              </div>
            ) : activeReportTab === 'allocation' ? (
              <div className="space-y-6 animate-in fade-in duration-200">
                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black text-zinc-400 uppercase">Đơn vị:</span>
                    <Select 
                      value={reportDeptId}
                      onChange={e => setReportDeptId(e.target.value)}
                      options={[
                        { label: 'Tất cả đơn vị', value: 'all' },
                        ...sortedUnits.map(d => ({ label: d.fullPath, value: d.id }))
                      ]}
                      className="w-[240px] h-9 !py-0 !text-[10px]"
                    />
                  </div>

                  {/* Tìm kiếm nhanh Phân bổ */}
                  <div className="relative flex-1 max-w-xs">
                    <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-2.5" />
                    <Input
                      type="text"
                      placeholder="Tìm tài sản, loại, serial, khoa..."
                      value={allocSearchQuery}
                      onChange={e => setAllocSearchQuery(e.target.value)}
                      className="pl-9 pr-4 h-9 text-[11px] font-black !py-0 bg-zinc-50 border-zinc-200"
                    />
                  </div>

                  <div className="flex-1" />
                  <div className="flex items-center gap-2">
                    <Button variant="outline" className="h-9 px-4 gap-2 text-[10px]" onClick={() => printAllocationReport(reportDeptId)}>
                      <Printer className="w-3.5 h-3.5" /> IN BÁO CÁO
                    </Button>
                    <Button className="h-9 px-4 gap-2 text-[10px] bg-emerald-600 hover:bg-emerald-700" onClick={handleExportAllocation}>
                      <FileSpreadsheet className="w-3.5 h-3.5" /> XUẤT EXCEL
                    </Button>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-none border border-zinc-100">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-zinc-50">
                      <tr>
                        <th className="p-3 text-[10px] font-black text-zinc-400 uppercase">Tên tài sản</th>
                        <th className="p-3 text-[10px] font-black text-zinc-400 uppercase">Loại</th>
                        <th className="p-3 text-[10px] font-black text-zinc-400 uppercase">Serial</th>
                        <th className="p-3 text-[10px] font-black text-zinc-400 uppercase">Khoa/Phòng</th>
                        <th className="p-3 text-[10px] font-black text-zinc-400 uppercase">Người sử dụng</th>
                        <th className="p-3 text-[10px] font-black text-zinc-400 uppercase">Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-50">
                      {paginatedAllocationAssets.map(a => (
                        <tr key={a.id} className="hover:bg-zinc-50/50 transition-colors">
                          <td className="p-3 text-[10px] font-black text-zinc-900 uppercase">{a.name}</td>
                          <td className="p-3 text-[10px] font-bold text-zinc-400">{getFullCategoryPath(a.categoryId)}</td>
                          <td className="p-3 text-[10px] font-black text-tmmc-light">{a.serialNumber || 'N/A'}</td>
                          <td className="p-3 text-[10px] font-bold text-zinc-500">{getFullDeptPath(a.departmentId)}</td>
                          <td className="p-3 text-[10px] font-bold text-zinc-500">{users.find(u => u.uid === a.userId)?.displayName || '-'}</td>
                          <td className="p-3">
                            <Badge variant={a.status === 'available' ? 'success' : a.status === 'in-use' ? 'info' : 'danger'} className="text-[8px] py-0">
                              {a.status.toUpperCase()}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                      {paginatedAllocationAssets.length === 0 && (
                        <tr>
                          <td colSpan={6} className="p-8 text-center text-[10px] font-bold text-zinc-350 uppercase tracking-widest italic">
                            Không tìm thấy tài sản nào phù hợp
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                {renderPagination(allocPage, filteredAllocationAssets.length, setAllocPage)}
              </div>
            ) : (
              <div className="space-y-6 animate-in fade-in duration-200">
                <div className="flex flex-wrap items-center gap-4">
                  {/* Tìm kiếm nhanh danh mục tổng hợp */}
                  <div className="relative flex-1 max-w-xs">
                    <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-2.5" />
                    <Input
                      type="text"
                      placeholder="Tìm kiếm loại thiết bị, danh mục..."
                      value={catSearchQuery}
                      onChange={e => setCatSearchQuery(e.target.value)}
                      className="pl-9 pr-4 h-9 text-[11px] font-black !py-0 bg-zinc-50 border-zinc-200"
                    />
                  </div>

                  <div className="flex-1" />
                  <div className="flex items-center gap-2">
                    <Button variant="outline" className="h-9 px-4 gap-2 text-[10px]" onClick={printCategorySummaryReport}>
                      <Printer className="w-3.5 h-3.5" /> IN BÁO CÁO
                    </Button>
                    <Button className="h-9 px-4 gap-2 text-[10px] bg-emerald-600 hover:bg-emerald-700" onClick={handleExportCategorySummary}>
                      <FileSpreadsheet className="w-3.5 h-3.5" /> XUẤT EXCEL
                    </Button>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-none border border-zinc-100">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-zinc-50">
                      <tr>
                        <th className="p-3 text-[10px] font-black text-zinc-400 uppercase w-12 text-center">STT</th>
                        <th className="p-3 text-[10px] font-black text-zinc-400 uppercase">Loại thiết bị</th>
                        <th className="p-3 text-[10px] font-black text-zinc-400 uppercase">Cây thư mục danh mục</th>
                        <th className="p-3 text-[10px] font-black text-zinc-400 uppercase text-center w-24">Tổng số</th>
                        <th className="p-3 text-[10px] font-black text-zinc-400 uppercase text-center w-28">Đang sử dụng</th>
                        <th className="p-3 text-[10px] font-black text-zinc-400 uppercase text-center w-24">Sẵn có</th>
                        <th className="p-3 text-[10px] font-black text-zinc-400 uppercase text-center w-24">Khác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-50">
                      {paginatedCategorySummary.map((c, index) => {
                        const globalIndex = (catPage - 1) * reportItemsPerPage + index + 1;
                        return (
                          <tr key={c.id} className={cn(
                            "hover:bg-zinc-50/50 transition-colors",
                            c.total > 0 ? "font-bold" : "opacity-50"
                          )}>
                            <td className="p-3 text-[10px] text-zinc-400 text-center font-bold">{globalIndex}</td>
                            <td className="p-3 text-[10px] font-black text-zinc-900 uppercase">{c.name}</td>
                            <td className="p-3 text-[10px] font-bold text-zinc-400">{c.fullPath}</td>
                            <td className="p-3 text-center">
                              <Badge variant="outline" className="text-[10px] font-black bg-zinc-100 text-zinc-800 px-2 py-0.5">
                                {c.total}
                              </Badge>
                            </td>
                            <td className="p-3 text-center">
                              <Badge variant={c.inUse > 0 ? "success" : "secondary"} className="text-[10px] font-black px-2 py-0.5">
                                {c.inUse}
                              </Badge>
                            </td>
                            <td className="p-3 text-center">
                              <Badge variant={c.available > 0 ? "info" : "secondary"} className="text-[10px] font-black px-2 py-0.5">
                                {c.available}
                              </Badge>
                            </td>
                            <td className="p-3 text-center">
                              <Badge variant={c.other > 0 ? "danger" : "secondary"} className="text-[10px] font-black px-2 py-0.5">
                                {c.other}
                              </Badge>
                            </td>
                          </tr>
                        );
                      })}
                      {paginatedCategorySummary.length === 0 && (
                        <tr>
                          <td colSpan={7} className="p-8 text-center text-[10px] font-bold text-zinc-350 uppercase tracking-widest italic">
                            Không tìm thấy danh mục nào phù hợp
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                {renderPagination(catPage, filteredCategorySummary.length, setCatPage)}
              </div>
            )}
          </div>
        </div>
      </Modal>

      <ConfirmModal 
        isOpen={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        onConfirm={handleDeleteAsset}
        title="Xóa tài sản"
        message="Bạn có chắc chắn muốn xóa tài sản này? Thao tác này không thể hoàn tác."
      />

      <ConfirmModal 
        isOpen={!!deleteCategoryConfirmId}
        onClose={() => setDeleteCategoryConfirmId(null)}
        onConfirm={handleDeleteCategory}
        title="Xóa danh mục"
        message="Bạn có chắc chắn muốn xóa danh mục này?"
      />

      <ConfirmModal 
        isOpen={!!deleteInventoryConfirmId}
        onClose={() => setDeleteInventoryConfirmId(null)}
        onConfirm={async () => {
          if (deleteInventoryConfirmId) {
            await deleteInventory(deleteInventoryConfirmId);
            setDeleteInventoryConfirmId(null);
          }
        }}
        title="Xóa phiếu kiểm kê"
        message="Bạn có chắc chắn muốn xóa phiếu kiểm kê này? Thao tác này không thể hoàn tác."
      />

      <ConfirmModal 
        isOpen={!!deleteMovementConfirmId}
        onClose={() => setDeleteMovementConfirmId(null)}
        onConfirm={async () => {
          if (deleteMovementConfirmId) {
            await handleDeleteMovement(deleteMovementConfirmId);
            setDeleteMovementConfirmId(null);
          }
        }}
        title="Xóa phiếu giao dịch"
        message="Bạn có chắc chắn muốn xóa phiếu giao dịch này? Thao tác này không thể hoàn tác."
      />

      <Modal 
        isOpen={isMovementModalOpen} 
        onClose={() => {
          setIsMovementModalOpen(false);
          setEditingMovement(null);
        }} 
        title={editingMovement ? "CẬP NHẬT PHIẾU GIAO DỊCH" : "THÊM PHIẾU GIAO DỊCH THỦ CÔNG"}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveMovement} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Loại giao dịch */}
            <div>
              <label className="block text-[10px] font-black text-zinc-500 uppercase tracking-wider mb-1">Loại giao dịch *</label>
              <select
                value={movementForm.type}
                onChange={e => setMovementForm({ ...movementForm, type: e.target.value })}
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none font-bold focus:outline-none focus:ring-2 focus:ring-tmmc-light/15"
                required
              >
                <option value="import">Nhập kho (PN)</option>
                <option value="handover">Bàn giao / Xuất sử dụng (PX)</option>
                <option value="return">Thu hồi / Hoàn trả (PT)</option>
                <option value="retire">Thanh lý / Hủy bỏ (PTL)</option>
                <option value="transfer">Điều chuyển nội bộ</option>
                <option value="export">Xuất kho khác</option>
              </select>
            </div>

            {/* Mã phiếu */}
            <div>
              <label className="block text-[10px] font-black text-zinc-500 uppercase tracking-wider mb-1">Mã phiếu</label>
              <input
                type="text"
                placeholder="Hệ thống tự tạo nếu để trống"
                value={movementForm.voucherId}
                onChange={e => setMovementForm({ ...movementForm, voucherId: e.target.value })}
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none font-bold uppercase placeholder:text-zinc-300 focus:outline-none focus:ring-2 focus:ring-tmmc-light/15"
              />
            </div>
          </div>

          {/* Chọn tài sản liên kết */}
          <div className="p-3 bg-zinc-50 rounded-none border border-zinc-100 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-black uppercase tracking-widest text-zinc-400">Liên kết tài sản hệ thống</span>
              <span className="text-[9px] text-zinc-400 font-bold">Giúp tự động điền thông tin nhanh</span>
            </div>
            <div>
              <select
                value={movementForm.assetId}
                onChange={e => {
                  const val = e.target.value;
                  if (val && val !== 'new') {
                    const found = assets.find(a => a.id === val);
                    if (found) {
                      setMovementForm({
                        ...movementForm,
                        assetId: val,
                        assetName: found.name || '',
                        serialNumber: found.serialNumber || '',
                        unit: found.unit || 'Cái'
                      });
                    }
                  } else {
                    setMovementForm({
                      ...movementForm,
                      assetId: '',
                      assetName: '',
                      serialNumber: '',
                      unit: 'Cái'
                    });
                  }
                }}
                className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-none font-bold focus:outline-none focus:ring-2 focus:ring-tmmc-light/15"
              >
                <option value="">-- Thiết bị tự do / Ngoài hệ thống --</option>
                {assets.map(a => (
                  <option key={a.id} value={a.id}>
                    {a.name} {a.serialNumber ? `(S/N: ${a.serialNumber})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[9px] font-black text-zinc-400 uppercase tracking-wider mb-1">Tên thiết bị *</label>
                <input
                  type="text"
                  required
                  value={movementForm.assetName}
                  onChange={e => setMovementForm({ ...movementForm, assetName: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-none font-semibold focus:outline-none focus:ring-2 focus:ring-tmmc-light/15"
                  placeholder="Nhập tên thiết bị"
                />
              </div>
              <div>
                <label className="block text-[9px] font-black text-zinc-400 uppercase tracking-wider mb-1">Số Serial (S/N)</label>
                <input
                  type="text"
                  value={movementForm.serialNumber}
                  onChange={e => setMovementForm({ ...movementForm, serialNumber: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-none font-mono focus:outline-none focus:ring-2 focus:ring-tmmc-light/15"
                  placeholder="Nhập serial"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Số lượng */}
            <div>
              <label className="block text-[10px] font-black text-zinc-500 uppercase tracking-wider mb-1">Số lượng *</label>
              <input
                type="number"
                min="1"
                required
                value={movementForm.quantity}
                onChange={e => setMovementForm({ ...movementForm, quantity: Number(e.target.value) || 1 })}
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none font-bold focus:outline-none focus:ring-2 focus:ring-tmmc-light/15"
              />
            </div>

            {/* Đơn vị tính */}
            <div>
              <label className="block text-[10px] font-black text-zinc-500 uppercase tracking-wider mb-1">Đơn vị tính</label>
              <input
                type="text"
                value={movementForm.unit}
                onChange={e => setMovementForm({ ...movementForm, unit: e.target.value })}
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none font-semibold focus:outline-none focus:ring-2 focus:ring-tmmc-light/15"
                placeholder="Cái, Bộ, chiếc..."
              />
            </div>

            {/* Ngày lập */}
            <div>
              <label className="block text-[10px] font-black text-zinc-500 uppercase tracking-wider mb-1">Ngày lập phiếu</label>
              <input
                type="date"
                required
                value={movementForm.createdAtDate}
                onChange={e => setMovementForm({ ...movementForm, createdAtDate: e.target.value })}
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none font-bold focus:outline-none focus:ring-2 focus:ring-tmmc-light/15"
              />
            </div>
          </div>

          {/* Nơi giao nhận & người nhận (cho bàn giao, thu hồi, điều chuyển, xuất kho) */}
          {['handover', 'return', 'transfer', 'export'].includes(movementForm.type) && (
            <div className="p-3 bg-tmmc-light/5 rounded-none border border-tmmc-light/10 grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-black text-tmmc-dark uppercase tracking-wider mb-1">Khoa/Phòng liên quan</label>
                <select
                  value={movementForm.departmentId}
                  onChange={e => setMovementForm({ ...movementForm, departmentId: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-tmmc-light/20 rounded-none font-bold focus:outline-none focus:ring-2 focus:ring-tmmc-light/15"
                >
                  <option value="">-- Chọn khoa phòng --</option>
                  {getTreeSortedDepartments(departments).map(opt => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-black text-tmmc-dark uppercase tracking-wider mb-1">
                  {movementForm.type === 'return' ? 'Người giao (Nhân sự bàn giao)' : 'Nhân sự liên quan / Người nhận'}
                </label>
                <select
                  value={movementForm.recipientId}
                  onChange={e => {
                    const uId = e.target.value;
                    const foundUsr = users.find(u => u.uid === uId);
                    setMovementForm({ 
                      ...movementForm, 
                      recipientId: uId,
                      recipientName: foundUsr ? foundUsr.displayName : ''
                    });
                  }}
                  className="w-full px-3 py-2 bg-white border border-tmmc-light/20 rounded-none font-bold focus:outline-none focus:ring-2 focus:ring-tmmc-light/15"
                >
                  <option value="">
                    {movementForm.type === 'return' ? '-- Chọn người giao (tùy chọn) --' : '-- Chọn người nhận (tùy chọn) --'}
                  </option>
                  {users.map(u => (
                    <option key={u.uid} value={u.uid}>{u.displayName}</option>
                  ))}
                </select>
              </div>

              <div className="col-span-1 md:col-span-2">
                <label className="block text-[9px] font-black text-tmmc-light uppercase tracking-wider mb-1">
                  {movementForm.type === 'return' ? 'Tên người giao (Nhập tay nếu không có trong danh sách)' : 'Tên người nhận (Nhập tay nếu không có trong danh sách)'}
                </label>
                <input
                  type="text"
                  value={movementForm.recipientName}
                  onChange={e => setMovementForm({ ...movementForm, recipientName: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-tmmc-light/20 rounded-none font-semibold focus:outline-none"
                  placeholder={movementForm.type === 'return' ? "Tên người giao..." : "Tên người nhận..."}
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Người lập phiếu */}
            <div>
              <label className="block text-[10px] font-black text-zinc-500 uppercase tracking-wider mb-1">Người lập phiếu</label>
              <input
                type="text"
                value={movementForm.userName}
                onChange={e => setMovementForm({ ...movementForm, userName: e.target.value })}
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none font-semibold focus:outline-none focus:ring-2 focus:ring-tmmc-light/15"
                placeholder="Tên kỹ sư / bác sĩ lập phiếu"
              />
            </div>

            {/* Minh chứng chứng từ */}
            <div>
              <label className="block text-[10px] font-black text-zinc-500 uppercase tracking-wider mb-1">Ảnh chứng từ / Minh chứng (File / URL)</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Dán link ảnh hoặc chọn file..."
                  value={movementForm.documentUrl}
                  onChange={e => setMovementForm({ ...movementForm, documentUrl: e.target.value })}
                  className="flex-1 px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none font-mono text-[10px] focus:outline-none"
                />
                <label className="h-9 px-3 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 rounded-none flex items-center justify-center gap-1 cursor-pointer font-black text-[10px] transition shrink-0 select-none border border-zinc-200">
                  <Upload className="w-3.5 h-3.5" /> CHỌN FILE
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={e => {
                      const file = e.target.files?.[0];
                      if (file) {
                        const reader = new FileReader();
                        reader.onload = (event) => {
                          const base64 = event.target?.result as string;
                          setMovementForm({ ...movementForm, documentUrl: base64 });
                          showToast('Đã chuyển đổi file minh chứng thành công!', 'success');
                        };
                        reader.readAsDataURL(file);
                      }
                    }}
                  />
                </label>
              </div>
              {movementForm.documentUrl && (
                <div className="mt-1 flex items-center justify-between p-2 bg-emerald-50 text-emerald-700 border border-emerald-100 rounded-none">
                  <span className="font-bold text-[9px] truncate max-w-[200px]">Đã đính kèm minh chứng ({movementForm.documentUrl.startsWith('data:') ? 'Dữ liệu ảnh' : 'Đường dẫn'})</span>
                  <button
                    type="button"
                    onClick={() => setMovementForm({ ...movementForm, documentUrl: '' })}
                    className="text-rose-600 hover:text-rose-700 font-bold uppercase text-[9px] hover:underline"
                  >
                    Xóa
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Ghi chú */}
            <div>
              <label className="block text-[10px] font-black text-zinc-500 uppercase tracking-wider mb-1">Ghi chú</label>
              <textarea
                value={movementForm.notes}
                onChange={e => setMovementForm({ ...movementForm, notes: e.target.value })}
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none font-medium focus:outline-none focus:ring-2 focus:ring-tmmc-light/15 h-16 resize-none"
                placeholder="Nhập ghi chú chung..."
              />
            </div>

            {/* Chi tiết giao dịch */}
            <div>
              <label className="block text-[10px] font-black text-zinc-500 uppercase tracking-wider mb-1">Chi tiết giao dịch (Details)</label>
              <textarea
                value={movementForm.details}
                onChange={e => setMovementForm({ ...movementForm, details: e.target.value })}
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-none font-medium focus:outline-none focus:ring-2 focus:ring-tmmc-light/15 h-16 resize-none"
                placeholder="Chi tiết cấu hình, lý do chi tiết..."
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setIsMovementModalOpen(false);
                setEditingMovement(null);
              }}
              className="h-10 px-4 rounded-none font-black text-[10px] uppercase border-zinc-200 text-zinc-600"
            >
              HỦY BỎ
            </Button>
            <Button
              type="submit"
              className="h-10 px-6 rounded-none font-black text-[10px] uppercase bg-tmmc-dark hover:bg-tmmc-dark/90 text-white border-none"
            >
              LƯU PHIẾU
            </Button>
          </div>
        </form>
      </Modal>

      {/* Receipts and Upload Voucher Modal */}
      <Modal 
        isOpen={isMovementDetailOpen} 
        onClose={() => {
          setIsMovementDetailOpen(false);
          setSelectedMovement(null);
        }} 
        title="Biên bản giao dịch & Minh chứng"
        maxWidth="max-w-xl"
      >
        {selectedMovement && (
          <div className="space-y-5">
            <div className="p-4 bg-zinc-50 rounded-none border border-zinc-100 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[9px] font-black uppercase tracking-widest text-zinc-400">Chi tiết giao dịch</span>
                <Badge className={cn(
                  "text-[8px] py-0 font-extrabold px-2 uppercase rounded-none border-none",
                  selectedMovement.type === 'import' ? 'bg-emerald-50 text-emerald-600' :
                  selectedMovement.type === 'handover' ? 'bg-tmmc-light/10 text-tmmc-light' :
                  selectedMovement.type === 'return' ? 'bg-amber-50 text-amber-600' : 'bg-rose-50 text-rose-600'
                )}>
                  {selectedMovement.type === 'import' ? 'Nhập kho' :
                   selectedMovement.type === 'handover' ? 'Bàn giao / Xuất' :
                   selectedMovement.type === 'return' ? 'Thu hồi / Trả' : 'Thanh lý / Hủy'}
                </Badge>
              </div>

              {selectedVoucherMovements.length > 1 ? (
                <div className="grid grid-cols-2 gap-y-3 gap-x-4 text-xs font-semibold text-zinc-600">
                  <div>
                    <label className="text-[8px] font-black text-zinc-400 uppercase tracking-wider block">Mã phiếu</label>
                    <p className="text-tmmc-light mt-0.5 font-bold font-mono text-[10px] uppercase tracking-wider">{selectedMovement.voucherId || selectedMovement.id || 'N/A'}</p>
                  </div>
                  <div>
                    <label className="text-[8px] font-black text-zinc-400 uppercase tracking-wider block">
                      {selectedMovement.type === 'return' ? 'Người nhận (Nhân sự tiếp nhận)' : 'Người lập phiếu'}
                    </label>
                    <p className="text-zinc-900 mt-0.5">{selectedMovement.userName || 'Bác sĩ/Kỹ sư IT'}</p>
                  </div>

                  {(selectedMovement.type === 'handover' || selectedMovement.type === 'return') && (
                    <>
                      <div className="col-span-2 border-t border-dashed border-zinc-200 my-1"></div>
                      <div>
                        <label className="text-[8px] font-black text-zinc-400 uppercase tracking-wider block">Phòng ban liên quan</label>
                        <p className="text-zinc-950 font-bold mt-0.5">{selectedMovement.departmentName || 'Chưa rõ'}</p>
                      </div>
                      <div>
                        <label className="text-[8px] font-black text-zinc-400 uppercase tracking-wider block">
                          {selectedMovement.type === 'return' ? 'Người giao (Nhân sự bàn giao)' : 'Người nhận (Nhân sự tiếp nhận)'}
                        </label>
                        <p className="text-zinc-950 font-bold mt-0.5">{selectedMovement.recipientName || 'Chưa có'}</p>
                      </div>
                    </>
                  )}

                  {selectedMovement.notes && (
                    <div className="col-span-2">
                      <label className="text-[8px] font-black text-zinc-400 uppercase tracking-wider block">Ghi chú chung</label>
                      <p className="text-zinc-700 font-medium italic mt-0.5">{selectedMovement.notes}</p>
                    </div>
                  )}

                  <div className="col-span-2 mt-2 border-t border-dashed border-zinc-200 pt-3">
                    <label className="text-[9px] font-black text-zinc-400 uppercase tracking-widest block mb-2">
                      Danh sách thiết bị ({selectedVoucherMovements.length})
                    </label>
                    <div className="space-y-1.5 max-h-[220px] overflow-y-auto pr-1">
                      {selectedVoucherMovements.map((m, i) => (
                        <div key={m.id || i} className="p-2.5 bg-zinc-100/70 border border-zinc-200 rounded-none flex items-start justify-between gap-3 text-xs">
                          <div className="min-w-0 flex-1">
                            <p className="font-bold text-zinc-900 uppercase truncate">{m.assetName}</p>
                            {m.serialNumber && (
                              <p className="font-mono text-[9px] text-zinc-500 mt-0.5">S/N: {m.serialNumber}</p>
                            )}
                            {m.notes && (
                              <p className="text-[9px] italic text-zinc-500 mt-0.5">Ghi chú: {m.notes}</p>
                            )}
                          </div>
                          <div className="text-right shrink-0">
                            <span className="inline-block px-2 py-0.5 bg-tmmc-light/15 text-tmmc-dark rounded font-black text-[9px]">
                              {m.quantity || 1} {m.unit || 'Cái'}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-y-3 gap-x-4 text-xs font-semibold text-zinc-600">
                  <div>
                    <label className="text-[8px] font-black text-zinc-400 uppercase tracking-wider block">Tên thiết bị</label>
                    <p className="text-zinc-900 font-black uppercase mt-0.5">{selectedMovement.assetName}</p>
                  </div>
                  <div>
                    <label className="text-[8px] font-black text-zinc-400 uppercase tracking-wider block">Serial máy</label>
                    <p className="text-zinc-900 mt-0.5 font-mono">{selectedMovement.serialNumber || 'N/A'}</p>
                  </div>
                  <div>
                    <label className="text-[8px] font-black text-zinc-400 uppercase tracking-wider block">Số lượng & ĐVT</label>
                    <p className="text-zinc-900 mt-0.5 font-black">{selectedMovement.quantity || 1} {selectedMovement.unit || 'Cái'}</p>
                  </div>
                  <div>
                    <label className="text-[8px] font-black text-zinc-400 uppercase tracking-wider block">
                      {selectedMovement.type === 'return' ? 'Người nhận (Nhân sự tiếp nhận)' : 'Người lập phiếu'}
                    </label>
                    <p className="text-zinc-900 mt-0.5">{selectedMovement.userName || 'Bác sĩ/Kỹ sư IT'}</p>
                  </div>
                  <div>
                    <label className="text-[8px] font-black text-zinc-400 uppercase tracking-wider block">Mã phiếu</label>
                    <p className="text-tmmc-light mt-0.5 font-bold font-mono text-[10px] uppercase tracking-wider">{selectedMovement.voucherId || selectedMovement.id || 'N/A'}</p>
                  </div>

                  {(selectedMovement.type === 'handover' || selectedMovement.type === 'return') && (
                    <>
                      <div className="col-span-2 border-t border-dashed border-zinc-200 my-1"></div>
                      <div>
                        <label className="text-[8px] font-black text-zinc-400 uppercase tracking-wider block">Phòng ban liên quan</label>
                        <p className="text-zinc-950 font-bold mt-0.5">{selectedMovement.departmentName || 'Chưa rõ'}</p>
                      </div>
                      <div>
                        <label className="text-[8px] font-black text-zinc-400 uppercase tracking-wider block">
                          {selectedMovement.type === 'return' ? 'Người giao (Nhân sự bàn giao)' : 'Người nhận (Nhân sự tiếp nhận)'}
                        </label>
                        <p className="text-zinc-950 font-bold mt-0.5">{selectedMovement.recipientName || 'Chưa có'}</p>
                      </div>
                    </>
                  )}

                  {selectedMovement.notes && (
                    <div className="col-span-2">
                      <label className="text-[8px] font-black text-zinc-400 uppercase tracking-wider block">Ghi chú bổ sung</label>
                      <p className="text-zinc-700 font-medium italic mt-0.5">{selectedMovement.notes}</p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Print action card */}
            <div className="border border-tmmc-light/20 bg-tmmc-light/5 p-4 rounded-none flex items-center justify-between gap-4">
              <div className="space-y-1">
                <h5 className="text-[11px] font-black text-blue-950 uppercase tracking-wider">In biên bản giao nhận</h5>
                <p className="text-[10px] text-tmmc-light font-semibold leading-relaxed">Khổ giấy A4, chia 2 liên (Bên giao và Bên nhận). Sẵn sàng ký nhận và lưu kho giấy tờ biên bản.</p>
              </div>
              <Button 
                onClick={() => printMovementReceipt(selectedMovement)}
                className="bg-tmmc-dark hover:bg-tmmc-dark/90 text-white font-extrabold text-[10px] h-10 px-4 rounded-none flex items-center gap-2 shrink-0 shadow-md uppercase tracking-wider transition-all hover:scale-105 active:scale-100 border-none"
              >
                <Printer className="w-4 h-4" /> In biên bản
              </Button>
            </div>

            {/* Document / Support Uploader support */}
            <div className="space-y-3">
              <span className="text-[9px] font-black uppercase tracking-widest text-zinc-400 block">Minh chứng đính kèm (Ảnh chứng từ/Hóa đơn/Phiếu thu)</span>
              
              {selectedMovement.documentUrl ? (
                <div className="relative rounded-none overflow-hidden border border-zinc-200">
                  {selectedMovement.documentUrl.startsWith('data:image/') || selectedMovement.documentUrl.startsWith('http') ? (
                    <img 
                      src={selectedMovement.documentUrl} 
                      alt="Chứng từ vận hành" 
                      className="w-full max-h-[220px] object-contain bg-zinc-100"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="p-8 text-center bg-zinc-100 text-zinc-500">
                      <FileText className="w-12 h-12 text-tmmc-light mx-auto mb-2" />
                      <p className="text-xs font-black text-zinc-700 uppercase tracking-wider">Tài liệu đính kèm</p>
                      <a href={selectedMovement.documentUrl} target="_blank" rel="noreferrer" className="text-[10px] text-tmmc-light underline font-black uppercase mt-1 inline-block">Mở file mới tại tab mới</a>
                    </div>
                  )}
                  <div className="absolute top-2 right-2 flex gap-1">
                    <button 
                      onClick={() => {
                        const link = document.createElement('a');
                        link.href = selectedMovement.documentUrl;
                        link.download = `chung-tu-${selectedMovement.assetName}.png`;
                        link.click();
                      }}
                      className="bg-white/85 backdrop-blur hover:bg-white text-zinc-700 p-2 rounded-none transition shadow-sm border border-zinc-200"
                      title="Tải xuống tài liệu"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                    <button 
                      onClick={handleDeleteDocument}
                      className="bg-rose-600/85 backdrop-blur hover:bg-rose-700 text-white p-2 rounded-none transition shadow-sm border border-rose-500"
                      title="Xóa minh chứng"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ) : (
                <div 
                  className={cn(
                    "border-2 border-dashed rounded-none p-6 text-center transition-all cursor-pointer relative",
                    isDragging ? "border-tmmc-light bg-tmmc-light/5 scale-[1.01]" : "border-zinc-200 bg-zinc-50/50 hover:bg-zinc-50"
                  )}
                  onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleFileDrop}
                  onClick={() => document.getElementById('movement-voucher-input')?.click()}
                >
                  <input 
                    type="file" 
                    id="movement-voucher-input" 
                    className="absolute inset-0 opacity-0 cursor-pointer" 
                    onChange={handleFileSelect} 
                    accept="image/*,application/pdf"
                  />
                  <div className="space-y-2">
                    <div className="w-12 h-12 bg-white rounded-none border border-zinc-100 shadow-sm flex items-center justify-center mx-auto text-zinc-400">
                      <Upload className="w-6 h-6" />
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-[10px] font-black text-zinc-700 uppercase tracking-wider">Kéo thả hoặc click để tải lên chứng từ</p>
                      <p className="text-[9px] text-zinc-400 font-medium">Hỗ trợ định dạng: hình ảnh png, jpg, pdf</p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2">
              <Button 
                onClick={() => {
                  setIsMovementDetailOpen(false);
                  setSelectedMovement(null);
                }}
                className="bg-zinc-900 hover:bg-zinc-800 text-white font-extrabold text-[10px] uppercase tracking-wider h-10 px-5 rounded-none border-none"
              >
                Hoàn tất giao dịch
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <AuditModal 
        isOpen={isAuditModalOpen} 
        onClose={() => setIsAuditModalOpen(false)} 
        newAudit={newAudit} 
        setNewAudit={setNewAudit} 
        handleCreateAudit={handleSaveAudit} 
        departments={departments}
        users={users}
        assets={assets}
        assetCategories={assetCategories}
        presetAssets={presetAssets}
      />

      <Modal 
        isOpen={isSyncModalOpen} 
        onClose={() => setIsSyncModalOpen(false)} 
        title="XÁC NHẬN ĐỒNG BỘ SƠ ĐỒ PHÂN BỔ" 
        maxWidth="max-w-2xl"
      >
        <div className="space-y-6">
          <div className="flex gap-4 p-4 bg-amber-50 border border-amber-200 rounded-none">
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <h5 className="text-[10px] font-black text-amber-950 uppercase tracking-wide">Lưu ý trước khi thực hiện</h5>
              <p className="text-[11px] text-zinc-600 font-bold mt-1 leading-relaxed">
                Hệ thống sẽ đồng bộ trực tiếp thông tin thực tế kiểm kê vào Sơ đồ Phân bổ của khoa phòng. Toàn bộ thay đổi về vị trí phòng ban, người bàn giao sử dụng, và tình trạng kỹ thuật sẽ được ghi nhận. Đồng thời, toàn bộ nhật ký chứng từ (Vouchers) bàn giao tự động sẽ được thiết lập tương ứng.
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">
              Danh sách {syncAllMode ? filteredFlatAuditedAssets.length : selectedSummaryAssets.length} thiết bị đồng bộ
            </label>
            <div className="max-h-60 overflow-y-auto border border-zinc-100 rounded-none divide-y divide-zinc-50 bg-zinc-50 p-2">
              {(syncAllMode ? filteredFlatAuditedAssets : selectedSummaryAssets.map(key => flatAuditedAssets.find(i => i.syncKey === key))).map((item, mapIdx) => {
                if (!item) return null;
                const isNew = !item.systemAsset;
                const key = item?.syncKey || `sync-${mapIdx}`;
                return (
                  <div key={key} className="p-3 text-xs flex justify-between items-center gap-4 bg-white rounded-none shadow-sm mb-1.5 last:mb-0">
                    <div className="min-w-0 text-left">
                      <span className="font-extrabold text-zinc-900 block truncate">{item.assetName}</span>
                      <span className="text-[10px] text-zinc-400 block mt-0.5 font-mono">S/N thực tế: {item.serialActual || 'N/A'}</span>
                    </div>
                    <div className="text-right shrink-0">
                      {isNew ? (
                        <span className="bg-emerald-50 text-emerald-700 border border-emerald-100 px-2 py-0.5 rounded text-[9px] font-black uppercase">Phát hiện thừa - Thêm mới</span>
                      ) : item.comparisonResult === 'Thiếu' || item.comparisonResult === 'Thiếu so với thực tế' ? (
                        <span className="bg-red-50 text-red-700 border border-red-100 px-2 py-0.5 rounded text-[9px] font-black uppercase">Thiếu - Đánh dấu hỏng/mất</span>
                      ) : (
                        <span className="bg-tmmc-light/10 text-tmmc-dark border border-tmmc-light/20 px-2 py-0.5 rounded text-[9px] font-black uppercase">Đại tu/Đồng bộ thông tin</span>
                      )}
                      <span className="text-[9px] text-zinc-400 font-bold block mt-1">Phân bổ: {item.inventoryDeptName}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex gap-2 justify-end pt-4 border-t border-zinc-100">
            <Button 
              variant="outline" 
              onClick={() => setIsSyncModalOpen(false)}
              className="px-5 py-2 text-xs font-black rounded-none"
              disabled={isSyncing}
            >
              HỦY BỎ
            </Button>
            <Button 
              variant="primary" 
              onClick={handleSyncSelectedSummaryAssets}
              className="px-6 py-2 text-xs font-black rounded-none bg-tmmc-dark hover:bg-tmmc-dark/90 text-white flex items-center gap-2 relative border-none"
              disabled={isSyncing}
            >
              {isSyncing ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" /> ĐANG ĐỒNG BỘ...
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" /> XÁC NHẬN ĐỒNG BỘ
                </>
              )}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal Chi tiết tài sản thống kê */}
      <Modal
        isOpen={!!selectedReportDetail}
        onClose={() => {
          setSelectedReportDetail(null);
          setDetailSearchTerm('');
        }}
        title={selectedReportDetail?.title || "CHI TIẾT TÀI SẢN"}
        maxWidth="max-w-3xl"
      >
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-zinc-150">
            <div>
              <p className="text-xs text-zinc-400 font-bold uppercase tracking-wider">
                Danh sách thiết bị tương thích bộ lọc thống kê (Gộp trùng tên)
              </p>
              <p className="text-[10px] text-zinc-400 font-bold mt-0.5">
                Tìm thấy <span className="text-tmmc-light font-black">{finalDetailedAssetsGrouped.length} loại thiết bị</span> (Tổng cộng: <span className="text-emerald-600 font-black">{detailGroupedTotalCount} cái</span>)
              </p>
            </div>
            
            {/* Search Input inside Detail Modal */}
            <div className="relative w-full md:w-80">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-zinc-400" />
              <Input
                type="text"
                placeholder="Tìm tên thiết bị..."
                value={localDetailSearchTerm}
                onChange={(e) => setLocalDetailSearchTerm(e.target.value)}
                className="pl-9 pr-4 py-2 text-xs bg-zinc-50 border-zinc-250 focus:bg-white rounded-none font-bold w-full"
              />
            </div>
          </div>

          <div className="overflow-x-auto border border-zinc-150 rounded-none max-h-[500px] overflow-y-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-zinc-50 sticky top-0 border-b border-zinc-150 z-10">
                <tr className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">
                  <th className="p-3 w-16">#</th>
                  <th className="p-3">Tên thiết bị</th>
                  <th className="p-3 text-right w-36 pr-6">Tổng số lượng</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 font-bold text-zinc-700">
                {finalDetailedAssetsGrouped.map((item, idx) => {
                  return (
                    <tr key={idx} className="hover:bg-zinc-50/50 transition-colors">
                      <td className="p-3 text-zinc-400 font-mono">{idx + 1}</td>
                      <td className="p-3">
                        <span className="font-extrabold text-zinc-900 block truncate" title={item.name}>
                          {item.name}
                        </span>
                      </td>
                      <td className="p-3 text-right text-tmmc-light font-black text-sm pr-6">
                        {item.quantity} cái
                      </td>
                    </tr>
                  );
                })}
                {finalDetailedAssetsGrouped.length === 0 && (
                  <tr>
                    <td colSpan={3} className="p-10 text-center text-zinc-400 font-black uppercase tracking-wider">
                      Không tìm thấy thiết bị nào khớp bộ lọc.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end pt-2 border-t border-zinc-100">
            <Button
              variant="outline"
              onClick={() => {
                setSelectedReportDetail(null);
                setDetailSearchTerm('');
              }}
              className="px-6 py-2 text-xs font-black rounded-none"
            >
              ĐÓNG
            </Button>
          </div>
        </div>
      </Modal>

      {/* Duplicate Serial Number Resolution Modal */}
      <Modal 
        isOpen={isDuplicateSNModalOpen} 
        onClose={() => setIsDuplicateSNModalOpen(false)} 
        title="Xử lý Trùng khớp Serial Number (S/N)" 
        maxWidth="max-w-5xl"
      >
        <div className="space-y-6">
          <div className="bg-amber-50 p-4 rounded-none border border-amber-200/80 text-amber-950 space-y-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
              <p className="text-xs font-black uppercase tracking-wider">Phát hiện và Xử lý tài sản trùng do đồng bộ kiểm kê</p>
            </div>
            <p className="text-[11px] text-amber-850 font-medium leading-relaxed">
              Các mã trùng này thường do <b>đồng bộ dữ liệu kiểm kê phát hiện thừa</b> tạo ra bản ghi mới chồng lấn lên bản ghi hệ thống sẵn có. Bạn có thể dễ dàng phân biệt bằng các nhãn nguồn gốc bên dưới:
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-1.5 text-[10px] font-bold text-amber-850">
              <div className="flex items-start gap-1.5 bg-white/60 p-2 rounded-none border border-amber-100">
                <span className="bg-tmmc-light/10 text-indigo-750 text-[8px] font-black uppercase px-1.5 py-0.5 rounded border border-indigo-150 shrink-0">ĐỒNG BỘ KIỂM KÊ</span>
                <span>Là tài sản sinh ra hoặc cập nhật trong quá trình đồng bộ đối chiếu kiểm kê.</span>
              </div>
              <div className="flex items-start gap-1.5 bg-white/60 p-2 rounded-none border border-amber-100">
                <span className="bg-zinc-100 text-zinc-650 text-[8px] font-black uppercase px-1.5 py-0.5 rounded border border-zinc-250 shrink-0">HỆ THỐNG GỐC</span>
                <span>Là tài sản nhập kho gốc ban đầu hoặc nhập mới thủ công trong kỳ hoạt động.</span>
              </div>
            </div>
            <p className="text-[10px] text-amber-700 font-bold italic mt-2">
              💡 Bạn có thể bấm nút <b>Xóa (Biểu tượng thùng rác màu đỏ)</b> đối với tài sản trùng lặp dư thừa, để chỉ giữ lại tài sản đúng đã được đối chiếu thực tế từ kiểm kê.
            </p>
          </div>

          <div className="max-h-[55vh] overflow-y-auto pr-2 space-y-4">
            {Object.keys(duplicateSNGroups.groups).map((sn, groupIdx) => {
              const groupAssets = duplicateSNGroups.groups[sn];
              return (
                <div key={sn} className="border border-zinc-200 rounded-none bg-zinc-50 overflow-hidden shadow-sm">
                  <div className="bg-zinc-100 px-4 py-3 border-b border-zinc-200 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="bg-amber-100 text-amber-800 text-[9px] font-black uppercase px-2 py-0.5 rounded-none">
                        TRÙNG LẶP {groupIdx + 1}
                      </span>
                      <span className="text-xs font-black text-zinc-800 font-mono">
                        S/N: {sn}
                      </span>
                    </div>
                    <span className="text-[10px] font-bold text-zinc-500">
                      Có {groupAssets.length} thiết bị dùng chung mã này
                    </span>
                  </div>
                  
                  <div className="divide-y divide-zinc-150">
                    {groupAssets.map(asset => {
                      const isSaving = savingAssetId === asset.id;
                      const isFromInventory = asset.notes && (
                        asset.notes.includes('đồng bộ kiểm kê') || 
                        asset.notes.includes('kiểm kê phát hiện thừa') || 
                        asset.notes.includes('kiểm kê đối chiếu') ||
                        asset.notes.includes('phiếu kiểm kê')
                      );
                      const createdDate = parseCreatedAt(asset.createdAt);
                      const formattedDate = createdDate ? format(createdDate, 'dd/MM/yyyy HH:mm') : 'N/A';

                      return (
                        <div key={asset.id} className="p-4 bg-white flex flex-col md:flex-row md:items-center justify-between gap-4">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h6 className="text-xs font-black text-zinc-850 uppercase truncate max-w-[200px] sm:max-w-xs" title={asset.name}>
                                {asset.name}
                              </h6>
                              <Badge variant={
                                asset.status === 'available' ? 'success' :
                                asset.status === 'in-use' ? 'info' : 'warning'
                              }>
                                {asset.status === 'available' ? 'SẴN CÓ' :
                                 asset.status === 'in-use' ? 'SỬ DỤNG' : 'BẢO TRÌ/HỎNG'}
                              </Badge>

                              {isFromInventory ? (
                                <span className="bg-tmmc-light/10 text-indigo-750 text-[8px] font-black uppercase px-1.5 py-0.5 rounded border border-tmmc-light/20 flex items-center gap-0.5 shrink-0">
                                  <Zap className="w-2.5 h-2.5 text-tmmc-light" /> Đồng bộ từ Kiểm kê
                                </span>
                              ) : (
                                <span className="bg-zinc-100 text-zinc-650 text-[8px] font-black uppercase px-1.5 py-0.5 rounded border border-zinc-200 flex items-center gap-0.5 shrink-0">
                                  <Home className="w-2.5 h-2.5 text-zinc-400" /> Hệ thống gốc
                                </span>
                              )}
                            </div>

                            {asset.notes && (
                              <p className="text-[10px] text-zinc-500 line-clamp-2 mt-1 bg-zinc-50 p-1.5 rounded border border-zinc-100 font-medium">
                                <span className="font-extrabold text-zinc-700">Mô tả/Chi tiết:</span> {asset.notes}
                              </p>
                            )}

                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1 mt-2.5 text-[10px] font-bold text-zinc-400">
                              <div>
                                Danh mục: <span className="text-zinc-600 font-bold">{getFullCategoryPath(asset.categoryId)}</span>
                              </div>
                              <div>
                                Vị trí: <span className="text-zinc-600 font-bold">{getFullDeptPath(asset.departmentId)}</span>
                              </div>
                              <div>
                                Ngày tạo: <span className="text-zinc-600 font-mono font-bold">{formattedDate}</span>
                              </div>
                              <div>
                                Mã kiểm kê: <span className="text-zinc-700 font-mono font-black">{asset.inventoryId || 'Không có'}</span>
                              </div>
                              {asset.userId && (
                                <div>
                                  Người dùng: <span className="text-zinc-600 font-bold">{users.find(u => u.uid === asset.userId)?.displayName || 'Không rõ'}</span>
                                </div>
                              )}
                              <div className="text-zinc-500">
                                ID: <span className="text-zinc-500 font-mono text-[9px]">{asset.id}</span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                            <div className="w-[160px] sm:w-[200px]">
                              <Input 
                                placeholder="Chỉnh sửa Serial Number..."
                                value={localDupSns[asset.id] ?? ''}
                                onChange={e => setLocalDupSns(prev => ({ ...prev, [asset.id]: e.target.value }))}
                                className="!py-1.5 !text-xs !font-mono"
                              />
                            </div>
                            <Button
                              disabled={isSaving || (localDupSns[asset.id] ?? '').trim().toUpperCase() === sn}
                              onClick={async () => {
                                const newSN = (localDupSns[asset.id] ?? '').trim();
                                if (!newSN) {
                                  showToast("Serial Number không được để trống!", "error");
                                  return;
                                }
                                setSavingAssetId(asset.id);
                                try {
                                  // Update asset in Firestore
                                  await updateDoc(doc(db, 'assets', asset.id), {
                                    serialNumber: newSN
                                  });
                                  // Log movement change
                                  await logMovement(asset, 'handover', `Sửa đổi Serial Number từ '${asset.serialNumber}' sang '${newSN}' do trùng mã`);
                                  showToast("Cập nhật Serial Number thành công!", "success");
                                } catch (err: any) {
                                  handleFirestoreError(err, OperationType.UPDATE, `assets/${asset.id}`);
                                } finally {
                                  setSavingAssetId(null);
                                }
                              }}
                              className="bg-zinc-950 hover:bg-zinc-850 text-white text-[10px] font-black h-9 px-3 rounded-none disabled:opacity-40"
                            >
                              {isSaving ? "ĐANG LƯU..." : "LƯU"}
                            </Button>

                            <Button
                              variant="ghost"
                              onClick={() => setDupAssetToDelete(asset)}
                              className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 h-9 w-9 p-0 flex items-center justify-center rounded-none border border-rose-100 shrink-0"
                              title="Xóa tài sản trùng lặp dư thừa"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-zinc-100">
            <Button variant="ghost" onClick={() => setIsDuplicateSNModalOpen(false)}>Đóng</Button>
          </div>
        </div>
      </Modal>

      {/* Confirm Deleting Duplicate Asset */}
      <ConfirmModal 
        isOpen={!!dupAssetToDelete}
        onClose={() => setDupAssetToDelete(null)}
        onConfirm={async () => {
          if (dupAssetToDelete) {
            try {
              await deleteDoc(doc(db, 'assets', dupAssetToDelete.id));
              await logMovement(dupAssetToDelete, 'retire', 'Xóa tài sản trùng lặp S/N thừa sau đồng bộ kiểm kê');
              showToast(`Đã xóa tài sản trùng khớp S/N "${dupAssetToDelete.name}" thành công!`, 'success');
            } catch (err: any) {
              handleFirestoreError(err, OperationType.DELETE, `assets/${dupAssetToDelete.id}`);
            } finally {
              setDupAssetToDelete(null);
            }
          }
        }}
        title="Xóa tài sản trùng"
        message={`Bạn có chắc chắn muốn xóa tài sản trùng lặp "${dupAssetToDelete?.name}"? Thao tác này sẽ xóa vĩnh viễn tài sản này khỏi hệ thống, giải phóng S/N ${dupAssetToDelete?.serialNumber}. Thao tác này KHÔNG THỂ HOÀN TÁC.`}
      />

      {/* Confirm Deleting All Synced Assets */}
      <ConfirmModal 
        isOpen={showCleanSyncConfirm}
        onClose={() => setShowCleanSyncConfirm(false)}
        onConfirm={handleCleanSyncAssets}
        title="Dọn Sạch Toàn Bộ Tài Sản Đồng Bộ"
        message="Bạn có chắc chắn muốn xóa TOÀN BỘ các tài sản thừa đã được tự động thêm mới từ quá trình đồng bộ kiểm kê trước đây? Thao tác này giúp làm sạch cơ sở dữ liệu để bạn có thể tiến hành đồng bộ lại một cách chính xác hơn. Các tài sản nhập gốc thủ công, nghiệp vụ bàn bàn giao, thu hồi, và luân chuyển khác sẽ được giữ nguyên hoàn toàn. Hành động này KHÔNG THỂ HOÀN TÁC!"
      />

      <datalist id="preset-assets-datalist">
        {presetAssets.map(p => (
          <option key={`preset-${p.id}`} value={p.name} />
        ))}
        {existingAssetNames.map(name => (
          <option key={`existing-${name}`} value={name} />
        ))}
      </datalist>
    </div>
  );
};

const StatSummary = ({ label, value, icon, color, onClick }: { label: string, value: number, icon: React.ReactNode, color: 'blue' | 'emerald' | 'rose' | 'zinc', onClick?: () => void }) => {
  const colorMap = {
    blue: 'bg-tmmc-light/10/70 border-tmmc-light/20 text-tmmc-light',
    emerald: 'bg-emerald-50/70 border-emerald-100 text-emerald-600',
    rose: 'bg-rose-50/70 border-rose-100 text-rose-600',
    zinc: 'bg-zinc-50/80 border-zinc-150 text-zinc-650',
  };

  return (
    <div 
      className={`bg-white border border-zinc-200/80 rounded-none p-4 shadow-[0_2px_8px_rgba(0,0,0,0.02)] transition-all duration-200 hover:border-zinc-400 select-none ${onClick ? 'cursor-pointer hover:shadow-md' : ''}`}
      onClick={onClick}
    >
      <div className="flex items-center gap-3">
        <div className={cn("w-9 h-9 rounded-none flex items-center justify-center border shadow-[0_1px_3px_rgba(0,0,0,0.015)] transition-transform shrink-0", colorMap[color])}>
          {React.cloneElement(icon as React.ReactElement, { className: 'w-4 h-4 shrink-0' })}
        </div>
        <div className="flex flex-col min-w-0">
          <span className="text-xl font-black text-zinc-950 tracking-tight font-display leading-none">{value}</span>
          <span className="text-[9px] font-extrabold text-zinc-400 uppercase tracking-widest mt-1 truncate">{label}</span>
        </div>
      </div>
    </div>
  );
};

interface CategoryListItemProps {
  category: AssetCategory;
  onEdit: (c: AssetCategory) => void;
  onDelete?: (id: string) => void;
}

const CategoryListItem: React.FC<CategoryListItemProps> = ({ category, onEdit, onDelete }) => (
  <div className="flex items-center justify-between p-3 bg-white rounded-none border border-zinc-100 group">
    <div className="flex items-center gap-3">
      <div className="w-8 h-8 rounded-none bg-zinc-50 flex items-center justify-center text-zinc-400">
        <Tag className="w-4 h-4" />
      </div>
      <div>
        <h5 className="text-xs font-black text-zinc-900 uppercase">{category.name}</h5>
        {category.description && <p className="text-[10px] text-zinc-400">{category.description}</p>}
      </div>
    </div>
    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
      <button onClick={() => onEdit(category)} className="p-1.5 hover:bg-zinc-50 rounded-none text-zinc-400 hover:text-tmmc-dark transition-colors">
        <Edit className="w-3.5 h-3.5" />
      </button>
      {onDelete && (
        <button onClick={() => onDelete(category.id)} className="p-1.5 hover:bg-zinc-50 rounded-none text-zinc-400 hover:text-rose-600 transition-colors">
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  </div>
);
