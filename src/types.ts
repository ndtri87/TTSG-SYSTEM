/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type UserRole = "owner" | "leader" | "member" | "it_staff" | "view_only" | "purchasing_only" | "assets_only" | "pr_only" | "cssd_only" | "infection_control_only" | "hr_only" | "fmcg_only" | "health_checkup_only";

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole; // Default / Primary role
  roles?: UserRole[]; // Additional / Multiple roles
  customRoleLabel?: string;
  departmentId?: string;
  photoURL?: string;
}

export type TaskStatus = "todo" | "doing" | "completed" | "overdue";
export type TaskPriority = "low" | "medium" | "high";

export interface Task {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  category: string;
  departmentId: string;
  creatorId: string;
  assigneeId?: string;
  dueDate: any; // Firestore Timestamp
  createdAt: any; // Firestore Timestamp
  updatedAt: any; // Firestore Timestamp
  commentsCount: number;

  // Incident Management extension
  incidentId?: string;    // Mã sự vụ
  requesterName?: string; // Người yêu cầu
  requesterPhone?: string;// Số điện thoại
  buildingId?: string;    // Tòa nhà
  floorId?: string;       // Tầng
  closedAt?: any;         // Thời gian đóng
  notes?: string;         // Ghi chú
}

export interface TaskComment {
  id: string;
  taskId: string;
  userId: string;
  userDisplayName: string;
  userPhotoURL?: string;
  content: string;
  createdAt: any; // Firestore Timestamp
}

export type DepartmentType = 'building' | 'floor' | 'unit';

export interface Department {
  id: string;
  name: string;
  description?: string;
  type: DepartmentType;
  parentId?: string | null;
}

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'task' | 'comment' | 'system' | 'asset';
  relatedId?: string; // e.g. taskId
  read: boolean;
  createdAt: any;
}

export type AssetStatus = "available" | "in-use" | "broken" | "maintenance";
export type AssetType = "hardware" | "software" | "license" | "other";

export interface AssetCategory {
  id: string;
  name: string;
  description?: string;
  parentId?: string | null;
}

export interface PresetAsset {
  id: string;
  name: string;
  categoryId: string;
  unit: string;
  createdAt?: any;
}

export interface Asset {
  id: string;
  name: string;
  type: AssetType;
  serialNumber: string;
  categoryId: string;
  status: AssetStatus;
  departmentId: string;
  userId?: string | null; // Assigned user
  purchaseDate?: any;
  notes?: string;
  createdAt: any;
  updatedAt: any;
  
  // New fields
  content?: string;        // NỘI DUNG
  voucherDate?: any;       // NGÀY LẬP PHIẾU
  voucherId?: string;      // MÃ PHIẾU
  inventoryId?: string;    // MÃ KIỂM KÊ
  quantity?: number;       // SỐ LƯỢNG
  unit?: string;           // ĐƠN VỊ TÍNH
  buildingId?: string;     // TÒA NHÀ
  floorId?: string;        // TẦNG LẦU
  prNumber?: string;       // PR
  poNumber?: string;       // PO
  documentUrl?: string;    // CHỨNG TỪ
  isLiquidated?: boolean;  // ĐÃ THANH LÝ
  location?: string;       // VỊ TRÍ THỰC TẾ CHI TIẾT KHOA PHÒNG
}

export interface WorkPlan {
  id: string;
  title: string;
  description: string;
  startDate: any; // Firestore Timestamp
  endDate: any; // Firestore Timestamp
  createdBy: string;
  createdByDisplayName: string;
  category: string; // Loại kế hoạch
  color: string; // Tên màu: blue, green, amber, red, purple, gray
  status: 'pending' | 'approved' | 'completed' | 'cancelled';
  createdAt: any; // Firestore Timestamp
  updatedAt: any; // Firestore Timestamp
}

export interface ChatRoom {
  id: string;
  name: string;
  description?: string;
  isGroup: boolean;
  members: string[];
  createdAt: any;
  lastMessageAt?: any;
  lastMessageText?: string;
  lastMessageSenderId?: string;
  lastMessageSenderName?: string;
  avatarColor?: string;
}

