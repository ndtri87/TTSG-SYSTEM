/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { UserProfile, UserRole } from '../types';

export interface PermissionTreeNode {
  id: string; // ID của nút (có thể là key quyền hoặc mã định danh nhóm)
  title: string;
  description?: string;
  screen?: string; // Tên màn hình giao diện cụ thể chứa chức năng này
  children?: PermissionTreeNode[];
}

export interface RolePermissions {
  id: string; // e.g. 'owner', 'it_staff', 'leader', 'member', 'view_only'
  name: string; // Tên vai trò hiển thị thân thiện

  // --- HỆ THỐNG PHÂN QUYỀN CŨ (BACKWARD COMPATIBILITY) ---
  canViewAllTasks: boolean;
  canCreateTasks: boolean;
  canUpdateTaskStatus: boolean;
  canEditAllTasks: boolean;
  canDeleteTasks: boolean;
  canManageAssets: boolean;
  canManageDepartments: boolean;
  canManageUsers: boolean;
  canSyncData: boolean;
  canManagePurchasing: boolean;
  canManageHR: boolean;

  // --- HỆ THỐNG PHÂN QUYỀN PHÂN RÃ HÌNH CÂY CHI TIẾT (TREE PERMISSIONS) ---
  // Phân hệ 1: Quản lý Sự vụ & Sự cố (Task & Incident Management)
  task_kanban_view: boolean;
  task_kanban_edit: boolean;
  task_kanban_delete: boolean;
  task_list_view: boolean;
  task_list_edit: boolean;
  task_list_delete: boolean;
  task_plan_view: boolean;
  task_plan_edit: boolean;
  task_plan_delete: boolean;
  task_report_view: boolean;
  task_report_edit: boolean;
  task_report_delete: boolean;

  // Phân hệ 2: Quản lý Tài sản (Asset Management)
  asset_preset_view: boolean;
  asset_preset_edit: boolean;
  asset_preset_delete: boolean;
  asset_items_view: boolean;
  asset_items_edit: boolean;
  asset_items_delete: boolean;
  asset_inventory_view: boolean;
  asset_inventory_edit: boolean;
  asset_inventory_delete: boolean;
  asset_liquidation_view: boolean;
  asset_liquidation_edit: boolean;
  asset_liquidation_delete: boolean;

  // Phân hệ 3: Kiểm soát nhiễm khuẩn CSSD (CSSD Management)
  cssd_workflow_view: boolean;
  cssd_workflow_edit: boolean;
  cssd_workflow_delete: boolean;
  cssd_batches_view: boolean;
  cssd_batches_edit: boolean;
  cssd_batches_delete: boolean;
  cssd_master_view: boolean;
  cssd_master_edit: boolean;
  cssd_master_delete: boolean;
  cssd_trace_view: boolean;
  cssd_trace_edit: boolean;
  cssd_trace_delete: boolean;

  // Phân hệ 4: Mua hàng & Đấu thầu Viện (Purchasing Management)
  purchasing_pr_view: boolean;
  purchasing_pr_edit: boolean;
  purchasing_pr_delete: boolean;
  purchasing_po_view: boolean;
  purchasing_po_edit: boolean;
  purchasing_po_delete: boolean;
  purchasing_supplier_view: boolean;
  purchasing_supplier_edit: boolean;
  purchasing_supplier_delete: boolean;
  purchasing_contract_view: boolean;
  purchasing_contract_edit: boolean;
  purchasing_contract_delete: boolean;
  purchasing_payment_view: boolean;
  purchasing_payment_edit: boolean;
  purchasing_payment_delete: boolean;
  purchasing_budget_view: boolean;
  purchasing_budget_edit: boolean;
  purchasing_budget_delete: boolean;

  // Phân hệ 5: Cơ cấu Khoa phòng (Department Management)
  dept_tree_view: boolean;
  dept_tree_edit: boolean;
  dept_tree_delete: boolean;

  // Phân hệ 6: Cài đặt hệ thống (System Settings)
  settings_users_view: boolean;
  settings_users_edit: boolean;
  settings_users_delete: boolean;

  // Phân hệ 7: Quản lý Nhân sự (HR Management)
  hr_employees_view: boolean;
  hr_employees_edit: boolean;
  hr_employees_delete: boolean;
  hr_payroll_view: boolean;
  hr_payroll_edit: boolean;
  hr_payroll_delete: boolean;
  hr_settings_view: boolean;
  hr_settings_edit: boolean;
  hr_settings_delete: boolean;
  hr_sandbox_view: boolean;
  hr_sandbox_delete: boolean;

  // Phân hệ 8: Cộng Đồng TTSG (Internal Chat Community)
  chat_view: boolean;
  chat_edit: boolean;
  chat_delete: boolean;

  // Phân hệ 9: Quản lý Thiết bị Y tế (Medical Equipment Management)
  tbyt_device_view: boolean;
  tbyt_device_edit: boolean;
  tbyt_device_delete: boolean;
  tbyt_transfer_view: boolean;
  tbyt_transfer_edit: boolean;
  tbyt_transfer_delete: boolean;
  tbyt_repair_view: boolean;
  tbyt_repair_edit: boolean;
  tbyt_repair_delete: boolean;
  tbyt_report_view: boolean;
  tbyt_report_edit: boolean;
  tbyt_report_delete: boolean;

  // Phân hệ 10: Kiểm soát nhiễm khuẩn (Infection Control)
  infection_control_vouchers_view: boolean;
  infection_control_vouchers_edit: boolean;
  infection_control_vouchers_delete: boolean;
  infection_control_process_view: boolean;
  infection_control_process_edit: boolean;
  infection_control_process_delete: boolean;
  infection_control_inventory_view: boolean;
  infection_control_inventory_edit: boolean;
  infection_control_inventory_delete: boolean;
  infection_control_catalog_view: boolean;
  infection_control_catalog_edit: boolean;
  infection_control_catalog_delete: boolean;

  // Phân hệ 11: Quản lý Kho FMCG
  fmcg_inbound_view: boolean;
  fmcg_inbound_edit: boolean;
  fmcg_inbound_delete: boolean;
  fmcg_outbound_view: boolean;
  fmcg_outbound_edit: boolean;
  fmcg_outbound_delete: boolean;
  fmcg_logs_view: boolean;
  fmcg_logs_delete: boolean;
  fmcg_reports_view: boolean;
  fmcg_reports_edit: boolean;
  fmcg_analytics_view: boolean;
  fmcg_config_view: boolean;
  fmcg_config_edit: boolean;
  fmcg_config_delete: boolean;
  fmcg_catalog_view: boolean;
  fmcg_catalog_edit: boolean;
  fmcg_catalog_delete: boolean;

  // Phân hệ 12: Quản lý Chăm sóc khách hàng & CRM (CRM TTSG)
  crm_home_view?: boolean;
  crm_home_edit?: boolean;
  crm_home_delete?: boolean;
  crm_accounts_view?: boolean;
  crm_accounts_edit?: boolean;
  crm_accounts_delete?: boolean;
  crm_contacts_view?: boolean;
  crm_contacts_edit?: boolean;
  crm_contacts_delete?: boolean;
  crm_leads_view?: boolean;
  crm_leads_edit?: boolean;
  crm_leads_delete?: boolean;
  crm_opportunities_view?: boolean;
  crm_opportunities_edit?: boolean;
  crm_opportunities_delete?: boolean;
  crm_emails_view?: boolean;
  crm_emails_edit?: boolean;
  crm_emails_delete?: boolean;
  crm_calendar_view?: boolean;
  crm_calendar_edit?: boolean;
  crm_calendar_delete?: boolean;
  crm_meetings_view?: boolean;
  crm_meetings_edit?: boolean;
  crm_meetings_delete?: boolean;
  crm_calls_view?: boolean;
  crm_calls_edit?: boolean;
  crm_calls_delete?: boolean;
  crm_tasks_view?: boolean;
  crm_tasks_edit?: boolean;
  crm_tasks_delete?: boolean;
  crm_cases_view?: boolean;
  crm_cases_edit?: boolean;
  crm_cases_delete?: boolean;
  crm_feedback_view?: boolean;
  crm_feedback_edit?: boolean;
  crm_feedback_delete?: boolean;
  crm_catalogs_view?: boolean;
  crm_catalogs_edit?: boolean;
  crm_catalogs_delete?: boolean;
  crm_kb_view?: boolean;
  crm_kb_edit?: boolean;
  crm_kb_delete?: boolean;
  crm_permissions_view?: boolean;
  crm_permissions_edit?: boolean;
  crm_permissions_delete?: boolean;

  // Phân hệ 13: Quản lý Khám sức khỏe (Health Checkup Management)
  health_checkup_records_view?: boolean;
  health_checkup_records_edit?: boolean;
  health_checkup_records_delete?: boolean;
  health_checkup_ocr_view?: boolean;
  health_checkup_ocr_edit?: boolean;
  health_checkup_reports_view?: boolean;
  health_checkup_reports_edit?: boolean;
  health_checkup_config_view?: boolean;
  health_checkup_config_edit?: boolean;
  health_checkup_config_delete?: boolean;

  [key: string]: any; // Hỗ trợ truy cập động thông qua key string
}

/**
 * 📌 CẤU TRÚC PHÂN CẤP CÂY PHÂN QUYỀN CHI TIẾT (PERMISSION TREE)
 * Ánh xạ trực tiếp 100% đến các màn hình và tab giao diện trong hệ thống thực tế.
 */
