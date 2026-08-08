import React, { useState } from 'react';
import { UserProfile, OperationType, Department } from '../types';
import { Card, Button, Input, Badge, ConfirmModal, Modal } from './UI';
import { 
  User as UserIcon, 
  Shield, 
  Building2, 
  Save, 
  RefreshCw, 
  Database, 
  Trash2, 
  Camera, 
  LogOut, 
  AlertCircle,
  FileSpreadsheet,
  Lock,
  Boxes,
  Compass,
  GitCommit,
  CheckCircle2,
  Sliders,
  Sparkles,
  ShoppingCart,
  PlusCircle,
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  Eye,
  Pencil,
  Search,
  FolderTree,
  Info,
  Tag,
  Plus,
  EyeOff,
  KeyRound,
  Clock
} from 'lucide-react';
import { cn, extractUsername } from '../lib/utils';
import { doc, updateDoc, deleteDoc, collection, getDocs, writeBatch, addDoc, setDoc } from 'firebase/firestore';
import { db, handleDbError as handleFirestoreError } from '../lib/db';
import { useToast } from './Toast';
import { AVAILABLE_ROLES, DEFAULT_ROLE_PERMISSIONS, RolePermissions, PERMISSION_TREE, getDescendantPermissionKeys, hasRole, isSuperAdmin } from '../lib/permissions';
import { CSVImporter } from './CSVImporter';
import { useDatabase as useFirebase } from './FirebaseProvider';

interface SettingsProps {
  profile: UserProfile;
  departments: Department[];
}

