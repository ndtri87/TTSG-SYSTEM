import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { 
  collection, 
  query, 
  orderBy, 
  onSnapshot, 
  updateDoc, 
  doc, 
  deleteDoc,
  serverTimestamp,
  where,
  limit,
  getDocs
} from 'firebase/firestore';
import { 
  LayoutDashboard, 
  Search, 
  Plus, 
  Bell,
  CheckCircle2, 
  AlertCircle, 
  User as UserIcon,
  MessageSquare,
  Clock,
  FileBarChart,
  Trash2,
  Menu
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { db, handleDbError } from './lib/db';
import { useDatabase, DatabaseProvider } from './components/FirebaseProvider';
const handleFirestoreError = handleDbError;
import { 
  Task, 
  TaskStatus, 
  UserProfile, 
  Department, 
  OperationType,
  UserRole
} from './types';
import { 
  Button, 
  Card, 
  Badge, 
  Input, 
  Modal,
  ConfirmModal,
  Select
} from './components/UI';
import { Sidebar } from './components/Sidebar';
import { LOGO_BASE64 } from './lib/logo';
import { NotificationCenter } from './components/NotificationCenter';

// Các module nghiệp vụ dưới đây rất lớn (nhiều file 5.000-11.000+ dòng). Trước đây toàn bộ được
// import tĩnh nên MỌI người dùng đều phải tải về cả ~90.000 dòng code của tất cả 13 phân hệ ngay
// từ lúc mở app, dù mỗi tài khoản (theo phân quyền) thường chỉ dùng 1-3 phân hệ. Chuyển sang
// React.lazy() để mỗi phân hệ chỉ được tải khi người dùng thực sự mở tab tương ứng.
const TeamManagement = React.lazy(() => import('./components/TeamManagement').then(m => ({ default: m.TeamManagement })));
const Settings = React.lazy(() => import('./components/Settings').then(m => ({ default: m.Settings })));
const AssetManagement = React.lazy(() => import('./components/AssetManagement').then(m => ({ default: m.AssetManagement })));
const CSSDManagement = React.lazy(() => import('./components/CSSDManagement').then(m => ({ default: m.CSSDManagement })));
const InfectionControl = React.lazy(() => import('./components/InfectionControl').then(m => ({ default: m.InfectionControl })));
const PurchasingManagement = React.lazy(() => import('./components/PurchasingManagement').then(m => ({ default: m.PurchasingManagement })));
const ChatManagement = React.lazy(() => import('./components/ChatManagement').then(m => ({ default: m.ChatManagement })));
const HRManagement = React.lazy(() => import('./components/HRManagement').then(m => ({ default: m.HRManagement })));
const MedicalEquipmentManagement = React.lazy(() => import('./components/MedicalEquipmentManagement').then(m => ({ default: m.MedicalEquipmentManagement })));
const RedmineManagement = React.lazy(() => import('./components/RedmineManagement').then(m => ({ default: m.RedmineManagement })));
const NPPManagement = React.lazy(() => import('./components/NPPManagement').then(m => ({ default: m.NPPManagement })));
const CRMManagement = React.lazy(() => import('./components/CRMManagement').then(m => ({ default: m.CRMManagement })));
const HealthCheckupManagement = React.lazy(() => import('./components/HealthCheckupManagement').then(m => ({ default: m.HealthCheckupManagement })));
import { cn, ensureEmail, extractUsername, normalizeCategory, getTreeSortedDepartments } from './lib/utils';
import { AppNotification, ChatRoom } from './types';
import { format } from 'date-fns';
import { vi } from 'date-fns/locale';
import { isSuperAdmin, hasRole } from './lib/permissions';
import { isHardcodedOwner, resolveOwnerEmail } from './lib/ownerAccounts';

/**
 * ============================================================================
 * TRANG ĐĂNG NHẬP & ĐĂNG KÝ (AUTH PAGE)
 * ============================================================================
 * Component AuthPage đảm nhiệm:
 * 1. Đăng nhập hệ thống thông qua tài khoản Email hoặc Username đã đăng ký
 * 2. Đăng ký tài khoản mới: người dùng có thể tùy chọn vai trò (Owner/IT Staff/Member) 
 *    và khoa phòng / bộ phận tương ứng.
 * 3. Cho phép tự động hóa liên kết profile tài khoản cũ/mới để đồng bộ mượt mà.
 */
const AuthPage: React.FC = () => {
  const { signInWithEmail, loading } = useDatabase();
  const { showToast } = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setIsSubmitting(true);
    setAuthError('');
    try {
      await signInWithEmail(email.trim(), password);
      showToast('Đăng nhập thành công!', 'success');
    } catch (err: any) {
      console.error(err);
      let errMsg = 'Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin đăng nhập.';
      if (err.code === 'auth/user-not-found') {
        errMsg = 'Tài khoản không tồn tại trên hệ thống. Toàn bộ tài khoản phải do Quản trị viên khởi tạo và cấp phát.';
      } else if (err.code === 'auth/wrong-password') {
        errMsg = 'Mật khẩu không chính xác. Vui lòng thử lại hoặc liên hệ Quản trị viên.';
      } else if (err.code === 'auth/invalid-credential') {
        errMsg = 'Tài khoản hoặc mật khẩu không chính xác.';
      } else if (err.code === 'auth/invalid-email') {
        errMsg = 'Định dạng email hoặc tên đăng nhập không hợp lệ.';
      }
      setAuthError(errMsg);
      showToast(errMsg, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#FBFBFC] p-6 relative overflow-hidden">
      <div className="absolute top-0 left-0 w-full h-full opacity-10 pointer-events-none">
          <div className="absolute top-[-20%] left-[-10%] w-[60%] h-[60%] bg-blue-400 rounded-full blur-[160px]" />
          <div className="absolute bottom-[-20%] right-[-10%] w-[60%] h-[60%] bg-tmmc-dark rounded-full blur-[160px]" />
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-lg z-10"
      >
        <div className="text-center mb-8">
          <img 
            src="/logo.png" 
            alt="Logo Bệnh viện Tâm Trí Sài Gòn" 
            className="h-28 w-auto max-w-full object-contain mx-auto mb-4 drop-shadow-sm select-none" 
            onError={(e) => {
              e.currentTarget.onerror = null;
              e.currentTarget.src = LOGO_BASE64;
            }}
          />
          <div className="h-0.5 w-16 bg-tmmc-dark/30 mx-auto mb-4 rounded-none" />
          <p className="text-zinc-400 font-bold uppercase tracking-[0.2em] text-[10px]">TTSG System</p>
        </div>

        <div className="bg-white/80 backdrop-blur-2xl rounded-[2rem] sm:rounded-[3rem] p-6 sm:p-10 shadow-2xl border border-white/50">
            {authError && (
              <div className="mb-6 p-4 bg-rose-50 text-rose-600 border border-rose-100 rounded-2xl text-xs font-bold leading-relaxed">
                {authError}
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-6">
              <div>
                <h2 className="text-2xl font-black text-zinc-900 tracking-tight text-center">Đăng nhập hệ thống</h2>
              </div>

              <div className="space-y-4">
                <Input 
                  label="Tên đăng nhập hoặc Email" 
                  type="text"
                  placeholder=""
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                  disabled={isSubmitting}
                />
                <Input 
                  label="Mật khẩu" 
                  type="password"
                  placeholder=""
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                  disabled={isSubmitting}
                />
              </div>

              <Button 
                type="submit"
                className="w-full h-14 text-sm rounded-xl font-bold shadow-lg shadow-none" 
                disabled={isSubmitting || loading}
              >
                {isSubmitting ? 'Đang xác thực...' : 'Đăng nhập'}
              </Button>
            </form>
        </div>
      </motion.div>
    </div>
  );
};

import { useToast } from './components/Toast';

// --- Main Application ---
/**
 * ============================================================================
 * CHƯƠNG TRÌNH CHÍNH (MAIN APPLICATION ENGINE)
 * ============================================================================
 * Component MainApp chứa đựng toàn bộ trục điều trị nghiệp vụ CNTT bao gồm:
 * 1. Quản lý trạng thái phân trang (Dashboard, Kanban, Báo cáo, Thiết bị/Hạ tầng, Nhân sự, v.v.)
 * 2. Đăng ký nhận luồng dữ liệu thời gian thực cho Tasks, Users, Departments, Notifications.
 * 3. Tổ chức tìm kiếm, lọc nhanh, kích hoạt Modal khởi tạo nhiệm vụ và xem chi tiết sự vụ.
 */
const MainApp: React.FC = () => {
  const { user, profile, loading, hasPermission } = useDatabase();
  const { showToast } = useToast();
  // Điều kiện kiểm tra quyền Admin/IT Staff hoặc email chủ sở hữu đặc biệt
  const isITStaffOrOwner = hasRole(profile, 'owner') || hasRole(profile, 'it_staff') || isHardcodedOwner({ email: profile?.email, uid: profile?.uid });
  const isPurchasingOnly = hasRole(profile, 'purchasing_only');
  const isAssetsOnly = hasRole(profile, 'assets_only');
  const isCssdOnly = hasRole(profile, 'cssd_only');
  
  const isAdmin = hasRole(profile, 'owner') || isSuperAdmin(profile);
  const hasTaskPermission = hasPermission('canViewAllTasks') || hasPermission('canCreateTasks') || hasPermission('canUpdateTaskStatus');
  const hasPurchasingPermission = hasPermission('canManagePurchasing');
  const hasAssetsPermission = hasPermission('canManageAssets');
  const hasTbytPermission = hasPermission('tbyt_device_view') || hasPermission('tbyt_transfer_view') || hasPermission('tbyt_repair_view') || hasPermission('tbyt_report_view');
  const hasUsersPermission = hasPermission('canManageUsers');
  const hasDepartmentsPermission = hasPermission('canManageDepartments');
  const hasHRPermission = hasPermission('canManageHR');
  const hasInfectionControlPermission = hasPermission('infection_control_vouchers_view') || hasPermission('infection_control_process_view') || hasPermission('infection_control_inventory_view') || hasPermission('infection_control_catalog_view');
  const hasFmcgPermission = hasPermission('canManageFMCG') || hasRole(profile, 'fmcg_only');

  // State quản trị Tab đang active ở thanh Sidebar trái
  const [activeTab, setActiveTab] = useState('');
  const [hasSetInitialTab, setHasSetInitialTab] = useState(false);

  useEffect(() => {
    if (!profile) return;
    
    const hasChatPermission = hasPermission('chat_view') || isAdmin || isITStaffOrOwner;
    const allowedTabs: string[] = ['settings'];
    if (isAdmin || hasFmcgPermission || isITStaffOrOwner) {
      allowedTabs.push('npp-warehouse');
    }
    if (hasChatPermission) {
      allowedTabs.push('chat');
    }
    
    if (isAdmin || hasPermission('cssd_workflow_view') || isCssdOnly) {
      allowedTabs.push('cssd');
    }
    if (isAdmin || hasInfectionControlPermission) {
      allowedTabs.push('infection-control');
    }
    
    if (hasTaskPermission || hasRole(profile, 'it_staff') || isITStaffOrOwner) {
      allowedTabs.push('task-management');
    }
    if (hasAssetsPermission || isAssetsOnly) {
      allowedTabs.push('assets');
    }
    if (isAdmin || hasTbytPermission || isITStaffOrOwner) {
      allowedTabs.push('medical-equipment');
    }
    if (hasPurchasingPermission || isPurchasingOnly) {
      allowedTabs.push('purchasing');
    }
    if (hasUsersPermission) {
      allowedTabs.push('team');
    }
    if (hasDepartmentsPermission) {
      allowedTabs.push('departments');
    }
    if (hasHRPermission) {
      allowedTabs.push('human-resources');
    }
    if (isAdmin || hasPermission('crm_feedback_view') || isITStaffOrOwner) {
      allowedTabs.push('crm-management');
    }
    allowedTabs.push('kham-suc-khoe');
    
    const preferredOrder = [
      'task-management',
      'chat',
      'kham-suc-khoe',
      'npp-warehouse',
      'assets',
      'medical-equipment',
      'cssd',
      'infection-control',
      'purchasing',
      'human-resources',
      'team',
      'departments',
      'settings'
    ];

    if (!hasSetInitialTab) {
      const defaultTab = preferredOrder.find(t => allowedTabs.includes(t)) || 'settings';
      setActiveTab(defaultTab);
      setHasSetInitialTab(true);
      return;
    }
    
    if (activeTab && !allowedTabs.includes(activeTab)) {
      const nextTab = preferredOrder.find(t => allowedTabs.includes(t)) || 'settings';
      setActiveTab(nextTab);
    }
  }, [profile, activeTab, hasPermission, hasHRPermission, isITStaffOrOwner, isAdmin, hasSetInitialTab]);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  
  // HỆ THỐNG TRẠNG THÁI NGHIỆP VỤ (APP STATE)
  const [tasks, setTasks] = useState<Task[]>([]); // Danh sách đầy đủ sự vụ/công việc trong hệ thống
  const [users, setUsers] = useState<UserProfile[]>([]); // Danh sách chuyên viên, khách hàng
  const [departments, setDepartments] = useState<Department[]>([]); // Danh sách cơ cấu Khoa phòng
  const [notifications, setNotifications] = useState<AppNotification[]>([]); // Danh sách thông báo cá nhân hóa
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  // HỆ THỐNG TRẠNG THÁI CHAT NỘI BỘ (CHAT NOTIFICATION & UNREAD STATES)
  const [chatRooms, setChatRooms] = useState<ChatRoom[]>([]);
  const [activeRoomId, setActiveRoomId] = useState<string>('');
  const [lastReadRooms, setLastReadRooms] = useState<Record<string, number>>({});

  const activeTabRef = useRef(activeTab);
  const activeRoomIdRef = useRef(activeRoomId);

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  useEffect(() => {
    activeRoomIdRef.current = activeRoomId;
  }, [activeRoomId]);

  useEffect(() => {
    if (!user) {
      setLastReadRooms({});
      return;
    }
    const val = localStorage.getItem(`chat_last_read_${user.uid}`);
    if (val) {
      try {
        setLastReadRooms(JSON.parse(val));
      } catch {
        setLastReadRooms({});
      }
    } else {
      setLastReadRooms({});
    }
  }, [user]);

  const markRoomAsRead = useCallback((roomId: string) => {
    if (!user) return;
    setLastReadRooms(prev => {
      const updated = { ...prev, [roomId]: Date.now() };
      localStorage.setItem(`chat_last_read_${user.uid}`, JSON.stringify(updated));
      return updated;
    });
  }, [user]);

  const playNotificationSound = () => {
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = new AudioContextClass();
      const now = ctx.currentTime;
      
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(820, now);
      gain1.gain.setValueAtTime(0.15, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.12);
      
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(1150, now + 0.07);
      gain2.gain.setValueAtTime(0.15, now + 0.07);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.07);
      osc2.stop(now + 0.22);
    } catch (err) {
      console.warn("Notification sound blocked or failed:", err);
    }
  };

  const chatUnreadCount = useMemo(() => {
    if (!user) return 0;
    let count = 0;
    chatRooms.forEach(room => {
      if (activeTab === 'chat' && activeRoomId === room.id) {
        return;
      }
      if (!room.lastMessageAt) return;
      if (room.lastMessageSenderId === user.uid) return;
      
      const lastMessageTime = room.lastMessageAt.toMillis 
        ? room.lastMessageAt.toMillis() 
        : (room.lastMessageAt.seconds ? room.lastMessageAt.seconds * 1000 : new Date(room.lastMessageAt).getTime());
      
      const lastReadTime = lastReadRooms[room.id] || 0;
      if (lastMessageTime > lastReadTime) {
        count++;
      }
    });
    return count;
  }, [chatRooms, lastReadRooms, user, activeTab, activeRoomId]);

  // Track initial load to avoid toast on all existing tasks
  const [isInitialLoad, setIsInitialLoad] = useState(true);

  // Real-time Fetching
  useEffect(() => {
    if (!user) return;

    // Fetch Tasks
    const qTasks = query(collection(db, 'tasks'), orderBy('createdAt', 'desc'));
    const unsubscribeTasks = onSnapshot(qTasks, (snapshot) => {
      const newTasks = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Task));
      
      // Notify for new tasks
      if (!isInitialLoad) {
        snapshot.docChanges().forEach((change) => {
          if (change.type === 'added') {
            const data = change.doc.data() as Task;
            if (data.creatorId !== user.uid) {
               showToast(`Nhiệm vụ mới: ${data.title}`, 'info');
            }
          }
        });
      }
      
      setTasks(newTasks);
      setIsInitialLoad(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'tasks');
    });

    // Fetch Users
    const qUsers = query(collection(db, 'users'));
    const unsubscribeUsers = onSnapshot(qUsers, (snapshot) => {
      setUsers(snapshot.docs.map(doc => {
        const data = doc.data() as UserProfile;
        const role = isHardcodedOwner({ email: data.email, uid: doc.id }) ? 'owner' : (data.role || 'member');
        const email = resolveOwnerEmail(doc.id, data.email || '');
        return { id: doc.id, ...data, role, email } as any as UserProfile;
      }));
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'users');
    });

    // Fetch Departments
    const qDepts = query(collection(db, 'departments'));
    const unsubscribeDepts = onSnapshot(qDepts, (snapshot) => {
      setDepartments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Department)));
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'departments');
    });

    // Fetch Notifications
    const qNotifs = query(
      collection(db, 'notifications'), 
      where('userId', '==', user.uid),
      limit(50)
    );
    const unsubscribeNotifs = onSnapshot(qNotifs, (snapshot) => {
      const notifs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AppNotification));
      // Sort client-side to ensure it always works without manual indexes
      const sortedNotifs = notifs.sort((a, b) => {
        const timeA = a.createdAt?.toMillis() || Date.now();
        const timeB = b.createdAt?.toMillis() || Date.now();
        return timeB - timeA;
      });
      setNotifications(sortedNotifs);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'notifications');
    });

    // Fetch ChatRooms for notifications and badge counting
    const qRooms = query(collection(db, 'chatRooms'));
    const prevRoomsRef = { current: {} as Record<string, any> };
    const isFirstRoomsLoad = { current: true };

    const unsubscribeRooms = onSnapshot(qRooms, (snapshot) => {
      const allRooms = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as any));
      const myRooms = allRooms.filter(r => r.members?.includes(user.uid));
      setChatRooms(myRooms);

      if (!isFirstRoomsLoad.current) {
        snapshot.docChanges().forEach(change => {
          if (change.type === 'modified') {
            const updatedRoom = { id: change.doc.id, ...change.doc.data() } as any;
            if (updatedRoom.members?.includes(user.uid)) {
              const oldRoom = prevRoomsRef.current[updatedRoom.id];
              const tOld = oldRoom?.lastMessageAt?.toMillis 
                ? oldRoom.lastMessageAt.toMillis() 
                : (oldRoom?.lastMessageAt?.seconds ? oldRoom.lastMessageAt.seconds * 1000 : (oldRoom?.lastMessageAt ? new Date(oldRoom.lastMessageAt).getTime() : 0));
              const tNew = updatedRoom.lastMessageAt?.toMillis 
                ? updatedRoom.lastMessageAt.toMillis() 
                : (updatedRoom.lastMessageAt?.seconds ? updatedRoom.lastMessageAt.seconds * 1000 : (updatedRoom.lastMessageAt ? new Date(updatedRoom.lastMessageAt).getTime() : 0));

              if (tNew > 0 && tNew > tOld) {
                if (updatedRoom.lastMessageSenderId !== user.uid) {
                  const isCurrentRoomOpenAndActive = activeTabRef.current === 'chat' && activeRoomIdRef.current === updatedRoom.id;
                  if (!isCurrentRoomOpenAndActive) {
                    playNotificationSound();
                    const displayName = updatedRoom.isGroup ? updatedRoom.name : updatedRoom.lastMessageSenderName;
                    showToast(`[Tin nhắn] ${displayName}: ${updatedRoom.lastMessageText || 'Đính kèm tệp'}`, 'info');
                  }
                }
              }
            }
          }
        });
      }

      const roomsMap: Record<string, any> = {};
      myRooms.forEach(r => {
        roomsMap[r.id] = r;
      });
      prevRoomsRef.current = roomsMap;
      isFirstRoomsLoad.current = false;
    }, (error) => {
      console.error("Listening chat rooms error:", error);
    });

    return () => {
      unsubscribeTasks();
      unsubscribeUsers();
      unsubscribeDepts();
      unsubscribeNotifs();
      unsubscribeRooms();
    };
  }, [user]);

  // Auto-cleanup for Block A/B duplicates
  useEffect(() => {
    if (isHardcodedOwner({ email: user?.email, uid: user?.uid }) && !loading && departments.length > 0) {
      const blocks = departments.filter(d => d.name.includes('Block A') || d.name.includes('Block B'));
      if (blocks.length > 0) {
        console.log('Automated cleanup: Removing duplicate Block A/B departments');
        blocks.forEach(async (block) => {
          try {
            await deleteDoc(doc(db, 'departments', block.id));
          } catch (e) {
            console.error('Failed to auto-delete block', block.name, e);
          }
        });
      }
    }
  }, [user, loading, departments]);

  const handleNotificationClick = async (notif: AppNotification) => {
    if (!notif.read) {
      await updateDoc(doc(db, 'notifications', notif.id), { read: true });
    }
    
    if (notif.relatedId) {
      setActiveTab('task-management');
    }
    setIsNotificationOpen(false);
  };

  if (loading) {
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-white">
        <div className="w-16 h-16 border-4 border-tmmc-dark border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-gray-400 font-bold uppercase tracking-widest text-xs animate-pulse">TTSG system is warming up...</p>
      </div>
    );
  }

  if (!user || !profile) return <AuthPage />;

  return (
    <div className="flex h-screen bg-[#FBFBFC] text-zinc-900 font-sans overflow-hidden">
      <Sidebar 
        activeTab={activeTab} 
        onTabChange={(tab) => { setActiveTab(tab); setIsMobileMenuOpen(false); }} 
        isCollapsed={isSidebarCollapsed}
        setIsCollapsed={setIsSidebarCollapsed}
        onNewTask={() => { setActiveTab('task-management'); setIsMobileMenuOpen(false); }}
        chatUnreadCount={chatUnreadCount}
        isMobileOpen={isMobileMenuOpen}
        setIsMobileOpen={setIsMobileMenuOpen}
      />

      <main className="flex-1 flex flex-col min-w-0 bg-zinc-50/20">
        <header className="h-16 md:h-20 bg-white/80 backdrop-blur-xl border-b border-zinc-200/50 flex items-center justify-between px-4 md:px-8 z-20 shrink-0">
          <div className="flex items-center gap-3 md:gap-8">
            <button 
              className="md:hidden p-2 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 rounded-lg transition-colors"
              onClick={() => setIsMobileMenuOpen(true)}
            >
              <Menu className="w-6 h-6" />
            </button>
            <div className="flex flex-col">
               <h2 className="text-xl md:text-2xl font-black tracking-tight text-zinc-900">
                  {activeTab === 'npp-warehouse' ? 'FMCG' :
                   activeTab === 'chat' ? 'Cộng đồng TTSG' :
                   activeTab === 'task-management' ? 'Quản lý công việc' :
                   activeTab === 'medical-equipment' ? 'Quản lý thiết bị y tế' :
                   activeTab === 'assets' ? 'Tài sản' : 
                   activeTab === 'cssd' ? 'Kiểm soát nhiễm khuẩn CSSD' : 
                   activeTab === 'infection-control' ? 'Kiểm soát nhiễm khuẩn' : 
                   activeTab === 'purchasing' ? 'Mua hàng & Đấu thầu Viện' :
                   activeTab === 'departments' ? 'Cơ cấu Khoa phòng' : 
                   activeTab === 'human-resources' ? 'Nhân sự' :
                   activeTab === 'crm-management' ? 'CRM TTSG' :
                   activeTab === 'crm' ? 'CRM TTSG' :
                   activeTab === 'kham-suc-khoe' ? 'Khám sức khỏe (Thông tư 25)' :
                   activeTab === 'settings' ? 'Cài đặt hệ thống' : 'CRM TTSG'}
               </h2>
              <div className="flex items-center gap-2 mt-1">
                <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest leading-none hidden sm:inline-block">Hệ thống đang trực tuyến</span>
                <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest leading-none sm:hidden">Trực tuyến</span>
              </div>
            </div>
            <div className="hidden lg:flex relative ml-4 group">
               <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400 w-4 h-4 group-focus-within:text-tmmc-light transition-colors" />
               <input 
                 type="text" 
                 placeholder="Tìm kiếm thông tin..." 
                 className="pl-11 pr-6 py-3 bg-zinc-100 border-2 border-transparent rounded-2xl text-sm font-medium focus:outline-none focus:ring-0 focus:border-tmmc-light/20 focus:bg-white transition-all w-80 shadow-inner"
                 value={searchQuery}
                 onChange={(e) => setSearchQuery(e.target.value)}
               />
            </div>
          </div>
          
          <div className="flex items-center gap-6">
             <div className="relative">
                <button 
                  onClick={() => setIsNotificationOpen(!isNotificationOpen)}
                  className={cn(
                    "w-12 h-12 flex items-center justify-center text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 rounded-2xl transition-all relative border border-zinc-200/50 shadow-sm",
                    isNotificationOpen && "bg-zinc-900 text-white shadow-lg shadow-zinc-900/10 border-zinc-900"
                  )}
                >
                    <Bell className="w-5 h-5" />
                    {notifications.some(n => !n.read) && (
                      <span className="absolute top-3 right-3 w-2.5 h-2.5 bg-rose-500 rounded-full border-2 border-white" />
                    )}
                </button>
                <NotificationCenter 
                  isOpen={isNotificationOpen} 
                  onClose={() => setIsNotificationOpen(false)}
                  notifications={notifications}
                  onNotificationClick={handleNotificationClick}
                />
             </div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-3 md:px-5 md:py-4 custom-scrollbar">
           <AnimatePresence mode="wait">
             <motion.div
               key={activeTab}
               initial={{ opacity: 0, y: 10 }}
               animate={{ opacity: 1, y: 0 }}
               exit={{ opacity: 0, y: -10 }}
               transition={{ duration: 0.2 }}
               className="h-full"
             >
              <React.Suspense fallback={
                <div className="h-full flex flex-col items-center justify-center gap-3">
                  <div className="w-10 h-10 border-4 border-tmmc-dark border-t-transparent rounded-full animate-spin" />
                  <p className="text-zinc-400 font-bold uppercase tracking-widest text-xs">Đang tải phân hệ...</p>
                </div>
              }>
                {activeTab === 'npp-warehouse' && (
                  <NPPManagement currentUser={profile} users={users} departments={departments} />
                )}
                {activeTab === 'chat' && (
                  <ChatManagement 
                    currentUser={user} 
                    profile={profile} 
                    users={users} 
                    departments={departments} 
                    activeRoomId={activeRoomId}
                    setActiveRoomId={setActiveRoomId}
                    lastReadRooms={lastReadRooms}
                    markRoomAsRead={markRoomAsRead}
                  />
                )}
                {activeTab === 'task-management' && (
                  <RedmineManagement 
                    tasks={tasks}
                    users={users}
                    departments={departments}
                    currentUser={profile}
                  />
                )}
                {activeTab === 'assets' && (isAdmin || hasAssetsPermission || isAssetsOnly) && (
                  <AssetManagement users={users} departments={departments} currentUser={profile} />
                )}
                {activeTab === 'medical-equipment' && (isAdmin || hasTbytPermission || isITStaffOrOwner) && (
                  <MedicalEquipmentManagement users={users} departments={departments} currentUser={profile} />
                )}
                {activeTab === 'cssd' && (isAdmin || hasPermission('cssd_workflow_view') || isCssdOnly) && (
                  <CSSDManagement users={users} departments={departments} currentUser={profile} />
                )}
                {activeTab === 'infection-control' && (isAdmin || hasInfectionControlPermission) && (
                  <InfectionControl />
                )}
                {activeTab === 'purchasing' && (isAdmin || hasPurchasingPermission || isPurchasingOnly) && (
                  <PurchasingManagement users={users} departments={departments} currentUser={profile} />
                )}

                {activeTab === 'team' && (isAdmin || hasUsersPermission) && (
                  <TeamManagement key="team-members" users={users} departments={departments} currentUser={profile} initialTab="members" />
                )}
                {activeTab === 'departments' && (isAdmin || hasDepartmentsPermission) && (
                  <TeamManagement key="team-depts" users={users} departments={departments} currentUser={profile} initialTab="departments" />
                )}
                {activeTab === 'human-resources' && (isAdmin || hasHRPermission) && (
                  <HRManagement currentUser={profile} departments={departments} />
                )}
                {activeTab === 'crm-management' && (isAdmin || hasPermission('crm_feedback_view') || isITStaffOrOwner) && (
                  <CRMManagement currentUser={profile} departments={departments} />
                )}
                {activeTab === 'kham-suc-khoe' && (
                  <HealthCheckupManagement currentUser={profile} />
                )}
                {activeTab === 'settings' && (
                  <Settings profile={profile} departments={departments} />
                )}
              </React.Suspense>
             </motion.div>
           </AnimatePresence>
        </div>
      </main>
    </div>
  );
};

export default function App() {
  return (
    <DatabaseProvider>
      <MainApp />
    </DatabaseProvider>
  );
}