export const PERMISSION_TREE: PermissionTreeNode[] = [
  {
    id: 'module_task',
    title: 'Phân hệ 1: Quản lý Sự vụ & Sự cố (Task & Incident Management)',
    screen: 'Màn hình chính: Quản lý công việc',
    children: [
      {
        id: 'group_task_kanban',
        title: 'Tổng quan & Bảng Kanban',
        screen: 'Tab Dashboard / Kanban',
        children: [
          { id: 'task_kanban_view', title: 'Quyền Xem', description: 'Cho phép quan sát bảng Kanban tổng thể và biểu đồ tiến độ sự cố.' },
          { id: 'task_kanban_edit', title: 'Quyền Sửa', description: 'Cho phép thêm mới sự cố hoặc kéo thả chuyển trạng thái xử lý.' },
          { id: 'task_kanban_delete', title: 'Quyền Xóa', description: 'Cho phép xóa sự vụ trực tiếp từ giao diện Kanban.' }
        ]
      },
      {
        id: 'group_task_list',
        title: 'Danh sách Sự vụ chi tiết',
        screen: 'Tab Sự vụ',
        children: [
          { id: 'task_list_view', title: 'Quyền Xem', description: 'Cho phép xem và tìm kiếm/lọc danh sách sự vụ toàn viện.' },
          { id: 'task_list_edit', title: 'Quyền Sửa', description: 'Cho phép cập nhật thông tin chi tiết sự cố, điều chỉnh mức độ ưu tiên, gán chuyên viên phụ trách.' },
          { id: 'task_list_delete', title: 'Quyền Xóa', description: 'Cho phép xóa vĩnh viễn sự cố khỏi danh sách dữ liệu.' }
        ]
      },
      {
        id: 'group_task_plan',
        title: 'Kế hoạch Công tác tuần',
        screen: 'Tab Kế hoạch',
        children: [
          { id: 'task_plan_view', title: 'Quyền Xem', description: 'Cho phép xem lịch công tác và kế hoạch hoạt động khoa phòng.' },
          { id: 'task_plan_edit', title: 'Quyền Sửa', description: 'Cho phép lập kế hoạch mới, cập nhật nội dung hoạt động, điều chỉnh màu sắc hiển thị.' },
          { id: 'task_plan_delete', title: 'Quyền Xóa', description: 'Cho phép xóa bỏ kế hoạch công tác.' }
        ]
      },
      {
        id: 'group_task_report',
        title: 'Báo cáo Thống kê & Phân tích',
        screen: 'Tab Báo cáo',
        children: [
          { id: 'task_report_view', title: 'Quyền Xem', description: 'Cho phép xem báo cáo hiệu suất, tỷ lệ khắc phục lỗi và thống kê quá hạn.' },
          { id: 'task_report_edit', title: 'Quyền Sửa', description: 'Cho phép điều chỉnh mục tiêu chỉ số (KPI), xuất file báo cáo Excel toàn diện.' },
          { id: 'task_report_delete', title: 'Quyền Xóa', description: 'Cho phép xóa dữ liệu lưu trữ lịch sử báo cáo định kỳ.' }
        ]
      }
    ]
  },
  {
    id: 'module_asset',
    title: 'Phân hệ 2: Quản lý Tài sản (Asset Management)',
    screen: 'Màn hình chính: Tài sản',
    children: [
      {
        id: 'group_asset_preset',
        title: 'Danh mục thiết bị mẫu (Presets)',
        screen: 'Tab Thiết lập danh mục trong Tài sản',
        children: [
          { id: 'asset_preset_view', title: 'Quyền Xem', description: 'Cho phép xem danh mục nhóm sản phẩm và thiết bị mẫu cấu hình sẵn.' },
          { id: 'asset_preset_edit', title: 'Quyền Sửa', description: 'Cho phép thêm mới loại sản phẩm, sửa đổi thông tin mẫu.' },
          { id: 'asset_preset_delete', title: 'Quyền Xóa', description: 'Cho phép xóa nhóm thiết bị mẫu khỏi hệ thống.' }
        ]
      },
      {
        id: 'group_asset_items',
        title: 'Danh sách và cấp phát tài sản chi tiết',
        screen: 'Tab Cấp phát & Danh sách tài sản',
        children: [
          { id: 'asset_items_view', title: 'Quyền Xem', description: 'Cho phép tra cứu số sê-ri, mã tài sản, người sử dụng và khoa phòng lưu hành.' },
          { id: 'asset_items_edit', title: 'Quyền Sửa', description: 'Cho phép thêm mới máy móc, cập nhật thông tin bàn giao/thu hồi và thay đổi trạng thái thiết bị.' },
          { id: 'asset_items_delete', title: 'Quyền Xóa', description: 'Cho phép xóa hồ sơ máy móc khỏi hệ thống quản lý.' }
        ]
      },
      {
        id: 'group_asset_inventory',
        title: 'Hồ sơ kiểm kê tài sản',
        screen: 'Tab Kiểm kê tài sản',
        children: [
          { id: 'asset_inventory_view', title: 'Quyền Xem', description: 'Cho phép xem lịch sử và kết quả các đợt kiểm kê tài sản.' },
          { id: 'asset_inventory_edit', title: 'Quyền Sửa', description: 'Cho phép lập phiếu kiểm kê mới, cập nhật số lượng và đánh giá hao mòn.' },
          { id: 'asset_inventory_delete', title: 'Quyền Xóa', description: 'Cho phép xóa biên bản kiểm kê cũ.' }
        ]
      },
      {
        id: 'group_asset_liquidation',
        title: 'Hồ sơ Thanh lý thiết bị',
        screen: 'Tab Thanh lý tài sản',
        children: [
          { id: 'asset_liquidation_view', title: 'Quyền Xem', description: 'Cho phép xem danh sách máy móc đã làm thủ tục thanh lý.' },
          { id: 'asset_liquidation_edit', title: 'Quyền Sửa', description: 'Cho phép lập biên bản đề nghị thanh lý, tải lên chứng từ pháp lý.' },
          { id: 'asset_liquidation_delete', title: 'Quyền Xóa', description: 'Cho phép xóa hồ sơ đề xuất thanh lý.' }
        ]
      }
    ]
  },
  {
    id: 'module_cssd',
    title: 'Phân hệ 3: Kiểm soát nhiễm khuẩn (CSSD Management)',
    screen: 'Màn hình chính: Kiểm soát nhiễm khuẩn CSSD',
    children: [
      {
        id: 'group_cssd_workflow',
        title: 'Giám sát Quy trình hấp sấy dụng cụ',
        screen: 'Tab Quy trình xử lý dụng cụ',
        children: [
          { id: 'cssd_workflow_view', title: 'Quyền Xem', description: 'Cho phép xem sơ đồ quy trình, chu trình và nhiệt độ thời gian thực của các nồi hấp.' },
          { id: 'cssd_workflow_edit', title: 'Quyền Sửa', description: 'Cho phép vận hành bắt đầu chu trình, hoàn tất đóng gói và ghi nhận kiểm tra chất lượng khay.' },
          { id: 'cssd_workflow_delete', title: 'Quyền Xóa', description: 'Cho phép hủy khẩn cấp chu trình tiệt khuẩn đang chạy.' }
        ]
      },
      {
        id: 'group_cssd_batches',
        title: 'Quản lý Lô tiệt khuẩn (Batches)',
        screen: 'Tab Lô tiệt khuẩn',
        children: [
          { id: 'cssd_batches_view', title: 'Quyền Xem', description: 'Cho phép xem danh sách các lô sấy dụng cụ phẫu thuật.' },
          { id: 'cssd_batches_edit', title: 'Quyền Sửa', description: 'Cho phép thêm lô sấy mới, cập nhật kết quả chỉ thị hóa học/sinh học.' },
          { id: 'cssd_batches_delete', title: 'Quyền Xóa', description: 'Cho phép xóa lô sấy khỏi nhật ký lưu trữ.' }
        ]
      },
      {
        id: 'group_cssd_master',
        title: 'Danh mục set dụng cụ phẫu thuật chuẩn',
        screen: 'Tab Khai báo danh mục dụng cụ',
        children: [
          { id: 'cssd_master_view', title: 'Quyền Xem', description: 'Cho phép xem cấu trúc định mức và thành phần dụng cụ của từng set khay mổ.' },
          { id: 'cssd_master_edit', title: 'Quyền Sửa', description: 'Cho phép khai báo set khay dụng cụ mới, cập nhật định mức số lượng.' },
          { id: 'cssd_master_delete', title: 'Quyền Xóa', description: 'Cho phép xóa bỏ set dụng cụ khỏi danh mục chuẩn.' }
        ]
      },
      {
        id: 'group_cssd_trace',
        title: 'Truy xuất nguồn gốc ca phẫu thuật',
        screen: 'Tab Truy xuất nguồn gốc',
        children: [
          { id: 'cssd_trace_view', title: 'Quyền Xem', description: 'Cho phép tra cứu mã vạch, lịch sử đóng gói sấy hấp của từng khay dụng cụ.' },
          { id: 'cssd_trace_edit', title: 'Quyền Sửa', description: 'Cho phép ghi nhận liên kết quét mã vạch khay dụng cụ sử dụng cho bệnh nhân ca mổ.' },
          { id: 'cssd_trace_delete', title: 'Quyền Xóa', description: 'Cho phép hủy liên kết sử dụng khay dụng cụ của ca mổ.' }
        ]
      }
    ]
  },
  {
    id: 'module_purchasing',
    title: 'Phân hệ 4: Mua hàng & Đấu thầu Viện (Purchasing Management)',
    screen: 'Màn hình chính: Mua hàng & Đấu thầu Viện',
    children: [
      {
        id: 'group_purchasing_pr',
        title: 'Yêu cầu mua sắm tài sản (PR)',
        screen: 'Tab Yêu cầu PR',
        children: [
          { id: 'purchasing_pr_view', title: 'Quyền Xem', description: 'Cho phép xem danh sách yêu cầu mua sắm PR do các khoa trình lên.' },
          { id: 'purchasing_pr_edit', title: 'Quyền Sửa', description: 'Cho phép lập yêu cầu mua sắm PR, thực hiện quy trình xét duyệt/phê duyệt đề xuất.' },
          { id: 'purchasing_pr_delete', title: 'Quyền Xóa', description: 'Cho phép từ chối hoặc hủy bỏ phiếu PR.' }
        ]
      },
      {
        id: 'group_purchasing_po',
        title: 'Đơn đặt hàng mua sắm (PO)',
        screen: 'Tab Đơn mua hàng PO',
        children: [
          { id: 'purchasing_po_view', title: 'Quyền Xem', description: 'Cho phép xem danh sách các đơn hàng PO đã phát hành gửi nhà cung cấp.' },
          { id: 'purchasing_po_edit', title: 'Quyền Sửa', description: 'Cho phép lập đơn đặt hàng PO mới, cập nhật tiến độ giao nhận máy móc.' },
          { id: 'purchasing_po_delete', title: 'Quyền Xóa', description: 'Cho phép hủy đơn đặt hàng PO.' }
        ]
      },
      {
        id: 'group_purchasing_supplier',
        title: 'Quản trị hồ sơ Nhà cung cấp',
        screen: 'Tab Nhà cung cấp',
        children: [
          { id: 'purchasing_supplier_view', title: 'Quyền Xem', description: 'Cho phép xem danh sách, thông tin tài khoản và xếp hạng uy tín đối tác.' },
          { id: 'purchasing_supplier_edit', title: 'Quyền Sửa', description: 'Cho phép thêm mới nhà cung cấp, hiệu chỉnh hồ sơ pháp lý, cấu hình tài khoản ngân hàng.' },
          { id: 'purchasing_supplier_delete', title: 'Quyền Xóa', description: 'Cho phép xóa nhà cung cấp khỏi danh bạ.' }
        ]
      },
      {
        id: 'group_purchasing_contract',
        title: 'Quản lý Hợp đồng mua bán',
        screen: 'Tab Hợp đồng',
        children: [
          { id: 'purchasing_contract_view', title: 'Quyền Xem', description: 'Cho phép xem danh sách các hợp đồng thương mại, thời hạn và giá trị.' },
          { id: 'purchasing_contract_edit', title: 'Quyền Sửa', description: 'Cho phép soạn thảo hợp đồng mới, cập nhật điều khoản và tải tài liệu quét (scan) đính kèm.' },
          { id: 'purchasing_contract_delete', title: 'Quyền Xóa', description: 'Cho phép hủy bỏ hoặc xóa hợp đồng khỏi kho lưu trữ.' }
        ]
      },
      {
        id: 'group_purchasing_payment',
        title: 'Yêu cầu và Đề nghị Thanh toán',
        screen: 'Tab Thanh toán',
        children: [
          { id: 'purchasing_payment_view', title: 'Quyền Xem', description: 'Cho phép xem tiến trình thanh toán từng đợt theo cam kết hợp đồng.' },
          { id: 'purchasing_payment_edit', title: 'Quyền Sửa', description: 'Cho phép lập hồ sơ đề nghị thanh toán, phê duyệt hồ sơ giải ngân.' },
          { id: 'purchasing_payment_delete', title: 'Quyền Xóa', description: 'Cho phép xóa phiếu đề xuất thanh toán.' }
        ]
      },
      {
        id: 'group_purchasing_budget',
        title: 'Hạn mức Ngân sách Khoa phòng',
        screen: 'Tab Quản lý ngân sách',
        children: [
          { id: 'purchasing_budget_view', title: 'Quyền Xem', description: 'Cho phép xem ngân sách và hạn mức chi tiêu được phân bổ cho từng khoa.' },
          { id: 'purchasing_budget_edit', title: 'Quyền Sửa', description: 'Cho phép thiết lập ngân sách định kỳ, điều chỉnh hạn mức chi phí mua sắm.' },
          { id: 'purchasing_budget_delete', title: 'Quyền Xóa', description: 'Cho phép thu hồi/xóa ngân sách của đơn vị.' }
        ]
      }
    ]
  },
  {
    id: 'module_dept',
    title: 'Phân hệ 5: Cơ cấu Khoa phòng (Department Management)',
    screen: 'Màn hình chính: Cơ cấu Khoa phòng',
    children: [
      {
        id: 'group_dept_tree',
        title: 'Sơ đồ tổ chức bệnh viện',
        screen: 'Sơ đồ cơ cấu Khoa phòng',
        children: [
          { id: 'dept_tree_view', title: 'Quyền Xem', description: 'Cho phép quan sát sơ đồ phân cấp Tòa nhà > Tầng > Khoa phòng / Phòng khám.' },
          { id: 'dept_tree_edit', title: 'Quyền Sửa', description: 'Cho phép quy hoạch thêm đơn vị mới, thay đổi vị trí trực thuộc.' },
          { id: 'dept_tree_delete', title: 'Quyền Xóa', description: 'Cho phép xóa bỏ khoa phòng khỏi cơ cấu tổ chức viện.' }
        ]
      }
    ]
  },
  {
    id: 'module_settings',
    title: 'Phân hệ 6: Cài đặt hệ thống (System Settings)',
    screen: 'Màn hình chính: Cài đặt hệ thống',
    children: [
      {
        id: 'group_settings_users',
        title: 'Quản lý Tài khoản & Phân quyền',
        screen: 'Tab Quản lý thành viên / Ma trận quyền',
        children: [
          { id: 'settings_users_view', title: 'Quyền Xem', description: 'Cho phép xem danh sách nhân viên đăng ký sử dụng hệ thống và vai trò được phân bổ.' },
          { id: 'settings_users_edit', title: 'Quyền Sửa', description: 'Cho phép phê duyệt tài khoản mới, gán khoa phòng phụ trách và điều chỉnh cấu trúc cây quyền hạn.' },
          { id: 'settings_users_delete', title: 'Quyền Xóa', description: 'Cho phép khóa tài khoản hoặc xóa vĩnh viễn nhân sự khỏi hệ thống.' }
        ]
      }
    ]
  },
  {
    id: 'module_hr',
    title: 'Phân hệ 7: Nhân sự (HR & Payroll Management)',
    screen: 'Màn hình chính: Quản lý Nhân sự',
    children: [
      {
        id: 'group_hr_employees',
        title: 'Hồ sơ & Danh sách nhân sự',
        screen: 'Tab Hồ sơ nhân sự',
        children: [
          { id: 'hr_employees_view', title: 'Quyền Xem', description: 'Cho phép tra cứu, xem danh sách và thông tin hồ sơ nhân sự.' },
          { id: 'hr_employees_edit', title: 'Quyền Sửa', description: 'Cho phép thêm mới, chỉnh sửa thông tin hồ sơ hoặc đồng bộ thông tin nhân sự.' },
          { id: 'hr_employees_delete', title: 'Quyền Xóa', description: 'Cho phép xóa hồ sơ nhân sự khỏi danh sách.' }
        ]
      },
      {
        id: 'group_hr_payroll',
        title: 'Bảng lương & Gửi phiếu lương',
        screen: 'Tab Bảng lương',
        children: [
          { id: 'hr_payroll_view', title: 'Quyền Xem', description: 'Cho phép xem bảng lương, chi tiết thu nhập từng tháng của nhân viên.' },
          { id: 'hr_payroll_edit', title: 'Quyền Sửa', description: 'Cho phép nhập file Excel bảng lương, tính toán, duyệt hoặc gửi Email phiếu lương hàng loạt.' },
          { id: 'hr_payroll_delete', title: 'Quyền Xóa', description: 'Cho phép xóa bảng lương tháng.' }
        ]
      },
      {
        id: 'group_hr_settings',
        title: 'Cấu hình SMTP & Mẫu Email',
        screen: 'Tab Cấu hình máy chủ email',
        children: [
          { id: 'hr_settings_view', title: 'Quyền Xem', description: 'Cho phép xem thông tin cấu hình máy chủ SMTP gửi thư và các mẫu email.' },
          { id: 'hr_settings_edit', title: 'Quyền Sửa', description: 'Cho phép thiết lập, cập nhật tham số SMTP, tài khoản gửi mail và chỉnh sửa mẫu email.' },
          { id: 'hr_settings_delete', title: 'Quyền Xóa', description: 'Cho phép xóa hoặc khôi phục cấu hình mặc định.' }
        ]
      },
      {
        id: 'group_hr_sandbox',
        title: 'Hộp thư mô phỏng (Sandbox)',
        screen: 'Tab Hộp thư mô phỏng',
        children: [
          { id: 'hr_sandbox_view', title: 'Quyền Xem', description: 'Cho phép xem hộp thư mô phỏng (Sandbox).' },
          { id: 'hr_sandbox_delete', title: 'Quyền Xóa', description: 'Cho phép xóa thư điện tử trong hộp thư mô phỏng.' }
        ]
      }
    ]
  },
  {
    id: 'module_chat',
    title: 'Phân hệ 8: Cộng Đồng TTSG (Internal Chat Community)',
    screen: 'Màn hình chính: Cộng đồng TTSG',
    children: [
      {
        id: 'group_chat',
        title: 'Trò chuyện & Trao đổi thông tin',
        screen: 'Giao diện Chat nội bộ',
        children: [
          { id: 'chat_view', title: 'Quyền Xem', description: 'Cho phép truy cập, đọc và gửi tin nhắn trong các kênh/nhóm cộng đồng.' },
          { id: 'chat_edit', title: 'Quyền Sửa', description: 'Cho phép tạo nhóm chat mới, thêm/bớt thành viên hoặc đính kèm tệp tin.' },
          { id: 'chat_delete', title: 'Quyền Xóa', description: 'Cho phép giải tán nhóm trò chuyện hoặc xóa tin nhắn đã gửi.' }
        ]
      }
    ]
  },
  {
    id: 'module_tbyt',
    title: 'Phân hệ 9: Quản lý Thiết bị Y tế (Medical Equipment Management)',
    screen: 'Màn hình chính: Quản lý TBYT',
    children: [
      {
        id: 'group_tbyt_device',
        title: 'Thiết bị & Kho tổng',
        screen: 'Tab Thiết bị & Kho tổng',
        children: [
          { id: 'tbyt_device_view', title: 'Quyền Xem', description: 'Cho phép xem danh sách thiết bị y tế và kho tổng, lọc theo loại, khoa phòng.' },
          { id: 'tbyt_device_edit', title: 'Quyền Sửa', description: 'Cho phép nhập kho mới, cập nhật thông tin thiết bị y tế, in nhãn QR.' },
          { id: 'tbyt_device_delete', title: 'Quyền Xóa', description: 'Cho phép xóa thông tin thiết bị y tế khỏi hệ thống.' }
        ]
      },
      {
        id: 'group_tbyt_transfer',
        title: 'Bàn giao & Luân chuyển',
        screen: 'Tab Bàn giao & Luân chuyển',
        children: [
          { id: 'tbyt_transfer_view', title: 'Quyền Xem', description: 'Cho phép xem lịch sử bàn giao, luân chuyển và thu hồi thiết bị.' },
          { id: 'tbyt_transfer_edit', title: 'Quyền Sửa', description: 'Cho phép thực hiện bàn giao cho khoa lâm sàng, duyệt yêu cầu luân chuyển, thu hồi về kho.' },
          { id: 'tbyt_transfer_delete', title: 'Quyền Xóa', description: 'Cho phép hủy yêu cầu luân chuyển hoặc bàn giao.' }
        ]
      },
      {
        id: 'group_tbyt_repair',
        title: 'Sửa chữa & Bảo trì',
        screen: 'Tab Sửa chữa & Bảo trì',
        children: [
          { id: 'tbyt_repair_view', title: 'Quyền Xem', description: 'Cho phép xem danh sách yêu cầu sửa chữa, bảo trì định kỳ, hiệu chuẩn thiết bị.' },
          { id: 'tbyt_repair_edit', title: 'Quyền Sửa', description: 'Cho phép tạo yêu cầu báo hỏng, cập nhật tiến độ sửa chữa, lập lịch bảo trì định kỳ.' },
          { id: 'tbyt_repair_delete', title: 'Quyền Xóa', description: 'Cho phép xóa phiếu sửa chữa hoặc lịch bảo trì định kỳ.' }
        ]
      },
      {
        id: 'group_tbyt_report',
        title: 'Định mức & Báo cáo',
        screen: 'Tab Định mức & Báo cáo',
        children: [
          { id: 'tbyt_report_view', title: 'Quyền Xem', description: 'Cho phép xem định mức thiết bị các khoa phòng, biểu đồ thống kê, báo cáo xuất nhập tồn, nhật ký hoạt động.' },
          { id: 'tbyt_report_edit', title: 'Quyền Sửa', description: 'Cho phép thiết lập định mức tối thiểu cho các khoa phòng.' },
          { id: 'tbyt_report_delete', title: 'Quyền Xóa', description: 'Cho phép xóa cấu hình định mức khoa phòng.' }
        ]
      }
    ]
  },
  {
    id: 'module_infection_control',
    title: 'Phân hệ 10: Kiểm soát nhiễm khuẩn (Infection Control)',
    screen: 'Màn hình chính: Kiểm soát nhiễm khuẩn',
    children: [
      {
        id: 'group_infection_control_vouchers',
        title: 'Phiếu Nhập & Phiếu Xuất',
        screen: 'Tab Phiếu Nhập / Phiếu Xuất',
        children: [
          { id: 'infection_control_vouchers_view', title: 'Quyền Xem', description: 'Cho phép xem các phiếu nhập kho dụng cụ/đồ vải và phiếu xuất cho các khoa phòng.' },
          { id: 'infection_control_vouchers_edit', title: 'Quyền Sửa', description: 'Cho phép tạo, sửa phiếu nhập kho hoặc lập phiếu xuất cấp phát dụng cụ/đồ vải.' },
          { id: 'infection_control_vouchers_delete', title: 'Quyền Xóa', description: 'Cho phép xóa phiếu nhập/xuất dụng cụ hoặc đồ vải.' }
        ]
      },
      {
        id: 'group_infection_control_process',
        title: 'Phiếu Xử lý & Phiếu Bù',
        screen: 'Tab Phiếu Xử lý / Phiếu Bù',
        children: [
          { id: 'infection_control_process_view', title: 'Quyền Xem', description: 'Cho phép xem các phiếu xử lý tiệt khuẩn dụng cụ và phiếu bù đồ vải hao hụt.' },
          { id: 'infection_control_process_edit', title: 'Quyền Sửa', description: 'Cho phép cập nhật trạng thái xử lý tiệt khuẩn hoặc tạo phiếu bù đồ vải.' },
          { id: 'infection_control_process_delete', title: 'Quyền Xóa', description: 'Cho phép hủy phiếu xử lý hoặc phiếu bù đồ vải.' }
        ]
      },
      {
        id: 'group_infection_control_inventory',
        title: 'Yêu cầu & Tồn kho',
        screen: 'Tab Yêu cầu & Tồn kho',
        children: [
          { id: 'infection_control_inventory_view', title: 'Quyền Xem', description: 'Cho phép xem báo cáo tồn kho vô trùng, danh sách yêu cầu mượn/trả dụng cụ.' },
          { id: 'infection_control_inventory_edit', title: 'Quyền Sửa', description: 'Cho phép kiểm kê kho vô trùng, phê duyệt yêu cầu mượn/trả từ các khoa phòng.' },
          { id: 'infection_control_inventory_delete', title: 'Quyền Xóa', description: 'Cho phép xóa bản ghi kiểm kê kho.' }
        ]
      },
      {
        id: 'group_infection_control_catalog',
        title: 'Danh mục Dụng cụ & Đồ vải',
        screen: 'Tab Danh mục Dụng cụ & Đồ vải',
        children: [
          { id: 'infection_control_catalog_view', title: 'Quyền Xem', description: 'Cho phép xem danh mục chi tiết các loại dụng cụ phẫu thuật và sản phẩm đồ vải.' },
          { id: 'infection_control_catalog_edit', title: 'Quyền Sửa', description: 'Cho phép thêm mới, cập nhật thông tin mẫu khay dụng cụ hoặc đồ vải.' },
          { id: 'infection_control_catalog_delete', title: 'Quyền Xóa', description: 'Cho phép xóa bỏ sản phẩm khỏi danh mục quản lý.' }
        ]
      }
    ]
  },
  {
    id: 'module_fmcg',
    title: 'Phân hệ 11: Quản lý Kho FMCG',
    screen: 'Màn hình chính: FMCG',
    children: [
      {
        id: 'group_fmcg_inbound',
        title: '1. Phiếu Nhập Kho',
        screen: 'Tab Phiếu Nhập Kho',
        children: [
          { id: 'fmcg_inbound_view', title: 'Quyền Xem', description: 'Cho phép xem danh sách và chi tiết các phiếu nhập kho FMCG.' },
          { id: 'fmcg_inbound_edit', title: 'Quyền Sửa', description: 'Cho phép tạo mới, chỉnh sửa phiếu nhập kho FMCG.' },
          { id: 'fmcg_inbound_delete', title: 'Quyền Xóa', description: 'Cho phép xóa/hủy phiếu nhập kho FMCG.' }
        ]
      },
      {
        id: 'group_fmcg_outbound',
        title: '2. Phiếu Xuất Kho',
        screen: 'Tab Phiếu Xuất Kho',
        children: [
          { id: 'fmcg_outbound_view', title: 'Quyền Xem', description: 'Cho phép xem danh sách và chi tiết các phiếu xuất kho FMCG.' },
          { id: 'fmcg_outbound_edit', title: 'Quyền Sửa', description: 'Cho phép tạo mới, chỉnh sửa phiếu xuất kho FMCG.' },
          { id: 'fmcg_outbound_delete', title: 'Quyền Xóa', description: 'Cho phép xóa/hủy phiếu xuất kho FMCG.' }
        ]
      },
      {
        id: 'group_fmcg_logs',
        title: '3. Nhật Ký Giao Dịch',
        screen: 'Tab Nhật Ký Giao Dịch',
        children: [
          { id: 'fmcg_logs_view', title: 'Quyền Xem', description: 'Cho phép tra cứu lịch sử các giao dịch nhập/xuất kho FMCG.' },
          { id: 'fmcg_logs_delete', title: 'Quyền Xóa', description: 'Cho phép xóa nhật ký giao dịch kho FMCG.' }
        ]
      },
      {
        id: 'group_fmcg_reports',
        title: '4. Báo Cáo Tồn Kho',
        screen: 'Tab Báo Cáo Tồn Kho',
        children: [
          { id: 'fmcg_reports_view', title: 'Quyền Xem', description: 'Cho phép xem tổng quan báo cáo tồn kho, cảnh báo HSD.' },
          { id: 'fmcg_reports_edit', title: 'Quyền Sửa', description: 'Cho phép xuất file báo cáo Excel và điều chỉnh định mức.' }
        ]
      },
      {
        id: 'group_fmcg_analytics',
        title: '5. Phân Tích Chuyên Sâu',
        screen: 'Tab Phân Tích Chuyên Sâu',
        children: [
          { id: 'fmcg_analytics_view', title: 'Quyền Xem', description: 'Cho phép xem biểu đồ và các phân tích chuyên sâu về kho FMCG.' }
        ]
      },
      {
        id: 'group_fmcg_config',
        title: '6. Cấu hình',
        screen: 'Tab Cấu hình',
        children: [
          { id: 'fmcg_config_view', title: 'Quyền Xem', description: 'Cho phép xem danh sách phân kho và sơ đồ tách kho.' },
          { id: 'fmcg_config_edit', title: 'Quyền Sửa', description: 'Cho phép tạo mới, chỉnh sửa thông tin phân kho và quy tắc tách kho.' },
          { id: 'fmcg_config_delete', title: 'Quyền Xóa', description: 'Cho phép xóa bỏ phân kho khỏi hệ thống.' }
        ]
      },
      {
        id: 'group_fmcg_catalog',
        title: '7. Danh Mục Hàng Hóa',
        screen: 'Tab Danh Mục Hàng Hóa',
        children: [
          { id: 'fmcg_catalog_view', title: 'Quyền Xem', description: 'Cho phép xem danh mục mặt hàng và nhóm hàng FMCG.' },
          { id: 'fmcg_catalog_edit', title: 'Quyền Sửa', description: 'Cho phép thêm mới, cập nhật mặt hàng/nhóm hàng, import Excel.' },
          { id: 'fmcg_catalog_delete', title: 'Quyền Xóa', description: 'Cho phép xóa mặt hàng, nhóm hàng khỏi danh mục.' }
        ]
      }
    ]
  },
  {
    id: 'module_crm',
    title: 'Phân hệ 12: Quản lý Chăm sóc Khách hàng & CRM (CRM TTSG)',
    screen: 'Màn hình chính: CRM TTSG',
    children: [
      {
        id: 'group_crm_home',
        title: '1. Trang chính & Dashboard',
        screen: 'Tab Tổng quan',
        children: [
          { id: 'crm_home_view', title: 'Quyền Xem', description: 'Cho phép xem trang chính và biểu đồ báo cáo Dashboard.' },
          { id: 'crm_home_edit', title: 'Quyền Sửa', description: 'Cho phép thiết lập, tùy chỉnh cấu hình biểu đồ.' },
          { id: 'crm_home_delete', title: 'Quyền Xóa', description: 'Cho phép xóa hoặc reset cấu hình Dashboard.' }
        ]
      },
      {
        id: 'group_crm_accounts',
        title: '2. Tài khoản Doanh nghiệp',
        screen: 'Tab Tài khoản Doanh nghiệp',
        children: [
          { id: 'crm_accounts_view', title: 'Quyền Xem', description: 'Cho phép tra cứu danh sách và hồ sơ tài khoản doanh nghiệp.' },
          { id: 'crm_accounts_edit', title: 'Quyền Tạo/Sửa', description: 'Cho phép tạo mới, cập nhật thông tin doanh nghiệp.' },
          { id: 'crm_accounts_delete', title: 'Quyền Xóa', description: 'Cho phép xóa tài khoản doanh nghiệp.' }
        ]
      },
      {
        id: 'group_crm_contacts',
        title: '3. Sổ liên lạc cá nhân',
        screen: 'Tab Sổ liên lạc cá nhân',
        children: [
          { id: 'crm_contacts_view', title: 'Quyền Xem', description: 'Cho phép tra cứu danh bạ liên hệ cá nhân.' },
          { id: 'crm_contacts_edit', title: 'Quyền Tạo/Sửa', description: 'Cho phép thêm mới và cập nhật liên hệ.' },
          { id: 'crm_contacts_delete', title: 'Quyền Xóa', description: 'Cho phép xóa liên hệ cá nhân.' }
        ]
      },
      {
        id: 'group_crm_leads',
        title: '4. Chỉ dẫn (Leads)',
        screen: 'Tab Chỉ dẫn (Leads)',
        children: [
          { id: 'crm_leads_view', title: 'Quyền Xem', description: 'Cho phép tra cứu danh sách khách hàng tiềm năng.' },
          { id: 'crm_leads_edit', title: 'Quyền Tạo/Sửa', description: 'Cho phép thêm chỉ dẫn mới, chuyển đổi lead.' },
          { id: 'crm_leads_delete', title: 'Quyền Xóa', description: 'Cho phép xóa chỉ dẫn (Leads).' }
        ]
      },
      {
        id: 'group_crm_opportunities',
        title: '5. Cơ hội bán hàng',
        screen: 'Tab Cơ hội bán hàng',
        children: [
          { id: 'crm_opportunities_view', title: 'Quyền Xem', description: 'Cho phép xem đường ống bán hàng (Pipeline) và doanh số dự kiến.' },
          { id: 'crm_opportunities_edit', title: 'Quyền Tạo/Sửa', description: 'Cho phép cập nhật giai đoạn cơ hội, giá trị giao dịch.' },
          { id: 'crm_opportunities_delete', title: 'Quyền Xóa', description: 'Cho phép xóa cơ hội bán hàng.' }
        ]
      },
      {
        id: 'group_crm_emails',
        title: '6. Địa chỉ Email & Hộp thư',
        screen: 'Tab Địa chỉ Email & Hộp thư',
        children: [
          { id: 'crm_emails_view', title: 'Quyền Xem', description: 'Cho phép truy cập và đọc thư điện tử, danh sách email liên kết.' },
          { id: 'crm_emails_edit', title: 'Quyền Tạo/Sửa', description: 'Cho phép gửi thư mới, đồng bộ hoặc cấu hình email.' },
          { id: 'crm_emails_delete', title: 'Quyền Xóa', description: 'Cho phép xóa thư điện tử trong hộp thư.' }
        ]
      },
      {
        id: 'group_crm_calendar',
        title: '7. Lịch làm việc',
        screen: 'Tab Lịch làm việc',
        children: [
          { id: 'crm_calendar_view', title: 'Quyền Xem', description: 'Cho phép xem lịch làm việc tổng thể hoặc cá nhân.' },
          { id: 'crm_calendar_edit', title: 'Quyền Tạo/Sửa', description: 'Cho phép lên lịch sự kiện, đổi giờ làm việc.' },
          { id: 'crm_calendar_delete', title: 'Quyền Xóa', description: 'Cho phép xóa sự kiện trên lịch.' }
        ]
      },
      {
        id: 'group_crm_meetings',
        title: '8. Hẹn gặp khách hàng',
        screen: 'Tab Hẹn gặp khách hàng',
        children: [
          { id: 'crm_meetings_view', title: 'Quyền Xem', description: 'Cho phép xem danh sách lịch hẹn gặp khách hàng.' },
          { id: 'crm_meetings_edit', title: 'Quyền Tạo/Sửa', description: 'Cho phép tạo lịch hẹn mới, thay đổi trạng thái cuộc gặp.' },
          { id: 'crm_meetings_delete', title: 'Quyền Xóa', description: 'Cho phép hủy/xóa lịch hẹn gặp.' }
        ]
      },
      {
        id: 'group_crm_calls',
        title: '9. Cuộc gọi tư vấn',
        screen: 'Tab Cuộc gọi tư vấn',
        children: [
          { id: 'crm_calls_view', title: 'Quyền Xem', description: 'Cho phép tra cứu lịch sử cuộc gọi tư vấn chăm sóc khách hàng.' },
          { id: 'crm_calls_edit', title: 'Quyền Tạo/Sửa', description: 'Cho phép thêm nhật ký cuộc gọi mới, ghi chú kết quả.' },
          { id: 'crm_calls_delete', title: 'Quyền Xóa', description: 'Cho phép xóa cuộc gọi tư vấn.' }
        ]
      },
      {
        id: 'group_crm_tasks',
        title: '10. Nhiệm vụ & Công việc',
        screen: 'Tab Nhiệm vụ & Công việc',
        children: [
          { id: 'crm_tasks_view', title: 'Quyền Xem', description: 'Cho phép xem danh sách nhiệm vụ CSKH.' },
          { id: 'crm_tasks_edit', title: 'Quyền Tạo/Sửa', description: 'Cho phép phân công nhiệm vụ, cập nhật tiến độ công việc.' },
          { id: 'crm_tasks_delete', title: 'Quyền Xóa', description: 'Cho phép xóa nhiệm vụ công việc.' }
        ]
      },
      {
        id: 'group_crm_cases',
        title: '11. Tiếp nhận Phản ánh (Cases)',
        screen: 'Tab Tiếp nhận Phản ánh',
        children: [
          { id: 'crm_cases_view', title: 'Quyền Xem', description: 'Cho phép tra cứu danh sách các trường hợp phản ánh của bệnh nhân.' },
          { id: 'crm_cases_edit', title: 'Quyền Tạo/Sửa', description: 'Cho phép tạo mới, cập nhật tiến độ xử lý sự cố/khiếu nại.' },
          { id: 'crm_cases_delete', title: 'Quyền Xóa', description: 'Cho phép xóa trường hợp phản ánh (Cases).' }
        ]
      },
      {
        id: 'group_crm_feedback',
        title: '12. Tiếp nhận CS góp ý',
        screen: 'Tab Tiếp nhận CS góp ý',
        children: [
          { id: 'crm_feedback_view', title: 'Quyền Xem', description: 'Cho phép xem danh sách ý kiến đóng góp, góp ý của khách hàng/bệnh nhân.' },
          { id: 'crm_feedback_edit', title: 'Quyền Tạo/Sửa', description: 'Cho phép xử lý, phản hồi hoặc ghi nhận kết quả giải quyết góp ý.' },
          { id: 'crm_feedback_delete', title: 'Quyền Xóa', description: 'Cho phép xóa phiếu góp ý.' }
        ]
      },
      {
        id: 'group_crm_catalogs',
        title: '13. Danh mục',
        screen: 'Tab Danh mục',
        children: [
          { id: 'crm_catalogs_view', title: 'Quyền Xem', description: 'Cho phép xem danh mục cấu hình phân loại góp ý và loại bệnh nhân.' },
          { id: 'crm_catalogs_edit', title: 'Quyền Tạo/Sửa', description: 'Cho phép thêm mới, chỉnh sửa thông tin danh mục.' },
          { id: 'crm_catalogs_delete', title: 'Quyền Xóa', description: 'Cho phép xóa cấu hình danh mục.' }
        ]
      },
      {
        id: 'group_crm_kb',
        title: '14. Quy trình & Hướng dẫn KB',
        screen: 'Tab Quy trình & Hướng dẫn KB',
        children: [
          { id: 'crm_kb_view', title: 'Quyền Xem', description: 'Cho phép tra cứu, đọc các bài viết tài liệu quy trình hướng dẫn CSKH.' },
          { id: 'crm_kb_edit', title: 'Quyền Tạo/Sửa', description: 'Cho phép soạn thảo bài viết mới, cập nhật hướng dẫn.' },
          { id: 'crm_kb_delete', title: 'Quyền Xóa', description: 'Cho phép gỡ bỏ bài viết hướng dẫn.' }
        ]
      }
    ]
  },
  {
    id: 'module_health_checkup',
    title: 'Phân hệ 13: Quản lý Khám sức khỏe (Health Checkup Management)',
    screen: 'Màn hình chính: Khám sức khỏe đoàn & cá nhân (TT25/2026/TT-BYT)',
    children: [
      {
        id: 'group_health_checkup_records',
        title: '1. Hồ sơ KSK & Bảng 173 Cột',
        screen: 'Tab Hồ sơ Khám sức khỏe & Bảng 173 Cột',
        children: [
          { id: 'health_checkup_records_view', title: 'Quyền Xem Hồ sơ', description: 'Cho phép tra cứu, xem danh sách hồ sơ KSK và chi tiết Bảng 173 Cột.' },
          { id: 'health_checkup_records_edit', title: 'Quyền Tạo/Sửa Hồ sơ', description: 'Cho phép thêm mới, chỉnh sửa thông tin hồ sơ và các chỉ số KSK.' },
          { id: 'health_checkup_records_delete', title: 'Quyền Xóa Hồ sơ', description: 'Cho phép xóa hồ sơ KSK lẻ hoặc xóa sạch dữ liệu.' }
        ]
      },
      {
        id: 'group_health_checkup_ocr',
        title: '2. Bóc tách AI OCR & eLab JSON Auto-Merger',
        screen: 'Tab Nhập Văn bản OCR Scan & eLab CSV/JSON',
        children: [
          { id: 'health_checkup_ocr_view', title: 'Quyền Xem AI OCR & eLab', description: 'Cho phép quan sát khu vực bóc tách OCR PDF và dữ liệu chuỗi eLab.' },
          { id: 'health_checkup_ocr_edit', title: 'Quyền Thực hiện Ghép nối', description: 'Cho phép nạp file OCR PDF, eLab CSV/JSON và bấm lệnh Ghép nối 173 Cột.' }
        ]
      },
      {
        id: 'group_health_checkup_reports',
        title: '3. Thống kê & Báo cáo Đoàn KSK',
        screen: 'Tab Thống kê & Phân loại Sức khỏe',
        children: [
          { id: 'health_checkup_reports_view', title: 'Quyền Xem Báo cáo', description: 'Cho phép xem biểu đồ phân loại sức khỏe Loại I-V, thống kê bệnh lý.' },
          { id: 'health_checkup_reports_edit', title: 'Quyền Xuất Báo cáo', description: 'Cho phép xuất file Excel / Báo cáo tổng hợp đoàn khám sức khỏe.' }
        ]
      },
      {
        id: 'group_health_checkup_config',
        title: '4. Cấu hình & Danh mục KSK',
        screen: 'Tab Cấu hình danh mục KSK',
        children: [
          { id: 'health_checkup_config_view', title: 'Quyền Xem Cấu hình', description: 'Cho phép xem danh mục gói khám, mẫu kết luận ICD, tiêu chuẩn phân loại.' },
          { id: 'health_checkup_config_edit', title: 'Quyền Sửa Cấu hình', description: 'Cho phép tạo mới, chỉnh sửa cấu hình gói khám và mẫu kết luận KSK.' },
          { id: 'health_checkup_config_delete', title: 'Quyền Xóa Cấu hình', description: 'Cho phép xóa danh mục gói khám KSK.' }
        ]
      }
    ]
  }
];

