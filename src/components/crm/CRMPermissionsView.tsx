import React, { useState, useMemo } from 'react';
import {
  Shield,
  UserCheck,
  CheckCircle2,
  XCircle,
  Building2,
  Users,
  UserPlus,
  Briefcase,
  DollarSign,
  Phone,
  Calendar as CalendarIcon,
  CheckSquare,
  BookOpen,
  MessageSquare,
  Layers,
  Search,
  RotateCcw,
  Save,
  Eye,
  Plus,
  Edit2,
  Trash2,
  FileSpreadsheet,
  Lock,
  Unlock,
  SlidersHorizontal,
  Info,
  Sparkles,
  Check
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { Button } from '../UI';

export interface CRMRolePermissionConfig {
  roleId: string;
  roleName: string;
  description: string;
  color: string;
  modulePermissions: {
    [moduleId: string]: {
      view: boolean;
      create: boolean;
      edit: boolean;
      delete: boolean;
      export: boolean;
    };
  };
}

export const DEFAULT_CRM_MODULES = [
  { id: 'home', label: 'Trang chính & Dashboard', category: 'Tổng quan', icon: Building2 },
  { id: 'accounts', label: 'Tài khoản Doanh nghiệp', category: 'Khách hàng & Bán hàng', icon: Building2 },
  { id: 'contacts', label: 'Sổ liên lạc cá nhân', category: 'Khách hàng & Bán hàng', icon: Users },
  { id: 'leads', label: 'Chỉ dẫn (Leads)', category: 'Khách hàng & Bán hàng', icon: UserPlus },
  { id: 'opportunities', label: 'Cơ hội bán hàng', category: 'Khách hàng & Bán hàng', icon: DollarSign },
  { id: 'emails', label: 'Địa chỉ Email & Hộp thư', category: 'Hoạt động CSKH', icon: MessageSquare },
  { id: 'calendar', label: 'Lịch làm việc', category: 'Hoạt động CSKH', icon: CalendarIcon },
  { id: 'meetings', label: 'Hẹn gặp khách hàng', category: 'Hoạt động CSKH', icon: CalendarIcon },
  { id: 'calls', label: 'Cuộc gọi tư vấn', category: 'Hoạt động CSKH', icon: Phone },
  { id: 'tasks', label: 'Nhiệm vụ & Công việc', category: 'Hoạt động CSKH', icon: CheckSquare },
  { id: 'cases', label: 'Tiếp nhận Phản ánh (Cases)', category: 'Hỗ trợ & CSKH', icon: Briefcase },
  { id: 'catalogs', label: 'Danh mục góp ý & Loại BN', category: 'Hệ thống & Cấu hình', icon: Layers },
  { id: 'knowledge_base', label: 'Quy trình & Hướng dẫn KB', category: 'Hỗ trợ & CSKH', icon: BookOpen },
  { id: 'permissions', label: 'Phân quyền CRM', category: 'Hệ thống & Cấu hình', icon: Shield },
];

export const INITIAL_CRM_ROLE_CONFIGS: CRMRolePermissionConfig[] = [
  {
    roleId: 'owner',
    roleName: 'Chủ sở hữu / Admin Tối cao',
    description: 'Toàn quyền truy cập, chỉnh sửa, xóa và cấu hình tất cả các tính năng CRM.',
    color: 'bg-zinc-900 text-white border-zinc-900',
    modulePermissions: DEFAULT_CRM_MODULES.reduce((acc, m) => {
      acc[m.id] = { view: true, create: true, edit: true, delete: true, export: true };
      return acc;
    }, {} as CRMRolePermissionConfig['modulePermissions'])
  },
  {
    roleId: 'crm_manager',
    roleName: 'Trưởng phòng CRM',
    description: 'Quản lý toàn bộ chỉ dẫn, cơ hội, phản ánh, phê duyệt và xuất báo cáo CRM.',
    color: 'bg-amber-600 text-white border-amber-700',
    modulePermissions: DEFAULT_CRM_MODULES.reduce((acc, m) => {
      acc[m.id] = {
        view: true,
        create: true,
        edit: true,
        delete: m.id !== 'permissions', // CRM Manager cannot delete permissions config
        export: true
      };
      return acc;
    }, {} as CRMRolePermissionConfig['modulePermissions'])
  },
  {
    roleId: 'crm_sales',
    roleName: 'Nhân viên Kinh doanh (Sales)',
    description: 'Phụ trách Quản lý Tài khoản, Sổ liên lạc, Chỉ dẫn, Cơ hội bán hàng & Cuộc gọi.',
    color: 'bg-blue-600 text-white border-blue-700',
    modulePermissions: DEFAULT_CRM_MODULES.reduce((acc, m) => {
      const isSalesCore = ['home', 'accounts', 'contacts', 'leads', 'opportunities', 'meetings', 'calls', 'tasks', 'knowledge_base'].includes(m.id);
      acc[m.id] = {
        view: isSalesCore,
        create: isSalesCore && m.id !== 'home',
        edit: isSalesCore && m.id !== 'home',
        delete: false, // Sales cannot delete
        export: ['accounts', 'leads', 'opportunities'].includes(m.id)
      };
      return acc;
    }, {} as CRMRolePermissionConfig['modulePermissions'])
  },
  {
    roleId: 'crm_cskh',
    roleName: 'Nhân viên Chăm sóc Khách hàng',
    description: 'Chuyên trách Tiếp nhận phản ánh (Cases), Cuộc gọi & Hướng dẫn KB.',
    color: 'bg-rose-600 text-white border-rose-700',
    modulePermissions: DEFAULT_CRM_MODULES.reduce((acc, m) => {
      const isCSCore = ['home', 'contacts', 'cases', 'calls', 'meetings', 'tasks', 'knowledge_base', 'emails'].includes(m.id);
      acc[m.id] = {
        view: isCSCore,
        create: isCSCore && m.id !== 'home',
        edit: isCSCore && m.id !== 'home',
        delete: false,
        export: ['cases'].includes(m.id)
      };
      return acc;
    }, {} as CRMRolePermissionConfig['modulePermissions'])
  },
  {
    roleId: 'view_only',
    roleName: 'Nhân viên Xem thông tin',
    description: 'Chỉ có quyền tra cứu thông tin, không có quyền tạo mới, chỉnh sửa hay xóa.',
    color: 'bg-zinc-500 text-white border-zinc-600',
    modulePermissions: DEFAULT_CRM_MODULES.reduce((acc, m) => {
      acc[m.id] = {
        view: m.id !== 'permissions', // Cannot view permissions
        create: false,
        edit: false,
        delete: false,
        export: false
      };
      return acc;
    }, {} as CRMRolePermissionConfig['modulePermissions'])
  }
];

interface CRMPermissionsViewProps {
  currentRole: string;
  onSimulateRoleChange: (roleId: string) => void;
  onShowToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export const CRMPermissionsView: React.FC<CRMPermissionsViewProps> = ({
  currentRole,
  onSimulateRoleChange,
  onShowToast
}) => {
  // Saved or Local Permission Matrix State
  const [roleConfigs, setRoleConfigs] = useState<CRMRolePermissionConfig[]>(() => {
    try {
      const saved = localStorage.getItem('crm_role_permission_matrix');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error(e);
    }
    return INITIAL_CRM_ROLE_CONFIGS;
  });

  const [selectedRoleId, setSelectedRoleId] = useState<string>(currentRole || 'owner');
  const [activeTabMode, setActiveTabMode] = useState<'edit_role' | 'compare_matrix'>('edit_role');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('all');

  // Selected Role Config
  const currentRoleConfig = useMemo(() => {
    return roleConfigs.find((r) => r.roleId === selectedRoleId) || roleConfigs[0];
  }, [roleConfigs, selectedRoleId]);

  // Categories list
  const categories = useMemo(() => {
    const set = new Set(DEFAULT_CRM_MODULES.map((m) => m.category));
    return Array.from(set);
  }, []);

  // Filtered modules
  const filteredModules = useMemo(() => {
    return DEFAULT_CRM_MODULES.filter((m) => {
      const matchSearch = m.label.toLowerCase().includes(searchTerm.toLowerCase()) || m.id.toLowerCase().includes(searchTerm.toLowerCase());
      const matchCat = filterCategory === 'all' || m.category === filterCategory;
      return matchSearch && matchCat;
    });
  }, [searchTerm, filterCategory]);

  // Toggle single cell permission
  const handleTogglePermission = (moduleId: string, actionKey: 'view' | 'create' | 'edit' | 'delete' | 'export') => {
    if (selectedRoleId === 'owner') {
      onShowToast('Vai trò Chủ sở hữu (Owner) luôn có đầy đủ tất cả các quyền hệ thống.', 'info');
      return;
    }

    setRoleConfigs((prev) =>
      prev.map((role) => {
        if (role.roleId !== selectedRoleId) return role;
        const currentMod = role.modulePermissions[moduleId] || { view: false, create: false, edit: false, delete: false, export: false };
        const updatedVal = !currentMod[actionKey];

        // Logical auto-adjust: If enabling create/edit/delete/export, auto-enable view
        const newMod = { ...currentMod, [actionKey]: updatedVal };
        if (updatedVal && actionKey !== 'view') {
          newMod.view = true;
        }
        // If disabling view, auto-disable all sub actions
        if (!updatedVal && actionKey === 'view') {
          newMod.create = false;
          newMod.edit = false;
          newMod.delete = false;
          newMod.export = false;
        }

        return {
          ...role,
          modulePermissions: {
            ...role.modulePermissions,
            [moduleId]: newMod
          }
        };
      })
    );
  };

  // Toggle Row All for a module
  const handleToggleRowAll = (moduleId: string) => {
    if (selectedRoleId === 'owner') return;

    setRoleConfigs((prev) =>
      prev.map((role) => {
        if (role.roleId !== selectedRoleId) return role;
        const currentMod = role.modulePermissions[moduleId];
        const allChecked = currentMod.view && currentMod.create && currentMod.edit && currentMod.delete && currentMod.export;

        const newVal = !allChecked;
        return {
          ...role,
          modulePermissions: {
            ...role.modulePermissions,
            [moduleId]: { view: newVal, create: newVal, edit: newVal, delete: newVal, export: newVal }
          }
        };
      })
    );
  };

  // Toggle Column All for an action (e.g. Turn off all Delete)
  const handleToggleColumnAll = (actionKey: 'view' | 'create' | 'edit' | 'delete' | 'export') => {
    if (selectedRoleId === 'owner') return;

    setRoleConfigs((prev) =>
      prev.map((role) => {
        if (role.roleId !== selectedRoleId) return role;
        const allActionActive = filteredModules.every((m) => role.modulePermissions[m.id]?.[actionKey]);
        const targetVal = !allActionActive;

        const updatedMods = { ...role.modulePermissions };
        filteredModules.forEach((m) => {
          const mod = { ...updatedMods[m.id] };
          mod[actionKey] = targetVal;
          if (targetVal && actionKey !== 'view') mod.view = true;
          if (!targetVal && actionKey === 'view') {
            mod.create = false;
            mod.edit = false;
            mod.delete = false;
            mod.export = false;
          }
          updatedMods[m.id] = mod;
        });

        return { ...role, modulePermissions: updatedMods };
      })
    );
  };

  // Save Config to LocalStorage
  const handleSavePermissions = () => {
    try {
      localStorage.setItem('crm_role_permission_matrix', JSON.stringify(roleConfigs));
      onShowToast(`Đã lưu cấu hình phân quyền CRM thành công cho vai trò "${currentRoleConfig.roleName}"`, 'success');
    } catch (e) {
      console.error(e);
      onShowToast('Lỗi khi lưu cấu hình phân quyền CRM', 'error');
    }
  };

  // Reset to Default
  const handleResetToDefault = () => {
    setRoleConfigs(INITIAL_CRM_ROLE_CONFIGS);
    localStorage.removeItem('crm_role_permission_matrix');
    onShowToast('Đã khôi phục ma trận phân quyền CRM về mặc định ban đầu.', 'info');
  };

  return (
    <div className="space-y-4 text-xs font-sans">
      {/* 🛡️ TOP HEADER CARD */}
      <div className="bg-white p-4 rounded-none border border-zinc-200 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-none bg-zinc-900 text-white flex items-center justify-center font-bold shadow-xs shrink-0">
              <Shield className="w-6 h-6 text-amber-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-black text-zinc-900 tracking-tight">Phân quyền chức năng cho Phân hệ CRM</h2>
                <span className="px-2 py-0.5 bg-amber-100 text-amber-900 font-extrabold text-[10px] rounded border border-amber-300">
                  Phân quyền vai trò
                </span>
              </div>
              <p className="text-[11px] text-zinc-500 font-medium mt-0.5">
                Thiết lập ma trận phân quyền chi tiết (Truy cập, Tạo mới, Sửa, Xóa, Xuất dữ liệu) cho từng vị trí làm việc trong hệ thống CRM TTSG.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleResetToDefault}
              className="text-zinc-700 hover:bg-zinc-100 font-bold border-zinc-300 cursor-pointer gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Mặc định
            </Button>
            <Button
              onClick={handleSavePermissions}
              size="sm"
              className="bg-zinc-900 hover:bg-zinc-800 text-white font-black cursor-pointer gap-1.5 shadow-2xs"
            >
              <Save className="w-3.5 h-3.5 text-amber-400" /> Lưu cấu hình CRM
            </Button>
          </div>
        </div>

        {/* 🎭 ROLE SWITCHER & SIMULATOR BAR */}
        <div className="p-3 bg-amber-50/70 rounded-none border border-amber-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-amber-700 shrink-0" />
            <div>
              <span className="font-black text-amber-900 uppercase text-[11px] tracking-wide">Giả lập thử nghiệm vai trò:</span>
              <p className="text-[10px] text-amber-800 font-medium">
                Chọn vai trò bên dưới để kiểm tra trải nghiệm thực tế (Các menu và nút chức năng trong CRM sẽ tự động thích ứng ngay lập tức).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {roleConfigs.map((role) => {
              const isSimulating = currentRole === role.roleId;
              const isEditing = selectedRoleId === role.roleId;

              return (
                <button
                  key={role.roleId}
                  onClick={() => {
                    setSelectedRoleId(role.roleId);
                    onSimulateRoleChange(role.roleId);
                  }}
                  className={cn(
                    'px-2.5 py-1 rounded text-[11px] font-extrabold border transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs',
                    isEditing
                      ? 'bg-zinc-900 text-white border-zinc-900 ring-2 ring-amber-400/50'
                      : 'bg-white text-zinc-800 border-zinc-300 hover:bg-zinc-100'
                  )}
                >
                  <span className={cn('w-2 h-2 rounded-full', isSimulating ? 'bg-emerald-400 animate-pulse' : 'bg-zinc-300')} />
                  <span>{role.roleName.split('(')[0]}</span>
                  {isSimulating && <Check className="w-3 h-3 text-emerald-400 font-black ml-0.5" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 🎛️ VIEW MODE TABS & FILTERS */}
      <div className="bg-white p-3 rounded-none border border-zinc-200 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 bg-zinc-100 p-1 rounded-none border border-zinc-200 font-bold">
          <button
            onClick={() => setActiveTabMode('edit_role')}
            className={cn(
              'px-3 py-1 rounded text-xs transition cursor-pointer flex items-center gap-1.5',
              activeTabMode === 'edit_role' ? 'bg-zinc-900 text-white font-extrabold shadow-2xs' : 'text-zinc-600 hover:text-zinc-900'
            )}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" /> Phân quyền chi tiết vai trò
          </button>
          <button
            onClick={() => setActiveTabMode('compare_matrix')}
            className={cn(
              'px-3 py-1 rounded text-xs transition cursor-pointer flex items-center gap-1.5',
              activeTabMode === 'compare_matrix' ? 'bg-zinc-900 text-white font-extrabold shadow-2xs' : 'text-zinc-600 hover:text-zinc-900'
            )}
          >
            <Layers className="w-3.5 h-3.5" /> Bảng so sánh tổng hợp
          </button>
        </div>

        {/* SEARCH & CATEGORY FILTER */}
        <div className="flex items-center gap-2 flex-1 max-w-md">
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="px-2.5 py-1 bg-zinc-50 border border-zinc-200 rounded font-bold text-zinc-700 outline-none text-xs"
          >
            <option value="all">Tất cả nhóm chức năng</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <div className="relative flex-1">
            <input
              type="text"
              placeholder="Tìm kiếm tính năng CRM..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-3 pr-8 py-1 bg-zinc-50 border border-zinc-200 rounded text-xs outline-none focus:bg-white focus:border-amber-500"
            />
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute right-2.5 top-2" />
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* MODE 1: SINGLE ROLE DETAILED EDIT MATRIX */}
      {/* ===================================================================== */}
      {activeTabMode === 'edit_role' && (
        <div className="bg-white rounded-none border border-zinc-200 shadow-2xs overflow-hidden">
          {/* ROLE DESCRIPTION BANNER */}
          <div className="p-3.5 bg-zinc-900 text-white border-b border-zinc-800 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                <h3 className="font-extrabold text-sm text-white">{currentRoleConfig.roleName}</h3>
                {selectedRoleId === 'owner' && (
                  <span className="px-2 py-0.5 bg-rose-500/20 text-rose-300 font-bold text-[10px] rounded border border-rose-500/30">
                    🔒 Full Admin Lock
                  </span>
                )}
              </div>
              <p className="text-[11px] text-zinc-400 font-normal">{currentRoleConfig.description}</p>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[10px] text-zinc-400 font-mono">ID vai trò: {currentRoleConfig.roleId}</span>
            </div>
          </div>

          {/* PERMISSIONS MATRIX TABLE */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-zinc-100 text-zinc-800 text-[11px] font-black uppercase tracking-wider border-b border-zinc-200 divide-x divide-zinc-200">
                  <th className="p-3 w-1/3">Tính năng / Màn hình CRM</th>
                  <th className="p-2.5 text-center w-28">
                    <button
                      onClick={() => handleToggleColumnAll('view')}
                      className="hover:text-amber-700 hover:underline flex items-center justify-center gap-1 mx-auto cursor-pointer"
                      title="Toggle tất cả quyền Xem"
                    >
                      <Eye className="w-3.5 h-3.5 text-blue-600" />
                      <span>Truy cập (Xem)</span>
                    </button>
                  </th>
                  <th className="p-2.5 text-center w-28">
                    <button
                      onClick={() => handleToggleColumnAll('create')}
                      className="hover:text-amber-700 hover:underline flex items-center justify-center gap-1 mx-auto cursor-pointer"
                      title="Toggle tất cả quyền Tạo mới"
                    >
                      <Plus className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Tạo mới</span>
                    </button>
                  </th>
                  <th className="p-2.5 text-center w-28">
                    <button
                      onClick={() => handleToggleColumnAll('edit')}
                      className="hover:text-amber-700 hover:underline flex items-center justify-center gap-1 mx-auto cursor-pointer"
                      title="Toggle tất cả quyền Chỉnh sửa"
                    >
                      <Edit2 className="w-3.5 h-3.5 text-amber-600" />
                      <span>Chỉnh sửa</span>
                    </button>
                  </th>
                  <th className="p-2.5 text-center w-28">
                    <button
                      onClick={() => handleToggleColumnAll('delete')}
                      className="hover:text-amber-700 hover:underline flex items-center justify-center gap-1 mx-auto cursor-pointer"
                      title="Toggle tất cả quyền Xóa"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                      <span>Xóa dữ liệu</span>
                    </button>
                  </th>
                  <th className="p-2.5 text-center w-28">
                    <button
                      onClick={() => handleToggleColumnAll('export')}
                      className="hover:text-amber-700 hover:underline flex items-center justify-center gap-1 mx-auto cursor-pointer"
                      title="Toggle tất cả quyền Xuất file"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-teal-600" />
                      <span>Xuất Excel</span>
                    </button>
                  </th>
                  <th className="p-2.5 text-center w-20">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {filteredModules.map((mod) => {
                  const Icon = mod.icon;
                  const perms = currentRoleConfig.modulePermissions[mod.id] || {
                    view: false,
                    create: false,
                    edit: false,
                    delete: false,
                    export: false
                  };

                  return (
                    <tr key={mod.id} className="hover:bg-amber-50/40 transition divide-x divide-zinc-100 text-xs">
                      {/* FEATURE NAME */}
                      <td className="p-3 font-bold text-zinc-900">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded bg-zinc-100 text-zinc-700 flex items-center justify-center shrink-0 border border-zinc-200">
                            <Icon className="w-3.5 h-3.5" />
                          </div>
                          <div>
                            <p className="font-extrabold text-zinc-900">{mod.label}</p>
                            <p className="text-[10px] text-zinc-400 font-medium">{mod.category}</p>
                          </div>
                        </div>
                      </td>

                      {/* VIEW ACCESS */}
                      <td className="p-2.5 text-center">
                        <label className="inline-flex items-center cursor-pointer">
                          <input
                            type="checkbox"
                            checked={perms.view}
                            onChange={() => handleTogglePermission(mod.id, 'view')}
                            disabled={selectedRoleId === 'owner'}
                            className="w-4 h-4 rounded border-zinc-300 text-blue-600 focus:ring-blue-500 cursor-pointer disabled:opacity-50"
                          />
                        </label>
                      </td>

                      {/* CREATE */}
                      <td className="p-2.5 text-center">
                        <label className="inline-flex items-center cursor-pointer">
                          <input
                            type="checkbox"
                            checked={perms.create}
                            onChange={() => handleTogglePermission(mod.id, 'create')}
                            disabled={selectedRoleId === 'owner' || mod.id === 'home'}
                            className="w-4 h-4 rounded border-zinc-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer disabled:opacity-50"
                          />
                        </label>
                      </td>

                      {/* EDIT */}
                      <td className="p-2.5 text-center">
                        <label className="inline-flex items-center cursor-pointer">
                          <input
                            type="checkbox"
                            checked={perms.edit}
                            onChange={() => handleTogglePermission(mod.id, 'edit')}
                            disabled={selectedRoleId === 'owner'}
                            className="w-4 h-4 rounded border-zinc-300 text-amber-600 focus:ring-amber-500 cursor-pointer disabled:opacity-50"
                          />
                        </label>
                      </td>

                      {/* DELETE */}
                      <td className="p-2.5 text-center">
                        <label className="inline-flex items-center cursor-pointer">
                          <input
                            type="checkbox"
                            checked={perms.delete}
                            onChange={() => handleTogglePermission(mod.id, 'delete')}
                            disabled={selectedRoleId === 'owner'}
                            className="w-4 h-4 rounded border-zinc-300 text-rose-600 focus:ring-rose-500 cursor-pointer disabled:opacity-50"
                          />
                        </label>
                      </td>

                      {/* EXPORT */}
                      <td className="p-2.5 text-center">
                        <label className="inline-flex items-center cursor-pointer">
                          <input
                            type="checkbox"
                            checked={perms.export}
                            onChange={() => handleTogglePermission(mod.id, 'export')}
                            disabled={selectedRoleId === 'owner'}
                            className="w-4 h-4 rounded border-zinc-300 text-teal-600 focus:ring-teal-500 cursor-pointer disabled:opacity-50"
                          />
                        </label>
                      </td>

                      {/* QUICK TOGGLE ROW */}
                      <td className="p-2.5 text-center">
                        <button
                          onClick={() => handleToggleRowAll(mod.id)}
                          disabled={selectedRoleId === 'owner'}
                          className="px-2 py-0.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 font-bold text-[10px] rounded border border-zinc-300 cursor-pointer disabled:opacity-40"
                          title="Bật / Tắt toàn bộ quyền dòng này"
                        >
                          Bật/Tắt
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODE 2: COMPARISON MATRIX SIDE BY SIDE */}
      {/* ===================================================================== */}
      {activeTabMode === 'compare_matrix' && (
        <div className="bg-white rounded-none border border-zinc-200 shadow-2xs overflow-hidden">
          <div className="p-3 bg-zinc-100 border-b border-zinc-200 font-bold text-xs text-zinc-800 flex items-center justify-between">
            <span>Bảng so sánh tổng quan phân quyền giữa tất cả các vai trò CRM</span>
            <span className="text-[11px] text-zinc-500 font-normal">🟢 Có quyền | 🔴 Không có quyền</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-zinc-900 text-white font-extrabold uppercase tracking-wider divide-x divide-zinc-800 text-[10px]">
                  <th className="p-3 w-64">Chức năng CRM</th>
                  {roleConfigs.map((role) => (
                    <th key={role.roleId} className="p-2.5 text-center min-w-[140px]">
                      {role.roleName.split('(')[0]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {filteredModules.map((mod) => (
                  <tr key={mod.id} className="hover:bg-zinc-50 transition divide-x divide-zinc-100">
                    <td className="p-2.5 font-extrabold text-zinc-900">
                      {mod.label}
                      <span className="block text-[10px] text-zinc-400 font-normal">{mod.category}</span>
                    </td>
                    {roleConfigs.map((role) => {
                      const p = role.modulePermissions[mod.id] || { view: false, create: false, edit: false, delete: false, export: false };
                      return (
                        <td key={role.roleId} className="p-2 text-center">
                          <div className="flex items-center justify-center gap-1 flex-wrap">
                            <span className={cn('px-1.5 py-0.2 rounded text-[9px] font-bold', p.view ? 'bg-blue-100 text-blue-800' : 'bg-zinc-100 text-zinc-400')}>
                              Xem
                            </span>
                            <span className={cn('px-1.5 py-0.2 rounded text-[9px] font-bold', p.create ? 'bg-emerald-100 text-emerald-800' : 'bg-zinc-100 text-zinc-400')}>
                              Tạo
                            </span>
                            <span className={cn('px-1.5 py-0.2 rounded text-[9px] font-bold', p.edit ? 'bg-amber-100 text-amber-800' : 'bg-zinc-100 text-zinc-400')}>
                              Sửa
                            </span>
                            <span className={cn('px-1.5 py-0.2 rounded text-[9px] font-bold', p.delete ? 'bg-rose-100 text-rose-800' : 'bg-zinc-100 text-zinc-400')}>
                              Xóa
                            </span>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
