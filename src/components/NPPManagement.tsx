import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import * as XLSX from 'xlsx';
import { 
  collection, 
  onSnapshot, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  setDoc,
  writeBatch, 
  query, 
  orderBy,
  getDocs
} from 'firebase/firestore';
import { db } from '../lib/db';
import { clearCollection } from '../lib/mongoFirestoreClient';
import { createNotification } from '../lib/notifications';
import { useDatabase } from './FirebaseProvider';
import { hasRole, isSuperAdmin } from '../lib/permissions';
import { 
  Package, 
  Plus, 
  Trash2, 
  Search, 
  Calendar, 
  Filter, 
  CheckCircle2, 
  AlertTriangle, 
  FileText, 
  Printer, 
  Download, 
  Upload,
  RefreshCw, 
  Copy, 
  ExternalLink, 
  TrendingUp, 
  BarChart2, 
  Clock, 
  Settings as SettingsIcon, 
  Layers, 
  Folder, 
  FolderOpen, 
  ChevronRight, 
  ChevronDown, 
  ArrowUpRight, 
  ArrowDownLeft, 
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  X, 
  Save, 
  Info,
  Check,
  Edit2,
  FileSpreadsheet,
  FileJson,
  Building2,
  Boxes,
  HelpCircle,
  ShieldAlert,
  PlusCircle,
  History,
  User,
  UserCheck,
  Activity,
  Eye,
  Cloud,
  FolderTree,
  Settings2,
  LayoutDashboard,
  PieChart,
  ShieldCheck,
  DollarSign,
  ShoppingBag,
  Zap,
  AlertCircle,
  CalendarDays,
  Box,
  Paperclip,
  FileCheck,
  Camera,
  Image,
  Loader2
} from 'lucide-react';
import { Button, Badge, Input, Select, Modal } from './UI';
import { cn } from '../lib/utils';
import { format, differenceInDays } from 'date-fns';
import { LOGO_BASE64 } from '../lib/logo';

interface NPPManagementProps {
  currentUser?: any;
  users?: any[];
  departments?: any[];
}

export interface NPPProduct {
  id: string;
  code: string;
  name: string;
  category: string;
  unit: string;
  warehouse: string;
  location: string;
  batchCode: string;
  expiryDate?: string;
  hasExpiry: boolean;
  openingStock: number;
  currentStock: number;
  inboundTotal: number;
  outboundTotal: number;
  minStockThreshold?: number;
  importDate?: string;
  createdAt?: any;
}

export interface ExpiryStatusInfo {
  status: 'expired' | 'critical' | 'warning' | 'safe' | 'none';
  daysRemaining: number | null;
  badgeBg: string;
  badgeText: string;
  label: string;
  detailLabel: string;
}

export function getExpiryStatusInfo(expiryDate?: string, hasExpiry: boolean = true, thresholdDays: number = 30): ExpiryStatusInfo {
  if (!hasExpiry || !expiryDate || !expiryDate.trim() || expiryDate === '-') {
    return {
      status: 'none',
      daysRemaining: null,
      badgeBg: 'bg-zinc-100 text-zinc-700 font-medium border border-zinc-300',
      badgeText: 'text-zinc-700',
      label: 'KHÔNG CÓ HSD',
      detailLabel: 'Không Cần HSD'
    };
  }

  try {
    const expDate = new Date(expiryDate);
    if (isNaN(expDate.getTime())) {
      return {
        status: 'none',
        daysRemaining: null,
        badgeBg: 'bg-zinc-100 text-zinc-700 font-medium border border-zinc-300',
        badgeText: 'text-zinc-700',
        label: 'KHÔNG CÓ HSD',
        detailLabel: 'HSD Không Hợp Lệ'
      };
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    expDate.setHours(0, 0, 0, 0);

    const diffDays = differenceInDays(expDate, today);

    if (diffDays < 0) {
      const overDays = Math.abs(diffDays);
      return {
        status: 'expired',
        daysRemaining: diffDays,
        badgeBg: 'bg-rose-600 text-white font-black animate-pulse border border-rose-700 shadow-xs',
        badgeText: 'text-white',
        label: '🔴 ĐÃ HẾT HẠN',
        detailLabel: `Quá ${overDays} ngày`
      };
    } else if (diffDays <= thresholdDays) {
      return {
        status: 'critical',
        daysRemaining: diffDays,
        badgeBg: 'bg-amber-600 text-white font-black border border-amber-700 shadow-xs',
        badgeText: 'text-white',
        label: '🟠 CẬN HẠN KHẨN CẤP',
        detailLabel: diffDays === 0 ? 'Hết hạn HÔM NAY!' : `Còn ${diffDays} ngày`
      };
    } else if (diffDays <= 90) {
      return {
        status: 'warning',
        daysRemaining: diffDays,
        badgeBg: 'bg-amber-100 text-amber-950 font-black border border-amber-400',
        badgeText: 'text-amber-950',
        label: '🟡 CẦN CHÚ Ý',
        detailLabel: `Còn ${diffDays} ngày`
      };
    } else {
      const months = Math.floor(diffDays / 30);
      const remainingDays = diffDays % 30;
      let text = '';
      if (months >= 12) {
        const years = (months / 12).toFixed(1);
        text = `Còn ~${years} năm`;
      } else if (months > 0) {
        text = `Còn ${months} tháng ${remainingDays > 0 ? remainingDays + ' ngày' : ''}`;
      } else {
        text = `Còn ${diffDays} ngày`;
      }
      return {
        status: 'safe',
        daysRemaining: diffDays,
        badgeBg: 'bg-emerald-100 text-emerald-950 font-bold border border-emerald-400',
        badgeText: 'text-emerald-950',
        label: '🟢 AN TOÀN',
        detailLabel: text
      };
    }
  } catch {
    return {
      status: 'none',
      daysRemaining: null,
      badgeBg: 'bg-zinc-100 text-zinc-700 font-medium border border-zinc-300',
      badgeText: 'text-zinc-700',
      label: 'KHÔNG CÓ HSD',
      detailLabel: 'N/A'
    };
  }
}

export interface NPPTransaction {
  id: string;
  code: string;
  type: 'inbound' | 'outbound' | 'return' | 'damaged';
  timestamp: string;
  warehouse: string;
  location: string;
  itemCode?: string;
  itemName?: string;
  itemCodeName: string;
  quantity: number;
  unit: string;
  batchCode: string;
  expiryDate?: string;
  reason?: string;
  notes?: string;
  createdBy?: string;
  performedBy?: string;
  createdAt?: any;
  documentUrl?: string;
  documentName?: string;
  proofImageUrl?: string;
  proofImageName?: string;
}

export interface NPPCatalogItem {
  id: string;
  code: string;
  name: string;
  category: string;
  unit: string;
  defaultWarehouse?: string;
  defaultLoc?: string;
  barcode?: string;
  minStockThreshold?: number;
  expiryDate?: string;
}

export interface NPPWarehouseConfig {
  id: string;
  name: string;
  code: string;
}

export interface NPPLocationConfig {
  id: string;
  name: string;
  warehouseCode?: string;
}

export const DEFAULT_SAMPLE_CATEGORIES: string[] = [
  'BỘT PHA CHẾ',
  'SYRUP',
  'NGUYÊN LIỆU LÀM BÁNH',
  'SINH TỐ - MỨT - SỐT',
  'SỮA - SODA - RƯỢU',
  'Dụng Cụ',
  'BỘT PHONG THỦY',
  'TRÂN CHÂU',
  'TRÀ & CÀ PHÊ',
  'BÁNH KỆO',
  'TOPPING',
  'NƯỚC ÉP & SODA',
  'TỔNG HỢP'
];

export const DEFAULT_SAMPLE_CATALOG_ITEMS: NPPCatalogItem[] = [
  { id: 'cat-13', code: 'BPC1', name: 'XE ĐẠP BỘT TRỘN SÃ', category: 'BỘT PHA CHẾ', unit: 'Bao', defaultWarehouse: 'Kho A', defaultLoc: 'Khu vực bột' },
  { id: 'cat-14', code: 'BPC2', name: 'UNI BỘT MÌ DAI CAO S', category: 'BỘT PHA CHẾ', unit: 'Bao', defaultWarehouse: 'Kho A', defaultLoc: 'Khu vực bột' },
  { id: 'cat-15', code: 'BPC3', name: 'UNI BỘT MÌ DAI THẤP', category: 'BỘT PHA CHẾ', unit: 'Bao', defaultWarehouse: 'Kho A', defaultLoc: 'Khu vực bột' },
  { id: 'cat-1', code: 'C15', name: 'FRESHY SYRUP CAM 710ML', category: 'SYRUP', unit: 'Chai', defaultWarehouse: 'Kho C', defaultLoc: 'Syrup Room' },
  { id: 'cat-2', code: 'C16', name: 'FRESHY SYRUP VẢI 710ML', category: 'SYRUP', unit: 'Chai', defaultWarehouse: 'Kho C', defaultLoc: 'Syrup Room' },
  { id: 'cat-3', code: 'C17', name: 'FRESHY SYRUP DẦU TÂY 710ML', category: 'SYRUP', unit: 'Chai', defaultWarehouse: 'Kho C', defaultLoc: 'Syrup Room' },
  { id: 'cat-4', code: 'C18', name: 'FRESHY SYRUP TÁO XANH 710ML', category: 'SYRUP', unit: 'Chai', defaultWarehouse: 'Kho C', defaultLoc: 'Syrup Room' },
  { id: 'cat-5', code: 'C19', name: 'FRESHY SYRUP ĐÀO 710ML', category: 'SYRUP', unit: 'Chai', defaultWarehouse: 'Kho C', defaultLoc: 'Syrup Room' },
  { id: 'cat-6', code: 'C20', name: 'FRESHY SYRUP CHANH DÂY 710ML', category: 'SYRUP', unit: 'Chai', defaultWarehouse: 'Kho C', defaultLoc: 'Syrup Room' },
  { id: 'cat-7', code: 'A170', name: 'HỘP GIẤY VUÔNG TRẮNG E1413 (50/CÂY - 1000/THÙNG)', category: 'Dụng Cụ', unit: 'Cái', defaultWarehouse: 'Kho A', defaultLoc: 'Kho A' },
  { id: 'cat-8', code: 'B6', name: 'VINAMILK SỮA ĐẶC NGÔI SAO XANH LÁ 1KG284', category: 'SỮA - SODA - RƯỢU', unit: 'Hộp', defaultWarehouse: 'Kho B', defaultLoc: 'Milk Hall' },
  { id: 'cat-9', code: 'B8', name: 'MỨT XOÀI BICKFORD 1KG', category: 'SINH TỐ - MỨT - SỐT', unit: 'Hộp', defaultWarehouse: 'Kho B', defaultLoc: 'Kho B' },
  { id: 'cat-10', code: 'M1', name: 'BỘT MATCHA NGUYÊN CHẤT 500G', category: 'NGUYÊN LIỆU LÀM BÁNH', unit: 'Gói', defaultWarehouse: 'Kho B', defaultLoc: 'Kho B' },
  { id: 'cat-11', code: 'TC1', name: 'TRÂN CHÂU ĐEN BOBA 3KG', category: 'TRÂN CHÂU', unit: 'Gói', defaultWarehouse: 'Kho B', defaultLoc: 'Kho B' },
  { id: 'cat-12', code: 'TD1', name: 'TRÀ ĐEN CAYENNE 1KG', category: 'TRÀ & CÀ PHÊ', unit: 'Túi', defaultWarehouse: 'Kho A', defaultLoc: 'Kho A' }
];

export interface ComboboxOption {
  label: string;
  value: string;
  code?: string;
  category?: string;
  unit?: string;
  defaultWarehouse?: string;
  defaultLoc?: string;
  subText?: string;
}

interface SearchableComboboxProps {
  value: string;
  onChange: (val: string, selectedOpt?: ComboboxOption) => void;
  options: (string | ComboboxOption)[];
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  allowCustom?: boolean;
  customLabelPrefix?: string;
}

export const SearchableCombobox: React.FC<SearchableComboboxProps> = React.memo(({
  value,
  onChange,
  options,
  placeholder = 'Chọn hoặc nhập...',
  className = '',
  inputClassName = '',
  allowCustom = true,
  customLabelPrefix = 'SỬ DỤNG GIÁ TRỊ TỰ NHẬP'
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState(value || '');
  const [hasTyped, setHasTyped] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const wrapperRef = React.useRef<HTMLDivElement>(null);

  const normalizedOptions: ComboboxOption[] = useMemo(() => {
    return options.map(opt => {
      if (typeof opt === 'string') {
        return { label: opt, value: opt };
      }
      return opt;
    });
  }, [options]);

  // Keep refs of values to use in handleClickOutside without creating stale closures
  const queryRef = React.useRef(query);
  const normalizedOptionsRef = React.useRef(normalizedOptions);
  const valueRef = React.useRef(value);
  const allowCustomRef = React.useRef(allowCustom);
  const onChangeRef = React.useRef(onChange);

  React.useEffect(() => { queryRef.current = query; }, [query]);
  React.useEffect(() => { normalizedOptionsRef.current = normalizedOptions; }, [normalizedOptions]);
  React.useEffect(() => { valueRef.current = value; }, [value]);
  React.useEffect(() => { allowCustomRef.current = allowCustom; }, [allowCustom]);
  React.useEffect(() => { onChangeRef.current = onChange; }, [onChange]);

  // Sync state with parent's value prop when not focused (avoids overwriting active typing)
  useEffect(() => {
    if (!isFocused) {
      setQuery(value || '');
    }
  }, [value, isFocused]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setIsFocused(false);

        // Commit value on outside click
        const trimmedQuery = queryRef.current.trim();
        const matchedOption = normalizedOptionsRef.current.find(
          opt => opt.value.trim().toLowerCase() === trimmedQuery.toLowerCase() ||
                 opt.label.trim().toLowerCase() === trimmedQuery.toLowerCase()
        );

        if (matchedOption) {
          if (matchedOption.value !== (valueRef.current || '')) {
            onChangeRef.current(matchedOption.value, matchedOption);
          }
          setQuery(matchedOption.value);
        } else if (allowCustomRef.current) {
          if (trimmedQuery !== (valueRef.current || '')) {
            onChangeRef.current(trimmedQuery);
          }
        } else {
          setQuery(valueRef.current || '');
        }
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    const valLower = (value || '').trim().toLowerCase();

    // If query is empty, or is a placeholder like 'tất cả' / '- chọn -', return ALL options
    if (!q || q === 'tất cả' || q === '- chọn -') {
      return normalizedOptions;
    }

    // If the query is exactly the selected value AND they haven't typed anything since focusing, show all options
    if (q === valLower && !hasTyped) {
      return normalizedOptions;
    }

    return normalizedOptions.filter(
      opt =>
        opt.label.toLowerCase().includes(q) ||
        opt.value.toLowerCase().includes(q) ||
        (opt.code && opt.code.toLowerCase().includes(q)) ||
        (opt.category && opt.category.toLowerCase().includes(q))
    );
  }, [normalizedOptions, query, value, hasTyped]);

  const handleSelect = (val: string, opt?: ComboboxOption) => {
    setQuery(val);
    onChange(val, opt);
    setIsOpen(false);
    setIsFocused(false);
  };

  const showCustomOption = useMemo(() => {
    if (!allowCustom) return false;
    const q = query.trim().toLowerCase();
    if (!q || q === 'tất cả' || q === '- chọn -') return false;
    if (q === (value || '').trim().toLowerCase()) return false;
    const hasExactMatch = normalizedOptions.some(
      opt =>
        opt.value.trim().toLowerCase() === q ||
        opt.label.trim().toLowerCase() === q
    );
    return !hasExactMatch;
  }, [allowCustom, query, value, normalizedOptions]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const trimmedQuery = query.trim();
      const matchedOption = normalizedOptions.find(
        opt => opt.value.trim().toLowerCase() === trimmedQuery.toLowerCase() ||
               opt.label.trim().toLowerCase() === trimmedQuery.toLowerCase()
      );

      if (matchedOption) {
        handleSelect(matchedOption.value, matchedOption);
      } else if (allowCustom) {
        handleSelect(trimmedQuery);
      } else {
        setQuery(value || '');
        setIsOpen(false);
      }
      (e.target as HTMLInputElement).blur();
    } else if (e.key === 'Escape') {
      setQuery(value || '');
      setIsOpen(false);
      (e.target as HTMLInputElement).blur();
    }
  };

  return (
    <div ref={wrapperRef} className={cn('relative w-full', className)}>
      <div className="relative flex items-center">
        <input
          type="text"
          value={query}
          onChange={e => {
            const val = e.target.value;
            setQuery(val);
            setIsOpen(true);
            setHasTyped(true);
            if (allowCustom) {
              onChange(val);
            }
          }}
          onFocus={e => {
            setIsOpen(true);
            setIsFocused(true);
            setHasTyped(false);
            e.target.select();
          }}
          onBlur={() => {
            setIsFocused(false);
            if (allowCustom) {
              onChange(query.trim());
            }
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className={cn(
            'w-full bg-white border border-zinc-200 px-2 py-1.5 text-xs font-semibold text-zinc-900 focus:outline-none focus:border-amber-500 rounded-none pr-6',
            inputClassName
          )}
        />
        <button
          type="button"
          tabIndex={-1}
          onClick={() => {
            setIsOpen(prev => !prev);
            setHasTyped(false);
          }}
          className="absolute right-1 text-zinc-400 hover:text-zinc-700 p-0.5 cursor-pointer"
        >
          <ChevronDown className={cn('w-3.5 h-3.5 transition-transform', isOpen && 'rotate-180')} />
        </button>
      </div>

      {isOpen && (
        <div className="absolute left-0 top-full z-50 mt-0.5 bg-white border border-zinc-300 shadow-xl max-h-60 overflow-y-auto text-xs divide-y divide-zinc-100 rounded-none min-w-full md:min-w-[360px]">
          {showCustomOption && (
            <button
              type="button"
              onClick={() => handleSelect(query.trim())}
              className="w-full text-left px-3 py-2 text-xs font-extrabold text-blue-800 bg-blue-50/90 hover:bg-blue-100 flex items-center gap-1.5 border-b border-blue-200 cursor-pointer transition-colors"
            >
              <PlusCircle className="w-4 h-4 text-blue-600 flex-shrink-0" />
              <span>
                {customLabelPrefix}: <strong className="text-zinc-900 font-black">"{query.trim()}"</strong>
              </span>
            </button>
          )}

          {filteredOptions.length > 0 ? (
            filteredOptions.map((opt, idx) => {
              const isSelected =
                value && value.trim().toLowerCase() === opt.value.trim().toLowerCase();
              return (
                <button
                  type="button"
                  key={`${opt.value}-${idx}`}
                  onClick={() => handleSelect(opt.value, opt)}
                  className={cn(
                    'w-full text-left px-3 py-2 text-xs font-semibold transition-colors flex items-center justify-between cursor-pointer gap-2',
                    isSelected
                      ? 'bg-zinc-900 text-white font-bold'
                      : 'hover:bg-amber-50 text-zinc-800'
                  )}
                >
                  <span className="break-words whitespace-normal leading-normal pr-2 py-0.5 text-left">{opt.label}</span>
                  {opt.code && (
                    <span
                      className={cn(
                        'text-[10px] ml-auto font-mono flex-shrink-0',
                        isSelected ? 'text-amber-300' : 'text-zinc-400'
                      )}
                    >
                      [{opt.code}]
                    </span>
                  )}
                </button>
              );
            })
          ) : (
            <div className="px-3 py-2.5 text-xs text-zinc-500 italic text-center font-medium bg-zinc-50">
              Không tìm thấy danh mục sẵn. Gõ tên để tự động thêm mới.
            </div>
          )}
        </div>
      )}
    </div>
  );
});

interface InboundRowItemProps {
  row: any;
  index: number;
  allCatalogItemOptions: any[];
  warehouses: { name: string }[];
  locations: { name: string }[];
  allCategoryOptions: string[];
  updateInboundRow: (id: string, field: string, value: any, opt?: any) => void;
  removeInboundRow: (id: string) => void;
}

export const InboundRowItem: React.FC<InboundRowItemProps> = React.memo(({
  row,
  index,
  allCatalogItemOptions,
  warehouses,
  locations,
  allCategoryOptions,
  updateInboundRow,
  removeInboundRow
}) => {
  const catOptions = useMemo(() => Array.from(new Set(['Tất cả', ...allCategoryOptions])), [allCategoryOptions]);

  const filteredCatalogOptions = useMemo(() => {
    if (!row.category) {
      return allCatalogItemOptions.map(item => ({
        label: `${item.name} ${item.code ? `[${item.code}]` : ''}`,
        value: item.name,
        code: item.code,
        category: item.category,
        unit: item.unit,
        defaultWarehouse: item.defaultWarehouse,
        defaultLoc: item.defaultLoc
      }));
    }

    const catLower = row.category.trim().toLowerCase();
    if (catLower === 'tất cả' || catLower === 'all' || catLower === '') {
      return allCatalogItemOptions.map(item => ({
        label: `${item.name} ${item.code ? `[${item.code}]` : ''}`,
        value: item.name,
        code: item.code,
        category: item.category,
        unit: item.unit,
        defaultWarehouse: item.defaultWarehouse,
        defaultLoc: item.defaultLoc
      }));
    }

    return allCatalogItemOptions
      .filter(item => !item.category || item.category.trim().toLowerCase() === catLower)
      .map(item => ({
        label: `${item.name} ${item.code ? `[${item.code}]` : ''}`,
        value: item.name,
        code: item.code,
        category: item.category,
        unit: item.unit,
        defaultWarehouse: item.defaultWarehouse,
        defaultLoc: item.defaultLoc
      }));
  }, [allCatalogItemOptions, row.category]);

  const warehouseNames = useMemo(() => warehouses.map(w => w.name), [warehouses]);

  const locationOptions = useMemo(() => {
    const configuredNames = locations.map(loc => loc.name);
    return Array.from(new Set([
      ...configuredNames,
      row.location
    ])).filter(Boolean);
  }, [row.location, locations]);

  return (
    <tr className="hover:bg-zinc-50/80 transition-colors">
      <td className="p-2">
        <SearchableCombobox
          value={row.category || ''}
          onChange={val => updateInboundRow(row.id, 'category', val)}
          options={catOptions}
          placeholder="Nhóm..."
        />
      </td>
      <td className="p-2">
        <SearchableCombobox
          value={row.productName}
          onChange={(val, opt) => updateInboundRow(row.id, 'productName', val, opt)}
          options={filteredCatalogOptions}
          placeholder="Mặt hàng..."
          inputClassName="border-amber-300 focus:border-amber-500 font-bold"
        />
      </td>
      <td className="p-2">
        <SearchableCombobox
          value={row.warehouse || 'Kho C'}
          onChange={val => updateInboundRow(row.id, 'warehouse', val)}
          options={warehouseNames}
          placeholder="Kho"
          inputClassName="font-black text-tmmc-dark"
        />
      </td>
      <td className="p-2">
        <SearchableCombobox
          value={row.location}
          onChange={val => updateInboundRow(row.id, 'location', val)}
          options={locationOptions}
          placeholder="Vị trí"
        />
      </td>
      <td className="p-2">
        <div className="flex items-center justify-center border border-zinc-200 bg-white">
          <button
            type="button"
            onClick={() => updateInboundRow(row.id, 'quantity', Math.max(1, (Number(row.quantity) || 1) - 1))}
            className="px-2 py-1 text-xs font-black hover:bg-zinc-100 cursor-pointer border-r border-zinc-200"
          >
            -
          </button>
          <input
            type="number"
            value={row.quantity}
            onChange={e => updateInboundRow(row.id, 'quantity', Math.max(1, parseInt(e.target.value) || 1))}
            className="w-10 text-center text-xs font-bold focus:outline-none"
          />
          <button
            type="button"
            onClick={() => updateInboundRow(row.id, 'quantity', (Number(row.quantity) || 1) + 1)}
            className="px-2 py-1 text-xs font-black hover:bg-zinc-100 cursor-pointer border-l border-zinc-200"
          >
            +
          </button>
        </div>
      </td>
      <td className="p-2 min-w-[130px]">
        <input
          type="text"
          value={row.batchCode}
          onChange={e => updateInboundRow(row.id, 'batchCode', e.target.value)}
          placeholder="Nhập mã lô..."
          className="w-full bg-white border border-zinc-200 px-2 py-1.5 text-xs font-mono font-bold focus:outline-none focus:ring-1 focus:ring-tmmc-light rounded-none text-zinc-900"
        />
      </td>
      <td className="p-2">
        <input
          type="datetime-local"
          value={row.importDate ? row.importDate.slice(0, 19) : ''}
          onChange={e => updateInboundRow(row.id, 'importDate', e.target.value)}
          className="w-full bg-white border border-zinc-200 px-1.5 py-1 text-xs font-semibold focus:outline-none rounded-none"
        />
      </td>
      <td className="p-2">
        <div className="space-y-1">
          <input
            type="date"
            disabled={row.noExpiry}
            value={row.expiryDate}
            onChange={e => updateInboundRow(row.id, 'expiryDate', e.target.value)}
            className="w-full bg-white border border-zinc-200 px-1.5 py-1 text-xs font-semibold focus:outline-none disabled:bg-zinc-100 disabled:text-zinc-400 rounded-none"
          />
          <label className="flex items-center gap-1.5 text-[10px] text-zinc-600 font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={row.noExpiry}
              onChange={e => updateInboundRow(row.id, 'noExpiry', e.target.checked)}
              className="rounded-none text-tmmc-dark focus:ring-0"
            />
            Không có HSD
          </label>
        </div>
      </td>
      <td className="p-2">
        <input
          type="text"
          value={row.notes}
          onChange={e => updateInboundRow(row.id, 'notes', e.target.value)}
          placeholder="Ghi chú"
          className="w-full bg-white border border-zinc-200 px-2 py-1.5 text-xs focus:outline-none rounded-none"
        />
      </td>
      <td className="p-2 text-center">
        <button
          type="button"
          onClick={() => removeInboundRow(row.id)}
          className="p-1 text-rose-600 hover:bg-rose-50 border border-rose-200 transition-colors cursor-pointer rounded-none"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </td>
    </tr>
  );
});

interface OutboundRowItemProps {
  row: any;
  index: number;
  allCatalogItemOptions: any[];
  warehouses: { name: string }[];
  locations: { name: string }[];
  allCategoryOptions: string[];
  exportReasons: string[];
  getAvailableBatches: (nameOrCode: string, warehouse: string) => any[];
  updateOutboundRow: (id: string, field: string, value: any, opt?: any) => void;
  removeOutboundRow: (id: string) => void;
  handleFileUpload: (e: React.ChangeEvent<HTMLInputElement>, callback: (fileData: { url: string; name: string }) => void) => void;
  setViewingDoc: (doc: { url: string; name: string; code?: string } | null) => void;
}

export const OutboundRowItem: React.FC<OutboundRowItemProps> = React.memo(({
  row,
  index,
  allCatalogItemOptions,
  warehouses,
  locations,
  allCategoryOptions,
  exportReasons,
  getAvailableBatches,
  updateOutboundRow,
  removeOutboundRow,
  handleFileUpload,
  setViewingDoc
}) => {
  const catOptions = useMemo(() => {
    if (row.warehouse && row.warehouse !== 'all') {
      const whCatItems = allCatalogItemOptions.filter(i => (i.defaultWarehouse || 'Kho A').toLowerCase().trim() === row.warehouse.toLowerCase().trim());
      const whCats = Array.from(new Set(whCatItems.map(i => (i.category || 'TỔNG HỢP').trim()))).filter(Boolean);
      if (whCats.length > 0) {
        return Array.from(new Set(['Tất cả', ...whCats]));
      }
    }
    return Array.from(new Set(['Tất cả', ...allCategoryOptions]));
  }, [row.warehouse, allCatalogItemOptions, allCategoryOptions]);

  const filteredCatalogOptions = useMemo(() => {
    if (!row.category) {
      return allCatalogItemOptions.map(item => ({
        label: `${item.name} ${item.code ? `[${item.code}]` : ''}`,
        value: item.name,
        code: item.code,
        category: item.category,
        unit: item.unit,
        defaultWarehouse: item.defaultWarehouse,
        defaultLoc: item.defaultLoc
      }));
    }

    const catLower = row.category.trim().toLowerCase();
    if (catLower === 'tất cả' || catLower === 'all' || catLower === '') {
      return allCatalogItemOptions.map(item => ({
        label: `${item.name} ${item.code ? `[${item.code}]` : ''}`,
        value: item.name,
        code: item.code,
        category: item.category,
        unit: item.unit,
        defaultWarehouse: item.defaultWarehouse,
        defaultLoc: item.defaultLoc
      }));
    }

    return allCatalogItemOptions
      .filter(item => !item.category || item.category.trim().toLowerCase() === catLower)
      .map(item => ({
        label: `${item.name} ${item.code ? `[${item.code}]` : ''}`,
        value: item.name,
        code: item.code,
        category: item.category,
        unit: item.unit,
        defaultWarehouse: item.defaultWarehouse,
        defaultLoc: item.defaultLoc
      }));
  }, [allCatalogItemOptions, row.category]);

  const warehouseNames = useMemo(() => warehouses.map(w => w.name), [warehouses]);

  const locationOptions = useMemo(() => {
    const configuredNames = locations.map(loc => loc.name);
    return Array.from(new Set([
      ...configuredNames,
      row.location
    ])).filter(Boolean);
  }, [row.location, locations]);

  const availableBatches = useMemo(() => {
    if (!row.productName && !row.itemCode) return [];
    return getAvailableBatches(row.productName || row.itemCode, row.warehouse);
  }, [getAvailableBatches, row.productName, row.itemCode, row.warehouse]);

  const batchOptions = useMemo(() => {
    return availableBatches.map(b => ({
      label: b.label,
      value: b.batchCode,
      expiryDate: b.expiryDate,
      stock: b.stock
    }));
  }, [availableBatches]);

  const selectedBatchObj = useMemo(() => {
    if (!row.batchCode) return null;
    return availableBatches.find(b => b.batchCode.toLowerCase().trim() === (row.batchCode || '').toLowerCase().trim());
  }, [availableBatches, row.batchCode]);

  const isOverStock = selectedBatchObj ? (Number(row.quantity) || 0) > selectedBatchObj.stock : false;

  return (
    <tr className="hover:bg-zinc-50 transition-colors">
      <td className="p-2">
        <SearchableCombobox
          value={row.warehouse}
          onChange={val => updateOutboundRow(row.id, 'warehouse', val)}
          options={warehouseNames}
          placeholder="Kho"
          inputClassName="font-bold"
        />
      </td>
      <td className="p-2">
        <SearchableCombobox
          value={row.location}
          onChange={val => updateOutboundRow(row.id, 'location', val)}
          options={locationOptions}
          placeholder="Vị trí"
        />
      </td>
      <td className="p-2">
        <SearchableCombobox
          value={row.category}
          onChange={val => updateOutboundRow(row.id, 'category', val)}
          options={catOptions}
          placeholder="Nhóm..."
        />
      </td>
      <td className="p-2">
        <SearchableCombobox
          value={row.productName}
          onChange={(val, opt) => updateOutboundRow(row.id, 'productName', val, opt)}
          options={filteredCatalogOptions}
          placeholder="Mặt hàng..."
          inputClassName="border-amber-300 focus:border-amber-500 font-bold text-zinc-900"
        />
      </td>
      <td className="p-2 min-w-[160px]">
        <div className="space-y-1">
          <SearchableCombobox
            value={row.batchCode}
            onChange={(val, opt) => updateOutboundRow(row.id, 'batchCode', val, opt)}
            options={batchOptions}
            placeholder="Chọn lô (FEFO)"
            allowCustom={true}
            inputClassName="font-mono font-bold text-amber-900 border-amber-300"
          />
          {selectedBatchObj && (
            <div className={`text-[10px] font-bold px-1.5 py-0.5 rounded-none flex items-center justify-between ${isOverStock ? 'bg-rose-100 text-rose-800 border border-rose-300' : 'bg-emerald-50 text-emerald-800 border border-emerald-200'}`}>
              <span>Tồn lô: {selectedBatchObj.stock}</span>
              {isOverStock && <span className="text-[9px] uppercase font-black text-rose-700">Cảnh báo: Thiếu tồn</span>}
            </div>
          )}
        </div>
      </td>
      <td className="p-2">
        <input
          type="date"
          value={row.expiryDate}
          onChange={e => updateOutboundRow(row.id, 'expiryDate', e.target.value)}
          className="w-full bg-white border border-zinc-200 px-2 py-1 text-xs focus:outline-none rounded-none"
        />
      </td>
      <td className="p-2">
        <div className="flex items-center justify-center border border-zinc-200 bg-white">
          <button
            type="button"
            onClick={() => updateOutboundRow(row.id, 'quantity', Math.max(1, (Number(row.quantity) || 1) - 1))}
            className="px-2 py-1 text-xs font-black hover:bg-zinc-100 cursor-pointer border-r border-zinc-200"
          >
            -
          </button>
          <input
            type="number"
            value={row.quantity}
            onChange={e => updateOutboundRow(row.id, 'quantity', Math.max(1, parseInt(e.target.value) || 1))}
            className="w-10 text-center text-xs font-bold focus:outline-none"
          />
          <button
            type="button"
            onClick={() => updateOutboundRow(row.id, 'quantity', (Number(row.quantity) || 1) + 1)}
            className="px-2 py-1 text-xs font-black hover:bg-zinc-100 cursor-pointer border-l border-zinc-200"
          >
            +
          </button>
        </div>
      </td>
      <td className="p-2">
        <select
          value={row.reason}
          onChange={e => updateOutboundRow(row.id, 'reason', e.target.value)}
          className="w-full bg-white border border-zinc-200 px-2 py-1.5 text-xs font-semibold focus:outline-none rounded-none"
        >
          {exportReasons.map(r => (
            <option key={r} value={r}>{r}</option>
          ))}
        </select>
      </td>
      <td className="p-2">
        <input
          type="text"
          value={row.notes}
          onChange={e => updateOutboundRow(row.id, 'notes', e.target.value)}
          placeholder="Ghi chú"
          className="w-full bg-white border border-zinc-200 px-2 py-1.5 text-xs focus:outline-none rounded-none"
        />
      </td>
      <td className="p-2 min-w-[130px]">
        {row.proofImageUrl ? (
          <div className="flex items-center justify-between gap-1 bg-amber-50 border border-amber-300 px-2 py-1 text-[11px] font-bold text-amber-900">
            <div className="flex items-center gap-1.5 truncate">
              <Camera className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              <span className="truncate max-w-[70px]">{row.proofImageName || 'Ảnh MC'}</span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setViewingDoc({ url: row.proofImageUrl, name: row.proofImageName || 'Minh chứng xuất kho', code: row.productName || row.itemCode })}
                className="text-amber-700 hover:text-amber-900 p-0.5 cursor-pointer"
                title="Xem ảnh minh chứng"
              >
                <Eye className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  updateOutboundRow(row.id, 'proofImageUrl', '');
                  updateOutboundRow(row.id, 'proofImageName', '');
                }}
                className="text-rose-500 hover:text-rose-700 p-0.5 cursor-pointer"
                title="Xóa minh chứng"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <label className="cursor-pointer inline-flex items-center justify-center gap-1 w-full bg-white hover:bg-amber-100 border border-amber-300 text-amber-900 font-bold text-[11px] px-2 py-1.5 transition-colors">
            <Camera className="w-3.5 h-3.5 text-amber-700 shrink-0" />
            <span>+ Ảnh MC</span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => handleFileUpload(e, (data) => {
                updateOutboundRow(row.id, 'proofImageUrl', data.url);
                updateOutboundRow(row.id, 'proofImageName', data.name);
              })}
              className="hidden"
            />
          </label>
        )}
      </td>
      <td className="p-2 text-center">
        <button
          type="button"
          onClick={() => removeOutboundRow(row.id)}
          className="p-1 text-rose-600 hover:bg-rose-50 border border-rose-200 transition-colors cursor-pointer rounded-none"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </td>
    </tr>
  );
});

export const NPPManagement: React.FC<NPPManagementProps> = ({ currentUser }) => {
  const { profile, hasPermission } = useDatabase();
  const userProfile = profile || currentUser;
  const isAdmin = isSuperAdmin(userProfile) || hasRole(userProfile, 'owner');

  const canViewInbound = isAdmin || hasPermission('fmcg_inbound_view');
  const canEditInbound = isAdmin || hasPermission('fmcg_inbound_edit');
  const canDeleteInbound = isAdmin || hasPermission('fmcg_inbound_delete');

  const canViewOutbound = isAdmin || hasPermission('fmcg_outbound_view');
  const canEditOutbound = isAdmin || hasPermission('fmcg_outbound_edit');
  const canDeleteOutbound = isAdmin || hasPermission('fmcg_outbound_delete');

  const canViewLogs = isAdmin || hasPermission('fmcg_logs_view');
  const canDeleteLogs = isAdmin || hasPermission('fmcg_logs_delete');

  const canViewReports = isAdmin || hasPermission('fmcg_reports_view');
  const canEditReports = isAdmin || hasPermission('fmcg_reports_edit');

  const canViewAnalytics = isAdmin || hasPermission('fmcg_analytics_view');

  const canViewConfig = isAdmin || hasPermission('fmcg_config_view');
  const canEditConfig = isAdmin || hasPermission('fmcg_config_edit');
  const canDeleteConfig = isAdmin || hasPermission('fmcg_config_delete');

  const canViewCatalog = isAdmin || hasPermission('fmcg_catalog_view');
  const canEditCatalog = isAdmin || hasPermission('fmcg_catalog_edit');
  const canDeleteCatalog = isAdmin || hasPermission('fmcg_catalog_delete');

  const canViewDashboard = isAdmin || canViewReports || canViewInbound || canViewOutbound;

  const [activeSubTab, setActiveSubTab] = useState<
    'dashboard' | 'inbound' | 'outbound' | 'logs' | 'reports' | 'analytics' | 'config'
  >('dashboard');

  const [configSubTab, setConfigSubTab] = useState<'import' | 'general'>('general');
  const [importTarget, setImportTarget] = useState<'products' | 'categories' | 'locations' | 'inbound' | 'outbound'>('products');

  // DASHBOARD FILTERS STATE
  const [dashWarehouse, setDashWarehouse] = useState<string>('all');
  const [dashTimeRange, setDashTimeRange] = useState<string>('Tháng này');
  const [dashSearch, setDashSearch] = useState<string>('');

  useEffect(() => {
    const availableTabs: string[] = [];
    if (canViewDashboard) availableTabs.push('dashboard');
    if (canViewInbound) availableTabs.push('inbound');
    if (canViewOutbound) availableTabs.push('outbound');
    if (canViewLogs) availableTabs.push('logs');
    if (canViewReports) availableTabs.push('reports');
    if (canViewAnalytics) availableTabs.push('analytics');
    if (canViewConfig) availableTabs.push('config');

    if (availableTabs.length > 0 && !availableTabs.includes(activeSubTab)) {
      setActiveSubTab(availableTabs[0] as any);
    }
  }, [activeSubTab, canViewDashboard, canViewInbound, canViewOutbound, canViewLogs, canViewReports, canViewAnalytics, canViewConfig]);

  // Firestore & Data State (100% Database Cloud)
  const [products, setProducts] = useState<NPPProduct[]>([]);
  const [transactions, setTransactions] = useState<NPPTransaction[]>([]);

  const [warehouses, setWarehouses] = useState<NPPWarehouseConfig[]>([
    { id: 'w1', name: 'Kho A', code: 'Kho A' },
    { id: 'w2', name: 'Kho B', code: 'Kho B' },
    { id: 'w3', name: 'Kho C', code: 'Kho C' }
  ]);
  const [locations, setLocations] = useState<NPPLocationConfig[]>([
    { id: 'l1', name: 'CONT MÁT' },
    { id: 'l2', name: 'Bột Mì Room' },
    { id: 'l3', name: 'Chunky Room' },
    { id: 'l4', name: 'Syrup Room' },
    { id: 'l5', name: 'Trân Châu Room' },
    { id: 'l6', name: 'Kho A' },
    { id: 'l7', name: 'Kho B' },
    { id: 'l8', name: 'Trân Châu Khô Room' }
  ]);

  const [exportReasons, setExportReasons] = useState<string[]>([
    'Xuất Online',
    'Xuất Bán lẻ',
    'Xuất Hủy Hàng',
    'Xuất Hư Hỏng',
    'Xuất DATA số liệu'
  ]);

  const [returnReasons, setReturnReasons] = useState<string[]>([
    'Đặt hàng nhầm',
    'Hư hỏng',
    'Trùng Bill'
  ]);

  // FMCG Daily Grouped Transactions States
  const [fmcgDashStartDate, setFmcgDashStartDate] = useState<string>('2026-01-01');
  const [fmcgDashEndDate, setFmcgDashEndDate] = useState<string>('2026-12-31');
  const [fmcgDetailsModalOpen, setFmcgDetailsModalOpen] = useState<boolean>(false);
  const [fmcgSelectedKeys, setFmcgSelectedKeys] = useState<Record<string, boolean>>({});
  const [fmcgDetailSearch, setFmcgDetailSearch] = useState<string>('');

  const fmcgGroupedData = useMemo(() => {
    const groups: Record<string, {
      key: string;
      date: string;
      itemCode: string;
      itemName: string;
      unit: string;
      inboundQty: number;
      outboundQty: number;
    }> = {};

    transactions.forEach(t => {
      if (!t.timestamp) return;
      let dateStr = '';
      try {
        dateStr = format(new Date(t.timestamp), 'yyyy-MM-dd');
      } catch (err) {
        dateStr = t.timestamp.substring(0, 10);
      }

      if (dateStr < fmcgDashStartDate || dateStr > fmcgDashEndDate) {
        return;
      }

      if (t.type !== 'inbound' && t.type !== 'outbound') {
        return;
      }

      const itemCode = t.itemCode || 'N/A';
      const itemName = t.itemName || 'Sản phẩm không tên';
      const unit = t.unit || 'đơn vị';
      const key = `${itemCode}_${dateStr}`;

      if (!groups[key]) {
        groups[key] = {
          key,
          date: dateStr,
          itemCode,
          itemName,
          unit,
          inboundQty: 0,
          outboundQty: 0,
        };
      }

      if (t.type === 'inbound') {
        groups[key].inboundQty += Number(t.quantity) || 0;
      } else if (t.type === 'outbound') {
        groups[key].outboundQty += Number(t.quantity) || 0;
      }
    });

    return Object.values(groups).sort((a, b) => {
      if (a.date !== b.date) {
        return b.date.localeCompare(a.date);
      }
      return a.itemCode.localeCompare(b.itemCode);
    });
  }, [transactions, fmcgDashStartDate, fmcgDashEndDate]);

  // Actions for FMCG report
  const handlePrintFMCGReport = () => {
    const selectedRows = fmcgGroupedData.filter(row => fmcgSelectedKeys[row.key]);
    if (selectedRows.length === 0) {
      alert('Vui lòng chọn ít nhất một hàng hóa từ danh sách để in báo cáo.');
      return;
    }

    const dateStr = format(new Date(), 'dd/MM/yyyy HH:mm:ss');
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('Trình duyệt đã chặn cửa sổ bật lên (popup). Vui lòng cho phép mở popup để thực hiện In Báo Cáo.');
      return;
    }

    const rowsHtml = selectedRows.map((row, idx) => {
      let formattedDate = row.date;
      try {
        formattedDate = format(new Date(row.date), 'dd/MM/yyyy');
      } catch (e) {}

      return `
      <tr>
        <td style="text-align:center;">${idx + 1}</td>
        <td style="text-align:center; font-family:monospace; font-weight:bold;">${formattedDate}</td>
        <td style="font-weight:bold; font-family:monospace; color:#dc2626;">${row.itemCode}</td>
        <td style="font-weight:bold; color:#0f172a;">${row.itemName}</td>
        <td style="text-align:center;">${row.unit}</td>
        <td style="text-align:right; color:#0284c7; font-weight:bold;">${row.inboundQty.toLocaleString('vi-VN')}</td>
        <td style="text-align:right; color:#9333ea; font-weight:bold;">${row.outboundQty.toLocaleString('vi-VN')}</td>
      </tr>
      `;
    }).join('');

    const totalInbound = selectedRows.reduce((sum, r) => sum + r.inboundQty, 0);
    const totalOutbound = selectedRows.reduce((sum, r) => sum + r.outboundQty, 0);

    const fromDateFormatted = fmcgDashStartDate ? format(new Date(fmcgDashStartDate), 'dd/MM/yyyy') : '';
    const toDateFormatted = fmcgDashEndDate ? format(new Date(fmcgDashEndDate), 'dd/MM/yyyy') : '';

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <title>Biên Bản Tổng Hợp Nhập Xuất FMCG - ${dateStr}</title>
        <style>
          body { font-family: 'Segoe UI', Arial, sans-serif; margin: 20px; font-size: 11px; color: #111; line-height: 1.4; }
          .header-container { display: flex; justify-content: space-between; margin-bottom: 25px; border-bottom: 1.5px solid #000; padding-bottom: 10px; }
          .left-header { display: flex; gap: 10px; align-items: center; width: 50%; }
          .logo-img { height: 45px; object-fit: contain; }
          .hospital-name { font-size: 10px; font-weight: bold; text-transform: uppercase; color: #1e3a8a; }
          .hospital-sub { font-size: 8px; color: #475569; margin-top: 2px; }
          .right-header { text-align: center; width: 45%; }
          .national-title { font-size: 9px; font-weight: bold; text-transform: uppercase; margin: 0; }
          .national-sub { font-size: 8px; font-weight: bold; margin: 2px 0 0 0; }
          .national-divider { width: 80px; height: 1px; background-color: #000; margin: 4px auto 0 auto; }
          
          .document-title { text-align: center; margin-bottom: 20px; }
          .document-title h2 { margin: 0; font-size: 15px; font-weight: 800; text-transform: uppercase; color: #0f172a; letter-spacing: 0.5px; }
          .document-title p { margin: 6px 0 0 0; font-size: 11px; color: #334155; font-style: italic; font-weight: 600; }
          
          .meta-info { margin-bottom: 15px; display: grid; grid-template-columns: 1fr 1fr; gap: 10px; font-size: 11px; background: #f8fafc; padding: 10px; border: 1px solid #e2e8f0; }
          .meta-info div { margin-bottom: 2px; }
          
          table { width: 100%; border-collapse: collapse; margin-top: 10px; }
          th, td { border: 1px solid #94a3b8; padding: 6px 8px; font-size: 10px; }
          th { background-color: #1e293b; color: #ffffff; font-weight: bold; text-transform: uppercase; font-size: 9px; letter-spacing: 0.3px; }
          tr:nth-child(even) { background-color: #f8fafc; }
          .total-row { background-color: #f1f5f9; font-weight: bold; }
          
          .signatures { margin-top: 40px; display: flex; justify-content: space-between; text-align: center; page-break-inside: avoid; }
          .sig-box { width: 30%; font-weight: bold; font-size: 11px; display: flex; flex-direction: column; justify-content: space-between; }
          .sig-title { margin-bottom: 5px; text-transform: uppercase; font-size: 10px; }
          .sig-space { height: 65px; }
          .sig-note { font-weight: normal; font-size: 9px; color: #64748b; font-style: italic; }
          
          @media print {
            @page { size: A4 portrait; margin: 12mm; }
            body { margin: 0; }
          }
        </style>
      </head>
      <body>
        <div class="header-container">
          <div class="left-header">
            <img src="${LOGO_BASE64}" alt="Logo Tâm Trí" class="logo-img" onerror="this.style.display='none'" />
            <div>
              <div class="hospital-name">BỆNH VIỆN ĐA KHOA TÂM TRÍ SÀI GÒN</div>
              <div class="hospital-sub">Địa chỉ: 171/3 Trường Chinh, P. Tân Thới Nhất, Quận 12, TP. Hồ Chí Minh</div>
              <div class="hospital-sub">Phòng Vật tư - Phân hệ Quản lý Vật tư FMCG</div>
            </div>
          </div>
          <div class="right-header">
            <div class="national-title">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
            <div class="national-sub">Độc lập - Tự do - Hạnh phúc</div>
            <div class="national-divider"></div>
          </div>
        </div>

        <div class="document-title">
          <h2>BIÊN BẢN TỔNG HỢP NHẬP - XUẤT FMCG</h2>
          <p>Thời gian báo cáo: Từ ngày ${fromDateFormatted} đến ngày ${toDateFormatted}</p>
        </div>

        <div class="meta-info">
          <div><strong>Đơn vị lập biểu:</strong> Báo Cáo Tổng Hợp TMMC</div>
          <div><strong>Thời gian xuất bản:</strong> ${dateStr}</div>
          <div><strong>Tổng số dòng mặt hàng chọn:</strong> ${selectedRows.length} mặt hàng</div>
          <div><strong>Trạng thái dữ liệu:</strong> Đã kiểm duyệt và tổng hợp ngày</div>
        </div>

        <table>
          <thead>
            <tr>
              <th style="width: 5%;">STT</th>
              <th style="width: 15%;">Ngày phát sinh</th>
              <th style="width: 15%;">Mã hàng hóa</th>
              <th>Tên hàng hóa / Quy cách</th>
              <th style="width: 10%;">ĐVT</th>
              <th style="width: 15%; text-align:right;">Tổng nhập ngày</th>
              <th style="width: 15%; text-align:right;">Tổng xuất ngày</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
            <tr class="total-row">
              <td colspan="5" style="text-align:right; font-weight:bold; color:#0f172a;">TỔNG CỘNG:</td>
              <td style="text-align:right; color:#0284c7; font-size:11px;">${totalInbound.toLocaleString('vi-VN')}</td>
              <td style="text-align:right; color:#9333ea; font-size:11px;">${totalOutbound.toLocaleString('vi-VN')}</td>
            </tr>
          </tbody>
        </table>

        <div class="signatures">
          <div class="sig-box">
            <div class="sig-title">Người lập biên bản</div>
            <div class="sig-space"></div>
            <div>${currentUser?.displayName || 'Nhân viên quản lý'}</div>
            <div class="sig-note">(Ký & ghi rõ họ tên)</div>
          </div>
          <div class="sig-box">
            <div class="sig-title">Kế toán kho vật tư</div>
            <div class="sig-space"></div>
            <div style="color:#cbd5e1;">......................................</div>
            <div class="sig-note">(Ký & ghi rõ họ tên)</div>
          </div>
          <div class="sig-box">
            <div class="sig-title">Trưởng khoa / Giám đốc</div>
            <div class="sig-space"></div>
            <div style="color:#cbd5e1;">......................................</div>
            <div class="sig-note">(Ký, đóng dấu & ghi rõ họ tên)</div>
          </div>
        </div>

        <script>
          window.onload = function() {
            window.print();
          }
        </script>
      </body>
      </html>
    `;

    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
  };

  const handleExportFMCGExcel = () => {
    const selectedRows = fmcgGroupedData.filter(row => fmcgSelectedKeys[row.key]);
    const rowsToExport = selectedRows.length > 0 ? selectedRows : fmcgGroupedData;

    if (rowsToExport.length === 0) {
      alert('Không có dữ liệu hàng hóa nào để xuất Excel.');
      return;
    }

    const fromDateFormatted = fmcgDashStartDate ? format(new Date(fmcgDashStartDate), 'dd/MM/yyyy') : '';
    const toDateFormatted = fmcgDashEndDate ? format(new Date(fmcgDashEndDate), 'dd/MM/yyyy') : '';

    const excelRows = [
      ['BỆNH VIỆN ĐA KHOA TÂM TRÍ SÀI GÒN'],
      ['Địa chỉ: 171/3 Trường Chinh, P. Tân Thới Nhất, Quận 12, TP. Hồ Chí Minh'],
      ['Phòng Vật tư - Phân hệ Quản lý Vật tư FMCG'],
      [],
      ['BÁO CÁO TỔNG HỢP NHẬP XUẤT FMCG THEO HÀNG HÓA'],
      [`Khoảng thời gian: Từ ngày ${fromDateFormatted} đến ngày ${toDateFormatted}`],
      [],
      ['STT', 'Ngày phát sinh', 'Mã hàng hóa', 'Tên hàng hóa / Quy cách', 'Đơn vị tính', 'Tổng nhập trong ngày', 'Tổng xuất trong ngày'],
    ];

    rowsToExport.forEach((row, idx) => {
      let formattedDate = row.date;
      try {
        formattedDate = format(new Date(row.date), 'dd/MM/yyyy');
      } catch (e) {}

      excelRows.push([
        (idx + 1).toString(),
        formattedDate,
        row.itemCode,
        row.itemName,
        row.unit,
        row.inboundQty.toString(),
        row.outboundQty.toString()
      ]);
    });

    const totalInbound = rowsToExport.reduce((sum, r) => sum + r.inboundQty, 0);
    const totalOutbound = rowsToExport.reduce((sum, r) => sum + r.outboundQty, 0);
    excelRows.push([
      'Tổng cộng',
      '',
      '',
      '',
      '',
      totalInbound.toString(),
      totalOutbound.toString()
    ]);

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(excelRows);

    const wscols = [
      { wch: 8 },  // STT
      { wch: 15 }, // Ngày phát sinh
      { wch: 15 }, // Mã hàng hóa
      { wch: 35 }, // Tên hàng hóa
      { wch: 12 }, // ĐVT
      { wch: 22 }, // Tổng nhập
      { wch: 22 }, // Tổng xuất
    ];
    ws['!cols'] = wscols;

    XLSX.utils.book_append_sheet(wb, ws, 'Báo cáo FMCG');

    const fileDateStr = format(new Date(), 'yyyyMMdd_HHmm');
    XLSX.writeFile(wb, `BaoCao_TongHop_NhapXuat_FMCG_${fileDateStr}.xlsx`);
  };

  const [categories, setCategories] = useState<string[]>([]);

  const isInitialConfigLoadRef = useRef(true);

  // Auto-sync configuration state changes back to Firestore
  useEffect(() => {
    if (isInitialConfigLoadRef.current) return;

    const syncConfig = async () => {
      try {
        await setDoc(doc(db, 'npp_settings', 'global_config'), {
          categories,
          warehouses,
          locations,
          exportReasons,
          returnReasons,
          updatedAt: Date.now()
        });
      } catch (e) {
        console.error('Error auto-syncing config to Firestore:', e);
      }
    };

    const timer = setTimeout(syncConfig, 500);
    return () => clearTimeout(timer);
  }, [categories, warehouses, locations, exportReasons, returnReasons]);

  // Master Catalog State (Tab 7 - Danh Mục Hàng Hóa)
  const [catalogItems, setCatalogItems] = useState<NPPCatalogItem[]>([]);

  // Dynamic Item Stock Map for live calculation and low stock alerts
  const itemStockMap = useMemo(() => {
    const map: Record<string, number> = {};
    const trackedKeys = new Set<string>();

    // 1. From products list (already includes openingStock + inboundTotal - outboundTotal)
    products.forEach(p => {
      const nameKey = (p.name || '').trim().toLowerCase();
      const codeKey = (p.code || '').trim().toLowerCase();
      if (nameKey) {
        map[nameKey] = (map[nameKey] || 0) + (Number(p.currentStock) || 0);
        trackedKeys.add(nameKey);
      }
      if (codeKey) {
        trackedKeys.add(codeKey);
      }
    });

    // 2. Add transactions ONLY for products that do not exist in products list
    transactions.forEach(t => {
      const nameKey = (t.itemName || '').trim().toLowerCase();
      const codeKey = (t.itemCode || '').trim().toLowerCase();
      const fullNameKey = (t.itemCodeName || '').trim().toLowerCase();

      const isTracked = (nameKey && trackedKeys.has(nameKey)) || (codeKey && trackedKeys.has(codeKey));
      if (!isTracked) {
        const keyToUse = nameKey || fullNameKey;
        if (keyToUse) {
          const qty = Number(t.quantity) || 0;
          const typeLower = (t.type || '').toLowerCase();
          if (typeLower === 'inbound' || typeLower === 'return') {
            map[keyToUse] = (map[keyToUse] || 0) + qty;
          } else if (typeLower === 'outbound' || typeLower === 'damaged') {
            map[keyToUse] = (map[keyToUse] || 0) - qty;
          }
        }
      }
    });

    return map;
  }, [products, transactions]);

  // Track notified low stock items to avoid repetitive notifications in same session
  const notifiedLowStockRef = useRef<Set<string>>(new Set());
  const auditLogImportFileRef = useRef<HTMLInputElement>(null);

  // AUTOMATIC LOW STOCK NOTIFICATIONS TRIGGER (Optimized non-blocking)
  useEffect(() => {
    if (!catalogItems || catalogItems.length === 0) return;

    for (const item of catalogItems) {
      const threshold = item.minStockThreshold !== undefined ? Number(item.minStockThreshold) : 10;
      const nameKey = (item.name || '').trim().toLowerCase();
      const actualStock = itemStockMap[nameKey] ?? 0;

      if (threshold > 0 && actualStock < threshold) {
        const notifKey = `${item.id || item.code}_${actualStock}_${threshold}`;
        if (!notifiedLowStockRef.current.has(notifKey)) {
          notifiedLowStockRef.current.add(notifKey);

          const targetUserId = currentUser?.uid || 'all';
          createNotification({
            userId: targetUserId,
            title: `🚨 Cảnh báo tồn kho tối thiểu: ${item.name}`,
            message: `Mặt hàng "${item.name}" [Mã: ${item.code}] hiện chỉ còn ${actualStock} ${item.unit} (dưới ngưỡng định mức tối thiểu ${threshold} ${item.unit}). Vui lòng lên kế hoạch nhập bổ sung!`,
            type: 'system',
            relatedId: item.id
          }).catch(err => console.error("Lỗi khi tạo thông báo cảnh báo tồn kho:", err));
        }
      }
    }
  }, [catalogItems, itemStockMap, currentUser]);

  // AUDIT LOG (NHẬT KÝ BIẾN ĐỘNG KHO TỪNG MẶT HÀNG) STATES
  const [auditLogModalItem, setAuditLogModalItem] = useState<NPPCatalogItem | NPPProduct | null>(null);
  const [isAuditLogModalOpen, setIsAuditLogModalOpen] = useState<boolean>(false);
  const [selectedAuditItemCode, setSelectedAuditItemCode] = useState<string>('all');
  const [auditFilterType, setAuditFilterType] = useState<string>('all');
  const [auditSearchText, setAuditSearchText] = useState<string>('');
  const [auditStartDate, setAuditStartDate] = useState<string>('');
  const [auditEndDate, setAuditEndDate] = useState<string>('');
  const [auditWarehouse, setAuditWarehouse] = useState<string>('all');
  const [auditSortField, setAuditSortField] = useState<string>('timestamp');
  const [auditSortOrder, setAuditSortOrder] = useState<'asc' | 'desc'>('desc');

  const handleOpenAuditLogForItem = (item: NPPCatalogItem | NPPProduct) => {
    setAuditLogModalItem(item);
    setAuditSearchText('');
    setAuditFilterType('all');
    setAuditStartDate('');
    setAuditEndDate('');
    setAuditSortField('timestamp');
    setAuditSortOrder('desc');
    setIsAuditLogModalOpen(true);
  };

  // Helper function to calculate chronological running balance for a given item or item search query
  const getItemAuditTrail = useCallback((
    itemQuery: string,
    filterType = 'all',
    startDate = '',
    endDate = '',
    searchTx = '',
    warehouseFilter = 'all',
    sortField = 'timestamp',
    sortOrder: 'asc' | 'desc' = 'desc'
  ) => {
    if (!transactions || transactions.length === 0) return [];

    let filtered = transactions;

    // Item filter
    if (itemQuery && itemQuery !== 'all') {
      const queryLower = itemQuery.trim().toLowerCase();
      filtered = filtered.filter(t => {
        const itemStr = (t.itemCodeName || '').toLowerCase();
        const code = (t.itemCode || '').toLowerCase();
        const name = (t.itemName || '').toLowerCase();
        return itemStr.includes(queryLower) || code.includes(queryLower) || name.includes(queryLower);
      });
    }

    // Type filter
    if (filterType !== 'all') {
      filtered = filtered.filter(t => t.type === filterType);
    }

    // Warehouse filter
    if (warehouseFilter !== 'all') {
      filtered = filtered.filter(t => t.warehouse === warehouseFilter);
    }

    // Date range filter
    if (startDate) {
      filtered = filtered.filter(t => (t.timestamp || '').slice(0, 10) >= startDate);
    }
    if (endDate) {
      filtered = filtered.filter(t => (t.timestamp || '').slice(0, 10) <= endDate);
    }

    // Text search filter
    if (searchTx.trim()) {
      const st = searchTx.trim().toLowerCase();
      filtered = filtered.filter(t =>
        (t.code || '').toLowerCase().includes(st) ||
        (t.itemCodeName || '').toLowerCase().includes(st) ||
        (t.notes || '').toLowerCase().includes(st) ||
        (t.reason || '').toLowerCase().includes(st) ||
        (t.batchCode || '').toLowerCase().includes(st) ||
        (t.createdBy || t.performedBy || '').toLowerCase().includes(st)
      );
    }

    // Sort ascending by timestamp to calculate running stock chronologically
    const sortedAsc = [...filtered].sort((a, b) => (a.timestamp || '').localeCompare(b.timestamp || ''));

    let running = 0;
    const trail = sortedAsc.map(t => {
      const qty = Number(t.quantity) || 0;
      let change = 0;
      if (t.type === 'inbound' || t.type === 'return') {
        change = qty;
      } else {
        change = -qty;
      }
      running += change;

      const performer = t.createdBy || t.performedBy || 'Nguyễn Đình Trí (NPP)';

      return {
        ...t,
        change,
        runningStockAfter: running,
        performer
      };
    });

    // Sort calculated trail by sortField and sortOrder (default: newest first / desc)
    return trail.sort((a, b) => {
      let valA: any = a[sortField as keyof typeof a];
      let valB: any = b[sortField as keyof typeof b];

      if (sortField === 'timestamp') {
        valA = a.timestamp || '';
        valB = b.timestamp || '';
      } else if (sortField === 'code') {
        valA = a.code || '';
        valB = b.code || '';
      } else if (sortField === 'itemName') {
        valA = a.itemCodeName || a.itemName || '';
        valB = b.itemCodeName || b.itemName || '';
      } else if (sortField === 'quantity') {
        valA = Math.abs(a.change);
        valB = Math.abs(b.change);
      } else if (sortField === 'runningStockAfter') {
        valA = a.runningStockAfter || 0;
        valB = b.runningStockAfter || 0;
      }

      let cmp = 0;
      if (typeof valA === 'number' && typeof valB === 'number') {
        cmp = valA - valB;
      } else {
        cmp = String(valA || '').localeCompare(String(valB || ''), 'vi', { numeric: true, sensitivity: 'base' });
      }

      return sortOrder === 'desc' ? -cmp : cmp;
    });
  }, [transactions]);

  const modalAuditTrail = isAuditLogModalOpen && auditLogModalItem
    ? getItemAuditTrail(
        auditLogModalItem.code || auditLogModalItem.name,
        auditFilterType,
        auditStartDate,
        auditEndDate,
        auditSearchText,
        auditWarehouse,
        auditSortField,
        auditSortOrder
      )
    : [];

  const modalCurrentStockVal = auditLogModalItem
    ? itemStockMap[(auditLogModalItem.name || '').trim().toLowerCase()] ?? 0
    : 0;

  // HELPER CURRENCY FORMATTER
  const formatVND = (amount: number) => {
    if (isNaN(amount) || amount === 0) return '0 ₫';
    if (amount >= 1_000_000_000) {
      return (amount / 1_000_000_000).toFixed(2).replace(/\.00$/, '') + ' Tỷ ₫';
    }
    if (amount >= 1_000_000) {
      return (amount / 1_000_000).toFixed(1).replace(/\.0$/, '') + ' Tr ₫';
    }
    return amount.toLocaleString('vi-VN') + ' ₫';
  };

  // DASHBOARD DATA CALCULATION
  const dashboardData = useMemo(() => {
    let filteredProds = products;
    if (dashWarehouse !== 'all') {
      filteredProds = products.filter(p => p.warehouse === dashWarehouse);
    }

    let filteredTxs = transactions;
    if (dashWarehouse !== 'all') {
      filteredTxs = filteredTxs.filter(t => t.warehouse === dashWarehouse);
    }

    const todayObj = new Date();
    todayObj.setHours(0, 0, 0, 0);

    if (dashTimeRange === 'Hôm nay') {
      const todayStr = format(new Date(), 'yyyy-MM-dd');
      filteredTxs = filteredTxs.filter(t => (t.timestamp || '').startsWith(todayStr));
    } else if (dashTimeRange === 'Tuần này') {
      const sevenDaysAgo = new Date(todayObj.getTime() - 7 * 24 * 60 * 60 * 1000);
      filteredTxs = filteredTxs.filter(t => {
        if (!t.timestamp) return false;
        return new Date(t.timestamp) >= sevenDaysAgo;
      });
    } else if (dashTimeRange === 'Tháng này') {
      const monthStr = format(new Date(), 'yyyy-MM');
      filteredTxs = filteredTxs.filter(t => (t.timestamp || '').startsWith(monthStr));
    } else if (dashTimeRange === 'Quý này') {
      const currentQuarter = Math.floor(todayObj.getMonth() / 3);
      filteredTxs = filteredTxs.filter(t => {
        if (!t.timestamp) return false;
        const d = new Date(t.timestamp);
        return d.getFullYear() === todayObj.getFullYear() && Math.floor(d.getMonth() / 3) === currentQuarter;
      });
    }

    if (dashSearch.trim()) {
      const q = dashSearch.toLowerCase();
      filteredProds = filteredProds.filter(p =>
        (p.name || '').toLowerCase().includes(q) ||
        (p.code || '').toLowerCase().includes(q) ||
        (p.batchCode || '').toLowerCase().includes(q)
      );
    }

    let totalStockUnits = 0;
    let totalStockValue = 0;
    filteredProds.forEach(p => {
      const qty = Number(p.currentStock) || Number((p as any).quantity) || 0;
      const price = Number((p as any).unitPrice) || Number((p as any).price) || 50000;
      totalStockUnits += qty;
      totalStockValue += qty * price;
    });

    let periodInboundUnits = 0;
    let periodInboundValue = 0;
    let periodOutboundUnits = 0;
    let periodOutboundValue = 0;

    filteredTxs.forEach(t => {
      const qty = Number(t.quantity) || 0;
      const price = Number(t.unitPrice) || 50000;
      if (t.type === 'inbound') {
        periodInboundUnits += qty;
        periodInboundValue += qty * price;
      } else if (t.type === 'outbound') {
        periodOutboundUnits += qty;
        periodOutboundValue += qty * price;
      }
    });

    // FEFO Expiry Pipeline Stages (5 Stages)
    const stage1Expired: NPPProduct[] = [];
    const stage2Urgent: NPPProduct[] = [];
    const stage3Warning: NPPProduct[] = [];
    const stage4Safe: NPPProduct[] = [];
    const stage5Good: NPPProduct[] = [];

    filteredProds.forEach(p => {
      if (!p.expiryDate) {
        stage5Good.push(p);
        return;
      }
      const expDate = new Date(p.expiryDate);
      if (isNaN(expDate.getTime())) {
        stage5Good.push(p);
        return;
      }
      expDate.setHours(0, 0, 0, 0);
      const daysLeft = differenceInDays(expDate, todayObj);

      if (daysLeft < 0) {
        stage1Expired.push(p);
      } else if (daysLeft <= 30) {
        stage2Urgent.push(p);
      } else if (daysLeft <= 60) {
        stage3Warning.push(p);
      } else if (daysLeft <= 90) {
        stage4Safe.push(p);
      } else {
        stage5Good.push(p);
      }
    });

    const minStockAlerts = filteredProds.filter(p => ((p.currentStock ?? (p as any).quantity) || 0) <= (p.minStockThreshold ?? 10));

    // Category Distribution
    const catMap: Record<string, { count: number; units: number; value: number }> = {};
    filteredProds.forEach(p => {
      const cat = p.category || 'Khác';
      if (!catMap[cat]) catMap[cat] = { count: 0, units: 0, value: 0 };
      const qty = Number(p.currentStock) || Number((p as any).quantity) || 0;
      const price = Number((p as any).unitPrice) || Number((p as any).price) || 50000;
      catMap[cat].count += 1;
      catMap[cat].units += qty;
      catMap[cat].value += qty * price;
    });

    const catList = Object.entries(catMap).map(([name, stat]) => ({
      name,
      ...stat,
      percent: totalStockUnits > 0 ? Math.round((stat.units / totalStockUnits) * 100) : 0
    })).sort((a, b) => b.units - a.units);

    // Recent Transactions
    const recentTxs = [...filteredTxs].sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || '')).slice(0, 6);

    return {
      totalStockUnits,
      totalStockValue,
      periodInboundUnits,
      periodInboundValue,
      periodOutboundUnits,
      periodOutboundValue,
      totalSKUs: filteredProds.length,
      fefoAlertCount: stage1Expired.length + stage2Urgent.length + stage3Warning.length,
      minStockAlertCount: minStockAlerts.length,
      pipeline: {
        stage1Expired,
        stage2Urgent,
        stage3Warning,
        stage4Safe,
        stage5Good
      },
      catList,
      recentTxs,
      filteredTxs
    };
  }, [products, transactions, dashWarehouse, dashTimeRange, dashSearch]);

  const modalTotalInbound = modalAuditTrail.filter(t => t.change > 0).reduce((a, b) => a + b.change, 0);
  const modalTotalOutbound = modalAuditTrail.filter(t => t.change < 0).reduce((a, b) => a + Math.abs(b.change), 0);

  const handleExportAuditLogJSON = () => {
    if (transactions.length === 0) {
      setNoticeMsg({ type: 'error', text: 'Chưa có nhật ký giao dịch nào để xuất lưu trữ!' });
      return;
    }
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(transactions, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `ttsg_npp_audit_trail_backup_${format(new Date(), 'yyyyMMdd_HHmm')}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    setNoticeMsg({ type: 'success', text: `Đã xuất tệp lưu trữ thành công cho ${transactions.length} nhật ký giao dịch (JSON)!` });
  };

  const handleImportAuditLogBackup = async (file: File) => {
    if (!file) return;
    setIsInitialTxLoading(true);
    try {
      let importedTxs: NPPTransaction[] = [];

      if (file.name.endsWith('.json')) {
        const text = await file.text();
        const parsed = JSON.parse(text);
        if (!Array.isArray(parsed)) {
          throw new Error('Định dạng tệp JSON không hợp lệ (cần danh sách mảng giao dịch).');
        }
        importedTxs = parsed;
      } else {
        const data = await file.arrayBuffer();
        const workbook = XLSX.read(data, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const jsonRows: any[] = XLSX.utils.sheet_to_json(worksheet);

        importedTxs = jsonRows.map((r, idx) => {
          const typeRaw = String(r['Loại Phiếu'] || r['type'] || 'inbound').toLowerCase();
          const type = typeRaw.includes('xuất') || typeRaw === 'outbound' ? 'outbound' :
                       typeRaw.includes('trả') || typeRaw === 'return' ? 'return' :
                       typeRaw.includes('lỗi') || typeRaw === 'damaged' ? 'damaged' : 'inbound';
          
          const itemCodeNameStr = String(r['Mặt Hàng / Mã'] || r['itemCodeName'] || r['Tên Sản Phẩm'] || 'SP-UNKNOWN');
          let itemCode = String(r['Mã Hàng'] || r['itemCode'] || '').trim();
          let itemName = String(r['Tên Sản Phẩm'] || r['itemName'] || '').trim();

          if (!itemCode && itemCodeNameStr.startsWith('[')) {
            const match = itemCodeNameStr.match(/^\[(.*?)\]\s*(.*)$/);
            if (match) {
              itemCode = match[1];
              itemName = match[2];
            }
          }
          if (!itemCode) itemCode = 'SP-' + Math.random().toString(36).substring(2, 6).toUpperCase();
          if (!itemName) itemName = itemCodeNameStr;

          const qtyVal = Math.abs(Number(r['Biến Động (SL)'] || r['quantity'] || r['Số Lượng']) || 1);

          return {
            id: String(r['id'] || r['ID'] || 'tx_' + Math.random().toString(36).substring(2, 15).toUpperCase()),
            code: String(r['Mã Giao Dịch'] || r['code'] || 'PN-' + Math.random().toString(36).substring(2, 8).toUpperCase()),
            type: type as any,
            timestamp: String(r['Thời Gian'] || r['timestamp'] || format(new Date(), 'yyyy-MM-dd HH:mm:ss')),
            warehouse: String(r['Kho'] || r['warehouse'] || 'Kho A'),
            location: String(r['Vị Trí'] || r['location'] || 'Chung'),
            itemCode,
            itemName,
            itemCodeName: `[${itemCode}] ${itemName}`,
            quantity: qtyVal,
            unit: String(r['Đơn Vị'] || r['unit'] || 'Chai'),
            batchCode: String(r['Mã Lô'] || r['batchCode'] || 'N/A'),
            expiryDate: String(r['Hạn Sử Dụng'] || r['expiryDate'] || ''),
            notes: String(r['Lý Do / Ghi Chú'] || r['notes'] || 'Nhập từ backup'),
            createdBy: String(r['Người Thực Hiện'] || r['createdBy'] || 'Quản trị viên'),
            performedBy: String(r['Người Thực Hiện'] || r['performedBy'] || 'Quản trị viên'),
            createdAt: Number(r['createdAt']) || Date.now()
          };
        });
      }

      if (importedTxs.length === 0) {
        setNoticeMsg({ type: 'error', text: 'Tệp không chứa bản ghi giao dịch hợp lệ nào!' });
        setIsInitialTxLoading(false);
        return;
      }

      // Save imported transactions into Cloud DB npp_transactions in batches of 300
      const CHUNK_SIZE = 300;
      for (let i = 0; i < importedTxs.length; i += CHUNK_SIZE) {
        const chunk = importedTxs.slice(i, i + CHUNK_SIZE);
        const batch = writeBatch(db);
        chunk.forEach(tx => {
          const ref = doc(db, 'npp_transactions', tx.id);
          batch.set(ref, {
            ...tx,
            createdAt: tx.createdAt || Date.now()
          });
        });
        await batch.commit();
      }

      // Merge existing & imported transactions to recalculate all npp_products stock
      const txMap = new Map<string, NPPTransaction>();
      transactions.forEach(t => txMap.set(t.id, t));
      importedTxs.forEach(t => txMap.set(t.id, t));
      const allTxs = Array.from(txMap.values());

      // Group stock by itemCode_warehouse
      const productMap = new Map<string, {
        itemCode: string;
        itemName: string;
        warehouse: string;
        location: string;
        unit: string;
        category: string;
        inboundTotal: number;
        outboundTotal: number;
        batchCode: string;
        expiryDate: string;
        importDate: string;
      }>();

      allTxs.forEach(t => {
        const key = `${t.itemCode}_${t.warehouse}`;
        if (!productMap.has(key)) {
          productMap.set(key, {
            itemCode: t.itemCode,
            itemName: t.itemName,
            warehouse: t.warehouse,
            location: t.location || 'Chung',
            unit: t.unit || 'Chai',
            category: 'TỔNG HỢP',
            inboundTotal: 0,
            outboundTotal: 0,
            batchCode: t.batchCode || 'N/A',
            expiryDate: t.expiryDate || '',
            importDate: t.timestamp || format(new Date(), 'yyyy-MM-dd HH:mm:ss')
          });
        }
        const entry = productMap.get(key)!;
        const qty = Number(t.quantity) || 0;
        if (t.type === 'inbound' || t.type === 'return') {
          entry.inboundTotal += qty;
        } else if (t.type === 'outbound' || t.type === 'damaged') {
          entry.outboundTotal += qty;
        }
      });

      // Write recalculated products to Cloud DB npp_products
      const prodList = Array.from(productMap.values());
      for (let i = 0; i < prodList.length; i += CHUNK_SIZE) {
        const chunk = prodList.slice(i, i + CHUNK_SIZE);
        const batch = writeBatch(db);
        chunk.forEach(p => {
          const existingProd = products.find(prod => prod.code === p.itemCode && prod.warehouse === p.warehouse);
          const prodId = existingProd ? existingProd.id : 'prod_' + Math.random().toString(36).substring(2, 15).toUpperCase();
          const currentStock = (existingProd ? Number(existingProd.openingStock) || 0 : 0) + p.inboundTotal - p.outboundTotal;

          const prodRef = doc(db, 'npp_products', prodId);
          batch.set(prodRef, {
            id: prodId,
            category: existingProd?.category || p.category,
            code: p.itemCode,
            name: p.itemName,
            unit: p.unit,
            warehouse: p.warehouse,
            location: p.location,
            openingStock: existingProd ? Number(existingProd.openingStock) || 0 : 0,
            inboundTotal: p.inboundTotal,
            outboundTotal: p.outboundTotal,
            currentStock,
            batchCode: p.batchCode,
            expiryDate: p.expiryDate,
            hasExpiry: !!p.expiryDate,
            importDate: p.importDate,
            createdAt: existingProd?.createdAt || Date.now()
          });
        });
        await batch.commit();
      }

      setTransactions(allTxs);
      setNoticeMsg({
        type: 'success',
        text: `⚡ Khôi phục thành công ${importedTxs.length} nhật ký giao dịch và tính toán đồng bộ lại ${productMap.size} sản phẩm tồn kho trên Cloud DB!`
      });
    } catch (err: any) {
      console.error('Lỗi khi import nhật ký giao dịch:', err);
      setNoticeMsg({ type: 'error', text: 'Lỗi khi khôi phục nhật ký: ' + (err?.message || String(err)) });
    } finally {
      setIsInitialTxLoading(false);
    }
  };

  const handleExportAuditLogExcel = (item: NPPCatalogItem | NPPProduct | null, historyList: any[]) => {
    const itemCode = item ? item.code : 'ALL';

    const rows = historyList.map((t, idx) => ({
      'STT': idx + 1,
      'Thời Gian': t.timestamp,
      'Mã Giao Dịch': t.code,
      'Loại Phiếu': t.type === 'inbound' ? 'Nhập kho' : t.type === 'outbound' ? 'Xuất kho' : t.type === 'return' ? 'Trả hàng' : 'Hàng lỗi',
      'Mặt Hàng / Mã': t.itemCodeName,
      'Biến Động (SL)': t.change > 0 ? `+${t.change}` : `${t.change}`,
      'Đơn Vị': t.unit || 'Chai',
      'Tồn Lũy Kế Sau GD': t.runningStockAfter,
      'Kho': t.warehouse,
      'Vị Trí': t.location,
      'Mã Lô': t.batchCode || 'N/A',
      'Hạn Sử Dụng': t.expiryDate || '-',
      'Người Thực Hiện': t.performer || 'Quản trị kho',
      'Chứng Từ': t.documentName || (t.documentUrl ? 'Có file đính kèm' : 'Không'),
      'Minh Chứng Xuất Kho': t.proofImageName || (t.proofImageUrl ? 'Có ảnh minh chứng' : 'Không'),
      'Lý Do / Ghi Chú': `${t.reason || ''} ${t.notes || ''}`.trim() || '-'
    }));

    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Audit Log');
    XLSX.writeFile(workbook, `AuditLog_NPP_${itemCode}_${format(new Date(), 'yyyyMMdd_HHmm')}.xlsx`);
  };

  const handleExportReportsExcel = () => {
    const rows = products.map((p, idx) => ({
      'STT': idx + 1,
      'Mã Hàng': p.code || 'N/A',
      'Tên Sản Phẩm': p.name || 'N/A',
      'Nhóm Hàng': p.category || 'Khác',
      'Kho': p.warehouse || 'Kho A',
      'Vị Trí': p.location || 'Khu vực A',
      'Tồn Thực Tế': p.currentStock ?? (p as any).quantity ?? 0,
      'Đơn Vị': p.unit || 'Chai',
      'Mã Lô': p.batchCode || 'N/A',
      'Hạn Sử Dụng': p.expiryDate || '-',
      'Trạng Thái HSD': getExpiryStatusInfo(p.expiryDate, p.hasExpiry).label,
      'Định Mức Min': p.minStockThreshold ?? 10
    }));

    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'BaoCaoTonKho_FMCG');
    XLSX.writeFile(workbook, `BaoCao_TonKho_HSD_FMCG_${format(new Date(), 'yyyyMMdd_HHmm')}.xlsx`);
  };

  // Backward compatibility alias for quick lookup
  const sampleCatalog = catalogItems;

  // TAB 7 CATALOG STATES
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogFilterCategory, setCatalogFilterCategory] = useState('all');
  const [catalogFilterWarehouse, setCatalogFilterWarehouse] = useState('all');
  const [catalogViewMode, setCatalogViewMode] = useState<'warehouse-tree' | 'category-tree' | 'table'>('warehouse-tree');
  const [expandedCatalogCategories, setExpandedCatalogCategories] = useState<Record<string, boolean>>({});
  const [expandedWarehouses, setExpandedWarehouses] = useState<Record<string, boolean>>({});
  const [expandedWarehouseCategories, setExpandedWarehouseCategories] = useState<Record<string, boolean>>({});

  // Single Item Add/Edit Modal
  const [isCatalogModalOpen, setIsCatalogModalOpen] = useState(false);
  const [editingCatalogItem, setEditingCatalogItem] = useState<NPPCatalogItem | null>(null);
  const [catalogFormData, setCatalogFormData] = useState({
    category: '',
    code: '',
    name: '',
    unit: 'Chai',
    defaultWarehouse: 'Kho A',
    defaultLoc: 'Kho A',
    minStockThreshold: 10,
    expiryDate: ''
  });

  // Import Catalog Modal
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importMode, setImportMode] = useState<'excel' | 'paste'>('excel');
  const [importPasteText, setImportPasteText] = useState('');
  const [importParsedItems, setImportParsedItems] = useState<NPPCatalogItem[]>([]);
  const [importDuplicateStrategy, setImportDuplicateStrategy] = useState<'update' | 'skip'>('update');
  const [importStatusMsg, setImportStatusMsg] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  // GLOBAL WAREHOUSE SELECTOR STATE
  const [selectedWarehouse, setSelectedWarehouse] = useState<string>('all');
  const [isReportExportMenuOpen, setIsReportExportMenuOpen] = useState(false);

  // HELPER FOR CREATING DEFAULT BLANK ROW
  const createDefaultInboundRow = () => ({
    id: `ir-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    category: 'Tất cả',
    productName: '',
    code: '',
    warehouse: selectedWarehouse !== 'all' ? selectedWarehouse : 'Kho C',
    location: '- Chọn -',
    quantity: 1,
    batchCode: '',
    importDate: format(new Date(), "yyyy-MM-dd'T'HH:mm:ss"),
    expiryDate: '',
    noExpiry: true,
    notes: ''
  });

  const createDefaultOutboundRow = () => ({
    id: `or-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    warehouse: 'Kho A',
    location: 'Kho A',
    category: 'Tất cả',
    productName: '',
    itemCode: '',
    batchCode: '',
    expiryDate: '',
    quantity: 1,
    reason: exportReasons[0] || 'Xuất Bán lẻ',
    notes: '',
    proofImageUrl: '',
    proofImageName: ''
  });

  // TAB 1: PHIẾU NHẬP KHO STATE
  const [inboundRows, setInboundRows] = useState<any[]>([]);

  const [quickSearch, setQuickSearch] = useState('');
  const [expandedCategories, setExpandedCategories] = useState<{ [key: string]: boolean }>({
    'Kho C': true,
    'SYRUP': true,
    'SINH TỐ - MỨT - SỐT': true,
    'NGUYÊN LIỆU LÀM BÁNH>>BÁNH KỆO': true
  });

  // TAB 2: PHIẾU XUẤT KHO STATE
  const [outboundRows, setOutboundRows] = useState<any[]>([]);

  const [outboundTime, setOutboundTime] = useState(format(new Date(), "yyyy-MM-dd'T'HH:mm:ss"));

  // CLOUD DATA LOADING STATES
  const [isInitialTxLoading, setIsInitialTxLoading] = useState<boolean>(true);
  const [isInitialCatalogLoading, setIsInitialCatalogLoading] = useState<boolean>(true);

  // TAB 3: NHẬT KÝ STATE & PHÂN TRANG
  const [logsFilterType, setLogsFilterType] = useState<string>('all');
  const [logsFilterTime, setLogsFilterTime] = useState<string>('Tất cả');
  const [logsFilterWarehouse, setLogsFilterWarehouse] = useState<string>('all');
  const [logsSearchText, setLogsSearchText] = useState<string>('');
  const [logsStartDate, setLogsStartDate] = useState<string>('');
  const [logsEndDate, setLogsEndDate] = useState<string>('');
  const [logsSortField, setLogsSortField] = useState<string>('timestamp');
  const [logsSortOrder, setLogsSortOrder] = useState<'asc' | 'desc'>('desc');
  const [logsPage, setLogsPage] = useState<number>(1);
  const [logsPageSize, setLogsPageSize] = useState<number>(50);
  const [isEditTxModalOpen, setIsEditTxModalOpen] = useState<boolean>(false);
  const [editingTx, setEditingTx] = useState<NPPTransaction | null>(null);
  const [selectedTxIds, setSelectedTxIds] = useState<string[]>([]);

  // Tự động quay về Trang 1 khi đổi bộ lọc
  useEffect(() => {
    setLogsPage(1);
  }, [selectedAuditItemCode, logsFilterType, logsFilterWarehouse, logsSearchText, logsStartDate, logsEndDate, logsSortField, logsSortOrder, logsPageSize]);

  // MEMOIZED AUDIT TRAIL DATA STREAM
  const auditTrail = useMemo(() => {
    return getItemAuditTrail(
      selectedAuditItemCode,
      logsFilterType,
      logsStartDate,
      logsEndDate,
      logsSearchText,
      logsFilterWarehouse,
      logsSortField,
      logsSortOrder
    );
  }, [
    getItemAuditTrail,
    selectedAuditItemCode,
    logsFilterType,
    logsStartDate,
    logsEndDate,
    logsSearchText,
    logsFilterWarehouse,
    logsSortField,
    logsSortOrder
  ]);

  // DOCUMENT ATTACHMENTS STATE (HÓA ĐƠN / CHỨNG TỪ)
  const [inboundDoc, setInboundDoc] = useState<{ url: string; name: string } | null>(null);
  const [outboundDoc, setOutboundDoc] = useState<{ url: string; name: string } | null>(null);
  const [viewingDoc, setViewingDoc] = useState<{ url: string; name: string; code?: string } | null>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, callback: (fileData: { url: string; name: string }) => void) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setNoticeMsg({ type: 'error', text: 'Kích thước file chứng từ quá lớn (tối đa 5MB)!' });
      return;
    }

    const reader = new FileReader();
    reader.onload = (evt) => {
      const url = evt.target?.result as string;
      callback({ url, name: file.name });
    };
    reader.readAsDataURL(file);
  };

  // TAB 4: BÁO CÁO STATE
  const [reportWarehouse, setReportWarehouse] = useState<string>('all');
  const [reportSearchText, setReportSearchText] = useState<string>('');
  const [reportHideZeroStock, setReportHideZeroStock] = useState<boolean>(false);
  const [reportExpiryFilter, setReportExpiryFilter] = useState<'all' | 'expired' | 'critical' | 'warning' | 'safe' | 'none'>('all');
  const [reportExpiryThresholdDays, setReportExpiryThresholdDays] = useState<number>(30);

  // TAB 5: PHÂN TÍCH STATE
  const [analyticsSubTab, setAnalyticsSubTab] = useState<
    'fluctuation' | 'aging' | 'daily_out' | 'returns' | 'defects'
  >('fluctuation');
  const [analyticsPeriod, setAnalyticsPeriod] = useState<string>('1w');

  // TAB 6: CẤU HÌNH STATE
  const [masterLink, setMasterLink] = useState(
    'https://script.google.com/macros/s/AKfyeby5C8z1As4dGyPJLPCJ0mw2BkB0fvT886VxymM7EF4Vx8XwqgXQ5iXnwQ_e0RbDsZFsZ/exec'
  );
  const [newExportReason, setNewExportReason] = useState('');
  const [newReturnReason, setNewReturnReason] = useState('');
  const [newWarehouseName, setNewWarehouseName] = useState('');
  const [newLocationName, setNewLocationName] = useState('');
  const [newCategoryName, setNewCategoryName] = useState('');

  // EDITING STATES FOR CONFIG ITEMS
  const [editingExportReasonIdx, setEditingExportReasonIdx] = useState<number | null>(null);
  const [editingExportReasonVal, setEditingExportReasonVal] = useState('');

  const [editingWarehouseId, setEditingWarehouseId] = useState<string | null>(null);
  const [editingWarehouseVal, setEditingWarehouseVal] = useState('');

  const [editingLocationId, setEditingLocationId] = useState<string | null>(null);
  const [editingLocationVal, setEditingLocationVal] = useState('');

  const [editingReturnReasonIdx, setEditingReturnReasonIdx] = useState<number | null>(null);
  const [editingReturnReasonVal, setEditingReturnReasonVal] = useState('');

  const [editingCategoryIdx, setEditingCategoryIdx] = useState<number | null>(null);
  const [editingCategoryVal, setEditingCategoryVal] = useState('');
  const [isCategoryMgmtModalOpen, setIsCategoryMgmtModalOpen] = useState(false);

  // States for inline category group editing
  const [editingCatGroup, setEditingCatGroup] = useState<string | null>(null);
  const [editingCatGroupVal, setEditingCatGroupVal] = useState<string>('');

  // NEW CATALOG STATES FOR INTEGRATED CONFIG CARD
  const [newCatItemCategory, setNewCatItemCategory] = useState('');
  const [newCatItemCode, setNewCatItemCode] = useState('');
  const [newCatItemName, setNewCatItemName] = useState('');
  const [newCatItemUnit, setNewCatItemUnit] = useState('Chai');
  const [catalogSearchVal, setCatalogSearchVal] = useState('');
  const [configExpandedCategories, setConfigExpandedCategories] = useState<Record<string, boolean>>({});

  // Combobox dropdown toggle states
  const [isCategoryDropdownOpen, setIsCategoryDropdownOpen] = useState(false);
  const [isUnitDropdownOpen, setIsUnitDropdownOpen] = useState(false);

  // Available categories for autocomplete
  const availableCategories = useMemo(() => {
    const catsFromCatalog = catalogItems.map(item => item.category || 'TỔNG HỢP').filter(Boolean);
    const combined = Array.from(new Set([...categories, ...catsFromCatalog]));
    return combined.sort((a, b) => a.localeCompare(b, 'vi'));
  }, [categories, catalogItems]);

  // Available units for autocomplete
  const availableUnits = useMemo(() => {
    const unitsFromCatalog = catalogItems.map(item => item.unit || 'Chai').filter(Boolean);
    const defaults = ['Chai', 'Hộp', 'Thùng', 'Bao', 'Kg', 'Túi', 'Lon', 'Gói', 'Cái', 'Lọ', 'Hũ', 'Xô', 'Can', 'Vỉ', 'Mét'];
    const combined = Array.from(new Set([...defaults, ...unitsFromCatalog]));
    return combined.sort((a, b) => a.localeCompare(b, 'vi'));
  }, [catalogItems]);

  const filteredCategoriesList = useMemo(() => {
    const query = newCatItemCategory.trim().toLowerCase();
    if (!query) return availableCategories;
    return availableCategories.filter(cat => cat.toLowerCase().includes(query));
  }, [availableCategories, newCatItemCategory]);

  const filteredUnitsList = useMemo(() => {
    const query = newCatItemUnit.trim().toLowerCase();
    if (!query) return availableUnits;
    return availableUnits.filter(unit => unit.toLowerCase().includes(query));
  }, [availableUnits, newCatItemUnit]);

  const [editingCatalogId, setEditingCatalogId] = useState<string | null>(null);
  const [editingCatalogCategory, setEditingCatalogCategory] = useState('');
  const [editingCatalogCode, setEditingCatalogCode] = useState('');
  const [editingCatalogName, setEditingCatalogName] = useState('');
  const [editingCatalogUnit, setEditingCatalogUnit] = useState('');

  // Redesigned catalog grouping logic:
  const configFilteredCatalogItems = useMemo(() => {
    if (!catalogSearchVal.trim()) return catalogItems;
    const s = catalogSearchVal.toLowerCase();
    return catalogItems.filter(item => 
      (item.name || '').toLowerCase().includes(s) ||
      (item.code || '').toLowerCase().includes(s) ||
      (item.category || '').toLowerCase().includes(s)
    );
  }, [catalogItems, catalogSearchVal]);

  const configGroupedCatalogItems = useMemo(() => {
    const groups: Record<string, NPPCatalogItem[]> = {};
    configFilteredCatalogItems.forEach(item => {
      const cat = item.category || 'TỔNG HỢP';
      if (!groups[cat]) {
        groups[cat] = [];
      }
      groups[cat].push(item);
    });
    return groups;
  }, [configFilteredCatalogItems]);

  // Auto expand search matches
  useEffect(() => {
    if (catalogSearchVal.trim()) {
      const cats = Object.keys(configGroupedCatalogItems);
      const newExpanded: Record<string, boolean> = {};
      cats.forEach(c => {
        newExpanded[c] = true;
      });
      setConfigExpandedCategories(newExpanded);
    }
  }, [catalogSearchVal, configGroupedCatalogItems]);

  // NOTICE BANNER STATE & CONFIRM MODAL STATE (Replaces window.confirm/window.alert for iframe compatibility)
  const [noticeMsg, setNoticeMsg] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  const [confirmConfig, setConfirmConfig] = useState<{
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

  const askConfirmation = (title: string, message: string, action: () => void | Promise<void>) => {
    setConfirmConfig({
      isOpen: true,
      title,
      message,
      onConfirm: action
    });
  };

  // CATEGORY MANAGEMENT HANDLERS
  const handleAddCategory = (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    if (categories.some(c => c.toLowerCase() === trimmed.toLowerCase())) {
      setNoticeMsg({ type: 'error', text: `Nhóm hàng "${trimmed}" đã tồn tại!` });
      return;
    }
    setCategories(prev => [...prev, trimmed]);
    setNewCategoryName('');
  };

  const handleRenameCategory = async (oldCat: string, newCat: string) => {
    const trimmed = newCat.trim();
    if (!trimmed || trimmed === oldCat) {
      setEditingCategoryIdx(null);
      return;
    }

    setCategories(prev => prev.map(c => {
      if (c === oldCat) return trimmed;
      if (c.startsWith(oldCat + '>>')) return trimmed + c.slice(oldCat.length);
      return c;
    }));

    setCatalogItems(prev => prev.map(item => {
      if (item.category === oldCat) return { ...item, category: trimmed };
      if (item.category && item.category.startsWith(oldCat + '>>')) {
        return { ...item, category: trimmed + item.category.slice(oldCat.length) };
      }
      return item;
    }));

    setProducts(prev => prev.map(p => {
      if (p.category === oldCat) return { ...p, category: trimmed };
      if (p.category && p.category.startsWith(oldCat + '>>')) {
        return { ...p, category: trimmed + p.category.slice(oldCat.length) };
      }
      return p;
    }));

    const affectedProducts = products.filter(p => p.category === oldCat || (p.category && p.category.startsWith(oldCat + '>>')));
    for (const p of affectedProducts) {
      if (p.id && !p.id.startsWith('p')) {
        try {
          const updatedCat = p.category === oldCat ? trimmed : trimmed + (p.category || '').slice(oldCat.length);
          await updateDoc(doc(db, 'npp_products', p.id), { category: updatedCat });
        } catch (e) {
          console.error('Lỗi cập nhật Firestore product category khi đổi tên:', e);
        }
      }
    }

    setEditingCategoryIdx(null);
  };

  const handleDeleteCategory = (catToDelete: string) => {
    askConfirmation(
      "XÁC NHẬN XÓA NHÓM HÀNG",
      `Bạn có chắc chắn muốn xóa nhóm hàng "${catToDelete}"? Tất cả mặt hàng thuộc nhóm này sẽ chuyển về trạng thái Chưa phân nhóm.`,
      async () => {
        setCategories(prev => prev.filter(c => c !== catToDelete && !c.startsWith(catToDelete + '>>')));

        setCatalogItems(prev => prev.map(i => {
          if (i.category === catToDelete || (i.category && i.category.startsWith(catToDelete + '>>'))) {
            return { ...i, category: '' };
          }
          return i;
        }));

        setProducts(prev => prev.map(p => {
          if (p.category === catToDelete || (p.category && p.category.startsWith(catToDelete + '>>'))) {
            return { ...p, category: '' };
          }
          return p;
        }));

        const affectedProducts = products.filter(p => p.category === catToDelete || (p.category && p.category.startsWith(catToDelete + '>>')));
        for (const p of affectedProducts) {
          if (p.id && !p.id.startsWith('p')) {
            try {
              await updateDoc(doc(db, 'npp_products', p.id), { category: '' });
            } catch (e) {
              console.error('Lỗi cập nhật Firestore product category khi xóa:', e);
            }
          }
        }

        setNoticeMsg({ type: 'success', text: `Đã xóa thành công nhóm hàng "${catToDelete}"!` });
      }
    );
  };

  const handleDeleteCatalogItem = (item: NPPCatalogItem) => {
    askConfirmation(
      "XÁC NHẬN XÓA MẶT HÀNG",
      `Bạn có chắc chắn muốn xóa mặt hàng "${item.name}" [${item.code || 'N/A'}] khỏi danh mục không? Hành động này không ảnh hưởng đến tồn kho vật lý đang có.`,
      async () => {
        try {
          // Remove from local catalog items state
          setCatalogItems(prev => prev.filter(c => c.id !== item.id));

          // Delete from Firestore
          if (item.id) {
            await deleteDoc(doc(db, 'npp_catalog_items', item.id));
          }

          setNoticeMsg({ type: 'success', text: `Đã xóa mặt hàng "${item.name}" khỏi danh mục thành công!` });
        } catch (e: any) {
          console.error('Lỗi khi xóa mặt hàng danh mục:', e);
          setNoticeMsg({ type: 'error', text: 'Lỗi khi xóa: ' + (e?.message || String(e)) });
        }
      }
    );
  };

  const handleAddCatalogItem = async () => {
    const nameTrim = newCatItemName.trim();
    if (!nameTrim) {
      setNoticeMsg({ type: 'error', text: 'Vui lòng điền tên hàng!' });
      return;
    }
    const codeTrim = newCatItemCode.trim() || 'SP-' + Math.random().toString(36).substring(2, 6).toUpperCase();
    const catTrim = newCatItemCategory.trim() || 'TỔNG HỢP';
    const unitTrim = newCatItemUnit.trim() || 'Chai';

    // Check duplicate
    if (catalogItems.some(item => (item.code && item.code.toUpperCase() === codeTrim.toUpperCase()) || item.name.toLowerCase() === nameTrim.toLowerCase())) {
      setNoticeMsg({ type: 'error', text: `Mã hàng hoặc Tên hàng đã tồn tại trong danh mục!` });
      return;
    }

    try {
      const finalId = 'cat_' + Math.random().toString(36).substring(2, 15).toUpperCase();
      const newItem: NPPCatalogItem = {
        id: finalId,
        category: catTrim,
        code: codeTrim,
        name: nameTrim,
        unit: unitTrim,
        defaultWarehouse: 'Kho A',
        defaultLoc: 'Kho A'
      };

      await setDoc(doc(db, 'npp_catalog_items', finalId), {
        ...newItem,
        createdAt: Date.now()
      });

      setCatalogItems(prev => [newItem, ...prev]);
      setNoticeMsg({ type: 'success', text: `Thêm mặt hàng "${nameTrim}" vào danh mục thành công!` });

      setNewCatItemName('');
      setNewCatItemCode('');
      setNewCatItemCategory('');
      setNewCatItemUnit('Chai');
    } catch (e: any) {
      console.error('Lỗi khi thêm danh mục mặt hàng:', e);
      setNoticeMsg({ type: 'error', text: 'Lỗi khi thêm danh mục: ' + (e?.message || String(e)) });
    }
  };

  const handleSaveEditingCatalog = async (id: string) => {
    const nameTrim = editingCatalogName.trim();
    if (!nameTrim) {
      setNoticeMsg({ type: 'error', text: 'Tên hàng không được để trống!' });
      return;
    }
    const codeTrim = editingCatalogCode.trim();
    const catTrim = editingCatalogCategory.trim() || 'TỔNG HỢP';
    const unitTrim = editingCatalogUnit.trim() || 'Chai';

    // Check duplicate
    if (catalogItems.some(item => item.id !== id && ((item.code && item.code.toUpperCase() === codeTrim.toUpperCase()) || item.name.toLowerCase() === nameTrim.toLowerCase()))) {
      setNoticeMsg({ type: 'error', text: `Mã hàng hoặc Tên hàng trùng với mặt hàng khác!` });
      return;
    }

    try {
      await updateDoc(doc(db, 'npp_catalog_items', id), {
        category: catTrim,
        code: codeTrim,
        name: nameTrim,
        unit: unitTrim
      });

      setCatalogItems(prev => prev.map(item => item.id === id ? {
        ...item,
        category: catTrim,
        code: codeTrim,
        name: nameTrim,
        unit: unitTrim
      } : item));

      setEditingCatalogId(null);
      setNoticeMsg({ type: 'success', text: 'Cập nhật danh mục mặt hàng thành công!' });
    } catch (e: any) {
      console.error('Lỗi khi cập nhật danh mục:', e);
      setNoticeMsg({ type: 'error', text: 'Lỗi khi lưu chỉnh sửa: ' + (e?.message || String(e)) });
    }
  };

  const autoSyncLocalToFirestore = async (localItems: NPPCatalogItem[], firestoreList: NPPCatalogItem[]) => {
    if (!localItems || localItems.length === 0) return;
    
    const firestoreKeys = new Set(firestoreList.map(item => (item.code || item.name || '').toUpperCase().trim()));
    const missingItems = localItems.filter(item => {
      const key = (item.code || item.name || '').toUpperCase().trim();
      return key && !firestoreKeys.has(key);
    });

    if (missingItems.length === 0) return;

    console.log(`[Auto-Sync] Found ${missingItems.length} local-only items. Uploading to Firestore...`);

    try {
      const chunkSize = 100;
      for (let i = 0; i < missingItems.length; i += chunkSize) {
        const chunk = missingItems.slice(i, i + chunkSize);
        const batch = writeBatch(db);

        chunk.forEach(item => {
          const finalId = item.id || ('cat_' + Math.random().toString(36).substring(2, 15).toUpperCase());
          const cleanItem = {
            id: finalId,
            category: item.category || 'TỔNG HỢP',
            code: item.code || 'SP-' + Math.random().toString(36).substring(2, 6).toUpperCase(),
            name: item.name.trim(),
            unit: item.unit || 'Chai',
            defaultWarehouse: item.defaultWarehouse || 'Kho A',
            defaultLoc: item.defaultLoc || 'Kho A'
          };

          batch.set(doc(db, 'npp_catalog_items', finalId), {
            ...cleanItem,
            createdAt: Date.now()
          });
        });

        await batch.commit();
      }
      console.log(`[Auto-Sync] Successfully uploaded ${missingItems.length} items to Firestore.`);
    } catch (error) {
      console.error('[Auto-Sync] Error uploading local items to Firestore:', error);
    }
  };

  const handleForceSyncToCloud = async () => {
    if (catalogItems.length === 0) {
      setNoticeMsg({ type: 'warning', text: 'Không có mặt hàng nào trong danh mục cục bộ để đồng bộ!' });
      return;
    }

    setNoticeMsg({ type: 'info', text: 'Đang chuẩn bị đồng bộ danh mục mặt hàng lên Database Cloud...' });

    try {
      const qCatalog = query(collection(db, 'npp_catalog_items'), orderBy('createdAt', 'desc'));
      const snapshot = await getDocs(qCatalog);
      const firestoreList: NPPCatalogItem[] = [];
      snapshot.forEach(doc => {
        firestoreList.push({ ...doc.data(), id: doc.id } as NPPCatalogItem);
      });

      const firestoreKeys = new Set(firestoreList.map(item => (item.code || item.name || '').toUpperCase().trim()));
      const missingItems = catalogItems.filter(item => {
        const key = (item.code || item.name || '').toUpperCase().trim();
        return key && !firestoreKeys.has(key);
      });

      if (missingItems.length === 0) {
        setNoticeMsg({ type: 'success', text: 'Toàn bộ danh mục mặt hàng đã được lưu trữ đồng nhất trên Database Cloud!' });
        return;
      }

      setNoticeMsg({ type: 'info', text: `Phát hiện ${missingItems.length} mặt hàng chưa lưu trên Cloud. Đang đồng bộ...` });

      const chunkSize = 100;
      let count = 0;
      for (let i = 0; i < missingItems.length; i += chunkSize) {
        const chunk = missingItems.slice(i, i + chunkSize);
        const batch = writeBatch(db);

        chunk.forEach(item => {
          const finalId = item.id || ('cat_' + Math.random().toString(36).substring(2, 15).toUpperCase());
          const cleanItem = {
            id: finalId,
            category: item.category || 'TỔNG HỢP',
            code: item.code || 'SP-' + Math.random().toString(36).substring(2, 6).toUpperCase(),
            name: item.name.trim(),
            unit: item.unit || 'Chai',
            defaultWarehouse: item.defaultWarehouse || 'Kho A',
            defaultLoc: item.defaultLoc || 'Kho A'
          };

          batch.set(doc(db, 'npp_catalog_items', finalId), {
            ...cleanItem,
            createdAt: Date.now()
          });
          count++;
        });

        await batch.commit();
      }

      setNoticeMsg({ type: 'success', text: `Đồng bộ hoàn tất! Đã đưa thành công ${count} mặt hàng lên Database Cloud.` });
    } catch (e: any) {
      console.error('Error in manual force sync to cloud:', e);
      setNoticeMsg({ type: 'error', text: 'Lỗi khi đồng bộ lên Cloud: ' + (e?.message || String(e)) });
    }
  };

  // ⚡ AUTO-MIGRATION: Migrate any leftover localStorage items to Cloud Firestore on mount
  useEffect(() => {
    const migrateLocalDataToFirestore = async () => {
      try {
        // 1. Transactions Migration
        const rawTx = localStorage.getItem('npp_transactions');
        if (rawTx) {
          try {
            const localTxs: NPPTransaction[] = JSON.parse(rawTx);
            if (Array.isArray(localTxs) && localTxs.length > 0) {
              const txSnap = await getDocs(collection(db, 'npp_transactions'));
              const existingIds = new Set(txSnap.docs.map(d => d.id));
              const missingTxs = localTxs.filter(t => t.id && !existingIds.has(t.id));

              if (missingTxs.length > 0) {
                const chunkSize = 100;
                for (let i = 0; i < missingTxs.length; i += chunkSize) {
                  const chunk = missingTxs.slice(i, i + chunkSize);
                  const batch = writeBatch(db);
                  chunk.forEach(tx => {
                    const txRef = doc(db, 'npp_transactions', tx.id);
                    batch.set(txRef, {
                      ...tx,
                      createdAt: (tx as any).createdAt || (tx.timestamp ? new Date(tx.timestamp).getTime() : Date.now())
                    });
                  });
                  await batch.commit();
                }
                console.log(`[Migration] Synced ${missingTxs.length} local transactions to Cloud Firestore.`);
              }
            }
          } catch (e) {
            console.error('[Migration] Error migrating transactions:', e);
          }
        }

        // 2. Catalog Items Migration
        const rawCat = localStorage.getItem('npp_catalog_items');
        if (rawCat) {
          try {
            const localCat: NPPCatalogItem[] = JSON.parse(rawCat);
            if (Array.isArray(localCat) && localCat.length > 0) {
              const catSnap = await getDocs(collection(db, 'npp_catalog_items'));
              const existingKeys = new Set(catSnap.docs.map(d => {
                const data = d.data();
                return (data.code || data.name || '').toUpperCase().trim();
              }));
              const missingCat = localCat.filter(c => {
                const key = (c.code || c.name || '').toUpperCase().trim();
                return key && !existingKeys.has(key);
              });

              if (missingCat.length > 0) {
                const chunkSize = 100;
                for (let i = 0; i < missingCat.length; i += chunkSize) {
                  const chunk = missingCat.slice(i, i + chunkSize);
                  const batch = writeBatch(db);
                  chunk.forEach(item => {
                    const finalId = item.id || ('cat_' + Math.random().toString(36).substring(2, 15).toUpperCase());
                    batch.set(doc(db, 'npp_catalog_items', finalId), {
                      ...item,
                      id: finalId,
                      createdAt: Date.now()
                    });
                  });
                  await batch.commit();
                }
                console.log(`[Migration] Synced ${missingCat.length} local catalog items to Cloud Firestore.`);
              }
            }
          } catch (e) {
            console.error('[Migration] Error migrating catalog items:', e);
          }
        }

        // 3. Clear all leftover localStorage keys so app relies ONLY on Firestore
        localStorage.removeItem('npp_transactions');
        localStorage.removeItem('npp_catalog_items');
        localStorage.removeItem('npp_products');
        localStorage.removeItem('npp_categories');
        localStorage.removeItem('npp_warehouses');
        localStorage.removeItem('npp_locations');
        localStorage.removeItem('npp_export_reasons');
        localStorage.removeItem('npp_return_reasons');
        localStorage.removeItem('npp_inbound_rows');
        localStorage.removeItem('npp_outbound_rows');
      } catch (err) {
        console.error('[Migration] Unexpected error during migration:', err);
      }
    };

    migrateLocalDataToFirestore();
  }, []);

  // Sync with Firestore on Mount (Pure Single Source of Truth)
  useEffect(() => {
    try {
      const qCatalog = query(collection(db, 'npp_catalog_items'), orderBy('createdAt', 'desc'));
      const unsubCatalog = onSnapshot(qCatalog, (snapshot) => {
        const list: NPPCatalogItem[] = [];
        snapshot.forEach((doc) => {
          list.push({ ...doc.data(), id: doc.id } as NPPCatalogItem);
        });
        setCatalogItems(list);
        setIsInitialCatalogLoading(false);
      }, (err) => {
        console.error('Firestore catalog snapshot error:', err);
        setIsInitialCatalogLoading(false);
      });

      const qProducts = query(collection(db, 'npp_products'), orderBy('createdAt', 'desc'));
      const unsubProducts = onSnapshot(qProducts, (snapshot) => {
        const list: NPPProduct[] = [];
        const seen = new Set<string>();
        snapshot.forEach((doc) => {
          const item = { ...doc.data(), id: doc.id } as NPPProduct;
          if (!seen.has(item.id)) {
            seen.add(item.id);
            list.push(item);
          }
        });
        setProducts(list);
      });

      const qTx = collection(db, 'npp_transactions');
      const unsubTx = onSnapshot(qTx, (snapshot) => {
        const list: NPPTransaction[] = [];
        snapshot.forEach((doc) => {
          list.push({ ...doc.data(), id: doc.id } as NPPTransaction);
        });
        list.sort((a, b) => {
          const timeA = typeof (a as any).createdAt === 'number' ? (a as any).createdAt : (a.timestamp ? new Date(a.timestamp).getTime() : 0);
          const timeB = typeof (b as any).createdAt === 'number' ? (b as any).createdAt : (b.timestamp ? new Date(b.timestamp).getTime() : 0);
          return timeB - timeA;
        });
        setTransactions(list);
        setIsInitialTxLoading(false);
      }, (err) => {
        console.error('Firestore transactions snapshot error:', err);
        setIsInitialTxLoading(false);
      });

      const unsubConfig = onSnapshot(doc(db, 'npp_settings', 'global_config'), (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data();
          if (Array.isArray(data.categories)) {
            setCategories(prev => JSON.stringify(prev) !== JSON.stringify(data.categories) ? data.categories : prev);
          }
          if (Array.isArray(data.warehouses)) {
            const formattedWhs = data.warehouses.map((w: any, idx: number) => {
              if (typeof w === 'string') return { id: `w_${idx}_${w}`, name: w, code: w };
              return { id: w.id || `w_${idx}_${w.name || w}`, name: w.name || w, code: w.code || w.name || w };
            });
            setWarehouses(prev => JSON.stringify(prev) !== JSON.stringify(formattedWhs) ? formattedWhs : prev);
          }
          if (Array.isArray(data.locations)) {
            const formattedLocs = data.locations.map((loc: any, idx: number) => {
              if (typeof loc === 'string') return { id: `l_${idx}_${loc}`, name: loc };
              return { id: loc.id || `l_${idx}_${loc.name || loc}`, name: loc.name || loc };
            });
            setLocations(prev => JSON.stringify(prev) !== JSON.stringify(formattedLocs) ? formattedLocs : prev);
          }
          if (Array.isArray(data.exportReasons)) {
            setExportReasons(prev => JSON.stringify(prev) !== JSON.stringify(data.exportReasons) ? data.exportReasons : prev);
          }
          if (Array.isArray(data.returnReasons)) {
            setReturnReasons(prev => JSON.stringify(prev) !== JSON.stringify(data.returnReasons) ? data.returnReasons : prev);
          }
        } else {
          try {
            const localCats = JSON.parse(localStorage.getItem('npp_categories') || '[]');
            const localWhs = JSON.parse(localStorage.getItem('npp_warehouses') || '[]');
            const localLocs = JSON.parse(localStorage.getItem('npp_locations') || '[]');
            const localExps = JSON.parse(localStorage.getItem('npp_export_reasons') || '[]');
            const localRets = JSON.parse(localStorage.getItem('npp_return_reasons') || '[]');

            setDoc(doc(db, 'npp_settings', 'global_config'), {
              categories: localCats.length ? localCats : ['SYRUP', 'TRÂN CHÂU', 'BỘT MÌ', 'SỮA'],
              warehouses: localWhs.length ? localWhs : [
                { id: 'w1', name: 'Kho A', code: 'Kho A' },
                { id: 'w2', name: 'Kho B', code: 'Kho B' },
                { id: 'w3', name: 'Kho C', code: 'Kho C' }
              ],
              locations: localLocs.length ? localLocs : [
                { id: 'l1', name: 'CONT MÁT' },
                { id: 'l2', name: 'Bột Mì Room' },
                { id: 'l3', name: 'Chunky Room' },
                { id: 'l4', name: 'Syrup Room' },
                { id: 'l5', name: 'Trân Châu Room' },
                { id: 'l6', name: 'Kho A' },
                { id: 'l7', name: 'Kho B' },
                { id: 'l8', name: 'Trân Châu Khô Room' }
              ],
              exportReasons: localExps.length ? localExps : ['Xuất Online', 'Xuất Bán lẻ', 'Xuất Hủy Hàng', 'Xuất Hư Hỏng'],
              returnReasons: localRets.length ? localRets : ['Đặt hàng nhầm', 'Hư hỏng', 'Trùng Bill'],
              updatedAt: Date.now()
            }).catch(console.error);
          } catch (e) {
            console.error('Error seeding global config to Firestore:', e);
          }
        }
        isInitialConfigLoadRef.current = false;
      });

      return () => {
        unsubCatalog();
        unsubProducts();
        unsubTx();
        unsubConfig();
      };
    } catch (e) {
      console.error('Firestore NPP error:', e);
    }
  }, []);

  const initDefaultProducts = () => {
    setProducts([]);
  };

  const initDefaultTransactions = () => {
    setTransactions([]);
  };

  // Datalists / Options for Category & Sample Items
  const sampleCategories = useMemo(() => DEFAULT_SAMPLE_CATEGORIES, []);
  const sampleCatalogItems = useMemo(() => DEFAULT_SAMPLE_CATALOG_ITEMS, []);

  const handleClearCatalogOnly = () => {
    askConfirmation(
      "XÁC NHẬN XÓA DANH MỤC HÀNG HÓA",
      "Bạn có chắc chắn muốn XÓA TOÀN BỘ DANH MỤC MẶT HÀNG (CATALOG) và Nhóm hàng?\n\nLưu ý: Thao tác này sẽ xóa toàn bộ các mặt hàng mẫu tổng nhưng KHÔNG xóa tồn kho thực tế và nhật ký giao dịch.",
      async () => {
        setCatalogItems([]);
        setCategories([]);

        try {
          await clearCollection('npp_catalog_items');
          const snap = await getDocs(collection(db, 'npp_catalog_items'));
          if (snap.docs.length > 0) {
            const batch = writeBatch(db);
            snap.docs.forEach(d => batch.delete(d.ref));
            await batch.commit();
          }
        } catch (e) {
          console.error('Lỗi khi xóa dữ liệu catalog Firestore:', e);
        }

        setNoticeMsg({
          type: 'success',
          text: 'Đã xóa sạch thành công toàn bộ danh mục hàng hóa và nhóm hàng trên Cloud Database!'
        });
      }
    );
  };

  const handleClearInventoryOnly = () => {
    askConfirmation(
      "XÁC NHẬN XÓA TỒN KHO & GIAO DỊCH",
      "Bạn có chắc chắn muốn XÓA SẠCH SẢN PHẨM TỒN KHO & CÁC PHIẾU GIAO DỊCH?\n\nThao tác này giữ nguyên Danh mục hàng hóa tổng và Nhóm hàng để bạn không phải khai báo lại từ đầu.",
      async () => {
        setProducts([]);
        setTransactions([]);
        setInboundRows([]);
        setOutboundRows([]);

        try {
          await clearCollection('npp_products');
          await clearCollection('npp_transactions');

          const prodSnap = await getDocs(collection(db, 'npp_products'));
          const txSnap = await getDocs(collection(db, 'npp_transactions'));
          
          if (prodSnap.docs.length > 0) {
            const batch1 = writeBatch(db);
            prodSnap.docs.forEach(d => batch1.delete(d.ref));
            await batch1.commit();
          }

          if (txSnap.docs.length > 0) {
            const batch2 = writeBatch(db);
            txSnap.docs.forEach(d => batch2.delete(d.ref));
            await batch2.commit();
          }
        } catch (e) {
          console.error('Lỗi khi xóa dữ liệu inventory Firestore:', e);
        }

        setNoticeMsg({
          type: 'success',
          text: 'Đã xóa sạch tồn kho thực tế và nhật ký giao dịch thành công trên Cloud Database!'
        });
      }
    );
  };

  const handleClearAllData = () => {
    askConfirmation(
      "XÁC NHẬN XÓA SẠCH DỮ LIỆU MẪU & TỒN KHO",
      "Bạn có chắc chắn muốn XÓA SẠCH TẤT CẢ DỮ LIỆU MẪU, DANH MỤC MẶT HÀNG, SẢN PHẨM TỒN KHO & PHIẾU KHO trong Phân hệ Kho NPP?\n\nThao tác này sẽ xóa toàn bộ Nhóm hàng, Danh mục mặt hàng, Tồn kho, Phiếu nhập/xuất và Nhật ký giao dịch.",
      async () => {
        setCategories([]);
        setCatalogItems([]);
        setProducts([]);
        setTransactions([]);
        setInboundRows([]);
        setOutboundRows([]);

        try {
          await clearCollection('npp_catalog_items');
          await clearCollection('npp_products');
          await clearCollection('npp_transactions');

          const catSnap = await getDocs(collection(db, 'npp_catalog_items'));
          const prodSnap = await getDocs(collection(db, 'npp_products'));
          const txSnap = await getDocs(collection(db, 'npp_transactions'));

          if (catSnap.docs.length > 0) {
            const batch1 = writeBatch(db);
            catSnap.docs.forEach(d => batch1.delete(d.ref));
            await batch1.commit();
          }

          if (prodSnap.docs.length > 0) {
            const batch2 = writeBatch(db);
            prodSnap.docs.forEach(d => batch2.delete(d.ref));
            await batch2.commit();
          }

          if (txSnap.docs.length > 0) {
            const batch3 = writeBatch(db);
            txSnap.docs.forEach(d => batch3.delete(d.ref));
            await batch3.commit();
          }
        } catch (e) {
          console.error('Lỗi khi xóa dữ liệu Firestore:', e);
        }

        setNoticeMsg({
          type: 'success',
          text: 'Đã xóa sạch thành công toàn bộ dữ liệu mẫu, danh mục mặt hàng, tồn kho và các phiếu kho trên Cloud Database!'
        });
      }
    );
  };

  const handleSyncDefaultCatalog = () => {
    askConfirmation(
      "XÁC NHẬN NẠP LẠI DỮ LIỆU MẪU",
      "Bạn có muốn nạp lại danh sách Nhóm hàng & Mặt hàng mẫu mặc định vào Hệ thống?",
      () => {
        setCategories(prev => {
          const set = new Set([...DEFAULT_SAMPLE_CATEGORIES, ...prev]);
          return Array.from(set);
        });

        setCatalogItems(prev => {
          const map = new Map<string, NPPCatalogItem>();
          DEFAULT_SAMPLE_CATALOG_ITEMS.forEach(item => {
            map.set(item.name.toLowerCase().trim(), item);
          });
          prev.forEach(item => {
            if (item.name) {
              map.set(item.name.toLowerCase().trim(), item);
            }
          });
          return Array.from(map.values());
        });

        setNoticeMsg({
          type: 'success',
          text: 'Đã tải và đồng bộ thành công danh mục Nhóm hàng và Mặt hàng mẫu vào Hệ thống!'
        });
      }
    );
  };

  const allCategoryOptions = useMemo(() => {
    const set = new Set<string>();
    categories.forEach(c => c && set.add(c.trim()));
    catalogItems.forEach(i => i.category && set.add(i.category.trim()));
    if (set.size === 0) {
      DEFAULT_SAMPLE_CATEGORIES.forEach(c => c && set.add(c.trim()));
    }
    products.forEach(p => p.category && set.add(p.category.trim()));
    return Array.from(set).filter(Boolean).sort();
  }, [categories, catalogItems, products]);

  const allCatalogItemOptions = useMemo(() => {
    const map = new Map<string, any>();
    const seenCodes = new Set<string>();

    const baseItems = catalogItems.length > 0 ? catalogItems : sampleCatalogItems;

    // 1. Primary Catalog items (from user's catalog if available, else sample catalog)
    baseItems.forEach(item => {
      if (item.name) {
        const nameKey = item.name.toLowerCase().trim();
        const codeKey = (item.code || '').toLowerCase().trim();
        map.set(nameKey, {
          id: item.id,
          code: item.code || '',
          name: item.name,
          category: item.category || '',
          unit: item.unit || 'Đơn vị',
          defaultWarehouse: item.defaultWarehouse || 'Kho A',
          defaultLoc: item.defaultLoc || 'Chung'
        });
        if (codeKey) seenCodes.add(codeKey);
      }
    });

    // 2. Products in stock (only add if product name and code are not already in catalog)
    products.forEach(p => {
      if (p.name) {
        const nameKey = p.name.toLowerCase().trim();
        const codeKey = (p.code || '').toLowerCase().trim();

        if (!map.has(nameKey) && (!codeKey || !seenCodes.has(codeKey))) {
          map.set(nameKey, {
            id: p.id,
            code: p.code || '',
            name: p.name,
            category: p.category || '',
            unit: p.unit || 'Đơn vị',
            defaultWarehouse: p.warehouse || 'Kho A',
            defaultLoc: p.location || 'Chung'
          });
          if (codeKey) seenCodes.add(codeKey);
        }
      }
    });

    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [catalogItems, products, sampleCatalogItems]);

  // Pre-computed index for fast batch stock lookup (FEFO)
  const batchStockIndex = useMemo(() => {
    const index = new Map<string, Map<string, { batchCode: string; expiryDate: string; stock: number; warehouse: string }>>();

    transactions.forEach(t => {
      const tCode = (t.itemCode || '').trim().toLowerCase();
      const tName = (t.itemName || '').trim().toLowerCase();
      const rawBatch = (t.batchCode || 'N/A').trim() || 'N/A';
      const wh = t.warehouse || 'Kho A';
      const qty = Number(t.quantity) || 0;
      const typeLower = (t.type || '').toLowerCase();

      let change = 0;
      if (typeLower === 'inbound' || typeLower === 'return') change = qty;
      else if (typeLower === 'outbound' || typeLower === 'damaged') change = -qty;

      const keys = new Set<string>();
      if (tCode) keys.add(tCode);
      if (tName) keys.add(tName);

      keys.forEach(key => {
        const fullKey = `${key}_${wh}`;
        if (!index.has(fullKey)) index.set(fullKey, new Map());
        const subMap = index.get(fullKey)!;

        const batchKey = rawBatch.toLowerCase();
        if (!subMap.has(batchKey)) {
          subMap.set(batchKey, {
            batchCode: rawBatch,
            expiryDate: t.expiryDate || '',
            stock: 0,
            warehouse: wh
          });
        }
        const entry = subMap.get(batchKey)!;
        entry.stock += change;
        if (!entry.expiryDate && t.expiryDate) {
          entry.expiryDate = t.expiryDate;
        }
      });
    });

    products.forEach(p => {
      const pCode = (p.code || '').trim().toLowerCase();
      const pName = (p.name || '').trim().toLowerCase();
      const rawBatch = (p.batchCode || 'N/A').trim() || 'N/A';
      const wh = p.warehouse || 'Kho A';

      const keys = new Set<string>();
      if (pCode) keys.add(pCode);
      if (pName) keys.add(pName);

      keys.forEach(key => {
        const fullKey = `${key}_${wh}`;
        if (!index.has(fullKey)) index.set(fullKey, new Map());
        const subMap = index.get(fullKey)!;

        const batchKey = rawBatch.toLowerCase();
        if (!subMap.has(batchKey)) {
          subMap.set(batchKey, {
            batchCode: rawBatch,
            expiryDate: p.expiryDate || '',
            stock: p.currentStock ?? p.openingStock ?? 0,
            warehouse: wh
          });
        }
      });
    });

    return index;
  }, [transactions, products]);

  // Helper to compute available batch codes for a given product and warehouse (sorted by FEFO)
  const getAvailableBatches = useCallback((
    productNameOrCode: string,
    warehouse?: string
  ) => {
    if (!productNameOrCode || !productNameOrCode.trim()) return [];

    const rawQuery = productNameOrCode.trim().toLowerCase();
    const cleanQuery = rawQuery.replace(/\[.*?\]/g, '').trim();

    const targetWh = (warehouse && warehouse !== 'all' && warehouse !== 'Tất cả') ? warehouse : null;
    const queryKeys = Array.from(new Set([rawQuery, cleanQuery])).filter(Boolean);

    const resultMap = new Map<string, { batchCode: string; expiryDate: string; stock: number; warehouse: string }>();

    queryKeys.forEach(qKey => {
      if (targetWh) {
        const fullKey = `${qKey}_${targetWh}`;
        const subMap = batchStockIndex.get(fullKey);
        if (subMap) {
          subMap.forEach((val, k) => {
            if (!resultMap.has(k)) resultMap.set(k, { ...val });
          });
        }
      } else {
        batchStockIndex.forEach((subMap, fullKey) => {
          if (fullKey.startsWith(`${qKey}_`)) {
            subMap.forEach((val, k) => {
              if (!resultMap.has(k)) {
                resultMap.set(k, { ...val });
              } else {
                resultMap.get(k)!.stock += val.stock;
              }
            });
          }
        });
      }
    });

    const result = Array.from(resultMap.values()).map(b => {
      const expText = b.expiryDate ? `(HSD: ${b.expiryDate})` : '';
      const whText = (!warehouse || warehouse === 'all' || warehouse === 'Tất cả') ? `[${b.warehouse}] ` : '';
      return {
        batchCode: b.batchCode,
        expiryDate: b.expiryDate,
        stock: b.stock,
        warehouse: b.warehouse,
        value: b.batchCode,
        label: `${whText}Lô: ${b.batchCode} | Tồn: ${b.stock} ${expText}`.trim()
      };
    });

    // Sort FEFO: Batches with stock > 0 first, earliest expiry date first
    result.sort((a, b) => {
      if ((a.stock > 0) !== (b.stock > 0)) {
        return a.stock > 0 ? -1 : 1;
      }
      if (!a.expiryDate && !b.expiryDate) return a.batchCode.localeCompare(b.batchCode);
      if (!a.expiryDate) return 1;
      if (!b.expiryDate) return -1;
      return a.expiryDate.localeCompare(b.expiryDate);
    });

    return result;
  }, [batchStockIndex]);

  // HANDLERS FOR PHIẾU NHẬP KHO
  const addInboundRow = () => {
    setInboundRows(prev => [
      ...prev,
      {
        id: `ir-${Date.now()}`,
        category: 'Tất cả',
        productName: '',
        code: '',
        warehouse: selectedWarehouse !== 'all' ? selectedWarehouse : 'Kho C',
        location: '- Chọn -',
        quantity: 1,
        batchCode: '',
        importDate: format(new Date(), "yyyy-MM-dd'T'HH:mm:ss"),
        expiryDate: '',
        noExpiry: true,
        notes: ''
      }
    ]);
  };

  const removeInboundRow = useCallback((id: string) => {
    setInboundRows(prev => prev.filter(r => r.id !== id));
  }, []);

  const updateInboundRow = useCallback((id: string, field: string, value: any, opt?: any) => {
    setInboundRows(prev =>
      prev.map(r => {
        if (r.id !== id) return r;
        const updated = { ...r, [field]: value };

        // Auto-fill metadata when selecting/typing matching product name, only if name actually changed
        if (field === 'productName' && typeof value === 'string' && value.trim() && value !== r.productName) {
          const valLower = value.trim().toLowerCase();
          const matched = (opt && (opt.category || opt.defaultWarehouse || opt.defaultLoc || opt.code))
            ? opt
            : allCatalogItemOptions.find(
                i => i.name.toLowerCase().trim() === valLower || (i.code && i.code.toLowerCase().trim() === valLower)
              );

          if (matched) {
            updated.productName = matched.name || matched.value || value;
            if (matched.category) updated.category = matched.category;
            if (matched.code) updated.code = matched.code;
            if (matched.defaultWarehouse) updated.warehouse = matched.defaultWarehouse;
            if (matched.defaultLoc) updated.location = matched.defaultLoc;
            if (matched.unit) updated.unit = matched.unit;

            // Auto-fill or suggest batch
            const available = getAvailableBatches(matched.name || value, matched.defaultWarehouse || r.warehouse);
            if (available.length > 0 && available[0].batchCode) {
              updated.batchCode = available[0].batchCode;
              if (available[0].expiryDate) {
                updated.expiryDate = available[0].expiryDate;
                updated.noExpiry = false;
              }
            } else if (!updated.batchCode) {
              updated.batchCode = format(new Date(), 'ddMMyy');
            }
          }
        }

        // Auto-fill HSD when batchCode changes
        if (field === 'batchCode') {
          updated.batchCode = value;
          if (opt && opt.expiryDate) {
            updated.expiryDate = opt.expiryDate;
            updated.noExpiry = false;
          } else {
            const available = getAvailableBatches(r.productName, r.warehouse);
            const matchedBatch = available.find(b => b.batchCode.toLowerCase().trim() === String(value).toLowerCase().trim());
            if (matchedBatch && matchedBatch.expiryDate) {
              updated.expiryDate = matchedBatch.expiryDate;
              updated.noExpiry = false;
            }
          }
        }

        // Auto-fill when category changes
        if (field === 'category' && typeof value === 'string') {
          const catTrim = value.trim();
          if (catTrim && catTrim !== 'Tất cả') {
            const catLower = catTrim.toLowerCase();
            const itemsInCat = allCatalogItemOptions.filter(
              i => i.category && i.category.trim().toLowerCase() === catLower
            );
            if (itemsInCat.length > 0) {
              const currentItemValid = itemsInCat.some(
                i => i.name.toLowerCase().trim() === (r.productName || '').toLowerCase().trim()
              );
              if (!currentItemValid && itemsInCat.length === 1) {
                const matched = itemsInCat[0];
                updated.productName = matched.name;
                if (matched.category) updated.category = matched.category;
                if (matched.code) updated.code = matched.code;
                if (matched.defaultWarehouse) updated.warehouse = matched.defaultWarehouse;
                if (matched.defaultLoc) updated.location = matched.defaultLoc;
                if (matched.unit) updated.unit = matched.unit;
              }
            }
          }
        }

        return updated;
      })
    );
  }, [allCatalogItemOptions, getAvailableBatches]);

  const addQuickCatalogItemToInbound = (item: any) => {
    setInboundRows(prev => [
      ...prev,
      {
        id: `ir-${Date.now()}`,
        category: item.category || 'Tất cả',
        productName: item.name,
        code: item.code || '',
        warehouse: item.defaultWarehouse || (selectedWarehouse !== 'all' ? selectedWarehouse : 'Kho C'),
        location: item.defaultLoc || '- Chọn -',
        quantity: 1,
        batchCode: item.batchCode || format(new Date(), 'ddMMyy'),
        importDate: format(new Date(), "yyyy-MM-dd'T'HH:mm:ss"),
        expiryDate: item.expiryDate || '',
        noExpiry: !item.expiryDate,
        notes: ''
      }
    ]);
    setNoticeMsg({ type: 'info', text: `Đã thêm "${item.name}" vào phiếu nhập!` });
  };

  const addQuickCatalogItemToOutbound = (item: any) => {
    setOutboundRows(prev => [
      ...prev,
      {
        id: `or-${Date.now()}`,
        warehouse: item.defaultWarehouse || (selectedWarehouse !== 'all' ? selectedWarehouse : 'Kho C'),
        location: item.defaultLoc || 'Chung',
        category: item.category || 'Tất cả',
        productName: item.name,
        itemCode: item.code || '',
        quantity: 1,
        batchCode: item.batchCode || format(new Date(), 'ddMMyy'),
        expiryDate: item.expiryDate || '',
        reason: exportReasons[0] || 'Xuất Bán lẻ',
        notes: ''
      }
    ]);
    setNoticeMsg({ type: 'info', text: `Đã thêm "${item.name}" vào phiếu xuất!` });
  };

  const confirmInbound = async () => {
    if (inboundRows.length === 0) {
      setNoticeMsg({ type: 'error', text: 'Vui lòng thêm ít nhất 1 mặt hàng để nhập kho!' });
      return;
    }

    try {
      const batch = writeBatch(db);
      const newCatalogItemsToAdd: NPPCatalogItem[] = [];
      const newTransactionsToAdd: NPPTransaction[] = [];

      // Clone products list for state update
      let localProducts = [...products];

      for (const row of inboundRows) {
        if (!row.productName) continue;
        const prodNameTrim = row.productName.trim();
        const catTrim = (row.category && row.category !== 'Tất cả') ? row.category.trim() : 'TỔNG HỢP';
        const wh = row.warehouse || 'Kho C';
        const loc = row.location !== '- Chọn -' ? row.location : 'Chung';
        const qty = Number(row.quantity) || 1;
        const batchCode = row.batchCode || 'N/A';
        const expDate = row.noExpiry ? '' : (row.expiryDate || '');
        const impDate = row.importDate ? row.importDate.replace('T', ' ') : format(new Date(), 'yyyy-MM-dd HH:mm:ss');

        if (catTrim !== 'TỔNG HỢP' && !categories.includes(catTrim)) {
          setCategories(prev => prev.includes(catTrim) ? prev : [...prev, catTrim]);
        }

        const existingCatItem = allCatalogItemOptions.find(i => 
          (i.code && i.code.toLowerCase() === (row.code || '').toLowerCase()) ||
          i.name.toLowerCase() === prodNameTrim.toLowerCase()
        );
        const itemCode = row.code || existingCatItem?.code || 'SP-' + Math.random().toString(36).substring(2, 6).toUpperCase();
        const itemCodeName = `[${itemCode}] ${prodNameTrim}`;
        const itemUnit = row.unit || existingCatItem?.unit || 'Chai';

        // 1. Save or Update Catalog Item in Firestore npp_catalog_items
        const catRef = doc(db, 'npp_catalog_items', 'cat_' + Math.random().toString(36).substring(2, 15).toUpperCase());
        const newCatItem: NPPCatalogItem = {
          id: existingCatItem?.id || catRef.id,
          category: catTrim,
          code: itemCode,
          name: prodNameTrim,
          unit: itemUnit,
          defaultWarehouse: wh,
          defaultLoc: loc,
          expiryDate: expDate
        };
        newCatalogItemsToAdd.push(newCatItem);
        batch.set(doc(db, 'npp_catalog_items', newCatItem.id), {
          ...newCatItem,
          createdAt: Date.now()
        });

        // 2. Create Transaction record in npp_transactions (Tab 3)
        const performerName = userProfile?.displayName || userProfile?.email || currentUser?.email || 'Nguyễn Đình Trí (NPP)';
        const txDocRef = doc(db, 'npp_transactions', 'tx_' + Math.random().toString(36).substring(2, 15).toUpperCase());
        const txCode = 'PN-' + Math.random().toString(36).substring(2, 8).toUpperCase();
        const now = Date.now();
        const txData: NPPTransaction = {
          id: txDocRef.id,
          code: txCode,
          type: 'inbound',
          timestamp: impDate,
          warehouse: wh,
          location: loc,
          itemCode: itemCode,
          itemName: prodNameTrim,
          itemCodeName: itemCodeName,
          quantity: qty,
          unit: itemUnit,
          batchCode: batchCode,
          expiryDate: expDate,
          notes: row.notes || 'Nhập kho tự động',
          createdBy: performerName,
          performedBy: performerName,
          createdAt: now,
          documentUrl: inboundDoc?.url || '',
          documentName: inboundDoc?.name || ''
        };

        batch.set(txDocRef, txData);
        newTransactionsToAdd.push(txData);
      }

      // 3. Recalculate Product Stock from Transaction Journal (Existing + New)
      const affectedCombs = new Map<string, { itemCode: string; warehouse: string; prodNameTrim: string; catTrim: string; itemUnit: string; batchCode: string; expDate: string; impDate: string; location: string }>();
      for (const tx of newTransactionsToAdd) {
        const key = `${tx.itemCode}_${tx.warehouse}`;
        if (!affectedCombs.has(key)) {
          const matchingRow = inboundRows.find(r => r.code === tx.itemCode || r.productName === tx.itemName);
          const catTrim = (matchingRow?.category && matchingRow?.category !== 'Tất cả') ? matchingRow.category.trim() : 'TỔNG HỢP';
          affectedCombs.set(key, {
            itemCode: tx.itemCode,
            warehouse: tx.warehouse,
            prodNameTrim: tx.itemName,
            catTrim,
            itemUnit: tx.unit || 'Chai',
            batchCode: tx.batchCode || 'N/A',
            expDate: tx.expiryDate || '',
            impDate: tx.timestamp,
            location: tx.location || 'Chung'
          });
        }
      }

      // Group existing transactions by itemCode_warehouse for fast O(1) stock calculation
      const existingTxGroup = new Map<string, { inbound: number; outbound: number }>();
      transactions.forEach(t => {
        const key = `${t.itemCode}_${t.warehouse}`;
        if (!existingTxGroup.has(key)) existingTxGroup.set(key, { inbound: 0, outbound: 0 });
        const entry = existingTxGroup.get(key)!;
        const qty = Number(t.quantity) || 0;
        if (t.type === 'inbound' || t.type === 'return') entry.inbound += qty;
        else if (t.type === 'outbound' || t.type === 'damaged') entry.outbound += qty;
      });

      const newTxGroup = new Map<string, { inbound: number; outbound: number }>();
      newTransactionsToAdd.forEach(t => {
        const key = `${t.itemCode}_${t.warehouse}`;
        if (!newTxGroup.has(key)) newTxGroup.set(key, { inbound: 0, outbound: 0 });
        const entry = newTxGroup.get(key)!;
        const qty = Number(t.quantity) || 0;
        if (t.type === 'inbound') entry.inbound += qty;
      });

      for (const [key, details] of affectedCombs) {
        const { itemCode, warehouse, prodNameTrim, catTrim, itemUnit, batchCode, expDate, impDate, location } = details;

        const existingProd = localProducts.find(p =>
          (p.code && p.code === itemCode && p.warehouse === warehouse) ||
          (p.name.toLowerCase() === prodNameTrim.toLowerCase() && p.warehouse === warehouse)
        );

        const oldTx = existingTxGroup.get(key) || { inbound: 0, outbound: 0 };
        const newTx = newTxGroup.get(key) || { inbound: 0, outbound: 0 };

        const inboundTotal = oldTx.inbound + newTx.inbound;
        const outboundTotal = oldTx.outbound + newTx.outbound;
        const openingStock = existingProd ? (Number(existingProd.openingStock) || 0) : 0;
        const currentStock = openingStock + inboundTotal - outboundTotal;

        if (existingProd) {
          const updatedProd: NPPProduct = {
            ...existingProd,
            unit: itemUnit || existingProd.unit,
            inboundTotal,
            outboundTotal,
            currentStock,
            batchCode: batchCode !== 'N/A' ? batchCode : existingProd.batchCode,
            expiryDate: expDate || existingProd.expiryDate,
            hasExpiry: !!(expDate || existingProd.expiryDate),
            importDate: impDate
          };
          localProducts = localProducts.map(p => p.id === existingProd.id ? updatedProd : p);

          const prodDocRef = doc(db, 'npp_products', existingProd.id);
          batch.update(prodDocRef, {
            unit: itemUnit || existingProd.unit,
            inboundTotal,
            outboundTotal,
            currentStock,
            batchCode: batchCode !== 'N/A' ? batchCode : existingProd.batchCode,
            expiryDate: expDate || existingProd.expiryDate,
            hasExpiry: !!(expDate || existingProd.expiryDate),
            importDate: impDate
          });
        } else {
          const prodDocRef = doc(db, 'npp_products', 'prod_' + Math.random().toString(36).substring(2, 15).toUpperCase());
          const newProd: NPPProduct = {
            id: prodDocRef.id,
            category: catTrim,
            code: itemCode,
            name: prodNameTrim,
            unit: itemUnit,
            warehouse: warehouse,
            location,
            openingStock: 0,
            inboundTotal,
            outboundTotal,
            currentStock,
            batchCode,
            expiryDate: expDate,
            hasExpiry: !!expDate,
            importDate: impDate
          };
          localProducts.unshift(newProd);

          batch.set(prodDocRef, {
            ...newProd,
            createdAt: Date.now()
          });
        }
      }

      // ⚡ INSTANT OPTIMISTIC UI UPDATE: Update React state immediately!
      setProducts(localProducts);
      if (newCatalogItemsToAdd.length > 0) {
        setCatalogItems(prev => {
          const existingMap = new Map(prev.map(item => [(item.code || item.name).toUpperCase(), item]));
          newCatalogItemsToAdd.forEach(newItem => {
            existingMap.set((newItem.code || newItem.name).toUpperCase(), newItem);
          });
          return Array.from(existingMap.values());
        });
      }
      if (newTransactionsToAdd.length > 0) {
        setTransactions(prev => [...newTransactionsToAdd, ...prev]);
      }

      setNoticeMsg({ type: 'success', text: '⚡ Nhập kho thành công! Nhật ký giao dịch Tab 3 & tồn kho đã cập nhật tức thì.' });
      setInboundRows([]);
      setInboundDoc(null);

      // ⚡ Async background commit to Firestore without blocking the user
      batch.commit().catch(err => {
        console.error('Background Firestore inbound batch commit error:', err);
      });
    } catch (e: any) {
      console.error('Lỗi khi nhập kho:', e);
      setNoticeMsg({ type: 'error', text: 'Lỗi khi nhập kho: ' + (e?.message || String(e)) });
    }
  };

  // HANDLERS FOR PHIẾU XUẤT KHO
  const addOutboundRow = () => {
    setOutboundRows(prev => [
      ...prev,
      {
        id: `or-${Date.now()}`,
        warehouse: 'Kho A',
        location: 'Kho A',
        category: 'Tất cả',
        productName: '',
        itemCode: '',
        batchCode: '',
        expiryDate: '',
        quantity: 1,
        reason: exportReasons[0] || 'Xuất Bán lẻ',
        notes: ''
      }
    ]);
  };

  const removeOutboundRow = useCallback((id: string) => {
    setOutboundRows(prev => prev.filter(r => r.id !== id));
  }, []);

  const updateOutboundRow = useCallback((id: string, field: string, value: any, opt?: any) => {
    setOutboundRows(prev =>
      prev.map(r => {
        if (r.id !== id) return r;
        const updated = { ...r, [field]: value };

        // Auto-fill metadata when selecting/typing matching product name, only if name actually changed
        if (field === 'productName' && typeof value === 'string' && value.trim() && value !== r.productName) {
          const valLower = value.trim().toLowerCase();
          const matched = (opt && (opt.category || opt.defaultWarehouse || opt.defaultLoc || opt.code))
            ? opt
            : allCatalogItemOptions.find(
                i => i.name.toLowerCase().trim() === valLower || (i.code && i.code.toLowerCase().trim() === valLower)
              );

          if (matched) {
            updated.productName = matched.name || matched.value || value;
            if (matched.category) updated.category = matched.category;
            if (matched.code || matched.itemCode) updated.itemCode = matched.code || matched.itemCode;
            if (matched.defaultWarehouse) updated.warehouse = matched.defaultWarehouse;
            if (matched.defaultLoc) updated.location = matched.defaultLoc;
            if (matched.unit) updated.unit = matched.unit;

            // FEFO Auto-pick batch code (earliest expiring batch with stock > 0)
            const available = getAvailableBatches(matched.name || value, matched.defaultWarehouse || r.warehouse);
            const fefoBatch = available.find(b => b.stock > 0) || available[0];
            if (fefoBatch) {
              updated.batchCode = fefoBatch.batchCode;
              if (fefoBatch.expiryDate) {
                updated.expiryDate = fefoBatch.expiryDate;
              }
            }
          }
        }

        // Auto-fill HSD when batchCode changes
        if (field === 'batchCode') {
          updated.batchCode = value;
          if (opt && opt.expiryDate) {
            updated.expiryDate = opt.expiryDate;
          } else {
            const available = getAvailableBatches(r.productName || r.itemCode, r.warehouse);
            const matchedBatch = available.find(b => b.batchCode.toLowerCase().trim() === String(value).toLowerCase().trim());
            if (matchedBatch && matchedBatch.expiryDate) {
              updated.expiryDate = matchedBatch.expiryDate;
            }
          }
        }

        // Auto-fill when category changes
        if (field === 'category' && typeof value === 'string') {
          const catTrim = value.trim();
          if (catTrim && catTrim !== 'Tất cả') {
            const catLower = catTrim.toLowerCase();
            const itemsInCat = allCatalogItemOptions.filter(
              i => i.category && i.category.trim().toLowerCase() === catLower
            );
            if (itemsInCat.length > 0) {
              const currentItemValid = itemsInCat.some(
                i => i.name.toLowerCase().trim() === (r.productName || '').toLowerCase().trim()
              );
              if (!currentItemValid && itemsInCat.length === 1) {
                const matched = itemsInCat[0];
                updated.productName = matched.name;
                if (matched.category) updated.category = matched.category;
                if (matched.code) updated.itemCode = matched.code;
                if (matched.defaultWarehouse) updated.warehouse = matched.defaultWarehouse;
                if (matched.defaultLoc) updated.location = matched.defaultLoc;
                if (matched.unit) updated.unit = matched.unit;
              }
            }
          }
        }

        return updated;
      })
    );
  }, [allCatalogItemOptions, getAvailableBatches]);

  const confirmOutbound = async () => {
    if (outboundRows.length === 0) {
      setNoticeMsg({ type: 'error', text: 'Vui lòng thêm ít nhất 1 dòng phiếu xuất!' });
      return;
    }

    try {
      const batch = writeBatch(db);
      const newCatalogItemsToAdd: NPPCatalogItem[] = [];
      const newTransactionsToAdd: NPPTransaction[] = [];

      let localProducts = [...products];

      // 1. Validate stocks first
      for (const row of outboundRows) {
        if (!row.productName && !row.itemCode) continue;
        const prodNameTrim = (row.productName || row.itemCode || '').trim();
        const wh = row.warehouse || 'Kho A';
        const qty = Number(row.quantity) || 1;

        const existingCatItem = allCatalogItemOptions.find(i => 
          (i.code && i.code.toLowerCase() === (row.itemCode || '').toLowerCase()) ||
          i.name.toLowerCase() === prodNameTrim.toLowerCase()
        );
        const itemCode = row.itemCode || existingCatItem?.code || 'SP-' + Math.random().toString(36).substring(2, 6).toUpperCase();

        const existingProd = localProducts.find(p =>
          p.warehouse === wh && (
            (p.code && p.code.toLowerCase() === itemCode.toLowerCase()) ||
            p.name.toLowerCase() === prodNameTrim.toLowerCase()
          )
        );

        const currentAvailableStock = existingProd ? (existingProd.currentStock || 0) : 0;
        if (currentAvailableStock < qty) {
          setNoticeMsg({ 
            type: 'error', 
            text: `Mặt hàng "${prodNameTrim}" tại kho "${wh}" chỉ còn tồn ${currentAvailableStock} ${row.unit || existingCatItem?.unit || 'Chai'}, không đủ số lượng ${qty} để xuất kho!` 
          });
          return;
        }
      }

      // 2. Prepare transactions & catalog items
      for (const row of outboundRows) {
        if (!row.productName && !row.itemCode) continue;
        const prodNameTrim = (row.productName || row.itemCode || '').trim();
        const catTrim = (row.category && row.category !== 'Tất cả') ? row.category.trim() : 'TỔNG HỢP';
        const wh = row.warehouse || 'Kho A';
        const loc = row.location || 'Chung';
        const qty = Number(row.quantity) || 1;
        const batchCode = row.batchCode || 'N/A';
        const expDate = row.expiryDate || '';
        const txTime = outboundTime ? outboundTime.replace('T', ' ') : format(new Date(), 'yyyy-MM-dd HH:mm:ss');

        if (catTrim !== 'TỔNG HỢP' && !categories.includes(catTrim)) {
          setCategories(prev => prev.includes(catTrim) ? prev : [...prev, catTrim]);
        }

        const existingCatItem = allCatalogItemOptions.find(i => 
          (i.code && i.code.toLowerCase() === (row.itemCode || '').toLowerCase()) ||
          i.name.toLowerCase() === prodNameTrim.toLowerCase()
        );
        const itemCode = row.itemCode || existingCatItem?.code || 'SP-' + Math.random().toString(36).substring(2, 6).toUpperCase();
        const itemCodeName = `[${itemCode}] ${prodNameTrim}`;
        const itemUnit = row.unit || existingCatItem?.unit || 'Chai';

        // 2.1 Save or Update Catalog Item in Firestore npp_catalog_items
        const catRef = doc(db, 'npp_catalog_items', 'cat_' + Math.random().toString(36).substring(2, 15).toUpperCase());
        const newCatItem: NPPCatalogItem = {
          id: existingCatItem?.id || catRef.id,
          category: catTrim,
          code: itemCode,
          name: prodNameTrim,
          unit: itemUnit,
          defaultWarehouse: wh,
          defaultLoc: loc,
          expiryDate: expDate
        };
        newCatalogItemsToAdd.push(newCatItem);
        batch.set(doc(db, 'npp_catalog_items', newCatItem.id), {
          ...newCatItem,
          createdAt: Date.now()
        });

        // 2.2 Create Transaction record in npp_transactions (Tab 3)
        const performerName = userProfile?.displayName || userProfile?.email || currentUser?.email || 'Nguyễn Đình Trí (NPP)';
        const txDocRef = doc(db, 'npp_transactions', 'tx_' + Math.random().toString(36).substring(2, 15).toUpperCase());
        const txCode = 'PX-' + Math.random().toString(36).substring(2, 8).toUpperCase();
        const now = Date.now();
        const txData: NPPTransaction = {
          id: txDocRef.id,
          code: txCode,
          type: 'outbound',
          timestamp: txTime,
          warehouse: wh,
          location: loc,
          itemCode: itemCode,
          itemName: prodNameTrim,
          itemCodeName: itemCodeName,
          quantity: qty,
          unit: itemUnit,
          batchCode: batchCode,
          expiryDate: expDate,
          reason: row.reason || 'Xuất kho',
          notes: row.notes || 'Xuất kho hệ thống',
          createdBy: performerName,
          performedBy: performerName,
          createdAt: now,
          documentUrl: outboundDoc?.url || '',
          documentName: outboundDoc?.name || '',
          proofImageUrl: row.proofImageUrl || outboundDoc?.url || '',
          proofImageName: row.proofImageName || outboundDoc?.name || ''
        };

        batch.set(txDocRef, txData);
        newTransactionsToAdd.push(txData);
      }

      // 3. Group new transactions by (itemCode, warehouse) to recalculate and update products
      const affectedCombs = new Map<string, { itemCode: string; warehouse: string; prodNameTrim: string; catTrim: string; itemUnit: string; batchCode: string; expDate: string; impDate: string; location: string }>();
      for (const tx of newTransactionsToAdd) {
        const key = `${tx.itemCode}_${tx.warehouse}`;
        if (!affectedCombs.has(key)) {
          const matchingRow = outboundRows.find(r => r.itemCode === tx.itemCode || r.productName === tx.itemName);
          const catTrim = (matchingRow?.category && matchingRow?.category !== 'Tất cả') ? matchingRow.category.trim() : 'TỔNG HỢP';
          affectedCombs.set(key, {
            itemCode: tx.itemCode,
            warehouse: tx.warehouse,
            prodNameTrim: tx.itemName,
            catTrim,
            itemUnit: tx.unit || 'Chai',
            batchCode: tx.batchCode || 'N/A',
            expDate: tx.expiryDate || '',
            impDate: tx.timestamp,
            location: tx.location || 'Chung'
          });
        }
      }

      // Group existing transactions by itemCode_warehouse for fast O(1) calculation
      const existingTxGroup = new Map<string, { inbound: number; outbound: number }>();
      transactions.forEach(t => {
        const key = `${t.itemCode}_${t.warehouse}`;
        if (!existingTxGroup.has(key)) existingTxGroup.set(key, { inbound: 0, outbound: 0 });
        const entry = existingTxGroup.get(key)!;
        const qty = Number(t.quantity) || 0;
        if (t.type === 'inbound' || t.type === 'return') entry.inbound += qty;
        else if (t.type === 'outbound' || t.type === 'damaged') entry.outbound += qty;
      });

      const newTxGroup = new Map<string, { inbound: number; outbound: number }>();
      newTransactionsToAdd.forEach(t => {
        const key = `${t.itemCode}_${t.warehouse}`;
        if (!newTxGroup.has(key)) newTxGroup.set(key, { inbound: 0, outbound: 0 });
        const entry = newTxGroup.get(key)!;
        const qty = Number(t.quantity) || 0;
        if (t.type === 'outbound') entry.outbound += qty;
      });

      for (const [key, details] of affectedCombs) {
        const { itemCode, warehouse, prodNameTrim, catTrim, itemUnit, batchCode, expDate, impDate, location } = details;

        const existingProd = localProducts.find(p =>
          (p.code && p.code === itemCode && p.warehouse === warehouse) ||
          (p.name.toLowerCase() === prodNameTrim.toLowerCase() && p.warehouse === warehouse)
        );

        const oldTx = existingTxGroup.get(key) || { inbound: 0, outbound: 0 };
        const newTx = newTxGroup.get(key) || { inbound: 0, outbound: 0 };

        const inboundTotal = oldTx.inbound + newTx.inbound;
        const outboundTotal = oldTx.outbound + newTx.outbound;
        const openingStock = existingProd ? (Number(existingProd.openingStock) || 0) : 0;
        const currentStock = openingStock + inboundTotal - outboundTotal;

        if (existingProd) {
          const updatedProd: NPPProduct = {
            ...existingProd,
            unit: itemUnit || existingProd.unit,
            inboundTotal,
            outboundTotal,
            currentStock
          };
          localProducts = localProducts.map(p => p.id === existingProd.id ? updatedProd : p);

          const prodDocRef = doc(db, 'npp_products', existingProd.id);
          batch.update(prodDocRef, {
            unit: itemUnit || existingProd.unit,
            inboundTotal,
            outboundTotal,
            currentStock
          });
        } else {
          const prodDocRef = doc(db, 'npp_products', 'prod_' + Math.random().toString(36).substring(2, 15).toUpperCase());
          const newProd: NPPProduct = {
            id: prodDocRef.id,
            category: catTrim,
            code: itemCode,
            name: prodNameTrim,
            unit: itemUnit,
            warehouse: warehouse,
            location,
            openingStock: 0,
            inboundTotal,
            outboundTotal,
            currentStock,
            batchCode,
            expiryDate: expDate,
            hasExpiry: !!expDate,
            importDate: impDate
          };
          localProducts.unshift(newProd);

          batch.set(prodDocRef, {
            ...newProd,
            createdAt: Date.now()
          });
        }
      }

      // ⚡ INSTANT OPTIMISTIC UI UPDATE: Update React state immediately!
      setProducts(localProducts);
      if (newCatalogItemsToAdd.length > 0) {
        setCatalogItems(prev => {
          const existingMap = new Map(prev.map(item => [(item.code || item.name).toUpperCase(), item]));
          newCatalogItemsToAdd.forEach(newItem => {
            existingMap.set((newItem.code || newItem.name).toUpperCase(), newItem);
          });
          return Array.from(existingMap.values());
        });
      }
      if (newTransactionsToAdd.length > 0) {
        setTransactions(prev => [...newTransactionsToAdd, ...prev]);
      }

      setNoticeMsg({ type: 'success', text: '⚡ Xuất kho thành công! Trừ tồn kho & nhật ký giao dịch Tab 3 đã cập nhật tức thì.' });
      setOutboundRows([]);
      setOutboundDoc(null);

      // ⚡ Async background commit to Firestore without blocking the user
      batch.commit().catch(err => {
        console.error('Background Firestore outbound batch commit error:', err);
      });
    } catch (e: any) {
      console.error('Error confirming outbound:', e);
      setNoticeMsg({ type: 'error', text: 'Lỗi khi xuất kho: ' + (e?.message || String(e)) });
    }
  };

  // HANDLERS FOR EDITING AND DELETING TRANSACTIONS (TAB 3)
  const recalculateAndSyncProductStock = async (
    itemCodeOrName: string,
    warehouse: string,
    txs: NPPTransaction[],
    additionalData?: {
      category?: string;
      unit?: string;
      location?: string;
      batchCode?: string;
      expiryDate?: string;
    }
  ) => {
    if (!itemCodeOrName || !warehouse) return;

    const queryKey = itemCodeOrName.trim().toLowerCase();

    // 1. Find existing product by code or name in this warehouse
    let existingProd = products.find(p => {
      if (p.warehouse !== warehouse) return false;
      const pCode = (p.code || '').trim().toLowerCase();
      const pName = (p.name || '').trim().toLowerCase();
      const pFullName = pCode ? `[${pCode}] ${pName}` : pName;

      return (
        (pCode && pCode === queryKey) ||
        (pName && pName === queryKey) ||
        (pFullName && pFullName === queryKey) ||
        (queryKey.includes(pName) && pName.length > 2)
      );
    });

    // 2. Filter transactions matching this item and warehouse
    const relevantTx = txs.filter(t => {
      if (t.warehouse !== warehouse) return false;
      const tCode = (t.itemCode || '').trim().toLowerCase();
      const tName = (t.itemName || '').trim().toLowerCase();
      const tFullName = (t.itemCodeName || '').trim().toLowerCase();

      if (existingProd) {
        const eCode = (existingProd.code || '').trim().toLowerCase();
        const eName = (existingProd.name || '').trim().toLowerCase();
        if (eCode && tCode && eCode === tCode) return true;
        if (eName && tName && eName === tName) return true;
        if (eName && tFullName.includes(eName)) return true;
      }

      return (
        (tCode && tCode === queryKey) ||
        (tName && tName === queryKey) ||
        (tFullName && tFullName === queryKey) ||
        (queryKey.includes(tName) && tName.length > 2)
      );
    });

    // Sort relevantTx by timestamp descending to find the latest transaction details
    const sortedTx = [...relevantTx].sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''));
    const latestTx = sortedTx[0];

    const inboundTotal = relevantTx
      .filter(t => t.type === 'inbound' || t.type === 'return')
      .reduce((sum, t) => sum + (Number(t.quantity) || 0), 0);

    const outboundTotal = relevantTx
      .filter(t => t.type === 'outbound' || t.type === 'damaged')
      .reduce((sum, t) => sum + (Number(t.quantity) || 0), 0);

    const openingStock = existingProd ? (Number(existingProd.openingStock) || 0) : 0;
    const currentStock = openingStock + inboundTotal - outboundTotal;

    // Derived fields from latest transaction, additionalData, or existing product
    const activeUnit = latestTx?.unit || additionalData?.unit || existingProd?.unit || 'Chai';
    const activeLoc = latestTx?.location || additionalData?.location || existingProd?.location || 'Chung';
    const activeBatch = latestTx?.batchCode || additionalData?.batchCode || existingProd?.batchCode || 'N/A';
    const activeExpDate = latestTx?.expiryDate || additionalData?.expiryDate || existingProd?.expiryDate || '';
    const activeCategory = additionalData?.category || existingProd?.category || 'TỔNG HỢP';
    const hasExpiry = Boolean(activeExpDate && activeExpDate.trim() && activeExpDate !== '-');

    if (existingProd) {
      const updatedProd: NPPProduct = {
        ...existingProd,
        unit: activeUnit,
        location: activeLoc,
        batchCode: activeBatch,
        expiryDate: activeExpDate,
        hasExpiry,
        inboundTotal,
        outboundTotal,
        currentStock
      };

      if (existingProd.id && !existingProd.id.startsWith('p-demo-')) {
        try {
          await updateDoc(doc(db, 'npp_products', existingProd.id), {
            unit: activeUnit,
            location: activeLoc,
            batchCode: activeBatch,
            expiryDate: activeExpDate,
            hasExpiry,
            inboundTotal,
            outboundTotal,
            currentStock
          });
        } catch (e) {
          console.error('Lỗi cập nhật npp_products:', e);
        }
      }

      setProducts(prev => prev.map(p => p.id === existingProd!.id ? updatedProd : p));
    } else if (relevantTx.length > 0) {
      const prodDocRef = doc(db, 'npp_products', 'prod_' + Math.random().toString(36).substring(2, 15).toUpperCase());
      const codeToUse = latestTx?.itemCode || (queryKey.startsWith('sp-') ? queryKey.toUpperCase() : 'SP-' + Math.random().toString(36).substring(2, 6).toUpperCase());
      const nameToUse = latestTx?.itemName || itemCodeOrName;

      const newProd: NPPProduct = {
        id: prodDocRef.id,
        category: activeCategory,
        code: codeToUse,
        name: nameToUse,
        unit: activeUnit,
        warehouse: warehouse,
        location: activeLoc,
        openingStock: 0,
        inboundTotal,
        outboundTotal,
        currentStock,
        batchCode: activeBatch,
        expiryDate: activeExpDate,
        hasExpiry,
        importDate: latestTx?.timestamp || format(new Date(), "yyyy-MM-dd'T'HH:mm:ss")
      };

      try {
        await setDoc(prodDocRef, {
          ...newProd,
          createdAt: Date.now()
        });
      } catch (e) {
        console.error('Lỗi tạo mới npp_products doc:', e);
      }

      setProducts(prev => [newProd, ...prev]);
    }
  };

  const handleDeleteTransaction = (tx: NPPTransaction) => {
    const remainingTxs = transactions.filter(t => t.id !== tx.id);
    setTransactions(remainingTxs);
    setSelectedTxIds(prev => prev.filter(id => id !== tx.id));
    setNoticeMsg({ type: 'success', text: `Đã xóa phiếu [${tx.code}] và cập nhật lại tồn kho!` });

    // Background async sync to Firestore & stock recalculation
    (async () => {
      try {
        if (tx.id && !tx.id.startsWith('tx-demo-')) {
          await deleteDoc(doc(db, 'npp_transactions', tx.id));
        }
        await recalculateAndSyncProductStock(
          tx.itemCode || tx.itemName || tx.itemCodeName,
          tx.warehouse,
          remainingTxs
        );
      } catch (e: any) {
        console.error('Lỗi khi xóa giao dịch trong background:', e);
      }
    })();
  };

  const handleDeleteSelectedTransactions = () => {
    if (selectedTxIds.length === 0) return;
    const deletedTxs = transactions.filter(t => selectedTxIds.includes(t.id));
    const remainingTxs = transactions.filter(t => !selectedTxIds.includes(t.id));

    setTransactions(remainingTxs);
    setSelectedTxIds([]);
    setNoticeMsg({ type: 'success', text: `Đã xóa ${deletedTxs.length} phiếu đã chọn và cập nhật lại tồn kho!` });

    // Background async sync to Firestore & stock recalculation
    (async () => {
      try {
        for (const id of selectedTxIds) {
          if (id && !id.startsWith('tx-demo-')) {
            try {
              await deleteDoc(doc(db, 'npp_transactions', id));
            } catch (e) {
              console.error('Lỗi xóa giao dịch ID:', id, e);
            }
          }
        }

        const affectedCombs = new Map<string, { key: string; warehouse: string }>();
        for (const tx of deletedTxs) {
          const itemKey = tx.itemCode || tx.itemName || tx.itemCodeName;
          const combKey = `${itemKey}_${tx.warehouse}`;
          affectedCombs.set(combKey, { key: itemKey, warehouse: tx.warehouse });
        }

        for (const [_, comb] of affectedCombs) {
          await recalculateAndSyncProductStock(comb.key, comb.warehouse, remainingTxs);
        }
      } catch (e: any) {
        console.error('Lỗi xóa hàng loạt giao dịch trong background:', e);
      }
    })();
  };

  const handleOpenEditTx = (tx: NPPTransaction) => {
    setEditingTx({ ...tx });
    setIsEditTxModalOpen(true);
  };

  const handleSaveEditedTx = () => {
    if (!editingTx) return;

    const oldTx = transactions.find(t => t.id === editingTx.id);

    // Extract / normalize itemCode and itemName
    let itemCode = editingTx.itemCode || '';
    let itemName = editingTx.itemName || '';

    if (!itemName) {
      const match = (editingTx.itemCodeName || '').match(/^\[(.*?)\]\s*(.*)$/);
      if (match) {
        itemCode = itemCode || match[1];
        itemName = match[2];
      } else {
        itemName = editingTx.itemCodeName || 'Mặt Hàng Mới';
      }
    }

    const catItem = allCatalogItemOptions.find(i =>
      i.name.toLowerCase() === itemName.toLowerCase() ||
      (i.code && i.code.toLowerCase() === itemCode.toLowerCase())
    );

    if (catItem) {
      itemCode = itemCode || catItem.code || '';
      itemName = catItem.name || itemName;
    }

    if (!itemCode) {
      itemCode = 'SP-' + Math.random().toString(36).substring(2, 6).toUpperCase();
    }

    const itemCodeName = `[${itemCode}] ${itemName}`;

    const updatedTx: NPPTransaction = {
      ...editingTx,
      itemCode,
      itemName,
      itemCodeName,
      quantity: Math.max(1, Number(editingTx.quantity) || 1)
    };

    // 1. Optimistic UI update - Close modal & update state immediately (0ms delay)
    const nextTransactions = transactions.map(t => t.id === updatedTx.id ? updatedTx : t);
    setTransactions(nextTransactions);
    setIsEditTxModalOpen(false);
    setEditingTx(null);
    setNoticeMsg({ type: 'success', text: `Đã cập nhật phiếu [${updatedTx.code}] và đồng bộ chính xác dữ liệu!` });

    // 2. Background Firestore sync & stock recalculation
    (async () => {
      try {
        if (catItem) {
          if (catItem.id && !catItem.id.startsWith('cat-demo-')) {
            await updateDoc(doc(db, 'npp_catalog_items', catItem.id), {
              unit: updatedTx.unit,
              expiryDate: updatedTx.expiryDate || ''
            });
          }
        } else {
          const catDocRef = doc(db, 'npp_catalog_items', 'cat_' + Math.random().toString(36).substring(2, 15).toUpperCase());
          const newCatItem: NPPCatalogItem = {
            id: catDocRef.id,
            category: 'TỔNG HỢP',
            code: itemCode,
            name: itemName,
            unit: updatedTx.unit || 'Chai',
            defaultWarehouse: updatedTx.warehouse || 'Kho A',
            defaultLoc: updatedTx.location || 'Chung',
            expiryDate: updatedTx.expiryDate || ''
          };
          await setDoc(catDocRef, {
            ...newCatItem,
            createdAt: Date.now()
          });
          setCatalogItems(prev => [newCatItem, ...prev]);
        }

        if (updatedTx.id && !updatedTx.id.startsWith('tx-demo-')) {
          await updateDoc(doc(db, 'npp_transactions', updatedTx.id), {
            code: updatedTx.code,
            type: updatedTx.type,
            timestamp: updatedTx.timestamp,
            warehouse: updatedTx.warehouse,
            location: updatedTx.location,
            itemCode: updatedTx.itemCode,
            itemName: updatedTx.itemName,
            itemCodeName: updatedTx.itemCodeName,
            quantity: updatedTx.quantity,
            unit: updatedTx.unit,
            batchCode: updatedTx.batchCode || 'N/A',
            expiryDate: updatedTx.expiryDate || '',
            reason: updatedTx.reason || '',
            notes: updatedTx.notes || '',
            documentUrl: updatedTx.documentUrl || '',
            documentName: updatedTx.documentName || '',
            proofImageUrl: updatedTx.proofImageUrl || '',
            proofImageName: updatedTx.proofImageName || ''
          });
        }

        if (oldTx) {
          await recalculateAndSyncProductStock(
            oldTx.itemCode || oldTx.itemName || oldTx.itemCodeName,
            oldTx.warehouse,
            nextTransactions
          );
        }

        await recalculateAndSyncProductStock(
          updatedTx.itemCode || updatedTx.itemName,
          updatedTx.warehouse,
          nextTransactions,
          {
            unit: updatedTx.unit,
            location: updatedTx.location,
            batchCode: updatedTx.batchCode,
            expiryDate: updatedTx.expiryDate
          }
        );
      } catch (e: any) {
        console.error('Lỗi đồng bộ giao dịch trong background:', e);
      }
    })();
  };

  // FILTERED TRANSACTIONS
  const filteredTransactions = useMemo(() => {
    return transactions.filter(t => {
      if (logsFilterType !== 'all' && t.type !== logsFilterType) return false;
      if (logsFilterWarehouse !== 'all' && t.warehouse !== logsFilterWarehouse) return false;
      if (logsSearchText.trim()) {
        const queryStr = logsSearchText.toLowerCase();
        const matchCode = t.code.toLowerCase().includes(queryStr);
        const matchName = t.itemCodeName.toLowerCase().includes(queryStr);
        const matchBatch = (t.batchCode || '').toLowerCase().includes(queryStr);
        if (!matchCode && !matchName && !matchBatch) return false;
      }
      return true;
    });
  }, [transactions, logsFilterType, logsFilterWarehouse, logsSearchText]);

  // MERGE PRODUCTS AND CATALOG ITEMS FOR COMPLETE TAB 4 INVENTORY REPORTING
  const allReportProducts = useMemo(() => {
    const list: NPPProduct[] = [...products];
    const existingKeys = new Set(products.map(p => (p.code || p.name).toUpperCase().trim()));

    catalogItems.forEach(item => {
      const key = (item.code || item.name).toUpperCase().trim();
      if (!existingKeys.has(key)) {
        list.push({
          id: item.id,
          category: item.category || 'TỔNG HỢP',
          code: item.code,
          name: item.name,
          unit: item.unit || 'Chai',
          warehouse: item.defaultWarehouse || 'Kho A',
          location: item.defaultLoc || 'Chung',
          openingStock: 0,
          inboundTotal: 0,
          outboundTotal: 0,
          currentStock: 0,
          batchCode: 'N/A',
          expiryDate: item.expiryDate || '',
          hasExpiry: !!item.expiryDate
        });
      }
    });

    return list;
  }, [products, catalogItems]);

  // EXPIRY STATS BASED ON ALL REPORT PRODUCTS
  const expiryStats = useMemo(() => {
    const stats = {
      expired: 0,
      critical: 0,
      warning: 0,
      safe: 0,
      none: 0,
      total: 0
    };

    allReportProducts.forEach(p => {
      if (reportWarehouse !== 'all' && p.warehouse !== reportWarehouse) return;
      if (reportHideZeroStock && p.currentStock === 0) return;

      stats.total++;
      const info = getExpiryStatusInfo(p.expiryDate, p.hasExpiry, reportExpiryThresholdDays);
      if (info.status === 'expired') stats.expired++;
      else if (info.status === 'critical') stats.critical++;
      else if (info.status === 'warning') stats.warning++;
      else if (info.status === 'safe') stats.safe++;
      else stats.none++;
    });

    return stats;
  }, [allReportProducts, reportWarehouse, reportHideZeroStock, reportExpiryThresholdDays]);

  // FILTERED REPORT PRODUCTS
  const filteredReportProducts = useMemo(() => {
    return allReportProducts.filter(p => {
      if (reportWarehouse !== 'all' && p.warehouse !== reportWarehouse) return false;
      if (reportHideZeroStock && p.currentStock === 0) return false;

      // Filter by Expiry Status if selected
      if (reportExpiryFilter !== 'all') {
        const info = getExpiryStatusInfo(p.expiryDate, p.hasExpiry, reportExpiryThresholdDays);
        if (info.status !== reportExpiryFilter) return false;
      }

      if (reportSearchText.trim()) {
        const queryStr = reportSearchText.toLowerCase();
        const matchCode = p.code.toLowerCase().includes(queryStr);
        const matchName = p.name.toLowerCase().includes(queryStr);
        const matchBatch = (p.batchCode || '').toLowerCase().includes(queryStr);
        if (!matchCode && !matchName && !matchBatch) return false;
      }
      return true;
    });
  }, [allReportProducts, reportWarehouse, reportHideZeroStock, reportExpiryFilter, reportExpiryThresholdDays, reportSearchText]);

  // CALCULATE TOTALS FOR REPORTS
  const reportTotals = useMemo(() => {
    return filteredReportProducts.reduce(
      (acc, p) => ({
        opening: acc.opening + (p.openingStock || 0),
        inbound: acc.inbound + (p.inboundTotal || 0),
        outbound: acc.outbound + (p.outboundTotal || 0),
        closing: acc.closing + (p.currentStock || 0)
      }),
      { opening: 0, inbound: 0, outbound: 0, closing: 0 }
    );
  }, [filteredReportProducts]);

  // TAB 7 CATALOG DERIVED DATA & HANDLERS
  const uniqueCategories = useMemo(() => {
    const set = new Set<string>();
    categories.forEach(c => c && set.add(c.trim()));
    catalogItems.forEach(i => i.category && set.add(i.category.trim()));
    products.forEach(p => p.category && set.add(p.category.trim()));
    return Array.from(set).filter(Boolean).sort();
  }, [categories, catalogItems, products]);

  const uniqueWarehouses = useMemo(() => {
    const set = new Set(warehouses.map(w => w.name));
    catalogItems.forEach(i => {
      if (i.defaultWarehouse) set.add(i.defaultWarehouse);
    });
    return Array.from(set).sort();
  }, [warehouses, catalogItems]);

  const filteredCatalogItems = useMemo(() => {
    return catalogItems.filter(item => {
      if (catalogFilterWarehouse !== 'all' && (item.defaultWarehouse || 'Kho A') !== catalogFilterWarehouse) return false;
      if (catalogFilterCategory !== 'all' && item.category !== catalogFilterCategory) return false;
      if (catalogSearch.trim()) {
        const q = catalogSearch.toLowerCase().trim();
        const mCode = item.code.toLowerCase().includes(q);
        const mName = item.name.toLowerCase().includes(q);
        const mCat = item.category.toLowerCase().includes(q);
        const mWh = (item.defaultWarehouse || '').toLowerCase().includes(q);
        const mLoc = (item.defaultLoc || '').toLowerCase().includes(q);
        if (!mCode && !mName && !mCat && !mWh && !mLoc) return false;
      }
      return true;
    });
  }, [catalogItems, catalogFilterWarehouse, catalogFilterCategory, catalogSearch]);

  // Grouped catalog by category for Category Tree Hierarchy (Nhóm hàng => Mã hàng => Mặt hàng)
  const groupedCatalog = useMemo(() => {
    const map: Record<string, NPPCatalogItem[]> = {};
    filteredCatalogItems.forEach(item => {
      const cat = item.category || 'TỔNG HỢP';
      if (!map[cat]) map[cat] = [];
      map[cat].push(item);
    });
    return map;
  }, [filteredCatalogItems]);

  // Grouped catalog by Warehouse => Category => Items (For Cây Kho Hàng)
  const groupedCatalogByWarehouse = useMemo(() => {
    const map: Record<string, Record<string, NPPCatalogItem[]>> = {};
    filteredCatalogItems.forEach(item => {
      const wh = item.defaultWarehouse || 'Kho A';
      const cat = item.category || 'TỔNG HỢP';
      if (!map[wh]) map[wh] = {};
      if (!map[wh][cat]) map[wh][cat] = [];
      map[wh][cat].push(item);
    });
    return map;
  }, [filteredCatalogItems]);

  // Parse raw text or array rows into catalog items focusing on 4 columns:
  // Col 0: Nhóm hàng (Category)
  // Col 1: Mã hàng (Code)
  // Col 2: Mặt hàng / Tên sản phẩm (Name)
  // Col 3: Đơn vị tính (Unit)
  const parseRawRowsToCatalog = (rows: any[]): NPPCatalogItem[] => {
    const result: NPPCatalogItem[] = [];
    rows.forEach((row, idx) => {
      let category = '';
      let code = '';
      let name = '';
      let unit = 'Chai';
      let defaultWarehouse = 'Kho A';
      let defaultLoc = 'Kho A';

      if (Array.isArray(row)) {
        if (!row.length) return;
        const lineStr = row.map(cell => String(cell || '').toLowerCase()).join(' ');
        // Skip header row if present
        if (
          (lineStr.includes('nhóm') || lineStr.includes('category')) &&
          (lineStr.includes('mã') || lineStr.includes('code')) &&
          (lineStr.includes('mặt hàng') || lineStr.includes('tên') || lineStr.includes('name'))
        ) {
          return;
        }

        category = String(row[0] || '').trim();
        code = String(row[1] || '').trim();
        name = String(row[2] || '').trim();
        unit = String(row[3] || 'Chai').trim();
        if (row[4]) defaultWarehouse = String(row[4]).trim();
        if (row[5]) defaultLoc = String(row[5]).trim();
      } else if (typeof row === 'object' && row !== null) {
        Object.keys(row).forEach(k => {
          const lk = k.toLowerCase().trim();
          const val = String(row[k] || '').trim();
          if (lk.includes('nhóm') || lk.includes('category')) category = val;
          else if (lk.includes('mã') || lk.includes('code')) code = val;
          else if (lk.includes('mặt hàng') || lk.includes('tên') || lk.includes('name')) name = val;
          else if (lk.includes('đơn vị') || lk.includes('unit') || lk.includes('dvt')) unit = val;
          else if (lk.includes('kho') || lk.includes('warehouse')) defaultWarehouse = val;
          else if (lk.includes('vị trí') || lk.includes('location')) defaultLoc = val;
        });
      }

      if (code || name) {
        if (!category) category = 'TỔNG HỢP';
        if (!code) code = `SP${idx + 1}`;
        if (!name) name = code;
        result.push({
          id: `cat-imp-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 6)}`,
          code: code.toUpperCase(),
          name,
          category,
          unit: unit || 'Chai',
          defaultWarehouse: defaultWarehouse || 'Kho A',
          defaultLoc: defaultLoc || 'Kho A'
        });
      }
    });
    return result;
  };

  const handleExcelFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const buffer = evt.target?.result;
        if (!buffer) return;
        const workbook = XLSX.read(buffer, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const jsonRows = XLSX.utils.sheet_to_json(sheet, { header: 1 });
        const items = parseRawRowsToCatalog(jsonRows);
        setImportParsedItems(items);
        setImportStatusMsg({
          type: 'info',
          text: `Đã đọc file "${file.name}" thành công: Tìm thấy ${items.length} mặt hàng.`
        });
      } catch (err: any) {
        setImportStatusMsg({ type: 'error', text: 'Không thể đọc file Excel: ' + err.message });
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleParsePastedText = (text: string) => {
    setImportPasteText(text);
    if (!text.trim()) {
      setImportParsedItems([]);
      return;
    }
    const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const rows = lines.map(line => {
      if (line.includes('\t')) return line.split('\t');
      if (line.includes(';')) return line.split(';');
      return line.split(',');
    });
    const items = parseRawRowsToCatalog(rows);
    setImportParsedItems(items);
  };

  const handleConfirmImportCatalog = async () => {
    if (importParsedItems.length === 0) {
      setImportStatusMsg({ type: 'error', text: 'Chưa có mặt hàng hợp lệ nào được xem trước.' });
      return;
    }

    try {
      const chunkSize = 200; // Firestore writeBatch limit is 500
      const savedItems: NPPCatalogItem[] = [];

      for (let i = 0; i < importParsedItems.length; i += chunkSize) {
        const chunk = importParsedItems.slice(i, i + chunkSize);
        const batch = writeBatch(db);

        chunk.forEach(item => {
          const finalId = 'cat_' + Math.random().toString(36).substring(2, 15).toUpperCase();
          const cleanItem: NPPCatalogItem = {
            id: finalId,
            category: item.category || 'TỔNG HỢP',
            code: item.code || 'SP-' + Math.random().toString(36).substring(2, 6).toUpperCase(),
            name: item.name.trim(),
            unit: item.unit || 'Chai',
            defaultWarehouse: item.defaultWarehouse || 'Kho A',
            defaultLoc: item.defaultLoc || 'Kho A'
          };
          savedItems.push(cleanItem);

          // Save to npp_catalog_items collection
          const catDocRef = doc(db, 'npp_catalog_items', cleanItem.id);
          batch.set(catDocRef, {
            ...cleanItem,
            createdAt: Date.now()
          });
        });

        await batch.commit();
      }

      setCatalogItems(prev => {
        const existingMap = new Map(prev.map(item => [item.code.toUpperCase(), item]));
        savedItems.forEach(newItem => {
          const key = newItem.code.toUpperCase();
          if (importDuplicateStrategy === 'update' || !existingMap.has(key)) {
            existingMap.set(key, newItem);
          }
        });
        const updatedList = Array.from(existingMap.values());
        return updatedList;
      });

      const newCats = new Set<string>();
      savedItems.forEach(i => {
        if (i.category && i.category.trim() && i.category.trim() !== 'TỔNG HỢP') {
          newCats.add(i.category.trim());
        }
      });
      if (newCats.size > 0) {
        setCategories(prev => {
          const set = new Set(prev);
          newCats.forEach(c => set.add(c));
          const updatedCats = Array.from(set);
          return updatedCats;
        });
      }

      setImportStatusMsg({
        type: 'success',
        text: `Đã lưu thành công ${savedItems.length} mặt hàng vào Danh mục Hệ thống!`
      });

      setTimeout(() => {
        setIsImportModalOpen(false);
        setImportParsedItems([]);
        setImportPasteText('');
        setImportStatusMsg(null);
      }, 1200);
    } catch (e: any) {
      console.error('Error batch importing items to Firestore:', e);
      setImportStatusMsg({ type: 'error', text: 'Có lỗi khi lưu vào CSDL: ' + (e?.message || String(e)) });
    }
  };

  const handleExportCatalogExcel = () => {
    const exportData = catalogItems.map((item, idx) => ({
      'STT': idx + 1,
      'Nhóm Hàng': item.category,
      'Mã Hàng': item.code,
      'Tên Mặt Hàng': item.name,
      'Đơn Vị Tính': item.unit,
      'Kho Mặc Định': item.defaultWarehouse || '',
      'Vị Trí Mặc Định': item.defaultLoc || ''
    }));

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Danh_Muc_Hang_Hoa');
    XLSX.writeFile(workbook, `Danh_Muc_Hang_Hoa_NPP_${format(new Date(), 'yyyyMMdd_HHmm')}.xlsx`);
  };

  const handleDownloadSampleTemplate = () => {
    const exportData = [
      {
        'Nhóm hàng': 'SYRUP',
        'Mã hàng': 'C20',
        'Mặt hàng': 'FRESHY SYRUP CHANH DÂY 710ML',
        'Đơn vị tính': 'Chai'
      },
      {
        'Nhóm hàng': 'NGUYÊN LIỆU LÀM BÁNH',
        'Mã hàng': 'A180',
        'Mặt hàng': 'TÚI GIẤY KRAFT NÂU 100/CÂY',
        'Đơn vị tính': 'Cái'
      },
      {
        'Nhóm hàng': 'SINH TỐ - MỨT - SỐT',
        'Mã hàng': 'B7',
        'Mặt hàng': 'VINAMILK SỮA ĐẶC NGÔI SAO 1KG284',
        'Đơn vị tính': 'Hộp'
      },
      {
        'Nhóm hàng': 'BỘT PHA CHẾ',
        'Mã hàng': 'BPC1',
        'Mặt hàng': 'XE ĐẠP BỘT TRỘN SẴN 25KG',
        'Đơn vị tính': 'Bao'
      }
    ];

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Mau_Import_Danh_Muc_4Cot');
    XLSX.writeFile(workbook, `Mau_Import_Danh_Muc_Hang_Hoa_4Cot.xlsx`);
  };

  // EXPORT & PRINT HANDLERS FOR TAB 4 BÁO CÁO TỒN KHO
  const handlePrintReportPDF = () => {
    const dateStr = format(new Date(), 'dd/MM/yyyy HH:mm:ss');
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('Trình duyệt đã chặn cửa sổ bật lên (popup). Vui lòng cho phép mở popup để thực hiện In PDF.');
      return;
    }

    const rowsHtml = filteredReportProducts.map((p, idx) => {
      const expInfo = getExpiryStatusInfo(p.expiryDate, p.hasExpiry, reportExpiryThresholdDays);
      return `
      <tr>
        <td style="text-align:center;">${idx + 1}</td>
        <td>${p.warehouse || '-'}</td>
        <td>${p.location || '-'}</td>
        <td>${p.category || '-'}</td>
        <td style="font-weight:bold; font-family:monospace; color:#dc2626;">${p.code || '-'}</td>
        <td style="font-weight:bold; color:#0f172a;">${p.name || '-'}</td>
        <td style="font-family:monospace;">${p.batchCode || '-'}</td>
        <td>${p.importDate || '-'}</td>
        <td style="text-align:center;">${p.unit || '-'}</td>
        <td style="text-align:right;">${p.openingStock}</td>
        <td style="text-align:right; color:#0284c7; font-weight:bold;">${p.inboundTotal}</td>
        <td style="text-align:right; color:#dc2626; font-weight:bold;">${p.outboundTotal}</td>
        <td style="text-align:right; color:#047857; font-weight:900;">${p.currentStock}</td>
        <td>${p.expiryDate || '-'}</td>
        <td style="text-align:center; font-weight:bold;">${expInfo.label} (${expInfo.detailLabel})</td>
      </tr>
      `;
    }).join('');

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <title>Báo Cáo Tồn Kho & HSD - ${dateStr}</title>
        <style>
          body { font-family: 'Segoe UI', Arial, sans-serif; margin: 15px; font-size: 11px; color: #111; }
          .header { text-align: center; margin-bottom: 15px; border-bottom: 2px solid #000; padding-bottom: 10px; }
          .header h2 { margin: 0; font-size: 16px; text-transform: uppercase; color: #0f172a; letter-spacing: 0.5px; }
          .header p { margin: 4px 0 0 0; font-size: 11px; color: #475569; font-weight: 600; }
          .info { margin-bottom: 12px; display: flex; justify-content: space-between; font-size: 11px; font-weight: bold; }
          table { width: 100%; border-collapse: collapse; margin-top: 5px; }
          th, td { border: 1px solid #cbd5e1; padding: 5px 6px; font-size: 10px; }
          th { background-color: #0f172a; color: #ffffff; font-weight: bold; text-transform: uppercase; font-size: 9px; }
          tr:nth-child(even) { background-color: #f8fafc; }
          tfoot tr td { background-color: #f1f5f9; font-weight: bold; }
          .signatures { margin-top: 30px; display: flex; justify-content: space-between; text-align: center; page-break-inside: avoid; }
          .sig-box { width: 30%; font-weight: bold; font-size: 11px; }
          .sig-space { height: 50px; }
          @media print {
            @page { size: A4 landscape; margin: 8mm; }
            body { margin: 0; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h2>HỆ THỐNG QUẢN LÝ KHO NHÀ PHÂN PHỐI (NPP MASTER)</h2>
          <p>BÁO CÁO TỒN KHO VÀ HẠN SỬ DỤNG SẢN PHẨM</p>
        </div>
        <div class="info">
          <div>KHO BÁO CÁO: <u>${reportWarehouse === 'all' ? 'TẤT CẢ CÁC KHO' : reportWarehouse.toUpperCase()}</u></div>
          <div>TỔNG MẶT HÀNG: <u>${filteredReportProducts.length}</u></div>
          <div>THỜI GIAN IN: <u>${dateStr}</u></div>
        </div>
        <table>
          <thead>
            <tr>
              <th>STT</th>
              <th>Kho</th>
              <th>Vị trí</th>
              <th>Nhóm hàng</th>
              <th>Mã hàng</th>
              <th>Tên mặt hàng</th>
              <th>Mã lô</th>
              <th>Ngày nhập</th>
              <th>ĐVT</th>
              <th style="text-align:right;">Tồn đầu</th>
              <th style="text-align:right;">Nhập</th>
              <th style="text-align:right;">Xuất</th>
              <th style="text-align:right;">Tồn cuối</th>
              <th>Hạn sử dụng</th>
              <th>Trạng thái HSD</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml || '<tr><td colSpan="15" style="text-align:center;">Không có dữ liệu</td></tr>'}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan="9" style="text-align:right; font-weight:bold; color:#dc2626;">TỔNG CỘNG:</td>
              <td style="text-align:right;">${reportTotals.opening}</td>
              <td style="text-align:right; color:#0284c7;">${reportTotals.inbound}</td>
              <td style="text-align:right; color:#dc2626;">${reportTotals.outbound}</td>
              <td style="text-align:right; color:#047857; font-size:12px;">${reportTotals.closing}</td>
              <td colSpan="2"></td>
            </tr>
          </tfoot>
        </table>
        <div class="signatures">
          <div class="sig-box">
            <div>Người lập báo cáo</div>
            <div class="sig-space"></div>
            <div>(Ký & ghi rõ họ tên)</div>
          </div>
          <div class="sig-box">
            <div>Thủ kho</div>
            <div class="sig-space"></div>
            <div>(Ký & ghi rõ họ tên)</div>
          </div>
          <div class="sig-box">
            <div>Giám đốc / Quản lý</div>
            <div class="sig-space"></div>
            <div>(Ký & đóng dấu)</div>
          </div>
        </div>
        <script>
          window.onload = function() {
            window.print();
          }
        </script>
      </body>
      </html>
    `;

    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
  };

  const handleExportReportExcel = () => {
    const dateStr = format(new Date(), 'yyyyMMdd_HHmm');
    const exportData = filteredReportProducts.map((p, idx) => {
      const expInfo = getExpiryStatusInfo(p.expiryDate, p.hasExpiry, reportExpiryThresholdDays);
      return {
        'STT': idx + 1,
        'Kho': p.warehouse || '',
        'Vị Trí': p.location || '',
        'Nhóm Hàng': p.category || '',
        'Mã Hàng': p.code || '',
        'Tên Mặt Hàng': p.name || '',
        'Mã Lô Hàng': p.batchCode || '',
        'Ngày Nhập': p.importDate || '',
        'ĐVT': p.unit || '',
        'Tồn Đầu': p.openingStock,
        'Nhập': p.inboundTotal,
        'Xuất': p.outboundTotal,
        'Tồn Cuối': p.currentStock,
        'Ngày Hết Hạn': p.expiryDate || '-',
        'Trạng Thái HSD': `${expInfo.label} (${expInfo.detailLabel})`
      };
    });

    exportData.push({
      'STT': 'TỔNG CỘNG',
      'Kho': '',
      'Vị Trí': '',
      'Nhóm Hàng': '',
      'Mã Hàng': '',
      'Tên Mặt Hàng': '',
      'Mã Lô Hàng': '',
      'Ngày Nhập': '',
      'ĐVT': '',
      'Tồn Đầu': reportTotals.opening,
      'Nhập': reportTotals.inbound,
      'Xuất': reportTotals.outbound,
      'Tồn Cuối': reportTotals.closing,
      'Ngày Hết Hạn': '',
      'Trạng Thái HSD': ''
    } as any);

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Bao_Cao_Ton_Kho');
    XLSX.writeFile(workbook, `Bao_Cao_Ton_Kho_NPP_${reportWarehouse}_${dateStr}.xlsx`);
  };

  const handleExportReportWord = () => {
    const dateStr = format(new Date(), 'dd/MM/yyyy HH:mm');
    const fileName = `Bao_Cao_Ton_Kho_NPP_${reportWarehouse}_${format(new Date(), 'yyyyMMdd_HHmm')}.doc`;

    const rowsHtml = filteredReportProducts.map((p, idx) => {
      const expInfo = getExpiryStatusInfo(p.expiryDate, p.hasExpiry, reportExpiryThresholdDays);
      return `
      <tr>
        <td style="text-align:center;">${idx + 1}</td>
        <td>${p.warehouse || ''}</td>
        <td>${p.location || ''}</td>
        <td>${p.category || ''}</td>
        <td style="font-weight:bold;">${p.code || ''}</td>
        <td style="font-weight:bold;">${p.name || ''}</td>
        <td>${p.batchCode || ''}</td>
        <td>${p.importDate || ''}</td>
        <td style="text-align:center;">${p.unit || ''}</td>
        <td style="text-align:right;">${p.openingStock}</td>
        <td style="text-align:right;">${p.inboundTotal}</td>
        <td style="text-align:right;">${p.outboundTotal}</td>
        <td style="text-align:right; font-weight:bold;">${p.currentStock}</td>
        <td>${p.expiryDate || '-'}</td>
        <td><b>${expInfo.label}</b> (${expInfo.detailLabel})</td>
      </tr>
      `;
    }).join('');

    const wordHtml = `
      <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
      <head>
        <meta charset="utf-8">
        <title>Báo cáo tồn kho</title>
        <style>
          body { font-family: 'Times New Roman', serif; font-size: 11pt; margin: 20px; }
          h2 { text-align: center; text-transform: uppercase; margin-bottom: 5px; color: #1e293b; }
          p.sub { text-align: center; font-style: italic; margin-top: 0; margin-bottom: 20px; }
          table { width: 100%; border-collapse: collapse; margin-top: 15px; }
          th, td { border: 1px solid #000; padding: 5px 8px; font-size: 10pt; }
          th { background-color: #f1f5f9; font-weight: bold; text-align: center; text-transform: uppercase; }
          .sig-table { width: 100%; border: none; margin-top: 40px; }
          .sig-table td { border: none; text-align: center; font-weight: bold; }
        </style>
      </head>
      <body>
        <h2>BÁO CÁO TỒN KHO VÀ HẠN SỬ DỤNG SẢN PHẨM</h2>
        <p class="sub">Kho: ${reportWarehouse === 'all' ? 'Tất cả Kho' : reportWarehouse} - Ngày lập báo cáo: ${dateStr}</p>
        
        <table>
          <thead>
            <tr>
              <th>STT</th>
              <th>Kho</th>
              <th>Vị trí</th>
              <th>Nhóm hàng</th>
              <th>Mã hàng</th>
              <th>Tên mặt hàng</th>
              <th>Mã lô</th>
              <th>Ngày nhập</th>
              <th>ĐVT</th>
              <th>Tồn đầu</th>
              <th>Nhập</th>
              <th>Xuất</th>
              <th>Tồn cuối</th>
              <th>Hạn sử dụng</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml || '<tr><td colSpan="14" style="text-align:center;">Không có dữ liệu</td></tr>'}
          </tbody>
          <tfoot>
            <tr style="font-weight:bold; background-color:#f8fafc;">
              <td colSpan="9" style="text-align:right; font-weight:bold;">TỔNG CỘNG:</td>
              <td style="text-align:right;">${reportTotals.opening}</td>
              <td style="text-align:right;">${reportTotals.inbound}</td>
              <td style="text-align:right;">${reportTotals.outbound}</td>
              <td style="text-align:right; font-weight:bold;">${reportTotals.closing}</td>
              <td></td>
            </tr>
          </tfoot>
        </table>

        <br/><br/>
        <table class="sig-table">
          <tr>
            <td width="33%">Người Lập Báo Cáo<br/><br/><br/><br/>(Ký & ghi rõ họ tên)</td>
            <td width="33%">Thủ Kho<br/><br/><br/><br/>(Ký & ghi rõ họ tên)</td>
            <td width="33%">Giám Đốc / Quản Lý<br/><br/><br/><br/>(Ký & đóng dấu)</td>
          </tr>
        </table>
      </body>
      </html>
    `;

    const blob = new Blob(['\uFEFF' + wordHtml], { type: 'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Helper to render the Quick Lookup & Add Panel (Tra Cứu / Thêm Nhanh) for Inbound and Outbound tabs
  const renderQuickLookupPanel = (mode: 'inbound' | 'outbound' = 'inbound') => {
    const isOutbound = mode === 'outbound';
    const actionLabel = isOutbound ? 'Xuất' : 'Nhập';
    const actionColor = isOutbound
      ? 'bg-rose-600 hover:bg-rose-700 text-white'
      : 'bg-amber-600 hover:bg-amber-700 text-white';

    const handleAdd = (item: any) => {
      if (isOutbound) {
        addQuickCatalogItemToOutbound(item);
      } else {
        addQuickCatalogItemToInbound(item);
      }
    };

    // Unified list of categories from allCatalogItemOptions
    const categoriesList = Array.from(new Set(
      allCatalogItemOptions.map(i => i.category || 'TỔNG HỢP')
    )).filter(Boolean).sort((a: any, b: any) => String(a).localeCompare(String(b), 'vi'));

    // 1. Calculate stock totals across all warehouses for Section 1
    const itemStockMap: Record<string, number> = {};
    products.forEach(p => {
      const stock = p.currentStock ?? p.stock ?? p.quantity ?? ((p.openingStock || 0) + (p.inboundTotal || 0) - (p.outboundTotal || 0));
      if (p.name) {
        const nameKey = p.name.toLowerCase().trim();
        itemStockMap[nameKey] = (itemStockMap[nameKey] || 0) + stock;
      }
      if (p.code) {
        const codeKey = p.code.toLowerCase().trim();
        itemStockMap[codeKey] = (itemStockMap[codeKey] || 0) + stock;
      }
    });

    // Factor in transactions for items
    transactions.forEach(t => {
      if (t.itemName) {
        const nameKey = t.itemName.toLowerCase().trim();
        const codeKey = (t.itemCode || '').toLowerCase().trim();
        const qty = Number(t.quantity) || 0;
        let change = 0;
        if (t.type === 'inbound' || t.type === 'return') change = qty;
        else if (t.type === 'outbound' || t.type === 'damaged') change = -qty;

        const hasProd = products.some(p => p.name.toLowerCase().trim() === nameKey || (p.code && p.code.toLowerCase().trim() === codeKey));
        if (!hasProd) {
          itemStockMap[nameKey] = (itemStockMap[nameKey] || 0) + change;
          if (codeKey) itemStockMap[codeKey] = (itemStockMap[codeKey] || 0) + change;
        }
      }
    });

    // 2. Helper to get products with stock > 0 for a specific warehouse
    const getWarehouseProducts = (whName: string) => {
      const productMap = new Map<string, {
        id: string;
        code: string;
        name: string;
        category: string;
        unit: string;
        location: string;
        batchCode?: string;
        expiryDate?: string;
        stock: number;
      }>();

      // Add from products state
      products.forEach(p => {
        if (p.warehouse === whName) {
          const key = (p.code || p.name).toLowerCase().trim();
          const stock = p.currentStock ?? p.stock ?? p.quantity ?? ((p.openingStock || 0) + (p.inboundTotal || 0) - (p.outboundTotal || 0));
          productMap.set(key, {
            id: p.id,
            code: p.code || '',
            name: p.name,
            category: p.category || 'TỔNG HỢP',
            unit: p.unit || 'Chai',
            location: p.location || 'Chung',
            batchCode: p.batchCode,
            expiryDate: p.expiryDate,
            stock
          });
        }
      });

      // Sync/merge products from transactions log (Nhật ký) for this warehouse
      const txStockMap = new Map<string, {
        id: string;
        code: string;
        name: string;
        category: string;
        unit: string;
        location: string;
        batchCode?: string;
        expiryDate?: string;
        netStock: number;
      }>();

      transactions.forEach(t => {
        if (t.warehouse === whName && t.itemName) {
          const key = (t.itemCode || t.itemName).toLowerCase().trim();
          const qty = Number(t.quantity) || 0;
          let change = 0;
          if (t.type === 'inbound' || t.type === 'return') change = qty;
          else if (t.type === 'outbound' || t.type === 'damaged') change = -qty;

          if (!txStockMap.has(key)) {
            txStockMap.set(key, {
              id: t.id || `tx-${key}`,
              code: t.itemCode || '',
              name: t.itemName,
              category: t.category || 'TỔNG HỢP',
              unit: t.unit || 'Chai',
              location: t.location || 'Chung',
              batchCode: t.batchCode,
              expiryDate: t.expiryDate,
              netStock: 0
            });
          }
          txStockMap.get(key)!.netStock += change;
        }
      });

      txStockMap.forEach((txProd, key) => {
        if (!productMap.has(key)) {
          productMap.set(key, {
            id: txProd.id,
            code: txProd.code,
            name: txProd.name,
            category: txProd.category,
            unit: txProd.unit,
            location: txProd.location,
            batchCode: txProd.batchCode,
            expiryDate: txProd.expiryDate,
            stock: txProd.netStock
          });
        }
      });

      // Filter: KEEP ONLY products with stock > 0
      return Array.from(productMap.values()).filter(p => p.stock > 0);
    };

    return (
      <div className="space-y-3">
        <div className="bg-zinc-800 text-white px-4 py-2.5 text-xs font-black flex items-center justify-between uppercase tracking-wider rounded-none shadow-xs">
          <div className="flex items-center gap-2">
            <Search className="w-4 h-4 text-amber-400" />
            <span>Tra Cứu / Thêm Nhanh</span>
          </div>
          <button
            type="button"
            onClick={() =>
              setExpandedCategories(prev => {
                const allOpen = Object.values(prev).length > 0 && Object.values(prev).every(Boolean);
                const next: Record<string, boolean> = {};

                categoriesList.forEach(cat => {
                  next[`general-${cat}`] = !allOpen;
                });

                warehouses.forEach(wh => {
                  categoriesList.forEach(cat => {
                    next[`${wh.name}-${cat}`] = !allOpen;
                  });
                });
                return next;
              })
            }
            className="text-[10px] bg-zinc-700 hover:bg-zinc-600 text-zinc-200 border border-zinc-600 px-2 py-0.5 font-bold rounded-none cursor-pointer transition-colors"
          >
            Đóng / Mở tất cả
          </button>
        </div>

        <div className="bg-white border border-zinc-200 p-3 space-y-3 shadow-xs">
          {/* SEARCH INPUT */}
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              placeholder="Gõ tên, mã hoặc nhóm hàng..."
              value={quickSearch}
              onChange={e => setQuickSearch(e.target.value)}
              className="w-full pl-9 pr-8 py-2 bg-zinc-50 border border-zinc-200 text-xs font-semibold focus:outline-none focus:bg-white rounded-none"
            />
            {quickSearch && (
              <button
                type="button"
                onClick={() => setQuickSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 text-xs font-bold p-1"
              >
                ✕
              </button>
            )}
          </div>

          {/* TREE STRUCTURE */}
          <div className="border border-zinc-200 p-2 space-y-2 text-xs max-h-[580px] overflow-y-auto custom-scrollbar">
            {/* WAREHOUSE SELECTOR HEADER */}
            <div className="font-extrabold text-tmmc-dark flex items-center justify-between pb-2 border-b border-zinc-200 bg-zinc-50 p-2">
              <div className="flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-tmmc-dark" />
                <span className="uppercase text-[11px]">HỆ THỐNG KHO</span>
              </div>
              <select
                value={selectedWarehouse}
                onChange={e => setSelectedWarehouse(e.target.value)}
                className="bg-white border border-zinc-300 text-xs font-bold px-2 py-1 text-tmmc-dark focus:outline-none rounded-none cursor-pointer"
              >
                <option value="all">-- Tất cả kho --</option>
                {warehouses.map((w, idx) => (
                  <option key={`${w.id || w.name}-${idx}`} value={w.name}>{w.name}</option>
                ))}
              </select>
            </div>

            <div className="space-y-3 pt-1">
              {/* SECTION 1: DANH MỤC HÀNG HÓA TỔNG (Master Catalog Options) */}
              {(selectedWarehouse === 'all') && (
                <div className="border border-amber-200 bg-amber-50/20 p-2 space-y-1.5">
                  <div className="flex items-center justify-between font-black text-xs text-amber-900 bg-amber-100/80 p-1.5">
                    <div className="flex items-center gap-1.5">
                      <FolderTree className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                      <span>Danh Mục Hàng Hóa (Tổng)</span>
                    </div>
                    <span className="text-[10px] bg-amber-200 text-amber-950 px-1.5 py-0.5 font-bold">
                      {allCatalogItemOptions.length} mặt hàng
                    </span>
                  </div>

                  <div className="pl-2 border-l-2 border-dashed border-amber-200 space-y-1 py-1">
                    {categoriesList.length === 0 ? (
                      <div className="text-[11px] text-zinc-400 italic py-2">
                        Chưa có mặt hàng nào trong danh mục.
                      </div>
                    ) : (
                      categoriesList.map((catNameStr, idx) => {
                        const catName = String(catNameStr);
                        const itemsInCat = allCatalogItemOptions.filter(i => {
                          const itemCat = String(i.category || 'TỔNG HỢP');
                          const catMatch = itemCat.trim().toLowerCase() === catName.trim().toLowerCase();
                          if (!catMatch) return false;
                          if (!quickSearch) return true;
                          const q = quickSearch.toLowerCase();
                          return (
                            i.name.toLowerCase().includes(q) ||
                            (i.code && i.code.toLowerCase().includes(q)) ||
                            itemCat.toLowerCase().includes(q)
                          );
                        });

                        if (itemsInCat.length === 0) return null;

                        const isSearching = Boolean(quickSearch.trim());
                        const isOpen = isSearching || expandedCategories[`general-${catName}`] !== false;

                        return (
                          <div key={`general-${catName}-${idx}`} className="space-y-1">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedCategories(p => ({ ...p, [`general-${catName}`]: !isOpen }))
                              }
                              className="flex items-center justify-between w-full font-bold text-zinc-700 hover:text-amber-900 text-xs cursor-pointer py-1 px-1 rounded-none hover:bg-amber-100/50"
                            >
                              <div className="flex items-center gap-1.5">
                                {isOpen ? <FolderOpen className="w-3.5 h-3.5 text-amber-500 shrink-0" /> : <Folder className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
                                <span>Nhóm: {catName}</span>
                              </div>
                              <span className="text-[10px] text-zinc-500 font-mono">({itemsInCat.length})</span>
                            </button>

                            {isOpen && (
                              <div className="pl-2 space-y-1 border-l border-amber-200 ml-1.5 py-1">
                                {itemsInCat.map((item, iIdx) => {
                                  const totalStock = itemStockMap[(item.name || '').trim().toLowerCase()] ?? 0;
                                  return (
                                    <div
                                      key={`gen-item-${item.id || item.code || item.name}-${iIdx}`}
                                      className="flex items-center justify-between p-1.5 bg-white hover:bg-amber-50/80 border border-zinc-200 transition-colors gap-2"
                                    >
                                      <div className="min-w-0 flex-1">
                                        <p className="font-extrabold text-[11px] text-zinc-800 leading-tight truncate">
                                          {item.name}
                                        </p>
                                        <div className="flex items-center gap-2 mt-0.5">
                                          <span className="text-[10px] text-zinc-500 font-mono shrink-0">
                                            {item.code ? `[${item.code}]` : ''} {item.unit}
                                          </span>
                                          <span className={cn(
                                            "text-[9px] px-1 font-bold shrink-0",
                                            totalStock > 0 ? "bg-emerald-100 text-emerald-800" : "bg-zinc-100 text-zinc-500"
                                          )}>
                                            Tồn: {totalStock}
                                          </span>
                                        </div>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => handleAdd(item)}
                                        className={cn(
                                          "px-2 py-1 text-[10px] font-bold rounded-none cursor-pointer flex items-center gap-1 shrink-0 transition-colors",
                                          actionColor
                                        )}
                                      >
                                        <Plus className="w-3 h-3" /> {actionLabel}
                                      </button>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {/* SECTION 2: HỆ THỐNG KHO VỚI MẶT HÀNG ĐANG CÓ TRONG KHO */}
              {(selectedWarehouse === 'all' ? warehouses : warehouses.filter(w => w.name === selectedWarehouse)).map((wh, idx) => {
                // Products in this warehouse with stock > 0 (synced from products & transactions)
                const whProducts = getWarehouseProducts(wh.name);

                const whCategories = Array.from(new Set(
                  whProducts.map(p => p.category || 'TỔNG HỢP')
                )).filter(Boolean).sort((a: any, b: any) => String(a).localeCompare(String(b), 'vi'));

                return (
                  <div key={`wh-node-${wh.id || wh.name}-${idx}`} className="border border-zinc-200 bg-white p-2 space-y-1.5">
                    <div className="flex items-center justify-between font-black text-xs text-tmmc-dark bg-zinc-100 p-1.5">
                      <div className="flex items-center gap-1.5">
                        <Boxes className="w-3.5 h-3.5 text-tmmc-dark shrink-0" />
                        <span>Kho: {wh.name}</span>
                      </div>
                      <span className="text-[10px] bg-zinc-200 text-zinc-800 px-1.5 py-0.5 font-bold">
                        {whProducts.length} mặt hàng
                      </span>
                    </div>

                    {/* CATEGORIES WITHIN THIS WAREHOUSE */}
                    <div className="pl-2 border-l-2 border-dashed border-zinc-200 space-y-1 py-1">
                      {whCategories.length === 0 ? (
                        <div className="text-[11px] text-zinc-400 italic py-2">
                          Chưa có mặt hàng nào thuộc kho này (hoặc tồn kho = 0).
                        </div>
                      ) : (
                        whCategories.map((catNameStr, cIdx) => {
                          const catName = String(catNameStr);
                          const prodsInWhCat = whProducts.filter(p => {
                            const pCat = String(p.category || 'TỔNG HỢP');
                            const catMatch = pCat.trim().toLowerCase() === catName.trim().toLowerCase();
                            if (!catMatch) return false;
                            if (!quickSearch) return true;
                            const q = quickSearch.toLowerCase();
                            return (
                              p.name.toLowerCase().includes(q) ||
                              (p.code && p.code.toLowerCase().includes(q)) ||
                              pCat.toLowerCase().includes(q)
                            );
                          });

                          if (prodsInWhCat.length === 0) return null;

                          const isSearching = Boolean(quickSearch.trim());
                          const isOpen = isSearching || expandedCategories[`${wh.name}-${catName}`] !== false;

                          return (
                            <div key={`whcat-${catName}-${cIdx}`} className="space-y-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedCategories(p => ({ ...p, [`${wh.name}-${catName}`]: !isOpen }))
                                }
                                className="flex items-center justify-between w-full font-bold text-zinc-700 hover:text-tmmc-dark text-xs cursor-pointer py-1 px-1 rounded-none hover:bg-zinc-100"
                              >
                                <div className="flex items-center gap-1.5">
                                  {isOpen ? <FolderOpen className="w-3.5 h-3.5 text-amber-500 shrink-0" /> : <Folder className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
                                  <span>Nhóm: {catName}</span>
                                </div>
                                <span className="text-[10px] text-zinc-500 font-mono">({prodsInWhCat.length})</span>
                              </button>

                              {isOpen && (
                                <div className="pl-2 space-y-1 border-l border-zinc-200 ml-1.5 py-1">
                                  {prodsInWhCat.map((p, pIdx) => (
                                    <div
                                      key={`wh-prod-${p.id || p.code || p.name}-${pIdx}`}
                                      className="flex items-center justify-between p-1.5 bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 transition-colors gap-2"
                                    >
                                      <div className="min-w-0 flex-1">
                                        <p className="font-extrabold text-[11px] text-zinc-800 leading-tight truncate">
                                          {p.name}
                                        </p>
                                        <div className="flex items-center gap-2 mt-0.5">
                                          <span className="text-[10px] text-zinc-500 font-mono shrink-0">
                                            {p.code ? `[${p.code}]` : ''} {p.unit}
                                          </span>
                                          <span className="text-[9px] px-1 font-bold shrink-0 bg-emerald-100 text-emerald-800">
                                            Kho: {p.stock}
                                          </span>
                                        </div>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => handleAdd({
                                          id: p.id,
                                          code: p.code,
                                          name: p.name,
                                          category: p.category,
                                          unit: p.unit,
                                          defaultWarehouse: wh.name,
                                          defaultLoc: p.location,
                                          batchCode: p.batchCode,
                                          expiryDate: p.expiryDate
                                        })}
                                        className={cn(
                                          "px-2 py-1 text-[10px] font-bold rounded-none cursor-pointer flex items-center gap-1 shrink-0 transition-colors",
                                          actionColor
                                        )}
                                      >
                                        <Plus className="w-3 h-3" /> {actionLabel}
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full bg-zinc-50/50 space-y-4 font-sans text-zinc-900">
      {/* NOTIFICATION BANNER */}
      {noticeMsg && (
        <div className={cn(
          "p-3 text-xs font-bold flex items-center justify-between shadow-xs border animate-in fade-in duration-200",
          noticeMsg.type === 'success' ? "bg-emerald-50 text-emerald-900 border-emerald-300" :
          noticeMsg.type === 'error' ? "bg-rose-50 text-rose-900 border-rose-300" :
          "bg-blue-50 text-blue-900 border-blue-300"
        )}>
          <div className="flex items-center gap-2">
            {noticeMsg.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
            {noticeMsg.type === 'error' && <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />}
            {noticeMsg.type === 'info' && <Info className="w-4 h-4 text-blue-600 shrink-0" />}
            <span>{noticeMsg.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setNoticeMsg(null)}
            className="p-1 hover:bg-black/5 text-zinc-500 hover:text-zinc-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* MENU CHỨC NĂNG PHÂN HỆ KHO NPP (PROMINENT FUNCTION MENU BAR) */}
      <div className="bg-white border border-zinc-300 p-3 shadow-sm rounded-none space-y-2">
        <div className="flex items-center justify-between border-b border-zinc-200 pb-2">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 bg-tmmc-primary animate-pulse inline-block"></span>
            <span className="text-xs font-black uppercase text-zinc-800 tracking-wider">
              Chức năng
            </span>
          </div>
          <span className="text-[11px] text-zinc-500 font-medium">
            Đang mở: <strong className="text-tmmc-dark uppercase">{
              activeSubTab === 'dashboard' ? 'Dashboard' :
              activeSubTab === 'inbound' ? '1. Phiếu Nhập Kho' :
              activeSubTab === 'outbound' ? '2. Phiếu Xuất Kho' :
              activeSubTab === 'logs' ? '3. Nhật Ký Giao Dịch & Biến Động Kho' :
              activeSubTab === 'reports' ? '4. Báo Cáo Tồn Kho & HSD' :
              activeSubTab === 'analytics' ? '5. Phân Tích Chuyên Sâu' :
              '6. Cấu hình & Danh Mục'
            }</strong>
          </span>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {[
            ...(canViewDashboard ? [{ id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }] : []),
            ...(canViewInbound ? [{ id: 'inbound', label: '1. Phiếu Nhập Kho', icon: ArrowDownLeft, badge: inboundRows.length }] : []),
            ...(canViewOutbound ? [{ id: 'outbound', label: '2. Phiếu Xuất Kho', icon: ArrowUpRight, badge: outboundRows.length }] : []),
            ...(canViewLogs ? [{ id: 'logs', label: '3. Nhật Ký Giao Dịch & Biến Động', icon: FileText, badge: transactions.length }] : []),
            ...(canViewReports ? [{ id: 'reports', label: '4. Báo Cáo Tồn Kho', icon: BarChart2, badge: products.length }] : []),
            ...(canViewAnalytics ? [{ id: 'analytics', label: '5. Phân Tích Chuyên Sâu', icon: TrendingUp, badge: '5 views' }] : []),
            ...(canViewConfig ? [{ id: 'config', label: '6. Cấu hình & Danh Mục', icon: SettingsIcon, badge: 'Settings' }] : [])
          ].map(tab => {
            const Icon = tab.icon;
            const isActive = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveSubTab(tab.id as any)}
                className={cn(
                  'px-3.5 py-2.5 text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer rounded-none border',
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

      {/* SUB-TAB CONTENTS */}

      {/* TAB 0: DASHBOARD TỔNG QUAN FMCG */}
      {activeSubTab === 'dashboard' && (
        <div className="space-y-4">
          {/* CONTROL & FILTER HEADER BAR */}
          <div className="bg-white border border-zinc-200 p-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-sky-100 text-sky-800 font-bold">
                <LayoutDashboard className="w-5 h-5 text-sky-700" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-black text-zinc-900 uppercase tracking-wide">
                    QUẢN LÝ HẠN SỬ DỤNG
                  </h3>
                  <span className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-800 text-[10px] font-extrabold px-2 py-0.5 border border-emerald-300">
                    <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse"></span>
                    Realtime
                  </span>
                </div>
                <p className="text-[11px] text-zinc-500 font-medium">
                  Hệ thống phân tích Nhập - Xuất - Tồn kho thực tế & cảnh báo rủi ro hạn sử dụng lô hàng
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Warehouse Filter */}
              <div>
                <label className="text-[10px] font-extrabold text-zinc-500 uppercase block mb-0.5">Kho Hàng:</label>
                <select
                  value={dashWarehouse}
                  onChange={e => setDashWarehouse(e.target.value)}
                  className="bg-zinc-50 border border-zinc-300 text-xs font-extrabold px-2.5 py-1.5 focus:outline-none cursor-pointer"
                >
                  <option value="all">Tất cả kho ({warehouses.length})</option>
                  {warehouses.map(w => (
                    <option key={w.id} value={w.code || w.name}>{w.name}</option>
                  ))}
                </select>
              </div>

              {/* Time Range Filter */}
              <div>
                <label className="text-[10px] font-extrabold text-zinc-500 uppercase block mb-0.5">Kỳ Báo Cáo:</label>
                <select
                  value={dashTimeRange}
                  onChange={e => setDashTimeRange(e.target.value)}
                  className="bg-zinc-50 border border-zinc-300 text-xs font-extrabold px-2.5 py-1.5 focus:outline-none cursor-pointer"
                >
                  <option value="Hôm nay">Hôm nay</option>
                  <option value="Tuần này">Tuần này</option>
                  <option value="Tháng này">Tháng này (Mặc định)</option>
                  <option value="Quý này">Quý này</option>
                  <option value="Tất cả">Toàn bộ thời gian</option>
                </select>
              </div>

              {/* Search input */}
              <div>
                <label className="text-[10px] font-extrabold text-zinc-500 uppercase block mb-0.5">Tìm Nhanh:</label>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Mặt hàng, mã lô..."
                    value={dashSearch}
                    onChange={e => setDashSearch(e.target.value)}
                    className="bg-zinc-50 border border-zinc-300 text-xs font-semibold px-2.5 py-1.5 pr-7 focus:outline-none w-40"
                  />
                  {dashSearch && (
                    <button
                      onClick={() => setDashSearch('')}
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
                    setDashWarehouse('all');
                    setDashTimeRange('Tháng này');
                    setDashSearch('');
                  }}
                  variant="outline"
                  className="text-xs font-bold h-8 px-2.5 border-zinc-300 text-zinc-600"
                  title="Đặt lại bộ lọc"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </Button>

                <Button
                  onClick={() => handleExportReportsExcel()}
                  className="bg-tmmc-dark hover:bg-zinc-800 text-white text-xs font-extrabold h-8 px-3 gap-1 rounded-none"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                  Xuất Báo Cáo
                </Button>
              </div>
            </div>
          </div>

          {/* ROW 1: 4 KPI METRIC CARDS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* KPI 1: TỔNG GIÁ TRỊ TỒN KHO */}
            <div className="bg-white border border-zinc-200 p-4 shadow-2xs relative overflow-hidden">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-extrabold text-zinc-500 uppercase tracking-wider">
                  1. Tổng Giá Trị Tồn Kho
                </span>
                <div className="p-2 bg-zinc-100 text-zinc-600 rounded-full">
                  <Package className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-zinc-900 tracking-tight">
                {formatVND(dashboardData.totalStockValue)}
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px]">
                <span className="font-semibold text-zinc-600">
                  <strong className="text-zinc-900">{dashboardData.totalStockUnits.toLocaleString('vi-VN')}</strong> đơn vị ({dashboardData.totalSKUs} SKU)
                </span>
                <span className="inline-flex items-center gap-0.5 text-zinc-700 font-extrabold bg-zinc-100 px-1.5 py-0.5">
                  <ArrowUp className="w-3 h-3 text-emerald-600" /> +4.8%
                </span>
              </div>
            </div>

            {/* KPI 2: TỔNG NHẬP KHO */}
            <div className="bg-white border border-zinc-200 p-4 shadow-2xs relative overflow-hidden">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-extrabold text-zinc-500 uppercase tracking-wider">
                  2. Tổng Nhập Kho ({dashTimeRange})
                </span>
                <div className="p-2 bg-zinc-100 text-zinc-600 rounded-full">
                  <ArrowDownLeft className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-zinc-900 tracking-tight">
                {dashboardData.periodInboundUnits.toLocaleString('vi-VN')} <span className="text-xs font-bold text-zinc-500">đơn vị</span>
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px]">
                <span className="font-semibold text-zinc-600">
                  Trị giá: <strong className="text-zinc-900">{formatVND(dashboardData.periodInboundValue)}</strong>
                </span>
                <span className="inline-flex items-center gap-0.5 text-zinc-700 font-extrabold bg-zinc-100 px-1.5 py-0.5">
                  <ArrowUp className="w-3 h-3 text-emerald-600" /> +12%
                </span>
              </div>
            </div>

            {/* KPI 3: TỔNG XUẤT KHO */}
            <div className="bg-white border border-zinc-200 p-4 shadow-2xs relative overflow-hidden">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-extrabold text-zinc-500 uppercase tracking-wider">
                  3. Tổng Xuất Kho ({dashTimeRange})
                </span>
                <div className="p-2 bg-zinc-100 text-zinc-600 rounded-full">
                  <ArrowUpRight className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-zinc-900 tracking-tight">
                {dashboardData.periodOutboundUnits.toLocaleString('vi-VN')} <span className="text-xs font-bold text-zinc-500">đơn vị</span>
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px]">
                <span className="font-semibold text-zinc-600">
                  Trị giá: <strong className="text-zinc-900">{formatVND(dashboardData.periodOutboundValue)}</strong>
                </span>
                <span className="inline-flex items-center gap-0.5 text-zinc-700 font-extrabold bg-zinc-100 px-1.5 py-0.5">
                  Tỉ lệ 88%
                </span>
              </div>
            </div>

            {/* KPI 4: CẢNH BÁO FEFO & TỒN TỐI THIỂU */}
            <div className="bg-white border border-zinc-200 p-4 shadow-2xs relative overflow-hidden">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-extrabold text-zinc-500 uppercase tracking-wider">
                  4. Cảnh Báo FMCG (Cận Hạn & Min)
                </span>
                <div className="p-2 bg-zinc-100 text-zinc-600 rounded-full">
                  <ShieldAlert className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-zinc-900 tracking-tight">
                {dashboardData.fefoAlertCount} <span className="text-xs font-bold text-zinc-500">lô rủi ro HSD</span>
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px]">
                <span className="font-semibold text-zinc-600">
                  <strong className="text-zinc-900">{dashboardData.minStockAlertCount} SKU</strong> dưới min stock
                </span>
                <span className="inline-flex items-center gap-0.5 text-rose-700 font-extrabold bg-rose-50 border border-rose-200 px-1.5 py-0.5">
                  Cần xử lý!
                </span>
              </div>
            </div>
          </div>

          {/* FMCG DAILY TRANSACTION SUMMARY BLOCK */}
          <div className="bg-white border border-zinc-200 p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-2.5 h-6 bg-tmmc-dark"></div>
                <div>
                  <h4 className="text-xs font-black uppercase text-zinc-900 tracking-wider">
                    TỔNG HỢP NHẬP - XUẤT FMCG THEO HÀNG HÓA
                  </h4>
                  <p className="text-[11px] text-zinc-500 font-medium">
                    Gộp giao dịch phát sinh nhiều lần trong ngày và tính tổng số lượng
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 bg-zinc-50 border border-zinc-200 px-2 py-1 text-xs">
                  <span className="text-[10px] font-bold text-zinc-500 uppercase">Từ:</span>
                  <input
                    type="date"
                    value={fmcgDashStartDate}
                    onChange={(e) => setFmcgDashStartDate(e.target.value)}
                    className="bg-transparent border-none outline-none font-bold text-zinc-800 text-[11px] w-28 cursor-pointer"
                  />
                </div>
                <div className="flex items-center gap-1.5 bg-zinc-50 border border-zinc-200 px-2 py-1 text-xs">
                  <span className="text-[10px] font-bold text-zinc-500 uppercase">Đến:</span>
                  <input
                    type="date"
                    value={fmcgDashEndDate}
                    onChange={(e) => setFmcgDashEndDate(e.target.value)}
                    className="bg-transparent border-none outline-none font-bold text-zinc-800 text-[11px] w-28 cursor-pointer"
                  />
                </div>
                <Button
                  onClick={() => {
                    const initialKeys: Record<string, boolean> = {};
                    fmcgGroupedData.forEach(row => {
                      initialKeys[row.key] = true;
                    });
                    setFmcgSelectedKeys(initialKeys);
                    setFmcgDetailsModalOpen(true);
                  }}
                  className="bg-tmmc-dark hover:bg-tmmc-dark/95 text-white font-extrabold text-[11px] h-7 px-3 flex items-center gap-1 shrink-0"
                >
                  <Eye className="w-3.5 h-3.5" /> Xem Chi Tiết & In ({fmcgGroupedData.length})
                </Button>
                <Button
                  onClick={handleExportFMCGExcel}
                  className="bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-[11px] h-7 px-3 flex items-center gap-1 shrink-0"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" /> Xuất Excel
                </Button>
              </div>
            </div>

            {fmcgGroupedData.length === 0 ? (
              <div className="py-6 text-center bg-zinc-50 border border-zinc-150 text-zinc-400 text-xs font-semibold italic">
                Không tìm thấy giao dịch nhập/xuất FMCG nào trong thời gian đã chọn (hoặc không có giao dịch trùng ngày).
              </div>
            ) : (
              <div className="overflow-x-auto border border-zinc-200">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-zinc-50 text-zinc-700 border-b border-zinc-200 text-[10px] uppercase font-bold tracking-wider">
                      <th className="p-2.5 font-bold text-center w-12">STT</th>
                      <th className="p-2.5 font-bold">Ngày</th>
                      <th className="p-2.5 font-bold">Mã Hàng</th>
                      <th className="p-2.5 font-bold">Tên Mặt Hàng / Quy Cách</th>
                      <th className="p-2.5 font-bold text-center">ĐVT</th>
                      <th className="p-2.5 font-bold text-right text-sky-700 bg-sky-50/30">Tổng Nhập</th>
                      <th className="p-2.5 font-bold text-right text-purple-700 bg-purple-50/30">Tổng Xuất</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-150 font-medium text-zinc-800">
                    {fmcgGroupedData.slice(0, 5).map((row, idx) => {
                      let formattedDate = row.date;
                      try {
                        formattedDate = format(new Date(row.date), 'dd/MM/yyyy');
                      } catch (e) {}

                      return (
                        <tr key={row.key} className="hover:bg-zinc-50 transition-colors">
                          <td className="p-2.5 text-center text-zinc-450 font-semibold">{idx + 1}</td>
                          <td className="p-2.5 font-mono text-zinc-600 font-bold">{formattedDate}</td>
                          <td className="p-2.5 font-mono font-bold text-rose-600">{row.itemCode}</td>
                          <td className="p-2.5 font-bold text-zinc-900">{row.itemName}</td>
                          <td className="p-2.5 text-center text-zinc-500 font-bold">{row.unit}</td>
                          <td className="p-2.5 text-right font-black text-sky-700 bg-sky-50/20">{row.inboundQty.toLocaleString('vi-VN')}</td>
                          <td className="p-2.5 text-right font-black text-purple-700 bg-purple-50/20">{row.outboundQty.toLocaleString('vi-VN')}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {fmcgGroupedData.length > 5 && (
                  <div className="bg-zinc-50/50 p-2 text-center border-t border-zinc-200">
                    <button
                      onClick={() => {
                        const initialKeys: Record<string, boolean> = {};
                        fmcgGroupedData.forEach(row => {
                          initialKeys[row.key] = true;
                        });
                        setFmcgSelectedKeys(initialKeys);
                        setFmcgDetailsModalOpen(true);
                      }}
                      className="text-xs font-extrabold text-tmmc-dark hover:underline flex items-center justify-center gap-1 mx-auto cursor-pointer"
                    >
                      Xem toàn bộ {fmcgGroupedData.length} dòng hàng hóa gộp trong ngày <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ROW 2: PIPELINE PHÂN TẦNG RỦI RO HẠN SỬ DỤNG FMCG (FEFO STAGE KANBAN) */}
          <div className="bg-white border border-zinc-200 p-4 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-2.5">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 bg-amber-500"></div>
                <h4 className="text-xs font-black uppercase text-zinc-900 tracking-wider">
                  QUY TRÌNH QUẢN LÝ HẠN SỬ DỤNG LÔ HÀNG
                </h4>
                <span className="text-[11px] text-zinc-500 font-medium">
                  (Tổng số lô kiểm soát: {dashboardData.totalSKUs} mã)
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setActiveSubTab('reports')}
                  className="text-xs font-bold text-sky-700 hover:text-sky-900 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <span>Xem Báo Cáo Chi Tiết HSD</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* 5 PIPELINE COLUMNS */}
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-3">
              {/* STAGE 1: ĐÃ HẾT HẠN */}
              <div className="bg-white border border-zinc-200 border-t-2 border-t-rose-600 flex flex-col h-full shadow-2xs">
                <div className="bg-zinc-50 border-b border-zinc-200 p-2.5 flex items-center justify-between text-xs font-bold text-zinc-900">
                  <span className="flex items-center gap-1.5">
                    <X className="w-3.5 h-3.5 text-rose-600" /> 1. Đã Hết Hạn
                  </span>
                  <span className="bg-rose-100 text-rose-800 border border-rose-200 text-[10px] px-1.5 py-0.5 font-extrabold">
                    {dashboardData.pipeline.stage1Expired.length} lô
                  </span>
                </div>
                <div className="p-2 text-[10px] text-zinc-600 font-bold bg-zinc-50/50 border-b border-zinc-200 flex justify-between">
                  <span>Cần tiêu huỷ / Trả NCC</span>
                  <span className="text-rose-700 font-extrabold">{dashboardData.pipeline.stage1Expired.reduce((sum, p) => sum + ((p.currentStock ?? (p as any).quantity) || 0), 0)} sp</span>
                </div>
                <div className="p-2 space-y-2 flex-1 overflow-y-auto max-h-[320px]">
                  {dashboardData.pipeline.stage1Expired.length === 0 ? (
                    <div className="text-center py-6 text-zinc-400 text-xs font-medium">
                      Không có lô hết hạn
                    </div>
                  ) : (
                    dashboardData.pipeline.stage1Expired.map(p => (
                      <div key={p.id} className="bg-white p-2.5 border border-zinc-200 shadow-2xs space-y-1">
                        <div className="font-extrabold text-xs text-zinc-900 line-clamp-1">{p.name}</div>
                        <div className="flex items-center justify-between text-[11px] text-zinc-600 font-mono">
                          <span>[{p.code}]</span>
                          <span className="text-rose-700 font-black">SL: {p.currentStock ?? (p as any).quantity}</span>
                        </div>
                        <div className="text-[10px] bg-zinc-100 text-zinc-700 px-1.5 py-0.5 font-bold flex items-center justify-between border border-zinc-200">
                          <span>Lô: {p.batchCode || 'N/A'}</span>
                          <span className="text-rose-700">HSD: {p.expiryDate || '-'}</span>
                        </div>
                        <div className="pt-1 flex justify-end">
                          <button
                            onClick={() => setActiveSubTab('outbound')}
                            className="text-[10px] font-extrabold text-rose-700 hover:text-rose-900 underline cursor-pointer"
                          >
                            Lập phiếu xuất huỷ
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* STAGE 2: CẬN ĐÁT GẤP (< 30 NGÀY) */}
              <div className="bg-white border border-zinc-200 border-t-2 border-t-orange-500 flex flex-col h-full shadow-2xs">
                <div className="bg-zinc-50 border-b border-zinc-200 p-2.5 flex items-center justify-between text-xs font-bold text-zinc-900">
                  <span className="flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-orange-600" /> 2. Cận Hạn (&lt; 30 Ngày)
                  </span>
                  <span className="bg-orange-100 text-orange-800 border border-orange-200 text-[10px] px-1.5 py-0.5 font-extrabold">
                    {dashboardData.pipeline.stage2Urgent.length} lô
                  </span>
                </div>
                <div className="p-2 text-[10px] text-zinc-600 font-bold bg-zinc-50/50 border-b border-zinc-200 flex justify-between">
                  <span>Ưu tiên khuyến mại / xả hàng</span>
                  <span className="text-orange-700 font-extrabold">{dashboardData.pipeline.stage2Urgent.reduce((sum, p) => sum + ((p.currentStock ?? (p as any).quantity) || 0), 0)} sp</span>
                </div>
                <div className="p-2 space-y-2 flex-1 overflow-y-auto max-h-[320px]">
                  {dashboardData.pipeline.stage2Urgent.length === 0 ? (
                    <div className="text-center py-6 text-zinc-400 text-xs font-medium">
                      Không có lô cận hạn &lt;30 ngày
                    </div>
                  ) : (
                    dashboardData.pipeline.stage2Urgent.map(p => (
                      <div key={p.id} className="bg-white p-2.5 border border-zinc-200 shadow-2xs space-y-1">
                        <div className="font-extrabold text-xs text-zinc-900 line-clamp-1">{p.name}</div>
                        <div className="flex items-center justify-between text-[11px] text-zinc-600 font-mono">
                          <span>[{p.code}]</span>
                          <span className="text-orange-700 font-black">SL: {p.currentStock ?? (p as any).quantity}</span>
                        </div>
                        <div className="text-[10px] bg-zinc-100 text-zinc-700 px-1.5 py-0.5 font-bold flex items-center justify-between border border-zinc-200">
                          <span>Lô: {p.batchCode || 'N/A'}</span>
                          <span className="text-orange-700">HSD: {p.expiryDate || '-'}</span>
                        </div>
                        <div className="pt-1 flex justify-end">
                          <button
                            onClick={() => setActiveSubTab('outbound')}
                            className="text-[10px] font-extrabold text-orange-800 hover:text-orange-950 underline cursor-pointer"
                          >
                            Ưu tiên xuất bán (FEFO)
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* STAGE 3: CẢNH BÁO SỚM (31 - 60 NGÀY) */}
              <div className="bg-white border border-zinc-200 border-t-2 border-t-amber-500 flex flex-col h-full shadow-2xs">
                <div className="bg-zinc-50 border-b border-zinc-200 p-2.5 flex items-center justify-between text-xs font-bold text-zinc-900">
                  <span className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-amber-600" /> 3. Cảnh Báo (31-60 Ngày)
                  </span>
                  <span className="bg-amber-100 text-amber-800 border border-amber-200 text-[10px] px-1.5 py-0.5 font-extrabold">
                    {dashboardData.pipeline.stage3Warning.length} lô
                  </span>
                </div>
                <div className="p-2 text-[10px] text-zinc-600 font-bold bg-zinc-50/50 border-b border-zinc-200 flex justify-between">
                  <span>Sắp xếp xuất kho theo FEFO</span>
                  <span className="text-amber-700 font-extrabold">{dashboardData.pipeline.stage3Warning.reduce((sum, p) => sum + ((p.currentStock ?? (p as any).quantity) || 0), 0)} sp</span>
                </div>
                <div className="p-2 space-y-2 flex-1 overflow-y-auto max-h-[320px]">
                  {dashboardData.pipeline.stage3Warning.length === 0 ? (
                    <div className="text-center py-6 text-zinc-400 text-xs font-medium">
                      An toàn, không có lô 31-60 ngày
                    </div>
                  ) : (
                    dashboardData.pipeline.stage3Warning.map(p => (
                      <div key={p.id} className="bg-white p-2.5 border border-zinc-200 shadow-2xs space-y-1">
                        <div className="font-extrabold text-xs text-zinc-900 line-clamp-1">{p.name}</div>
                        <div className="flex items-center justify-between text-[11px] text-zinc-600 font-mono">
                          <span>[{p.code}]</span>
                          <span className="text-amber-800 font-black">SL: {p.currentStock ?? (p as any).quantity}</span>
                        </div>
                        <div className="text-[10px] bg-zinc-100 text-zinc-700 px-1.5 py-0.5 font-bold flex items-center justify-between border border-zinc-200">
                          <span>Lô: {p.batchCode || 'N/A'}</span>
                          <span>HSD: {p.expiryDate || '-'}</span>
                        </div>
                        <div className="pt-1 flex justify-end">
                          <button
                            onClick={() => setActiveSubTab('outbound')}
                            className="text-[10px] font-extrabold text-amber-800 hover:text-amber-950 underline cursor-pointer"
                          >
                            Lập kế hoạch xuất
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* STAGE 4: AN TOÀN (61 - 90 NGÀY) */}
              <div className="bg-white border border-zinc-200 border-t-2 border-t-sky-600 flex flex-col h-full shadow-2xs">
                <div className="bg-zinc-50 border-b border-zinc-200 p-2.5 flex items-center justify-between text-xs font-bold text-zinc-900">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-sky-600" /> 4. An Toàn (61-90 Ngày)
                  </span>
                  <span className="bg-sky-100 text-sky-800 border border-sky-200 text-[10px] px-1.5 py-0.5 font-extrabold">
                    {dashboardData.pipeline.stage4Safe.length} lô
                  </span>
                </div>
                <div className="p-2 text-[10px] text-zinc-600 font-bold bg-zinc-50/50 border-b border-zinc-200 flex justify-between">
                  <span>Theo dõi vòng quay chuẩn</span>
                  <span className="text-sky-700 font-extrabold">{dashboardData.pipeline.stage4Safe.reduce((sum, p) => sum + ((p.currentStock ?? (p as any).quantity) || 0), 0)} sp</span>
                </div>
                <div className="p-2 space-y-2 flex-1 overflow-y-auto max-h-[320px]">
                  {dashboardData.pipeline.stage4Safe.length === 0 ? (
                    <div className="text-center py-6 text-zinc-400 text-xs font-medium">
                      Không có sản phẩm trong nhóm 61-90 ngày
                    </div>
                  ) : (
                    dashboardData.pipeline.stage4Safe.map(p => (
                      <div key={p.id} className="bg-white p-2.5 border border-zinc-200 shadow-2xs space-y-1">
                        <div className="font-extrabold text-xs text-zinc-900 line-clamp-1">{p.name}</div>
                        <div className="flex items-center justify-between text-[11px] text-zinc-600 font-mono">
                          <span>[{p.code}]</span>
                          <span className="text-sky-800 font-black">SL: {p.currentStock ?? (p as any).quantity}</span>
                        </div>
                        <div className="text-[10px] bg-zinc-100 text-zinc-700 px-1.5 py-0.5 font-bold flex items-center justify-between border border-zinc-200">
                          <span>Lô: {p.batchCode || 'N/A'}</span>
                          <span>HSD: {p.expiryDate || '-'}</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* STAGE 5: HẠN RẤT TỐT (> 90 NGÀY) */}
              <div className="bg-white border border-zinc-200 border-t-2 border-t-emerald-600 flex flex-col h-full shadow-2xs">
                <div className="bg-zinc-50 border-b border-zinc-200 p-2.5 flex items-center justify-between text-xs font-bold text-zinc-900">
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> 5. Hạn Tốt (&gt; 90 Ngày)
                  </span>
                  <span className="bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] px-1.5 py-0.5 font-extrabold">
                    {dashboardData.pipeline.stage5Good.length} lô
                  </span>
                </div>
                <div className="p-2 text-[10px] text-zinc-600 font-bold bg-zinc-50/50 border-b border-zinc-200 flex justify-between">
                  <span>Tồn kho an toàn dài hạn</span>
                  <span className="text-emerald-700 font-extrabold">{dashboardData.pipeline.stage5Good.reduce((sum, p) => sum + ((p.currentStock ?? (p as any).quantity) || 0), 0)} sp</span>
                </div>
                <div className="p-2 space-y-2 flex-1 overflow-y-auto max-h-[320px]">
                  {dashboardData.pipeline.stage5Good.length === 0 ? (
                    <div className="text-center py-6 text-zinc-400 text-xs font-medium">
                      Chưa có lô ghi nhận hạn &gt;90 ngày
                    </div>
                  ) : (
                    dashboardData.pipeline.stage5Good.map(p => (
                      <div key={p.id} className="bg-white p-2.5 border border-zinc-200 shadow-2xs space-y-1">
                        <div className="font-extrabold text-xs text-zinc-900 line-clamp-1">{p.name}</div>
                        <div className="flex items-center justify-between text-[11px] text-zinc-600 font-mono">
                          <span>[{p.code}]</span>
                          <span className="text-emerald-800 font-black">SL: {p.currentStock ?? (p as any).quantity}</span>
                        </div>
                        <div className="text-[10px] bg-zinc-100 text-zinc-700 px-1.5 py-0.5 font-bold flex items-center justify-between border border-zinc-200">
                          <span>Lô: {p.batchCode || 'N/A'}</span>
                          <span>HSD: {p.expiryDate || 'Dài hạn'}</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* ROW 3: BOTTOM 3 ANALYTICS PANELS (Matching bottom row of CRM reference layout) */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* PANEL 1: CƠ CẤU TỒN KHO THEO DANH MỤC */}
            <div className="bg-white border border-zinc-200 p-4 shadow-sm space-y-3 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between border-b border-zinc-200 pb-2">
                  <div className="flex items-center gap-2">
                    <PieChart className="w-4 h-4 text-sky-600" />
                    <h4 className="text-xs font-black uppercase text-zinc-900">
                      Cơ Cấu Tồn Kho Theo Nhóm Hàng
                    </h4>
                  </div>
                  <span className="text-[10px] text-zinc-500 font-bold">
                    {dashboardData.catList.length} nhóm
                  </span>
                </div>

                <div className="mt-3 space-y-2.5 max-h-[280px] overflow-y-auto pr-1">
                  {dashboardData.catList.map((cat, idx) => {
                    const colors = [
                      'bg-sky-600 text-sky-600',
                      'bg-emerald-600 text-emerald-600',
                      'bg-amber-500 text-amber-500',
                      'bg-purple-600 text-purple-600',
                      'bg-rose-600 text-rose-600',
                      'bg-indigo-600 text-indigo-600'
                    ];
                    const barColor = colors[idx % colors.length].split(' ')[0];
                    return (
                      <div key={cat.name} className="space-y-1">
                        <div className="flex items-center justify-between text-xs font-bold text-zinc-800">
                          <span className="line-clamp-1">{cat.name}</span>
                          <span className="text-[11px] text-zinc-600 shrink-0 ml-2">
                            {cat.units.toLocaleString('vi-VN')} sp ({cat.percent}%)
                          </span>
                        </div>
                        <div className="w-full bg-zinc-100 h-2 rounded-none overflow-hidden">
                          <div
                            className={cn("h-full transition-all duration-500", barColor)}
                            style={{ width: `${Math.min(cat.percent, 100)}%` }}
                          ></div>
                        </div>
                        <div className="flex justify-between text-[10px] text-zinc-500">
                          <span>{cat.count} mã SKU</span>
                          <span className="font-extrabold text-zinc-700">{formatVND(cat.value)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 border-t border-zinc-100 flex items-center justify-between text-xs font-extrabold text-zinc-700">
                <span>Tổng cộng tồn:</span>
                <span className="text-sky-700 font-black">{dashboardData.totalStockUnits.toLocaleString('vi-VN')} đơn vị</span>
              </div>
            </div>

            {/* PANEL 2: LUỒNG GIAO DỊCH NHẬP / XUẤT MỚI NHẤT */}
            <div className="bg-white border border-zinc-200 p-4 shadow-sm space-y-3 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between border-b border-zinc-200 pb-2">
                  <div className="flex items-center gap-2">
                    <Activity className="w-4 h-4 text-emerald-600" />
                    <h4 className="text-xs font-black uppercase text-zinc-900">
                      Giao Dịch Biến Động Kho Mới Nhất
                    </h4>
                  </div>
                  <span className="text-[10px] text-zinc-500 font-bold">
                    Cập nhật liên tục
                  </span>
                </div>

                <div className="mt-3 space-y-2 max-h-[280px] overflow-y-auto">
                  {dashboardData.recentTxs.length === 0 ? (
                    <div className="text-center py-8 text-zinc-400 text-xs font-medium">
                      Chưa phát sinh giao dịch nhập xuất
                    </div>
                  ) : (
                    dashboardData.recentTxs.map(t => (
                      <div key={t.id} className="p-2 bg-zinc-50 border border-zinc-200 flex items-center justify-between text-xs gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className={cn(
                              "text-[9px] font-black uppercase px-1.5 py-0.2 rounded-none",
                              t.type === 'inbound' ? "bg-emerald-100 text-emerald-800" :
                              t.type === 'outbound' ? "bg-purple-100 text-purple-800" :
                              "bg-amber-100 text-amber-800"
                            )}>
                              {t.type === 'inbound' ? 'NHẬP' : t.type === 'outbound' ? 'XUẤT' : 'TRẢ'}
                            </span>
                            <span className="font-extrabold text-zinc-900 truncate">{t.itemName || t.itemCode}</span>
                          </div>
                          <div className="text-[10px] text-zinc-500 flex items-center gap-2 mt-0.5">
                            <span>{t.timestamp ? format(new Date(t.timestamp), 'HH:mm dd/MM') : '-'}</span>
                            <span>•</span>
                            <span>{t.warehouse || 'Kho A'}</span>
                            <span>•</span>
                            <span>{t.performer || 'NV Kho'}</span>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className={cn(
                            "font-black text-xs",
                            t.type === 'inbound' ? "text-emerald-700" : "text-purple-700"
                          )}>
                            {t.type === 'inbound' ? `+${t.quantity}` : `-${t.quantity}`} {t.unit || 'sp'}
                          </div>
                          <div className="text-[9px] text-zinc-400 font-mono">
                            Mã: {t.code}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="pt-2 border-t border-zinc-100 text-right">
                <button
                  onClick={() => setActiveSubTab('logs')}
                  className="text-xs font-extrabold text-tmmc-dark hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>Xem toàn bộ nhật ký giao dịch</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* PANEL 3: TỔNG QUAN SO SÁNH VÀ TỐC ĐỘ VÒNG QUAY */}
            <div className="bg-white border border-zinc-200 p-4 shadow-sm space-y-3 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between border-b border-zinc-200 pb-2">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-purple-600" />
                    <h4 className="text-xs font-black uppercase text-zinc-900">
                      So Sánh Nhập vs Xuất Kho ({dashTimeRange})
                    </h4>
                  </div>
                  <span className="text-[10px] text-zinc-500 font-bold">
                    Khối lượng (Units)
                  </span>
                </div>

                <div className="mt-4 space-y-4">
                  {/* Visual Bar Comparison */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs font-extrabold">
                      <span className="text-emerald-700 flex items-center gap-1">
                        <ArrowDownLeft className="w-3.5 h-3.5" /> Tổng Nhập Kho:
                      </span>
                      <span className="text-emerald-800">{dashboardData.periodInboundUnits.toLocaleString('vi-VN')} sp</span>
                    </div>
                    <div className="w-full bg-zinc-100 h-3">
                      <div
                        className="bg-emerald-600 h-full transition-all duration-500"
                        style={{
                          width: `${Math.min(
                            100,
                            dashboardData.periodInboundUnits + dashboardData.periodOutboundUnits > 0
                              ? (dashboardData.periodInboundUnits / (dashboardData.periodInboundUnits + dashboardData.periodOutboundUnits)) * 100
                              : 50
                          )}%`
                        }}
                      ></div>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-xs font-extrabold">
                      <span className="text-purple-700 flex items-center gap-1">
                        <ArrowUpRight className="w-3.5 h-3.5" /> Tổng Xuất Kho:
                      </span>
                      <span className="text-purple-800">{dashboardData.periodOutboundUnits.toLocaleString('vi-VN')} sp</span>
                    </div>
                    <div className="w-full bg-zinc-100 h-3">
                      <div
                        className="bg-purple-600 h-full transition-all duration-500"
                        style={{
                          width: `${Math.min(
                            100,
                            dashboardData.periodInboundUnits + dashboardData.periodOutboundUnits > 0
                              ? (dashboardData.periodOutboundUnits / (dashboardData.periodInboundUnits + dashboardData.periodOutboundUnits)) * 100
                              : 50
                          )}%`
                        }}
                      ></div>
                    </div>
                  </div>

                  {/* Summary Metric Boxes */}
                  <div className="grid grid-cols-2 gap-2 pt-2">
                    <div className="bg-zinc-50 border border-zinc-200 p-2.5 text-center">
                      <div className="text-[10px] font-extrabold text-zinc-500 uppercase">
                        Tỉ Lệ Xuất / Nhập
                      </div>
                      <div className="text-lg font-black text-zinc-900 mt-0.5">
                        {dashboardData.periodInboundUnits > 0
                          ? `${Math.round((dashboardData.periodOutboundUnits / dashboardData.periodInboundUnits) * 100)}%`
                          : '100%'}
                      </div>
                    </div>

                    <div className="bg-zinc-50 border border-zinc-200 p-2.5 text-center">
                      <div className="text-[10px] font-extrabold text-zinc-500 uppercase">
                        Cân Bằng Tồn Kho
                      </div>
                      <div className="text-lg font-black text-emerald-700 mt-0.5">
                        An Toàn
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-zinc-100 text-right">
                <button
                  onClick={() => setActiveSubTab('analytics')}
                  className="text-xs font-extrabold text-tmmc-dark hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>Mở phân tích chuyên sâu</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* ROW 4: FAST ACTION BANNER CARDS (CRM Footer Style cards from the image) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
            <div
              onClick={() => setActiveSubTab('outbound')}
              className="bg-gradient-to-r from-tmmc-dark to-zinc-800 text-white p-4 border border-zinc-800 shadow-md cursor-pointer hover:shadow-lg transition-all group flex items-center justify-between"
            >
              <div>
                <div className="text-[10px] font-bold text-amber-400 uppercase tracking-wider mb-1">
                  QUY TRÌNH XUẤT KHO FEFO
                </div>
                <h5 className="text-sm font-black text-white group-hover:text-amber-300 transition-colors">
                  Xuất Hàng Ưu Tiên Theo Hạn Sử Dụng
                </h5>
                <p className="text-[11px] text-zinc-300 font-medium mt-1">
                  Tự động gợi ý các lô hàng cận hạn xuất trước
                </p>
              </div>
              <ChevronRight className="w-6 h-6 text-amber-400 group-hover:translate-x-1 transition-transform shrink-0" />
            </div>

            <div
              onClick={() => setActiveSubTab('reports')}
              className="bg-gradient-to-r from-sky-900 to-sky-950 text-white p-4 border border-sky-800 shadow-md cursor-pointer hover:shadow-lg transition-all group flex items-center justify-between"
            >
              <div>
                <div className="text-[10px] font-bold text-sky-300 uppercase tracking-wider mb-1">
                  BÁO CÁO TỒN KHO & HSD
                </div>
                <h5 className="text-sm font-black text-white group-hover:text-sky-200 transition-colors">
                  Tối Ưu Kiểm Soát Lô & Vị Trí Kho
                </h5>
                <p className="text-[11px] text-sky-200/80 font-medium mt-1">
                  Tra cứu chi tiết từng vị trí shelf / room
                </p>
              </div>
              <ChevronRight className="w-6 h-6 text-sky-300 group-hover:translate-x-1 transition-transform shrink-0" />
            </div>

            <div
              onClick={() => handleExportReportsExcel()}
              className="bg-gradient-to-r from-emerald-900 to-emerald-950 text-white p-4 border border-emerald-800 shadow-md cursor-pointer hover:shadow-lg transition-all group flex items-center justify-between"
            >
              <div>
                <div className="text-[10px] font-bold text-emerald-300 uppercase tracking-wider mb-1">
                  DỮ LIỆU BÁO CÁO KHO
                </div>
                <h5 className="text-sm font-black text-white group-hover:text-emerald-200 transition-colors">
                  Xuất File Báo Cáo Nhập Xuất Tồn Excel
                </h5>
                <p className="text-[11px] text-emerald-200/80 font-medium mt-1">
                  Đầy đủ dữ liệu lô hàng, HSD & trị giá tồn
                </p>
              </div>
              <FileSpreadsheet className="w-6 h-6 text-emerald-300 group-hover:scale-110 transition-transform shrink-0" />
            </div>
          </div>
        </div>
      )}

      {/* TAB 1: PHIẾU NHẬP KHO */}
      {activeSubTab === 'inbound' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* LEFT 2 COLS: PENDING RECEIPT TABLE */}
          <div className="lg:col-span-2 space-y-3">
            <div className="bg-tmmc-dark text-white px-4 py-2.5 text-xs font-extrabold flex items-center justify-between uppercase tracking-wider rounded-none">
              <span>Danh Sách Mặt Hàng Chờ Nhập Kho</span>
              <span className="text-[10px] text-zinc-300 font-normal">
                Tổng: {inboundRows.length} mặt hàng
              </span>
            </div>

            <div className="bg-white border border-zinc-200 p-4 space-y-4">
              {/* ATTACH DOCUMENT SECTION FOR INBOUND VOUCHER */}
              <div className="bg-sky-50/80 border border-sky-200 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Paperclip className="w-4 h-4 text-sky-700 shrink-0" />
                  <div>
                    <div className="text-xs font-bold text-sky-900">Chứng từ đính kèm (Hóa đơn / Phiếu giao hàng / Hình ảnh)</div>
                    <div className="text-[11px] text-sky-700">Tải lên ảnh hoặc tập tin chứng từ để lưu trữ theo dõi trong Nhật ký giao dịch.</div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {inboundDoc ? (
                    <div className="flex items-center gap-2 bg-white border border-sky-300 px-2.5 py-1 text-xs font-bold text-sky-900 shadow-2xs">
                      <FileCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span className="truncate max-w-[160px]">{inboundDoc.name}</span>
                      <button
                        type="button"
                        onClick={() => setViewingDoc({ url: inboundDoc.url, name: inboundDoc.name, code: 'Phiếu Nhập Kho' })}
                        className="text-sky-600 hover:text-sky-800 p-0.5 cursor-pointer"
                        title="Xem chứng từ"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setInboundDoc(null)}
                        className="text-rose-500 hover:text-rose-700 p-0.5 cursor-pointer"
                        title="Xóa đính kèm"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <label className="cursor-pointer inline-flex items-center gap-1.5 bg-white hover:bg-sky-100 border border-sky-300 text-sky-800 font-bold text-xs px-3 py-1.5 transition-colors">
                      <Upload className="w-3.5 h-3.5" />
                      <span>+ Đính kèm chứng từ</span>
                      <input
                        type="file"
                        accept="image/*,.pdf,.doc,.docx"
                        onChange={(e) => handleFileUpload(e, setInboundDoc)}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>
              </div>

              <div className="flex justify-start">
                <Button onClick={addInboundRow} variant="outline" className="text-xs font-bold gap-1.5 h-8">
                  <Plus className="w-3.5 h-3.5" />
                  Thêm dòng trống
                </Button>
              </div>

              <div className="overflow-x-auto border border-zinc-200 min-h-[380px] pb-32">
                <table className="w-full text-left text-xs">
                  <thead className="bg-zinc-100 border-b border-zinc-200 font-bold text-zinc-700 uppercase text-[10px] tracking-wider">
                    <tr>
                      <th className="p-2 min-w-[130px]">Nhóm hàng</th>
                      <th className="p-2 min-w-[180px]">Mặt Hàng (Chọn hoặc Gõ)</th>
                      <th className="p-2 min-w-[110px]">Kho</th>
                      <th className="p-2 min-w-[120px]">Vị trí</th>
                      <th className="p-2 w-24 text-center">SL</th>
                      <th className="p-2 min-w-[110px]">Mã lô hàng</th>
                      <th className="p-2 min-w-[150px]">Ngày & Giờ nhập</th>
                      <th className="p-2 min-w-[150px]">Ngày hết hạn</th>
                      <th className="p-2 min-w-[120px]">Ghi chú</th>
                      <th className="p-2 w-12 text-center">Xóa</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200">
                    {inboundRows.map((row, index) => (
                      <InboundRowItem
                        key={row.id || index}
                        row={row}
                        index={index}
                        allCatalogItemOptions={allCatalogItemOptions}
                        warehouses={warehouses}
                        locations={locations}
                        allCategoryOptions={allCategoryOptions}
                        updateInboundRow={updateInboundRow}
                        removeInboundRow={removeInboundRow}
                      />
                    ))}
                    {inboundRows.length === 0 && (
                      <tr>
                        <td colSpan={9} className="p-6 text-center text-zinc-400 text-xs italic">
                          Chưa có mặt hàng nào trong danh sách chờ nhập kho. Bấm "+ Thêm dòng trống" hoặc chọn từ bảng bên phải.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end pt-2">
                <Button onClick={confirmInbound} className="bg-tmmc-dark hover:bg-tmmc-dark/90 text-white font-extrabold text-xs h-10 px-6 gap-2">
                  <CheckCircle2 className="w-4 h-4" />
                  Xác Nhận Nhập Kho
                </Button>
              </div>
            </div>
          </div>

          {/* RIGHT 1 COL: QUICK LOOKUP & CATALOG TREE */}
          {renderQuickLookupPanel('inbound')}
        </div>
      )}

      {/* TAB 2: PHIẾU XUẤT KHO */}
      {activeSubTab === 'outbound' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 space-y-4">
            <div className="bg-amber-500 text-zinc-950 px-4 py-2.5 text-xs font-black flex flex-col sm:flex-row sm:items-center justify-between gap-2 uppercase tracking-wider rounded-none">
              <span>Thông Tin Tạo Phiếu Xuất (Nhiều Dòng)</span>
              <div className="flex items-center gap-2 text-xs font-bold lowercase">
                <span className="uppercase">Thời gian xuất:</span>
                <input
                  type="datetime-local"
                  value={outboundTime.slice(0, 19)}
                  onChange={e => setOutboundTime(e.target.value)}
                  className="bg-white text-zinc-900 px-2 py-1 border border-amber-600 text-xs font-bold focus:outline-none rounded-none"
                />
              </div>
            </div>

            <div className="bg-white border border-zinc-200 p-4 space-y-4">
              {/* ATTACH DOCUMENT SECTION FOR OUTBOUND VOUCHER */}
              <div className="bg-amber-50/80 border border-amber-200 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Paperclip className="w-4 h-4 text-amber-700 shrink-0" />
                  <div>
                    <div className="text-xs font-bold text-amber-900">Chứng từ đính kèm (Phiếu xuất / Biên bản giao nhận / Ảnh)</div>
                    <div className="text-[11px] text-amber-700">Tải lên ảnh hoặc tập tin chứng từ để lưu trữ theo dõi trong Nhật ký giao dịch.</div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {outboundDoc ? (
                    <div className="flex items-center gap-2 bg-white border border-amber-300 px-2.5 py-1 text-xs font-bold text-amber-900 shadow-2xs">
                      <FileCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span className="truncate max-w-[160px]">{outboundDoc.name}</span>
                      <button
                        type="button"
                        onClick={() => setViewingDoc({ url: outboundDoc.url, name: outboundDoc.name, code: 'Phiếu Xuất Kho' })}
                        className="text-amber-600 hover:text-amber-800 p-0.5 cursor-pointer"
                        title="Xem chứng từ"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setOutboundDoc(null)}
                        className="text-rose-500 hover:text-rose-700 p-0.5 cursor-pointer"
                        title="Xóa đính kèm"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <label className="cursor-pointer inline-flex items-center gap-1.5 bg-white hover:bg-amber-100 border border-amber-300 text-amber-800 font-bold text-xs px-3 py-1.5 transition-colors">
                      <Upload className="w-3.5 h-3.5" />
                      <span>+ Đính kèm chứng từ</span>
                      <input
                        type="file"
                        accept="image/*,.pdf,.doc,.docx"
                        onChange={(e) => handleFileUpload(e, setOutboundDoc)}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>
              </div>

              <div className="flex justify-start">
                <Button onClick={addOutboundRow} variant="outline" className="text-xs font-bold gap-1.5 h-8">
                  <Plus className="w-3.5 h-3.5" />
                  Thêm Dòng Mới
                </Button>
              </div>

              <div className="overflow-x-auto border border-zinc-200 min-h-[380px] pb-32">
                <table className="w-full text-left text-xs">
                  <thead className="bg-zinc-100 border-b border-zinc-200 font-bold text-zinc-700 uppercase text-[10px] tracking-wider">
                    <tr>
                      <th className="p-2 min-w-[100px]">Kho</th>
                      <th className="p-2 min-w-[110px]">Vị trí</th>
                      <th className="p-2 min-w-[130px]">Nhóm hàng</th>
                      <th className="p-2 min-w-[220px]">Mặt Hàng (Hiện Tên)</th>
                      <th className="p-2 min-w-[110px]">Lô hàng</th>
                      <th className="p-2 min-w-[120px]">Hạn sử dụng</th>
                      <th className="p-2 w-28 text-center">SL Xuất</th>
                      <th className="p-2 min-w-[130px]">Lý do xuất</th>
                      <th className="p-2 min-w-[120px]">Ghi chú</th>
                      <th className="p-2 min-w-[120px]">Minh chứng xuất</th>
                      <th className="p-2 w-12 text-center">Xóa</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200">
                    {outboundRows.map((row, index) => (
                      <OutboundRowItem
                        key={row.id || index}
                        row={row}
                        index={index}
                        allCatalogItemOptions={allCatalogItemOptions}
                        warehouses={warehouses}
                        locations={locations}
                        allCategoryOptions={allCategoryOptions}
                        exportReasons={exportReasons}
                        getAvailableBatches={getAvailableBatches}
                        updateOutboundRow={updateOutboundRow}
                        removeOutboundRow={removeOutboundRow}
                        handleFileUpload={handleFileUpload}
                        setViewingDoc={setViewingDoc}
                      />
                    ))}
                    {outboundRows.length === 0 && (
                      <tr>
                        <td colSpan={11} className="p-6 text-center text-zinc-400 text-xs italic">
                          Chưa có dòng nào trong phiếu xuất. Bấm "+ Thêm Dòng Mới" hoặc chọn từ bảng bên phải.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end pt-2">
                <Button onClick={confirmOutbound} className="bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs h-10 px-6 gap-2">
                  <ArrowUpRight className="w-4 h-4" />
                  Xác Nhận Xuất Kho
                </Button>
              </div>
            </div>
          </div>

          {/* RIGHT 1 COL: QUICK LOOKUP & CATALOG TREE FOR OUTBOUND */}
          {renderQuickLookupPanel('outbound')}
        </div>
      )}

      {/* TAB 3: NHẬT KÝ GIAO DỊCH & BIẾN ĐỘNG KHO (OPTIMIZED AUDIT STREAM) */}
      {activeSubTab === 'logs' && (() => {
        const handleSortColumn = (field: string) => {
          if (logsSortField === field) {
            setLogsSortOrder(prev => prev === 'desc' ? 'asc' : 'desc');
          } else {
            setLogsSortField(field);
            setLogsSortOrder('desc');
          }
        };

        const allItemsList = catalogItems.length > 0 ? catalogItems : sampleCatalogItems;

        const selectedItemObj = selectedAuditItemCode !== 'all' 
          ? allItemsList.find(i => i.code === selectedAuditItemCode || i.name === selectedAuditItemCode) || null
          : null;

        const totalInboundVolume = auditTrail.filter(t => t.change > 0).reduce((acc, curr) => acc + curr.change, 0);
        const totalOutboundVolume = auditTrail.filter(t => t.change < 0).reduce((acc, curr) => acc + Math.abs(curr.change), 0);

        // PHÂN TRANG LOGIC
        const totalItems = auditTrail.length;
        const totalPages = Math.max(1, Math.ceil(totalItems / (logsPageSize || 50)));
        const currentPage = Math.min(logsPage, totalPages);
        const startIndex = (currentPage - 1) * logsPageSize;
        const paginatedAuditTrail = logsPageSize >= 999999 ? auditTrail : auditTrail.slice(startIndex, startIndex + logsPageSize);

        const handleSelectPresetTime = (p: string) => {
          setLogsFilterTime(p);
          const today = new Date();
          if (p === 'Tất cả') {
            setLogsStartDate('');
            setLogsEndDate('');
          } else if (p === 'Hôm nay') {
            const str = format(today, 'yyyy-MM-dd');
            setLogsStartDate(str);
            setLogsEndDate(str);
          } else if (p === 'Hôm qua') {
            const yesterday = new Date(today);
            yesterday.setDate(yesterday.getDate() - 1);
            const str = format(yesterday, 'yyyy-MM-dd');
            setLogsStartDate(str);
            setLogsEndDate(str);
          } else if (p === 'Tuần này') {
            const firstDay = new Date(today);
            firstDay.setDate(today.getDate() - (today.getDay() === 0 ? 6 : today.getDay() - 1));
            setLogsStartDate(format(firstDay, 'yyyy-MM-dd'));
            setLogsEndDate(format(today, 'yyyy-MM-dd'));
          } else if (p === 'Tháng này') {
            const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
            setLogsStartDate(format(firstDay, 'yyyy-MM-dd'));
            setLogsEndDate(format(today, 'yyyy-MM-dd'));
          } else if (p === 'Năm') {
            const firstDay = new Date(today.getFullYear(), 0, 1);
            setLogsStartDate(format(firstDay, 'yyyy-MM-dd'));
            setLogsEndDate(format(today, 'yyyy-MM-dd'));
          }
        };

        return (
          <div className="space-y-4">
            {/* TOP BANNER */}
            <div className="bg-sky-600 text-white p-4 rounded-none shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-white/20 rounded-none border border-white/30 shrink-0">
                  <FileText className="w-6 h-6 text-white" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-sm font-black uppercase tracking-wider text-white">
                      Nhật Ký Giao Dịch & Biến Động Kho (Master Audit Trail)
                    </h2>
                    {isInitialTxLoading ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-400 text-amber-950 font-black text-[10px] rounded-none animate-pulse">
                        <Loader2 className="w-3 h-3 animate-spin shrink-0" /> Đang kết nối Cloud...
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-500 text-white font-black text-[10px] rounded-none">
                        <CheckCircle2 className="w-3 h-3 shrink-0" /> Cloud Sync Active ({transactions.length} GD)
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-sky-100 font-medium mt-0.5">
                    Theo dõi toàn bộ lịch sử Nhập/Xuất/Trả hàng/Biến động kho, người thực hiện và số tồn lũy kế thời gian thực.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <input
                  type="file"
                  ref={auditLogImportFileRef}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      handleImportAuditLogBackup(f);
                      e.target.value = '';
                    }
                  }}
                  accept=".json,.xlsx,.csv"
                  className="hidden"
                />
                <Button
                  onClick={handleExportAuditLogJSON}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs h-8 px-3 gap-1.5 cursor-pointer shadow-xs"
                >
                  <FileJson className="w-3.5 h-3.5" /> Xuất Backup JSON
                </Button>
                <Button
                  onClick={() => handleExportAuditLogExcel(selectedItemObj, auditTrail)}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs h-8 px-3 gap-1.5 cursor-pointer shadow-xs"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" /> Xuất Excel Nhật Ký
                </Button>
                <Button
                  onClick={() => auditLogImportFileRef.current?.click()}
                  className="bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs h-8 px-3 gap-1.5 cursor-pointer shadow-xs"
                >
                  <Upload className="w-3.5 h-3.5" /> Import Khôi Phục Nhật Ký
                </Button>
                <Button
                  onClick={() => window.print()}
                  variant="outline"
                  className="bg-white/10 hover:bg-white/20 text-white border-white/30 font-bold text-xs h-8 px-3 gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" /> In Báo Cáo
                </Button>
              </div>
            </div>

            {/* KPI STATS ROW */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="bg-white border border-zinc-200 p-3 shadow-2xs">
                <div className="text-[10px] font-black uppercase text-zinc-500">Mặt Hàng Đang Chọn</div>
                <div className="text-sm font-extrabold text-tmmc-dark mt-1 truncate">
                  {selectedItemObj ? `${selectedItemObj.name} [${selectedItemObj.code}]` : 'Tất Cả Mặt Hàng'}
                </div>
                <div className="text-[10px] text-zinc-500 font-medium mt-0.5">
                  {selectedItemObj ? `ĐVT: ${selectedItemObj.unit} | Kho: ${selectedItemObj.defaultWarehouse || 'Kho A'}` : `Master Log Stream (${allItemsList.length} mặt hàng)`}
                </div>
              </div>

              <div className="bg-white border border-zinc-200 p-3 shadow-2xs">
                <div className="text-[10px] font-black uppercase text-sky-600">Tổng SL Nhập Lũy Kế</div>
                <div className="text-lg font-black text-sky-700 mt-0.5">
                  +{totalInboundVolume} {selectedItemObj?.unit || 'đơn vị'}
                </div>
                <div className="text-[10px] text-zinc-500 font-medium mt-0.5">
                  Tăng kho từ các phiếu nhập/trả
                </div>
              </div>

              <div className="bg-white border border-zinc-200 p-3 shadow-2xs">
                <div className="text-[10px] font-black uppercase text-rose-600">Tổng SL Xuất Lũy Kế</div>
                <div className="text-lg font-black text-rose-700 mt-0.5">
                  -{totalOutboundVolume} {selectedItemObj?.unit || 'đơn vị'}
                </div>
                <div className="text-[10px] text-zinc-500 font-medium mt-0.5">
                  Giảm kho từ xuất kho / hàng lỗi
                </div>
              </div>

              <div className="bg-white border border-zinc-200 p-3 shadow-2xs">
                <div className="text-[10px] font-black uppercase text-zinc-700">Số Giao Dịch Trong Bộ Lọc</div>
                <div className="text-lg font-black text-zinc-900 mt-0.5 flex items-center gap-2">
                  <span>{auditTrail.length} GD</span>
                  {isInitialTxLoading && <Loader2 className="w-4 h-4 animate-spin text-amber-500" />}
                </div>
                <div className="text-[10px] text-zinc-500 font-medium mt-0.5">
                  {selectedAuditItemCode !== 'all' ? 'Lịch sử riêng mặt hàng' : 'Toàn hệ thống kho'}
                </div>
              </div>
            </div>

            {/* FILTER CONTROLS PANEL */}
            <div className="bg-white border border-zinc-200 p-4 space-y-3">
              {/* ITEM SELECTOR DROPDOWN */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex-1 min-w-[280px]">
                  <label className="text-[11px] font-extrabold text-zinc-700 block mb-1">
                    Lọc Theo Mặt Hàng Cụ Thể (Hoặc Xem Toàn Bộ Kho):
                  </label>
                  <select
                    value={selectedAuditItemCode}
                    onChange={e => setSelectedAuditItemCode(e.target.value)}
                    className="w-full bg-zinc-50 border border-zinc-300 font-extrabold text-xs text-tmmc-dark px-3 py-2 rounded-none focus:outline-none focus:bg-white cursor-pointer"
                  >
                    <option value="all">-- Tất Cả Mặt Hàng (Master Audit Log Stream) --</option>
                    {allItemsList.map((item, idx) => (
                      <option key={`${item.id || item.code || 'item'}-${idx}`} value={item.code}>
                        [{item.code}] - {item.name} ({item.unit}) - Nhóm: {item.category}
                      </option>
                    ))}
                  </select>
                </div>

                {/* TYPE PRESETS */}
                <div>
                  <label className="text-[11px] font-extrabold text-zinc-700 block mb-1">Loại Phiếu:</label>
                  <select
                    value={logsFilterType}
                    onChange={e => setLogsFilterType(e.target.value)}
                    className="bg-zinc-50 border border-zinc-300 font-bold text-xs px-3 py-2 rounded-none focus:outline-none cursor-pointer"
                  >
                    <option value="all">Tất cả loại phiếu</option>
                    <option value="inbound">Nhập kho (+)</option>
                    <option value="outbound">Xuất kho (-)</option>
                    <option value="return">Trả hàng (+)</option>
                    <option value="damaged">Hàng lỗi (-)</option>
                  </select>
                </div>

                {/* WAREHOUSE FILTER */}
                <div>
                  <label className="text-[11px] font-extrabold text-zinc-700 block mb-1">Kho:</label>
                  <select
                    value={logsFilterWarehouse}
                    onChange={e => setLogsFilterWarehouse(e.target.value)}
                    className="bg-zinc-50 border border-zinc-300 font-bold text-xs px-3 py-2 rounded-none focus:outline-none cursor-pointer"
                  >
                    <option value="all">Tất cả Kho</option>
                    {warehouses.map((w, idx) => (
                      <option key={`${w.id || w.name}-${idx}`} value={w.name}>{w.name}</option>
                    ))}
                  </select>
                </div>

                {/* DATE RANGE */}
                <div>
                  <label className="text-[11px] font-extrabold text-zinc-700 block mb-1">Từ ngày:</label>
                  <input
                    type="date"
                    value={logsStartDate}
                    onChange={e => setLogsStartDate(e.target.value)}
                    className="bg-zinc-50 border border-zinc-300 font-semibold text-xs px-2 py-1.5 focus:outline-none rounded-none"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-extrabold text-zinc-700 block mb-1">Đến ngày:</label>
                  <input
                    type="date"
                    value={logsEndDate}
                    onChange={e => setLogsEndDate(e.target.value)}
                    className="bg-zinc-50 border border-zinc-300 font-semibold text-xs px-2 py-1.5 focus:outline-none rounded-none"
                  />
                </div>

                {/* SORT CONTROLS */}
                <div>
                  <label className="text-[11px] font-extrabold text-zinc-700 block mb-1">Sắp Xếp Theo:</label>
                  <div className="flex items-center gap-1">
                    <select
                      value={logsSortField}
                      onChange={e => setLogsSortField(e.target.value)}
                      className="bg-zinc-50 border border-zinc-300 font-bold text-xs px-2.5 py-1.5 rounded-none focus:outline-none cursor-pointer"
                    >
                      <option value="timestamp">Thời Gian GD (Mặc định)</option>
                      <option value="code">Mã Phiếu / GD</option>
                      <option value="itemName">Mặt Hàng</option>
                      <option value="quantity">SL Biến Động</option>
                      <option value="runningStockAfter">Tồn Lũy Kế</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => setLogsSortOrder(prev => prev === 'desc' ? 'asc' : 'desc')}
                      title={logsSortOrder === 'desc' ? "Phiếu tạo sau ở trên (Mới nhất)" : "Phiếu tạo trước ở trên (Cũ nhất)"}
                      className="flex items-center gap-1 px-2.5 py-1.5 bg-zinc-100 hover:bg-zinc-200 border border-zinc-300 font-extrabold text-xs text-zinc-800 rounded-none cursor-pointer shrink-0"
                    >
                      {logsSortOrder === 'desc' ? (
                        <>
                          <ArrowDown className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                          <span>Tạo sau ở trên</span>
                        </>
                      ) : (
                        <>
                          <ArrowUp className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span>Tạo trước ở trên</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* FILTER PRESET BUTTONS & SEARCH BAR */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-zinc-200">
                <div className="flex items-center gap-1 border border-zinc-200 p-0.5 bg-zinc-50">
                  {['Tất cả', 'Hôm nay', 'Hôm qua', 'Tuần này', 'Tháng này', 'Năm'].map(p => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => handleSelectPresetTime(p)}
                      className={cn(
                        'px-3 py-1 text-[11px] font-extrabold transition-colors cursor-pointer rounded-none',
                        logsFilterTime === p
                          ? 'bg-tmmc-dark text-white'
                          : 'text-zinc-600 hover:bg-zinc-200'
                      )}
                    >
                      {p}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 flex-1 min-w-[260px]">
                  <Search className="w-4 h-4 text-zinc-400 shrink-0" />
                  <input
                    type="text"
                    placeholder="Tìm theo Mã Phiếu, Tên Hàng, Mã Lô, Ghi chú, Người Thực Hiện..."
                    value={logsSearchText}
                    onChange={e => setLogsSearchText(e.target.value)}
                    className="w-full bg-zinc-50 border border-zinc-300 px-3 py-1.5 text-xs font-semibold focus:outline-none focus:bg-white rounded-none"
                  />
                  {logsSearchText && (
                    <button type="button" onClick={() => setLogsSearchText('')} className="text-zinc-400 hover:text-zinc-700">
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    onClick={() => {
                      setSelectedAuditItemCode('all');
                      setLogsFilterType('all');
                      setLogsFilterWarehouse('all');
                      setLogsStartDate('');
                      setLogsEndDate('');
                      setLogsSearchText('');
                      setLogsFilterTime('Tất cả');
                      setLogsSortField('timestamp');
                      setLogsSortOrder('desc');
                    }}
                    variant="outline"
                    className="text-xs font-bold text-zinc-600 border-zinc-300 hover:bg-zinc-100 h-8 px-3"
                  >
                    Đặt Lại Bộ Lọc
                  </Button>

                  {selectedTxIds.length > 0 && (
                    <Button
                      type="button"
                      onClick={handleDeleteSelectedTransactions}
                      className="bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs h-8 px-3 gap-1 shadow-sm animate-pulse"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Xóa ({selectedTxIds.length}) GD Đã Chọn
                    </Button>
                  )}
                </div>
              </div>
            </div>

            {/* TRANSACTIONS & AUDIT TRAIL TABLE */}
            <div className="bg-white border border-zinc-200 overflow-x-auto shadow-2xs">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-900 text-white font-bold uppercase text-[10px] tracking-wider border-b border-zinc-900">
                  <tr>
                    <th className="p-2.5 text-center w-8">
                      <input
                        type="checkbox"
                        checked={auditTrail.length > 0 && selectedTxIds.length === auditTrail.length}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedTxIds(auditTrail.map(t => t.id));
                          } else {
                            setSelectedTxIds([]);
                          }
                        }}
                        className="rounded-none text-rose-600 focus:ring-0 cursor-pointer"
                        title="Chọn tất cả giao dịch"
                      />
                    </th>
                    <th className="p-2.5 w-10 text-center">STT</th>
                    <th 
                      onClick={() => handleSortColumn('timestamp')} 
                      className="p-2.5 w-32 cursor-pointer select-none hover:bg-zinc-800 transition-colors"
                      title="Bấm để sắp xếp theo Thời Gian GD"
                    >
                      <div className="flex items-center gap-1">
                        <span>Thời Gian GD</span>
                        {logsSortField === 'timestamp' ? (
                          logsSortOrder === 'desc' ? <ArrowDown className="w-3 h-3 text-sky-400 shrink-0" /> : <ArrowUp className="w-3 h-3 text-amber-400 shrink-0" />
                        ) : (
                          <ArrowUpDown className="w-3 h-3 text-zinc-500 shrink-0 opacity-50" />
                        )}
                      </div>
                    </th>
                    <th 
                      onClick={() => handleSortColumn('code')} 
                      className="p-2.5 w-28 cursor-pointer select-none hover:bg-zinc-800 transition-colors"
                      title="Bấm để sắp xếp theo Mã Phiếu"
                    >
                      <div className="flex items-center gap-1">
                        <span>Mã Phiếu / GD</span>
                        {logsSortField === 'code' ? (
                          logsSortOrder === 'desc' ? <ArrowDown className="w-3 h-3 text-sky-400 shrink-0" /> : <ArrowUp className="w-3 h-3 text-amber-400 shrink-0" />
                        ) : (
                          <ArrowUpDown className="w-3 h-3 text-zinc-500 shrink-0 opacity-50" />
                        )}
                      </div>
                    </th>
                    <th className="p-2.5 w-24">Loại Phiếu</th>
                    <th 
                      onClick={() => handleSortColumn('itemName')} 
                      className="p-2.5 min-w-[170px] cursor-pointer select-none hover:bg-zinc-800 transition-colors"
                      title="Bấm để sắp xếp theo Mặt Hàng"
                    >
                      <div className="flex items-center gap-1">
                        <span>Mặt Hàng & Mã</span>
                        {logsSortField === 'itemName' ? (
                          logsSortOrder === 'desc' ? <ArrowDown className="w-3 h-3 text-sky-400 shrink-0" /> : <ArrowUp className="w-3 h-3 text-amber-400 shrink-0" />
                        ) : (
                          <ArrowUpDown className="w-3 h-3 text-zinc-500 shrink-0 opacity-50" />
                        )}
                      </div>
                    </th>
                    <th className="p-2.5 w-28">Kho - Vị Trí</th>
                    <th 
                      onClick={() => handleSortColumn('quantity')} 
                      className="p-2.5 w-28 text-right cursor-pointer select-none hover:bg-zinc-800 transition-colors"
                      title="Bấm để sắp xếp theo SL Biến Động"
                    >
                      <div className="flex items-center justify-end gap-1">
                        <span>SL Biến Động</span>
                        {logsSortField === 'quantity' ? (
                          logsSortOrder === 'desc' ? <ArrowDown className="w-3 h-3 text-sky-400 shrink-0" /> : <ArrowUp className="w-3 h-3 text-amber-400 shrink-0" />
                        ) : (
                          <ArrowUpDown className="w-3 h-3 text-zinc-500 shrink-0 opacity-50" />
                        )}
                      </div>
                    </th>
                    <th 
                      onClick={() => handleSortColumn('runningStockAfter')} 
                      className="p-2.5 w-32 text-right cursor-pointer select-none hover:bg-zinc-800 transition-colors"
                      title="Bấm để sắp xếp theo Tồn Lũy Kế"
                    >
                      <div className="flex items-center justify-end gap-1">
                        <span>Tồn Lũy Kế Sau GD</span>
                        {logsSortField === 'runningStockAfter' ? (
                          logsSortOrder === 'desc' ? <ArrowDown className="w-3 h-3 text-sky-400 shrink-0" /> : <ArrowUp className="w-3 h-3 text-amber-400 shrink-0" />
                        ) : (
                          <ArrowUpDown className="w-3 h-3 text-zinc-500 shrink-0 opacity-50" />
                        )}
                      </div>
                    </th>
                    <th className="p-2.5 w-28">Mã Lô & HSD</th>
                    <th className="p-2.5 w-32">Người Thực Hiện</th>
                    <th className="p-2.5 w-28 text-center">Chứng Từ</th>
                    <th className="p-2.5 min-w-[140px]">Lý Do & Ghi Chú</th>
                    <th className="p-2.5 text-center w-20">Hành Động</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 font-medium">
                  {isInitialTxLoading ? (
                    <>
                      <tr>
                        <td colSpan={13} className="p-8 text-center bg-sky-50/50 border-b border-sky-100">
                          <div className="flex flex-col items-center justify-center gap-2 py-4">
                            <Loader2 className="w-8 h-8 text-sky-600 animate-spin shrink-0" />
                            <div className="text-sm font-extrabold text-sky-900 uppercase tracking-wider">
                              Đang tải & đồng bộ nhật ký giao dịch từ Cloud Database...
                            </div>
                            <div className="text-xs text-sky-700 font-medium">
                              Hệ thống đang kết nối dữ liệu đám mây thời gian thực, vui lòng chờ trong giây lát.
                            </div>
                          </div>
                        </td>
                      </tr>
                      {[1, 2, 3, 4, 5].map((s) => (
                        <tr key={`skel_${s}`} className="animate-pulse bg-zinc-50/60">
                          <td className="p-3 text-center"><div className="h-4 bg-zinc-200 rounded-none w-4 mx-auto" /></td>
                          <td className="p-3 text-center"><div className="h-4 bg-zinc-200 rounded-none w-6 mx-auto" /></td>
                          <td className="p-3"><div className="h-4 bg-zinc-200 rounded-none w-24" /></td>
                          <td className="p-3"><div className="h-4 bg-zinc-200 rounded-none w-20" /></td>
                          <td className="p-3"><div className="h-4 bg-zinc-200 rounded-none w-16" /></td>
                          <td className="p-3"><div className="h-4 bg-zinc-200 rounded-none w-32" /></td>
                          <td className="p-3"><div className="h-4 bg-zinc-200 rounded-none w-20" /></td>
                          <td className="p-3"><div className="h-4 bg-zinc-200 rounded-none w-16 ml-auto" /></td>
                          <td className="p-3"><div className="h-4 bg-zinc-200 rounded-none w-16 ml-auto" /></td>
                          <td className="p-3"><div className="h-4 bg-zinc-200 rounded-none w-20" /></td>
                          <td className="p-3"><div className="h-4 bg-zinc-200 rounded-none w-24" /></td>
                          <td className="p-3"><div className="h-4 bg-zinc-200 rounded-none w-12 mx-auto" /></td>
                          <td className="p-3"><div className="h-4 bg-zinc-200 rounded-none w-24" /></td>
                        </tr>
                      ))}
                    </>
                  ) : auditTrail.length === 0 ? (
                    <tr>
                      <td colSpan={13} className="p-12 text-center text-zinc-500 font-bold text-xs italic bg-zinc-50/50">
                        <div className="flex flex-col items-center justify-center gap-2">
                          <FileText className="w-8 h-8 text-zinc-300" />
                          <span>Chưa có lịch sử giao dịch / biến động kho nào phù hợp với bộ lọc đã chọn.</span>
                          {(selectedAuditItemCode !== 'all' || logsSearchText || logsFilterType !== 'all' || logsStartDate || logsEndDate || logsFilterWarehouse !== 'all') && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedAuditItemCode('all');
                                setLogsFilterType('all');
                                setLogsFilterWarehouse('all');
                                setLogsStartDate('');
                                setLogsEndDate('');
                                setLogsSearchText('');
                                setLogsFilterTime('Tất cả');
                              }}
                              className="mt-1 text-xs text-sky-600 font-extrabold hover:underline cursor-pointer"
                            >
                              Bấm vào đây để đặt lại bộ lọc & hiển thị tất cả {transactions.length} giao dịch
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ) : (
                    paginatedAuditTrail.map((t, idx) => {
                      const displayIndex = startIndex + idx + 1;
                      const isSelected = selectedTxIds.includes(t.id);
                      return (
                        <tr key={t.id || idx} className={cn("hover:bg-sky-50/40 transition-colors", isSelected && "bg-rose-50/50")}>
                          <td className="p-2.5 text-center">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedTxIds(prev => [...prev, t.id]);
                                } else {
                                  setSelectedTxIds(prev => prev.filter(id => id !== t.id));
                                }
                              }}
                              className="rounded-none text-rose-600 focus:ring-0 cursor-pointer"
                            />
                          </td>
                          <td className="p-2.5 text-center font-mono text-zinc-400">{displayIndex}</td>
                          <td className="p-2.5 font-bold text-zinc-800 whitespace-nowrap">{t.timestamp}</td>
                          <td className="p-2.5 font-mono text-[11px] font-black text-rose-600 whitespace-nowrap">{t.code}</td>
                          <td className="p-2.5">
                            {t.type === 'inbound' && (
                              <Badge className="bg-sky-600 text-white rounded-none uppercase text-[9px] font-black px-2 py-0.5">
                                + Nhập Kho
                              </Badge>
                            )}
                            {t.type === 'outbound' && (
                              <Badge className="bg-rose-600 text-white rounded-none uppercase text-[9px] font-black px-2 py-0.5">
                                - Xuất Kho
                              </Badge>
                            )}
                            {t.type === 'return' && (
                              <Badge className="bg-amber-500 text-white rounded-none uppercase text-[9px] font-black px-2 py-0.5">
                                + Trả Hàng
                              </Badge>
                            )}
                            {t.type === 'damaged' && (
                              <Badge className="bg-purple-600 text-white rounded-none uppercase text-[9px] font-black px-2 py-0.5">
                                - Hàng Lỗi
                              </Badge>
                            )}
                          </td>
                          <td className="p-2.5 font-extrabold text-tmmc-dark">
                            {t.itemCodeName}
                          </td>
                          <td className="p-2.5 font-semibold text-zinc-700">
                            {t.warehouse} {t.location ? `- ${t.location}` : ''}
                          </td>
                          <td className={cn("p-2.5 text-right font-black text-sm whitespace-nowrap", t.change > 0 ? "text-sky-700" : "text-rose-700")}>
                            {t.change > 0 ? `+${t.change}` : t.change} {t.unit || 'đơn vị'}
                          </td>
                          <td className="p-2.5 text-right font-black text-emerald-800 text-sm bg-emerald-50/60 font-mono whitespace-nowrap">
                            {t.runningStockAfter} {t.unit || 'đơn vị'}
                          </td>
                          <td className="p-2.5 font-mono text-[11px]">
                            <div className="font-bold text-zinc-800">{t.batchCode || 'N/A'}</div>
                            {t.expiryDate && <div className="text-[10px] text-zinc-500">HSD: {t.expiryDate}</div>}
                          </td>
                          <td className="p-2.5">
                            <div className="inline-flex items-center gap-1.5 px-2 py-1 bg-zinc-100 border border-zinc-200 rounded-none text-[11px] font-bold text-zinc-800">
                              <User className="w-3 h-3 text-tmmc-dark" />
                              <span className="truncate max-w-[120px]">{t.performer}</span>
                            </div>
                          </td>
                          <td className="p-2.5 text-center">
                            <div className="flex flex-col items-center gap-1">
                              {t.proofImageUrl && (
                                <button
                                  type="button"
                                  onClick={() => setViewingDoc({ url: t.proofImageUrl!, name: t.proofImageName || `MinhChung_${t.code}`, code: t.code })}
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 rounded-none text-[10px] font-bold transition-colors cursor-pointer w-full justify-center"
                                  title="Bấm để xem ảnh minh chứng xuất kho thực tế"
                                >
                                  <Camera className="w-3 h-3 text-amber-700 shrink-0" />
                                  <span className="truncate max-w-[80px]">{t.proofImageName || 'Minh chứng'}</span>
                                </button>
                              )}
                              {t.documentUrl && (
                                <button
                                  type="button"
                                  onClick={() => setViewingDoc({ url: t.documentUrl!, name: t.documentName || `ChungTu_${t.code}`, code: t.code })}
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-sky-50 hover:bg-sky-100 border border-sky-300 text-sky-800 rounded-none text-[10px] font-bold transition-colors cursor-pointer w-full justify-center"
                                  title="Bấm để xem chứng từ đi kèm"
                                >
                                  <Paperclip className="w-3 h-3 text-sky-600 shrink-0" />
                                  <span className="truncate max-w-[80px]">{t.documentName || 'Chứng từ'}</span>
                                </button>
                              )}
                              {!t.proofImageUrl && !t.documentUrl && (
                                <span className="text-zinc-400 text-[10px] italic">-</span>
                              )}
                            </div>
                          </td>
                          <td className="p-2.5 text-zinc-600 text-[11px]">
                            {t.reason && <span className="font-bold text-zinc-800 block">{t.reason}</span>}
                            {t.notes && <span>{t.notes}</span>}
                            {!t.reason && !t.notes && <span className="text-zinc-400 italic">-</span>}
                          </td>
                          <td className="p-2.5 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleOpenEditTx(t)}
                                title="Sửa giao dịch"
                                className="p-1.5 text-tmmc-dark hover:bg-tmmc-light/10 border border-zinc-200 rounded-none transition-colors cursor-pointer"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteTransaction(t)}
                                title="Xóa giao dịch này"
                                className="p-1.5 text-rose-600 hover:bg-rose-100 border border-rose-300 rounded-none transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* PAGINATION / SUMMARY CONTROLS TOOLBAR */}
            <div className="flex flex-col md:flex-row items-center justify-between gap-3 text-xs pt-3 pb-2 border-t border-zinc-200 bg-zinc-50 px-3 py-2 shadow-2xs">
              <div className="flex flex-wrap items-center gap-3">
                <div className="text-zinc-700 font-extrabold">
                  Hiển thị <strong className="text-tmmc-dark">{totalItems === 0 ? 0 : startIndex + 1}</strong> - <strong className="text-tmmc-dark">{Math.min(startIndex + logsPageSize, totalItems)}</strong> / <strong className="text-tmmc-dark">{totalItems}</strong> giao dịch phù hợp
                  {totalItems < transactions.length && (
                    <span className="text-zinc-500 font-normal ml-1">(tổng số {transactions.length} GD trên Cloud)</span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 ml-2 border-l border-zinc-300 pl-3">
                  <span className="text-zinc-500 font-bold text-[11px]">Số dòng/trang:</span>
                  <select
                    value={logsPageSize}
                    onChange={(e) => {
                      setLogsPageSize(Number(e.target.value));
                      setLogsPage(1);
                    }}
                    className="bg-white border border-zinc-300 px-2 py-1 font-extrabold text-zinc-800 text-xs rounded-none focus:outline-none cursor-pointer"
                  >
                    <option value={25}>25 dòng/trang</option>
                    <option value={50}>50 dòng/trang</option>
                    <option value={100}>100 dòng/trang</option>
                    <option value={200}>200 dòng/trang</option>
                    <option value={999999}>Tất cả ({totalItems})</option>
                  </select>
                </div>
              </div>

              {logsPageSize < 999999 && totalPages > 1 && (
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={currentPage <= 1}
                    onClick={() => setLogsPage(1)}
                    className="h-7 px-2 text-[11px] font-extrabold text-zinc-700 bg-white border-zinc-300 disabled:opacity-40 cursor-pointer"
                    title="Về trang đầu tiên"
                  >
                    « Đầu
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={currentPage <= 1}
                    onClick={() => setLogsPage(prev => Math.max(1, prev - 1))}
                    className="h-7 px-2 text-[11px] font-extrabold text-zinc-700 bg-white border-zinc-300 disabled:opacity-40 cursor-pointer"
                    title="Về trang trước"
                  >
                    ‹ Trước
                  </Button>
                  
                  <div className="flex items-center gap-1 px-2 font-black text-zinc-800 text-xs">
                    <span>Trang</span>
                    <input
                      type="number"
                      min={1}
                      max={totalPages}
                      value={currentPage}
                      onChange={(e) => {
                        const p = parseInt(e.target.value, 10);
                        if (!isNaN(p) && p >= 1 && p <= totalPages) {
                          setLogsPage(p);
                        }
                      }}
                      className="w-12 text-center bg-white border border-zinc-300 py-0.5 font-black text-xs rounded-none focus:outline-none"
                    />
                    <span>/ {totalPages}</span>
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    disabled={currentPage >= totalPages}
                    onClick={() => setLogsPage(prev => Math.min(totalPages, prev + 1))}
                    className="h-7 px-2 text-[11px] font-extrabold text-zinc-700 bg-white border-zinc-300 disabled:opacity-40 cursor-pointer"
                    title="Sang trang sau"
                  >
                    Sau ›
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={currentPage >= totalPages}
                    onClick={() => setLogsPage(totalPages)}
                    className="h-7 px-2 text-[11px] font-extrabold text-zinc-700 bg-white border-zinc-300 disabled:opacity-40 cursor-pointer"
                    title="Đến trang cuối cùng"
                  >
                    Cuối »
                  </Button>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* TAB 4: BÁO CÁO */}
      {activeSubTab === 'reports' && (
        <div className="space-y-4">
          {/* EXPIRY ALERT STATS CARDS */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <button
              type="button"
              onClick={() => setReportExpiryFilter(reportExpiryFilter === 'expired' ? 'all' : 'expired')}
              className={cn(
                "p-3 text-left border rounded-none transition-all cursor-pointer relative overflow-hidden",
                reportExpiryFilter === 'expired'
                  ? "bg-rose-50 border-rose-600 ring-2 ring-rose-500/50 shadow-md"
                  : "bg-white border-rose-200 hover:border-rose-400 hover:bg-rose-50/40"
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black uppercase text-rose-700 tracking-wider">Lô Hết Hạn</span>
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-black text-rose-700">{expiryStats.expired}</span>
                <span className="text-[10px] text-rose-600 font-bold">mặt hàng</span>
              </div>
              <div className="mt-1 text-[10px] text-rose-600 font-medium">Bắt buộc xử lý hủy / trả hàng</div>
            </button>

            <button
              type="button"
              onClick={() => setReportExpiryFilter(reportExpiryFilter === 'critical' ? 'all' : 'critical')}
              className={cn(
                "p-3 text-left border rounded-none transition-all cursor-pointer relative overflow-hidden",
                reportExpiryFilter === 'critical'
                  ? "bg-amber-50 border-amber-600 ring-2 ring-amber-500/50 shadow-md"
                  : "bg-white border-amber-200 hover:border-amber-400 hover:bg-amber-50/40"
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black uppercase text-amber-700 tracking-wider">Khẩn Cấp (≤{reportExpiryThresholdDays}d)</span>
                <Clock className="w-4 h-4 text-amber-600 shrink-0" />
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-black text-amber-700">{expiryStats.critical}</span>
                <span className="text-[10px] text-amber-600 font-bold">mặt hàng</span>
              </div>
              <div className="mt-1 text-[10px] text-amber-600 font-medium">Cần ưu tiên xuất bán / giảm giá</div>
            </button>

            <button
              type="button"
              onClick={() => setReportExpiryFilter(reportExpiryFilter === 'warning' ? 'all' : 'warning')}
              className={cn(
                "p-3 text-left border rounded-none transition-all cursor-pointer relative overflow-hidden",
                reportExpiryFilter === 'warning'
                  ? "bg-yellow-50 border-yellow-600 ring-2 ring-yellow-500/50 shadow-md"
                  : "bg-white border-yellow-200 hover:border-yellow-400 hover:bg-yellow-50/40"
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black uppercase text-yellow-800 tracking-wider">Cảnh Báo (≤90d)</span>
                <ShieldAlert className="w-4 h-4 text-yellow-600 shrink-0" />
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-black text-yellow-800">{expiryStats.warning}</span>
                <span className="text-[10px] text-yellow-700 font-bold">mặt hàng</span>
              </div>
              <div className="mt-1 text-[10px] text-yellow-700 font-medium">Theo dõi lịch luân chuyển</div>
            </button>

            <button
              type="button"
              onClick={() => setReportExpiryFilter(reportExpiryFilter === 'safe' ? 'all' : 'safe')}
              className={cn(
                "p-3 text-left border rounded-none transition-all cursor-pointer relative overflow-hidden",
                reportExpiryFilter === 'safe'
                  ? "bg-emerald-50 border-emerald-600 ring-2 ring-emerald-500/50 shadow-md"
                  : "bg-white border-emerald-200 hover:border-emerald-400 hover:bg-emerald-50/40"
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black uppercase text-emerald-800 tracking-wider">HSD An Toàn</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-black text-emerald-800">{expiryStats.safe}</span>
                <span className="text-[10px] text-emerald-700 font-bold">mặt hàng</span>
              </div>
              <div className="mt-1 text-[10px] text-emerald-700 font-medium">Hạn dùng &gt; 90 ngày</div>
            </button>

            <button
              type="button"
              onClick={() => setReportExpiryFilter('all')}
              className={cn(
                "p-3 text-left border rounded-none transition-all cursor-pointer relative overflow-hidden",
                reportExpiryFilter === 'all'
                  ? "bg-zinc-800 text-white border-zinc-900 shadow-md"
                  : "bg-white border-zinc-200 hover:border-zinc-400 text-zinc-800"
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black uppercase tracking-wider">Tất Cả Kho</span>
                <Package className="w-4 h-4 text-zinc-400 shrink-0" />
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-black">{expiryStats.total}</span>
                <span className="text-[10px] opacity-80 font-bold">mặt hàng</span>
              </div>
              <div className="mt-1 text-[10px] opacity-75 font-medium">Click để xóa bộ lọc HSD</div>
            </button>
          </div>

          <div className="bg-white border border-zinc-200 p-4 space-y-4">
            {/* TOP ACTIONS & PRESET WAREHOUSES */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-zinc-200">
              <div className="flex items-center gap-2">
                {['Hôm nay', 'Hôm qua', 'Tuần này', 'Tháng này', 'Năm'].map(p => (
                  <button
                    key={p}
                    type="button"
                    className="px-3 py-1 text-[11px] font-bold bg-zinc-100 hover:bg-zinc-200 text-zinc-700 border border-zinc-200 rounded-none cursor-pointer"
                  >
                    {p}
                  </button>
                ))}

                <div className="h-4 w-px bg-zinc-300 mx-1" />

                {['all', 'Kho A', 'Kho B', 'Kho C'].map(w => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setReportWarehouse(w)}
                    className={cn(
                      'px-3 py-1 text-[11px] font-extrabold cursor-pointer rounded-none border',
                      reportWarehouse === w
                        ? 'bg-tmmc-dark text-white border-tmmc-dark'
                        : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50'
                    )}
                  >
                    {w === 'all' ? 'Tất cả Kho' : w}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  onClick={() => setReportHideZeroStock(prev => !prev)}
                  className={cn(
                    "font-extrabold text-xs h-8 px-3 gap-1 cursor-pointer transition-colors border",
                    reportHideZeroStock
                      ? "bg-rose-600 hover:bg-rose-700 text-white border-rose-600"
                      : "bg-zinc-800 hover:bg-zinc-900 text-white border-zinc-800"
                  )}
                  title={reportHideZeroStock ? "Hiển thị tất cả sản phẩm bao gồm số lượng = 0" : "Lọc danh sách chỉ hiển thị hàng tồn > 0"}
                >
                  {reportHideZeroStock ? "Hiện SP Tồn = 0" : "Danh sách hàng đã xuất hết"}
                </Button>

                <Button
                  type="button"
                  onClick={handlePrintReportPDF}
                  variant="outline"
                  className="text-xs font-bold gap-1.5 h-8 px-3 cursor-pointer hover:bg-zinc-100 border-zinc-300"
                >
                  <Printer className="w-3.5 h-3.5 text-zinc-700" /> In PDF
                </Button>

                <div className="relative">
                  <Button
                    type="button"
                    onClick={() => setIsReportExportMenuOpen(prev => !prev)}
                    className="bg-tmmc-dark hover:bg-tmmc-dark/90 text-white font-extrabold text-xs h-8 px-3 gap-1.5 cursor-pointer flex items-center"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" /> Xuất Word/Excel <ChevronDown className="w-3 h-3 ml-0.5" />
                  </Button>

                  {isReportExportMenuOpen && (
                    <div className="absolute right-0 top-full mt-1 bg-white border border-zinc-300 shadow-lg py-1.5 w-48 z-50 rounded-none">
                      <div className="px-3 py-1 text-[10px] font-black uppercase text-zinc-400 border-b border-zinc-100 mb-1">
                        Chọn Định Dạng File
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setIsReportExportMenuOpen(false);
                          handleExportReportExcel();
                        }}
                        className="w-full text-left px-3 py-2 text-xs font-bold hover:bg-emerald-50 text-emerald-800 flex items-center gap-2 cursor-pointer transition-colors"
                      >
                        <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>Xuất File Excel (.xlsx)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsReportExportMenuOpen(false);
                          handleExportReportWord();
                        }}
                        className="w-full text-left px-3 py-2 text-xs font-bold hover:bg-blue-50 text-blue-800 flex items-center gap-2 cursor-pointer transition-colors"
                      >
                        <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                        <span>Xuất File Word (.doc)</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* SECONDARY FILTER BAR */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-zinc-50 p-3 border border-zinc-200">
              <div className="flex items-center gap-2 flex-1 min-w-[280px]">
                <Search className="w-4 h-4 text-zinc-400" />
                <input
                  type="text"
                  placeholder="Gõ / Chọn từ khóa (Tên hàng, mã hàng, mã lô)..."
                  value={reportSearchText}
                  onChange={e => setReportSearchText(e.target.value)}
                  className="w-full pl-2 pr-3 py-1.5 bg-white border border-zinc-200 text-xs font-semibold focus:outline-none rounded-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div className="flex items-center gap-1.5 bg-amber-50/80 border border-amber-200 px-2 py-1 text-xs">
                  <Clock className="w-3.5 h-3.5 text-amber-700" />
                  <span className="font-bold text-amber-900 text-[11px]">Ngưỡng khẩn cấp:</span>
                  <select
                    value={reportExpiryThresholdDays}
                    onChange={e => setReportExpiryThresholdDays(Number(e.target.value))}
                    className="bg-white border border-amber-300 text-amber-900 font-extrabold text-xs px-1.5 py-0.5 focus:outline-none rounded-none cursor-pointer"
                  >
                    <option value={15}>15 ngày</option>
                    <option value={30}>30 ngày (Mặc định)</option>
                    <option value={45}>45 ngày</option>
                    <option value={60}>60 ngày</option>
                    <option value={90}>90 ngày</option>
                  </select>
                </div>

                <select
                  value={reportExpiryFilter}
                  onChange={e => setReportExpiryFilter(e.target.value as any)}
                  className="bg-white border border-zinc-300 text-zinc-800 font-extrabold text-xs px-2 py-1.5 focus:outline-none rounded-none cursor-pointer"
                >
                  <option value="all">Tất cả Trạng Thái HSD</option>
                  <option value="expired">🔴 Lô ĐÃ HẾT HẠN</option>
                  <option value="critical">🟠 CẬN HẠN KHẨN CẤP (≤ {reportExpiryThresholdDays} ngày)</option>
                  <option value="warning">🟡 CẢNH BÁO CẬN HẠN (≤ 90 ngày)</option>
                  <option value="safe">🟢 HSD AN TOÀN (&gt; 90 ngày)</option>
                  <option value="none">⚪ Không Quản Lý HSD</option>
                </select>

                <Button
                  type="button"
                  onClick={() => {
                    setReportSearchText('');
                    setReportExpiryFilter('all');
                    setReportWarehouse('all');
                    setReportHideZeroStock(false);
                  }}
                  variant="outline"
                  className="text-xs font-bold h-8 px-3 border-zinc-300 hover:bg-zinc-100"
                >
                  <RefreshCw className="w-3.5 h-3.5 mr-1" /> Đặt Lại
                </Button>
              </div>
            </div>

            {/* REPORT TABLE */}
            <div className="overflow-x-auto border border-zinc-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-900 text-white border-b border-zinc-900 font-bold uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="p-2.5">Kho</th>
                    <th className="p-2.5">Vị trí</th>
                    <th className="p-2.5">Nhóm hàng</th>
                    <th className="p-2.5">Mã hàng</th>
                    <th className="p-2.5">Tên hàng</th>
                    <th className="p-2.5">Mã lô hàng</th>
                    <th className="p-2.5">Ngày nhập</th>
                    <th className="p-2.5">ĐVT</th>
                    <th className="p-2.5 text-right">Tồn đầu</th>
                    <th className="p-2.5 text-right">Nhập</th>
                    <th className="p-2.5 text-right">Xuất</th>
                    <th className="p-2.5 text-right">Tồn cuối</th>
                    <th className="p-2.5">Ngày hết hạn</th>
                    <th className="p-2.5 text-center">Cảnh Báo & Trạng Thái HSD</th>
                    <th className="p-2.5 text-center">Audit Log</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200">
                  {filteredReportProducts.map((p, idx) => {
                    const expInfo = getExpiryStatusInfo(p.expiryDate, p.hasExpiry, reportExpiryThresholdDays);
                    return (
                      <tr key={`${p.id || 'prod'}-${idx}`} className={cn("hover:bg-zinc-50 transition-colors", expInfo.status === 'expired' && 'bg-rose-50/40')}>
                        <td className="p-2.5 font-bold">{p.warehouse}</td>
                        <td className="p-2.5 font-medium">{p.location}</td>
                        <td className="p-2.5 text-zinc-600 font-medium">{p.category}</td>
                        <td className="p-2.5 font-mono text-[11px] font-bold text-rose-600">{p.code}</td>
                        <td className="p-2.5 font-extrabold text-tmmc-dark">{p.name}</td>
                        <td className="p-2.5 font-mono font-bold bg-zinc-100/60 px-2 py-0.5 rounded-none">{p.batchCode}</td>
                        <td className="p-2.5 text-zinc-500 font-mono text-[11px]">{p.importDate || '-'}</td>
                        <td className="p-2.5 font-semibold">{p.unit}</td>
                        <td className="p-2.5 text-right font-bold text-zinc-700">{p.openingStock}</td>
                        <td className="p-2.5 text-right font-extrabold text-sky-600">{p.inboundTotal}</td>
                        <td className="p-2.5 text-right font-extrabold text-rose-600">{p.outboundTotal}</td>
                        <td className="p-2.5 text-right font-black text-emerald-700 text-sm">{p.currentStock}</td>
                        <td className="p-2.5 text-zinc-800 font-mono text-[11px] font-bold">{p.expiryDate || '-'}</td>
                        <td className="p-2.5 text-center">
                          <div className={cn("inline-flex items-center gap-1.5 px-2.5 py-1 rounded-none font-black text-[10px] uppercase tracking-wider shadow-xs", expInfo.badgeBg)}>
                            {expInfo.status === 'expired' && <AlertTriangle className="w-3.5 h-3.5 animate-bounce shrink-0 text-white" />}
                            {expInfo.status === 'critical' && <Clock className="w-3.5 h-3.5 shrink-0 text-white" />}
                            {expInfo.status === 'warning' && <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-amber-800" />}
                            {expInfo.status === 'safe' && <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-800" />}
                            <span>{expInfo.label}</span>
                            <span className="opacity-90 font-mono font-bold">({expInfo.detailLabel})</span>
                          </div>
                        </td>
                        <td className="p-2.5 text-center">
                          <button
                            type="button"
                            onClick={() => handleOpenAuditLogForItem(p as any)}
                            className="px-2 py-1 bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-300 font-extrabold text-[10px] uppercase rounded-none cursor-pointer inline-flex items-center gap-1 shadow-2xs"
                            title="Xem nhật ký biến động kho (Audit Log)"
                          >
                            <History className="w-3 h-3 text-sky-600" /> Log
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredReportProducts.length === 0 && (
                    <tr>
                      <td colSpan={15} className="p-8 text-center text-zinc-400 text-xs italic">
                        Không có mặt hàng nào khớp với điều kiện lọc.
                      </td>
                    </tr>
                  )}
                </tbody>
                {filteredReportProducts.length > 0 && (
                  <tfoot className="bg-zinc-100 border-t-2 border-zinc-300 font-black text-xs">
                    <tr>
                      <td colSpan={8} className="p-3 text-right uppercase text-rose-600 tracking-wider">
                        TỔNG CỘNG:
                      </td>
                      <td className="p-3 text-right text-zinc-900">{reportTotals.opening}</td>
                      <td className="p-3 text-right text-sky-700">{reportTotals.inbound}</td>
                      <td className="p-3 text-right text-rose-700">{reportTotals.outbound}</td>
                      <td className="p-3 text-right text-emerald-700 text-sm">{reportTotals.closing}</td>
                      <td colSpan={2}></td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: PHÂN TÍCH */}
      {activeSubTab === 'analytics' && (
        <div className="space-y-4">
          <div className="bg-zinc-900 text-white px-4 py-2.5 text-xs font-black uppercase tracking-wider rounded-none flex items-center justify-between">
            <span>Báo Cáo Phân Tích Chuyên Sâu</span>
            <span className="text-[10px] font-normal text-zinc-400">
              Kho: Tất cả kho
            </span>
          </div>

          <div className="bg-white border border-zinc-200 p-4 space-y-4">
            {/* SUB-TAB PILLS */}
            <div className="flex flex-wrap items-center gap-1 border-b border-zinc-200 pb-3">
              {[
                { id: 'fluctuation', label: 'Biến Động Tuần', icon: BarChart2 },
                { id: 'aging', label: 'Tuổi Lô', icon: Clock },
                { id: 'daily_out', label: 'Xuất Trong Ngày', icon: ArrowUpRight },
                { id: 'returns', label: 'Tỷ Lệ Trả Hàng', icon: RefreshCw },
                { id: 'defects', label: 'Hàng Lỗi', icon: AlertTriangle }
              ].map(st => {
                const Icon = st.icon;
                const isActive = analyticsSubTab === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setAnalyticsSubTab(st.id as any)}
                    className={cn(
                      'px-3.5 py-1.5 text-xs font-black flex items-center gap-1.5 transition-colors cursor-pointer rounded-none border',
                      isActive
                        ? 'bg-tmmc-dark text-white border-tmmc-dark'
                        : 'bg-white text-tmmc-dark border-zinc-200 hover:bg-zinc-50'
                    )}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {st.label}
                  </button>
                );
              })}
            </div>

            {/* PERIOD SELECTION */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-zinc-50 p-3 border border-zinc-200">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-zinc-600">Khoảng thời gian:</span>
                {['Tuần này', '2 tuần', '4 tuần', '8 tuần'].map(p => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setAnalyticsPeriod(p)}
                    className={cn(
                      'px-3 py-1 text-[11px] font-bold border rounded-none cursor-pointer',
                      analyticsPeriod === p
                        ? 'bg-tmmc-dark text-white border-tmmc-dark'
                        : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-100'
                    )}
                  >
                    {p}
                  </button>
                ))}
              </div>

              <div className="relative min-w-[220px]">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
                <input
                  type="text"
                  placeholder="Tìm tên / mã / lô..."
                  className="w-full pl-8 pr-3 py-1 bg-white border border-zinc-200 text-xs font-semibold focus:outline-none rounded-none"
                />
              </div>
            </div>

            {/* ANALYTICS DATA DISPLAY */}
            <div className="border border-zinc-200 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-900 text-white border-b border-zinc-900 font-bold uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="p-2.5">Kho</th>
                    <th className="p-2.5">Vị trí</th>
                    <th className="p-2.5">Nhóm hàng</th>
                    <th className="p-2.5">Mã hàng</th>
                    <th className="p-2.5">Tên hàng</th>
                    <th className="p-2.5">Mã lô</th>
                    <th className="p-2.5">ĐVT</th>
                    <th className="p-2.5 text-center bg-sky-900 text-sky-100">
                      {analyticsSubTab === 'fluctuation' && 'Xuất tuần (20/07 - 26/07)'}
                      {analyticsSubTab === 'aging' && 'Số ngày lưu kho'}
                      {analyticsSubTab === 'daily_out' && 'Tổng xuất hôm nay'}
                      {analyticsSubTab === 'returns' && 'SL Trả hàng'}
                      {analyticsSubTab === 'defects' && 'SL Hàng lỗi'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200">
                  <tr>
                    <td colSpan={8} className="p-10 text-center text-zinc-400 text-xs italic">
                      Không có dữ liệu phát sinh trong khoảng thời gian phân tích đã chọn.
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: CẤU HÌNH & DANH MỤC */}
      {activeSubTab === 'config' && (
        <div className="space-y-4">
          {/* NESTED SUB-NAV FOR CONFIGURATION TAB */}
          <div className="flex border-b border-zinc-200 bg-white p-1 shadow-xs">
            <button
              type="button"
              onClick={() => setConfigSubTab('general')}
              className={cn(
                "px-5 py-2.5 text-xs font-black uppercase tracking-wider border-b-2 transition-all -mb-px flex items-center gap-2 cursor-pointer",
                configSubTab === 'general'
                  ? "border-tmmc-dark text-tmmc-dark font-black"
                  : "border-transparent text-zinc-500 hover:text-zinc-800 hover:border-zinc-300"
              )}
            >
              <Settings2 className="w-4 h-4 text-amber-600" />
              <span>Cấu hình chung & Danh mục</span>
            </button>
            <button
              type="button"
              onClick={() => setConfigSubTab('import')}
              className={cn(
                "px-5 py-2.5 text-xs font-black uppercase tracking-wider border-b-2 transition-all -mb-px flex items-center gap-2 cursor-pointer",
                configSubTab === 'import'
                  ? "border-tmmc-dark text-tmmc-dark font-black"
                  : "border-transparent text-zinc-500 hover:text-zinc-800 hover:border-zinc-300"
              )}
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              <span>Import nhanh Danh mục</span>
            </button>
          </div>

          {/* SUBTAB CONTENT */}
          {configSubTab === 'general' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* CARD 1: CẤU HÌNH LÝ DO XUẤT */}
            <div className="bg-white border border-zinc-200 p-4 space-y-3">
              <div className="bg-zinc-700 text-white px-3 py-2 text-xs font-black uppercase tracking-wider flex items-center justify-between rounded-none">
                <span>Cấu hình Lý Do Xuất ({exportReasons.length})</span>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  placeholder="Ví dụ: Xuất hủy hàng..."
                  value={newExportReason}
                  onChange={e => setNewExportReason(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && newExportReason.trim()) {
                      setExportReasons(prev => [...prev, newExportReason.trim()]);
                      setNewExportReason('');
                    }
                  }}
                  className="flex-1 bg-white border border-zinc-200 px-2 py-1.5 text-xs focus:outline-none rounded-none"
                />
                <Button
                  onClick={() => {
                    if (newExportReason.trim()) {
                      setExportReasons(prev => [...prev, newExportReason.trim()]);
                      setNewExportReason('');
                    }
                  }}
                  className="bg-tmmc-dark hover:bg-tmmc-dark/90 text-white font-extrabold text-xs h-8 px-3"
                >
                  Thêm
                </Button>
              </div>
              <div className="space-y-1.5 max-h-60 overflow-y-auto pt-1">
                {exportReasons.map((r, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-2 text-xs font-bold text-zinc-700 py-1 px-1.5 border-b border-zinc-100 hover:bg-zinc-50 group">
                    {editingExportReasonIdx === idx ? (
                      <div className="flex items-center gap-1 w-full">
                        <input
                          type="text"
                          value={editingExportReasonVal}
                          onChange={e => setEditingExportReasonVal(e.target.value)}
                          className="flex-1 bg-white border border-zinc-300 px-2 py-1 text-xs focus:outline-none rounded-none font-bold"
                          autoFocus
                        />
                        <button
                          onClick={() => {
                            if (editingExportReasonVal.trim()) {
                              setExportReasons(prev => prev.map((item, i) => i === idx ? editingExportReasonVal.trim() : item));
                              setEditingExportReasonIdx(null);
                            }
                          }}
                          className="p-1 text-emerald-600 hover:bg-emerald-50 cursor-pointer"
                          title="Lưu"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setEditingExportReasonIdx(null)}
                          className="p-1 text-zinc-400 hover:bg-zinc-100 cursor-pointer"
                          title="Hủy"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-2 truncate">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span className="truncate">{r}</span>
                        </div>
                        <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 shrink-0">
                          <button
                            onClick={() => {
                              setEditingExportReasonIdx(idx);
                              setEditingExportReasonVal(r);
                            }}
                            className="p-1 text-blue-600 hover:bg-blue-50 rounded-none cursor-pointer"
                            title="Sửa"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              setExportReasons(prev => prev.filter((_, i) => i !== idx));
                            }}
                            className="p-1 text-rose-600 hover:bg-rose-50 rounded-none cursor-pointer"
                            title="Xóa"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* CARD 2: CẤU HÌNH KHO */}
            <div className="bg-white border border-zinc-200 p-4 space-y-3">
              <div className="bg-zinc-700 text-white px-3 py-2 text-xs font-black uppercase tracking-wider flex items-center justify-between rounded-none">
                <span>Cấu hình Kho ({warehouses.length})</span>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  placeholder="Thêm phân kho mới (ví dụ: Kho D...)"
                  value={newWarehouseName}
                  onChange={e => setNewWarehouseName(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && newWarehouseName.trim()) {
                      setWarehouses(prev => [
                        ...prev,
                        { id: `w-${Date.now()}`, name: newWarehouseName.trim(), code: newWarehouseName.trim() }
                      ]);
                      setNewWarehouseName('');
                    }
                  }}
                  className="flex-1 bg-white border border-zinc-200 px-2 py-1.5 text-xs focus:outline-none rounded-none"
                />
                <Button
                  onClick={() => {
                    if (newWarehouseName.trim()) {
                      setWarehouses(prev => [
                        ...prev,
                        { id: `w-${Date.now()}`, name: newWarehouseName.trim(), code: newWarehouseName.trim() }
                      ]);
                      setNewWarehouseName('');
                    }
                  }}
                  className="bg-tmmc-dark hover:bg-tmmc-dark/90 text-white font-extrabold text-xs h-8 px-3"
                >
                  Thêm
                </Button>
              </div>

              {/* HIERARCHICAL TREE VIEW FOR CONFIG */}
              <div className="p-2 border border-zinc-200 bg-zinc-50/50 space-y-2 text-xs">
                {/* ROOT MASTER NODE */}
                <div className="flex items-center gap-2 font-black text-tmmc-dark bg-zinc-100 p-2 border border-zinc-200">
                  <Building2 className="w-4 h-4 text-tmmc-dark shrink-0" />
                  <span>🏢 FMCG</span>
                </div>

                {/* SUB WAREHOUSES TREE BRANCHES */}
                <div className="pl-4 border-l-2 border-dashed border-zinc-300 ml-3 space-y-1.5 py-1">
                  {warehouses.map((w, idx) => {
                    const isLast = idx === warehouses.length - 1;
                    return (
                      <div key={`${w.id || w.name}-${idx}`} className="flex items-center justify-between gap-2 text-xs font-bold text-zinc-700 py-1 px-2 bg-white border border-zinc-200 hover:bg-zinc-100/80 transition-colors group">
                        {editingWarehouseId === w.id ? (
                          <div className="flex items-center gap-1 w-full">
                            <input
                              type="text"
                              value={editingWarehouseVal}
                              onChange={e => setEditingWarehouseVal(e.target.value)}
                              className="flex-1 bg-white border border-zinc-300 px-2 py-1 text-xs focus:outline-none rounded-none font-bold"
                              autoFocus
                            />
                            <button
                              onClick={() => {
                                if (editingWarehouseVal.trim()) {
                                  setWarehouses(prev => prev.map(item => item.id === w.id ? { ...item, name: editingWarehouseVal.trim(), code: editingWarehouseVal.trim() } : item));
                                  setEditingWarehouseId(null);
                                }
                              }}
                              className="p-1 text-emerald-600 hover:bg-emerald-50 cursor-pointer"
                              title="Lưu"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => setEditingWarehouseId(null)}
                              className="p-1 text-zinc-400 hover:bg-zinc-100 cursor-pointer"
                              title="Hủy"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center gap-2 truncate">
                              <span className="text-zinc-400 font-mono text-[11px] shrink-0">{isLast ? '└──' : '├──'}</span>
                              <Boxes className="w-3.5 h-3.5 text-tmmc-dark shrink-0" />
                              <span className="truncate">{w.name}</span>
                            </div>
                            <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 shrink-0">
                              <button
                                onClick={() => {
                                  setEditingWarehouseId(w.id);
                                  setEditingWarehouseVal(w.name);
                                }}
                                className="p-1 text-blue-600 hover:bg-blue-50 rounded-none cursor-pointer"
                                title="Sửa"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => {
                                  setWarehouses(prev => prev.filter(item => item.id !== w.id));
                                }}
                                className="p-1 text-rose-600 hover:bg-rose-50 rounded-none cursor-pointer"
                                title="Xóa"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* CARD 3: CẤU HÌNH VỊ TRÍ */}
            <div className="bg-white border border-zinc-200 p-4 space-y-3">
              <div className="bg-zinc-700 text-white px-3 py-2 text-xs font-black uppercase tracking-wider flex items-center justify-between rounded-none">
                <span>Cấu hình Vị trí ({locations.length})</span>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  placeholder="Ví dụ: Kệ 1, Tủ mát..."
                  value={newLocationName}
                  onChange={e => setNewLocationName(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && newLocationName.trim()) {
                      setLocations(prev => [
                        ...prev,
                        { id: `l-${Date.now()}`, name: newLocationName.trim() }
                      ]);
                      setNewLocationName('');
                    }
                  }}
                  className="flex-1 bg-white border border-zinc-200 px-2 py-1.5 text-xs focus:outline-none rounded-none"
                />
                <Button
                  onClick={() => {
                    if (newLocationName.trim()) {
                      setLocations(prev => [
                        ...prev,
                        { id: `l-${Date.now()}`, name: newLocationName.trim() }
                      ]);
                      setNewLocationName('');
                    }
                  }}
                  className="bg-tmmc-dark hover:bg-tmmc-dark/90 text-white font-extrabold text-xs h-8 px-3"
                >
                  Thêm
                </Button>
              </div>
              <div className="space-y-1.5 max-h-60 overflow-y-auto pt-1">
                {locations.map((l, idx) => {
                  const locKey = l.id || `l-${idx}-${l.name}`;
                  const isEditing = editingLocationId === locKey || (!!l.id && editingLocationId === l.id);
                  return (
                    <div key={`${locKey}-${idx}`} className="flex items-center justify-between gap-2 text-xs font-bold text-zinc-700 py-1 px-1.5 border-b border-zinc-100 hover:bg-zinc-50 group">
                      {isEditing ? (
                        <div className="flex items-center gap-1 w-full">
                          <input
                            type="text"
                            value={editingLocationVal}
                            onChange={e => setEditingLocationVal(e.target.value)}
                            className="flex-1 bg-white border border-zinc-300 px-2 py-1 text-xs focus:outline-none rounded-none font-bold"
                            autoFocus
                          />
                          <button
                            onClick={() => {
                              const newName = editingLocationVal.trim();
                              if (newName) {
                                const oldName = l.name;
                                setLocations(prev => prev.map(item => (item.id === locKey || (item.id && item.id === l.id) || item.name === oldName) ? { ...item, name: newName } : item));
                                if (oldName !== newName) {
                                  setCatalogItems(prev => prev.map(item => item.defaultLoc === oldName ? { ...item, defaultLoc: newName } : item));
                                  setProducts(prev => prev.map(p => p.location === oldName ? { ...p, location: newName } : p));
                                }
                                setEditingLocationId(null);
                              }
                            }}
                            className="p-1 text-emerald-600 hover:bg-emerald-50 cursor-pointer"
                            title="Lưu"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setEditingLocationId(null)}
                            className="p-1 text-zinc-400 hover:bg-zinc-100 cursor-pointer"
                            title="Hủy"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center gap-2 truncate">
                            <span className="text-rose-500 font-bold shrink-0">📍</span>
                            <span className="truncate">{l.name}</span>
                          </div>
                          <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 shrink-0">
                            <button
                              onClick={() => {
                                setEditingLocationId(locKey);
                                setEditingLocationVal(l.name);
                              }}
                              className="p-1 text-blue-600 hover:bg-blue-50 rounded-none cursor-pointer"
                              title="Sửa"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => {
                                setLocations(prev => prev.filter(item => item.id !== locKey && (!l.id || item.id !== l.id) && item.name !== l.name));
                              }}
                              className="p-1 text-rose-600 hover:bg-rose-50 rounded-none cursor-pointer"
                              title="Xóa"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* CARD 4: CẤU HÌNH LÝ DO TRẢ HÀNG */}
            <div className="bg-white border border-zinc-200 p-4 space-y-3">
              <div className="bg-emerald-700 text-white px-3 py-2 text-xs font-black uppercase tracking-wider flex items-center justify-between rounded-none">
                <span>Cấu hình Lý Do Trả Hàng ({returnReasons.length})</span>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  placeholder="Ví dụ: Đặt hàng nhầm..."
                  value={newReturnReason}
                  onChange={e => setNewReturnReason(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && newReturnReason.trim()) {
                      setReturnReasons(prev => [...prev, newReturnReason.trim()]);
                      setNewReturnReason('');
                    }
                  }}
                  className="flex-1 bg-white border border-zinc-200 px-2 py-1.5 text-xs focus:outline-none rounded-none"
                />
                <Button
                  onClick={() => {
                    if (newReturnReason.trim()) {
                      setReturnReasons(prev => [...prev, newReturnReason.trim()]);
                      setNewReturnReason('');
                    }
                  }}
                  className="bg-tmmc-dark hover:bg-tmmc-dark/90 text-white font-extrabold text-xs h-8 px-3"
                >
                  Thêm
                </Button>
              </div>
              <div className="bg-amber-50 border border-amber-200 p-2 text-[10px] text-amber-800 font-medium">
                Lý do chứa cụm <b>"đặt ... nhầm"</b> → hàng trả sẽ được cộng lại vào kho. Lý do khác → chuyển vào danh sách Hàng Lỗi.
              </div>
              <div className="space-y-1.5 max-h-52 overflow-y-auto pt-1">
                {returnReasons.map((r, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-2 text-xs font-bold text-zinc-700 py-1 px-1.5 border-b border-zinc-100 hover:bg-zinc-50 group">
                    {editingReturnReasonIdx === idx ? (
                      <div className="flex items-center gap-1 w-full">
                        <input
                          type="text"
                          value={editingReturnReasonVal}
                          onChange={e => setEditingReturnReasonVal(e.target.value)}
                          className="flex-1 bg-white border border-zinc-300 px-2 py-1 text-xs focus:outline-none rounded-none font-bold"
                          autoFocus
                        />
                        <button
                          onClick={() => {
                            if (editingReturnReasonVal.trim()) {
                              setReturnReasons(prev => prev.map((item, i) => i === idx ? editingReturnReasonVal.trim() : item));
                              setEditingReturnReasonIdx(null);
                            }
                          }}
                          className="p-1 text-emerald-600 hover:bg-emerald-50 cursor-pointer"
                          title="Lưu"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setEditingReturnReasonIdx(null)}
                          className="p-1 text-zinc-400 hover:bg-zinc-100 cursor-pointer"
                          title="Hủy"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-2 truncate">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                          <span className="truncate">{r}</span>
                        </div>
                        <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 shrink-0">
                          <button
                            onClick={() => {
                              setEditingReturnReasonIdx(idx);
                              setEditingReturnReasonVal(r);
                            }}
                            className="p-1 text-blue-600 hover:bg-blue-50 rounded-none cursor-pointer"
                            title="Sửa"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              setReturnReasons(prev => prev.filter((_, i) => i !== idx));
                            }}
                            className="p-1 text-rose-600 hover:bg-rose-50 rounded-none cursor-pointer"
                            title="Xóa"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* REDESIGNED FULL-WIDTH CARD: DANH MỤC HÀNG HÓA HỆ THỐNG */}
            <div className="bg-white border border-zinc-200 p-4 space-y-4 col-span-1 md:col-span-2 lg:col-span-4 shadow-xs">
              <div className="bg-tmmc-dark text-white px-3 py-2 text-xs font-black uppercase tracking-wider flex items-center justify-between rounded-none">
                <span>Danh mục Hàng hóa ({catalogItems.length})</span>
                <button
                  type="button"
                  onClick={() => setIsCategoryMgmtModalOpen(true)}
                  className="bg-amber-500 hover:bg-amber-600 text-zinc-950 font-extrabold text-[11px] px-2.5 py-1 flex items-center gap-1.5 cursor-pointer transition-colors border border-amber-400 shadow-xs"
                  title="Quản lý & Sửa danh sách Nhóm hàng"
                >
                  <Edit2 className="w-3.5 h-3.5" /> Quản lý / Sửa nhóm hàng
                </button>
              </div>
              
              <p className="text-[10px] text-zinc-500 font-medium leading-snug">
                Thêm mặt hàng mới với các thông tin: Nhóm hàng, Mã hàng, Tên hàng, Đơn vị. Danh mục này phục vụ chọn nhanh khi làm các nghiệp vụ kho, không liên quan đến tồn kho thực tế.
              </p>

              {/* INPUT FORM ROW */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 bg-zinc-50 p-3 border border-zinc-200">
                <div className="space-y-1 relative">
                  <div className="flex items-center justify-between">
                    <label className="text-[9px] font-bold text-zinc-500 uppercase block">Nhóm hàng (*)</label>
                    <button
                      type="button"
                      onClick={() => setIsCategoryMgmtModalOpen(true)}
                      className="text-[9px] font-bold text-sky-700 hover:text-sky-900 hover:underline flex items-center gap-0.5 cursor-pointer"
                      title="Quản lý nhóm hàng"
                    >
                      <Edit2 className="w-2.5 h-2.5 text-sky-600" /> Sửa nhóm
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="Chọn nhóm có sẵn hoặc gõ mới..."
                      value={newCatItemCategory}
                      onChange={e => {
                        setNewCatItemCategory(e.target.value);
                        setIsCategoryDropdownOpen(true);
                      }}
                      onFocus={() => setIsCategoryDropdownOpen(true)}
                      onBlur={() => setIsCategoryDropdownOpen(false)}
                      className="w-full bg-white border border-zinc-300 pl-2 pr-7 py-1 text-xs focus:outline-none rounded-none focus:border-sky-500"
                    />
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setIsCategoryDropdownOpen(!isCategoryDropdownOpen);
                      }}
                      className="absolute right-0 top-0 bottom-0 px-2 flex items-center justify-center hover:bg-zinc-100 border-l border-zinc-200 cursor-pointer text-zinc-500"
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {isCategoryDropdownOpen && (
                    <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-zinc-200 shadow-lg z-50 max-h-48 overflow-y-auto divide-y divide-zinc-100 rounded-none">
                      {filteredCategoriesList.length === 0 ? (
                        <div className="px-3 py-2 text-xs text-zinc-400 italic font-semibold">
                          Gõ để tự thêm mới nhóm: "{newCatItemCategory}"
                        </div>
                      ) : (
                        filteredCategoriesList.map((cat, idx) => (
                          <div
                            key={idx}
                            onMouseDown={(e) => {
                              e.preventDefault();
                              setNewCatItemCategory(cat);
                              setIsCategoryDropdownOpen(false);
                            }}
                            className="px-3 py-1.5 text-xs hover:bg-sky-50 cursor-pointer font-bold text-zinc-700 transition-colors flex items-center justify-between"
                          >
                            <span>{cat}</span>
                            {newCatItemCategory === cat && (
                              <span className="text-[10px] bg-sky-100 text-sky-800 px-1 py-0.5 rounded-full uppercase font-black tracking-wide">
                                Đang chọn
                              </span>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
                <div className="space-y-1">
                  <label className="text-[9px] font-bold text-zinc-500 uppercase block">Mã hàng (*)</label>
                  <input
                    type="text"
                    placeholder="Ví dụ: SY-B01..."
                    value={newCatItemCode}
                    onChange={e => setNewCatItemCode(e.target.value)}
                    className="w-full bg-white border border-zinc-300 px-2 py-1 text-xs focus:outline-none rounded-none font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[9px] font-bold text-zinc-500 uppercase block">Tên hàng (*)</label>
                  <input
                    type="text"
                    placeholder="Ví dụ: Chunky Đào 1kg..."
                    value={newCatItemName}
                    onChange={e => setNewCatItemName(e.target.value)}
                    className="w-full bg-white border border-zinc-300 px-2 py-1 text-xs focus:outline-none rounded-none font-bold"
                  />
                </div>
                <div className="flex items-end gap-2">
                  <div className="flex-1 space-y-1 relative">
                    <label className="text-[9px] font-bold text-zinc-500 uppercase block">Đơn vị (*)</label>
                    <div className="relative">
                      <input
                        type="text"
                        placeholder="Chọn ĐVT hoặc gõ mới..."
                        value={newCatItemUnit}
                        onChange={e => {
                          setNewCatItemUnit(e.target.value);
                          setIsUnitDropdownOpen(true);
                        }}
                        onFocus={() => setIsUnitDropdownOpen(true)}
                        onBlur={() => setIsUnitDropdownOpen(false)}
                        className="w-full bg-white border border-zinc-300 pl-2 pr-7 py-1 text-xs focus:outline-none rounded-none focus:border-sky-500"
                      />
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setIsUnitDropdownOpen(!isUnitDropdownOpen);
                        }}
                        className="absolute right-0 top-0 bottom-0 px-2 flex items-center justify-center hover:bg-zinc-100 border-l border-zinc-200 cursor-pointer text-zinc-500"
                      >
                        <ChevronDown className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {isUnitDropdownOpen && (
                      <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-zinc-200 shadow-lg z-50 max-h-48 overflow-y-auto divide-y divide-zinc-100 rounded-none">
                        {filteredUnitsList.length === 0 ? (
                          <div className="px-3 py-2 text-xs text-zinc-400 italic font-semibold">
                            Gõ để tự thêm mới ĐVT: "{newCatItemUnit}"
                          </div>
                        ) : (
                          filteredUnitsList.map((unit, idx) => (
                            <div
                              key={idx}
                              onMouseDown={(e) => {
                                e.preventDefault();
                                setNewCatItemUnit(unit);
                                setIsUnitDropdownOpen(false);
                              }}
                              className="px-3 py-1.5 text-xs hover:bg-sky-50 cursor-pointer font-bold text-zinc-700 transition-colors flex items-center justify-between"
                            >
                              <span>{unit}</span>
                              {newCatItemUnit === unit && (
                                <span className="text-[10px] bg-sky-100 text-sky-800 px-1 py-0.5 rounded-full uppercase font-black tracking-wide">
                                  Đang chọn
                                </span>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                  <Button
                    onClick={handleAddCatalogItem}
                    className="bg-tmmc-dark hover:bg-tmmc-dark/90 text-white font-black text-xs h-8 px-4 rounded-none shrink-0 cursor-pointer animate-none"
                  >
                    <Plus className="w-3.5 h-3.5 mr-1" /> Thêm mới
                  </Button>
                </div>
              </div>

              {/* SEARCH & FILTER LIST */}
              <div className="space-y-3">
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Tìm nhanh danh mục..."
                    value={catalogSearchVal}
                    onChange={e => setCatalogSearchVal(e.target.value)}
                    className="w-full bg-zinc-50 border border-zinc-200 pl-8 pr-2 py-2 text-[11px] font-medium focus:outline-none rounded-none"
                  />
                  <Search className="w-4 h-4 text-zinc-400 absolute left-2.5 top-2.5" />
                </div>

                <div className="space-y-2 max-h-[450px] overflow-y-auto border border-zinc-200 p-2 bg-zinc-50/20">
                  {Object.keys(configGroupedCatalogItems).length === 0 ? (
                    <p className="text-center text-xs text-zinc-400 py-6 font-bold">Không tìm thấy hàng hóa nào</p>
                  ) : (
                    Object.keys(configGroupedCatalogItems).sort().map(category => {
                      const itemsInGroup = configGroupedCatalogItems[category];
                      const isExpanded = !!configExpandedCategories[category];
                      return (
                        <div key={category} className="border border-zinc-200 bg-white">
                          {/* CATEGORY HEADER (DROPDOWN TRIGGER & EDITING) */}
                          <div className="w-full flex items-center justify-between p-2 bg-zinc-100 hover:bg-zinc-200/70 transition-colors border-b border-zinc-200">
                            {editingCatGroup === category ? (
                              <div className="flex items-center gap-1.5 flex-1 mr-2" onClick={e => e.stopPropagation()}>
                                <Folder className="w-4 h-4 text-amber-500 shrink-0" />
                                <input
                                  type="text"
                                  value={editingCatGroupVal}
                                  onChange={e => setEditingCatGroupVal(e.target.value)}
                                  className="flex-1 bg-white border border-sky-500 px-2 py-1 text-xs font-bold text-zinc-900 focus:outline-none rounded-none"
                                  autoFocus
                                  onKeyDown={e => {
                                    if (e.key === 'Enter') {
                                      handleRenameCategory(category, editingCatGroupVal);
                                      setEditingCatGroup(null);
                                    } else if (e.key === 'Escape') {
                                      setEditingCatGroup(null);
                                    }
                                  }}
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    handleRenameCategory(category, editingCatGroupVal);
                                    setEditingCatGroup(null);
                                  }}
                                  className="p-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs cursor-pointer rounded-none flex items-center gap-1 shrink-0"
                                  title="Lưu tên nhóm mới"
                                >
                                  <Check className="w-3.5 h-3.5" /> Lưu
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingCatGroup(null)}
                                  className="p-1.5 bg-zinc-300 hover:bg-zinc-400 text-zinc-700 font-bold text-xs cursor-pointer rounded-none shrink-0"
                                  title="Hủy"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <div
                                onClick={() => setConfigExpandedCategories(prev => ({ ...prev, [category]: !isExpanded }))}
                                className="flex items-center justify-between flex-1 cursor-pointer select-none py-0.5"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  {isExpanded ? (
                                    <ChevronDown className="w-4 h-4 text-sky-600 shrink-0" />
                                  ) : (
                                    <ChevronRight className="w-4 h-4 text-zinc-500 shrink-0" />
                                  )}
                                  <span className="font-extrabold text-xs text-zinc-800 uppercase tracking-wide truncate">
                                    {category}
                                  </span>
                                  <span className="bg-sky-100 text-sky-800 px-1.5 py-0.5 text-[10px] font-extrabold rounded-full shrink-0">
                                    {itemsInGroup.length}
                                  </span>
                                </div>

                                <div className="flex items-center gap-1 shrink-0 ml-2" onClick={e => e.stopPropagation()}>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingCatGroup(category);
                                      setEditingCatGroupVal(category);
                                      setConfigExpandedCategories(prev => ({ ...prev, [category]: true }));
                                    }}
                                    className="p-1 text-blue-600 hover:text-blue-800 hover:bg-blue-100/60 rounded-none cursor-pointer transition-colors"
                                    title={`Chỉnh sửa tên nhóm "${category}"`}
                                  >
                                    <Edit2 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteCategory(category)}
                                    className="p-1 text-rose-600 hover:text-rose-800 hover:bg-rose-100/60 rounded-none cursor-pointer transition-colors"
                                    title={`Xóa nhóm "${category}"`}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>

                          {/* GROUPED ITEMS LIST */}
                          {isExpanded && (
                            <div className="divide-y divide-zinc-100 bg-white">
                              {itemsInGroup.map((item, idx) => {
                                const isEditing = editingCatalogId === item.id;
                                return (
                                  <div key={item.id || idx} className="py-2.5 px-3 hover:bg-zinc-50/50 transition-colors group">
                                    {isEditing ? (
                                      <div className="space-y-2 bg-sky-50/30 p-2 border border-sky-100">
                                        <div className="grid grid-cols-2 gap-1.5">
                                          <div>
                                            <label className="text-[8px] text-zinc-400 font-bold uppercase block">Nhóm hàng</label>
                                            <input
                                              type="text"
                                              value={editingCatalogCategory}
                                              onChange={e => setEditingCatalogCategory(e.target.value)}
                                              className="w-full bg-white border border-zinc-200 px-1.5 py-0.5 text-xs focus:outline-none"
                                            />
                                          </div>
                                          <div>
                                            <label className="text-[8px] text-zinc-400 font-bold uppercase block">Mã hàng</label>
                                            <input
                                              type="text"
                                              value={editingCatalogCode}
                                              onChange={e => setEditingCatalogCode(e.target.value)}
                                              className="w-full bg-white border border-zinc-200 px-1.5 py-0.5 text-xs focus:outline-none font-mono"
                                            />
                                          </div>
                                          <div className="col-span-2">
                                            <label className="text-[8px] text-zinc-400 font-bold uppercase block">Tên hàng</label>
                                            <input
                                              type="text"
                                              value={editingCatalogName}
                                              onChange={e => setEditingCatalogName(e.target.value)}
                                              className="w-full bg-white border border-zinc-200 px-1.5 py-0.5 text-xs focus:outline-none font-bold"
                                            />
                                          </div>
                                          <div className="col-span-2 flex items-end gap-1.5">
                                            <div className="flex-1">
                                              <label className="text-[8px] text-zinc-400 font-bold uppercase block">Đơn vị</label>
                                              <input
                                                type="text"
                                                value={editingCatalogUnit}
                                                onChange={e => setEditingCatalogUnit(e.target.value)}
                                                className="w-full bg-white border border-zinc-200 px-1.5 py-0.5 text-xs focus:outline-none"
                                              />
                                            </div>
                                            <div className="flex gap-1">
                                              <button
                                                onClick={() => handleSaveEditingCatalog(item.id)}
                                                className="p-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-none cursor-pointer"
                                                title="Lưu"
                                              >
                                                <Check className="w-3 h-3" />
                                              </button>
                                              <button
                                                onClick={() => setEditingCatalogId(null)}
                                                className="p-1 bg-zinc-400 hover:bg-zinc-500 text-white rounded-none cursor-pointer"
                                                title="Hủy"
                                              >
                                                <X className="w-3 h-3" />
                                              </button>
                                            </div>
                                          </div>
                                        </div>
                                      </div>
                                    ) : (
                                      <div className="flex items-start justify-between gap-2">
                                        <div className="text-[11px] space-y-0.5 min-w-0 flex-1">
                                          <div className="flex items-center gap-1.5">
                                            <span className="text-zinc-500 font-mono font-bold bg-zinc-100 px-1.5 py-0.5 rounded-xs border border-zinc-200 text-[10px]">
                                              {item.code || 'N/A'}
                                            </span>
                                            <span className="text-zinc-500 font-semibold">
                                              ĐVT: <span className="text-zinc-700 font-bold">{item.unit || 'Chai'}</span>
                                            </span>
                                          </div>
                                          <div className="font-bold text-zinc-800 text-xs break-words">
                                            {item.name}
                                          </div>
                                        </div>
                                        <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                                          <button
                                            onClick={() => {
                                              setEditingCatalogId(item.id);
                                              setEditingCatalogCategory(item.category || '');
                                              setEditingCatalogCode(item.code || '');
                                              setEditingCatalogName(item.name || '');
                                              setEditingCatalogUnit(item.unit || '');
                                            }}
                                            className="p-1 text-blue-600 hover:bg-blue-50 rounded-none cursor-pointer"
                                            title="Sửa"
                                          >
                                            <Edit2 className="w-3.5 h-3.5" />
                                          </button>
                                          <button
                                            onClick={() => handleDeleteCatalogItem(item)}
                                            className="p-1 text-rose-600 hover:bg-rose-50 rounded-none cursor-pointer"
                                            title="Xóa"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>
          )}

          {/* SUBTAB CONTENT: IMPORT */}
          {configSubTab === 'import' && (
            <div className="space-y-4">
              <div className="bg-white border border-zinc-300 p-4 rounded-none shadow-xs space-y-4">
              <div>
                <h2 className="text-base font-black uppercase text-zinc-800 tracking-wide flex items-center gap-2">
                  <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
                  IMPORT NHANH DANH MỤC HÀNG HÓA TỪ FILE EXCEL / COPY-PASTE
                </h2>
                <p className="text-xs text-zinc-500 font-medium mt-0.5">
                  Cơ chế nạp nhanh dữ liệu danh mục giống hệ thống TTSG. Hỗ trợ file Excel .xlsx / CSV hoặc sao chép - dán bảng dữ liệu trực tiếp.
                </p>
              </div>

              {importStatusMsg && (
                <div className={cn(
                  "p-3 text-xs font-bold border flex items-center gap-2",
                  importStatusMsg.type === 'success' ? "bg-emerald-50 border-emerald-300 text-emerald-800" :
                  importStatusMsg.type === 'error' ? "bg-rose-50 border-rose-300 text-rose-800" :
                  "bg-blue-50 border-blue-300 text-blue-800"
                )}>
                  <Info className="w-4 h-4 shrink-0" />
                  <span>{importStatusMsg.text}</span>
                </div>
              )}

              <div className="flex items-center gap-2 border-b border-zinc-200 pb-2">
                <button
                  type="button"
                  onClick={() => setImportMode('excel')}
                  className={cn(
                    "px-3 py-1.5 text-xs font-bold cursor-pointer transition-colors border-b-2 flex items-center gap-1.5",
                    importMode === 'excel' ? "border-tmmc-dark text-tmmc-dark font-extrabold" : "border-transparent text-zinc-500 hover:text-zinc-800"
                  )}
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-600" /> Tải File Excel / CSV
                </button>

                <button
                  type="button"
                  onClick={() => setImportMode('paste')}
                  className={cn(
                    "px-3 py-1.5 text-xs font-bold cursor-pointer transition-colors border-b-2 flex items-center gap-1.5",
                    importMode === 'paste' ? "border-tmmc-dark text-tmmc-dark font-extrabold" : "border-transparent text-zinc-500 hover:text-zinc-800"
                  )}
                >
                  <Copy className="w-4 h-4 text-blue-600" /> Copy - Paste Văn Bản Từ Excel
                </button>

                <button
                  type="button"
                  onClick={handleDownloadSampleTemplate}
                  className="ml-auto text-xs font-bold text-tmmc-dark hover:underline flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" /> Tải File Mẫu Excel
                </button>
              </div>

              {importMode === 'excel' ? (
                <div className="border-2 border-dashed border-zinc-300 p-6 text-center bg-zinc-50 hover:bg-zinc-100/80 transition-colors cursor-pointer relative">
                  <input
                    type="file"
                    accept=".xlsx, .xls, .csv"
                    onChange={handleExcelFileUpload}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                  <Upload className="w-8 h-8 text-zinc-400 mx-auto mb-2" />
                  <p className="text-xs font-black text-zinc-800">
                    Nhập hoặc kéo thả file Excel (.xlsx, .xls, .csv) vào đây
                  </p>
                  <p className="text-[11px] text-zinc-600 mt-1">
                    Cấu trúc 4 cột dữ liệu chuẩn: <b className="text-tmmc-dark">[A] Nhóm hàng | [B] Mã hàng | [C] Mặt hàng | [D] Đơn vị tính</b>
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  <label className="text-xs font-bold text-zinc-700">
                    Dán dữ liệu được copy trực tiếp từ Excel hoặc Google Sheets (4 cột: Nhóm hàng | Mã hàng | Mặt hàng | Đơn vị tính):
                  </label>
                  <textarea
                    rows={6}
                    placeholder={`Mẫu ví dụ (Tab-separated từ Excel):\nSYRUP\tC20\tFRESHY SYRUP CHANH DÂY 710ML\tChai\nNGUYÊN LIỆU LÀM BÁNH\tA180\tTÚI GIẤY KRAFT NÂU 100/CÂY\tCái\nSINH TỐ - MỨT - SỐT\tB7\tVINAMILK SỮA ĐẶC NGÔI SAO 1KG284\tHộp\nBỘT PHA CHẾ\tBPC1\tXE ĐẠP BỘT TRỘN SẴN 25KG\tBao`}
                    value={importPasteText}
                    onChange={e => handleParsePastedText(e.target.value)}
                    className="w-full bg-white border border-zinc-300 p-2 text-xs font-mono focus:outline-none focus:border-tmmc-dark rounded-none"
                  />
                </div>
              )}

              <div className="bg-amber-50 border border-amber-200 p-2.5 text-xs space-y-1.5">
                <span className="font-bold text-amber-900 block">Xử lý nếu Mã Hàng đã tồn tại trong danh mục:</span>
                <div className="flex items-center gap-4 text-zinc-800 font-medium">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="dupStrat"
                      checked={importDuplicateStrategy === 'update'}
                      onChange={() => setImportDuplicateStrategy('update')}
                    />
                    <span>Ghi đè / Cập nhật thông tin mới</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="dupStrat"
                      checked={importDuplicateStrategy === 'skip'}
                      onChange={() => setImportDuplicateStrategy('skip')}
                    />
                    <span>Bỏ qua (Giữ nguyên thông tin cũ)</span>
                  </label>
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-black uppercase text-zinc-800 block">
                  XEM TRƯỚC DỮ LIỆU ĐỌC ĐƯỢC ({importParsedItems.length} mặt hàng)
                </span>

                <div className="bg-white border border-zinc-300 max-h-48 overflow-y-auto text-xs">
                  {importParsedItems.length === 0 ? (
                    <p className="p-4 text-center text-zinc-400 font-bold">
                      Chưa có dữ liệu. Vui lòng chọn file Excel hoặc dán văn bản ở trên.
                    </p>
                  ) : (
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-zinc-100 text-[10px] font-black uppercase text-zinc-600 border-b border-zinc-300 sticky top-0">
                          <th className="p-1.5 border-r border-zinc-200">#</th>
                          <th className="p-1.5 border-r border-zinc-200">Nhóm Hàng</th>
                          <th className="p-1.5 border-r border-zinc-200">Mã Hàng</th>
                          <th className="p-1.5 border-r border-zinc-200">Tên Mặt Hàng</th>
                          <th className="p-1.5 border-r border-zinc-200">Đơn Vị</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-200 font-mono text-[11px]">
                        {importParsedItems.map((item, idx) => (
                          <tr key={idx} className="hover:bg-zinc-50">
                            <td className="p-1.5 text-center text-zinc-400 border-r border-zinc-200">{idx + 1}</td>
                            <td className="p-1.5 border-r border-zinc-200 font-sans font-bold">{item.category}</td>
                            <td className="p-1.5 border-r border-zinc-200 font-black text-tmmc-dark">{item.code}</td>
                            <td className="p-1.5 border-r border-zinc-200 font-sans font-bold text-zinc-800">{item.name}</td>
                            <td className="p-1.5 border-r border-zinc-200 font-sans">{item.unit}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-200">
                <Button
                  onClick={handleConfirmImportCatalog}
                  disabled={importParsedItems.length === 0}
                  className="bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs h-9 px-6 rounded-none shadow-sm"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" /> Xác Nhận Nạp Vào Database ({importParsedItems.length})
                </Button>
              </div>
            </div>

            {/* CARD: QUẢN LÝ DỮ LIỆU MẪU & RESET KHO */}
            <div className="bg-white border border-zinc-200 p-4 space-y-3 shadow-xs">
              <div className="bg-rose-700 text-white px-3 py-2 text-xs font-black uppercase tracking-wider flex items-center justify-between rounded-none">
                <span>Quản Lý Dữ Liệu Mẫu & Reset Kho</span>
              </div>
              <p className="text-[11px] text-zinc-500 font-medium leading-snug">
                Tùy chọn xóa dữ liệu mẫu hoặc dọn dẹp hệ thống theo nhu cầu của bạn.
              </p>
              <div className="pt-2 space-y-2 max-w-sm">
                <div className="border border-indigo-100 p-2.5 space-y-2 bg-indigo-50/30">
                  <span className="text-[10px] font-black text-indigo-900 uppercase tracking-wider block">Sao Lưu & Khôi Phục Nhật Ký</span>
                  <Button
                    onClick={handleExportAuditLogJSON}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs h-8 gap-1.5 cursor-pointer"
                  >
                    <FileJson className="w-3.5 h-3.5" /> Xuất File Backup Nhật Ký (JSON)
                  </Button>
                  <Button
                    onClick={() => auditLogImportFileRef.current?.click()}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs h-8 gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" /> Import Khôi Phục Nhật Ký
                  </Button>
                </div>

                <div className="border border-rose-100 p-2.5 space-y-2 bg-rose-50/20">
                  <span className="text-[10px] font-black text-rose-900 uppercase tracking-wider block">Dọn dẹp hệ thống (Reset)</span>
                  
                  <Button
                    onClick={handleClearCatalogOnly}
                    className="w-full bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs h-8 gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Chỉ Xóa Danh Mục Hàng Hóa
                  </Button>

                  <Button
                    onClick={handleClearInventoryOnly}
                    className="w-full bg-orange-600 hover:bg-orange-700 text-white font-extrabold text-xs h-8 gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Chỉ Xóa Tồn Kho & Giao Dịch
                  </Button>

                  <Button
                    onClick={handleClearAllData}
                    className="w-full bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs h-9 gap-1.5 shadow-xs cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" /> Xóa Sạch Tất Cả Dữ Liệu
                  </Button>
                </div>

                <div className="border border-zinc-200 p-2.5 space-y-2 bg-zinc-50/30">
                  <span className="text-[10px] font-black text-zinc-700 uppercase tracking-wider block">Khôi phục mặc định</span>
                  <Button
                    onClick={handleSyncDefaultCatalog}
                    className="w-full bg-zinc-600 hover:bg-zinc-700 text-white font-extrabold text-xs h-8 gap-2 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Nạp Lại Dữ Liệu Mẫu
                  </Button>
                </div>
              </div>
            </div>
          </div>
          )}
        </div>
      )}

      {/* TAB 7: DANH MỤC HÀNG HÓA (CATALOG & IMPORT) */}
      {false && (
        <div className="space-y-4">
          {/* HEADER BANNER & STATS */}
          <div className="bg-white border border-zinc-300 p-4 rounded-none shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <Package className="w-5 h-5 text-tmmc-dark" />
                <h2 className="text-base font-black uppercase text-zinc-800 tracking-wide">
                  DANH MỤC HÀNG HÓA (CATALOG TỔNG)
                </h2>
              </div>
              <p className="text-xs text-zinc-500 font-medium mt-0.5">
                Cấu trúc phân cấp chuẩn: <b>Cây kho hàng</b> (Kho tổng &rarr; Kho A/B/C &rarr; Nhóm hàng &rarr; Mặt hàng) &amp; <b>Cây nhóm hàng</b>. Hỗ trợ nhập liệu, sửa/xóa và Import file Excel.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="bg-zinc-100 border border-zinc-200 px-3 py-1.5 text-center">
                <span className="text-[10px] text-zinc-500 font-bold uppercase block">Tổng Mặt Hàng</span>
                <span className="text-sm font-black text-tmmc-dark">{catalogItems.length}</span>
              </div>
              <div className="bg-zinc-100 border border-zinc-200 px-3 py-1.5 text-center">
                <span className="text-[10px] text-zinc-500 font-bold uppercase block">Số Kho Hàng</span>
                <span className="text-sm font-black text-amber-600">{uniqueWarehouses.length}</span>
              </div>
              <div className="bg-zinc-100 border border-zinc-200 px-3 py-1.5 text-center">
                <span className="text-[10px] text-zinc-500 font-bold uppercase block">Nhóm Hàng</span>
                <span className="text-sm font-black text-blue-600">{uniqueCategories.length}</span>
              </div>
            </div>
          </div>

          {/* TOOLBAR & SEARCH / FILTER / IMPORT ACTIONS */}
          <div className="bg-white border border-zinc-300 rounded-none shadow-xs divide-y divide-zinc-200">
            {/* ROW 1: SEARCH & FILTERS */}
            <div className="p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-zinc-50/50">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1 max-w-4xl">
                {/* Search input with beautiful focus and icon */}
                <div className="relative flex-1 min-w-[260px]">
                  <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Tìm mã hàng, tên mặt hàng, nhóm, kho..."
                    value={catalogSearch}
                    onChange={e => setCatalogSearch(e.target.value)}
                    className="w-full bg-white border border-zinc-300 pl-9 pr-3 py-2 text-xs font-medium focus:outline-none focus:ring-1 focus:ring-tmmc-dark focus:border-tmmc-dark rounded-none transition-all placeholder-zinc-400"
                  />
                </div>

                {/* Warehouse Filter */}
                <div className="relative min-w-[180px]">
                  <select
                    value={catalogFilterWarehouse}
                    onChange={e => setCatalogFilterWarehouse(e.target.value)}
                    className="w-full bg-white border border-zinc-300 px-3 py-2 text-xs font-semibold text-zinc-700 focus:outline-none focus:ring-1 focus:ring-tmmc-dark focus:border-tmmc-dark rounded-none appearance-none cursor-pointer"
                  >
                    <option value="all">🏢 Tất cả kho ({uniqueWarehouses.length})</option>
                    {uniqueWarehouses.map((wh, idx) => (
                      <option key={`${wh}-${idx}`} value={wh}>{wh}</option>
                    ))}
                  </select>
                </div>

                {/* Category Filter */}
                <div className="relative min-w-[220px]">
                  <select
                    value={catalogFilterCategory}
                    onChange={e => setCatalogFilterCategory(e.target.value)}
                    className="w-full bg-white border border-zinc-300 px-3 py-2 text-xs font-semibold text-zinc-700 focus:outline-none focus:ring-1 focus:ring-tmmc-dark focus:border-tmmc-dark rounded-none appearance-none cursor-pointer"
                  >
                    <option value="all">🏷️ Tất cả nhóm ({uniqueCategories.length})</option>
                    {uniqueCategories.map((cat, idx) => (
                      <option key={`${cat}-${idx}`} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>

                {/* Clear filters if active */}
                {(catalogSearch || catalogFilterWarehouse !== 'all' || catalogFilterCategory !== 'all') && (
                  <button
                    onClick={() => {
                      setCatalogSearch('');
                      setCatalogFilterWarehouse('all');
                      setCatalogFilterCategory('all');
                    }}
                    className="text-xs font-bold text-red-600 hover:text-red-700 hover:underline px-2 py-1 shrink-0 transition-colors"
                  >
                    Xóa lọc
                  </button>
                )}
              </div>
            </div>

            {/* ROW 2: VIEW MODE SELECTOR & ACTIONS */}
            <div className="p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white">
              {/* Left: View Mode Toggle */}
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase text-zinc-400 tracking-wider">Chế độ xem:</span>
                <div className="flex items-center border border-zinc-300 bg-zinc-100 p-0.5 shadow-inner">
                  <button
                    type="button"
                    onClick={() => setCatalogViewMode('warehouse-tree')}
                    className={cn(
                      "px-3.5 py-1.5 text-xs font-bold cursor-pointer transition-all flex items-center gap-1.5 rounded-none",
                      catalogViewMode === 'warehouse-tree' ? "bg-white text-tmmc-dark shadow-xs border border-zinc-200 font-extrabold" : "text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200/50"
                    )}
                  >
                    <Building2 className="w-3.5 h-3.5 text-tmmc-dark" /> Cây Kho Hàng
                  </button>
                  <button
                    type="button"
                    onClick={() => setCatalogViewMode('category-tree')}
                    className={cn(
                      "px-3.5 py-1.5 text-xs font-bold cursor-pointer transition-all flex items-center gap-1.5 rounded-none",
                      catalogViewMode === 'category-tree' ? "bg-white text-tmmc-dark shadow-xs border border-zinc-200 font-extrabold" : "text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200/50"
                    )}
                  >
                    <Folder className="w-3.5 h-3.5 text-amber-500" /> Cây Nhóm Hàng
                  </button>
                  <button
                    type="button"
                    onClick={() => setCatalogViewMode('table')}
                    className={cn(
                      "px-3.5 py-1.5 text-xs font-bold cursor-pointer transition-all flex items-center gap-1.5 rounded-none",
                      catalogViewMode === 'table' ? "bg-white text-tmmc-dark shadow-xs border border-zinc-200 font-extrabold" : "text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200/50"
                    )}
                  >
                    <FileText className="w-3.5 h-3.5 text-blue-500" /> Dạng Bảng
                  </button>
                </div>
              </div>

              {/* Right: Actions */}
              <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
                <Button
                  onClick={handleForceSyncToCloud}
                  className="bg-sky-700 hover:bg-sky-800 text-white font-extrabold text-xs h-9 px-3.5 gap-1.5 shadow-sm rounded-none border border-sky-600"
                >
                  <Cloud className="w-3.5 h-3.5 text-sky-200" /> Đồng Bộ Cloud ({catalogItems.length})
                </Button>

                <Button
                  onClick={() => setIsCategoryMgmtModalOpen(true)}
                  className="bg-zinc-800 hover:bg-zinc-900 text-white font-extrabold text-xs h-9 px-3.5 gap-1.5 shadow-sm rounded-none border border-zinc-700"
                >
                  <Folder className="w-3.5 h-3.5 text-amber-400" /> Quản Lý Nhóm
                </Button>

                <Button
                  onClick={() => {
                    setEditingCatalogItem(null);
                    setCatalogFormData({
                      category: uniqueCategories[0] || 'SYRUP',
                      code: '',
                      name: '',
                      unit: 'Chai',
                      defaultWarehouse: 'Kho A',
                      defaultLoc: 'Kho A',
                      minStockThreshold: 10,
                      expiryDate: ''
                    });
                    setIsCatalogModalOpen(true);
                  }}
                  className="bg-tmmc-dark hover:bg-tmmc-dark/90 text-white font-extrabold text-xs h-9 px-4 gap-1.5 shadow-sm rounded-none"
                >
                  <Plus className="w-4 h-4" /> Thêm Mặt Hàng
                </Button>

                <Button
                  onClick={() => setIsImportModalOpen(true)}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs h-9 px-3.5 gap-1.5 shadow-sm rounded-none"
                >
                  <FileSpreadsheet className="w-4 h-4" /> Import Mặt Hàng
                </Button>

                <Button
                  onClick={handleExportCatalogExcel}
                  variant="outline"
                  className="text-xs font-extrabold h-9 px-3 gap-1.5 border-zinc-300 hover:bg-zinc-50 bg-white text-zinc-700 rounded-none shadow-xs"
                >
                  <Download className="w-3.5 h-3.5 text-zinc-600" /> Xuất Excel
                </Button>
              </div>
            </div>
          </div>

          {/* VIEW MODE 1: CÂY KHO HÀNG (KHO => NHÓM HÀNG => MẶT HÀNG) */}
          {catalogViewMode === 'warehouse-tree' ? (
            <div className="space-y-3">
              {/* MASTER WAREHOUSE TREE BANNER */}
              <div className="bg-tmmc-dark text-white p-3 font-black text-xs uppercase flex flex-wrap items-center justify-between gap-2 shadow-xs border-l-4 border-amber-400">
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-amber-400" />
                  <span>HỆ THỐNG CÂY KHO HÀNG NPP (TỔNG {Object.keys(groupedCatalogByWarehouse).length} KHO &bull; {filteredCatalogItems.length} MẶT HÀNG)</span>
                </div>
                <div className="flex items-center gap-2 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => {
                      const allExp = Object.keys(groupedCatalogByWarehouse).every(w => expandedWarehouses[w] !== false);
                      const next: Record<string, boolean> = {};
                      Object.keys(groupedCatalogByWarehouse).forEach(w => next[w] = !allExp);
                      setExpandedWarehouses(next);
                    }}
                    className="bg-white/20 hover:bg-white/30 text-white px-2.5 py-0.5 rounded-none transition-colors cursor-pointer"
                  >
                    {Object.keys(groupedCatalogByWarehouse).every(w => expandedWarehouses[w] !== false) ? 'Thu gọn tất cả Kho' : 'Mở rộng tất cả Kho'}
                  </button>
                </div>
              </div>

              {Object.keys(groupedCatalogByWarehouse).length === 0 ? (
                <div className="bg-white border border-zinc-200 p-8 text-center space-y-2">
                  <Package className="w-8 h-8 text-zinc-300 mx-auto" />
                  <p className="text-xs font-bold text-zinc-500">
                    Không tìm thấy mặt hàng nào thuộc kho hàng phù hợp với điều kiện lọc.
                  </p>
                </div>
              ) : (
                (Object.entries(groupedCatalogByWarehouse) as [string, Record<string, NPPCatalogItem[]>][]).map(([whName, categoryGroup], idx) => {
                  const isWhExpanded = expandedWarehouses[whName] !== false;
                  const totalWhItems = Object.values(categoryGroup).reduce((acc, arr) => acc + arr.length, 0);
                  const categoryCount = Object.keys(categoryGroup).length;

                  return (
                    <div key={`${whName}-${idx}`} className="bg-white border border-zinc-300 shadow-xs rounded-none">
                      {/* WAREHOUSE HEADER (LEVEL 1) */}
                      <div
                        onClick={() => setExpandedWarehouses(p => ({ ...p, [whName]: !isWhExpanded }))}
                        className="flex flex-col sm:flex-row sm:items-center justify-between p-3 bg-zinc-800 text-white hover:bg-zinc-700 cursor-pointer transition-colors select-none gap-2"
                      >
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <Boxes className="w-4 h-4 text-amber-400 shrink-0" />
                          <span className="font-black text-xs uppercase tracking-wider text-amber-300">
                            KHO HÀNG: {whName}
                          </span>
                          <span className="text-[10px] font-extrabold px-2 py-0.5 bg-zinc-900 text-zinc-200 rounded-none border border-zinc-700">
                            {totalWhItems} mặt hàng
                          </span>
                          <span className="text-[10px] font-extrabold px-2 py-0.5 bg-zinc-900 text-amber-400 rounded-none border border-zinc-700">
                            {categoryCount} nhóm hàng
                          </span>
                        </div>

                        <div className="flex items-center gap-2 self-end sm:self-center">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingCatalogItem(null);
                              setCatalogFormData({
                                category: uniqueCategories[0] || 'SYRUP',
                                code: '',
                                name: '',
                                unit: 'Chai',
                                defaultWarehouse: whName,
                                defaultLoc: whName,
                                minStockThreshold: 10,
                                expiryDate: ''
                              });
                              setIsCatalogModalOpen(true);
                            }}
                            className="px-2 py-1 bg-amber-500 hover:bg-amber-600 text-zinc-950 font-black text-[10px] uppercase flex items-center gap-1 cursor-pointer"
                            title={`Thêm mặt hàng mới trực tiếp vào ${whName}`}
                          >
                            <Plus className="w-3 h-3" /> Thêm Hàng Vào {whName}
                          </button>

                          <div className="flex items-center gap-1 text-[10px] font-bold text-zinc-300">
                            <span>{isWhExpanded ? 'Thu gọn' : 'Mở rộng'}</span>
                            {isWhExpanded ? <ChevronDown className="w-4 h-4 text-zinc-300" /> : <ChevronRight className="w-4 h-4 text-zinc-300" />}
                          </div>
                        </div>
                      </div>

                      {/* CATEGORY & ITEMS UNDER THIS WAREHOUSE (LEVEL 2 & LEVEL 3) */}
                      {isWhExpanded && (
                        <div className="p-3 space-y-3 bg-zinc-50/50">
                          {(Object.entries(categoryGroup) as [string, NPPCatalogItem[]][]).map(([categoryName, items], idx) => {
                            const catKey = `${whName}-${categoryName}`;
                            const isCatExpanded = expandedWarehouseCategories[catKey] !== false;

                            return (
                              <div key={`${catKey}-${idx}`} className="bg-white border border-zinc-200 shadow-2xs ml-0 sm:ml-3 border-l-4 border-l-amber-500">
                                {/* CATEGORY HEADER LEVEL 2 */}
                                <div
                                  onClick={() => setExpandedWarehouseCategories(p => ({ ...p, [catKey]: !isCatExpanded }))}
                                  className="flex items-center justify-between p-2.5 bg-zinc-100 hover:bg-zinc-200/80 cursor-pointer border-b border-zinc-200 transition-colors select-none"
                                >
                                  <div className="flex items-center gap-2">
                                    {isCatExpanded ? (
                                      <FolderOpen className="w-4 h-4 text-amber-500 shrink-0" />
                                    ) : (
                                      <Folder className="w-4 h-4 text-amber-500 shrink-0" />
                                    )}
                                    <span className="font-extrabold text-xs text-zinc-800 uppercase tracking-wide">
                                      Nhóm hàng: {categoryName}
                                    </span>
                                    <span className="text-[10px] font-bold px-1.5 py-0.5 bg-white text-zinc-700 border border-zinc-300">
                                      {items.length} mặt hàng
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-1 text-[10px] text-zinc-500 font-bold">
                                    <span>{isCatExpanded ? 'Thu gọn' : 'Mở rộng'}</span>
                                    {isCatExpanded ? <ChevronDown className="w-3.5 h-3.5 text-zinc-500" /> : <ChevronRight className="w-3.5 h-3.5 text-zinc-500" />}
                                  </div>
                                </div>

                                {/* ITEMS LEVEL 3 */}
                                {isCatExpanded && (
                                  <div className="p-2 divide-y divide-zinc-100 space-y-1">
                                    {items.map((item, idx) => (
                                      <div
                                        key={`${item.id || item.code || 'item'}-${idx}`}
                                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2 hover:bg-amber-50/40 transition-colors border border-transparent hover:border-amber-200"
                                      >
                                        <div className="flex items-start gap-2.5">
                                          <span className="text-[10px] font-mono font-bold text-zinc-400 mt-1 shrink-0">
                                            #{idx + 1}
                                          </span>
                                          <div>
                                            <div className="flex items-center gap-2 flex-wrap">
                                              <span className="px-1.5 py-0.5 bg-tmmc-dark text-white font-mono font-black text-[11px]">
                                                {item.code}
                                              </span>
                                              <span className="font-extrabold text-xs text-zinc-900">
                                                {item.name}
                                              </span>
                                              <span className="px-1.5 py-0.5 bg-zinc-100 border border-zinc-300 text-zinc-700 font-bold text-[10px]">
                                                ĐVT: {item.unit}
                                              </span>
                                              {item.expiryDate ? (
                                                (() => {
                                                  const expInfo = getExpiryStatusInfo(item.expiryDate, true, 30);
                                                  const isExpiring30 = expInfo.status === 'expired' || expInfo.status === 'critical';
                                                  return (
                                                    <span className={cn(
                                                      "px-1.5 py-0.5 text-[10px] font-black rounded-none flex items-center gap-1",
                                                      isExpiring30 ? "bg-rose-600 text-white animate-pulse" : "bg-zinc-100 text-zinc-700 border border-zinc-300"
                                                    )}>
                                                      {isExpiring30 ? <ShieldAlert className="w-3 h-3 text-white" /> : null}
                                                      HSD: {item.expiryDate} {isExpiring30 && `(${expInfo.detailLabel})`}
                                                    </span>
                                                  );
                                                })()
                                              ) : null}
                                            </div>

                                            <div className="flex items-center gap-3 text-[11px] text-zinc-500 mt-1">
                                              <span>Kho: <strong className="text-amber-700 font-extrabold">{item.defaultWarehouse || whName}</strong></span>
                                              <span>Vị trí: <strong className="text-zinc-800 font-bold">{item.defaultLoc || 'Kho A'}</strong></span>
                                            </div>
                                          </div>
                                        </div>

                                        <div className="flex items-center gap-1 shrink-0 self-end sm:self-center">
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setInboundRows(prev => [
                                                ...prev,
                                                {
                                                  id: `ir-${Date.now()}`,
                                                  productName: item.name,
                                                  code: item.code,
                                                  warehouse: item.defaultWarehouse || whName,
                                                  location: item.defaultLoc || 'Kho A',
                                                  quantity: 1,
                                                  batchCode: format(new Date(), 'yyMMdd'),
                                                  importDate: format(new Date(), "yyyy-MM-dd'T'HH:mm:ss"),
                                                  expiryDate: '',
                                                  noExpiry: true,
                                                  notes: ''
                                                }
                                              ]);
                                              setActiveSubTab('inbound');
                                            }}
                                            className="px-2 py-1 bg-tmmc-dark hover:bg-tmmc-dark/90 text-white text-[10px] font-bold cursor-pointer flex items-center gap-1"
                                            title="Thêm vào phiếu nhập kho"
                                          >
                                            <Plus className="w-3 h-3" /> Nhập Kho
                                          </button>

                                          <button
                                            type="button"
                                            onClick={() => {
                                              setEditingCatalogItem(item);
                                              setCatalogFormData({
                                                category: item.category,
                                                code: item.code,
                                                name: item.name,
                                                unit: item.unit,
                                                defaultWarehouse: item.defaultWarehouse || whName,
                                                defaultLoc: item.defaultLoc || 'Kho A',
                                                minStockThreshold: item.minStockThreshold !== undefined ? Number(item.minStockThreshold) : 10,
                                                expiryDate: item.expiryDate || ''
                                              });
                                              setIsCatalogModalOpen(true);
                                            }}
                                            className="p-1 text-blue-600 hover:bg-blue-50 border border-blue-200 cursor-pointer"
                                            title="Sửa mặt hàng"
                                          >
                                            <Edit2 className="w-3.5 h-3.5" />
                                          </button>

                                          <button
                                            type="button"
                                            onClick={() => handleDeleteCatalogItem(item)}
                                            className="p-1 text-rose-600 hover:bg-rose-50 border border-rose-200 cursor-pointer"
                                            title="Xóa mặt hàng"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          ) : catalogViewMode === 'category-tree' ? (
            /* VIEW MODE 2: CÂY NHÓM HÀNG (NHÓM HÀNG => MÃ HÀNG => MẶT HÀNG) */
            <div className="space-y-3">
              {Object.keys(groupedCatalog).length === 0 ? (
                <div className="bg-white border border-zinc-200 p-8 text-center space-y-2">
                  <Package className="w-8 h-8 text-zinc-300 mx-auto" />
                  <p className="text-xs font-bold text-zinc-500">
                    Không tìm thấy mặt hàng nào phù hợp với bộ lọc tìm kiếm.
                  </p>
                </div>
              ) : (
                (Object.entries(groupedCatalog) as [string, NPPCatalogItem[]][]).map(([categoryName, items], idx) => {
                  const isExpanded = expandedCatalogCategories[categoryName] !== false;
                  return (
                    <div key={`${categoryName}-${idx}`} className="bg-white border border-zinc-300 shadow-xs rounded-none">
                      {/* CATEGORY HEADER LEVEL 1 */}
                      <div
                        onClick={() => setExpandedCatalogCategories(p => ({ ...p, [categoryName]: !isExpanded }))}
                        className="flex items-center justify-between p-3 bg-zinc-100 hover:bg-zinc-200/80 cursor-pointer border-b border-zinc-200 transition-colors select-none"
                      >
                        <div className="flex items-center gap-2">
                          {isExpanded ? (
                            <FolderOpen className="w-4 h-4 text-amber-500 shrink-0" />
                          ) : (
                            <Folder className="w-4 h-4 text-amber-500 shrink-0" />
                          )}
                          <span className="font-black text-xs text-tmmc-dark uppercase tracking-wide">
                            Nhóm Hàng: {categoryName}
                          </span>
                          <span className="text-[10px] font-extrabold px-2 py-0.5 bg-zinc-200 text-zinc-700 rounded-none border border-zinc-300">
                            {items.length} mặt hàng
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              const idx = categories.indexOf(categoryName);
                              if (idx !== -1) {
                                setEditingCategoryIdx(idx);
                                setEditingCategoryVal(categoryName);
                              }
                              setIsCategoryMgmtModalOpen(true);
                            }}
                            className="p-1 text-blue-600 hover:bg-blue-100 border border-blue-200 cursor-pointer rounded-none"
                            title="Sửa tên nhóm hàng"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteCategory(categoryName);
                            }}
                            className="p-1 text-rose-600 hover:bg-rose-100 border border-rose-200 cursor-pointer rounded-none"
                            title="Xóa nhóm hàng này"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                          <span className="text-[10px] font-bold text-zinc-500 ml-1">
                            {isExpanded ? 'Thu gọn' : 'Mở rộng'}
                          </span>
                          {isExpanded ? <ChevronDown className="w-4 h-4 text-zinc-500" /> : <ChevronRight className="w-4 h-4 text-zinc-500" />}
                        </div>
                      </div>

                      {/* ITEMS UNDER THIS CATEGORY (LEVEL 2: MÃ HÀNG => LEVEL 3: MẶT HÀNG) */}
                      {isExpanded && (
                        <div className="p-3 divide-y divide-zinc-100 space-y-1">
                          {items.map((item, idx) => (
                            <div
                              key={`${item.id || item.code || 'item'}-${idx}`}
                              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2 hover:bg-amber-50/40 transition-colors border border-transparent hover:border-amber-200"
                            >
                              <div className="flex items-start gap-2.5">
                                <span className="text-[10px] font-mono font-bold text-zinc-400 mt-1 shrink-0">
                                  #{idx + 1}
                                </span>
                                <div>
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="px-1.5 py-0.5 bg-tmmc-dark text-white font-mono font-black text-[11px]">
                                      {item.code}
                                    </span>
                                    <span className="font-extrabold text-xs text-zinc-900">
                                      {item.name}
                                    </span>
                                    <span className="px-1.5 py-0.5 bg-zinc-100 border border-zinc-300 text-zinc-700 font-bold text-[10px]">
                                      ĐVT: {item.unit}
                                    </span>
                                    {item.expiryDate ? (
                                      (() => {
                                        const expInfo = getExpiryStatusInfo(item.expiryDate, true, 30);
                                        const isExpiring30 = expInfo.status === 'expired' || expInfo.status === 'critical';
                                        return (
                                          <span className={cn(
                                            "px-1.5 py-0.5 text-[10px] font-black rounded-none flex items-center gap-1",
                                            isExpiring30 ? "bg-rose-600 text-white animate-pulse" : "bg-zinc-100 text-zinc-700 border border-zinc-300"
                                          )}>
                                            {isExpiring30 ? <ShieldAlert className="w-3 h-3 text-white" /> : null}
                                            HSD: {item.expiryDate} {isExpiring30 && `(${expInfo.detailLabel})`}
                                          </span>
                                        );
                                      })()
                                    ) : null}
                                  </div>

                                  <div className="flex items-center gap-3 text-[11px] text-zinc-500 mt-1">
                                    <span>Kho mặc định: <strong className="text-zinc-800">{item.defaultWarehouse || 'Kho A'}</strong></span>
                                    <span>Vị trí: <strong className="text-zinc-800">{item.defaultLoc || 'Kho A'}</strong></span>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-1 shrink-0 self-end sm:self-center">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setInboundRows(prev => [
                                      ...prev,
                                      {
                                        id: `ir-${Date.now()}`,
                                        productName: item.name,
                                        code: item.code,
                                        warehouse: item.defaultWarehouse || 'Kho A',
                                        location: item.defaultLoc || 'Kho A',
                                        quantity: 1,
                                        batchCode: format(new Date(), 'yyMMdd'),
                                        importDate: format(new Date(), "yyyy-MM-dd'T'HH:mm:ss"),
                                        expiryDate: '',
                                        noExpiry: true,
                                        notes: ''
                                      }
                                    ]);
                                    setActiveSubTab('inbound');
                                  }}
                                  className="px-2 py-1 bg-tmmc-dark hover:bg-tmmc-dark/90 text-white text-[10px] font-bold cursor-pointer flex items-center gap-1"
                                  title="Thêm vào phiếu nhập kho"
                                >
                                  <Plus className="w-3 h-3" /> Nhập Kho
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleOpenAuditLogForItem(item)}
                                  className="p-1 text-sky-700 hover:bg-sky-50 border border-sky-300 cursor-pointer flex items-center gap-1 font-bold text-[10px]"
                                  title="Xem Nhật ký biến động kho (Audit Log)"
                                >
                                  <History className="w-3.5 h-3.5 text-sky-600" /> Log
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingCatalogItem(item);
                                    setCatalogFormData({
                                      category: item.category,
                                      code: item.code,
                                      name: item.name,
                                      unit: item.unit,
                                      defaultWarehouse: item.defaultWarehouse || 'Kho A',
                                      defaultLoc: item.defaultLoc || 'Kho A',
                                      minStockThreshold: item.minStockThreshold !== undefined ? Number(item.minStockThreshold) : 10,
                                      expiryDate: item.expiryDate || ''
                                    });
                                    setIsCatalogModalOpen(true);
                                  }}
                                  className="p-1 text-blue-600 hover:bg-blue-50 border border-blue-200 cursor-pointer"
                                  title="Sửa mặt hàng"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    handleDeleteCatalogItem(item);
                                  }}
                                  className="p-1 text-rose-600 hover:bg-rose-50 border border-rose-200 cursor-pointer"
                                  title="Xóa mặt hàng"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            /* VIEW MODE 2: FULL DATA TABLE */
            <div className="bg-white border border-zinc-300 shadow-xs overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-zinc-100 text-zinc-700 text-[11px] font-black uppercase border-b border-zinc-300">
                    <th className="p-2.5 w-12 text-center border-r border-zinc-200">STT</th>
                    <th className="p-2.5 border-r border-zinc-200">Nhóm Hàng</th>
                    <th className="p-2.5 w-24 border-r border-zinc-200">Mã Hàng</th>
                    <th className="p-2.5 border-r border-zinc-200">Tên Mặt Hàng</th>
                    <th className="p-2.5 w-20 border-r border-zinc-200">Đơn Vị</th>
                    <th className="p-2.5 w-32 border-r border-zinc-200 text-center">Định Mức Tồn Tối Thiểu</th>
                    <th className="p-2.5 w-36 border-r border-zinc-200 text-center">Tồn Thực Tế & Cảnh Báo</th>
                    <th className="p-2.5 w-44 border-r border-zinc-200 text-center">Hạn Sử Dụng (HSD)</th>
                    <th className="p-2.5 border-r border-zinc-200">Kho & Vị Trí Mặc Định</th>
                    <th className="p-2.5 w-24 text-center">Thao Tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 text-xs font-medium">
                  {filteredCatalogItems.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="p-6 text-center text-zinc-400 font-bold">
                        Chưa có dữ liệu danh mục hàng hóa.
                      </td>
                    </tr>
                  ) : (
                    filteredCatalogItems.map((item, idx) => {
                      const threshold = item.minStockThreshold !== undefined ? Number(item.minStockThreshold) : 10;
                      const nameKey = (item.name || '').trim().toLowerCase();
                      const actualStock = itemStockMap[nameKey] ?? 0;
                      const isLowStock = actualStock < threshold;

                      const expInfo = getExpiryStatusInfo(item.expiryDate, true, 30);
                      const isExpiring30Days = expInfo.status === 'expired' || expInfo.status === 'critical';

                      return (
                        <tr key={`${item.id || item.code || 'item'}-${idx}`} className={cn("hover:bg-zinc-50", (isLowStock || isExpiring30Days) && "bg-rose-50/70")}>
                          <td className="p-2.5 text-center font-mono text-zinc-400 border-r border-zinc-200">{idx + 1}</td>
                          <td className="p-2.5 font-bold text-zinc-800 border-r border-zinc-200">{item.category}</td>
                          <td className="p-2.5 font-mono font-black text-tmmc-dark border-r border-zinc-200">{item.code}</td>
                          <td className="p-2.5 font-extrabold text-zinc-900 border-r border-zinc-200">{item.name}</td>
                          <td className="p-2.5 border-r border-zinc-200 font-bold">{item.unit}</td>
                          <td className="p-2.5 border-r border-zinc-200 text-center font-black text-amber-800 bg-amber-50/40">
                            ≤ {threshold} {item.unit}
                          </td>
                          <td className="p-2.5 border-r border-zinc-200 text-center">
                            {isLowStock ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-black text-rose-800 bg-rose-100 border border-rose-300 rounded-full animate-pulse">
                                <ShieldAlert className="w-3.5 h-3.5 text-rose-600" /> {actualStock} (Dưới định mức!)
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold text-emerald-800 bg-emerald-100 border border-emerald-300 rounded-full">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> {actualStock} (An toàn)
                              </span>
                            )}
                          </td>
                          <td className="p-2.5 border-r border-zinc-200 text-center font-mono">
                            {item.expiryDate ? (
                              <div className="flex flex-col items-center gap-1">
                                <span className="font-extrabold text-zinc-900">{item.expiryDate}</span>
                                {expInfo.status === 'expired' && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-black text-white bg-red-600 border border-red-700 rounded-full animate-pulse">
                                    <AlertTriangle className="w-3 h-3 text-white" /> ĐÃ HẾT HẠN ({expInfo.detailLabel})
                                  </span>
                                )}
                                {expInfo.status === 'critical' && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-black text-rose-900 bg-rose-100 border border-rose-300 rounded-full animate-bounce">
                                    <ShieldAlert className="w-3 h-3 text-rose-600" /> SẮP HẾT HẠN ({expInfo.detailLabel})
                                  </span>
                                )}
                                {expInfo.status === 'warning' && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 bg-amber-100 border border-amber-300 rounded-full">
                                    Cần chú ý ({expInfo.detailLabel})
                                  </span>
                                )}
                                {expInfo.status === 'safe' && (
                                  <span className="text-[10px] font-bold text-emerald-700">
                                    An toàn ({expInfo.detailLabel})
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-zinc-400 italic text-[11px]">Chưa cài HSD</span>
                            )}
                          </td>
                          <td className="p-2.5 border-r border-zinc-200 text-zinc-700">
                            {item.defaultWarehouse || 'Kho A'} - {item.defaultLoc || 'Kho A'}
                          </td>
                          <td className="p-2.5 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleOpenAuditLogForItem(item)}
                                className="p-1 text-sky-700 hover:bg-sky-50 border border-sky-300 cursor-pointer flex items-center gap-1 font-bold text-[10px]"
                                title="Xem Nhật ký biến động kho (Audit Log)"
                              >
                                <History className="w-3.5 h-3.5 text-sky-600" /> Log
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingCatalogItem(item);
                                  setCatalogFormData({
                                    category: item.category,
                                    code: item.code,
                                    name: item.name,
                                    unit: item.unit,
                                    defaultWarehouse: item.defaultWarehouse || 'Kho A',
                                    defaultLoc: item.defaultLoc || 'Kho A',
                                    minStockThreshold: item.minStockThreshold !== undefined ? Number(item.minStockThreshold) : 10,
                                    expiryDate: item.expiryDate || ''
                                  });
                                  setIsCatalogModalOpen(true);
                                }}
                                className="p-1 text-blue-600 hover:bg-blue-50 border border-blue-200 cursor-pointer"
                                title="Sửa"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteCatalogItem(item)}
                                className="p-1 text-rose-600 hover:bg-rose-50 border border-rose-200 cursor-pointer"
                                title="Xóa"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}



      {/* MODAL 1: THÊM / SỬA MẶT HÀNG */}
      {false && (
        <Modal
          isOpen={isCatalogModalOpen}
          onClose={() => setIsCatalogModalOpen(false)}
          title={editingCatalogItem ? "SỬA THÔNG TIN MẶT HÀNG" : "THÊM MẶT HÀNG MỚI VÀO DANH MỤC"}
          size="lg"
        >
          <div className="space-y-3 p-1">
            <div className="space-y-1">
              <label className="text-xs font-bold text-zinc-700">Nhóm Hàng (*)</label>
              <SearchableCombobox
                value={catalogFormData.category}
                onChange={val => setCatalogFormData(p => ({ ...p, category: val.toUpperCase() }))}
                options={allCategoryOptions}
                placeholder="Chọn hoặc nhập Nhóm Hàng..."
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-xs font-bold text-zinc-700">Mã Hàng (*)</label>
                <input
                  type="text"
                  placeholder="Ví dụ: C20, A180..."
                  value={catalogFormData.code}
                  onChange={e => setCatalogFormData(p => ({ ...p, code: e.target.value.toUpperCase() }))}
                  className="w-full bg-white border border-zinc-300 px-3 py-1.5 text-xs font-mono font-bold focus:outline-none focus:border-tmmc-dark rounded-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-zinc-700">Đơn Vị Tính</label>
                <input
                  type="text"
                  placeholder="Chai, Hộp, Kg, Thùng, Cái..."
                  value={catalogFormData.unit}
                  onChange={e => setCatalogFormData(p => ({ ...p, unit: e.target.value }))}
                  className="w-full bg-white border border-zinc-300 px-3 py-1.5 text-xs font-bold focus:outline-none focus:border-tmmc-dark rounded-none"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-zinc-700">Tên Mặt Hàng (*)</label>
              <SearchableCombobox
                value={catalogFormData.name}
                onChange={(val, opt) => {
                  setCatalogFormData(p => {
                    if (opt) {
                      return {
                        ...p,
                        name: opt.value,
                        code: p.code || opt.code || '',
                        category: p.category || opt.category || ''
                      };
                    }
                    return { ...p, name: val };
                  });
                }}
                options={allCatalogItemOptions
                  .filter(item => !catalogFormData.category || !item.category || item.category === catalogFormData.category)
                  .map(item => ({
                    label: `${item.name} ${item.code ? `[${item.code}]` : ''}`,
                    value: item.name,
                    code: item.code,
                    category: item.category
                  }))}
                placeholder="Gõ tìm kiếm hoặc tự nhập Tên Mặt Hàng..."
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-xs font-bold text-zinc-700">Kho Mặc Định</label>
                <SearchableCombobox
                  value={catalogFormData.defaultWarehouse}
                  onChange={val => setCatalogFormData(p => ({ ...p, defaultWarehouse: val }))}
                  options={warehouses.map(w => w.name)}
                  placeholder="Kho Mặc Định"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-zinc-700">Vị Trí Mặc Định</label>
                <input
                  type="text"
                  placeholder="Ví dụ: Syrup Room, Kệ A1..."
                  value={catalogFormData.defaultLoc}
                  onChange={e => setCatalogFormData(p => ({ ...p, defaultLoc: e.target.value }))}
                  className="w-full bg-white border border-zinc-300 px-3 py-1.5 text-xs font-bold focus:outline-none rounded-none"
                />
              </div>
            </div>

            <div className="space-y-1 bg-amber-50/70 border border-amber-200 p-2.5 rounded-none">
              <label className="text-xs font-extrabold text-amber-900 flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-amber-600" />
                Định Mức Tồn Kho Tối Thiểu (Ngưỡng Cảnh Báo Tự Động)
              </label>
              <input
                type="number"
                min="0"
                placeholder="Ví dụ: 10, 20, 50..."
                value={catalogFormData.minStockThreshold}
                onChange={e => setCatalogFormData(p => ({ ...p, minStockThreshold: Number(e.target.value) || 0 }))}
                className="w-full bg-white border border-amber-300 px-3 py-1.5 text-xs font-black text-amber-900 focus:outline-none focus:border-amber-600 rounded-none"
              />
              <p className="text-[10px] text-amber-800 font-medium">
                Khi tồn kho thực tế rơi xuống dưới ngưỡng này, hệ thống sẽ tự động gửi thông báo (AppNotification) cảnh báo cho quản lý.
              </p>
            </div>

            <div className="space-y-1 bg-rose-50/50 border border-rose-200 p-2.5 rounded-none">
              <label className="text-xs font-extrabold text-rose-900 flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-rose-600" />
                Hạn Sử Dụng Hàng Hóa (HSD)
              </label>
              <input
                type="date"
                value={catalogFormData.expiryDate}
                onChange={e => setCatalogFormData(p => ({ ...p, expiryDate: e.target.value }))}
                className="w-full bg-white border border-rose-300 px-3 py-1.5 text-xs font-extrabold text-rose-900 focus:outline-none focus:border-rose-600 rounded-none"
              />
              <p className="text-[10px] text-rose-700 font-medium">
                Nếu mặt hàng hết hạn hoặc sắp hết hạn trong vòng 30 ngày tới, hệ thống sẽ hiển thị badge cảnh báo màu đỏ khẩn cấp.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-200">
              <Button
                variant="outline"
                onClick={() => setIsCatalogModalOpen(false)}
                className="text-xs font-bold h-8"
              >
                Hủy
              </Button>

              <Button
                onClick={async () => {
                  if (!catalogFormData.code.trim() || !catalogFormData.name.trim()) {
                    alert('Vui lòng điền đầy đủ Mã Hàng và Tên Mặt Hàng.');
                    return;
                  }

                  const category = catalogFormData.category || 'TỔNG HỢP';
                  const code = catalogFormData.code.trim().toUpperCase();
                  const name = catalogFormData.name.trim();
                  const unit = catalogFormData.unit || 'Chai';
                  const warehouse = catalogFormData.defaultWarehouse;
                  const location = catalogFormData.defaultLoc;
                  const minStockThreshold = Number(catalogFormData.minStockThreshold) || 0;
                  const expiryDate = catalogFormData.expiryDate ? catalogFormData.expiryDate.trim() : '';

                  let finalId = editingCatalogItem ? editingCatalogItem.id : '';

                  if (!finalId) {
                    finalId = 'cat_' + Math.random().toString(36).substring(2, 15).toUpperCase();
                  }

                  const newItem: NPPCatalogItem = {
                    id: finalId,
                    category,
                    code,
                    name,
                    unit,
                    defaultWarehouse: warehouse,
                    defaultLoc: location,
                    minStockThreshold,
                    expiryDate
                  };

                  try {
                    // Save to npp_catalog_items
                    await setDoc(doc(db, 'npp_catalog_items', finalId), {
                      ...newItem,
                      createdAt: Date.now()
                    });

                    // Save to npp_products
                    await setDoc(doc(db, 'npp_products', finalId), {
                      category,
                      code,
                      name,
                      unit,
                      warehouse,
                      location,
                      defaultWarehouse: warehouse,
                      defaultLoc: location,
                      minStockThreshold,
                      expiryDate,
                      hasExpiry: !!expiryDate,
                      openingStock: 0,
                      currentStock: 0,
                      inboundTotal: 0,
                      outboundTotal: 0,
                      createdAt: Date.now()
                    });
                  } catch (e) {
                    console.error('Error saving catalog item to Firestore:', e);
                  }

                  if (newItem.category && newItem.category !== 'TỔNG HỢP') {
                    setCategories(prev => prev.includes(newItem.category) ? prev : [...prev, newItem.category]);
                  }

                  setCatalogItems(prev => {
                    if (editingCatalogItem) {
                      return prev.map(c => c.id === editingCatalogItem.id ? newItem : c);
                    }
                    return [newItem, ...prev];
                  });

                  setIsCatalogModalOpen(false);
                }}
                className="bg-tmmc-dark hover:bg-tmmc-dark/90 text-white font-extrabold text-xs h-8 px-4"
              >
                <Save className="w-3.5 h-3.5 mr-1" /> Lưu Mặt Hàng
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* MODAL 2: IMPORT DANH MỤC MẶT HÀNG (FILE EXCEL & COPY-PASTE) */}
      {false && (
        <Modal
          isOpen={isImportModalOpen}
          onClose={() => setIsImportModalOpen(false)}
          title="IMPORT DANH MỤC HÀNG HÓA TỪ FILE EXCEL / THƯ VIỆN DỮ LIỆU"
          size="2xl"
        >
          <div className="space-y-4 p-1 max-h-[80vh] overflow-y-auto">
            {/* ALERT BANNERS */}
            {importStatusMsg && (
              <div className={cn(
                "p-3 text-xs font-bold border flex items-center gap-2",
                importStatusMsg.type === 'success' ? "bg-emerald-50 border-emerald-300 text-emerald-800" :
                importStatusMsg.type === 'error' ? "bg-rose-50 border-rose-300 text-rose-800" :
                "bg-blue-50 border-blue-300 text-blue-800"
              )}>
                <Info className="w-4 h-4 shrink-0" />
                <span>{importStatusMsg.text}</span>
              </div>
            )}

            {/* TAB SELECTOR: EXCEL FILE VS COPY-PASTE */}
            <div className="flex items-center gap-2 border-b border-zinc-200 pb-2">
              <button
                type="button"
                onClick={() => setImportMode('excel')}
                className={cn(
                  "px-3 py-1.5 text-xs font-bold cursor-pointer transition-colors border-b-2 flex items-center gap-1.5",
                  importMode === 'excel' ? "border-tmmc-dark text-tmmc-dark font-extrabold" : "border-transparent text-zinc-500 hover:text-zinc-800"
                )}
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" /> Tải File Excel / CSV
              </button>

              <button
                type="button"
                onClick={() => setImportMode('paste')}
                className={cn(
                  "px-3 py-1.5 text-xs font-bold cursor-pointer transition-colors border-b-2 flex items-center gap-1.5",
                  importMode === 'paste' ? "border-tmmc-dark text-tmmc-dark font-extrabold" : "border-transparent text-zinc-500 hover:text-zinc-800"
                )}
              >
                <Copy className="w-4 h-4 text-blue-600" /> Copy - Paste Văn Bản Từ Excel
              </button>

              <button
                type="button"
                onClick={handleDownloadSampleTemplate}
                className="ml-auto text-xs font-bold text-tmmc-dark hover:underline flex items-center gap-1"
              >
                <Download className="w-3.5 h-3.5" /> Tải File Mẫu Excel
              </button>
            </div>

            {/* IMPORT MODE A: FILE UPLOAD */}
            {importMode === 'excel' ? (
              <div className="border-2 border-dashed border-zinc-300 p-6 text-center bg-zinc-50 hover:bg-zinc-100/80 transition-colors cursor-pointer relative">
                <input
                  type="file"
                  accept=".xlsx, .xls, .csv"
                  onChange={handleExcelFileUpload}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
                <Upload className="w-8 h-8 text-zinc-400 mx-auto mb-2" />
                <p className="text-xs font-black text-zinc-800">
                  Nhấp hoặc kéo thả file Excel (.xlsx, .xls, .csv) vào đây
                </p>
                <p className="text-[11px] text-zinc-600 mt-1">
                  Cấu trúc 4 cột dữ liệu chuẩn: <b className="text-tmmc-dark">[A] Nhóm hàng | [B] Mã hàng | [C] Mặt hàng | [D] Đơn vị tính</b>
                </p>
              </div>
            ) : (
              /* IMPORT MODE B: COPY PASTE TEXTAREA */
              <div className="space-y-1">
                <label className="text-xs font-bold text-zinc-700">
                  Dán dữ liệu được copy trực tiếp từ Excel hoặc Google Sheets (4 cột: Nhóm hàng | Mã hàng | Mặt hàng | Đơn vị tính):
                </label>
                <textarea
                  rows={6}
                  placeholder={`Mẫu ví dụ (Tab-separated từ Excel):\nSYRUP\tC20\tFRESHY SYRUP CHANH DÂY 710ML\tChai\nNGUYÊN LIỆU LÀM BÁNH\tA180\tTÚI GIẤY KRAFT NÂU 100/CÂY\tCái\nSINH TỐ - MỨT - SỐT\tB7\tVINAMILK SỮA ĐẶC NGÔI SAO 1KG284\tHộp\nBỘT PHA CHẾ\tBPC1\tXE ĐẠP BỘT TRỘN SẴN 25KG\tBao`}
                  value={importPasteText}
                  onChange={e => handleParsePastedText(e.target.value)}
                  className="w-full bg-white border border-zinc-300 p-2 text-xs font-mono focus:outline-none focus:border-tmmc-dark rounded-none"
                />
              </div>
            )}

            {/* DUPLICATE STRATEGY RADIO */}
            <div className="bg-amber-50 border border-amber-200 p-2.5 text-xs space-y-1.5">
              <span className="font-bold text-amber-900 block">Xử lý nếu Mã Hàng đã tồn tại trong danh mục:</span>
              <div className="flex items-center gap-4 text-zinc-800 font-medium">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="dupStrat"
                    checked={importDuplicateStrategy === 'update'}
                    onChange={() => setImportDuplicateStrategy('update')}
                  />
                  <span>Ghi đè / Cập nhật thông tin mới</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="dupStrat"
                    checked={importDuplicateStrategy === 'skip'}
                    onChange={() => setImportDuplicateStrategy('skip')}
                  />
                  <span>Bỏ qua (Giữ nguyên thông tin cũ)</span>
                </label>
              </div>
            </div>

            {/* PREVIEW PARSED TABLE */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase text-zinc-800">
                  XEM TRƯỚC DỮ LIỆU ĐỌC ĐƯỢC ({importParsedItems.length} mặt hàng)
                </span>
              </div>

              <div className="bg-white border border-zinc-300 max-h-48 overflow-y-auto text-xs">
                {importParsedItems.length === 0 ? (
                  <p className="p-4 text-center text-zinc-400 font-bold">
                    Chưa có dữ liệu. Vui lòng chọn file Excel hoặc dán văn bản ở trên.
                  </p>
                ) : (
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-zinc-100 text-[10px] font-black uppercase text-zinc-600 border-b border-zinc-300 sticky top-0">
                        <th className="p-1.5 border-r border-zinc-200">#</th>
                        <th className="p-1.5 border-r border-zinc-200">Nhóm Hàng</th>
                        <th className="p-1.5 border-r border-zinc-200">Mã Hàng</th>
                        <th className="p-1.5 border-r border-zinc-200">Tên Mặt Hàng</th>
                        <th className="p-1.5 border-r border-zinc-200">Đơn Vị</th>
                        <th className="p-1.5 border-r border-zinc-200">Kho</th>
                        <th className="p-1.5">Vị Trí</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 font-mono text-[11px]">
                      {importParsedItems.map((item, idx) => (
                        <tr key={idx} className="hover:bg-zinc-50">
                          <td className="p-1.5 text-center text-zinc-400 border-r border-zinc-200">{idx + 1}</td>
                          <td className="p-1.5 border-r border-zinc-200 font-sans font-bold">{item.category}</td>
                          <td className="p-1.5 border-r border-zinc-200 font-black text-tmmc-dark">{item.code}</td>
                          <td className="p-1.5 border-r border-zinc-200 font-sans font-bold text-zinc-800">{item.name}</td>
                          <td className="p-1.5 border-r border-zinc-200 font-sans">{item.unit}</td>
                          <td className="p-1.5 border-r border-zinc-200 font-sans">{item.defaultWarehouse}</td>
                          <td className="p-1.5 font-sans">{item.defaultLoc}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>

            {/* ACTION FOOTER */}
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-200">
              <Button
                variant="outline"
                onClick={() => setIsImportModalOpen(false)}
                className="text-xs font-bold h-8"
              >
                Hủy
              </Button>

              <Button
                onClick={handleConfirmImportCatalog}
                disabled={importParsedItems.length === 0}
                className="bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs h-8 px-4"
              >
                <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Xác Nhận Import ({importParsedItems.length})
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* EDIT TRANSACTION MODAL (TAB 3) */}
      {isEditTxModalOpen && editingTx && (
        <Modal
          isOpen={isEditTxModalOpen}
          onClose={() => setIsEditTxModalOpen(false)}
          title={`CHỈNH SỬA GIAO DỊCH [${editingTx.code}]`}
          size="lg"
        >
          <div className="space-y-4 text-xs font-sans">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-zinc-700 mb-1">Mã Giao Dịch</label>
                <input
                  type="text"
                  value={editingTx.code}
                  onChange={e => setEditingTx({ ...editingTx, code: e.target.value })}
                  className="w-full border border-zinc-300 p-2 font-mono font-bold bg-zinc-50"
                />
              </div>
              <div>
                <label className="block font-bold text-zinc-700 mb-1">Loại Giao Dịch</label>
                <select
                  value={editingTx.type}
                  onChange={e => setEditingTx({ ...editingTx, type: e.target.value as any })}
                  className="w-full border border-zinc-300 p-2 font-bold bg-white cursor-pointer"
                >
                  <option value="inbound">Nhập Kho</option>
                  <option value="outbound">Xuất Kho</option>
                  <option value="return">Trả Hàng</option>
                  <option value="damaged">Hàng Lỗi</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-zinc-700 mb-1">Kho Hàng</label>
                <SearchableCombobox
                  value={editingTx.warehouse}
                  onChange={val => setEditingTx({ ...editingTx, warehouse: val })}
                  options={warehouses.map(w => w.name)}
                  placeholder="Chọn Kho Hàng..."
                  inputClassName="p-2 font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-zinc-700 mb-1">Vị Trí Kho</label>
                <SearchableCombobox
                  value={editingTx.location}
                  onChange={val => setEditingTx({ ...editingTx, location: val })}
                  options={locations.map(loc => loc.name)}
                  placeholder="Chọn Vị Trí Kho..."
                  inputClassName="p-2 font-bold"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-zinc-700 mb-1">Mã &amp; Tên Mặt Hàng (*)</label>
              <SearchableCombobox
                value={editingTx.itemCodeName}
                onChange={(val, opt) => {
                  setEditingTx({
                    ...editingTx,
                    itemCodeName: opt ? opt.value : val,
                    unit: (opt && opt.unit) || editingTx.unit || 'Chai'
                  });
                }}
                options={allCatalogItemOptions.map(item => ({
                  label: `${item.name} ${item.code ? `[${item.code}]` : ''}`,
                  value: item.name,
                  code: item.code,
                  category: item.category,
                  unit: item.unit
                }))}
                placeholder="Gõ hoặc chọn Mã & Tên Mặt Hàng..."
                inputClassName="p-2 font-extrabold text-zinc-900 border-amber-400"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block font-bold text-zinc-700 mb-1">Số Lượng</label>
                <input
                  type="number"
                  value={editingTx.quantity}
                  onChange={e => setEditingTx({ ...editingTx, quantity: Number(e.target.value) })}
                  className="w-full border border-zinc-300 p-2 font-bold text-tmmc-dark"
                />
              </div>
              <div>
                <label className="block font-bold text-zinc-700 mb-1">Đơn Vị Tính</label>
                <input
                  type="text"
                  value={editingTx.unit}
                  onChange={e => setEditingTx({ ...editingTx, unit: e.target.value })}
                  className="w-full border border-zinc-300 p-2 font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-zinc-700 mb-1">Mã Lô (Chọn hoặc Gõ)</label>
                <SearchableCombobox
                  value={editingTx.batchCode || ''}
                  onChange={(val, opt) => {
                    setEditingTx(prev => ({
                      ...prev,
                      batchCode: val,
                      expiryDate: (opt && opt.expiryDate) ? opt.expiryDate : prev.expiryDate
                    }));
                  }}
                  options={getAvailableBatches(editingTx.itemName || editingTx.itemCode || editingTx.itemCodeName, editingTx.warehouse).map(b => ({
                    label: b.label,
                    value: b.batchCode,
                    expiryDate: b.expiryDate
                  }))}
                  placeholder="Mã lô..."
                  allowCustom={true}
                  inputClassName="p-2 font-mono font-bold text-zinc-900 border-zinc-300"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-zinc-700 mb-1">Hạn Sử Dụng (HSD)</label>
                <input
                  type="date"
                  value={editingTx.expiryDate || ''}
                  onChange={e => setEditingTx({ ...editingTx, expiryDate: e.target.value })}
                  className="w-full border border-zinc-300 p-2"
                />
              </div>
              <div>
                <label className="block font-bold text-zinc-700 mb-1">Ngày Giờ Giao Dịch</label>
                <input
                  type="text"
                  value={editingTx.timestamp}
                  onChange={e => setEditingTx({ ...editingTx, timestamp: e.target.value })}
                  className="w-full border border-zinc-300 p-2 font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-zinc-700 mb-1">Lý Do Giao Dịch</label>
              <input
                type="text"
                value={editingTx.reason || ''}
                onChange={e => setEditingTx({ ...editingTx, reason: e.target.value })}
                className="w-full border border-zinc-300 p-2 font-medium"
              />
            </div>

            <div>
              <label className="block font-bold text-zinc-700 mb-1">Ghi Chú</label>
              <textarea
                rows={2}
                value={editingTx.notes || ''}
                onChange={e => setEditingTx({ ...editingTx, notes: e.target.value })}
                className="w-full border border-zinc-300 p-2"
              />
            </div>

            <div>
              <label className="block font-bold text-zinc-700 mb-1">Chứng Từ Đính Kèm (Hóa đơn / Phiếu xuất)</label>
              <div className="flex items-center gap-2">
                {editingTx.documentUrl ? (
                  <div className="flex items-center gap-2 bg-sky-50 border border-sky-300 px-3 py-1.5 text-xs font-bold text-sky-900">
                    <FileCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="truncate max-w-[220px]">{editingTx.documentName || 'Chứng từ đính kèm'}</span>
                    <button
                      type="button"
                      onClick={() => setViewingDoc({ url: editingTx.documentUrl!, name: editingTx.documentName || 'Chứng từ', code: editingTx.code })}
                      className="text-sky-600 hover:text-sky-800 p-1 cursor-pointer"
                      title="Xem chứng từ"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingTx({ ...editingTx, documentUrl: '', documentName: '' })}
                      className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer"
                      title="Xóa chứng từ"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <label className="cursor-pointer inline-flex items-center gap-1.5 bg-zinc-100 hover:bg-zinc-200 border border-zinc-300 text-zinc-800 font-bold text-xs px-3 py-1.5 transition-colors">
                    <Upload className="w-3.5 h-3.5" />
                    <span>+ Tải lên chứng từ mới</span>
                    <input
                      type="file"
                      accept="image/*,.pdf,.doc,.docx"
                      onChange={(e) => handleFileUpload(e, (data) => setEditingTx({ ...editingTx, documentUrl: data.url, documentName: data.name }))}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
            </div>

            <div>
              <label className="block font-bold text-amber-900 mb-1">Ảnh Minh Chứng Thực Tế Khi Xuất Kho</label>
              <div className="flex items-center gap-2">
                {editingTx.proofImageUrl ? (
                  <div className="flex items-center gap-2 bg-amber-50 border border-amber-300 px-3 py-1.5 text-xs font-bold text-amber-900">
                    <Camera className="w-4 h-4 text-amber-600 shrink-0" />
                    <span className="truncate max-w-[220px]">{editingTx.proofImageName || 'Ảnh minh chứng'}</span>
                    <button
                      type="button"
                      onClick={() => setViewingDoc({ url: editingTx.proofImageUrl!, name: editingTx.proofImageName || 'Ảnh minh chứng', code: editingTx.code })}
                      className="text-amber-600 hover:text-amber-800 p-1 cursor-pointer"
                      title="Xem ảnh minh chứng"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingTx({ ...editingTx, proofImageUrl: '', proofImageName: '' })}
                      className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer"
                      title="Xóa minh chứng"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <label className="cursor-pointer inline-flex items-center gap-1.5 bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 font-bold text-xs px-3 py-1.5 transition-colors">
                    <Camera className="w-3.5 h-3.5 text-amber-700" />
                    <span>+ Tải lên ảnh minh chứng xuất</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={(e) => handleFileUpload(e, (data) => setEditingTx({ ...editingTx, proofImageUrl: data.url, proofImageName: data.name }))}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-200">
              <Button
                variant="outline"
                onClick={() => setIsEditTxModalOpen(false)}
                className="text-xs font-bold h-8"
              >
                Hủy
              </Button>
              <Button
                onClick={handleSaveEditedTx}
                className="bg-tmmc-dark hover:bg-tmmc-dark/90 text-white font-extrabold text-xs h-8 px-4"
              >
                <Save className="w-3.5 h-3.5 mr-1" /> Lưu Thay Đổi
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* CATEGORY MANAGEMENT MODAL */}
      {isCategoryMgmtModalOpen && (
        <Modal
          isOpen={isCategoryMgmtModalOpen}
          onClose={() => setIsCategoryMgmtModalOpen(false)}
          title="QUẢN LÝ DANH MỤC NHÓM HÀNG"
          size="lg"
        >
          <div className="space-y-4 text-xs font-sans">
            <div className="bg-zinc-100 border border-zinc-200 p-2.5 text-zinc-800 text-[11px] font-medium flex items-center gap-2">
              <Folder className="w-4 h-4 text-amber-500 shrink-0" />
              <span>Quản lý các nhóm hàng sản phẩm trong toàn hệ thống NPP. Thay đổi tên nhóm hàng sẽ tự động cập nhật tất cả mặt hàng thuộc nhóm đó.</span>
            </div>

            {/* ADD NEW CATEGORY INPUT */}
            <div className="flex items-center gap-2 bg-zinc-50 border border-zinc-200 p-2">
              <input
                type="text"
                list="npp-category-datalist"
                placeholder="Chọn nhóm hàng mẫu hoặc nhập nhóm hàng mới..."
                value={newCategoryName}
                onChange={e => setNewCategoryName(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') handleAddCategory(newCategoryName);
                }}
                className="flex-1 bg-white border border-zinc-300 p-2 text-xs font-bold focus:outline-none focus:border-tmmc-dark"
              />
              <Button
                onClick={() => handleAddCategory(newCategoryName)}
                className="bg-tmmc-dark hover:bg-tmmc-dark/90 text-white font-extrabold text-xs h-9 px-4 shrink-0"
              >
                <Plus className="w-4 h-4 mr-1" /> Thêm Nhóm
              </Button>
            </div>

            {/* LIST OF CATEGORIES */}
            <div className="border border-zinc-200 max-h-80 overflow-y-auto divide-y divide-zinc-200">
              {uniqueCategories.map((catName, idx) => {
                const isEditing = editingCategoryIdx === idx;

                return (
                  <div key={`${catName}-${idx}`} className="p-2.5 hover:bg-zinc-50 flex items-center justify-between gap-3 transition-colors">
                    {isEditing ? (
                      <div className="flex items-center gap-2 w-full">
                        <input
                          type="text"
                          value={editingCategoryVal}
                          onChange={e => setEditingCategoryVal(e.target.value)}
                          className="flex-1 bg-white border border-zinc-300 p-1.5 text-xs font-bold focus:outline-none"
                          autoFocus
                        />
                        <button
                          onClick={() => handleRenameCategory(catName, editingCategoryVal)}
                          className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs cursor-pointer flex items-center gap-1"
                          title="Lưu"
                        >
                          <Check className="w-3.5 h-3.5" /> Lưu
                        </button>
                        <button
                          onClick={() => setEditingCategoryIdx(null)}
                          className="px-2.5 py-1 bg-zinc-200 hover:bg-zinc-300 text-zinc-700 font-bold text-xs cursor-pointer"
                          title="Hủy"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-2 truncate">
                          <Folder className="w-4 h-4 text-amber-500 shrink-0" />
                          <span className="font-extrabold text-xs text-zinc-900 truncate">{catName}</span>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() => {
                              setEditingCategoryIdx(idx);
                              setEditingCategoryVal(catName);
                            }}
                            className="p-1.5 text-blue-600 hover:bg-blue-50 border border-blue-200 cursor-pointer font-bold flex items-center gap-1 text-[11px]"
                            title="Sửa tên nhóm hàng này"
                          >
                            <Edit2 className="w-3.5 h-3.5" /> Sửa
                          </button>
                          <button
                            onClick={() => handleDeleteCategory(catName)}
                            className="p-1.5 text-rose-600 hover:bg-rose-50 border border-rose-200 cursor-pointer font-bold flex items-center gap-1 text-[11px]"
                            title="Xóa nhóm hàng này"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Xóa
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
              {uniqueCategories.length === 0 && (
                <div className="p-6 text-center text-zinc-400 font-medium italic">
                  Chưa có nhóm hàng nào. Hãy thêm nhóm hàng mới ở trên.
                </div>
              )}
            </div>

            <div className="flex items-center justify-end pt-2 border-t border-zinc-200">
              <Button
                onClick={() => setIsCategoryMgmtModalOpen(false)}
                className="bg-tmmc-dark hover:bg-tmmc-dark/90 text-white font-extrabold text-xs h-8 px-4"
              >
                Đóng
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* REUSABLE CONFIRMATION MODAL */}
      {confirmConfig.isOpen && (
        <Modal
          isOpen={confirmConfig.isOpen}
          onClose={() => setConfirmConfig(prev => ({ ...prev, isOpen: false }))}
          title={confirmConfig.title || 'XÁC NHẬN THAO TÁC'}
        >
          <div className="space-y-4 p-1">
            <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 p-3 text-amber-900">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="text-xs font-bold leading-relaxed whitespace-pre-line">
                {confirmConfig.message}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-200">
              <Button
                type="button"
                onClick={() => setConfirmConfig(prev => ({ ...prev, isOpen: false }))}
                className="bg-zinc-200 hover:bg-zinc-300 text-zinc-800 font-bold text-xs h-8 px-3"
              >
                Hủy Bỏ
              </Button>
              <Button
                type="button"
                onClick={async () => {
                  const action = confirmConfig.onConfirm;
                  setConfirmConfig(prev => ({ ...prev, isOpen: false }));
                  if (action) await action();
                }}
                className="bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs h-8 px-4 gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" /> Đồng Ý Thực Hiện
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* MODAL: AUDIT LOG TỪNG MẶT HÀNG */}
      {isAuditLogModalOpen && auditLogModalItem && (
        <Modal
          isOpen={isAuditLogModalOpen}
          onClose={() => setIsAuditLogModalOpen(false)}
          title={`NHẬT KÝ BIẾN ĐỘNG KHO (AUDIT LOG): ${auditLogModalItem.name}`}
          size="2xl"
        >
          <div className="space-y-4 p-1">
            {/* ITEM QUICK SUMMARY BANNER */}
            <div className="bg-zinc-900 text-white p-5 rounded-none flex flex-wrap items-center justify-between gap-4 border-l-4 border-sky-500 shadow-md">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-black text-amber-400">[{auditLogModalItem.code}]</span>
                  <h3 className="text-base font-extrabold text-white">{auditLogModalItem.name}</h3>
                </div>
                <div className="text-[11px] text-zinc-400 mt-1 flex flex-wrap items-center gap-4">
                  <span>Nhóm: <strong className="text-zinc-200">{auditLogModalItem.category}</strong></span>
                  <span>ĐVT: <strong className="text-zinc-200">{auditLogModalItem.unit}</strong></span>
                  <span>Kho mặc định: <strong className="text-zinc-200">{auditLogModalItem.defaultWarehouse || 'Kho A'}</strong></span>
                </div>
              </div>

              <div className="flex items-center gap-4 shrink-0">
                <div className="text-right bg-zinc-800 px-4 py-2 border border-zinc-700">
                  <div className="text-[9px] uppercase font-black text-zinc-400 tracking-wider">Tồn Hiện Tại</div>
                  <div className="text-lg font-black text-emerald-400 mt-0.5">{modalCurrentStockVal} {auditLogModalItem.unit}</div>
                </div>
                <Button
                  type="button"
                  onClick={() => handleExportAuditLogExcel(auditLogModalItem, modalAuditTrail)}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs h-10 px-4 gap-1.5 cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4" /> Export Excel
                </Button>
              </div>
            </div>

            {/* STATS STRIP */}
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="bg-sky-50/60 border border-sky-150 p-3.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-sky-800">Tổng Nhập Lũy Kế</div>
                <div className="text-lg font-black text-sky-700 mt-1">+{modalTotalInbound} {auditLogModalItem.unit}</div>
              </div>
              <div className="bg-rose-50/60 border border-rose-150 p-3.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-rose-800">Tổng Xuất Lũy Kế</div>
                <div className="text-lg font-black text-rose-700 mt-1 text-rose-600">-{modalTotalOutbound} {auditLogModalItem.unit}</div>
              </div>
              <div className="bg-zinc-50 border border-zinc-200/60 p-3.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-600">Số Lần Biến Động</div>
                <div className="text-lg font-black text-zinc-900 mt-1">{modalAuditTrail.length} Giao dịch</div>
              </div>
            </div>

            {/* MODAL FILTER BAR */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-zinc-50 p-2.5 border border-zinc-200 text-xs">
              <div className="flex flex-wrap items-center gap-2 flex-1">
                <select
                  value={auditFilterType}
                  onChange={e => setAuditFilterType(e.target.value)}
                  className="bg-white border border-zinc-200 font-bold px-2 py-1 text-xs focus:outline-none rounded-none cursor-pointer"
                >
                  <option value="all">Tất cả loại phiếu</option>
                  <option value="inbound">Nhập kho (+)</option>
                  <option value="outbound">Xuất kho (-)</option>
                  <option value="return">Trả hàng (+)</option>
                  <option value="damaged">Hàng lỗi (-)</option>
                </select>

                <input
                  type="date"
                  value={auditStartDate}
                  onChange={e => setAuditStartDate(e.target.value)}
                  className="bg-white border border-zinc-200 px-2 py-1 text-xs focus:outline-none rounded-none"
                  placeholder="Từ ngày"
                />
                <span className="text-zinc-400 font-bold">-</span>
                <input
                  type="date"
                  value={auditEndDate}
                  onChange={e => setAuditEndDate(e.target.value)}
                  className="bg-white border border-zinc-200 px-2 py-1 text-xs focus:outline-none rounded-none"
                  placeholder="Đến ngày"
                />

                <div className="relative flex-1 min-w-[150px]">
                  <input
                    type="text"
                    placeholder="Tìm mã GD, ghi chú..."
                    value={auditSearchText}
                    onChange={e => setAuditSearchText(e.target.value)}
                    className="w-full bg-white border border-zinc-200 px-2.5 py-1 text-xs font-semibold focus:outline-none rounded-none"
                  />
                  {auditSearchText && (
                    <button type="button" onClick={() => setAuditSearchText('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* MODAL SORTING */}
                <div className="flex items-center gap-1 border-l border-zinc-200 pl-2">
                  <select
                    value={auditSortField}
                    onChange={e => setAuditSortField(e.target.value)}
                    className="bg-white border border-zinc-200 font-bold px-2 py-1 text-xs focus:outline-none rounded-none cursor-pointer"
                  >
                    <option value="timestamp">Thời gian GD</option>
                    <option value="code">Mã Phiếu / GD</option>
                    <option value="quantity">SL Biến động</option>
                    <option value="runningStockAfter">Tồn lũy kế</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setAuditSortOrder(prev => prev === 'desc' ? 'asc' : 'desc')}
                    className="px-2 py-1 bg-zinc-200 hover:bg-zinc-300 font-bold text-xs text-zinc-800 rounded-none cursor-pointer shrink-0 flex items-center gap-1"
                    title={auditSortOrder === 'desc' ? "Tạo sau ở trên (Mới nhất)" : "Tạo trước ở trên (Cũ nhất)"}
                  >
                    {auditSortOrder === 'desc' ? (
                      <>
                        <ArrowDown className="w-3.5 h-3.5 text-sky-600" />
                        <span>Tạo sau ở trên</span>
                      </>
                    ) : (
                      <>
                        <ArrowUp className="w-3.5 h-3.5 text-amber-600" />
                        <span>Tạo trước ở trên</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <Button
                type="button"
                onClick={() => {
                  setAuditFilterType('all');
                  setAuditStartDate('');
                  setAuditEndDate('');
                  setAuditSearchText('');
                  setAuditSortField('timestamp');
                  setAuditSortOrder('desc');
                }}
                variant="outline"
                className="text-[11px] font-bold h-7 px-2 border-zinc-300"
              >
                Xóa lọc
              </Button>
            </div>

            {/* MODAL AUDIT TABLE */}
            <div className="max-h-[500px] overflow-y-auto border border-zinc-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-800 text-white font-bold uppercase text-[10px] sticky top-0 z-10">
                  <tr>
                    <th className="p-2 w-8 text-center">STT</th>
                    <th 
                      onClick={() => {
                        if (auditSortField === 'timestamp') {
                          setAuditSortOrder(p => p === 'desc' ? 'asc' : 'desc');
                        } else {
                          setAuditSortField('timestamp');
                          setAuditSortOrder('desc');
                        }
                      }}
                      className="p-2 cursor-pointer select-none hover:bg-zinc-700 transition-colors"
                      title="Bấm để sắp xếp theo Thời Gian GD"
                    >
                      <div className="flex items-center gap-1">
                        <span>Thời Gian GD</span>
                        {auditSortField === 'timestamp' ? (
                          auditSortOrder === 'desc' ? <ArrowDown className="w-3 h-3 text-sky-400 shrink-0" /> : <ArrowUp className="w-3 h-3 text-amber-400 shrink-0" />
                        ) : (
                          <ArrowUpDown className="w-3 h-3 text-zinc-500 shrink-0 opacity-50" />
                        )}
                      </div>
                    </th>
                    <th 
                      onClick={() => {
                        if (auditSortField === 'code') {
                          setAuditSortOrder(p => p === 'desc' ? 'asc' : 'desc');
                        } else {
                          setAuditSortField('code');
                          setAuditSortOrder('desc');
                        }
                      }}
                      className="p-2 cursor-pointer select-none hover:bg-zinc-700 transition-colors"
                      title="Bấm để sắp xếp theo Mã Phiếu"
                    >
                      <div className="flex items-center gap-1">
                        <span>Mã Phiếu</span>
                        {auditSortField === 'code' ? (
                          auditSortOrder === 'desc' ? <ArrowDown className="w-3 h-3 text-sky-400 shrink-0" /> : <ArrowUp className="w-3 h-3 text-amber-400 shrink-0" />
                        ) : (
                          <ArrowUpDown className="w-3 h-3 text-zinc-500 shrink-0 opacity-50" />
                        )}
                      </div>
                    </th>
                    <th className="p-2">Loại</th>
                    <th 
                      onClick={() => {
                        if (auditSortField === 'quantity') {
                          setAuditSortOrder(p => p === 'desc' ? 'asc' : 'desc');
                        } else {
                          setAuditSortField('quantity');
                          setAuditSortOrder('desc');
                        }
                      }}
                      className="p-2 text-right cursor-pointer select-none hover:bg-zinc-700 transition-colors"
                      title="Bấm để sắp xếp theo SL Biến Động"
                    >
                      <div className="flex items-center justify-end gap-1">
                        <span>Biến Động</span>
                        {auditSortField === 'quantity' ? (
                          auditSortOrder === 'desc' ? <ArrowDown className="w-3 h-3 text-sky-400 shrink-0" /> : <ArrowUp className="w-3 h-3 text-amber-400 shrink-0" />
                        ) : (
                          <ArrowUpDown className="w-3 h-3 text-zinc-500 shrink-0 opacity-50" />
                        )}
                      </div>
                    </th>
                    <th 
                      onClick={() => {
                        if (auditSortField === 'runningStockAfter') {
                          setAuditSortOrder(p => p === 'desc' ? 'asc' : 'desc');
                        } else {
                          setAuditSortField('runningStockAfter');
                          setAuditSortOrder('desc');
                        }
                      }}
                      className="p-2 text-right cursor-pointer select-none hover:bg-zinc-700 transition-colors"
                      title="Bấm để sắp xếp theo Tồn Lũy Kế"
                    >
                      <div className="flex items-center justify-end gap-1">
                        <span>Tồn Lũy Kế</span>
                        {auditSortField === 'runningStockAfter' ? (
                          auditSortOrder === 'desc' ? <ArrowDown className="w-3 h-3 text-sky-400 shrink-0" /> : <ArrowUp className="w-3 h-3 text-amber-400 shrink-0" />
                        ) : (
                          <ArrowUpDown className="w-3 h-3 text-zinc-500 shrink-0 opacity-50" />
                        )}
                      </div>
                    </th>
                    <th className="p-2">Kho & Vị Trí</th>
                    <th className="p-2">Lô & HSD</th>
                    <th className="p-2">Người Thực Hiện</th>
                    <th className="p-2">Ghi Chú</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200">
                  {modalAuditTrail.map((t, idx) => (
                    <tr key={t.id || idx} className="hover:bg-sky-50/50">
                      <td className="p-2 text-center text-zinc-400 font-mono text-[11px]">{idx + 1}</td>
                      <td className="p-2 font-bold text-zinc-800 whitespace-nowrap">{t.timestamp}</td>
                      <td className="p-2 font-mono font-extrabold text-rose-600 text-[11px]">{t.code}</td>
                      <td className="p-2">
                        {t.type === 'inbound' && <span className="px-1.5 py-0.5 bg-sky-600 text-white font-black text-[9px] uppercase">Nhập</span>}
                        {t.type === 'outbound' && <span className="px-1.5 py-0.5 bg-rose-600 text-white font-black text-[9px] uppercase">Xuất</span>}
                        {t.type === 'return' && <span className="px-1.5 py-0.5 bg-amber-500 text-white font-black text-[9px] uppercase">Trả</span>}
                        {t.type === 'damaged' && <span className="px-1.5 py-0.5 bg-purple-600 text-white font-black text-[9px] uppercase">Lỗi</span>}
                      </td>
                      <td className={cn("p-2 text-right font-black text-xs whitespace-nowrap", t.change > 0 ? "text-sky-700" : "text-rose-700")}>
                        {t.change > 0 ? `+${t.change}` : t.change} {auditLogModalItem.unit}
                      </td>
                      <td className="p-2 text-right font-black text-emerald-800 font-mono bg-emerald-50/50 whitespace-nowrap">
                        {t.runningStockAfter} {auditLogModalItem.unit}
                      </td>
                      <td className="p-2 text-zinc-700 font-medium">{t.warehouse} ({t.location})</td>
                      <td className="p-2 font-mono text-[10px]">
                        <div>{t.batchCode || '-'}</div>
                        {t.expiryDate && <div className="text-zinc-400">{t.expiryDate}</div>}
                      </td>
                      <td className="p-2 font-bold text-zinc-800 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 bg-zinc-100 px-1.5 py-0.5 border border-zinc-200 text-[11px]">
                          <User className="w-3 h-3 text-tmmc-dark" />
                          {t.performer}
                        </span>
                      </td>
                      <td className="p-2 text-zinc-600 text-[11px]">
                        {t.reason || t.notes || '-'}
                      </td>
                    </tr>
                  ))}
                  {modalAuditTrail.length === 0 && (
                    <tr>
                      <td colSpan={10} className="p-8 text-center text-zinc-400 italic">
                        Chưa có lịch sử giao dịch nào cho mặt hàng này.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end pt-2 border-t border-zinc-200">
              <Button
                type="button"
                onClick={() => setIsAuditLogModalOpen(false)}
                className="bg-zinc-800 hover:bg-zinc-900 text-white font-extrabold text-xs px-5 h-8"
              >
                Đóng
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* FMCG DAILY TRANSACTION GROUPED DETAILS MODAL */}
      {fmcgDetailsModalOpen && (
        <Modal
          isOpen={fmcgDetailsModalOpen}
          onClose={() => setFmcgDetailsModalOpen(false)}
          title="CHI TIẾT TỔNG HỢP NHẬP XUẤT THEO HÀNG HÓA (DAILY SUM)"
          size="2xl"
        >
          <div className="space-y-4 text-xs font-sans p-1">
            <div className="bg-zinc-900 text-white p-4 rounded-none flex items-center justify-between gap-4 border-l-4 border-sky-500 shadow-md">
              <div>
                <h3 className="text-sm font-extrabold text-white uppercase tracking-wide">
                  Quản lý Báo Cáo Giao Nhận & In Biên Bản FMCG
                </h3>
                <p className="text-[11px] text-zinc-400 mt-1">
                  Chọn các hàng hóa bạn muốn kết xuất và in biên bản giao nhận chuyên nghiệp (A4) hoặc tải file Excel.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  onClick={handlePrintFMCGReport}
                  className="bg-sky-600 hover:bg-sky-700 text-white font-extrabold text-xs h-9 px-3 gap-1.5 cursor-pointer"
                >
                  <Printer className="w-4 h-4" /> In Báo Cáo Giao Nhận
                </Button>
                <Button
                  onClick={handleExportFMCGExcel}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs h-9 px-3 gap-1.5 cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4" /> Xuất Excel Chuyên Nghiệp
                </Button>
              </div>
            </div>

            {/* FILTERS PANEL */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-zinc-50 border border-zinc-200 p-3">
              <div>
                <label className="block text-[10px] uppercase font-bold text-zinc-500 mb-1 tracking-wider">Từ ngày phát sinh</label>
                <input
                  type="date"
                  value={fmcgDashStartDate}
                  onChange={(e) => setFmcgDashStartDate(e.target.value)}
                  className="w-full bg-white border border-zinc-200 px-2.5 py-1.5 font-bold focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase font-bold text-zinc-500 mb-1 tracking-wider">Đến ngày phát sinh</label>
                <input
                  type="date"
                  value={fmcgDashEndDate}
                  onChange={(e) => setFmcgDashEndDate(e.target.value)}
                  className="w-full bg-white border border-zinc-200 px-2.5 py-1.5 font-bold focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase font-bold text-zinc-500 mb-1 tracking-wider">Tìm tên / mã hàng hóa</label>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Tìm mã hoặc tên sản phẩm..."
                    value={fmcgDetailSearch}
                    onChange={(e) => setFmcgDetailSearch(e.target.value)}
                    className="w-full bg-white border border-zinc-200 px-2.5 py-1.5 font-semibold focus:outline-none"
                  />
                  {fmcgDetailSearch && (
                    <button
                      type="button"
                      onClick={() => setFmcgDetailSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* SELECTION STATS */}
            <div className="flex items-center justify-between bg-zinc-100 border border-zinc-200/60 px-3 py-2 text-[11px] font-bold text-zinc-700">
              <div className="flex items-center gap-3">
                <span>Tổng số dòng gộp: <strong className="text-zinc-900">{fmcgGroupedData.length}</strong></span>
                <span className="text-zinc-300">|</span>
                <span>Đã chọn: <strong className="text-zinc-900">{fmcgGroupedData.filter(row => fmcgSelectedKeys[row.key]).length}</strong></span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const keys: Record<string, boolean> = {};
                    fmcgGroupedData.forEach(row => {
                      keys[row.key] = true;
                    });
                    setFmcgSelectedKeys(keys);
                  }}
                  className="text-tmmc-dark hover:underline font-bold font-mono text-[10px]"
                >
                  CHỌN TẤT CẢ
                </button>
                <span className="text-zinc-300">|</span>
                <button
                  onClick={() => setFmcgSelectedKeys({})}
                  className="text-rose-600 hover:underline font-bold font-mono text-[10px]"
                >
                  BỎ CHỌN TẤT CẢ
                </button>
              </div>
            </div>

            {/* SCROLLABLE DATA TABLE */}
            <div className="border border-zinc-200 max-h-[400px] overflow-y-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-zinc-800 text-white font-bold uppercase text-[10px] tracking-wider sticky top-0 z-10">
                  <tr>
                    <th className="p-2 w-10 text-center">
                      <input
                        type="checkbox"
                        checked={fmcgGroupedData.length > 0 && fmcgGroupedData.every(row => fmcgSelectedKeys[row.key])}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          const keys: Record<string, boolean> = {};
                          if (checked) {
                            fmcgGroupedData.forEach(row => {
                              keys[row.key] = true;
                            });
                          }
                          setFmcgSelectedKeys(keys);
                        }}
                        className="rounded-none cursor-pointer"
                      />
                    </th>
                    <th className="p-2 w-12 text-center">STT</th>
                    <th className="p-2 w-28">Ngày phát sinh</th>
                    <th className="p-2 w-28">Mã Hàng Hóa</th>
                    <th className="p-2">Tên Mặt Hàng / Quy Cách</th>
                    <th className="p-2 w-20 text-center">ĐVT</th>
                    <th className="p-2 w-28 text-right text-sky-400 bg-zinc-900/40">Tổng Nhập</th>
                    <th className="p-2 w-28 text-right text-purple-400 bg-zinc-900/40">Tổng Xuất</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 font-medium text-zinc-800">
                  {fmcgGroupedData
                    .filter(row => {
                      if (!fmcgDetailSearch) return true;
                      const term = fmcgDetailSearch.toLowerCase().trim();
                      return row.itemCode.toLowerCase().includes(term) || row.itemName.toLowerCase().includes(term);
                    })
                    .map((row, idx) => {
                      let formattedDate = row.date;
                      try {
                        formattedDate = format(new Date(row.date), 'dd/MM/yyyy');
                      } catch (e) {}

                      return (
                        <tr
                          key={row.key}
                          onClick={() => {
                            setFmcgSelectedKeys(prev => ({
                              ...prev,
                              [row.key]: !prev[row.key]
                            }));
                          }}
                          className={`hover:bg-zinc-50 transition-colors cursor-pointer ${fmcgSelectedKeys[row.key] ? 'bg-sky-50/40' : ''}`}
                        >
                          <td className="p-2.5 text-center" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={!!fmcgSelectedKeys[row.key]}
                              onChange={() => {
                                setFmcgSelectedKeys(prev => ({
                                  ...prev,
                                  [row.key]: !prev[row.key]
                                }));
                              }}
                              className="rounded-none cursor-pointer"
                            />
                          </td>
                          <td className="p-2.5 text-center text-zinc-450 font-semibold">{idx + 1}</td>
                          <td className="p-2.5 font-mono font-bold text-zinc-600">{formattedDate}</td>
                          <td className="p-2.5 font-mono font-bold text-rose-600">{row.itemCode}</td>
                          <td className="p-2.5 font-bold text-zinc-900">{row.itemName}</td>
                          <td className="p-2.5 text-center text-zinc-500 font-bold">{row.unit}</td>
                          <td className="p-2.5 text-right font-black text-sky-700 bg-sky-50/10">{row.inboundQty.toLocaleString('vi-VN')}</td>
                          <td className="p-2.5 text-right font-black text-purple-700 bg-purple-50/10">{row.outboundQty.toLocaleString('vi-VN')}</td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end pt-3 border-t border-zinc-200">
              <Button
                type="button"
                onClick={() => setFmcgDetailsModalOpen(false)}
                className="bg-zinc-800 hover:bg-zinc-900 text-white font-extrabold text-xs px-6 h-8"
              >
                Đóng
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* SEARCHABLE DATALISTS WITH MANUAL INPUT SUPPORT */}
      <datalist id="npp-category-datalist">
        {allCategoryOptions.map((cat, idx) => (
          <option key={`${cat}-${idx}`} value={cat} />
        ))}
      </datalist>

      <datalist id="npp-catalog-item-datalist">
        {allCatalogItemOptions.map((item, idx) => (
          <option key={`${item.id || item.code || item.name}-${idx}`} value={item.name}>
            {item.code ? `[${item.code}] ${item.category ? item.category + ' - ' : ''}${item.unit || ''}` : item.category || ''}
          </option>
        ))}
      </datalist>

      <datalist id="npp-warehouse-datalist">
        {warehouses.map((w, idx) => (
          <option key={`${w.id || w.name}-${idx}`} value={w.name}>
            {w.code ? `[${w.code}]` : ''}
          </option>
        ))}
      </datalist>

      <datalist id="npp-location-datalist">
        {locations.map((loc, idx) => (
          <option key={`${loc.id || loc.name}-${idx}`} value={loc.name} />
        ))}
      </datalist>

      <datalist id="npp-export-reason-datalist">
        {exportReasons.map((r, idx) => (
          <option key={`${r}-${idx}`} value={r} />
        ))}
      </datalist>

      {/* MODAL XEM CHỨNG TỪ ĐÍNH KÈM */}
      {viewingDoc && (
        <Modal
          isOpen={!!viewingDoc}
          onClose={() => setViewingDoc(null)}
          title={`CHỨNG TỪ ĐÍNH KÈM [${viewingDoc.code || 'Xác nhận'}] - ${viewingDoc.name || 'Tập tin'}`}
          size="xl"
        >
          <div className="space-y-4 p-1">
            <div className="max-h-[70vh] overflow-auto flex items-center justify-center bg-zinc-900/90 p-4 border border-zinc-300 rounded-none min-h-[300px]">
              {viewingDoc.url.startsWith('data:image/') || viewingDoc.url.match(/\.(jpeg|jpg|gif|png|webp|svg)$/i) ? (
                <img src={viewingDoc.url} alt={viewingDoc.name} className="max-w-full max-h-[65vh] object-contain shadow-lg" />
              ) : viewingDoc.url.startsWith('data:application/pdf') ? (
                <iframe src={viewingDoc.url} className="w-full h-[65vh] border-0" title={viewingDoc.name} />
              ) : (
                <div className="text-center text-white p-8 space-y-3">
                  <FileText className="w-16 h-16 text-sky-400 mx-auto" />
                  <p className="font-bold text-sm text-sky-200">{viewingDoc.name}</p>
                  <p className="text-xs text-zinc-300">Tập tin chứng từ đã được đính kèm thành công.</p>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-zinc-200">
              <span className="text-xs font-bold text-zinc-700 truncate max-w-[320px]">
                {viewingDoc.name}
              </span>
              <div className="flex items-center gap-2">
                <a
                  href={viewingDoc.url}
                  download={viewingDoc.name || 'chung_tu'}
                  className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs px-4 py-2 transition-colors shadow-2xs"
                >
                  <Download className="w-3.5 h-3.5" /> Tải chứng từ về máy
                </a>
                <Button
                  variant="outline"
                  onClick={() => setViewingDoc(null)}
                  className="text-xs font-bold h-8"
                >
                  Đóng
                </Button>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
