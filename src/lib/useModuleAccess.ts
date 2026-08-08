import { useMemo } from 'react';
import { UserProfile } from '../types';
import { isSuperAdmin, hasRole, RolePermissions } from './permissions';
import { isHardcodedOwner } from './ownerAccounts';

type HasPermissionFn = (permissionKey: keyof Omit<RolePermissions, 'id' | 'name'>) => boolean;

/**
 * Gom logic tính các cờ quyền theo từng phân hệ (module) — trước đây bị lặp lại gần như y hệt
 * ở cả App.tsx và Sidebar.tsx (2 nguồn tính toán độc lập cho cùng 1 câu hỏi "user này được xem
 * module nào"), dễ gây lệch nhau khi chỉnh sửa. Giờ cả 2 nơi dùng chung 1 hook duy nhất.
 */
export function useModuleAccess(profile: UserProfile | null, hasPermission: HasPermissionFn) {
  return useMemo(() => {
    const isITStaffOrOwner = hasRole(profile, 'owner') || hasRole(profile, 'it_staff') || isHardcodedOwner({ email: profile?.email, uid: profile?.uid });
    const isAdmin = hasRole(profile, 'owner') || isSuperAdmin(profile);

    const isPurchasingOnly = hasRole(profile, 'purchasing_only');
    const isAssetsOnly = hasRole(profile, 'assets_only');
    const isCssdOnly = hasRole(profile, 'cssd_only');

    const hasChatPermission = hasPermission('chat_view') || isAdmin || isITStaffOrOwner;
    const hasTaskPermission = hasPermission('canViewAllTasks') || hasPermission('canCreateTasks') || hasPermission('canUpdateTaskStatus');
    const hasPurchasingPermission = hasPermission('canManagePurchasing');
    const hasAssetsPermission = hasPermission('canManageAssets');
    const hasTbytPermission = hasPermission('tbyt_device_view') || hasPermission('tbyt_transfer_view') || hasPermission('tbyt_repair_view') || hasPermission('tbyt_report_view');
    const hasUsersPermission = hasPermission('canManageUsers');
    const hasDepartmentsPermission = hasPermission('canManageDepartments');
    const hasHRPermission = hasPermission('canManageHR');
    const hasInfectionControlPermission = hasPermission('infection_control_vouchers_view') || hasPermission('infection_control_process_view') || hasPermission('infection_control_inventory_view') || hasPermission('infection_control_catalog_view');
    const hasFmcgPermission = hasPermission('canManageFMCG') || hasRole(profile, 'fmcg_only');
    const hasCrmPermission = hasPermission('crm_feedback_view') || isAdmin || isITStaffOrOwner;
    const hasHealthCheckupPermission = hasPermission('health_checkup_records_view') || hasPermission('canManageHealthCheckup') || hasRole(profile, 'health_checkup_only') || isITStaffOrOwner || isAdmin;
    const hasCssdPermission = isAdmin || hasPermission('cssd_workflow_view') || isCssdOnly;

    return {
      isITStaffOrOwner,
      isAdmin,
      isPurchasingOnly,
      isAssetsOnly,
      isCssdOnly,
      hasChatPermission,
      hasTaskPermission,
      hasPurchasingPermission,
      hasAssetsPermission,
      hasTbytPermission,
      hasUsersPermission,
      hasDepartmentsPermission,
      hasHRPermission,
      hasInfectionControlPermission,
      hasFmcgPermission,
      hasCrmPermission,
      hasHealthCheckupPermission,
      hasCssdPermission,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile, hasPermission]);
}