/**
 * Hàm lấy tất cả các Key quyền lá (Leaf permission keys) nằm dưới một Nút bất kỳ trong cây phân cấp.
 * Phục vụ tính năng THỪA KẾ: Khi check quyền cha, tất cả quyền con sẽ tự động được check.
 */
export function getDescendantPermissionKeys(nodeId: string): string[] {
  const keys: string[] = [];
  
  const findNodeAndCollect = (nodes: PermissionTreeNode[]): boolean => {
    for (const node of nodes) {
      if (node.id === nodeId) {
        const collectLeafs = (n: PermissionTreeNode) => {
          if (!n.children || n.children.length === 0) {
            keys.push(n.id);
          } else {
            n.children.forEach(collectLeafs);
          }
        };
        collectLeafs(node);
        return true;
      }
      if (node.children && node.children.length > 0) {
        if (findNodeAndCollect(node.children)) return true;
      }
    }
    return false;
  };
  
  findNodeAndCollect(PERMISSION_TREE);
  return keys;
}

export const DEFAULT_ROLE_PERMISSIONS: Record<string, RolePermissions> = {
  owner: {
    id: 'owner',
    name: 'Admin tối cao (Owner)',
    // Legacy mapping
    canViewAllTasks: true,
    canCreateTasks: true,
    canUpdateTaskStatus: true,
    canEditAllTasks: true,
    canDeleteTasks: true,
    canManageAssets: true,
    canManageDepartments: true,
    canManageUsers: true,
    canSyncData: true,
    canManagePurchasing: true,
    canManageHR: true,

    // Hierarchical permissions (All True)
    task_kanban_view: true, task_kanban_edit: true, task_kanban_delete: true,
    task_list_view: true, task_list_edit: true, task_list_delete: true,
    task_plan_view: true, task_plan_edit: true, task_plan_delete: true,
    task_report_view: true, task_report_edit: true, task_report_delete: true,
    asset_preset_view: true, asset_preset_edit: true, asset_preset_delete: true,
    asset_items_view: true, asset_items_edit: true, asset_items_delete: true,
    asset_inventory_view: true, asset_inventory_edit: true, asset_inventory_delete: true,
    asset_liquidation_view: true, asset_liquidation_edit: true, asset_liquidation_delete: true,
    cssd_workflow_view: true, cssd_workflow_edit: true, cssd_workflow_delete: true,
    cssd_batches_view: true, cssd_batches_edit: true, cssd_batches_delete: true,
    cssd_master_view: true, cssd_master_edit: true, cssd_master_delete: true,
    cssd_trace_view: true, cssd_trace_edit: true, cssd_trace_delete: true,
    purchasing_pr_view: true, purchasing_pr_edit: true, purchasing_pr_delete: true,
    purchasing_po_view: true, purchasing_po_edit: true, purchasing_po_delete: true,
    purchasing_supplier_view: true, purchasing_supplier_edit: true, purchasing_supplier_delete: true,
    purchasing_contract_view: true, purchasing_contract_edit: true, purchasing_contract_delete: true,
    purchasing_payment_view: true, purchasing_payment_edit: true, purchasing_payment_delete: true,
    purchasing_budget_view: true, purchasing_budget_edit: true, purchasing_budget_delete: true,
    dept_tree_view: true, dept_tree_edit: true, dept_tree_delete: true,
    settings_users_view: true, settings_users_edit: true, settings_users_delete: true,
    hr_employees_view: true, hr_employees_edit: true, hr_employees_delete: true,
    hr_payroll_view: true, hr_payroll_edit: true, hr_payroll_delete: true,
    hr_settings_view: true, hr_settings_edit: true, hr_settings_delete: true,
    hr_sandbox_view: true, hr_sandbox_delete: true,
    chat_view: true, chat_edit: true, chat_delete: true,
    tbyt_device_view: true, tbyt_device_edit: true, tbyt_device_delete: true,
    tbyt_transfer_view: true, tbyt_transfer_edit: true, tbyt_transfer_delete: true,
    tbyt_repair_view: true, tbyt_repair_edit: true, tbyt_repair_delete: true,
    tbyt_report_view: true, tbyt_report_edit: true, tbyt_report_delete: true,
    infection_control_vouchers_view: true, infection_control_vouchers_edit: true, infection_control_vouchers_delete: true,
    infection_control_process_view: true, infection_control_process_edit: true, infection_control_process_delete: true,
    infection_control_inventory_view: true, infection_control_inventory_edit: true, infection_control_inventory_delete: true,
    infection_control_catalog_view: true, infection_control_catalog_edit: true, infection_control_catalog_delete: true,
    fmcg_inbound_view: true, fmcg_inbound_edit: true, fmcg_inbound_delete: true,
    fmcg_outbound_view: true, fmcg_outbound_edit: true, fmcg_outbound_delete: true,
    fmcg_logs_view: true, fmcg_logs_delete: true,
    fmcg_reports_view: true, fmcg_reports_edit: true,
    fmcg_analytics_view: true,
    fmcg_config_view: true, fmcg_config_edit: true, fmcg_config_delete: true,
    fmcg_catalog_view: true, fmcg_catalog_edit: true, fmcg_catalog_delete: true,

    // CRM Permissions (All True)
    crm_home_view: true, crm_home_edit: true, crm_home_delete: true,
    crm_accounts_view: true, crm_accounts_edit: true, crm_accounts_delete: true,
    crm_contacts_view: true, crm_contacts_edit: true, crm_contacts_delete: true,
    crm_leads: true, crm_leads_view: true, crm_leads_edit: true, crm_leads_delete: true,
    crm_opportunities_view: true, crm_opportunities_edit: true, crm_opportunities_delete: true,
    crm_emails_view: true, crm_emails_edit: true, crm_emails_delete: true,
    crm_calendar_view: true, crm_calendar_edit: true, crm_calendar_delete: true,
    crm_meetings_view: true, crm_meetings_edit: true, crm_meetings_delete: true,
    crm_calls_view: true, crm_calls_edit: true, crm_calls_delete: true,
    crm_tasks_view: true, crm_tasks_edit: true, crm_tasks_delete: true,
    crm_cases_view: true, crm_cases_edit: true, crm_cases_delete: true,
    crm_feedback_view: true, crm_feedback_edit: true, crm_feedback_delete: true,
    crm_catalogs_view: true, crm_catalogs_edit: true, crm_catalogs_delete: true,
    crm_kb_view: true, crm_kb_edit: true, crm_kb_delete: true,
    crm_permissions_view: true, crm_permissions_edit: true, crm_permissions_delete: true,

    // Health Checkup Permissions (All True)
    health_checkup_records_view: true, health_checkup_records_edit: true, health_checkup_records_delete: true,
    health_checkup_ocr_view: true, health_checkup_ocr_edit: true,
    health_checkup_reports_view: true, health_checkup_reports_edit: true,
    health_checkup_config_view: true, health_checkup_config_edit: true, health_checkup_config_delete: true
  },
  it_staff: {
    id: 'it_staff',
    name: 'Chuyên viên IT (IT Staff)',
    canViewAllTasks: true,
    canCreateTasks: true,
    canUpdateTaskStatus: true,
    canEditAllTasks: true,
    canDeleteTasks: true,
    canManageAssets: true,
    canManageDepartments: false,
    canManageUsers: false,
    canSyncData: true,
    canManagePurchasing: true,
    canManageHR: true,

    // Hierarchical permissions
    task_kanban_view: true, task_kanban_edit: true, task_kanban_delete: true,
    task_list_view: true, task_list_edit: true, task_list_delete: true,
    task_plan_view: true, task_plan_edit: true, task_plan_delete: true,
    task_report_view: true, task_report_edit: true, task_report_delete: false,
    asset_preset_view: true, asset_preset_edit: true, asset_preset_delete: true,
    asset_items_view: true, asset_items_edit: true, asset_items_delete: true,
    asset_inventory_view: true, asset_inventory_edit: true, asset_inventory_delete: true,
    asset_liquidation_view: true, asset_liquidation_edit: true, asset_liquidation_delete: true,
    cssd_workflow_view: true, cssd_workflow_edit: true, cssd_workflow_delete: true,
    cssd_batches_view: true, cssd_batches_edit: true, cssd_batches_delete: true,
    cssd_master_view: true, cssd_master_edit: true, cssd_master_delete: true,
    cssd_trace_view: true, cssd_trace_edit: true, cssd_trace_delete: true,
    purchasing_pr_view: true, purchasing_pr_edit: true, purchasing_pr_delete: true,
    purchasing_po_view: true, purchasing_po_edit: true, purchasing_po_delete: true,
    purchasing_supplier_view: true, purchasing_supplier_edit: true, purchasing_supplier_delete: true,
    purchasing_contract_view: true, purchasing_contract_edit: true, purchasing_contract_delete: true,
    purchasing_payment_view: true, purchasing_payment_edit: true, purchasing_payment_delete: true,
    purchasing_budget_view: true, purchasing_budget_edit: true, purchasing_budget_delete: true,
    dept_tree_view: true, dept_tree_edit: false, dept_tree_delete: false,
    settings_users_view: true, settings_users_edit: false, settings_users_delete: false,
    hr_employees_view: true, hr_employees_edit: true, hr_employees_delete: false,
    hr_payroll_view: true, hr_payroll_edit: true, hr_payroll_delete: false,
    hr_settings_view: true, hr_settings_edit: true, hr_settings_delete: true,
    hr_sandbox_view: true, hr_sandbox_delete: true,
    chat_view: true, chat_edit: true, chat_delete: true,
    tbyt_device_view: true, tbyt_device_edit: true, tbyt_device_delete: true,
    tbyt_transfer_view: true, tbyt_transfer_edit: true, tbyt_transfer_delete: true,
    tbyt_repair_view: true, tbyt_repair_edit: true, tbyt_repair_delete: true,
    tbyt_report_view: true, tbyt_report_edit: true, tbyt_report_delete: true,
    infection_control_vouchers_view: true, infection_control_vouchers_edit: true, infection_control_vouchers_delete: true,
    infection_control_process_view: true, infection_control_process_edit: true, infection_control_process_delete: true,
    infection_control_inventory_view: true, infection_control_inventory_edit: true, infection_control_inventory_delete: true,
    infection_control_catalog_view: true, infection_control_catalog_edit: true, infection_control_catalog_delete: true,
    fmcg_inbound_view: true, fmcg_inbound_edit: true, fmcg_inbound_delete: true,
    fmcg_outbound_view: true, fmcg_outbound_edit: true, fmcg_outbound_delete: true,
    fmcg_logs_view: true, fmcg_logs_delete: true,
    fmcg_reports_view: true, fmcg_reports_edit: true,
    fmcg_analytics_view: true,
    fmcg_config_view: true, fmcg_config_edit: true, fmcg_config_delete: true,
    fmcg_catalog_view: true, fmcg_catalog_edit: true, fmcg_catalog_delete: true,

    // CRM Permissions (All True)
    crm_home_view: true, crm_home_edit: true, crm_home_delete: true,
    crm_accounts_view: true, crm_accounts_edit: true, crm_accounts_delete: true,
    crm_contacts_view: true, crm_contacts_edit: true, crm_contacts_delete: true,
    crm_leads_view: true, crm_leads_edit: true, crm_leads_delete: true,
    crm_opportunities_view: true, crm_opportunities_edit: true, crm_opportunities_delete: true,
    crm_emails_view: true, crm_emails_edit: true, crm_emails_delete: true,
    crm_calendar_view: true, crm_calendar_edit: true, crm_calendar_delete: true,
    crm_meetings_view: true, crm_meetings_edit: true, crm_meetings_delete: true,
    crm_calls_view: true, crm_calls_edit: true, crm_calls_delete: true,
    crm_tasks_view: true, crm_tasks_edit: true, crm_tasks_delete: true,
    crm_cases_view: true, crm_cases_edit: true, crm_cases_delete: true,
    crm_feedback_view: true, crm_feedback_edit: true, crm_feedback_delete: true,
    crm_catalogs_view: true, crm_catalogs_edit: true, crm_catalogs_delete: true,
    crm_kb_view: true, crm_kb_edit: true, crm_kb_delete: true,
    crm_permissions_view: true, crm_permissions_edit: true, crm_permissions_delete: true,

    // Health Checkup Permissions
    health_checkup_records_view: true, health_checkup_records_edit: true, health_checkup_records_delete: true,
    health_checkup_ocr_view: true, health_checkup_ocr_edit: true,
    health_checkup_reports_view: true, health_checkup_reports_edit: true,
    health_checkup_config_view: true, health_checkup_config_edit: true, health_checkup_config_delete: true
  },
  leader: {
    id: 'leader',
    name: 'Trưởng khoa (Leader)',
    canViewAllTasks: false,
    canCreateTasks: true,
    canUpdateTaskStatus: true,
    canEditAllTasks: false,
    canDeleteTasks: false,
    canManageAssets: false,
    canManageDepartments: false,
    canManageUsers: false,
    canSyncData: false,
    canManagePurchasing: false,
    canManageHR: false,

    // Hierarchical permissions
    task_kanban_view: true, task_kanban_edit: true, task_kanban_delete: false,
    task_list_view: true, task_list_edit: true, task_list_delete: false,
    task_plan_view: true, task_plan_edit: true, task_plan_delete: false,
    task_report_view: true, task_report_edit: false, task_report_delete: false,
    asset_preset_view: true, asset_preset_edit: false, asset_preset_delete: false,
    asset_items_view: true, asset_items_edit: false, asset_items_delete: false,
    asset_inventory_view: true, asset_inventory_edit: false, asset_inventory_delete: false,
    asset_liquidation_view: true, asset_liquidation_edit: false, asset_liquidation_delete: false,
    cssd_workflow_view: true, cssd_workflow_edit: false, cssd_workflow_delete: false,
    cssd_batches_view: true, cssd_batches_edit: false, cssd_batches_delete: false,
    cssd_master_view: true, cssd_master_edit: false, cssd_master_delete: false,
    cssd_trace_view: true, cssd_trace_edit: false, cssd_trace_delete: false,
    purchasing_pr_view: true, purchasing_pr_edit: true, purchasing_pr_delete: false, // Trưởng khoa duyệt PR khoa mình
    purchasing_po_view: false, purchasing_po_edit: false, purchasing_po_delete: false,
    purchasing_supplier_view: false, purchasing_supplier_edit: false, purchasing_supplier_delete: false,
    purchasing_contract_view: false, purchasing_contract_edit: false, purchasing_contract_delete: false,
    purchasing_payment_view: false, purchasing_payment_edit: false, purchasing_payment_delete: false,
    purchasing_budget_view: true, purchasing_budget_edit: false, purchasing_budget_delete: false,
    dept_tree_view: true, dept_tree_edit: false, dept_tree_delete: false,
    settings_users_view: false, settings_users_edit: false, settings_users_delete: false,
    hr_employees_view: true, hr_employees_edit: false, hr_employees_delete: false,
    hr_payroll_view: true, hr_payroll_edit: false, hr_payroll_delete: false,
    hr_settings_view: false, hr_settings_edit: false, hr_settings_delete: false,
    hr_sandbox_view: false, hr_sandbox_delete: false,
    chat_view: true, chat_edit: true, chat_delete: false,
    tbyt_device_view: true, tbyt_device_edit: false, tbyt_device_delete: false,
    tbyt_transfer_view: true, tbyt_transfer_edit: true, tbyt_transfer_delete: false,
    tbyt_repair_view: true, tbyt_repair_edit: true, tbyt_repair_delete: false,
    tbyt_report_view: true, tbyt_report_edit: false, tbyt_report_delete: false,
    infection_control_vouchers_view: true, infection_control_vouchers_edit: false, infection_control_vouchers_delete: false,
    infection_control_process_view: true, infection_control_process_edit: false, infection_control_process_delete: false,
    infection_control_inventory_view: true, infection_control_inventory_edit: false, infection_control_inventory_delete: false,
    infection_control_catalog_view: true, infection_control_catalog_edit: false, infection_control_catalog_delete: false,
    fmcg_inbound_view: true, fmcg_inbound_edit: true, fmcg_inbound_delete: false,
    fmcg_outbound_view: true, fmcg_outbound_edit: true, fmcg_outbound_delete: false,
    fmcg_logs_view: true, fmcg_logs_delete: false,
    fmcg_reports_view: true, fmcg_reports_edit: true,
    fmcg_analytics_view: true,
    fmcg_config_view: true, fmcg_config_edit: false, fmcg_config_delete: false,
    fmcg_catalog_view: true, fmcg_catalog_edit: true, fmcg_catalog_delete: false,

    // CRM Permissions (View/Edit but no Delete, and no Permission Config editing)
    crm_home_view: true, crm_home_edit: true, crm_home_delete: false,
    crm_accounts_view: true, crm_accounts_edit: true, crm_accounts_delete: false,
    crm_contacts_view: true, crm_contacts_edit: true, crm_contacts_delete: false,
    crm_leads_view: true, crm_leads_edit: true, crm_leads_delete: false,
    crm_opportunities_view: true, crm_opportunities_edit: true, crm_opportunities_delete: false,
    crm_emails_view: true, crm_emails_edit: true, crm_emails_delete: false,
    crm_calendar_view: true, crm_calendar_edit: true, crm_calendar_delete: false,
    crm_meetings_view: true, crm_meetings_edit: true, crm_meetings_delete: false,
    crm_calls_view: true, crm_calls_edit: true, crm_calls_delete: false,
    crm_tasks_view: true, crm_tasks_edit: true, crm_tasks_delete: false,
    crm_cases_view: true, crm_cases_edit: true, crm_cases_delete: false,
    crm_feedback_view: true, crm_feedback_edit: true, crm_feedback_delete: false,
    crm_catalogs_view: true, crm_catalogs_edit: true, crm_catalogs_delete: false,
    crm_kb_view: true, crm_kb_edit: true, crm_kb_delete: false,
    crm_permissions_view: true, crm_permissions_edit: false, crm_permissions_delete: false,

    // Health Checkup Permissions
    health_checkup_records_view: true, health_checkup_records_edit: true, health_checkup_records_delete: false,
    health_checkup_ocr_view: true, health_checkup_ocr_edit: true,
    health_checkup_reports_view: true, health_checkup_reports_edit: true,
    health_checkup_config_view: true, health_checkup_config_edit: false, health_checkup_config_delete: false
  },
  member: {
    id: 'member',
    name: 'Nhân viên (Member)',
    canViewAllTasks: false,
    canCreateTasks: true,
    canUpdateTaskStatus: true,
    canEditAllTasks: false,
    canDeleteTasks: false,
    canManageAssets: false,
    canManageDepartments: false,
    canManageUsers: false,
    canSyncData: false,
    canManagePurchasing: false,
    canManageHR: false,

    // Hierarchical permissions
    task_kanban_view: true, task_kanban_edit: true, task_kanban_delete: false,
    task_list_view: true, task_list_edit: true, task_list_delete: false,
    task_plan_view: true, task_plan_edit: true, task_plan_delete: false,
    task_report_view: false, task_report_edit: false, task_report_delete: false,
    asset_preset_view: false, asset_preset_edit: false, asset_preset_delete: false,
    asset_items_view: false, asset_items_edit: false, asset_items_delete: false,
    asset_inventory_view: false, asset_inventory_edit: false, asset_inventory_delete: false,
    asset_liquidation_view: false, asset_liquidation_edit: false, asset_liquidation_delete: false,
    cssd_workflow_view: false, cssd_workflow_edit: false, cssd_workflow_delete: false,
    cssd_batches_view: false, cssd_batches_edit: false, cssd_batches_delete: false,
    cssd_master_view: false, cssd_master_edit: false, cssd_master_delete: false,
    cssd_trace_view: false, cssd_trace_edit: false, cssd_trace_delete: false,
    purchasing_pr_view: true, purchasing_pr_edit: true, purchasing_pr_delete: false, // Nhân viên khoa tạo PR đề xuất
    purchasing_po_view: false, purchasing_po_edit: false, purchasing_po_delete: false,
    purchasing_supplier_view: false, purchasing_supplier_edit: false, purchasing_supplier_delete: false,
    purchasing_contract_view: false, purchasing_contract_edit: false, purchasing_contract_delete: false,
    purchasing_payment_view: false, purchasing_payment_edit: false, purchasing_payment_delete: false,
    purchasing_budget_view: false, purchasing_budget_edit: false, purchasing_budget_delete: false,
    dept_tree_view: true, dept_tree_edit: false, dept_tree_delete: false,
    settings_users_view: false, settings_users_edit: false, settings_users_delete: false,
    hr_employees_view: false, hr_employees_edit: false, hr_employees_delete: false,
    hr_payroll_view: false, hr_payroll_edit: false, hr_payroll_delete: false,
    hr_settings_view: false, hr_settings_edit: false, hr_settings_delete: false,
    hr_sandbox_view: false, hr_sandbox_delete: false,
    chat_view: true, chat_edit: true, chat_delete: false,
    tbyt_device_view: true, tbyt_device_edit: false, tbyt_device_delete: false,
    tbyt_transfer_view: false, tbyt_transfer_edit: false, tbyt_transfer_delete: false,
    tbyt_repair_view: true, tbyt_repair_edit: true, tbyt_repair_delete: false,
    tbyt_report_view: false, tbyt_report_edit: false, tbyt_report_delete: false,
    infection_control_vouchers_view: false, infection_control_vouchers_edit: false, infection_control_vouchers_delete: false,
    infection_control_process_view: false, infection_control_process_edit: false, infection_control_process_delete: false,
    infection_control_inventory_view: false, infection_control_inventory_edit: false, infection_control_inventory_delete: false,
    infection_control_catalog_view: false, infection_control_catalog_edit: false, infection_control_catalog_delete: false,
    fmcg_inbound_view: true, fmcg_inbound_edit: true, fmcg_inbound_delete: false,
    fmcg_outbound_view: true, fmcg_outbound_edit: true, fmcg_outbound_delete: false,
    fmcg_logs_view: true, fmcg_logs_delete: false,
    fmcg_reports_view: true, fmcg_reports_edit: false,
    fmcg_analytics_view: false,
    fmcg_config_view: false, fmcg_config_edit: false, fmcg_config_delete: false,
    fmcg_catalog_view: true, fmcg_catalog_edit: false, fmcg_catalog_delete: false,

    // CRM Permissions (Standard member limits)
    crm_home_view: true, crm_home_edit: true, crm_home_delete: false,
    crm_accounts_view: true, crm_accounts_edit: true, crm_accounts_delete: false,
    crm_contacts_view: true, crm_contacts_edit: true, crm_contacts_delete: false,
    crm_leads_view: true, crm_leads_edit: true, crm_leads_delete: false,
    crm_opportunities_view: true, crm_opportunities_edit: true, crm_opportunities_delete: false,
    crm_emails_view: true, crm_emails_edit: true, crm_emails_delete: false,
    crm_calendar_view: true, crm_calendar_edit: true, crm_calendar_delete: false,
    crm_meetings_view: true, crm_meetings_edit: true, crm_meetings_delete: false,
    crm_calls_view: true, crm_calls_edit: true, crm_calls_delete: false,
    crm_tasks_view: true, crm_tasks_edit: true, crm_tasks_delete: false,
    crm_cases_view: true, crm_cases_edit: true, crm_cases_delete: false,
    crm_feedback_view: true, crm_feedback_edit: true, crm_feedback_delete: false,
    crm_catalogs_view: true, crm_catalogs_edit: false, crm_catalogs_delete: false,
    crm_kb_view: true, crm_kb_edit: false, crm_kb_delete: false,
    crm_permissions_view: false, crm_permissions_edit: false, crm_permissions_delete: false
  },
  view_only: {
    id: 'view_only',
    name: 'Chỉ xem (View Only)',
    canViewAllTasks: true,
    canCreateTasks: false,
    canUpdateTaskStatus: false,
    canEditAllTasks: false,
    canDeleteTasks: false,
    canManageAssets: false,
    canManageDepartments: false,
    canManageUsers: false,
    canSyncData: false,
    canManagePurchasing: false,
    canManageHR: false,

    // Hierarchical permissions
    task_kanban_view: true, task_kanban_edit: false, task_kanban_delete: false,
    task_list_view: true, task_list_edit: false, task_list_delete: false,
    task_plan_view: true, task_plan_edit: false, task_plan_delete: false,
    task_report_view: true, task_report_edit: false, task_report_delete: false,
    asset_preset_view: true, asset_preset_edit: false, asset_preset_delete: false,
    asset_items_view: true, asset_items_edit: false, asset_items_delete: false,
    asset_inventory_view: true, asset_inventory_edit: false, asset_inventory_delete: false,
    asset_liquidation_view: true, asset_liquidation_edit: false, asset_liquidation_delete: false,
    cssd_workflow_view: true, cssd_workflow_edit: false, cssd_workflow_delete: false,
    cssd_batches_view: true, cssd_batches_edit: false, cssd_batches_delete: false,
    cssd_master_view: true, cssd_master_edit: false, cssd_master_delete: false,
    cssd_trace_view: true, cssd_trace_edit: false, cssd_trace_delete: false,
    purchasing_pr_view: true, purchasing_pr_edit: false, purchasing_pr_delete: false,
    purchasing_po_view: true, purchasing_po_edit: false, purchasing_po_delete: false,
    purchasing_supplier_view: true, purchasing_supplier_edit: false, purchasing_supplier_delete: false,
    purchasing_contract_view: true, purchasing_contract_edit: false, purchasing_contract_delete: false,
    purchasing_payment_view: true, purchasing_payment_edit: false, purchasing_payment_delete: false,
    purchasing_budget_view: true, purchasing_budget_edit: false, purchasing_budget_delete: false,
    dept_tree_view: true, dept_tree_edit: false, dept_tree_delete: false,
    settings_users_view: true, settings_users_edit: false, settings_users_delete: false,
    hr_employees_view: true, hr_employees_edit: false, hr_employees_delete: false,
    hr_payroll_view: true, hr_payroll_edit: false, hr_payroll_delete: false,
    hr_settings_view: true, hr_settings_edit: false, hr_settings_delete: false,
    hr_sandbox_view: true, hr_sandbox_delete: false,
    chat_view: true, chat_edit: false, chat_delete: false,
    tbyt_device_view: true, tbyt_device_edit: false, tbyt_device_delete: false,
    tbyt_transfer_view: true, tbyt_transfer_edit: false, tbyt_transfer_delete: false,
    tbyt_repair_view: true, tbyt_repair_edit: false, tbyt_repair_delete: false,
    tbyt_report_view: true, tbyt_report_edit: false, tbyt_report_delete: false,
    infection_control_vouchers_view: true, infection_control_vouchers_edit: false, infection_control_vouchers_delete: false,
    infection_control_process_view: true, infection_control_process_edit: false, infection_control_process_delete: false,
    infection_control_inventory_view: true, infection_control_inventory_edit: false, infection_control_inventory_delete: false,
    infection_control_catalog_view: true, infection_control_catalog_edit: false, infection_control_catalog_delete: false,
    fmcg_inbound_view: true, fmcg_inbound_edit: false, fmcg_inbound_delete: false,
    fmcg_outbound_view: true, fmcg_outbound_edit: false, fmcg_outbound_delete: false,
    fmcg_logs_view: true, fmcg_logs_delete: false,
    fmcg_reports_view: true, fmcg_reports_edit: false,
    fmcg_analytics_view: true,
    fmcg_config_view: true, fmcg_config_edit: false, fmcg_config_delete: false,
    fmcg_catalog_view: true, fmcg_catalog_edit: false, fmcg_catalog_delete: false,

    // CRM Permissions (Read-only access, no permission configurations)
    crm_home_view: true, crm_home_edit: false, crm_home_delete: false,
    crm_accounts_view: true, crm_accounts_edit: false, crm_accounts_delete: false,
    crm_contacts_view: true, crm_contacts_edit: false, crm_contacts_delete: false,
    crm_leads_view: true, crm_leads_edit: false, crm_leads_delete: false,
    crm_opportunities_view: true, crm_opportunities_edit: false, crm_opportunities_delete: false,
    crm_emails_view: true, crm_emails_edit: false, crm_emails_delete: false,
    crm_calendar_view: true, crm_calendar_edit: false, crm_calendar_delete: false,
    crm_meetings_view: true, crm_meetings_edit: false, crm_meetings_delete: false,
    crm_calls_view: true, crm_calls_edit: false, crm_calls_delete: false,
    crm_tasks_view: true, crm_tasks_edit: false, crm_tasks_delete: false,
    crm_cases_view: true, crm_cases_edit: false, crm_cases_delete: false,
    crm_feedback_view: true, crm_feedback_edit: false, crm_feedback_delete: false,
    crm_catalogs_view: true, crm_catalogs_edit: false, crm_catalogs_delete: false,
    crm_kb_view: true, crm_kb_edit: false, crm_kb_delete: false,
    crm_permissions_view: false, crm_permissions_edit: false, crm_permissions_delete: false
  },
  purchasing_only: {
    id: 'purchasing_only',
    name: 'Chỉ có chức năng Mua hàng (Purchasing)',
    canViewAllTasks: false,
    canCreateTasks: false,
    canUpdateTaskStatus: false,
    canEditAllTasks: false,
    canDeleteTasks: false,
    canManageAssets: false,
    canManageDepartments: false,
    canManageUsers: false,
    canSyncData: false,
    canManagePurchasing: false,

    // Hierarchical permissions
    task_kanban_view: false, task_kanban_edit: false, task_kanban_delete: false,
    task_list_view: false, task_list_edit: false, task_list_delete: false,
    task_plan_view: false, task_plan_edit: false, task_plan_delete: false,
    task_report_view: false, task_report_edit: false, task_report_delete: false,
    asset_preset_view: false, asset_preset_edit: false, asset_preset_delete: false,
    asset_items_view: false, asset_items_edit: false, asset_items_delete: false,
    asset_inventory_view: false, asset_inventory_edit: false, asset_inventory_delete: false,
    asset_liquidation_view: false, asset_liquidation_edit: false, asset_liquidation_delete: false,
    cssd_workflow_view: true, cssd_workflow_edit: true, cssd_workflow_delete: true,
    cssd_batches_view: true, cssd_batches_edit: true, cssd_batches_delete: true,
    cssd_master_view: true, cssd_master_edit: true, cssd_master_delete: true,
    cssd_trace_view: true, cssd_trace_edit: true, cssd_trace_delete: true,
    purchasing_pr_view: false, purchasing_pr_edit: false, purchasing_pr_delete: false,
    purchasing_po_view: false, purchasing_po_edit: false, purchasing_po_delete: false,
    purchasing_supplier_view: false, purchasing_supplier_edit: false, purchasing_supplier_delete: false,
    purchasing_contract_view: false, purchasing_contract_edit: false, purchasing_contract_delete: false,
    purchasing_payment_view: false, purchasing_payment_edit: false, purchasing_payment_delete: false,
    purchasing_budget_view: false, purchasing_budget_edit: false, purchasing_budget_delete: false,
    dept_tree_view: true, dept_tree_edit: false, dept_tree_delete: false,
    settings_users_view: false, settings_users_edit: false, settings_users_delete: false,
    canManageHR: false,
    hr_employees_view: false, hr_employees_edit: false, hr_employees_delete: false,
    hr_payroll_view: false, hr_payroll_edit: false, hr_payroll_delete: false,
    hr_settings_view: false, hr_settings_edit: false, hr_settings_delete: false,
    hr_sandbox_view: false, hr_sandbox_delete: false,
    chat_view: true, chat_edit: true, chat_delete: false,
    tbyt_device_view: false, tbyt_device_edit: false, tbyt_device_delete: false,
    tbyt_transfer_view: false, tbyt_transfer_edit: false, tbyt_transfer_delete: false,
    tbyt_repair_view: false, tbyt_repair_edit: false, tbyt_repair_delete: false,
    tbyt_report_view: false, tbyt_report_edit: false, tbyt_report_delete: false,
    infection_control_vouchers_view: false, infection_control_vouchers_edit: false, infection_control_vouchers_delete: false,
    infection_control_process_view: false, infection_control_process_edit: false, infection_control_process_delete: false,
    infection_control_inventory_view: false, infection_control_inventory_edit: false, infection_control_inventory_delete: false,
    infection_control_catalog_view: false, infection_control_catalog_edit: false, infection_control_catalog_delete: false,
    fmcg_inbound_view: false, fmcg_inbound_edit: false, fmcg_inbound_delete: false,
    fmcg_outbound_view: false, fmcg_outbound_edit: false, fmcg_outbound_delete: false,
    fmcg_logs_view: false, fmcg_logs_delete: false,
    fmcg_reports_view: false, fmcg_reports_edit: false,
    fmcg_analytics_view: false,
    fmcg_config_view: false, fmcg_config_edit: false, fmcg_config_delete: false,
    fmcg_catalog_view: false, fmcg_catalog_edit: false, fmcg_catalog_delete: false
  },
  assets_only: {
    id: 'assets_only',
    name: 'Chỉ có chức năng Tài sản (Assets)',
    canViewAllTasks: false,
    canCreateTasks: false,
    canUpdateTaskStatus: false,
    canEditAllTasks: false,
    canDeleteTasks: false,
    canManageAssets: true,
    canManageDepartments: false,
    canManageUsers: false,
    canSyncData: false,
    canManagePurchasing: false,

    // Hierarchical permissions
    task_kanban_view: false, task_kanban_edit: false, task_kanban_delete: false,
    task_list_view: false, task_list_edit: false, task_list_delete: false,
    task_plan_view: false, task_plan_edit: false, task_plan_delete: false,
    task_report_view: false, task_report_edit: false, task_report_delete: false,
    asset_preset_view: true, asset_preset_edit: true, asset_preset_delete: true,
    asset_items_view: true, asset_items_edit: true, asset_items_delete: true,
    asset_inventory_view: true, asset_inventory_edit: true, asset_inventory_delete: true,
    asset_liquidation_view: true, asset_liquidation_edit: true, asset_liquidation_delete: true,
    cssd_workflow_view: false, cssd_workflow_edit: false, cssd_workflow_delete: false,
    cssd_batches_view: false, cssd_batches_edit: false, cssd_batches_delete: false,
    cssd_master_view: false, cssd_master_edit: false, cssd_master_delete: false,
    cssd_trace_view: false, cssd_trace_edit: false, cssd_trace_delete: false,
    purchasing_pr_view: false, purchasing_pr_edit: false, purchasing_pr_delete: false,
    purchasing_po_view: false, purchasing_po_edit: false, purchasing_po_delete: false,
    purchasing_supplier_view: false, purchasing_supplier_edit: false, purchasing_supplier_delete: false,
    purchasing_contract_view: false, purchasing_contract_edit: false, purchasing_contract_delete: false,
    purchasing_payment_view: false, purchasing_payment_edit: false, purchasing_payment_delete: false,
    purchasing_budget_view: false, purchasing_budget_edit: false, purchasing_budget_delete: false,
    dept_tree_view: true, dept_tree_edit: false, dept_tree_delete: false,
    settings_users_view: false, settings_users_edit: false, settings_users_delete: false,
    canManageHR: false,
    hr_employees_view: false, hr_employees_edit: false, hr_employees_delete: false,
    hr_payroll_view: false, hr_payroll_edit: false, hr_payroll_delete: false,
    hr_settings_view: false, hr_settings_edit: false, hr_settings_delete: false,
    hr_sandbox_view: false, hr_sandbox_delete: false,
    chat_view: true, chat_edit: true, chat_delete: false,
    tbyt_device_view: true, tbyt_device_edit: true, tbyt_device_delete: true,
    tbyt_transfer_view: true, tbyt_transfer_edit: true, tbyt_transfer_delete: true,
    tbyt_repair_view: true, tbyt_repair_edit: true, tbyt_repair_delete: true,
    tbyt_report_view: true, tbyt_report_edit: true, tbyt_report_delete: true,
    infection_control_vouchers_view: false, infection_control_vouchers_edit: false, infection_control_vouchers_delete: false,
    infection_control_process_view: false, infection_control_process_edit: false, infection_control_process_delete: false,
    infection_control_inventory_view: false, infection_control_inventory_edit: false, infection_control_inventory_delete: false,
    infection_control_catalog_view: false, infection_control_catalog_edit: false, infection_control_catalog_delete: false,
    fmcg_inbound_view: false, fmcg_inbound_edit: false, fmcg_inbound_delete: false,
    fmcg_outbound_view: false, fmcg_outbound_edit: false, fmcg_outbound_delete: false,
    fmcg_logs_view: false, fmcg_logs_delete: false,
    fmcg_reports_view: false, fmcg_reports_edit: false,
    fmcg_analytics_view: false,
    fmcg_config_view: false, fmcg_config_edit: false, fmcg_config_delete: false,
    fmcg_catalog_view: false, fmcg_catalog_edit: false, fmcg_catalog_delete: false
  },
  pr_only: {
    id: 'pr_only',
    name: 'Chỉ được tạo PR',
    canViewAllTasks: false,
    canCreateTasks: false,
    canUpdateTaskStatus: false,
    canEditAllTasks: false,
    canDeleteTasks: false,
    canManageAssets: false,
    canManageDepartments: false,
    canManageUsers: false,
    canSyncData: false,
    canManagePurchasing: true,

    // Hierarchical permissions
    task_kanban_view: false, task_kanban_edit: false, task_kanban_delete: false,
    task_list_view: false, task_list_edit: false, task_list_delete: false,
    task_plan_view: false, task_plan_edit: false, task_plan_delete: false,
    task_report_view: false, task_report_edit: false, task_report_delete: false,
    asset_preset_view: false, asset_preset_edit: false, asset_preset_delete: false,
    asset_items_view: false, asset_items_edit: false, asset_items_delete: false,
    asset_inventory_view: false, asset_inventory_edit: false, asset_inventory_delete: false,
    asset_liquidation_view: false, asset_liquidation_edit: false, asset_liquidation_delete: false,
    cssd_workflow_view: false, cssd_workflow_edit: false, cssd_workflow_delete: false,
    cssd_batches_view: false, cssd_batches_edit: false, cssd_batches_delete: false,
    cssd_master_view: false, cssd_master_edit: false, cssd_master_delete: false,
    cssd_trace_view: false, cssd_trace_edit: false, cssd_trace_delete: false,
    purchasing_pr_view: true, purchasing_pr_edit: true, purchasing_pr_delete: false,
    purchasing_po_view: false, purchasing_po_edit: false, purchasing_po_delete: false,
    purchasing_supplier_view: false, purchasing_supplier_edit: false, purchasing_supplier_delete: false,
    purchasing_contract_view: false, purchasing_contract_edit: false, purchasing_contract_delete: false,
    purchasing_payment_view: false, purchasing_payment_edit: false, purchasing_payment_delete: false,
    purchasing_budget_view: false, purchasing_budget_edit: false, purchasing_budget_delete: false,
    dept_tree_view: true, dept_tree_edit: false, dept_tree_delete: false,
    settings_users_view: false, settings_users_edit: false, settings_users_delete: false,
    canManageHR: false,
    hr_employees_view: false, hr_employees_edit: false, hr_employees_delete: false,
    hr_payroll_view: false, hr_payroll_edit: false, hr_payroll_delete: false,
    hr_settings_view: false, hr_settings_edit: false, hr_settings_delete: false,
    hr_sandbox_view: false, hr_sandbox_delete: false,
    chat_view: true, chat_edit: true, chat_delete: false,
    tbyt_device_view: false, tbyt_device_edit: false, tbyt_device_delete: false,
    tbyt_transfer_view: false, tbyt_transfer_edit: false, tbyt_transfer_delete: false,
    tbyt_repair_view: false, tbyt_repair_edit: false, tbyt_repair_delete: false,
    tbyt_report_view: false, tbyt_report_edit: false, tbyt_report_delete: false,
    infection_control_vouchers_view: false, infection_control_vouchers_edit: false, infection_control_vouchers_delete: false,
    infection_control_process_view: false, infection_control_process_edit: false, infection_control_process_delete: false,
    infection_control_inventory_view: false, infection_control_inventory_edit: false, infection_control_inventory_delete: false,
    infection_control_catalog_view: false, infection_control_catalog_edit: false, infection_control_catalog_delete: false,
    fmcg_inbound_view: false, fmcg_inbound_edit: false, fmcg_inbound_delete: false,
    fmcg_outbound_view: false, fmcg_outbound_edit: false, fmcg_outbound_delete: false,
    fmcg_logs_view: false, fmcg_logs_delete: false,
    fmcg_reports_view: false, fmcg_reports_edit: false,
    fmcg_analytics_view: false,
    fmcg_config_view: false, fmcg_config_edit: false, fmcg_config_delete: false,
    fmcg_catalog_view: false, fmcg_catalog_edit: false, fmcg_catalog_delete: false
  },
  hr_only: {
    id: 'hr_only',
    name: 'Chỉ có chức năng Nhân sự (HR Only)',
    canViewAllTasks: false,
    canCreateTasks: false,
    canUpdateTaskStatus: false,
    canEditAllTasks: false,
    canDeleteTasks: false,
    canManageAssets: false,
    canManageDepartments: false,
    canManageUsers: false,
    canSyncData: false,
    canManagePurchasing: false,
    canManageHR: true,

    // Hierarchical permissions
    task_kanban_view: false, task_kanban_edit: false, task_kanban_delete: false,
    task_list_view: false, task_list_edit: false, task_list_delete: false,
    task_plan_view: false, task_plan_edit: false, task_plan_delete: false,
    task_report_view: false, task_report_edit: false, task_report_delete: false,
    asset_preset_view: false, asset_preset_edit: false, asset_preset_delete: false,
    asset_items_view: false, asset_items_edit: false, asset_items_delete: false,
    asset_inventory_view: false, asset_inventory_edit: false, asset_inventory_delete: false,
    asset_liquidation_view: false, asset_liquidation_edit: false, asset_liquidation_delete: false,
    cssd_workflow_view: false, cssd_workflow_edit: false, cssd_workflow_delete: false,
    cssd_batches_view: false, cssd_batches_edit: false, cssd_batches_delete: false,
    cssd_master_view: false, cssd_master_edit: false, cssd_master_delete: false,
    cssd_trace_view: false, cssd_trace_edit: false, cssd_trace_delete: false,
    purchasing_pr_view: false, purchasing_pr_edit: false, purchasing_pr_delete: false,
    purchasing_po_view: false, purchasing_po_edit: false, purchasing_po_delete: false,
    purchasing_supplier_view: false, purchasing_supplier_edit: false, purchasing_supplier_delete: false,
    purchasing_contract_view: false, purchasing_contract_edit: false, purchasing_contract_delete: false,
    purchasing_payment_view: false, purchasing_payment_edit: false, purchasing_payment_delete: false,
    purchasing_budget_view: false, purchasing_budget_edit: false, purchasing_budget_delete: false,
    dept_tree_view: true, dept_tree_edit: false, dept_tree_delete: false,
    settings_users_view: false, settings_users_edit: false, settings_users_delete: false,
    hr_employees_view: true, hr_employees_edit: true, hr_employees_delete: true,
    hr_payroll_view: true, hr_payroll_edit: true, hr_payroll_delete: true,
    hr_settings_view: true, hr_settings_edit: true, hr_settings_delete: true,
    hr_sandbox_view: true, hr_sandbox_delete: true,
    chat_view: true, chat_edit: true, chat_delete: false,
    tbyt_device_view: false, tbyt_device_edit: false, tbyt_device_delete: false,
    tbyt_transfer_view: false, tbyt_transfer_edit: false, tbyt_transfer_delete: false,
    tbyt_repair_view: false, tbyt_repair_edit: false, tbyt_repair_delete: false,
    tbyt_report_view: false, tbyt_report_edit: false, tbyt_report_delete: false,
    infection_control_vouchers_view: false, infection_control_vouchers_edit: false, infection_control_vouchers_delete: false,
    infection_control_process_view: false, infection_control_process_edit: false, infection_control_process_delete: false,
    infection_control_inventory_view: false, infection_control_inventory_edit: false, infection_control_inventory_delete: false,
    infection_control_catalog_view: false, infection_control_catalog_edit: false, infection_control_catalog_delete: false,
    fmcg_inbound_view: false, fmcg_inbound_edit: false, fmcg_inbound_delete: false,
    fmcg_outbound_view: false, fmcg_outbound_edit: false, fmcg_outbound_delete: false,
    fmcg_logs_view: false, fmcg_logs_delete: false,
    fmcg_reports_view: false, fmcg_reports_edit: false,
    fmcg_analytics_view: false,
    fmcg_config_view: false, fmcg_config_edit: false, fmcg_config_delete: false,
    fmcg_catalog_view: false, fmcg_catalog_edit: false, fmcg_catalog_delete: false
  },
  infection_control_only: {
    id: 'infection_control_only',
    name: 'Chỉ có chức năng Kiểm soát NK (Infection Control)',
    canViewAllTasks: false,
    canCreateTasks: false,
    canUpdateTaskStatus: false,
    canEditAllTasks: false,
    canDeleteTasks: false,
    canManageAssets: false,
    canManageDepartments: false,
    canManageUsers: false,
    canSyncData: false,
    canManagePurchasing: false,
    canManageHR: false,

    // Hierarchical permissions
    task_kanban_view: false, task_kanban_edit: false, task_kanban_delete: false,
    task_list_view: false, task_list_edit: false, task_list_delete: false,
    task_plan_view: false, task_plan_edit: false, task_plan_delete: false,
    task_report_view: false, task_report_edit: false, task_report_delete: false,
    asset_preset_view: false, asset_preset_edit: false, asset_preset_delete: false,
    asset_items_view: false, asset_items_edit: false, asset_items_delete: false,
    asset_inventory_view: false, asset_inventory_edit: false, asset_inventory_delete: false,
    asset_liquidation_view: false, asset_liquidation_edit: false, asset_liquidation_delete: false,
    cssd_workflow_view: false, cssd_workflow_edit: false, cssd_workflow_delete: false,
    cssd_batches_view: false, cssd_batches_edit: false, cssd_batches_delete: false,
    cssd_master_view: false, cssd_master_edit: false, cssd_master_delete: false,
    cssd_trace_view: false, cssd_trace_edit: false, cssd_trace_delete: false,
    purchasing_pr_view: false, purchasing_pr_edit: false, purchasing_pr_delete: false,
    purchasing_po_view: false, purchasing_po_edit: false, purchasing_po_delete: false,
    purchasing_supplier_view: false, purchasing_supplier_edit: false, purchasing_supplier_delete: false,
    purchasing_contract_view: false, purchasing_contract_edit: false, purchasing_contract_delete: false,
    purchasing_payment_view: false, purchasing_payment_edit: false, purchasing_payment_delete: false,
    purchasing_budget_view: false, purchasing_budget_edit: false, purchasing_budget_delete: false,
    dept_tree_view: true, dept_tree_edit: false, dept_tree_delete: false,
    settings_users_view: false, settings_users_edit: false, settings_users_delete: false,
    hr_employees_view: false, hr_employees_edit: false, hr_employees_delete: false,
    hr_payroll_view: false, hr_payroll_edit: false, hr_payroll_delete: false,
    hr_settings_view: false, hr_settings_edit: false, hr_settings_delete: false,
    hr_sandbox_view: false, hr_sandbox_delete: false,
    chat_view: true, chat_edit: true, chat_delete: false,
    tbyt_device_view: false, tbyt_device_edit: false, tbyt_device_delete: false,
    tbyt_transfer_view: false, tbyt_transfer_edit: false, tbyt_transfer_delete: false,
    tbyt_repair_view: false, tbyt_repair_edit: false, tbyt_repair_delete: false,
    tbyt_report_view: false, tbyt_report_edit: false, tbyt_report_delete: false,
    infection_control_vouchers_view: true, infection_control_vouchers_edit: true, infection_control_vouchers_delete: true,
    infection_control_process_view: true, infection_control_process_edit: true, infection_control_process_delete: true,
    infection_control_inventory_view: true, infection_control_inventory_edit: true, infection_control_inventory_delete: true,
    infection_control_catalog_view: true, infection_control_catalog_edit: true, infection_control_catalog_delete: true,
    fmcg_inbound_view: false, fmcg_inbound_edit: false, fmcg_inbound_delete: false,
    fmcg_outbound_view: false, fmcg_outbound_edit: false, fmcg_outbound_delete: false,
    fmcg_logs_view: false, fmcg_logs_delete: false,
    fmcg_reports_view: false, fmcg_reports_edit: false,
    fmcg_analytics_view: false,
    fmcg_config_view: false, fmcg_config_edit: false, fmcg_config_delete: false,
    fmcg_catalog_view: false, fmcg_catalog_edit: false, fmcg_catalog_delete: false
  },
  fmcg_only: {
    id: 'fmcg_only',
    name: 'Chỉ có chức năng Kho FMCG (FMCG Only)',
    canViewAllTasks: false,
    canCreateTasks: false,
    canUpdateTaskStatus: false,
    canEditAllTasks: false,
    canDeleteTasks: false,
    canManageAssets: false,
    canManageDepartments: false,
    canManageUsers: false,
    canSyncData: false,
    canManagePurchasing: false,
    canManageHR: false,

    // Hierarchical permissions
    task_kanban_view: false, task_kanban_edit: false, task_kanban_delete: false,
    task_list_view: false, task_list_edit: false, task_list_delete: false,
    task_plan_view: false, task_plan_edit: false, task_plan_delete: false,
    task_report_view: false, task_report_edit: false, task_report_delete: false,
    asset_preset_view: false, asset_preset_edit: false, asset_preset_delete: false,
    asset_items_view: false, asset_items_edit: false, asset_items_delete: false,
    asset_inventory_view: false, asset_inventory_edit: false, asset_inventory_delete: false,
    asset_liquidation_view: false, asset_liquidation_edit: false, asset_liquidation_delete: false,
    cssd_workflow_view: false, cssd_workflow_edit: false, cssd_workflow_delete: false,
    cssd_batches_view: false, cssd_batches_edit: false, cssd_batches_delete: false,
    cssd_master_view: false, cssd_master_edit: false, cssd_master_delete: false,
    cssd_trace_view: false, cssd_trace_edit: false, cssd_trace_delete: false,
    purchasing_pr_view: false, purchasing_pr_edit: false, purchasing_pr_delete: false,
    purchasing_po_view: false, purchasing_po_edit: false, purchasing_po_delete: false,
    purchasing_supplier_view: false, purchasing_supplier_edit: false, purchasing_supplier_delete: false,
    purchasing_contract_view: false, purchasing_contract_edit: false, purchasing_contract_delete: false,
    purchasing_payment_view: false, purchasing_payment_edit: false, purchasing_payment_delete: false,
    purchasing_budget_view: false, purchasing_budget_edit: false, purchasing_budget_delete: false,
    dept_tree_view: true, dept_tree_edit: false, dept_tree_delete: false,
    settings_users_view: false, settings_users_edit: false, settings_users_delete: false,
    hr_employees_view: false, hr_employees_edit: false, hr_employees_delete: false,
    hr_payroll_view: false, hr_payroll_edit: false, hr_payroll_delete: false,
    hr_settings_view: false, hr_settings_edit: false, hr_settings_delete: false,
    hr_sandbox_view: false, hr_sandbox_delete: false,
    chat_view: true, chat_edit: true, chat_delete: false,
    tbyt_device_view: false, tbyt_device_edit: false, tbyt_device_delete: false,
    tbyt_transfer_view: false, tbyt_transfer_edit: false, tbyt_transfer_delete: false,
    tbyt_repair_view: false, tbyt_repair_edit: false, tbyt_repair_delete: false,
    tbyt_report_view: false, tbyt_report_edit: false, tbyt_report_delete: false,
    infection_control_vouchers_view: false, infection_control_vouchers_edit: false, infection_control_vouchers_delete: false,
    infection_control_process_view: false, infection_control_process_edit: false, infection_control_process_delete: false,
    infection_control_inventory_view: false, infection_control_inventory_edit: false, infection_control_inventory_delete: false,
    infection_control_catalog_view: false, infection_control_catalog_edit: false, infection_control_catalog_delete: false,
    fmcg_inbound_view: true, fmcg_inbound_edit: true, fmcg_inbound_delete: true,
    fmcg_outbound_view: true, fmcg_outbound_edit: true, fmcg_outbound_delete: true,
    fmcg_logs_view: true, fmcg_logs_delete: true,
    fmcg_reports_view: true, fmcg_reports_edit: true,
    fmcg_analytics_view: true,
    fmcg_config_view: true, fmcg_config_edit: true, fmcg_config_delete: true,
    fmcg_catalog_view: true, fmcg_catalog_edit: true, fmcg_catalog_delete: true
  },
  health_checkup_only: {
    id: 'health_checkup_only',
    name: 'Chỉ có chức năng Khám Sức Khỏe (Health Checkup Only)',
    canViewAllTasks: false,
    canCreateTasks: false,
    canUpdateTaskStatus: false,
    canEditAllTasks: false,
    canDeleteTasks: false,
    canManageAssets: false,
    canManageDepartments: false,
    canManageUsers: false,
    canSyncData: false,
    canManagePurchasing: false,
    canManageHR: false,

    // Hierarchical permissions
    task_kanban_view: false, task_kanban_edit: false, task_kanban_delete: false,
    task_list_view: false, task_list_edit: false, task_list_delete: false,
    task_plan_view: false, task_plan_edit: false, task_plan_delete: false,
    task_report_view: false, task_report_edit: false, task_report_delete: false,
    asset_preset_view: false, asset_preset_edit: false, asset_preset_delete: false,
    asset_items_view: false, asset_items_edit: false, asset_items_delete: false,
    asset_inventory_view: false, asset_inventory_edit: false, asset_inventory_delete: false,
    asset_liquidation_view: false, asset_liquidation_edit: false, asset_liquidation_delete: false,
    cssd_workflow_view: false, cssd_workflow_edit: false, cssd_workflow_delete: false,
    cssd_batches_view: false, cssd_batches_edit: false, cssd_batches_delete: false,
    cssd_master_view: false, cssd_master_edit: false, cssd_master_delete: false,
    cssd_trace_view: false, cssd_trace_edit: false, cssd_trace_delete: false,
    purchasing_pr_view: false, purchasing_pr_edit: false, purchasing_pr_delete: false,
    purchasing_po_view: false, purchasing_po_edit: false, purchasing_po_delete: false,
    purchasing_supplier_view: false, purchasing_supplier_edit: false, purchasing_supplier_delete: false,
    purchasing_contract_view: false, purchasing_contract_edit: false, purchasing_contract_delete: false,
    purchasing_payment_view: false, purchasing_payment_edit: false, purchasing_payment_delete: false,
    purchasing_budget_view: false, purchasing_budget_edit: false, purchasing_budget_delete: false,
    dept_tree_view: true, dept_tree_edit: false, dept_tree_delete: false,
    settings_users_view: false, settings_users_edit: false, settings_users_delete: false,
    hr_employees_view: false, hr_employees_edit: false, hr_employees_delete: false,
    hr_payroll_view: false, hr_payroll_edit: false, hr_payroll_delete: false,
    hr_settings_view: false, hr_settings_edit: false, hr_settings_delete: false,
    hr_sandbox_view: false, hr_sandbox_delete: false,
    chat_view: true, chat_edit: true, chat_delete: false,
    tbyt_device_view: false, tbyt_device_edit: false, tbyt_device_delete: false,
    tbyt_transfer_view: false, tbyt_transfer_edit: false, tbyt_transfer_delete: false,
    tbyt_repair_view: false, tbyt_repair_edit: false, tbyt_repair_delete: false,
    tbyt_report_view: false, tbyt_report_edit: false, tbyt_report_delete: false,
    infection_control_vouchers_view: false, infection_control_vouchers_edit: false, infection_control_vouchers_delete: false,
    infection_control_process_view: false, infection_control_process_edit: false, infection_control_process_delete: false,
    infection_control_inventory_view: false, infection_control_inventory_edit: false, infection_control_inventory_delete: false,
    infection_control_catalog_view: false, infection_control_catalog_edit: false, infection_control_catalog_delete: false,
    fmcg_inbound_view: false, fmcg_inbound_edit: false, fmcg_inbound_delete: false,
    fmcg_outbound_view: false, fmcg_outbound_edit: false, fmcg_outbound_delete: false,
    fmcg_logs_view: false, fmcg_logs_delete: false,
    fmcg_reports_view: false, fmcg_reports_edit: false,
    fmcg_analytics_view: false,
    fmcg_config_view: false, fmcg_config_edit: false, fmcg_config_delete: false,
    fmcg_catalog_view: false, fmcg_catalog_edit: false, fmcg_catalog_delete: false,

    // Health Checkup Permissions (Full Access)
    health_checkup_records_view: true, health_checkup_records_edit: true, health_checkup_records_delete: true,
    health_checkup_ocr_view: true, health_checkup_ocr_edit: true,
    health_checkup_reports_view: true, health_checkup_reports_edit: true,
    health_checkup_config_view: true, health_checkup_config_edit: true, health_checkup_config_delete: true
  }
};

