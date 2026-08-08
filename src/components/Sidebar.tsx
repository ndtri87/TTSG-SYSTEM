import React from 'react';
import { 
  LayoutDashboard, 
  Kanban, 
  Users, 
  Settings, 
  LogOut, 
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Plus,
  Hospital,
  FileBarChart,
  Monitor,
  Calendar,
  MessageSquare,
  ShoppingCart,
  ShieldCheck,
  Briefcase,
  Activity,
  Stethoscope,
  Boxes,
  HeartHandshake
} from 'lucide-react';
import { useDatabase as useFirebase } from './FirebaseProvider';
import { isSuperAdmin, hasRole } from '../lib/permissions';
import { isHardcodedOwner } from '../lib/ownerAccounts';
import { motion, AnimatePresence } from 'motion/react';
import { Button, Badge } from './UI';
import { cn } from '../lib/utils';
import { LOGO_BASE64 } from '../lib/logo';

interface SidebarProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  isCollapsed: boolean;
  setIsCollapsed: (val: boolean) => void;
  onNewTask: () => void;
  chatUnreadCount?: number;
  isMobileOpen?: boolean;
  setIsMobileOpen?: (val: boolean) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ 
  activeTab, 
  onTabChange, 
  isCollapsed, 
  setIsCollapsed,
  onNewTask,
  chatUnreadCount = 0,
  isMobileOpen = false,
  setIsMobileOpen
}) => {
  const { profile, logOut, hasPermission } = useFirebase();

  const isITStaffOrOwner = hasRole(profile, 'owner') || hasRole(profile, 'it_staff') || isHardcodedOwner({ email: profile?.email, uid: profile?.uid });
  const isPurchasingOnly = hasRole(profile, 'purchasing_only');
  const isCssdOnly = hasRole(profile, 'cssd_only');
  const isAdmin = hasRole(profile, 'owner') || isSuperAdmin(profile);

  const hasTaskPermission = hasPermission('canViewAllTasks') || hasPermission('canCreateTasks') || hasPermission('canUpdateTaskStatus');
  const hasPurchasingPermission = hasPermission('canManagePurchasing');
  const hasAssetsPermission = hasPermission('canManageAssets');
  const hasUsersPermission = hasPermission('canManageUsers');
  const hasDepartmentsPermission = hasPermission('canManageDepartments');
  const hasHRPermission = hasPermission('canManageHR');
  const hasCrmPermission = hasPermission('crm_feedback_view') || isAdmin || isITStaffOrOwner;

  const hasTbytPermission = hasPermission('tbyt_device_view') || hasPermission('tbyt_transfer_view') || hasPermission('tbyt_repair_view') || hasPermission('tbyt_report_view');
  const hasInfectionControlPermission = hasPermission('infection_control_vouchers_view') || hasPermission('infection_control_process_view') || hasPermission('infection_control_inventory_view') || hasPermission('infection_control_catalog_view');
  const hasFmcgPermission = hasPermission('canManageFMCG') || hasRole(profile, 'fmcg_only');
  const hasHealthCheckupPermission = hasPermission('health_checkup_records_view') || hasPermission('canManageHealthCheckup') || hasRole(profile, 'health_checkup_only') || isITStaffOrOwner || isAdmin;

  const hasChatPermission = hasPermission('chat_view');

  const menuItems = [
    // Chat is visible for users who have the chat_view permission or is admin/owner
    ...(isAdmin || hasChatPermission || isITStaffOrOwner ? [
      { id: 'chat', label: 'Cộng đồng TTSG', icon: MessageSquare, badge: chatUnreadCount > 0 ? chatUnreadCount : undefined },
    ] : []),
    ...(isAdmin || hasTaskPermission || hasRole(profile, 'it_staff') ? [
      { id: 'task-management', label: 'Quản lý công việc', icon: CheckSquare },
    ] : []),
    // Quản lý TBYT (Medical Devices)
    // Assets Management
    ...(isAdmin || hasAssetsPermission ? [
      { id: 'assets', label: 'Tài sản', icon: Monitor }
    ] : []),
    // Quản lý TBYT (Medical Devices)
    ...(isAdmin || hasTbytPermission || isITStaffOrOwner ? [
      { id: 'medical-equipment', label: 'Quản lý TBYT', icon: Stethoscope }
    ] : []),
    // CSSD infection control
    ...(isAdmin || hasPermission('cssd_workflow_view') || isCssdOnly ? [
      { id: 'cssd', label: 'Quản lý CSSD', icon: ShieldCheck }
    ] : []),
    // Infection Control
    ...(isAdmin || hasInfectionControlPermission ? [
      { id: 'infection-control', label: 'Kiểm soát nhiễm khuẩn', icon: Activity }
    ] : []),
    // Purchasing Management
    ...(isAdmin || hasPurchasingPermission ? [
      { id: 'purchasing', label: 'Mua hàng', icon: ShoppingCart }
    ] : []),
    // Human Resources
    ...(isAdmin || hasHRPermission ? [
      { id: 'human-resources', label: 'Nhân sự', icon: Briefcase }
    ] : []),
    // CRM Module (Placed directly under HR as requested)
    ...(isAdmin || hasCrmPermission || isITStaffOrOwner ? [
      { id: 'crm-management', label: 'CRM', icon: HeartHandshake }
    ] : []),
    ...(isAdmin || hasHealthCheckupPermission || isITStaffOrOwner ? [
      { id: 'kham-suc-khoe', label: 'Khám sức khỏe', icon: FileBarChart },
    ] : []),
    ...(isAdmin || hasFmcgPermission || isITStaffOrOwner ? [
      { id: 'npp-warehouse', label: 'FMCG', icon: Boxes },
    ] : []),
    // Team Management
    ...(isAdmin || hasUsersPermission ? [
      { id: 'team', label: 'Đội ngũ', icon: Users }
    ] : []),
    // Departments Management
    ...(isAdmin || hasDepartmentsPermission ? [
      { id: 'departments', label: 'Khoa phòng', icon: Hospital }
    ] : []),
  ];

  return (
    <>
      {isMobileOpen && setIsMobileOpen && (
        <div 
          className="fixed inset-0 bg-black/20 backdrop-blur-sm z-30 md:hidden" 
          onClick={() => setIsMobileOpen(false)}
        />
      )}
      <aside 
        className={cn(
          "bg-white border-r border-zinc-200 transition-all duration-300 flex flex-col h-screen fixed md:sticky top-0 z-40 md:z-30 text-zinc-800",
          isCollapsed ? "w-16" : "w-64",
          isMobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        )}
      >
        <div className={cn("p-4 flex items-center justify-between border-b border-zinc-200 shrink-0 bg-white", isCollapsed && "px-2 py-3")}>
        {!isCollapsed ? (
          <div className="flex items-center justify-center w-full py-1">
            <img 
              src="/logo.png" 
              alt="Bệnh viện Tâm Trí Sài Gòn" 
              className="h-16 w-auto object-contain select-none" 
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = LOGO_BASE64;
              }}
            />
          </div>
        ) : (
          <div className="w-10 h-10 flex items-center justify-center mx-auto bg-white">
            <img 
              src="/logo.png" 
              alt="Tâm Trí Logo" 
              className="h-8 w-auto object-contain select-none" 
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = LOGO_BASE64;
              }}
            />
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto min-h-0 [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-thumb]:bg-zinc-200 hover:[&::-webkit-scrollbar-thumb]:bg-zinc-300">
         <nav className="space-y-0.5 pb-6 pt-4">
          {menuItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className={cn(
                  "w-full flex items-center justify-between px-4 py-2.5 rounded-none text-xs font-bold transition-all group relative border-l-4",
                  isActive 
                    ? "bg-zinc-100 text-[#009EE0] border-l-[#009EE0] border-t-0 border-r-0 border-b-0" 
                    : "text-zinc-600 hover:bg-zinc-50 hover:text-[#009EE0]/80 border-l-transparent border-t-0 border-r-0 border-b-0",
                  isCollapsed && "justify-center px-0"
                )}
                title={isCollapsed ? item.label : ""}
              >
                <div className="flex items-center gap-2.5">
                  <item.icon className="w-4 h-4 flex-shrink-0" />
                  {!isCollapsed && <span className="tracking-tight uppercase text-[10px]">{item.label}</span>}
                </div>
                {item.badge !== undefined && !isCollapsed && (
                  <Badge variant="error" className="flex items-center justify-center min-w-5 h-5 rounded-none text-[10px] px-1 focus:ring-0">{item.badge}</Badge>
                )}
                {item.badge !== undefined && isCollapsed && (
                  <span className="absolute top-2 right-2 w-2.5 h-2.5 bg-rose-500 rounded-none border border-white animate-pulse" />
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="p-5 border-t border-zinc-200 bg-zinc-50/50 shrink-0">
        <div className={cn("flex flex-col gap-5", isCollapsed && "items-center")}>
          {!isCollapsed && (
            <div className="flex items-center gap-3 px-1">
              <div className="w-10 h-10 rounded-none bg-zinc-100 flex-shrink-0 overflow-hidden border border-zinc-200 shadow-sm">
                {profile?.photoURL ? (
                  <img src={profile.photoURL} alt={profile.displayName} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-zinc-600 font-bold text-xs bg-zinc-100">
                    {profile?.displayName?.charAt(0)}
                  </div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-zinc-800 truncate">{profile?.displayName}</p>
                {profile?.customRoleLabel ? (
                  <Badge variant="default" className="mt-0.5 capitalize text-[10px] py-0 px-1.5 font-mono bg-rose-50 text-rose-600 border-rose-200 rounded-none">
                    {profile.customRoleLabel}
                  </Badge>
                ) : (
                  <Badge variant={profile?.role === 'owner' ? 'error' : profile?.role === 'it_staff' ? 'purple' : profile?.role === 'leader' ? 'warning' : profile?.role === 'purchasing_only' ? 'success' : profile?.role === 'cssd_only' ? 'success' : profile?.role === 'pr_only' ? 'warning' : 'default'} className="mt-0.5 capitalize text-[10px] py-0 px-1.5 font-mono rounded-none">
                    {profile?.role === 'owner' ? 'Admin' :
                     profile?.role === 'it_staff' ? 'IT Staff' :
                     profile?.role === 'leader' ? 'Leader' :
                     profile?.role === 'purchasing_only' ? 'Mua hàng' :
                     profile?.role === 'cssd_only' ? 'CSSD' :
                     profile?.role === 'pr_only' ? 'Chỉ tạo PR' : 'User'}
                  </Badge>
                )}
              </div>
            </div>
          )}
          
           <div className="space-y-0.5 w-full">
             <button
               onClick={() => onTabChange('settings')}
               className={cn(
                 "w-full flex items-center gap-2.5 px-4 py-2.5 rounded-none text-xs font-bold transition-all border-l-4 uppercase text-[10px]",
                 activeTab === 'settings' 
                   ? "bg-zinc-100 text-[#009EE0] border-l-[#009EE0] border-t-0 border-r-0 border-b-0" 
                   : "text-zinc-600 hover:bg-zinc-50 hover:text-[#009EE0]/80 border-l-transparent border-t-0 border-r-0 border-b-0",
                 isCollapsed && "justify-center px-0"
               )}
             >
               <Settings className="w-4 h-4 shrink-0" />
               {!isCollapsed && <span>Cài đặt</span>}
             </button>
             <button
               onClick={logOut}
               className={cn(
                 "w-full flex items-center gap-2.5 px-4 py-2.5 rounded-none text-xs font-bold text-rose-600 hover:bg-rose-50 transition-all border-l-4 border-l-transparent border-t-0 border-r-0 border-b-0 uppercase text-[10px]",
                 isCollapsed && "justify-center px-0"
               )}
             >
              <LogOut className="w-4 h-4 shrink-0" />
              {!isCollapsed && <span>Đăng xuất</span>}
            </button>
          </div>
        </div>
      </div>

      <button 
        onClick={() => setIsCollapsed(!isCollapsed)}
        className="absolute -right-3.5 top-24 w-7 h-7 bg-white border border-zinc-200 rounded-none hidden md:flex items-center justify-center text-zinc-400 hover:text-zinc-900 shadow-sm transition-all active:scale-95 z-20 hover:border-zinc-300"
      >
        {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
      </button>
    </aside>
    </>
  );
};