export const Settings: React.FC<SettingsProps> = ({ profile, departments = [] }) => {
  const { showToast } = useToast();
  const { logOut, changePassword, sessionInfo } = useFirebase();
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [photoURL, setPhotoURL] = useState(profile.photoURL || '');
  const [isSaving, setIsSaving] = useState(false);

  // Form Đổi mật khẩu
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showOldPass, setShowOldPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [isChangingPass, setIsChangingPass] = useState(false);

  const handleChangePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oldPassword) {
      showToast('Vui lòng nhập mật khẩu hiện tại', 'error');
      return;
    }
    if (!newPassword || newPassword.length < 6) {
      showToast('Mật khẩu mới phải có ít nhất 6 ký tự', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast('Xác nhận mật khẩu mới không trùng khớp!', 'error');
      return;
    }
    if (oldPassword === newPassword) {
      showToast('Mật khẩu mới phải khác mật khẩu hiện tại!', 'error');
      return;
    }

    setIsChangingPass(true);
    try {
      await changePassword(oldPassword, newPassword);
      showToast('Đổi mật khẩu thành công! Mật khẩu mới có hiệu lực ngay.', 'success');
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      console.error(err);
      if (err.code === 'auth/wrong-password') {
        showToast('Mật khẩu hiện tại không đúng!', 'error');
      } else {
        showToast(err.message || 'Lỗi khi thay đổi mật khẩu', 'error');
      }
    } finally {
      setIsChangingPass(false);
    }
  };
  const [isCleaning, setIsCleaning] = useState(false);
  const [showCleanupConfirm, setShowCleanupConfirm] = useState(false);
  const [showClearDeptsConfirm, setShowClearDeptsConfirm] = useState(false);
  const [showClearTasksConfirm, setShowClearTasksConfirm] = useState(false);
  const [showClearAssetsConfirm, setShowClearAssetsConfirm] = useState(false);
  const [showClearPurchasingConfirm, setShowClearPurchasingConfirm] = useState(false);
  const [showClearEverythingConfirm, setShowClearEverythingConfirm] = useState(false);

  // Settings sub-tabs state
  const [activeSubTab, setActiveSubTab] = useState<'profile' | 'admin' | 'permissions'>('profile');

  // Role permissions matrix
  const [selectedRole, setSelectedRole] = useState<string>('view_only');
  const [localPermissions, setLocalPermissions] = useState<Record<string, RolePermissions>>({});
  const [isLoadingPerms, setIsLoadingPerms] = useState(true);

  // States for custom role groups management
  const [isAddRoleModalOpen, setIsAddRoleModalOpen] = useState(false);
  const [isEditRoleModalOpen, setIsEditRoleModalOpen] = useState(false);
  const [isDeleteRoleConfirmOpen, setIsDeleteRoleConfirmOpen] = useState(false);
  
  // Form states
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleId, setNewRoleId] = useState('');
  const [inheritFromRoleId, setInheritFromRoleId] = useState('view_only');
  const [editRoleNameVal, setEditRoleNameVal] = useState('');
  const [isSubmittingRole, setIsSubmittingRole] = useState(false);

  // Trạng thái cây phân quyền chi tiết
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedNodes, setExpandedNodes] = useState<Record<string, boolean>>({
    module_task: true,
    module_asset: true,
    module_cssd: true,
    module_purchasing: true,
    module_dept: true,
    module_settings: true,
    module_tbyt: true,
    module_infection_control: true,
    module_crm: true,
  });

  const isTri = profile.email === 'nguyendinhtri1987@gmail.com' || 
                profile.email === 'trind@bvtamtrisaigon.com.vn' || 
                profile.email === '123456@bvtamtrisaigon.com.vn' ||
                hasRole(profile, 'owner') ||
                profile.uid === 'owner-uid-tri' || 
                profile.uid === '074e408f-8137-42e7-80b9-f18464987406';
  const isITStaffOrOwner = hasRole(profile, 'owner') || hasRole(profile, 'it_staff') || hasRole(profile, 'leader') || isTri;

  React.useEffect(() => {
    const fetchPerms = async () => {
      setIsLoadingPerms(true);
      try {
        const querySnap = await getDocs(collection(db, 'role_permissions'));
        const loaded: Record<string, RolePermissions> = {};
        querySnap.forEach(d => {
          loaded[d.id] = { id: d.id, ...d.data() } as any;
        });

        const merged: Record<string, RolePermissions> = {};
        Object.keys(DEFAULT_ROLE_PERMISSIONS).forEach(key => {
          merged[key] = loaded[key] || { ...DEFAULT_ROLE_PERMISSIONS[key] };
        });

        // Bổ sung các nhóm vai trò tùy biến được người dùng tạo thêm trong CSDL
        Object.keys(loaded).forEach(key => {
          if (!merged[key]) {
            merged[key] = loaded[key];
          }
        });

        setLocalPermissions(merged);
      } catch (err) {
        console.error("Lỗi khi tải chi tiết phân quyền:", err);
      } finally {
        setIsLoadingPerms(false);
      }
    };
    fetchPerms();
  }, []);

  // Khởi tạo danh sách vai trò khả dụng gồm cả mặc định lẫn vai trò tùy biến
  const dynamicRoles = React.useMemo(() => {
    const rolesMap = new Map<string, string>();
    
    // Thêm các vai trò mặc định trước
    AVAILABLE_ROLES.forEach(r => {
      rolesMap.set(r.id, localPermissions[r.id]?.name || DEFAULT_ROLE_PERMISSIONS[r.id]?.name || r.name);
    });
    
    // Thêm tất cả vai trò từ localPermissions mà không có trong mặc định
    Object.keys(localPermissions).forEach(key => {
      if (!rolesMap.has(key)) {
        rolesMap.set(key, localPermissions[key].name || key);
      }
    });
    
    return Array.from(rolesMap.entries()).map(([id, name]) => ({ id, name }));
  }, [localPermissions]);

  const handleAddRoleGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isTri) {
      showToast('Chỉ duy nhất anh Nguyễn Đình Trí mới được phép thêm nhóm vai trò!', 'error');
      return;
    }
    if (!newRoleName.trim()) {
      showToast('Vui lòng nhập tên nhóm vai trò!', 'error');
      return;
    }

    setIsSubmittingRole(true);
    try {
      let roleId = newRoleId.trim().toLowerCase();
      if (!roleId) {
        roleId = newRoleName
          .trim()
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '') // Bỏ dấu tiếng Việt
          .replace(/[^a-z0-9_]/g, '_') // Thay ký tự đặc biệt bằng gạch dưới
          .replace(/_+/g, '_'); // Rút gọn các dấu gạch liền nhau
      }

      if (localPermissions[roleId] || DEFAULT_ROLE_PERMISSIONS[roleId]) {
        showToast(`Mã định danh "${roleId}" đã tồn tại. Vui lòng chọn mã khác!`, 'error');
        setIsSubmittingRole(false);
        return;
      }

      const basePerms = localPermissions[inheritFromRoleId] || DEFAULT_ROLE_PERMISSIONS[inheritFromRoleId] || DEFAULT_ROLE_PERMISSIONS['view_only'];
      const newRoleObj: RolePermissions = {
        ...basePerms,
        id: roleId,
        name: newRoleName.trim(),
        updatedAt: new Date().toISOString()
      };

      const fDoc = doc;
      await setDoc(fDoc(db, 'role_permissions', roleId), newRoleObj);

      setLocalPermissions(prev => ({
        ...prev,
        [roleId]: newRoleObj
      }));

      setSelectedRole(roleId);
      showToast(`Đã thêm thành công nhóm vai trò mới [${newRoleName}]!`, 'success');
      
      setNewRoleName('');
      setNewRoleId('');
      setInheritFromRoleId('view_only');
      setIsAddRoleModalOpen(false);
    } catch (err: any) {
      showToast(`Lỗi thêm nhóm vai trò: ${err.message}`, 'error');
    } finally {
      setIsSubmittingRole(false);
    }
  };

  const handleEditRoleGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isTri) {
      showToast('Chỉ duy nhất anh Nguyễn Đình Trí mới được phép đổi tên nhóm vai trò!', 'error');
      return;
    }
    if (!editRoleNameVal.trim()) {
      showToast('Tên vai trò không được bỏ trống!', 'error');
      return;
    }

    setIsSubmittingRole(true);
    try {
      const currentObj = localPermissions[selectedRole] || DEFAULT_ROLE_PERMISSIONS[selectedRole];
      if (!currentObj) {
        showToast('Không tìm thấy vai trò hiện tại!', 'error');
        setIsSubmittingRole(false);
        return;
      }

      const updatedRoleObj: RolePermissions = {
        ...currentObj,
        name: editRoleNameVal.trim(),
        updatedAt: new Date().toISOString()
      };

      const fDoc = doc;
      await setDoc(fDoc(db, 'role_permissions', selectedRole), updatedRoleObj);

      setLocalPermissions(prev => ({
        ...prev,
        [selectedRole]: updatedRoleObj
      }));

      showToast(`Đã đổi tên thành công thành [${editRoleNameVal.trim()}]`, 'success');
      setIsEditRoleModalOpen(false);
    } catch (err: any) {
      showToast(`Lỗi đổi tên nhóm vai trò: ${err.message}`, 'error');
    } finally {
      setIsSubmittingRole(false);
    }
  };

  const handleDeleteRoleGroup = async () => {
    if (!isTri) {
      showToast('Chỉ duy nhất anh Nguyễn Đình Trí mới được phép xóa nhóm vai trò!', 'error');
      return;
    }

    if (['owner', 'it_staff', 'leader', 'member', 'view_only'].includes(selectedRole)) {
      showToast('Không thể xóa các nhóm vai trò cốt lõi của hệ thống!', 'error');
      return;
    }

    try {
      const fDeleteDoc = deleteDoc; const fDoc = doc;
      await fDeleteDoc(fDoc(db, 'role_permissions', selectedRole));

      setLocalPermissions(prev => {
        const next = { ...prev };
        delete next[selectedRole];
        return next;
      });

      const deletedRoleName = localPermissions[selectedRole]?.name || selectedRole;
      setSelectedRole('view_only');
      showToast(`Đã xóa sạch thành công nhóm vai trò [${deletedRoleName}]!`, 'success');
    } catch (err: any) {
      showToast(`Lỗi khi xóa nhóm vai trò: ${err.message}`, 'error');
    }
  };

  const handleTogglePermission = (roleId: string, field: keyof Omit<RolePermissions, 'id' | 'name'>) => {
    if (!isTri) {
      showToast('Chỉ duy nhất anh Nguyễn Đình Trí mới được phép sửa đổi phân quyền hệ thống!', 'error');
      return;
    }
    setLocalPermissions(prev => {
      const roleObj = prev[roleId];
      if (!roleObj) return prev;
      return {
        ...prev,
        [roleId]: {
          ...roleObj,
          [field]: !roleObj[field]
        }
      };
    });
  };

  const handleSaveRolePermissions = async (roleId: string) => {
    if (!isTri) {
      showToast('Chỉ duy nhất anh Nguyễn Đình Trí mới được xử lý lưu cấu hình quyền!', 'error');
      return;
    }
    const roleData = localPermissions[roleId];
    if (!roleData) return;

    // Tự động suy luận và đồng bộ hóa các cờ quyền cũ (Backward compatibility)
    const derivedRoleData = {
      ...roleData,
      canViewAllTasks: !!(roleData.task_kanban_view || roleData.task_list_view),
      canCreateTasks: !!(roleData.task_kanban_edit || roleData.task_list_edit),
      canUpdateTaskStatus: !!roleData.task_kanban_edit,
      canEditAllTasks: !!(roleData.task_kanban_edit || roleData.task_list_edit),
      canDeleteTasks: !!(roleData.task_kanban_delete || roleData.task_list_delete),
      canManageAssets: !!(roleData.asset_items_view || roleData.asset_preset_view),
      canManageDepartments: !!roleData.dept_tree_view,
      canManageUsers: !!roleData.settings_users_view,
      canManagePurchasing: !!(roleData.purchasing_pr_view || roleData.purchasing_po_view),
      canManageHR: !!(roleData.hr_employees_view || roleData.hr_payroll_view || roleData.hr_settings_view || roleData.hr_sandbox_view),
      canSyncData: !!roleData.settings_users_edit // IT staff sync privilege mapped to settings edit
    };

    try {
      const fDoc = doc;
      await setDoc(fDoc(db, 'role_permissions', roleId), {
        ...derivedRoleData,
        updatedAt: new Date().toISOString()
      });
      // Cập nhật lại state cục bộ để giao diện đồng bộ
      setLocalPermissions(prev => ({
        ...prev,
        [roleId]: derivedRoleData
      }));
      showToast(`Đã lưu tinh chỉnh phân quyền và đồng bộ hóa cho nhóm [${derivedRoleData.name}]`, 'success');
    } catch (err: any) {
      showToast(`Lỗi lưu ma trận phân quyền: ${err.message}`, 'error');
    }
  };

  const handleClearDepartments = async () => {
    setIsCleaning(true);
    try {
      const fColl = collection; const fGetDocs = getDocs; const fWriteBatch = writeBatch; const fDoc = doc;
      const snap = await fGetDocs(fColl(db, 'departments'));
      const batch = fWriteBatch(db);
      let count = 0;
      snap.docs.forEach((docSnap) => {
        batch.delete(fDoc(db, 'departments', docSnap.id));
        count++;
      });
      if (count > 0) {
        await batch.commit();
      }
      showToast(`Đã xóa sạch thành công ${count} khoa phòng!`, 'success');
      setTimeout(() => {
        window.location.reload();
      }, 1500);
    } catch (err: any) {
      console.error(err);
      showToast('Lỗi khi xóa sạch dữ liệu Khoa phòng', 'error');
    } finally {
      setIsCleaning(false);
      setShowClearDeptsConfirm(false);
    }
  };

  const handleClearTasks = async () => {
    setIsCleaning(true);
    try {
      const fColl = collection; const fGetDocs = getDocs; const fWriteBatch = writeBatch; const fDoc = doc;
      const snap = await fGetDocs(fColl(db, 'tasks'));
      const batch = fWriteBatch(db);
      let count = 0;
      snap.docs.forEach((docSnap) => {
        batch.delete(fDoc(db, 'tasks', docSnap.id));
        count++;
      });
      if (count > 0) {
        await batch.commit();
      }
      showToast(`Đã xóa sạch thành công ${count} sự vụ!`, 'success');
      setTimeout(() => {
        window.location.reload();
      }, 1500);
    } catch (err: any) {
      console.error(err);
      showToast('Lỗi khi xóa sạch danh sách Sự vụ', 'error');
    } finally {
      setIsCleaning(false);
      setShowClearTasksConfirm(false);
    }
  };

  const handleClearAssets = async () => {
    setIsCleaning(true);
    try {
      const fColl = collection; const fGetDocs = getDocs; const fWriteBatch = writeBatch; const fDoc = doc;
      
      // Clear assets
      const assetsSnap = await fGetDocs(fColl(db, 'assets'));
      const assetsBatch = fWriteBatch(db);
      let assetsCount = 0;
      assetsSnap.docs.forEach((docSnap) => {
        assetsBatch.delete(fDoc(db, 'assets', docSnap.id));
        assetsCount++;
      });
      if (assetsCount > 0) {
        await assetsBatch.commit();
      }

      // Clear categories
      const catsSnap = await fGetDocs(fColl(db, 'assetCategories'));
      const catsBatch = fWriteBatch(db);
      let catsCount = 0;
      catsSnap.docs.forEach((docSnap) => {
        catsBatch.delete(fDoc(db, 'assetCategories', docSnap.id));
        catsCount++;
      });
      if (catsCount > 0) {
        await catsBatch.commit();
      }

      showToast(`Đã xóa sạch thành công ${assetsCount} tài sản & ${catsCount} phân loại tài sản!`, 'success');
      setTimeout(() => {
        window.location.reload();
      }, 1500);
    } catch (err: any) {
      console.error(err);
      showToast('Lỗi khi xóa sạch dữ liệu Tài sản', 'error');
    } finally {
      setIsCleaning(false);
      setShowClearAssetsConfirm(false);
    }
  };

  const handleClearPurchasing = async () => {
    setIsCleaning(true);
    try {
      const fColl = collection; const fGetDocs = getDocs; const fWriteBatch = writeBatch; const fDoc = doc;
      
      const collectionsList = ['purchasingProposals', 'purchasingPOs', 'purchasingSuppliers', 'purchasingPayments'];
      let totalDeleted = 0;
      for (const collName of collectionsList) {
        const snap = await fGetDocs(fColl(db, collName));
        const batch = fWriteBatch(db);
        let count = 0;
        snap.docs.forEach((docSnap) => {
          batch.delete(fDoc(db, collName, docSnap.id));
          count++;
        });
        if (count > 0) {
          await batch.commit();
          totalDeleted += count;
        }
      }
      
      showToast(`Đã xóa sạch thành công toàn bộ ${totalDeleted} bản ghi dữ liệu Mua sắm!`, 'success');
      setTimeout(() => {
        window.location.reload();
      }, 1500);
    } catch (err: any) {
      console.error(err);
      showToast('Lỗi khi xóa sạch dữ liệu Mua sắm (PR/PO)', 'error');
    } finally {
      setIsCleaning(false);
      setShowClearPurchasingConfirm(false);
    }
  };

  const handleSeedPurchasingDemoData = async () => {
    setIsCleaning(true);
    try {
      showToast('Đang khởi tạo dữ liệu mẫu mua sắm...', 'info');

      const demoPRs = [
        {
          code: 'PR/D12-26-5421',
          poCode: 'PO/D12-26-5421',
          title: 'Mua sắm dây truyền dịch và kim cánh bướm dùng cho Khoa ngoại chấn thương lâm sàng',
          departmentId: departments[1]?.id || 'dep-ngoai',
          proposerName: 'Bác sỹ Nguyễn Hoàng',
          category: 'medical_supplies',
          estimatedCost: 45000000,
          status: 'delivering',
          supplierName: 'CÔNG TY TNHH THIẾT BỊ TOÀN TÂM',
          date: '15/06/2026',
          createdAt: new Date('2026-06-15').toISOString()
        },
        {
          code: 'PR/D12-26-5422',
          poCode: 'PO/D12-26-5422',
          title: 'Nhập dồi dào thuốc kháng sinh Augmentin và Paracetamol truyền tĩnh mạch cả năm',
          departmentId: departments[0]?.id || 'dep-duoc',
          proposerName: 'Dược sỹ Kim Anh',
          category: 'medicine',
          estimatedCost: 120500000,
          status: 'approved',
          supplierName: 'CÔNG TY CỔ PHẦN Y TẾ HÀ ĐÔ',
          date: '18/06/2026',
          createdAt: new Date('2026-06-18').toISOString()
        },
        {
          code: 'PR/D12-26-5423',
          poCode: '-',
          title: 'May đồng phục bảo hộ, áo blouse thêu logo cho Đội ngũ Y bác sỹ toàn viện 2026',
          departmentId: departments[2]?.id || 'dep-hanhchinh',
          proposerName: 'Chị Mai Linh',
          category: 'office_supplies',
          estimatedCost: 15200000,
          status: 'pending_dept',
          supplierName: 'CÔNG TY ĐỒNG PHỤC NAM CAO',
          date: '20/06/2026',
          createdAt: new Date('2026-06-20').toISOString()
        },
        {
          code: 'PR/D12-26-5410',
          poCode: 'PO/D12-26-5410',
          title: 'Hóa chất định lượng Glucose & chỉ số HbA1c cho dải máy Cobas Roche khoa xét nghiệm',
          departmentId: departments[3]?.id || 'dep-xetnghiem',
          proposerName: 'KTV Trưởng Nam',
          category: 'chemical',
          estimatedCost: 88000000,
          status: 'completed',
          supplierName: 'CÔNG TY TRUNG AN KHANG 07',
          date: '10/06/2026',
          createdAt: new Date('2026-06-10').toISOString()
        }
      ];

      const demoSuppliers = [
        { name: 'CÔNG TY TNHH THIẾT BỊ TOÀN TÂM', taxCode: '0314256211', contactName: 'Nguyễn Anh Tuấn', phone: '0903123456', email: 'toantam@gmail.com', address: 'Quận 10, TP.HCM', group: 'medical_equipment', rating: 5, status: 'active' },
        { name: 'CÔNG TY CỔ PHẦN Y TẾ HÀ ĐÔ', taxCode: '0106253164', contactName: 'Trần Minh Quân', phone: '0987456123', email: 'hado.med@hado.vn', address: 'Đống Đa, Hà Nội', group: 'medicine', rating: 4, status: 'active' },
        { name: 'CÔNG TY TRUNG AN KHANG 07', taxCode: '0315623412', contactName: 'Lê Văn Khang', phone: '0938654129', email: 'khang.an@trungankhang.com', address: 'Quận Tân Bình, TP.HCM', group: 'chemical', rating: 5, status: 'active' },
        { name: 'CÔNG TY ĐỒNG PHỤC NAM CAO', taxCode: '3702165431', contactName: 'Phạm Ngọc Nam', phone: '0909554432', email: 'namcao@outlook.com', address: 'Quận Bình Thạnh, TP.HCM', group: 'office_supplies', rating: 4, status: 'active' }
      ];

      const demoPOs = [
        { poCode: 'PO/D12-26-5421', prCode: 'PR/D12-26-5421', supplierName: 'CÔNG TY TNHH THIẾT BỊ TOÀN TÂM', issuedDate: '15/06/2026', deliveryStatus: 'delivering', paymentStatus: 'unpaid', totalAmount: 45000000, category: 'medical_supplies', departmentName: 'Khoa Ngoại' },
        { poCode: 'PO/D12-26-5422', prCode: 'PR/D12-26-5422', supplierName: 'CÔNG TY CỔ PHẦN Y TẾ HÀ ĐÔ', issuedDate: '18/06/2026', deliveryStatus: 'pending', paymentStatus: 'unpaid', totalAmount: 120500000, category: 'medicine', departmentName: 'Khoa Dược' },
        { poCode: 'PO/D12-26-5410', prCode: 'PR/D12-26-5410', supplierName: 'CÔNG TY TRUNG AN KHANG 07', issuedDate: '10/06/2026', deliveryStatus: 'delivered', paymentStatus: 'paid', totalAmount: 88000000, category: 'chemical', departmentName: 'Khoa Xét nghiệm' },
      ];

      const demoPayments = [
        { payCode: 'HSTT-2026-0001', poCode: 'PO/D12-26-5410', supplierName: 'CÔNG TY TRUNG AN KHANG 07', amount: 88000000, status: 'completed', date: '12/06/2026', notes: 'Thanh toán đợt cuối hóa chất Cobas Roche' },
        { payCode: 'HSTT-2026-0002', poCode: 'PO/D12-26-5421', supplierName: 'CÔNG TY TNHH THIẾT BỊ TOÀN TÂM', amount: 15000000, status: 'pending', date: '20/06/2026', notes: 'Ứng trước 30% giá trị hợp đồng cung cấp kim bướm' }
      ];

      for (const item of demoSuppliers) {
        await addDoc(collection(db, 'purchasingSuppliers'), item);
      }
      for (const item of demoPRs) {
        await addDoc(collection(db, 'purchasingProposals'), item);
      }
      for (const item of demoPOs) {
        await addDoc(collection(db, 'purchasingPOs'), item);
      }
      for (const item of demoPayments) {
        await addDoc(collection(db, 'purchasingPayments'), item);
      }

      showToast('Khởi tạo dữ liệu mẫu mua sắm thành công!', 'success');
      setTimeout(() => {
        window.location.reload();
      }, 1500);
    } catch (e) {
      console.error(e);
      showToast('Lỗi khi nạp dữ liệu mẫu mua sắm!', 'error');
    } finally {
      setIsCleaning(false);
    }
  };

  const handleClearEverything = async () => {
    setIsCleaning(true);
    try {
      const fColl = collection; const fGetDocs = getDocs; const fWriteBatch = writeBatch; const fDoc = doc;
      
      // Clear tasks
      const tasksSnap = await fGetDocs(fColl(db, 'tasks'));
      const tasksBatch = fWriteBatch(db);
      let tasksCount = 0;
      tasksSnap.docs.forEach((docSnap) => {
        tasksBatch.delete(fDoc(db, 'tasks', docSnap.id));
        tasksCount++;
      });
      if (tasksCount > 0) {
        await tasksBatch.commit();
      }

      // Clear departments
      const deptsSnap = await fGetDocs(fColl(db, 'departments'));
      const deptsBatch = fWriteBatch(db);
      let deptsCount = 0;
      deptsSnap.docs.forEach((docSnap) => {
        deptsBatch.delete(fDoc(db, 'departments', docSnap.id));
        deptsCount++;
      });
      if (deptsCount > 0) {
        await deptsBatch.commit();
      }

      // Clear assets
      const assetsSnap = await fGetDocs(fColl(db, 'assets'));
      const assetsBatch = fWriteBatch(db);
      let assetsCount = 0;
      assetsSnap.docs.forEach((docSnap) => {
        assetsBatch.delete(fDoc(db, 'assets', docSnap.id));
        assetsCount++;
      });
      if (assetsCount > 0) {
        await assetsBatch.commit();
      }

      // Clear categories
      const catsSnap = await fGetDocs(fColl(db, 'assetCategories'));
      const catsBatch = fWriteBatch(db);
      let catsCount = 0;
      catsSnap.docs.forEach((docSnap) => {
        catsBatch.delete(fDoc(db, 'assetCategories', docSnap.id));
        catsCount++;
      });
      if (catsCount > 0) {
        await catsBatch.commit();
      }

      // Clear purchasingProposals
      const prsSnap = await fGetDocs(fColl(db, 'purchasingProposals'));
      const prsBatch = fWriteBatch(db);
      let prsCount = 0;
      prsSnap.docs.forEach((docSnap) => {
        prsBatch.delete(fDoc(db, 'purchasingProposals', docSnap.id));
        prsCount++;
      });
      if (prsCount > 0) {
        await prsBatch.commit();
      }

      // Clear purchasingSuppliers
      const supSnap = await fGetDocs(fColl(db, 'purchasingSuppliers'));
      const supBatch = fWriteBatch(db);
      let supCount = 0;
      supSnap.docs.forEach((docSnap) => {
        supBatch.delete(fDoc(db, 'purchasingSuppliers', docSnap.id));
        supCount++;
      });
      if (supCount > 0) {
        await supBatch.commit();
      }

      // Clear purchasingPOs
      const posSnap = await fGetDocs(fColl(db, 'purchasingPOs'));
      const posBatch = fWriteBatch(db);
      let posCount = 0;
      posSnap.docs.forEach((docSnap) => {
        posBatch.delete(fDoc(db, 'purchasingPOs', docSnap.id));
        posCount++;
      });
      if (posCount > 0) {
        await posBatch.commit();
      }

      // Clear purchasingPayments
      const paySnap = await fGetDocs(fColl(db, 'purchasingPayments'));
      const payBatch = fWriteBatch(db);
      let payCount = 0;
      paySnap.docs.forEach((docSnap) => {
        payBatch.delete(fDoc(db, 'purchasingPayments', docSnap.id));
        payCount++;
      });
      if (payCount > 0) {
        await payBatch.commit();
      }

      showToast(`Đã reset toàn bộ database thành công: Xóa ${deptsCount} khoa phòng, ${tasksCount} sự vụ, ${assetsCount} tài sản & toàn bộ dữ liệu Mua sắm (PR/PO)!`, 'success');
      setTimeout(() => {
        window.location.reload();
      }, 1500);
    } catch (err: any) {
      console.error(err);
      showToast('Lỗi khi thiết lập lại cơ sở dữ liệu hệ thống', 'error');
    } finally {
      setIsCleaning(false);
      setShowClearEverythingConfirm(false);
    }
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 500000) {
        showToast('Kích thước ảnh quá lớn (tối đa 500KB)', 'error');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoURL(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCleanupBlocks = async () => {
    setIsCleaning(true);
    try {
      const collectionsList = ['departments', 'assetCategories'];
      for (const collName of collectionsList) {
        const snap = await getDocs(collection(db, collName));
        for (const docSnap of snap.docs) {
          const data = docSnap.data();
          const name = data.name || '';
          if (name.includes('Block A') || name.includes('Block B')) {
            await deleteDoc(doc(db, collName, docSnap.id));
          }
        }
      }
      showToast('Đã dọn dẹp các khối Block trùng lặp', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'bulk-cleanup');
    } finally {
      setIsCleaning(false);
      setShowCleanupConfirm(false);
    }
  };

  const handleCleanupData = async () => {
    setIsCleaning(true);
    try {
      const collectionsList = ['assets', 'departments', 'tasks', 'assetCategories', 'users'];
      let totalDeleted = 0;

      const allTasksSnap = await getDocs(collection(db, 'tasks'));
      const assignedUserIds = new Set(allTasksSnap.docs.map(docSnap => docSnap.data().assigneeId).filter(id => !!id));

      for (const collName of collectionsList) {
        const snapshot = await getDocs(collection(db, collName));
        const batch = writeBatch(db);
        let count = 0;

        snapshot.docs.forEach((d) => {
          const data = d.data();
          const id = d.id;
          let shouldDelete = false;

          const isDemoId = id.startsWith('task-') || id.startsWith('dept-') || id.startsWith('user-') || id.startsWith('asset-') || id.startsWith('cat-');
          const hasDemoKeyword = (data.name && /demo|mẫu|test/i.test(data.name)) || 
                               (data.title && /demo|mẫu|test/i.test(data.title)) ||
                               (data.displayName && /demo|mẫu|test/i.test(data.displayName));
          const missingCreatedAt = !data.createdAt && collName !== 'users';
          
          if (isDemoId || hasDemoKeyword || missingCreatedAt) {
            shouldDelete = true;
          }

          if (collName === 'users') {
            const isInactiveUser = !data.departmentId && !assignedUserIds.has(id);
            const isNotAdmin = data.email !== 'nguyendinhtri1987@gmail.com' && data.role !== 'owner' && data.email !== profile.email;
            if (isInactiveUser && isNotAdmin && !hasDemoKeyword && !isDemoId) {
              shouldDelete = true;
            }
          }

          const isDefaultCategory = collName === 'assetCategories' && ['Laptops', 'Monitors', 'Printers', 'Network'].includes(data.name);
          if (isDefaultCategory) shouldDelete = true;

          if (shouldDelete) {
            batch.delete(doc(db, collName, id));
            count++;
          }
        });

        if (count > 0) {
          await batch.commit();
          totalDeleted += count;
        }
      }
      
      showToast(`Đã dọn dẹp sạch ${totalDeleted} bản ghi rác/demo dư thừa.`, 'success');
    } catch (err) {
      console.error(err);
      showToast('Lỗi khi dọn dẹp dữ liệu', 'error');
    } finally {
      setIsCleaning(false);
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;

    setIsSaving(true);
    try {
      await updateDoc(doc(db, 'users', profile.uid), {
        displayName: displayName.trim(),
        photoURL: photoURL
      });
      showToast('Đã lưu thông tin hồ sơ thành công', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${profile.uid}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogoutClick = async () => {
    try {
      await logOut();
      showToast('Đã đăng xuất tài khoản', 'info');
    } catch (err) {
      console.error(err);
      showToast('Không thể đăng xuất', 'error');
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-500">
      {/* Dynamic Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between pb-4 border-b border-zinc-100 gap-4">
        <div>
          <h2 className="text-2xl font-black text-zinc-900 tracking-tight flex items-center gap-2">
            <Sliders className="w-6 h-6 text-tmmc-light" />
            Cấu hình & Thiết lập hệ thống
          </h2>
          <p className="text-xs text-zinc-400 font-medium mt-1">
            Hiệu chỉnh tài khoản cá nhân, xem phân quyền nghiệp vụ và quản trị cơ cấu dữ liệu chuyên sâu.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="px-3 py-1 font-mono text-[10px] tracking-wide border-zinc-200 text-zinc-500 bg-zinc-50">
            ID: {(profile.uid || '').substring(0, 8).toUpperCase()}
          </Badge>
          {isTri && (
            <Badge variant="purple" className="px-3 py-1 text-[10px] uppercase font-black tracking-wide shrink-0">
              <Sparkles className="w-3 h-3 justify-center shrink-0" /> Root Admin
            </Badge>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 items-start">
        {/* Left-Side Settings Navigation Tab Menu & Mini Profile Card */}
        <div className="lg:col-span-1 space-y-6">
          {/* Main Sub-Tab selection navigation */}
          <div className="bg-zinc-100 p-1.5 rounded-none border border-zinc-200/50 shadow-inner space-y-1">
            <p className="text-[10px] font-black text-zinc-400 uppercase tracking-widest px-3 pt-3 pb-2 select-none">
              Danh mục cài đặt
            </p>
            <button
              onClick={() => setActiveSubTab('profile')}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-3 rounded-none text-xs font-black transition-all text-left",
                activeSubTab === 'profile'
                  ? "bg-white text-zinc-950 shadow-sm"
                  : "text-zinc-500 hover:text-zinc-950 hover:bg-white/40"
              )}
            >
              <UserIcon className="w-4 h-4 shrink-0" />
              <span>Hồ sơ cá nhân</span>
            </button>

            {isITStaffOrOwner && (
              <button
                onClick={() => setActiveSubTab('admin')}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-3 rounded-none text-xs font-black transition-all text-left",
                  activeSubTab === 'admin'
                    ? "bg-white text-zinc-950 shadow-sm"
                    : "text-zinc-500 hover:text-zinc-950 hover:bg-white/40"
                )}
              >
                <Database className="w-4 h-4 shrink-0" />
                <span>Quản trị & Nhập xuất</span>
                <Badge variant="outline" className="ml-auto text-[8px] px-1.5 py-0 h-4 border-zinc-200 text-zinc-500">
                  IT
                </Badge>
              </button>
            )}

            <button
              onClick={() => setActiveSubTab('permissions')}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-3 rounded-none text-xs font-black transition-all text-left",
                activeSubTab === 'permissions'
                  ? "bg-white text-zinc-950 shadow-sm"
                  : "text-zinc-500 hover:text-zinc-950 hover:bg-white/40"
              )}
            >
              <Shield className="w-4 h-4 shrink-0" />
              <span>Phân quyền vai trò</span>
              {isTri && (
                <span className="ml-auto w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-sm shadow-emerald-500/50" />
              )}
            </button>
          </div>

          {/* Micro Card displaying current profile status card */}
          <div className="bg-zinc-50 rounded-none border border-zinc-150 p-6 flex flex-col items-center text-center shadow-xs">
            <div className="relative mb-4 group cursor-pointer">
              <div className="w-20 h-20 rounded-full bg-white p-1 shadow-md relative overflow-hidden flex items-center justify-center">
                {photoURL ? (
                  <img 
                    src={photoURL} 
                    alt={profile.displayName} 
                    className="w-full h-full object-cover rounded-full select-none"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-full h-full bg-tmmc-light/10 rounded-full flex items-center justify-center text-tmmc-light text-xl font-black">
                    {profile.displayName ? profile.displayName.charAt(0).toUpperCase() : 'U'}
                  </div>
                )}
                {/* Visual hover highlight container */}
                <label className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all text-white cursor-pointer rounded-full">
                  <Camera className="w-5 h-5 animate-pulse" />
                  <input type="file" className="hidden" accept="image/*" onChange={handleAvatarChange} />
                </label>
              </div>
            </div>

            <h3 className="text-sm font-black text-zinc-900 tracking-tight leading-none mb-1">{profile.displayName}</h3>
            <p className="text-[10px] font-mono text-zinc-400 font-bold mb-4">{extractUsername(profile.email)}</p>

            <div className="w-full space-y-2 text-left pt-4 border-t border-zinc-200/60 text-[10px] font-semibold text-zinc-500">
              <div className="flex items-center justify-between">
                <span>Chức vụ:</span>
                <Badge variant={profile.role === 'owner' ? 'error' : profile.role === 'it_staff' ? 'purple' : profile.role === 'leader' ? 'warning' : 'default'} className="px-2 py-0 h-4 uppercase text-[8px] leading-tight font-black">
                  {profile.role === 'owner' ? 'Admin' : 
                   profile.role === 'it_staff' ? 'IT Staff' :
                   profile.role === 'leader' ? 'Leader' : 
                   profile.role === 'view_only' ? 'View Only' : 'User'}
                </Badge>
              </div>

              <div className="flex items-center justify-between">
                <span>Khoa phòng:</span>
                <span className="font-bold text-zinc-800 text-right max-w-[120px] truncate" title={departments.find(d => d.id === profile.departmentId)?.name || 'Ban điều hành'}>
                  {departments.find(d => d.id === profile.departmentId)?.name || 'Ban điều hành'}
                </span>
              </div>
            </div>

            {/* Logout trigger button */}
            <div className="mt-6 w-full">
              <Button 
                onClick={handleLogoutClick}
                variant="outline" 
                className="w-full h-10 rounded-none text-red-500 border-red-150 bg-white hover:bg-red-50 font-black gap-1.5 text-[10px] uppercase shadow-xs transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" /> Đăng xuất tài khoản
              </Button>
            </div>
          </div>
        </div>

        {/* Right-Side Settings Panels Content based on Active sub-tab */}
        <div className="lg:col-span-3">
          {activeSubTab === 'profile' && (
            <div className="space-y-6">
              {/* Account profile card details */}
              <div className="bg-white border border-zinc-150 rounded-none p-6 sm:p-8 space-y-6 shadow-sm">
                <div className="space-y-1">
                  <h3 className="text-base font-black text-zinc-900 tracking-tight flex items-center gap-1.5">
                    <UserIcon className="w-4 h-4 text-zinc-800" /> Cập nhật Hồ sơ cá nhân
                  </h3>
                  <p className="text-[11px] text-zinc-400 font-medium">Thay đổi tên hiển thị, tải ảnh đại diện và theo dõi mã số tài khoản quản lý.</p>
                </div>

                <form onSubmit={handleUpdateProfile} className="space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5 md:col-span-1">
                      <Input 
                        label="Họ và tên hiển thị" 
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Nhập họ & tên..."
                        className="font-bold h-11 rounded-none border-zinc-200"
                      />
                    </div>
                    <div className="space-y-1.5 md:col-span-1">
                      <Input 
                        label="Mã định danh hệ thống (UID)" 
                        value={profile.uid}
                        disabled
                        className="bg-zinc-50 font-mono text-zinc-400 text-[11px] select-all cursor-not-allowed h-11 rounded-none"
                      />
                    </div>
                  </div>

                  <div className="pt-4 border-t border-zinc-100 flex items-center justify-between">
                    <span className="text-[11px] text-zinc-400 font-bold shrink-0">Bấm lưu để áp dụng thay đổi hiển thị.</span>
                    <Button 
                      disabled={isSaving} 
                      type="submit" 
                      className="h-11 px-6 rounded-none text-xs font-black shadow-md bg-tmmc-dark hover:bg-tmmc-dark/90 font-sans gap-2"
                    >
                      <Save className="w-4 h-4" />
                      {isSaving ? 'ĐANG LƯU...' : 'CẬP NHẬT'}
                    </Button>
                  </div>
                </form>
              </div>

              {/* Change Password Card */}
              <div className="bg-white border border-zinc-150 rounded-none p-6 sm:p-8 space-y-6 shadow-sm">
                <div className="space-y-1">
                  <h3 className="text-base font-black text-zinc-900 tracking-tight flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-[#009EE0]" /> Thay đổi mật khẩu tài khoản
                  </h3>
                  <p className="text-[11px] text-zinc-400 font-medium">
                    Đổi mật khẩu cá nhân để tăng cường bảo mật hệ thống. Mật khẩu mới có hiệu lực tức thì.
                  </p>
                </div>

                <form onSubmit={handleChangePasswordSubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-zinc-700 block">Mật khẩu hiện tại</label>
                    <div className="relative">
                      <input 
                        type={showOldPass ? "text" : "password"} 
                        value={oldPassword}
                        onChange={(e) => setOldPassword(e.target.value)}
                        placeholder="Nhập mật khẩu hiện tại..."
                        className="w-full h-11 px-4 pr-10 rounded-none border border-zinc-200 text-xs font-bold focus:outline-none focus:border-[#009EE0] bg-zinc-50/50"
                      />
                      <button 
                        type="button" 
                        onClick={() => setShowOldPass(!showOldPass)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
                      >
                        {showOldPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-zinc-700 block">Mật khẩu mới</label>
                      <div className="relative">
                        <input 
                          type={showNewPass ? "text" : "password"} 
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Mật khẩu mới (≥ 6 ký tự)..."
                          className="w-full h-11 px-4 pr-10 rounded-none border border-zinc-200 text-xs font-bold focus:outline-none focus:border-[#009EE0] bg-zinc-50/50"
                        />
                        <button 
                          type="button" 
                          onClick={() => setShowNewPass(!showNewPass)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
                        >
                          {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-zinc-700 block">Xác nhận mật khẩu mới</label>
                      <div className="relative">
                        <input 
                          type={showConfirmPass ? "text" : "password"} 
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Nhập lại mật khẩu mới..."
                          className="w-full h-11 px-4 pr-10 rounded-none border border-zinc-200 text-xs font-bold focus:outline-none focus:border-[#009EE0] bg-zinc-50/50"
                        />
                        <button 
                          type="button" 
                          onClick={() => setShowConfirmPass(!showConfirmPass)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
                        >
                          {showConfirmPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-zinc-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div className="text-[10px] text-zinc-400 font-medium">
                      Yêu cầu mật khẩu tối thiểu 6 ký tự. Hãy đảm bảo mật khẩu có đủ độ phức tạp.
                    </div>
                    <Button 
                      disabled={isChangingPass}
                      type="submit"
                      className="h-11 px-6 rounded-none text-xs font-black shadow-md bg-[#009EE0] hover:bg-[#009EE0]/90 text-white gap-2"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      {isChangingPass ? 'ĐANG CẬP NHẬT...' : 'XÁC NHẬN ĐỔI MẬT KHẨU'}
                    </Button>
                  </div>
                </form>
              </div>

              {/* Session Management Card */}
              <div className="bg-white border border-zinc-150 rounded-none p-6 sm:p-8 space-y-6 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="space-y-1">
                    <h3 className="text-base font-black text-zinc-900 tracking-tight flex items-center gap-2">
                      <Clock className="w-4 h-4 text-emerald-600" /> Quản lý phiên đăng nhập (Session)
                    </h3>
                    <p className="text-[11px] text-zinc-400 font-medium">
                      Thông tin giám sát phiên làm việc hiện tại, tự động làm mới và cơ chế bảo mật an toàn.
                    </p>
                  </div>
                  <Badge variant="success" className="px-3 py-1 text-[10px] font-mono rounded-none self-start sm:self-auto">
                    Đang hoạt động
                  </Badge>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-4 rounded-none border border-zinc-100 bg-zinc-50/50 space-y-1">
                    <p className="text-[10px] font-bold text-zinc-400 uppercase">Mã phiên (Session ID)</p>
                    <p className="text-xs font-mono font-bold text-zinc-800 truncate" title={sessionInfo?.sessionId || 'SESS-LOCAL'}>
                      {sessionInfo?.sessionId || 'SESS-LOCAL-TOKEN'}
                    </p>
                  </div>

                  <div className="p-4 rounded-none border border-zinc-100 bg-zinc-50/50 space-y-1">
                    <p className="text-[10px] font-bold text-zinc-400 uppercase">Đăng nhập lúc</p>
                    <p className="text-xs font-bold text-zinc-800">
                      {sessionInfo?.loginAt ? `${new Date(sessionInfo.loginAt).toLocaleTimeString('vi-VN')} - ${new Date(sessionInfo.loginAt).toLocaleDateString('vi-VN')}` : 'Vừa xong'}
                    </p>
                  </div>

                  <div className="p-4 rounded-none border border-zinc-100 bg-zinc-50/50 space-y-1">
                    <p className="text-[10px] font-bold text-zinc-400 uppercase">Hoạt động gần nhất</p>
                    <p className="text-xs font-bold text-emerald-600">
                      {sessionInfo?.lastActive ? new Date(sessionInfo.lastActive).toLocaleTimeString('vi-VN') : 'Vừa xong'}
                    </p>
                  </div>
                </div>

                <div className="pt-2 border-t border-zinc-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs font-bold text-zinc-600">
                  <span className="text-[11px] text-zinc-400 font-normal">
                    Tự động hết hạn sau 4 giờ không thao tác hoặc 24 giờ kể từ lúc đăng nhập.
                  </span>
                  <Button 
                    onClick={handleLogoutClick}
                    variant="outline"
                    className="h-9 px-4 rounded-none text-rose-600 border-rose-200 hover:bg-rose-50 text-[11px] font-bold gap-1.5"
                  >
                    <LogOut className="w-3.5 h-3.5" /> Đăng xuất thiết bị này
                  </Button>
                </div>
              </div>

              {/* Security info tips banner */}
              <div className="bg-tmmc-light/5 rounded-none border border-tmmc-light/20 p-5 flex gap-3 text-indigo-900 leading-normal">
                <AlertCircle className="w-5 h-5 text-tmmc-light shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-extrabold text-xs">Bảo mật tài khoản của bạn</p>
                  <p className="text-[11px] text-tmmc-dark font-medium">
                    Hệ thống tích hợp Cơ chế phân quyền nhiều cấp (RBAC) chặt chẽ. Quyền hạn của bạn được quản lý dựa trên vai trò do quản trị viên cấp phát. Để yêu cầu thêm quyền hạn vui lòng liên hệ anh Nguyễn Đình Trí.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeSubTab === 'admin' && isITStaffOrOwner && (
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
              {/* Group 1: Wipe & Destructive controls */}
              <div className="bg-white border border-zinc-150 rounded-none p-6 sm:p-8 space-y-6 shadow-sm">
                <div className="pb-4 border-b border-zinc-100 flex items-center justify-between">
                  <div className="space-y-1">
                    <h3 className="text-base font-black text-rose-600 tracking-tight flex items-center gap-1.5">
                      <Trash2 className="w-5 h-5" /> 1. Nhóm chức năng: Tiêu hủy &amp; Xóa trống dữ liệu
                    </h3>
                    <p className="text-[11px] text-zinc-500 font-medium">
                      Bấm chọn xóa trống bất kì danh mục dữ liệu nào dưới đây hoặc khôi phục dữ liệu ban đầu về trạng thái trắng.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  {/* Clear Departments */}
                  <div className="p-5 rounded-none border border-zinc-150 bg-zinc-50/20 flex flex-col justify-between gap-4">
                    <div className="space-y-1">
                      <h4 className="text-xs font-bold text-zinc-900 flex items-center gap-1.5">
                        <Building2 className="w-4 h-4 text-rose-500" /> Khoa phòng
                      </h4>
                      <p className="text-[10px] text-zinc-500 leading-relaxed font-semibold">
                        Xóa sạch toàn bộ cấu trúc cơ cấu tổ chức khoa phòng, sơ đồ tầng lầu và tòa nhà hiện có.
                      </p>
                    </div>
                    <Button 
                      onClick={() => setShowClearDeptsConfirm(true)}
                      disabled={isCleaning}
                      variant="outline"
                      className="w-full h-10 px-4 rounded-none text-[10px] font-black hover:bg-rose-50 hover:text-rose-600 border-zinc-200 transition-all text-red-600"
                    >
                      XÓA KHOA PHÒNG
                    </Button>
                  </div>

                  {/* Clear Tasks */}
                  <div className="p-5 rounded-none border border-zinc-150 bg-zinc-50/20 flex flex-col justify-between gap-4">
                    <div className="space-y-1">
                      <h4 className="text-xs font-bold text-zinc-900 flex items-center gap-1.5">
                        <Boxes className="w-4 h-4 text-rose-500" /> Sự vụ / Biểu sự cố
                      </h4>
                      <p className="text-[10px] text-zinc-500 leading-relaxed font-semibold">
                        Xóa sạch toàn bộ danh sách các sự cố kỹ thuật hạ tầng CNTT và tiến trình công việc đã tiếp nhận.
                      </p>
                    </div>
                    <Button 
                      onClick={() => setShowClearTasksConfirm(true)}
                      disabled={isCleaning}
                      variant="outline"
                      className="w-full h-10 px-4 rounded-none text-[10px] font-black hover:bg-rose-50 hover:text-rose-600 border-zinc-200 transition-all text-red-600"
                    >
                      XÓA SỰ VỤ
                    </Button>
                  </div>

                  {/* Clear Assets */}
                  <div className="p-5 rounded-none border border-zinc-150 bg-zinc-50/20 flex flex-col justify-between gap-4">
                    <div className="space-y-1">
                      <h4 className="text-xs font-bold text-zinc-900 flex items-center gap-1.5">
                        <FileSpreadsheet className="w-4 h-4 text-rose-500" /> Tài sản
                      </h4>
                      <p className="text-[10px] text-zinc-500 leading-relaxed font-semibold">
                        Xóa sạch danh mục tất cả mọi thiết bị máy tính, linh kiện phần cứng công nghệ và phân loại tài sản.
                      </p>
                    </div>
                    <Button 
                      onClick={() => setShowClearAssetsConfirm(true)}
                      disabled={isCleaning}
                      variant="outline"
                      className="w-full h-10 px-4 rounded-none text-[10px] font-black hover:bg-rose-50 hover:text-rose-600 border-zinc-200 transition-all text-red-600"
                    >
                      XÓA TÀI SẢN
                    </Button>
                  </div>

                  {/* Clear Purchasing */}
                  <div className="p-5 rounded-none border border-zinc-150 bg-zinc-50/20 flex flex-col justify-between gap-4">
                    <div className="space-y-1">
                      <h4 className="text-xs font-bold text-zinc-900 flex items-center gap-1.5">
                        <ShoppingCart className="w-4 h-4 text-rose-500" /> Yêu cầu Mua sắm
                      </h4>
                      <p className="text-[10px] text-zinc-500 leading-relaxed font-semibold">
                        Xóa sạch toàn bộ đề xuất PR, đơn hàng PO, thông tin đối tác cung ứng và lịch sử thanh toán liên quan.
                      </p>
                    </div>
                    <Button 
                      onClick={() => setShowClearPurchasingConfirm(true)}
                      disabled={isCleaning}
                      variant="outline"
                      className="w-full h-10 px-4 rounded-none text-[10px] font-black hover:bg-rose-50 hover:text-rose-600 border-zinc-200 transition-all text-red-600"
                    >
                      XÓA MUA SẮM (PR/PO)
                    </Button>
                  </div>
                </div>

                {/* Reset everything danger alert area */}
                <div className="bg-red-50/80 rounded-none border border-red-150 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-red-900 leading-normal">
                  <div className="flex gap-3">
                    <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="font-extrabold text-xs">Vùng nguy hiểm: Thiết lập lại toàn viện (Hard Reset)</p>
                      <p className="text-[10px] text-red-700 font-medium font-semibold">
                        Hành động này sẽ thực hiện tiêu hủy đồng loạt toàn bộ mọi danh mục dữ liệu chính gồm: Khoa phòng, Sự vụ, Tài sản, và các Yêu cầu Mua sắm (PR/PO) để làm sạch hoàn toàn hệ thống.
                      </p>
                    </div>
                  </div>
                  <Button
                    onClick={() => setShowClearEverythingConfirm(true)}
                    disabled={isCleaning}
                    className="h-10 px-5 text-[10px] font-black rounded-none bg-red-600 hover:bg-red-700 text-white shadow-sm flex items-center gap-1.5 whitespace-nowrap self-start sm:self-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> XÓA SẠCH DATABASE
                  </Button>
                </div>
              </div>

              {/* Group 2: CSV/Excel Imports */}
              <div className="bg-white border border-zinc-150 rounded-none p-6 sm:p-8 space-y-6 shadow-sm">
                <div className="pb-4 border-b border-zinc-100">
                  <h3 className="text-base font-black text-emerald-600 tracking-tight flex items-center gap-1.5">
                    <FileSpreadsheet className="w-5 h-5 text-emerald-600" /> 2. Nhóm chức năng: Nhập dữ liệu từ Excel (CSV)
                  </h3>
                  <p className="text-[11px] text-zinc-500 font-medium leading-relaxed">
                    Tải tệp tin Excel/CSV mẫu chứa Danh sách Khoa phòng, Sự vụ CNTT, hoặc Thiết bị tài sản của đơn vị lên máy chủ hệ thống nhanh chóng.
                  </p>
                </div>

                <CSVImporter currentUser={profile} onImportComplete={() => showToast('Đã nhập tập tin dữ liệu thành công!', 'success')} />
              </div>

              {/* Group 3: Demo Data Seeding */}
              <div className="bg-white border border-zinc-150 rounded-none p-6 sm:p-8 space-y-6 shadow-sm">
                <div className="pb-4 border-b border-zinc-100">
                  <h3 className="text-base font-black text-tmmc-light tracking-tight flex items-center gap-1.5">
                    <PlusCircle className="w-5 h-5 text-tmmc-light" /> 3. Nhóm chức năng: Thiết lập &amp; Nạp dữ liệu mẫu nhanh
                  </h3>
                  <p className="text-[11px] text-zinc-500 font-medium leading-relaxed">
                    Khởi tạo dữ liệu mẫu mô phỏng nhanh giúp trực quan hóa toàn bộ quy trình vận hành nghiên cứu thử nghiệm Mua sắm.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="p-5 rounded-none border border-indigo-150 bg-tmmc-light/10/10 flex flex-col justify-between gap-4">
                    <div className="space-y-1">
                      <h4 className="text-xs font-bold text-zinc-900 flex items-center gap-1.5">
                        <ShoppingCart className="w-4 h-4 text-tmmc-light" /> Nạp Dữ liệu Mẫu Mua sắm (PR/PO)
                      </h4>
                      <p className="text-[10px] text-zinc-500 leading-relaxed font-semibold">
                        Khởi tạo tức thì các hồ sơ đề xuất mua sắm PR mẫu, liên kết đơn đặt hàng PO, nhà cung cấp uy tín và hóa đơn thanh toán đối soát tự động.
                      </p>
                    </div>
                    <Button 
                      onClick={handleSeedPurchasingDemoData}
                      disabled={isCleaning}
                      className="w-full h-11 px-4 rounded-none text-xs bg-tmmc-dark hover:bg-tmmc-dark text-white font-black transition-all flex items-center justify-center gap-1.5"
                    >
                      <PlusCircle className="w-4 h-4" /> NẠP DỮ LIỆU MẪU MUA SẮM (PR/PO)
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeSubTab === 'permissions' && (
            <div className="space-y-6">
              {/* Cây Phân quyền Hệ thống */}
              <div className="bg-white border border-zinc-150 rounded-none p-6 sm:p-8 space-y-6 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-zinc-100">
                  <div className="space-y-1">
                    <h3 className="text-base font-black text-zinc-900 tracking-tight flex items-center gap-1.5">
                      <FolderTree className="w-5 h-5 text-tmmc-light" /> Phân quyền chức năng
                    </h3>
                    <p className="text-[11px] text-zinc-400 font-medium">
                      Hệ thống phân quyền phân rã chi tiết từng chức năng nhỏ thành 3 hành động con (Xem, Sửa, Xóa), ánh xạ trực quan đến từng màn hình/tab giao diện cụ thể.
                    </p>
                  </div>
                </div>

                {!isTri && (
                  <div className="bg-amber-50/75 rounded-none border border-amber-200 p-4 flex gap-3 text-amber-800 text-xs font-bold items-start leading-normal">
                    <Lock className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-extrabold text-xs">Chế độ Xem Phân Quyền (Chỉ Xem)</p>
                      <p className="font-medium text-amber-700/90 text-[11px] mt-0.5">
                        Bạn đang xem tài liệu cấu hình của hệ thống. Chỉ tài khoản quản trị viên tối cấp của anh Nguyễn Đình Trí mới có quyền ghi và sửa đổi ma trận này.
                      </p>
                    </div>
                  </div>
                )}

                {/* Thanh 1: Thiết lập vai trò */}
                <div className="flex flex-col md:flex-row md:items-center justify-start gap-4 bg-zinc-50 p-5 rounded-none border border-zinc-150/70">
                  <div className="flex-1 space-y-1.5">
                    <label className="text-[9px] font-black text-zinc-400 uppercase tracking-widest block">Nhóm vai trò điều chỉnh</label>
                    <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                      <select 
                        value={selectedRole}
                        onChange={(e) => setSelectedRole(e.target.value)}
                        className="flex-1 h-11 text-xs font-black text-zinc-900 bg-white border border-zinc-200 rounded-none px-3 cursor-pointer hover:border-zinc-350 transition-all focus:ring-0 outline-none shadow-xs min-w-[200px]"
                      >
                        {dynamicRoles.map(role => (
                          <option key={role.id} value={role.id}>{role.name}</option>
                        ))}
                      </select>

                      {isTri && (
                        <div className="flex gap-1.5 shrink-0">
                          {/* Button Thêm Nhóm */}
                          <button
                            type="button"
                            onClick={() => setIsAddRoleModalOpen(true)}
                            className="h-11 px-3 bg-white border border-zinc-200 rounded-none hover:bg-emerald-50 hover:text-emerald-600 hover:border-emerald-200 text-zinc-700 transition-all flex items-center justify-center gap-1.5 shadow-xs text-xs font-bold whitespace-nowrap select-none"
                            title="Thêm nhóm vai trò mới"
                          >
                            <Plus className="w-4 h-4 text-emerald-500 shrink-0" /> Thêm Nhóm
                          </button>

                          {/* Button Sửa Tên Nhóm */}
                          <button
                            type="button"
                            onClick={() => {
                              setEditRoleNameVal(localPermissions[selectedRole]?.name || DEFAULT_ROLE_PERMISSIONS[selectedRole]?.name || selectedRole);
                              setIsEditRoleModalOpen(true);
                            }}
                            className="h-11 px-3 bg-white border border-zinc-200 rounded-none hover:bg-amber-50 hover:text-amber-600 hover:border-amber-200 text-zinc-700 transition-all flex items-center justify-center gap-1.5 shadow-xs text-xs font-bold whitespace-nowrap select-none"
                            title="Đổi tên nhóm vai trò hiện tại"
                          >
                            <Pencil className="w-4 h-4 text-amber-500 shrink-0" /> Sửa Tên
                          </button>

                          {/* Button Xóa Nhóm */}
                          <button
                            type="button"
                            disabled={['owner', 'it_staff', 'leader', 'member', 'view_only'].includes(selectedRole)}
                            onClick={() => setIsDeleteRoleConfirmOpen(true)}
                            className="h-11 px-3 bg-white border border-zinc-200 rounded-none hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 text-zinc-700 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white disabled:hover:text-zinc-700 disabled:hover:border-zinc-200 transition-all flex items-center justify-center gap-1.5 shadow-xs text-xs font-bold whitespace-nowrap select-none"
                            title={['owner', 'it_staff', 'leader', 'member', 'view_only'].includes(selectedRole) ? "Không thể xóa nhóm vai trò mặc định của hệ thống" : "Xóa nhóm vai trò hiện tại"}
                          >
                            <Trash2 className="w-4 h-4 text-rose-500 shrink-0" /> Xóa
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Thanh 2: Tìm kiếm quyền & Mở rộng/Thu gọn */}
                <div className="flex flex-col sm:flex-row gap-3 bg-zinc-50/50 p-4 rounded-none border border-zinc-150/70 items-center">
                  <div className="relative flex-1 w-full">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
                    <input 
                      type="text"
                      placeholder="Tìm nhanh phân hệ, chức năng hoặc quyền hành động (ví dụ: PR, PO, khoa, vật tư, hấp sấy...)"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full h-11 pl-9 pr-3 text-xs font-medium text-zinc-900 bg-white border border-zinc-200 rounded-none hover:border-zinc-350 focus:border-zinc-400 outline-none transition-all shadow-xs"
                    />
                  </div>

                  <div className="flex gap-2 w-full sm:w-auto shrink-0">
                    <button 
                      onClick={() => {
                        const next: Record<string, boolean> = {};
                        PERMISSION_TREE.forEach(m => {
                          next[m.id] = true;
                          m.children?.forEach(c => { next[c.id] = true; });
                        });
                        setExpandedNodes(next);
                      }}
                      className="h-11 px-4 flex-1 sm:flex-none text-xs font-extrabold text-zinc-700 bg-white border border-zinc-200 rounded-none hover:bg-zinc-50 hover:text-zinc-900 active:bg-zinc-100 transition-all shadow-xs flex items-center justify-center gap-1.5 select-none whitespace-nowrap"
                    >
                      Mở rộng hết
                    </button>
                    <button 
                      onClick={() => setExpandedNodes({})}
                      className="h-11 px-4 flex-1 sm:flex-none text-xs font-extrabold text-zinc-700 bg-white border border-zinc-200 rounded-none hover:bg-zinc-50 hover:text-zinc-900 active:bg-zinc-100 transition-all shadow-xs flex items-center justify-center gap-1.5 select-none whitespace-nowrap"
                    >
                      Thu gọn hết
                    </button>
                  </div>
                </div>

                {isLoadingPerms ? (
                  <div className="py-12 flex flex-col items-center justify-center text-zinc-400 font-bold text-xs uppercase tracking-widest animate-pulse gap-3">
                    <RefreshCw className="w-6 h-6 animate-spin text-tmmc-light" />
                    <span>Đang tải ma trận phân quyền...</span>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {(() => {
                      const currentObj = localPermissions[selectedRole] || DEFAULT_ROLE_PERMISSIONS[selectedRole] || {};

                      // Lấy trạng thái check của một nút bất kỳ trong cây (All, Partially, None)
                      const getCheckState = (nodeId: string) => {
                        const leafKeys = getDescendantPermissionKeys(nodeId);
                        if (leafKeys.length === 0) {
                          return currentObj[nodeId] ? 'all' : 'none';
                        }
                        const checkedCount = leafKeys.filter(k => !!currentObj[k]).length;
                        if (checkedCount === leafKeys.length) return 'all';
                        if (checkedCount > 0) return 'partially';
                        return 'none';
                      };

                      // Xử lý bật/tắt check nút (Thừa kế quyền cha -> quyền con)
                      const handleToggleNode = (nodeId: string) => {
                        if (!isTri) {
                          showToast('Chỉ duy nhất anh Nguyễn Đình Trí mới được phép sửa đổi phân quyền hệ thống!', 'error');
                          return;
                        }

                        const state = getCheckState(nodeId);
                        const leafKeys = getDescendantPermissionKeys(nodeId);

                        setLocalPermissions(prev => {
                          const roleObj = prev[selectedRole] || DEFAULT_ROLE_PERMISSIONS[selectedRole] || {};
                          const updated = { ...roleObj };

                          if (leafKeys.length === 0) {
                            updated[nodeId] = !roleObj[nodeId];
                          } else {
                            const targetVal = state !== 'all';
                            leafKeys.forEach(k => {
                              updated[k] = targetVal;
                            });
                          }

                          return {
                            ...prev,
                            [selectedRole]: updated
                          };
                        });
                      };

                      // Vẽ checkbox tùy chỉnh
                      const renderCheckbox = (state: 'all' | 'partially' | 'none', onClick: () => void) => {
                        return (
                          <div 
                            onClick={(e) => {
                              e.stopPropagation();
                              onClick();
                            }}
                            className={cn(
                              "w-5 h-5 rounded-none border flex items-center justify-center cursor-pointer transition-all shrink-0 select-none",
                              state === 'all' 
                                ? "bg-tmmc-dark border-tmmc-dark text-white shadow-xs hover:bg-tmmc-dark/90" 
                                : state === 'partially'
                                  ? "bg-tmmc-light/15 border-tmmc-light/40 text-tmmc-dark hover:bg-blue-200"
                                  : "border-zinc-300 bg-white hover:border-zinc-450"
                            )}
                          >
                            {state === 'all' && (
                              <svg className="w-3.5 h-3.5 stroke-[3]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                              </svg>
                            )}
                            {state === 'partially' && (
                              <div className="w-2 h-0.5 bg-tmmc-dark rounded-xs" />
                            )}
                          </div>
                        );
                      };

                      // Kiểm tra xem nút có khớp từ khóa tìm kiếm không
                      const checkMatchesSearch = (node: any): boolean => {
                        if (!searchQuery) return true;
                        const lowerQuery = searchQuery.toLowerCase();
                        const matchSelf = node.title.toLowerCase().includes(lowerQuery) || 
                                          (node.description && node.description.toLowerCase().includes(lowerQuery)) ||
                                          (node.screen && node.screen.toLowerCase().includes(lowerQuery));
                        if (matchSelf) return true;
                        if (node.children) {
                          return node.children.some((child: any) => checkMatchesSearch(child));
                        }
                        return false;
                      };

                      // Đệ quy vẽ cây quyền hạn
                      return PERMISSION_TREE.map((moduleNode) => {
                        if (!checkMatchesSearch(moduleNode)) return null;

                        const isModuleExpanded = searchQuery ? true : !!expandedNodes[moduleNode.id];
                        const moduleCheckState = getCheckState(moduleNode.id);

                        return (
                          <div key={moduleNode.id} className="border border-zinc-150 rounded-none bg-white overflow-hidden shadow-xs">
                            {/* CẤP 0: PHÂN HỆ LỚN (Module) */}
                            <div 
                              onClick={() => {
                                setExpandedNodes(prev => ({ ...prev, [moduleNode.id]: !prev[moduleNode.id] }));
                              }}
                              className="bg-zinc-50 hover:bg-zinc-100/70 p-4 flex items-center justify-between cursor-pointer border-b border-zinc-100 select-none transition-all"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                {isModuleExpanded ? (
                                  <ChevronDown className="w-4.5 h-4.5 text-zinc-500 shrink-0" />
                                ) : (
                                  <ChevronRight className="w-4.5 h-4.5 text-zinc-500 shrink-0" />
                                )}
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-xs font-black text-zinc-900 tracking-tight leading-tight">{moduleNode.title}</span>
                                    {moduleNode.screen && (
                                      <span className="text-[9px] bg-tmmc-light/10 text-tmmc-dark border border-tmmc-light/20 px-2 py-0.5 rounded-none font-bold shrink-0">
                                        {moduleNode.screen}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-3">
                                <span className="text-[10px] font-bold text-zinc-400 hidden sm:inline">Chọn nhanh cả phân hệ</span>
                                {renderCheckbox(moduleCheckState, () => handleToggleNode(moduleNode.id))}
                              </div>
                            </div>

                            {/* CẤP 1 & 2: CHI TIẾT CHỨC NĂNG VÀ HÀNH ĐỘNG */}
                            {isModuleExpanded && moduleNode.children && (
                              <div className="p-4 bg-white divide-y divide-zinc-100 space-y-4">
                                {moduleNode.children.map((groupNode) => {
                                  if (!checkMatchesSearch(groupNode)) return null;

                                  const isGroupExpanded = searchQuery ? true : !!expandedNodes[groupNode.id];
                                  const groupCheckState = getCheckState(groupNode.id);

                                  return (
                                    <div key={groupNode.id} className="pt-4 first:pt-0 space-y-3">
                                      {/* Cấu trúc dòng của một Chức năng nhỏ */}
                                      <div 
                                        onClick={() => {
                                          setExpandedNodes(prev => ({ ...prev, [groupNode.id]: !prev[groupNode.id] }));
                                        }}
                                        className="flex items-center justify-between p-2 rounded-none hover:bg-zinc-50/50 cursor-pointer select-none transition-all"
                                      >
                                        <div className="flex items-center gap-2.5 min-w-0">
                                          {isGroupExpanded ? (
                                            <ChevronDown className="w-4 h-4 text-zinc-400 shrink-0" />
                                          ) : (
                                            <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
                                          )}
                                          {isGroupExpanded ? (
                                            <FolderOpen className="w-4 h-4 text-amber-500 shrink-0" />
                                          ) : (
                                            <Folder className="w-4 h-4 text-amber-500 shrink-0" />
                                          )}
                                          <div className="min-w-0">
                                            <div className="flex flex-wrap items-center gap-2">
                                              <span className="text-[11px] font-extrabold text-zinc-800 leading-tight">{groupNode.title}</span>
                                              {groupNode.screen && (
                                                <span className="text-[9px] bg-amber-50 text-amber-700 border border-amber-100 px-1.5 py-0.25 rounded font-extrabold shrink-0">
                                                  {groupNode.screen}
                                                </span>
                                              )}
                                            </div>
                                          </div>
                                        </div>

                                        <div className="flex items-center gap-2">
                                          <span className="text-[9px] font-bold text-zinc-400 hidden md:inline">Chọn nhanh chức năng</span>
                                          {renderCheckbox(groupCheckState, () => handleToggleNode(groupNode.id))}
                                        </div>
                                      </div>

                                      {/* CẤP 2: 3 HÀNH ĐỘNG CON (Xem, Sửa, Xóa) */}
                                      {isGroupExpanded && groupNode.children && (
                                        <div className="ml-6 sm:ml-8 pl-1 grid grid-cols-1 md:grid-cols-3 gap-3">
                                          {groupNode.children.map((actionNode) => {
                                            const actionVal = !!currentObj[actionNode.id];
                                            
                                            // Xác định màu sắc & icon tương ứng với loại hành động
                                            const isView = actionNode.id.endsWith('_view');
                                            const isEdit = actionNode.id.endsWith('_edit');
                                            const isDelete = actionNode.id.endsWith('_delete');

                                            let activeBg = "bg-zinc-50/30 border-zinc-200";
                                            let iconColor = "text-zinc-400";
                                            let badgeText = "Xóa";
                                            let badgeStyle = "bg-rose-50 border-rose-100 text-rose-700";
                                            let ActionIcon = Trash2;

                                            if (isView) {
                                              ActionIcon = Eye;
                                              badgeText = "Xem";
                                              badgeStyle = "bg-tmmc-light/10 border-tmmc-light/20 text-tmmc-dark";
                                              iconColor = actionVal ? "text-tmmc-light" : "text-zinc-400";
                                              activeBg = actionVal ? "bg-tmmc-light/10/10 border-tmmc-light/20" : "bg-white border-zinc-150 hover:bg-zinc-50/30";
                                            } else if (isEdit) {
                                              ActionIcon = Pencil;
                                              badgeText = "Sửa";
                                              badgeStyle = "bg-amber-50 border-amber-100 text-amber-700";
                                              iconColor = actionVal ? "text-amber-600" : "text-zinc-400";
                                              activeBg = actionVal ? "bg-amber-50/10 border-amber-200" : "bg-white border-zinc-150 hover:bg-zinc-50/30";
                                            } else if (isDelete) {
                                              ActionIcon = Trash2;
                                              badgeText = "Xóa";
                                              badgeStyle = "bg-rose-50 border-rose-100 text-rose-700";
                                              iconColor = actionVal ? "text-rose-600" : "text-zinc-400";
                                              activeBg = actionVal ? "bg-rose-50/10 border-rose-200" : "bg-white border-zinc-150 hover:bg-zinc-50/30";
                                            }

                                            return (
                                              <div 
                                                key={actionNode.id}
                                                onClick={() => handleToggleNode(actionNode.id)}
                                                className={cn(
                                                  "p-3 rounded-none border transition-all flex items-start gap-2.5 cursor-pointer select-none",
                                                  activeBg
                                                )}
                                              >
                                                <div 
                                                  onClick={(e) => {
                                                    e.stopPropagation();
                                                    handleToggleNode(actionNode.id);
                                                  }}
                                                  className="mt-0.5 shrink-0"
                                                >
                                                  {renderCheckbox(actionVal ? 'all' : 'none', () => {})}
                                                </div>

                                                <div className="space-y-1 min-w-0">
                                                  <div className="flex items-center gap-1.5">
                                                    <ActionIcon className={cn("w-3.5 h-3.5", iconColor)} />
                                                    <span className={cn("text-[9px] border px-1.5 py-0.25 rounded font-black uppercase shrink-0", badgeStyle)}>
                                                      {badgeText}
                                                    </span>
                                                    <span className="text-[10px] font-black text-zinc-900 leading-none truncate">{actionNode.title}</span>
                                                  </div>
                                                  <p className="text-[9px] text-zinc-400 font-medium leading-relaxed">
                                                    {actionNode.description}
                                                  </p>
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
                      }).filter(Boolean);
                    })()}
                  </div>
                )}

                {isTri && !isLoadingPerms && (
                  <div className="pt-6 border-t border-zinc-100 flex justify-end">
                    <Button 
                      onClick={() => handleSaveRolePermissions(selectedRole)}
                      className="h-12 px-8 rounded-none font-black text-xs gap-2 shadow-md bg-tmmc-dark hover:bg-tmmc-dark/90 hover:scale-[1.01] active:scale-[0.99] transition-all flex items-center justify-center text-white select-none animate-fade-in whitespace-nowrap"
                    >
                      <Save className="w-4 h-4 shrink-0" /> LƯU CẤU HÌNH QUYỀN
                    </Button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Confirmation Modals */}
      <ConfirmModal 
        isOpen={showCleanupConfirm}
        onClose={() => setShowCleanupConfirm(false)}
        onConfirm={handleCleanupData}
        title="Dọn dẹp hệ thống"
        message="Bạn có chắc chắn muốn dọn dẹp hệ thống? Hành động này sẽ xóa các bản ghi demo, nhiệm vụ cũ không tên và người dùng không có đơn vị công tác."
        confirmText="Dọn dẹp ngay"
        variant="danger"
      />
      <ConfirmModal 
        isOpen={showClearDeptsConfirm}
        onClose={() => setShowClearDeptsConfirm(false)}
        onConfirm={handleClearDepartments}
        title="Xóa Sạch Danh Mục Khoa Phòng"
        message="Hành động này sẽ xóa hoàn toàn tất cả dữ liệu danh mục Khoa phòng hiện có trong hệ thống và không thể hoàn tác."
        confirmText="Đồng ý xóa"
        variant="danger"
      />
      <ConfirmModal 
        isOpen={showClearTasksConfirm}
        onClose={() => setShowClearTasksConfirm(false)}
        onConfirm={handleClearTasks}
        title="Xóa Sạch Danh Sách Sự Vụ"
        message="Hành động này sẽ xóa hoàn toàn tất cả danh sách các Sự cố kỹ thuật và việc làm hiện có trên cơ sở dữ liệu và không thể hoàn tác."
        confirmText="Đồng ý xóa"
        variant="danger"
      />
      <ConfirmModal 
        isOpen={showClearAssetsConfirm}
        onClose={() => setShowClearAssetsConfirm(false)}
        onConfirm={handleClearAssets}
        title="Xóa Sạch Danh Mục Tài Sản CNTT"
        message="Hành động này sẽ xóa hoàn toàn danh mục mọi thiết bị công nghệ cùng các loại nhóm tài sản hiện có trong cơ sở dữ liệu và không thể hoàn tác."
        confirmText="Đồng ý xóa"
        variant="danger"
      />
      <ConfirmModal 
        isOpen={showClearPurchasingConfirm}
        onClose={() => setShowClearPurchasingConfirm(false)}
        onConfirm={handleClearPurchasing}
        title="Xóa Sạch Dữ Liệu Mua Sắm (PR/PO)"
        message="Hành động này sẽ xóa hoàn toàn tất cả các Phiếu yêu cầu PR, đơn đặt hàng PO, đối tác Nhà cung cấp và lịch sử đề nghị thanh toán hiện có trong cơ sở dữ liệu và không thể hoàn tác."
        confirmText="Xác nhận xóa sạch"
        variant="danger"
      />
      <ConfirmModal 
        isOpen={showClearEverythingConfirm}
        onClose={() => setShowClearEverythingConfirm(false)}
        onConfirm={handleClearEverything}
        title="RESET TOÀN BỘ CƠ SỞ DỮ LIỆU"
        message="CỢC KÌ NGUY HIỂM: Hành động này sẽ xóa sạch đồng loạt TOÀN BỘ Khoa phòng, Sự vụ, và Tài sản hiện có khỏi hệ thống của bạn và không thể khôi phục tự động. Bạn chắc chắn muốn reset?"
        confirmText="Bắt đầu xóa toàn bộ"
        variant="danger"
      />

      {/* MODAL THÊM NHÓM VAI TRÒ */}
      <Modal 
        isOpen={isAddRoleModalOpen} 
        onClose={() => setIsAddRoleModalOpen(false)} 
        title="Thêm nhóm vai trò mới"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleAddRoleGroup} className="space-y-4">
          <Input 
            label="Tên nhóm vai trò" 
            placeholder="VD: Kế toán trưởng, Nhân viên kho..." 
            value={newRoleName}
            onChange={e => setNewRoleName(e.target.value)}
            required
            disabled={isSubmittingRole}
          />
          <Input 
            label="Mã định danh ID (Tùy chọn)" 
            placeholder="VD: ke_toan_truong (Tự sinh nếu bỏ trống)" 
            value={newRoleId}
            onChange={e => setNewRoleId(e.target.value)}
            disabled={isSubmittingRole}
            helperText="Sử dụng chữ thường không dấu và dấu gạch dưới để làm mã bảo mật."
          />
          <div className="space-y-1.5 w-full">
            <label className="text-[10px] font-semibold text-zinc-500 uppercase tracking-widest block font-sans">
              Kế thừa quyền ban đầu từ
            </label>
            <select
              value={inheritFromRoleId}
              onChange={e => setInheritFromRoleId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-none border border-zinc-200 bg-white focus:outline-none focus:ring-1 focus:ring-zinc-950 focus:border-zinc-950 transition-all text-xs font-medium cursor-pointer"
              disabled={isSubmittingRole}
            >
              {dynamicRoles.map(r => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
            <p className="text-[10px] text-zinc-400 font-medium">
              Nhóm vai trò mới sẽ tự động thừa hưởng toàn bộ ma trận phân quyền hiện có từ nhóm này để tránh phải tích lại từ đầu.
            </p>
          </div>

          <div className="flex gap-2.5 pt-4 border-t border-zinc-100">
            <Button 
              variant="secondary" 
              className="flex-1 h-11" 
              type="button" 
              onClick={() => setIsAddRoleModalOpen(false)}
              disabled={isSubmittingRole}
            >
              Hủy bỏ
            </Button>
            <Button 
              className="flex-1 h-11 bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600 font-black" 
              type="submit"
              disabled={isSubmittingRole}
            >
              {isSubmittingRole ? 'Đang khởi tạo...' : 'Xác nhận tạo'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL SỬA TÊN VAI TRÒ */}
      <Modal 
        isOpen={isEditRoleModalOpen} 
        onClose={() => setIsEditRoleModalOpen(false)} 
        title="Đổi tên nhóm vai trò"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleEditRoleGroup} className="space-y-4">
          <Input 
            label="Tên vai trò mới" 
            placeholder="Nhập tên hiển thị mới cho vai trò..." 
            value={editRoleNameVal}
            onChange={e => setEditRoleNameVal(e.target.value)}
            required
            disabled={isSubmittingRole}
          />
          <div className="flex gap-2.5 pt-4 border-t border-zinc-100">
            <Button 
              variant="secondary" 
              className="flex-1 h-11" 
              type="button" 
              onClick={() => setIsEditRoleModalOpen(false)}
              disabled={isSubmittingRole}
            >
              Hủy
            </Button>
            <Button 
              className="flex-1 h-11 bg-amber-500 hover:bg-amber-600 text-white border-amber-500 font-black" 
              type="submit"
              disabled={isSubmittingRole}
            >
              {isSubmittingRole ? 'Đang lưu...' : 'Lưu tên mới'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL CONFIRM XÓA VAI TRÒ */}
      <ConfirmModal 
        isOpen={isDeleteRoleConfirmOpen}
        onClose={() => setIsDeleteRoleConfirmOpen(false)}
        onConfirm={handleDeleteRoleGroup}
        title="Xóa nhóm vai trò"
        message={`Bạn có chắc chắn muốn xóa vĩnh viễn nhóm vai trò [${dynamicRoles.find(r => r.id === selectedRole)?.name || selectedRole}]? Toàn bộ ma trận quyền của nhóm này sẽ bị loại bỏ khỏi hệ thống. Hành động này không thể hoàn tác.`}
        confirmText="Xóa nhóm này"
        variant="danger"
      />
    </div>
  );
};