export const AVAILABLE_ROLES = [
  { id: 'owner', name: 'Admin tối cao (Owner)' },
  { id: 'it_staff', name: 'Chuyên viên IT (IT Staff)' },
  { id: 'leader', name: 'Trưởng khoa (Leader)' },
  { id: 'member', name: 'Nhân viên (Member)' },
  { id: 'health_checkup_only', name: 'Chỉ có chức năng Khám Sức Khỏe (Health Checkup Only)' },
  { id: 'hr_only', name: 'Chỉ có chức năng Nhân sự (HR Only)' },
  { id: 'assets_only', name: 'Chỉ có chức năng Tài sản' },
  { id: 'purchasing_only', name: 'Chỉ có chức năng Mua hàng' },
  { id: 'cssd_only', name: 'Chỉ có chức năng CSSD' },
  { id: 'infection_control_only', name: 'Chỉ có chức năng Kiểm soát NK' },
  { id: 'fmcg_only', name: 'Chỉ có chức năng Kho FMCG (FMCG Only)' },
  { id: 'pr_only', name: 'Chỉ được tạo PR' },
  { id: 'view_only', name: 'Chỉ xem (View Only)' }
];

/**
 * Kiểm tra xem người dùng hiện tại có đủ quyền thực hiện một hành động cụ thể không.
 * Nếu không có cấu hình phân quyền tùy chỉnh (database), sẽ dùng quyền mặc định.
 * Đặc biệt, chủ tài khoản 'nguyendinhtri1987@gmail.com' luôn có toàn quyền tuyệt đối.
 */