export interface ChatMessage {
  id: string;
  roomId: string;
  senderId: string;
  senderName: string;
  senderPhotoURL?: string;
  content: string;
  createdAt: any;
  type: 'text' | 'image' | 'file';
  fileUrl?: string;
  fileName?: string;
  reactions?: { [userId: string]: string };
  isPinned?: boolean;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

export interface PurchaseContract {
  id: string;
  category: string; // Category (e.g., "Thuốc", "VTTH", etc.)
  contractNumber: string; // Số, ký hiệu
  contractType: string; // Loại Hợp đồng
  signingDate: any; // Ngày ký
  startDate: any; // Thời gian hiệu lực Bắt đầu
  endDate: any; // Thời gian hiệu lực Kết thúc
  partnerName: string; // Khách hàng/ Đối tác
  partnerRepName: string; // Khách hàng/ Đối tác - Người đại diện
  partnerRepTitle: string; // Khách hàng/ Đối tác - Chức vụ
  status: 'Hoàn tất' | 'Đang thực hiện'; // Tình trạng
  companyRepName: string; // Bên A - Người đại diện
  companyRepTitle: string; // Bên A - Chức vụ
  originalsCount: number; // Bản lưu Chính
  copiesCount: number; // Bản lưu Copy
  notes?: string; // Ghi chú
  paymentTerms?: string; // Điều khoản thanh toán
  terminationTerms?: string; // Điều khoản chấm dứt
  fileUrl?: string; // Chứng từ/Tệp đính kèm
  createdAt: any;
  updatedAt: any;
}

export type CRMPatientType = 'Nội trú' | 'Ngoại trú' | 'Cấp cứu';
export type CRMPriority = '1 - Cần phản hồi ngay' | '2 - Giải quyết trong ngày' | '3 - Hẹn giải quyết (chưa xác nhận thời gian)' | '4 - Ghi nhận' | '5 - Ghi nhận';
export type CRMStatus = '1 - Đã giải quyết' | '2 - Chưa giải quyết (Bệnh viện)' | '3 - Chưa giải quyết (Khách hàng)' | '4 - Thông tin sai' | '5 - Khách hàng kết thúc' | '6 - Ghi nhận';

export interface CRMFeedback {
  id: string;
  codeNumber?: number;         // 2. Số thứ tự phiếu
  receiveDate: string;        // 3. THỜI GIAN TIẾP NHẬN
  patientType: CRMPatientType; // 4. NỘI TRÚ/ NGOẠI TRÚ / CẤP CỨU
  customerName: string;       // 5. TÊN KHÁCH HÀNG (bao gồm Mã BN / Năm sinh nếu có)
  patientCode?: string;       // MÃ BỆNH NHÂN (MBN)
  channel: string;            // 6. KÊNH TIẾP NHẬN (Google review, Hộp thư góp ý, Tại Bệnh viện,...)
  phone: string;              // 7. ĐIỆN THOẠI
  content: string;            // 8. NỘI DUNG
  mainTopic: string;          // 9. CHỦ ĐỀ CHÍNH
  department: string;         // 10. KHOA LIÊN QUAN
  relatedStaff?: string;      // 11. BÁC SĨ/ NHÂN VIÊN LIÊN QUAN
  priority: CRMPriority;      // 12. ƯU TIÊN
  initialHandler?: string;    // 13. NV TIẾP NHẬN BAN ĐẦU
  resolutionDetail?: string;  // 14. CS XÁC MINH & GIẢI QUYẾT
  resolverName?: string;      // 15. TÊN CS
  transferDate?: string;      // 16. NGÀY CHUYỂN KHOA
  status: CRMStatus;          // 17. KẾT QUẢ
  notes?: string;             // 18. GHI CHÚ (Khoa đã giải quyết)
  createdAt?: any;
  updatedAt?: any;
}

export interface CRMAccount {
  id: string;
  name: string;               // Tên tài khoản / Bệnh nhân / Doanh nghiệp
  code?: string;               // Mã BN / Mã Doanh nghiệp
  type: 'Bệnh nhân' | 'Doanh nghiệp KSK' | 'Đối tác Bảo hiểm';
  industry?: string;
  country?: string;
  phone?: string;
  email?: string;
  address?: string;
  taxCode?: string;
  assignedStaff?: string;
  status: 'Hoạt động' | 'Tạm dừng';
  notes?: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface CRMContact {
  id: string;
  name: string;               // Tên người liên hệ
  accountId?: string;         // Thuộc Tài khoản nào
  accountName?: string;
  title?: string;             // Chức danh / Mối quan hệ (VD: Mẹ bệnh nhân, Trưởng phòng HR)
  phone: string;
  email?: string;
  isPrimary?: boolean;
  notes?: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface CRMLead {
  id: string;
  name: string;               // Tên khách hàng tiềm năng / Trưởng nhóm
  source: string;             // Nguồn (Hotline, Google Review, Facebook, Zalo, Website, Khảo sát)
  serviceInterest: string;    // Dịch vụ quan tâm (Gói khám tổng quát, Gói sinh VIP, Lọc thận,...)
  phone: string;
  email?: string;
  status: 'Mới' | 'Đã liên hệ' | 'Đã hẹn khám' | 'Đã chuyển đổi' | 'Không tiềm năng';
  assignedStaff?: string;
  notes?: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface CRMContactRole {
  name: string;
  role: string; // e.g. "Tạo quyết định", "Phụ thuộc", "Người tư vấn"
  isPrimary?: boolean;
}

export interface CRMOpportunity {
  id: string;
  name: string;               // Tên cơ hội / Hợp đồng KSK
  accountName: string;        // Khách hàng / Doanh nghiệp / Tài khoản
  stage: 'Khảo sát' | 'Trình độ chuyên môn' | 'Giá đưa ra' | 'Đàm phán' | 'Chốt đơn' | 'Đã đóng' | string;
  amount: number;             // Giá trị dự kiến (VNĐ / USD)
  closeDate: string;          // Ngày kết thúc / ngày dự kiến hoàn tất
  contacts?: CRMContactRole[];// Sổ liên lạc gắn liền với Cơ hội
  description?: string;       // Mô tả
  notes?: string;
  assignedStaff?: string;     // Người phụ trách (e.g. Jack Adams)
  team?: string;              // Nhóm phụ trách
  createdAt?: any;
  updatedAt?: any;
}

export interface CRMEmail {
  id: string;
  subject: string;
  from: string;
  to: string;
  cc?: string;
  bcc?: string;
  date: string;
  status: 'Đã gửi' | 'Bản nháp' | 'Lên lịch' | 'Đã nhận';
  body: string;
  folder?: 'inbox' | 'important' | 'sent' | 'personal' | 'sales' | 'archive' | 'drafts' | 'trash' | string;
  isRead?: boolean;
  isStarred?: boolean;
  relatedTo?: string;
  attachments?: { name: string; size: string }[];
  createdAt?: any;
}

export interface SmtpConfig {
  host: string;
  port: number;
  encryption: 'SSL/TLS' | 'STARTTLS' | 'None';
  username: string;
  password?: string;
  fromName: string;
  fromEmail: string;
  isActive?: boolean;
}

export interface CRMMeeting {
  id: string;
  title: string;
  date: string;
  time: string;
  duration: string;           // Thời lượng (VD: 30 phút, 1 giờ)
  location: string;          // Địa điểm (VD: Phòng VIP 901, Phòng họp 2)
  status: 'Lên lịch' | 'Hoàn thành' | 'Đã hủy';
  attendees: string;         // Thành phần tham dự
  notes?: string;
  createdAt?: any;
}

export interface CRMCall {
  id: string;
  title: string;              // Tiêu đề / Mục đích cuộc gọi
  direction: 'Gọi ra (Outbound)' | 'Gọi vào (Inbound)';
  phone: string;
  customerName: string;
  date: string;
  duration?: string;          // Thời lượng cuộc gọi
  status: 'Đã hoàn thành' | 'Cuộc gọi nhỡ' | 'Lên lịch gọi lại';
  assignedStaff?: string;
  notes?: string;
  createdAt?: any;
}

export interface CRMTask {
  id: string;
  title: string;              // Tên công việc
  priority: 'Khẩn cấp' | 'Cao' | 'Trung bình' | 'Thấp';
  status: 'Chưa bắt đầu' | 'Đang thực hiện' | 'Đã hoàn thành' | 'Tạm hoãn';
  dueDate: string;
  department?: string;        // Khoa/Phòng phụ trách
  assignedTo?: string;        // Người thực hiện
  description?: string;
  createdAt?: any;
}

export interface CRMKnowledgeBase {
  id: string;
  title: string;              // Tiêu đề bài viết / Quy trình
  category: string;           // Danh mục (VD: Quy trình CSKH, Xử lý khiếu nại, Hướng dẫn BHYT)
  content: string;            // Nội dung chi tiết
  author: string;
  updatedAt: string;
}

export interface HealthCheckupRecord {
  id: string;
  trangThai: 'Hợp lệ' | 'Thiếu thông tin' | 'Lỗi ghép nối';
  [key: string]: any;
  loiDetails?: string;
  ngayKham: string;
  doiTuongKham: string;
  diaDiemKham: string;
  soCCCD: string;
  hoTen: string;
  ngaySinh: string;
  gioiTinh: string;
  danToc: string;
  nhomMau: string;
  yeuToNhomMau: string;
  bhyt: string;
  sdt: string;
  choOHienTai: string;
  phuongXa: string;
  lyDoKSK: string;
  ngheNghiep: string;
  noiCongTac: string;
  noiCongTacXaPhuong: string;
  hinhThucChiTra: string;
  hinhThucNhaNuocHoTro: string;
  nguonKhac: string;
  tienSuGiaDinh: string;
  tienSuKhac: string;
  tienSuBenh5Nam: string;
  tienSuThanKinh: string;
  tienSuMat: string;
  tienSuTai: string;
  tienSuTimMach: string;
  tienSuPhauThuatTim: string;
  tienSuTangHuyetAp: string;
  tienSuKhoTho: string;
  tienSuPhoi: string;
  tienSuThan: string;
  tienSuRuouBia: string;
  tienSuDaiThaoDuong: string;
  tienSuTamThan: string;
  tienSuMatYThuc: string;
  tienSuNgatChongMat: string;
  tienSuTieuHoa: string;
  tienSuRoiLoanGiacNgu: string;
  tienSuTaiBien: string;
  tienSuCotSong: string;
  tienSuRuouBiaLienTuc: string;
  tienSuMaTuy: string;
  tienSuBenhKhac: string;
  dangDieuTriBenh: string;
  chiTietDieuTri: string;
  tienSuThaiSan: string;
  chiTietThaiSan: string;

  // Thể lực
  chieuCao: string;
  canNang: string;
  nhipTho: string;
  mach: string;
  huyetApTT: string;
  huyetApTTr: string;
  phanLoaiTheLuc: string;

  // Lâm sàng các chuyên khoa
  tuanHoan: any;
  hoHap: any;
  tieuHoa: any;
  thanTietNieu: any;
  noiTiet: any;
  coXuongKhop: any;
  thanKinh: any;
  ngoaiKhoa: any;
  daLieu: any;
  sanKhoa: any;
  phuKhoa: any;
  mat: any;
  taiMuiHong: any;
  rangHamMat: any;
  thiLuc: any;
  khucXa: any;

  // Chẩn đoán hình ảnh & Cận lâm sàng khác
  kqXQuangTimPhoi: string;
  canLamSangKhac: string;
  chiTietCanLamSangKhac: string;

  // Kết luận
  ketLuanICD: string;
  phanLoaiSucKhoe: string;
  yeuToNguyCoDeNghi: string;

  // Lab params eLab
  soLuongHC?: string;
  huyetSacTo?: string;
  hct?: string;
  mcv?: string;
  mch?: string;
  mchc?: string;
  rdwSd?: string;
  rdwCv?: string;
  soLuongBachCau?: string;
  neut?: string;
  lymph?: string;
  mono?: string;
  eo?: string;
  baso?: string;
  soLuongTieuCau?: string;
  pdw?: string;
  mpv?: string;
  pLcr?: string;
  pct?: string;
  duongMau?: string;
  creatinin?: string;
  urea?: string;
  asatGOT?: string;
  alatGPT?: string;
  na?: string;
  k?: string;
  cl?: string;
  elabBarcode?: string;
  mabn?: string;
}

