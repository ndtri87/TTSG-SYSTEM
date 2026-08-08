import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { cn, ensureEmail, extractUsername, getTreeSortedDepartments } from '../lib/utils';
import { UserProfile, Department, UserRole } from '../types';
import { Card, Badge, Button, Select, SearchableSelect, SearchableMultiSelect, Input, Modal, Textarea, ConfirmModal } from './UI';
import { Users, Building2, UserPlus, ShieldAlert, ShieldCheck, Shield, Plus, Edit, Trash2, ChevronRight, Layers, Home } from 'lucide-react';
import { doc, updateDoc, collection, addDoc, serverTimestamp, setDoc, deleteDoc } from 'firebase/firestore';
import { db, handleFirestoreError } from '../lib/firebase';
import { OperationType } from '../types';
import { useToast } from './Toast';
import { useDatabase } from './FirebaseProvider';
import { AVAILABLE_ROLES, DEFAULT_ROLE_PERMISSIONS } from '../lib/permissions';
import { initializeApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, updateProfile, signOut } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

interface TeamManagementProps {
  users: UserProfile[];
  departments: Department[];
  currentUser: UserProfile;
  initialTab?: 'members' | 'departments';
}

export const TeamManagement: React.FC<TeamManagementProps> = ({ users, departments, currentUser, initialTab = 'members' }) => {
  const { showToast } = useToast();
  const { rolePermissions } = useDatabase();

  const dynamicRoles = React.useMemo(() => {
    const rolesMap = new Map<string, string>();
    AVAILABLE_ROLES.forEach(r => {
      rolesMap.set(r.id, rolePermissions[r.id]?.name || DEFAULT_ROLE_PERMISSIONS[r.id]?.name || r.name);
    });
    Object.keys(rolePermissions).forEach(key => {
      if (!rolesMap.has(key)) {
        rolesMap.set(key, rolePermissions[key].name || key);
      }
    });
    return Array.from(rolesMap.entries()).map(([id, name]) => ({ id, name }));
  }, [rolePermissions]);

  const dynamicRoleOptions = React.useMemo(() => {
    return dynamicRoles.map(dr => ({
      label: dr.name,
      value: dr.id
    }));
  }, [dynamicRoles]);

  const isTri = currentUser.email === 'nguyendinhtri1987@gmail.com' || 
                currentUser.email === 'trind@bvtamtrisaigon.com.vn' || 
                currentUser.email === '123456@bvtamtrisaigon.com.vn' ||
                currentUser.role === 'owner' ||
                (currentUser.roles && currentUser.roles.includes('owner')) ||
                currentUser.uid === 'owner-uid-tri' || 
                currentUser.uid === '074e408f-8137-42e7-80b9-f18464987406';
  const isOwner = currentUser.role === 'owner' || 
                  currentUser.role === 'it_staff' || 
                  (currentUser.roles && (currentUser.roles.includes('owner') || currentUser.roles.includes('it_staff'))) || 
                  isTri;
  const [activeTab, setActiveTab] = useState<'members' | 'departments'>(initialTab);
  
  const deptOptions = [
    { label: 'Chưa phân phối', value: '' },
    ...getTreeSortedDepartments(departments),
  ];
  const [isDeptModalOpen, setIsDeptModalOpen] = useState(false);
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  
  const [newDeptName, setNewDeptName] = useState('');
  const [newDeptDesc, setNewDeptDesc] = useState('');
  const [newDeptType, setNewDeptType] = useState<'building' | 'floor' | 'unit'>('unit');
  const [newDeptParentId, setNewDeptParentId] = useState<string>('');

  const [editingDept, setEditingDept] = useState<Department | null>(null);
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [deptSearch, setDeptSearch] = useState('');
  const [isDeptDropdownOpen, setIsDeptDropdownOpen] = useState(false);
  const [resetPasswordVal, setResetPasswordVal] = useState('');
  
  const [deleteConfirm, setDeleteConfirm] = useState<{ type: 'user' | 'dept', id: string, name: string } | null>(null);

  const [newUser, setNewUser] = useState({
    displayName: '',
    email: '',
    password: '',
    role: 'member' as UserRole,
    roles: [] as UserRole[],
    departmentId: '',
    customRoleLabel: ''
  });
  const [isSubmittingUser, setIsSubmittingUser] = useState(false);

  const handleUpdateRole = async (userId: string, role: UserRole) => {
    if (!isTri) {
      showToast('Chỉ có anh Nguyễn Đình Trí mới được phép phân vai trò!', 'error');
      return;
    }
    try {
      await updateDoc(doc(db, 'users', userId), { role });
      showToast('Đã cập nhật vai trò', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${userId}`);
    }
  };

  const handleUpdateDepartment = async (userId: string, departmentId: string) => {
    if (!isOwner && currentUser.role !== 'leader') return;
    try {
      await updateDoc(doc(db, 'users', userId), { departmentId });
      showToast('Đã cập nhật phòng ban', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${userId}`);
    }
  };

  const handleUpdateUserFull = async (e?: React.FormEvent) => {
    e && e.preventDefault();
    if (!editingUser) return;
    if (!isTri) {
      showToast('Chỉ có anh Nguyễn Đình Trí mới được phép chỉnh sửa thành viên!', 'error');
      return;
    }
    try {
      await updateDoc(doc(db, 'users', editingUser.uid), {
        displayName: editingUser.displayName,
        role: editingUser.roles && editingUser.roles.length > 0 ? editingUser.roles[0] : editingUser.role,
        roles: editingUser.roles || [editingUser.role],
        customRoleLabel: editingUser.customRoleLabel?.trim() || '',
        departmentId: editingUser.departmentId
      });
      showToast('Đã cập nhật thông tin thành viên', 'success');
      setEditingUser(null);
      setResetPasswordVal('');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${editingUser.uid}`);
    }
  };

  const handleResetUserPassword = async () => {
    if (!editingUser) return;
    if (!resetPasswordVal.trim()) {
      showToast('Vui lòng nhập mật khẩu mới!', 'error');
      return;
    }
    if (!isOwner) {
      showToast('Bạn không có quyền thực hiện chức năng này!', 'error');
      return;
    }
    try {
      await updateDoc(doc(db, 'users', editingUser.uid), {
        password: resetPasswordVal.trim()
      });
      showToast(`Đã đặt lại mật khẩu cho ${editingUser.displayName} thành công!`, 'success');
      setResetPasswordVal('');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${editingUser.uid}`);
    }
  };

  const handleDelete = async () => {
    if (!deleteConfirm) return;
    try {
      if (deleteConfirm.type === 'user') {
        await deleteDoc(doc(db, 'users', deleteConfirm.id));
        showToast('Đã xóa người dùng', 'success');
      } else {
        await deleteDoc(doc(db, 'departments', deleteConfirm.id));
        showToast('Đã xóa thành công', 'success');
        if (editingDept?.id === deleteConfirm.id) setEditingDept(null);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `${deleteConfirm.type === 'user' ? 'users' : 'departments'}/${deleteConfirm.id}`);
    } finally {
      setDeleteConfirm(null);
    }
  };

  const handleUpdateDepartmentFull = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDept) return;
    try {
      await updateDoc(doc(db, 'departments', editingDept.id), {
        name: editingDept.name,
        description: editingDept.description,
        type: editingDept.type,
        parentId: editingDept.parentId || null
      });
      showToast('Đã cập nhật thông tin', 'success');
      setEditingDept(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `departments/${editingDept.id}`);
    }
  };

  const handleCreateDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDeptName.trim()) return;
    try {
      await addDoc(collection(db, 'departments'), {
        name: newDeptName.trim(),
        description: newDeptDesc.trim(),
        type: newDeptType,
        parentId: newDeptParentId || null,
        createdAt: serverTimestamp()
      });
      showToast('Đã tạo thành công', 'success');
      setNewDeptName('');
      setNewDeptDesc('');
      setNewDeptParentId('');
      setIsDeptModalOpen(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'departments');
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isTri) {
      showToast('Chỉ có anh Nguyễn Đình Trí mới được phép thêm nhân lực!', 'error');
      return;
    }
    if (!newUser.email.trim() || !newUser.displayName.trim()) return;
    
    setIsSubmittingUser(true);
    try {
      let uid = `invited_${Math.random().toString(36).substring(2, 9)}`;
      const formattedEmail = ensureEmail(newUser.email.trim());
      
      if (newUser.password.trim()) {
        if (newUser.password.trim().length < 6) {
          showToast('Mật khẩu của thành viên mới phải có ít nhất 6 ký tự', 'error');
          setIsSubmittingUser(false);
          return;
        }
        
        try {
          // Create secondary Firebase auth client to avoid administrative session swapping
          const secondaryApp = initializeApp(firebaseConfig, `SecondaryApp_${Date.now()}`);
          const secondaryAuth = getAuth(secondaryApp);
          
          const userCredential = await createUserWithEmailAndPassword(
            secondaryAuth, 
            formattedEmail, 
            newUser.password.trim()
          );
          
          uid = userCredential.user.uid;
          await updateProfile(userCredential.user, { displayName: newUser.displayName.trim() });
          await signOut(secondaryAuth);
        } catch (authErr: any) {
          console.error("Auth creation failed:", authErr);
          if (authErr.code === 'auth/email-already-in-use') {
            showToast('Tên đăng nhập hoặc Email này đã được sử dụng bởi một tài khoản khác', 'error');
            setIsSubmittingUser(false);
            return;
          }
          showToast(`Lỗi tạo tài khoản Auth: ${authErr.message}`, 'error');
        }
      }

      await setDoc(doc(db, 'users', uid), {
        displayName: newUser.displayName.trim(),
        email: formattedEmail,
        role: newUser.roles.length > 0 ? newUser.roles[0] : newUser.role,
        roles: newUser.roles,
        customRoleLabel: newUser.customRoleLabel?.trim() || '',
        departmentId: newUser.departmentId || '',
        photoURL: null,
        uid: uid,
        createdAt: serverTimestamp()
      });
      
      showToast(newUser.password.trim() ? 'Đã tạo tài khoản & thiết lập hồ sơ thành viên mới!' : 'Đã thêm thành viên mới', 'success');
      setNewUser({ displayName: '', email: '', password: '', role: 'member', roles: [], departmentId: '', customRoleLabel: '' });
      setIsUserModalOpen(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'users');
    } finally {
      setIsSubmittingUser(false);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 pb-20">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div>
          <h2 className="text-3xl font-black text-zinc-900 tracking-tight flex items-center gap-3">
            <Users className="w-8 h-8 text-tmmc-light" /> Quản lý hệ thống
          </h2>
          <p className="text-xs font-bold text-zinc-400 uppercase tracking-widest mt-2">Điều hành nhân sự và sơ đồ tổ chức</p>
        </div>
      </div>

      <div className="w-full bg-[#1E293B] text-slate-300 shrink-0 shadow-sm flex items-center justify-between overflow-x-auto hide-scrollbar rounded-none border-b border-slate-800">
        <div className="flex items-center">
          <button 
            onClick={() => setActiveTab('members')}
            className={cn(
              "px-4 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all whitespace-nowrap rounded-none cursor-pointer",
              activeTab === 'members'
                ? "border-tmmc-light/40 text-white bg-slate-800/50" 
                : "border-transparent text-slate-400 hover:text-white hover:bg-slate-800/20"
            )}
          >
            Nhân lực
          </button>
          <button 
            onClick={() => setActiveTab('departments')}
            className={cn(
              "px-4 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all whitespace-nowrap rounded-none cursor-pointer",
              activeTab === 'departments'
                ? "border-tmmc-light/40 text-white bg-slate-800/50" 
                : "border-transparent text-slate-400 hover:text-white hover:bg-slate-800/20"
            )}
          >
            Khoa phòng
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {activeTab === 'members' ? (
          <motion.div 
            key="members"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-6"
          >
            <div className="flex items-center justify-between px-2">
              <h3 className="text-xs font-black text-zinc-500 uppercase tracking-[0.2em]">Bảng danh sách nhân sự</h3>
              {isTri && (
                <Button variant="primary" className="h-10 px-4" onClick={() => setIsUserModalOpen(true)}>
                  <UserPlus className="w-4 h-4" /> Thêm nhân sự
                </Button>
              )}
            </div>
            
            <Card title="Danh sách" className="p-0 border-none shadow-xl shadow-zinc-200/50 overflow-hidden" 
              icon={<Users className="w-5 h-5" />}
              actions={<Badge variant="info">{users.length} THÀNH VIÊN</Badge>}>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-zinc-50/50 border-b border-zinc-100">
                    <tr className="text-[10px] font-black text-zinc-400 uppercase tracking-[0.2em]">
                      <th className="px-8 py-5">Thành viên</th>
                      <th className="px-6 py-5">Định danh vai trò</th>
                      <th className="px-6 py-5">Phân khoa phòng</th>
                      <th className="px-8 py-5 text-right">Tương tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-50">
                    {users.map((user) => (
                      <tr key={user.uid} className="hover:bg-zinc-50/50 transition-colors group">
                        <td className="px-8 py-5">
                          <div className="flex items-center gap-4">
                              <div className="w-11 h-11 rounded-none bg-zinc-100 flex items-center justify-center text-sm font-black text-zinc-900 overflow-hidden border-2 border-white shadow-sm ring-1 ring-zinc-100 flex-shrink-0">
                                  {user.photoURL ? (
                                    <img src={user.photoURL} alt={user.displayName || 'User'} className="w-full h-full object-cover" />
                                  ) : (
                                    user.displayName?.charAt(0) || 'U'
                                  )}
                              </div>
                              <div className="flex flex-col">
                                  <p className="text-sm font-black text-zinc-900 leading-tight group-hover:text-tmmc-light transition-colors">{user.displayName}</p>
                              </div>
                          </div>
                        </td>
                        <td className="px-6 py-5">
                          {user.customRoleLabel ? (
                            <Badge variant="default" className="flex-shrink-0 bg-rose-50 text-rose-600 border-rose-200">
                               <div className="flex items-center gap-1.5 font-black">
                                  <Shield className="w-3 h-3" />
                                  <span>{user.customRoleLabel}</span>
                               </div>
                            </Badge>
                          ) : (
                            <div className="flex flex-wrap gap-1">
                               {(user.roles && user.roles.length > 0 ? user.roles : [user.role]).map(r => {
                                 const roleName = dynamicRoles.find(dr => dr.id === r)?.name || r;
                                 return (
                                   <Badge key={r} variant={r === 'owner' ? 'error' : r === 'it_staff' ? 'purple' : r === 'leader' ? 'warning' : 'default'} className="flex-shrink-0">
                                      <div className="flex items-center gap-1.5 font-black">
                                         {r === 'owner' || r === 'it_staff' ? <ShieldAlert className="w-3 h-3" /> : 
                                          r === 'leader' ? <ShieldCheck className="w-3 h-3" /> : 
                                          <Shield className="w-3 h-3" />}
                                         <span>{roleName}</span>
                                      </div>
                                   </Badge>
                                 );
                               })}
                            </div>
                          )}
                        </td>
                        <td className="px-6 py-5">
                          {isOwner || (currentUser.role === 'leader' && user.uid !== currentUser.uid) ? (
                              <div className="relative w-full min-w-[250px] max-w-[320px]">
                                <SearchableSelect 
                                    value={user.departmentId || ''}
                                    onChange={(val) => handleUpdateDepartment(user.uid, val)}
                                    options={[
                                      { label: 'Chưa phân phối', value: '' },
                                      ...getTreeSortedDepartments(departments)
                                    ]}
                                    disabled={!isOwner && !(currentUser.role === 'leader' && user.uid !== currentUser.uid)}
                                    placeholder="Chưa phân phối"
                                />
                              </div>
                          ) : (
                              <div className="flex items-center gap-2">
                                <div className="w-1.5 h-1.5 rounded-full bg-zinc-300" />
                                <span className="text-xs text-zinc-500 font-bold uppercase tracking-tight">
                                    {departments.find(d => d.id === user.departmentId)?.name || 'Chưa phân phối'}
                                </span>
                              </div>
                          )}
                        </td>
                        <td className="px-8 py-5 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {isTri && user.uid !== currentUser.uid ? (
                                <>
                                  <Button 
                                    variant="outline" 
                                    className="h-9 px-3 rounded-none hover:bg-tmmc-light/10 hover:text-tmmc-light hover:border-tmmc-light/20"
                                    onClick={() => {
                                      setEditingUser(user);
                                      const dept = departments.find(d => d.id === user.departmentId);
                                      setDeptSearch(dept ? dept.name : 'Chọn đơn vị');
                                    }}
                                  >
                                     <Edit className="w-3.5 h-3.5" /> 
                                     <span className="text-xs font-black">SỬA</span>
                                  </Button>
                                  <Button 
                                    variant="outline" 
                                    className="h-9 px-3 rounded-none hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 text-rose-500"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setDeleteConfirm({ type: 'user', id: user.uid, name: user.displayName });
                                    }}
                                  >
                                     <Trash2 className="w-3.5 h-3.5" /> 
                                     <span className="text-xs font-black">XÓA</span>
                                  </Button>
                                </>
                            ) : user.uid === currentUser.uid ? (
                               <Badge variant="purple">CHÍNH BẠN</Badge>
                            ) : (
                              <span className="text-[10px] font-bold text-zinc-300 uppercase tracking-widest italic">Chỉ đọc</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </motion.div>
        ) : (
          <motion.div 
            key="departments"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-6"
          >
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between px-2 gap-4">
              <div>
                <h3 className="text-xs font-black text-zinc-500 uppercase tracking-[0.2em]">Cấu trúc tổ chức chuyên môn</h3>
                <p className="text-[10px] text-zinc-400 font-bold mt-1">Gợi ý: Tạo Tòa nhà → Tạo Tầng → Tạo Khoa phòng</p>
              </div>
              {isOwner && (
                <Button variant="primary" className="h-10 px-4 whitespace-nowrap" onClick={() => setIsDeptModalOpen(true)}>
                  <Plus className="w-4 h-4" /> Thêm đơn vị
                </Button>
              )}
            </div>

            <div className="space-y-8">
               {/* Sorted and Hierarchical View */}
               {(() => {
                 const sortFn = (a: Department, b: Department) => {
                   const nameA = a.name.toLowerCase();
                   const nameB = b.name.toLowerCase();
                   const isGroundA = nameA.includes('trệt') || nameA === 'g';
                   const isGroundB = nameB.includes('trệt') || nameB === 'g';
                   if (isGroundA && !isGroundB) return -1;
                   if (!isGroundA && isGroundB) return 1;
                   return a.name.localeCompare(b.name, undefined, { numeric: true });
                 };
                 const sortedDepts = [...departments].sort(sortFn);
                 const buildings = sortedDepts.filter(d => d.type === 'building');
                 const orphans = sortedDepts.filter(d => 
                   (d.type === 'floor' && (!d.parentId || !departments.find(p => p.id === d.parentId))) ||
                   (d.type === 'unit' && (!d.parentId || !departments.find(p => p.id === d.parentId)))
                 );

                 return (
                   <div className="space-y-12">
                     {buildings.map((building, bIdx) => {
                       const floors = sortedDepts.filter(d => d.type === 'floor' && d.parentId === building.id);
                       return (
                         <div key={building.id} className="bg-white rounded-none p-10 shadow-2xl shadow-zinc-200/40 border border-zinc-100 overflow-hidden group">
                            <div className="flex items-center justify-between mb-10">
                               <div className="flex items-center gap-6">
                                  <div className="w-20 h-20 bg-tmmc-dark rounded-none flex items-center justify-center text-white shadow-xl shadow-blue-200 group-hover:rotate-3 transition-transform">
                                     <Home className="w-10 h-10" />
                                  </div>
                                  <div>
                                     <Badge variant="info" className="mb-2">TÒA NHÀ</Badge>
                                     <h3 className="text-3xl font-black text-zinc-900 tracking-tighter uppercase">{building.name}</h3>
                                  </div>
                               </div>
                               {isOwner && (
                                <Button variant="outline" className="h-10 px-4 rounded-none gap-2 font-black" onClick={() => setEditingDept(building)}>
                                  <Edit className="w-4 h-4" /> SỬA TÒA NHÀ
                                </Button>
                               )}
                            </div>

                            <div className="grid grid-cols-1 gap-8">
                               {floors.map((floor, fIdx) => {
                                 const units = sortedDepts.filter(d => d.type === 'unit' && d.parentId === floor.id);
                                 return (
                                   <div key={floor.id} className="pl-10 border-l-4 border-zinc-50 space-y-6 relative">
                                      <div className="absolute -left-[5px] top-0 w-2 h-2 rounded-full bg-emerald-400" />
                                      <div className="flex items-center justify-between">
                                         <div className="flex items-center gap-3">
                                            <Layers className="w-5 h-5 text-emerald-500" />
                                            <h4 className="text-xl font-black text-zinc-800 tracking-tight uppercase">{floor.name}</h4>
                                         </div>
                                         {isOwner && (
                                          <Button variant="ghost" className="h-8 px-3 rounded-none text-[10px] font-black hover:bg-emerald-50 text-emerald-600" onClick={() => setEditingDept(floor)}>
                                            SỬA TẦNG
                                          </Button>
                                         )}
                                      </div>

                                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                         {units.map((unit) => (
                                             <Card key={unit.id} className="p-0 border-zinc-100 hover:border-tmmc-light/20 hover:shadow-lg transition-all group/unit">
                                              <div className="flex items-center justify-between mb-3">
                                                 <Building2 className="w-5 h-5 text-zinc-400 group-hover/unit:text-tmmc-light transition-colors" />
                                                 {isOwner && (
                                                   <div className="flex items-center gap-2">
                                                     <button onClick={(e) => { e.stopPropagation(); setEditingDept(unit); }} className="text-zinc-400 group-hover/unit:text-white/60 hover:text-white transition-all">
                                                        <Edit className="w-3.5 h-3.5" />
                                                     </button>
                                                     <button 
                                                       onClick={(e) => {
                                                         e.stopPropagation();
                                                         setDeleteConfirm({ type: 'dept', id: unit.id, name: unit.name });
                                                       }}
                                                       className="text-zinc-400 group-hover/unit:text-rose-400 hover:text-rose-500 transition-all"
>
   <Trash2 className="w-3.5 h-3.5" />
                                                       </button>
                                                   </div>
                                                 )}
                                              </div>
                                              <h5 className="font-black text-zinc-900 group-hover/unit:text-tmmc-light transition-colors">{unit.name}</h5>
                                              <span className="text-[10px] font-bold text-zinc-400 group-hover/unit:text-blue-400 mt-1 block transition-colors">
<div className="w-1.5 h-1.5 rounded-full bg-tmmc-dark mr-2" />
                                                {users.filter(u => u.departmentId === unit.id).length} NHÂN SỰ
                                              </span>
                                           </Card>
                                         ))}
                                      </div>
                                   </div>
                                 );
                               })}
                               
                               {/* Floating Units for this Building (Floor-less) */}
                               {sortedDepts.filter(d => d.type === 'unit' && d.parentId === building.id).map(unit => (
                                 <div key={unit.id} className="pl-10 border-l-4 border-zinc-50 flex items-center justify-between py-2 group/unit">
                                    <div className="flex items-center gap-3">
                                      <Building2 className="w-4 h-4 text-zinc-300" />
                                      <span className="text-sm font-bold text-zinc-600 uppercase group-hover/unit:text-tmmc-light">{unit.name} (Trực thuộc tòa nhà)</span>
                                    </div>
                                    <Button variant="ghost" className="h-8 px-3 rounded-none text-[10px] font-black" onClick={() => setEditingDept(unit)}>SỬA</Button>
                                 </div>
                               ))}
                            </div>
                         </div>
                       );
                     })}

                     {/* Orphans & Masterless units */}
                     {orphans.length > 0 && (
                       <div className="space-y-6 pt-10 border-t border-zinc-100">
                          <h4 className="text-[10px] font-black text-zinc-400 uppercase tracking-[0.3em] px-2">Danh mục chưa phân cấp</h4>
                          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-6">
                             {orphans.map(dept => (
                               <Card key={dept.id} className="p-6 border-zinc-100 hover:border-tmmc-light/20 transition-all">
                                  <div className="flex items-center justify-between mb-4">
                                     <Badge variant="default">{dept.type.toUpperCase()}</Badge>
                                     <Button variant="ghost" className="p-1 h-auto" onClick={() => setEditingDept(dept)}><Edit className="w-3.5 h-3.5" /></Button>
                                  </div>
                                  <h5 className="font-black text-zinc-900 uppercase tracking-tight">{dept.name}</h5>
                               </Card>
                             ))}
                          </div>
                       </div>
                     )}
                   </div>
                 );
               })()}

               
               {departments.length === 0 && (
                 <div className="py-32 bg-zinc-50 rounded-none border-2 border-dashed border-zinc-200 flex flex-col items-center">
                    <Building2 className="w-16 h-16 text-zinc-200 mb-6" />
                    <p className="text-sm font-black text-zinc-400 uppercase tracking-widest">Hệ thống chưa có danh mục khoa phòng</p>
                 </div>
               )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <Modal isOpen={isDeptModalOpen} onClose={() => setIsDeptModalOpen(false)} title="Thêm danh mục mới">
         <form onSubmit={handleCreateDepartment} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
               <Select 
                 label="Loại danh mục" 
                 options={[
                     { label: 'Tòa nhà', value: 'building' },
                     { label: 'Tầng lầu', value: 'floor' },
                     { label: 'Khoa phòng / Đơn vị', value: 'unit' }
                 ]}
                 value={newDeptType}
                 onChange={e => {
                   setNewDeptType(e.target.value as any);
                   setNewDeptParentId('');
                 }}
               />
               <Select 
                 label="Trực thuộc (Cha)" 
                 disabled={newDeptType === 'building'}
                 options={[
                     { label: 'Không có / Gốc', value: '' },
                     ...departments
                       .filter(d => (newDeptType === 'floor' && d.type === 'building') || (newDeptType === 'unit' && d.type === 'floor'))
 
                       .map(d => {
                         let label = d.name;
                         if (d.type === 'floor') {
                           const parent = departments.find(p => p.id === d.parentId);
                           if (parent) label = `${parent.name} > ${d.name}`;
                         }
                         return { label, value: d.id };
                       })
                 ]}
                 value={newDeptParentId}
                 onChange={e => setNewDeptParentId(e.target.value)}
               />
            </div>
            <Input 
              label="Tên định danh" 
              placeholder="VD: Tòa A, Tầng 5, Khoa Nội..." 
              value={newDeptName}
              onChange={e => setNewDeptName(e.target.value)}
              required
            />
            <Textarea 
              label="Ghi chú mô tả" 
              placeholder="Thông tin bổ sung..." 
              value={newDeptDesc}
              onChange={e => setNewDeptDesc(e.target.value)}
            />
            <div className="flex gap-2 pt-2">
                <Button variant="secondary" className="flex-1" type="button" onClick={() => setIsDeptModalOpen(false)}>Hủy</Button>
                <Button className="flex-1" type="submit">Xác nhận</Button>
            </div>
         </form>
      </Modal>

      <Modal isOpen={isUserModalOpen} onClose={() => setIsUserModalOpen(false)} title="Thêm thành viên">
          <form onSubmit={handleCreateUser} className="space-y-4">
              <Input 
                label="Họ và tên" 
                placeholder="Nhập tên nhân viên..." 
                value={newUser.displayName}
                onChange={e => setNewUser({...newUser, displayName: e.target.value})}
                required
                disabled={isSubmittingUser}
              />
              <Input 
                label="Tên đăng nhập hoặc Email" 
                type="text"
                placeholder="VD: nguyen_van_a hoặc email@example.com" 
                value={newUser.email}
                onChange={e => setNewUser({...newUser, email: e.target.value})}
                required
                disabled={isSubmittingUser}
              />
              <Input 
                label="Mật khẩu (Trực tiếp)" 
                type="password"
                placeholder="Để trống nếu thành viên sử dụng Google đăng nhập" 
                value={newUser.password}
                onChange={e => setNewUser({...newUser, password: e.target.value})}
                disabled={isSubmittingUser}
              />
               <div className="grid grid-cols-2 gap-4">
                  <SearchableMultiSelect 
                    label="Vai trò" 
                    options={dynamicRoleOptions}
                    value={newUser.roles}
                    onChange={val => setNewUser({...newUser, roles: val as UserRole[], role: val.length > 0 ? val[0] as UserRole : 'member'})}
                    disabled={isSubmittingUser}
                  />
                  <SearchableSelect 
                    label="Phòng ban" 
                    options={deptOptions}
                    value={newUser.departmentId || ''}
                    onChange={val => setNewUser({...newUser, departmentId: val})}
                    disabled={isSubmittingUser}
                  />
              </div>
              <Input 
                label="Nhãn định danh vai trò (Tùy chọn)" 
                placeholder="VD: Trưởng phòng vật tư..." 
                value={newUser.customRoleLabel || ''}
                onChange={e => setNewUser({...newUser, customRoleLabel: e.target.value})}
                disabled={isSubmittingUser || !isOwner}
              />
              <p className="text-[10px] text-gray-400 italic">
                * Lưu ý: Hãy nhập mật khẩu nếu muốn thành viên đăng nhập trực tiếp bằng email/mật khẩu, hoặc để trống để họ tự đăng nhập qua liên kết tài khoản Google Mail tương ứng.
              </p>
              <div className="flex gap-2 pt-2">
                <Button variant="secondary" className="flex-1" type="button" onClick={() => setIsUserModalOpen(false)} disabled={isSubmittingUser}>Hủy</Button>
                <Button className="flex-1" type="submit" disabled={isSubmittingUser}>{isSubmittingUser ? 'Đang tạo...' : 'Thêm ngay'}</Button>
            </div>
          </form>
      </Modal>

      {/* Edit User Modal */}
      <Modal isOpen={!!editingUser} onClose={() => { setEditingUser(null); setResetPasswordVal(''); }} title="Chỉnh sửa thành viên">
          {editingUser && (
            <form onSubmit={handleUpdateUserFull} className="space-y-4">
                <Input 
                  label="Họ và tên" 
                  placeholder="Nhập tên nhân viên..." 
                  value={editingUser.displayName}
                  onChange={e => setEditingUser({...editingUser, displayName: e.target.value})}
                  required
                />
                 <div className="grid grid-cols-2 gap-4">
                    <SearchableMultiSelect 
                      label="Vai trò" 
                      options={dynamicRoleOptions}
                      value={editingUser.roles || [editingUser.role]}
                      onChange={val => setEditingUser({...editingUser, roles: val as UserRole[], role: val.length > 0 ? val[0] as UserRole : 'member'})}
                    />
                    <SearchableSelect 
                      label="Phòng ban"
                      options={deptOptions}
                      value={editingUser.departmentId || ''}
                      onChange={val => setEditingUser({...editingUser, departmentId: val})}
                    />
                </div>
                <Input 
                  label="Nhãn định danh vai trò (Tùy chọn)" 
                  placeholder="VD: Trưởng phòng vật tư..." 
                  value={editingUser.customRoleLabel || ''}
                  onChange={e => setEditingUser({...editingUser, customRoleLabel: e.target.value})}
                  disabled={!isOwner}
                />

                <div className="border-t border-zinc-100 pt-4 mt-2 space-y-2">
                  <label className="text-xs font-black text-zinc-500 uppercase tracking-wider block">Đặt lại mật khẩu</label>
                  <p className="text-[10px] text-zinc-400 font-bold mb-2">Nhập mật khẩu mới bên dưới để thay đổi cho tài khoản này.</p>
                  <div className="flex gap-2">
                    <input 
                      type="text"
                      placeholder="Nhập mật khẩu mới..." 
                      className="flex-1 px-4 py-2 border border-zinc-200 rounded-none text-sm focus:outline-none focus:border-tmmc-light"
                      value={resetPasswordVal}
                      onChange={e => setResetPasswordVal(e.target.value)}
                    />
                    <Button 
                      variant="primary" 
                      type="button" 
                      className="whitespace-nowrap h-10 px-4 bg-orange-600 hover:bg-orange-700 text-white border-0 shadow-md rounded-none text-xs font-bold font-sans uppercase tracking-wider"
                      onClick={handleResetUserPassword}
                      disabled={!resetPasswordVal.trim()}
                    >
                      Đặt lại
                    </Button>
                  </div>
                </div>

                <div className="flex gap-2 pt-2">
                  <Button variant="secondary" className="flex-1" type="button" onClick={() => { setEditingUser(null); setResetPasswordVal(''); }}>Hủy</Button>
                  <Button className="flex-1" type="button" onClick={() => handleUpdateUserFull()}>Lưu thay đổi</Button>
                </div>
            </form>
          )}
      </Modal>

      {/* Edit Department Modal */}
      <Modal isOpen={!!editingDept} onClose={() => setEditingDept(null)} title="Chỉnh sửa danh mục">
          {editingDept && (
             <div className="space-y-6">
              <form onSubmit={handleUpdateDepartmentFull} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                   <Select 
                     label="Loại danh mục" 
                     options={[
                         { label: 'Tòa nhà', value: 'building' },
                         { label: 'Tầng lầu', value: 'floor' },
                         { label: 'Khoa phòng / Đơn vị', value: 'unit' }
                     ]}
                     value={editingDept.type}
                     onChange={e => setEditingDept({...editingDept, type: e.target.value as any})}
                   />
                   <Select 
                     label="Trực thuộc (Cha)" 
                     disabled={editingDept.type === 'building'}
                     options={[
                         { label: 'Không có / Gốc', value: '' },
                         ...departments
                           .filter(d => (editingDept.type === 'floor' && d.type === 'building') || (editingDept.type === 'unit' && d.type === 'floor'))
                           .map(d => {
                              let label = d.name;
                              if (d.type === 'floor') {
                                const parent = departments.find(p => p.id === d.parentId);
                                if (parent) label = `${parent.name} > ${d.name}`;
                              }
                              return { label, value: d.id };
                           })
                           .sort((a, b) => {
                             const nameA = a.label.toLowerCase();
                             const nameB = b.label.toLowerCase();
                             const isGroundA = nameA.includes('trệt') || nameA === 'g';
                             const isGroundB = nameB.includes('trệt') || nameB === 'g';
                             if (isGroundA && !isGroundB) return -1;
                             if (!isGroundA && isGroundB) return 1;
                             return a.label.localeCompare(b.label, undefined, { numeric: true });
                           })
                     ]}
                     value={editingDept.parentId || ''}
                     onChange={e => setEditingDept({...editingDept, parentId: e.target.value})}
                   />
                </div>
                <Input 
                  label="Tên định danh" 
                  placeholder="VD: Tòa A, Tầng 5, Khoa Nội..." 
                  value={editingDept.name}
                  onChange={e => setEditingDept({...editingDept, name: e.target.value})}
                  required
                />
                <Textarea 
                  label="Ghi chú mô tả" 
                  placeholder="Thông tin bổ sung..." 
                  value={editingDept.description || ''}
                  onChange={e => setEditingDept({...editingDept, description: e.target.value})}
                />
                  <div className="flex gap-2 pt-2">
                      <Button variant="secondary" className="flex-1" type="button" onClick={() => setEditingDept(null)}>Hủy</Button>
                      <Button className="flex-1" type="submit">Cập nhật</Button>
                  </div>
              </form>

              {isOwner && (
                <div className="pt-6 border-t border-zinc-100">
                  <div className="bg-rose-50 p-4 rounded-none border border-rose-100 flex items-center justify-between">
                    <div>
                      <p className="text-[10px] font-black text-rose-600 uppercase tracking-widest leading-none mb-1">Khu vực nguy hiểm</p>
                      <p className="text-[11px] text-rose-400 font-bold">Thao tác này rất quan trọng.</p>
                    </div>
                    <Button 
                      variant="ghost" 
                      className="text-rose-600 hover:bg-rose-100 h-9 px-4 rounded-none font-black text-[10px] border border-rose-200"
                      onClick={() => setDeleteConfirm({ type: 'dept', id: editingDept.id, name: editingDept.name })}
                    >
                      XÓA ĐƠN VỊ
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
      </Modal>

      <ConfirmModal 
        isOpen={!!deleteConfirm}
        onClose={() => setDeleteConfirm(null)}
        onConfirm={handleDelete}
        title={deleteConfirm?.type === 'user' ? 'Xóa người dùng' : 'Xóa đơn vị'}
        message={`Bạn có chắc chắn muốn xóa ${deleteConfirm?.type === 'user' ? 'người dùng' : 'đơn vị'} "${deleteConfirm?.name}"? Thao tác này không thể hoàn tác.`}
      />
    </div>
  );
};