export function checkUserPermission(
  profile: UserProfile | null,
  permissionKey: keyof Omit<RolePermissions, 'id' | 'name'>,
  customRolePermissionsList?: RolePermissions[]
): boolean {
  if (!profile) return false;
  
  // Đặc quyền siêu Admin của chủ ví hoặc vai trò owner
  if (profile.email === 'nguyendinhtri1987@gmail.com' || 
      profile.email === 'trind@bvtamtrisaigon.com.vn' || 
      profile.email === '123456@bvtamtrisaigon.com.vn' ||
      profile.role === 'owner' || 
      (profile.roles && profile.roles.includes('owner')) ||
      profile.uid === 'owner-uid-tri' || 
      profile.uid === '074e408f-8137-42e7-80b9-f18464987406') {
    return true;
  }

  const userRoles = profile.roles && profile.roles.length > 0 ? profile.roles : [profile.role || 'member'];

  for (const role of userRoles) {
    let roleConfig: RolePermissions | undefined;
    if (customRolePermissionsList && customRolePermissionsList.length > 0) {
      roleConfig = customRolePermissionsList.find(p => p.id === role);
    }
  
    if (!roleConfig) {
      roleConfig = DEFAULT_ROLE_PERMISSIONS[role];
    }
  
    if (roleConfig) {
      // 1. Kiểm tra các phím quyền cũ/legacy một cách động hoàn toàn để tránh dữ liệu lưu trữ bị lỗi thời (stale)
      if (permissionKey === 'canManageHR') {
        if (roleConfig.hr_employees_view || roleConfig.hr_payroll_view || roleConfig.hr_settings_view || roleConfig.hr_sandbox_view) return true;
      } else if (permissionKey === 'canManageHealthCheckup') {
        if (roleConfig.health_checkup_records_view || roleConfig.health_checkup_ocr_view || roleConfig.health_checkup_reports_view || roleConfig.health_checkup_config_view) return true;
      } else if (permissionKey === 'canManageFMCG') {
        if (roleConfig.fmcg_inbound_view || roleConfig.fmcg_outbound_view || roleConfig.fmcg_catalog_view || roleConfig.fmcg_reports_view || roleConfig.fmcg_config_view || roleConfig.fmcg_logs_view || roleConfig.fmcg_analytics_view) return true;
      } else if (permissionKey === 'canManagePurchasing') {
        if (roleConfig.purchasing_pr_view || roleConfig.purchasing_po_view || roleConfig.purchasing_supplier_view || roleConfig.purchasing_contract_view || roleConfig.purchasing_payment_view || roleConfig.purchasing_budget_view) return true;
      } else if (permissionKey === 'canManageAssets') {
        if (roleConfig.asset_items_view || roleConfig.asset_preset_view || roleConfig.asset_inventory_view || roleConfig.asset_liquidation_view) return true;
      } else if (permissionKey === 'canManageDepartments') {
        if (roleConfig.dept_tree_view) return true;
      } else if (permissionKey === 'canManageUsers') {
        if (roleConfig.settings_users_view) return true;
      } else if (permissionKey === 'canViewAllTasks') {
        if (roleConfig.task_kanban_view || roleConfig.task_list_view || roleConfig.task_plan_view || roleConfig.task_report_view) return true;
      } else if (permissionKey === 'canCreateTasks') {
        if (roleConfig.task_kanban_edit || roleConfig.task_list_edit || roleConfig.task_plan_edit || roleConfig.task_report_edit) return true;
      } else if (permissionKey === 'canUpdateTaskStatus') {
        if (roleConfig.task_kanban_edit) return true;
      } else if (permissionKey === 'canEditAllTasks') {
        if (roleConfig.task_kanban_edit || roleConfig.task_list_edit || roleConfig.task_plan_edit || roleConfig.task_report_edit) return true;
      } else if (permissionKey === 'canDeleteTasks') {
        if (roleConfig.task_kanban_delete || roleConfig.task_list_delete || roleConfig.task_plan_delete || roleConfig.task_report_delete) return true;
      } else {
        // 2. Với các quyền chi tiết khác, kiểm tra trực tiếp
        if (roleConfig[permissionKey]) {
          return true;
        }
      }
    }
  }

  return false;
}

/**
 * Xác định xem người dùng có phải là Admin tối cao / có quyền điều hành cao cấp không.
 * "Chỉ có tôi" mới được quyền đổi phân quyền.
 */
export function isSuperAdmin(profile: UserProfile | null): boolean {
  if (!profile) return false;
  return profile.email === 'nguyendinhtri1987@gmail.com' || 
         profile.uid === 'owner-uid-tri' || 
         profile.uid === '074e408f-8137-42e7-80b9-f18464987406' || 
         profile.role === 'owner' || 
         !!(profile.roles && profile.roles.includes('owner'));
}

export function hasRole(profile: UserProfile | null, targetRole: UserRole): boolean {
  if (!profile) return false;
  if (profile.roles && profile.roles.length > 0) {
    return profile.roles.includes(targetRole);
  }
  return profile.role === targetRole;
}
