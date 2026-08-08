import * as XLSX from 'xlsx';
import { HealthCheckupRecord } from '../types';

/**
 * ============================================================================
 * CHUẨN ĐỊNH DẠNG DATAGRID 173 CỘT TIÊU CHUẨN SỞ Y TẾ (SYT - TT25)
 * ============================================================================
 * Cấu trúc 6 Nhóm chính gồm 173 Cột Tiêu Chuẩn:
 * NHÓM 1: THÔNG TIN HÀNH CHÍNH (Cột 1 – 24)
 * NHÓM 2: TIỀN SỬ BỆNH LÝ (Cột 25 – 52)
 * NHÓM 3: KHÁM THỂ LỰC (Cột 53 – 59)
 * NHÓM 4: LÂM SÀNG - CHUYÊN KHOA (Cột 60 – 133)
 * NHÓM 5: CẬN LÂM SÀNG ELAB & XÉT NGHIỆM (Cột 134 – 171)
 * NHÓM 6: KẾT LUẬN & ĐỀ NGHỊ (Cột 172 – 173)
 */

export interface SYTColumnDef {
  id: number;
  sytCode: string;
  l1Group: string;
  l2Subgroup: string;
  l3Header: string;
  l4Guidance: string;
  width?: number;
  getValue: (r: HealthCheckupRecord) => string;
  setValue: (r: HealthCheckupRecord, val: string) => HealthCheckupRecord;
}

const safeStr = (v: any): string => {
  if (v === null || v === undefined) return '';
  return String(v).trim();
};

const gv = (r: any, key: string, altKey?: string): string => {
  if (!r) return '';
  const val = r[key] ?? (altKey ? r[altKey] : undefined);
  return safeStr(val);
};

export const formatDateBHYT = (val: any): string => {
  if (!val) return '';
  const s = String(val).trim();
  if (s.match(/^\d{2}\/\d{2}\/\d{4}$/)) return s;
  const isoMatch = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
  }
  const d = new Date(s);
  if (!isNaN(d.getTime())) {
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  }
  return s;
};

export const formatGenderBHYT = (val: any): string => {
  if (val === null || val === undefined || val === '') return '1';
  const s = String(val).trim().toLowerCase();
  if (s === '2' || s === 'nữ' || s === 'nu' || s === 'female') return '2';
  if (s === '3' || s === 'chưa xác định' || s === 'chua xac dinh' || s === 'khác') return '3';
  return '1'; // 1: Nam
};

export const formatRhBHYT = (val: any): string => {
  if (val === null || val === undefined || val === '') return '2';
  const s = String(val).trim().toLowerCase();
  if (s === '1' || s === 'rh-' || s === 'rh(-)' || s.includes('âm') || s.includes('neg')) return '1';
  if (s === '2' || s === 'rh+' || s === 'rh(+)' || s.includes('dương') || s.includes('pos')) return '2';
  return '2'; // 2: Rh(+)
};

export const formatYesNoBHYT = (val: any): string => {
  if (val === null || val === undefined || val === '') return '0';
  const s = String(val).trim().toLowerCase();
  if (s === '1' || s === 'có' || s === 'co' || s === 'true' || s.includes('có')) return '1';
  if (s === '0' || s === 'không' || s === 'khong' || s === 'false' || s.includes('không')) return '0';
  return s.length > 0 && s !== '0' ? '1' : '0';
};

export const formatNormalBHYT = (val: any): string => {
  if (val === null || val === undefined || val === '') return '1';
  const s = String(val).trim().toLowerCase();
  if (s === '0' || s.includes('bất thường') || s === 'false') return '0';
  return '1'; // 1 = Chưa phát hiện bất thường
};

export const formatRefuseBHYT = (val: any): string => {
  if (!val) return '0';
  const s = String(val).trim().toLowerCase();
  if (s === '1' || s.includes('từ chối') || s === 'true') return '1';
  return '0';
};

export const formatClassificationBHYT = (val: any): string => {
  if (!val) return '1';
  const s = String(val).trim().toLowerCase();
  if (s === '5' || s.includes('v') || s.includes('5')) return '5';
  if (s === '4' || s.includes('iv') || s.includes('4')) return '4';
  if (s === '3' || s.includes('iii') || s.includes('3')) return '3';
  if (s === '2' || s.includes('ii') || s.includes('2')) return '2';
  return '1';
};

export const SYT_GRID_SPEC: SYTColumnDef[] = [
  // ==========================================================================
  // NHÓM 1: THÔNG TIN HÀNH CHÍNH (Cột 1 – 24)
  // ==========================================================================
  { id: 1, sytCode: 'stt', l1Group: '1. THÔNG TIN HÀNH CHÍNH', l2Subgroup: 'Thông tin chung', l3Header: 'STT', l4Guidance: 'Số thứ tự tự động', width: 60, getValue: (r) => gv(r, 'stt'), setValue: (r, v) => ({ ...r, stt: v }) },
  { id: 2, sytCode: 'ngay_kham', l1Group: '1. THÔNG TIN HÀNH CHÍNH', l2Subgroup: 'Thông tin chung', l3Header: 'Ngày khám*', l4Guidance: 'Nhập dạng (dd/MM/yyyy)', width: 130, getValue: (r) => formatDateBHYT(gv(r, 'ngay_kham', 'ngayKham')), setValue: (r, v) => ({ ...r, ngay_kham: v, ngayKham: v }) },
  { id: 3, sytCode: 'doi_tuong_kham', l1Group: '1. THÔNG TIN HÀNH CHÍNH', l2Subgroup: 'Thông tin chung', l3Header: 'Đối tượng khám*', l4Guidance: 'Nhập theo mã đối tượng ở sheet đối tượng', width: 160, getValue: (r) => gv(r, 'doi_tuong_kham', 'doiTuongKham'), setValue: (r, v) => ({ ...r, doi_tuong_kham: v, doiTuongKham: v }) },
  { id: 4, sytCode: 'dia_diem_kham', l1Group: '1. THÔNG TIN HÀNH CHÍNH', l2Subgroup: 'Thông tin chung', l3Header: 'Địa điểm khám*', l4Guidance: 'Nhập theo danh mục', width: 150, getValue: (r) => gv(r, 'dia_diem_kham', 'diaDiemKham'), setValue: (r, v) => ({ ...r, dia_diem_kham: v, diaDiemKham: v }) },
  { id: 5, sytCode: 'dinh_danh_ca_nhan', l1Group: '1. THÔNG TIN HÀNH CHÍNH', l2Subgroup: 'Thông tin cá nhân', l3Header: 'Số CMND/CCCD*', l4Guidance: 'Nhập CCCD 12 số', width: 150, getValue: (r) => gv(r, 'dinh_danh_ca_nhan', 'soCCCD'), setValue: (r, v) => ({ ...r, dinh_danh_ca_nhan: v, soCCCD: v }) },
  { id: 6, sytCode: 'ho_ten', l1Group: '1. THÔNG TIN HÀNH CHÍNH', l2Subgroup: 'Thông tin cá nhân', l3Header: 'Họ và tên*', l4Guidance: 'In hoa đầy đủ họ tên', width: 180, getValue: (r) => gv(r, 'ho_ten', 'hoTen'), setValue: (r, v) => ({ ...r, ho_ten: v, hoTen: v }) },
  { id: 7, sytCode: 'ngay_sinh', l1Group: '1. THÔNG TIN HÀNH CHÍNH', l2Subgroup: 'Thông tin cá nhân', l3Header: 'Ngày sinh*', l4Guidance: 'Nhập dạng dd/MM/yyyy', width: 130, getValue: (r) => formatDateBHYT(gv(r, 'ngay_sinh', 'ngaySinh')), setValue: (r, v) => ({ ...r, ngay_sinh: v, ngaySinh: v }) },
  { id: 8, sytCode: 'gioi_tinh', l1Group: '1. THÔNG TIN HÀNH CHÍNH', l2Subgroup: 'Thông tin cá nhân', l3Header: 'Giới tính*', l4Guidance: '1 : Nam | 2 : Nữ | 3 : Chưa xác định', width: 110, getValue: (r) => formatGenderBHYT(gv(r, 'gioi_tinh', 'gioiTinh')), setValue: (r, v) => ({ ...r, gioi_tinh: v, gioiTinh: v }) },
  { id: 9, sytCode: 'dan_toc_id', l1Group: '1. THÔNG TIN HÀNH CHÍNH', l2Subgroup: 'Thông tin cá nhân', l3Header: 'Dân tộc', l4Guidance: 'Nhập từ danh mục dân tộc', width: 120, getValue: (r) => gv(r, 'dan_toc_id', 'danToc'), setValue: (r, v) => ({ ...r, dan_toc_id: v, danToc: v }) },
  { id: 10, sytCode: 'nhom_mau_id', l1Group: '1. THÔNG TIN HÀNH CHÍNH', l2Subgroup: 'Thông tin cá nhân', l3Header: 'Nhóm máu', l4Guidance: 'A, B, AB, O', width: 110, getValue: (r) => gv(r, 'nhom_mau_id', 'nhomMau'), setValue: (r, v) => ({ ...r, nhom_mau_id: v, nhomMau: v }) },
  { id: 11, sytCode: 'yeu_to_nhom_mau_id', l1Group: '1. THÔNG TIN HÀNH CHÍNH', l2Subgroup: 'Thông tin cá nhân', l3Header: 'Yếu tố nhóm máu', l4Guidance: '1: Rh- | 2: Rh+', width: 130, getValue: (r) => formatRhBHYT(gv(r, 'yeu_to_nhom_mau_id', 'yeuToNhomMau')), setValue: (r, v) => ({ ...r, yeu_to_nhom_mau_id: v, yeuToNhomMau: v }) },
  { id: 12, sytCode: 'the_bhyt', l1Group: '1. THÔNG TIN HÀNH CHÍNH', l2Subgroup: 'Thông tin cá nhân', l3Header: 'Bảo hiểm y tế', l4Guidance: 'Mã BHYT 15 ký tự', width: 150, getValue: (r) => gv(r, 'the_bhyt', 'bhyt'), setValue: (r, v) => ({ ...r, the_bhyt: v, bhyt: v }) },
  { id: 13, sytCode: 'sdt', l1Group: '1. THÔNG TIN HÀNH CHÍNH', l2Subgroup: 'Liên hệ & Địa chỉ', l3Header: 'SĐT*', l4Guidance: 'Số điện thoại liên hệ', width: 130, getValue: (r) => gv(r, 'sdt'), setValue: (r, v) => ({ ...r, sdt: v }) },
  { id: 14, sytCode: 'dia_chi_hien_tai', l1Group: '1. THÔNG TIN HÀNH CHÍNH', l2Subgroup: 'Liên hệ & Địa chỉ', l3Header: 'Chỗ ở hiện tại*', l4Guidance: 'Địa chỉ nơi ở hiện nay', width: 220, getValue: (r) => gv(r, 'dia_chi_hien_tai', 'choOHienTai'), setValue: (r, v) => ({ ...r, dia_chi_hien_tai: v, choOHienTai: v }) },
  { id: 15, sytCode: 'tinh_thanh', l1Group: '1. THÔNG TIN HÀNH CHÍNH', l2Subgroup: 'Liên hệ & Địa chỉ', l3Header: 'Tỉnh *', l4Guidance: 'Tỉnh/Thành phố nơi ở', width: 150, getValue: (r) => gv(r, 'tinh_thanh', 'tinhThanh'), setValue: (r, v) => ({ ...r, tinh_thanh: v, tinhThanh: v }) },
  { id: 16, sytCode: 'ward_id', l1Group: '1. THÔNG TIN HÀNH CHÍNH', l2Subgroup: 'Liên hệ & Địa chỉ', l3Header: 'Phường xã*', l4Guidance: 'Chọn từ danh mục xã phường', width: 150, getValue: (r) => gv(r, 'ward_id', 'phuongXa'), setValue: (r, v) => ({ ...r, ward_id: v, phuongXa: v }) },
  { id: 17, sytCode: 'nghenghiep_code', l1Group: '1. THÔNG TIN HÀNH CHÍNH', l2Subgroup: 'Công tác & Nghề nghiệp', l3Header: 'Nghề Nghiệp', l4Guidance: 'Chọn nghề nghiệp ở danh mục', width: 150, getValue: (r) => gv(r, 'nghenghiep_code', 'ngheNghiep'), setValue: (r, v) => ({ ...r, nghenghiep_code: v, ngheNghiep: v }) },
  { id: 18, sytCode: 'noi_cong_tac', l1Group: '1. THÔNG TIN HÀNH CHÍNH', l2Subgroup: 'Công tác & Nghề nghiệp', l3Header: 'Nơi công tác', l4Guidance: 'Tên cơ quan/công ty', width: 180, getValue: (r) => gv(r, 'noi_cong_tac', 'noiCongTac'), setValue: (r, v) => ({ ...r, noi_cong_tac: v, noiCongTac: v }) },
  { id: 19, sytCode: 'noi_cong_tac_tinh', l1Group: '1. THÔNG TIN HÀNH CHÍNH', l2Subgroup: 'Công tác & Nghề nghiệp', l3Header: 'Nơi công tác Tỉnh (Cột bổ sung)', l4Guidance: 'Tỉnh/Thành công tác', width: 180, getValue: (r) => gv(r, 'noi_cong_tac_tinh'), setValue: (r, v) => ({ ...r, noi_cong_tac_tinh: v }) },
  { id: 20, sytCode: 'noi_cong_tac_xa_phuong', l1Group: '1. THÔNG TIN HÀNH CHÍNH', l2Subgroup: 'Công tác & Nghề nghiệp', l3Header: 'Nơi công tác xã phường', l4Guidance: 'Xã/Phường nơi công tác', width: 170, getValue: (r) => gv(r, 'noi_cong_tac_xa_phuong', 'noiCongTacXaPhuong'), setValue: (r, v) => ({ ...r, noi_cong_tac_xa_phuong: v, noiCongTacXaPhuong: v }) },
  { id: 21, sytCode: 'ly_do_kham', l1Group: '1. THÔNG TIN HÀNH CHÍNH', l2Subgroup: 'Mục đích khám', l3Header: 'Lý do khám sức khỏe', l4Guidance: 'Lý do đăng ký KSK', width: 180, getValue: (r) => gv(r, 'ly_do_kham', 'lyDoKSK'), setValue: (r, v) => ({ ...r, ly_do_kham: v, lyDoKSK: v }) },
  { id: 22, sytCode: 'hinh_thuc_chi_tra_khamsk', l1Group: '1. THÔNG TIN HÀNH CHÍNH', l2Subgroup: 'Hình thức chi trả', l3Header: 'Hình thức chi trả khám sức khỏe*', l4Guidance: '1: Tự chi trả | 2: Công ty', width: 190, getValue: (r) => gv(r, 'hinh_thuc_chi_tra_khamsk', 'hinhThucChiTra'), setValue: (r, v) => ({ ...r, hinh_thuc_chi_tra_khamsk: v, hinhThucChiTra: v }) },
  { id: 23, sytCode: 'hinh_thuc_chi_tra_khamsk_chi_tiet', l1Group: '1. THÔNG TIN HÀNH CHÍNH', l2Subgroup: 'Hình thức chi trả', l3Header: 'Hình thức nhà nước hỗ trợ*', l4Guidance: 'Mức hỗ trợ nhà nước (1 - Có | 0 - Không)', width: 190, getValue: (r) => formatYesNoBHYT(gv(r, 'hinh_thuc_chi_tra_khamsk_chi_tiet', 'hinhThucNhaNuocHoTro')), setValue: (r, v) => ({ ...r, hinh_thuc_chi_tra_khamsk_chi_tiet: v, hinhThucNhaNuocHoTro: v }) },
  { id: 24, sytCode: 'nguonkhac_ghiro', l1Group: '1. THÔNG TIN HÀNH CHÍNH', l2Subgroup: 'Hình thức chi trả', l3Header: 'Nguồn khác (nếu có)', l4Guidance: 'Ghi rõ nguồn tài trợ', width: 160, getValue: (r) => gv(r, 'nguonkhac_ghiro', 'nguonKhac'), setValue: (r, v) => ({ ...r, nguonkhac_ghiro: v, nguonKhac: v }) },

  // ==========================================================================
  // NHÓM 2: TIỀN SỬ BỆNH LÝ (Cột 25 – 52)
  // ==========================================================================
  { id: 25, sytCode: 'giadinh_macbenh', l1Group: '2. TIỀN SỬ BỆNH LÝ', l2Subgroup: 'Tiền sử gia đình', l3Header: 'Trong gia đình, ông, bà, bố, mẹ, anh, chị em ruột có mắc các bệnh dưới đây không', l4Guidance: '1 - Có | 0 - Không', width: 320, getValue: (r) => formatYesNoBHYT(gv(r, 'giadinh_macbenh', 'tienSuGiaDinh')), setValue: (r, v) => ({ ...r, giadinh_macbenh: v, tienSuGiaDinh: v }) },
  { id: 26, sytCode: 'giadinh_danhsachbenh_icd', l1Group: '2. TIỀN SỬ BỆNH LÝ', l2Subgroup: 'Tiền sử gia đình', l3Header: 'Khác', l4Guidance: 'Nhập ghi chú / mã ICD bệnh gia đình', width: 160, getValue: (r) => gv(r, 'giadinh_danhsachbenh_icd', 'tienSuKhac'), setValue: (r, v) => ({ ...r, giadinh_danhsachbenh_icd: v, tienSuKhac: v }) },
  { id: 27, sytCode: 'benh_5nam', l1Group: '2. TIỀN SỬ BỆNH LÝ', l2Subgroup: 'Tiền sử bản thân', l3Header: 'Có bệnh hay bị thương trong 5 năm qua', l4Guidance: '1 - Có | 0 - Không', width: 220, getValue: (r) => formatYesNoBHYT(gv(r, 'benh_5nam', 'tienSuBenh5Nam')), setValue: (r, v) => ({ ...r, benh_5nam: v, tienSuBenh5Nam: v }) },
  { id: 28, sytCode: 'benh_than_kinh', l1Group: '2. TIỀN SỬ BỆNH LÝ', l2Subgroup: 'Tiền sử bản thân', l3Header: 'Có bệnh thần kinh hay bị thương ở đầu', l4Guidance: '1 - Có | 0 - Không', width: 210, getValue: (r) => formatYesNoBHYT(gv(r, 'benh_than_kinh', 'tienSuThanKinh')), setValue: (r, v) => ({ ...r, benh_than_kinh: v, tienSuThanKinh: v }) },
  { id: 29, sytCode: 'benh_mat', l1Group: '2. TIỀN SỬ BỆNH LÝ', l2Subgroup: 'Tiền sử bản thân', l3Header: 'Bệnh mắt hoặc giảm thị lực (trừ trường hợp đeo kính thuốc)', l4Guidance: '1 - Có | 0 - Không', width: 250, getValue: (r) => formatYesNoBHYT(gv(r, 'benh_mat', 'tienSuMat')), setValue: (r, v) => ({ ...r, benh_mat: v, tienSuMat: v }) },
  { id: 30, sytCode: 'benh_tai', l1Group: '2. TIỀN SỬ BỆNH LÝ', l2Subgroup: 'Tiền sử bản thân', l3Header: 'Bệnh ở tai, giảm sức nghe hoặc thăng bằng', l4Guidance: '1 - Có | 0 - Không', width: 230, getValue: (r) => formatYesNoBHYT(gv(r, 'benh_tai', 'tienSuTai')), setValue: (r, v) => ({ ...r, benh_tai: v, tienSuTai: v }) },
  { id: 31, sytCode: 'benh_tim', l1Group: '2. TIỀN SỬ BỆNH LÝ', l2Subgroup: 'Tiền sử bản thân', l3Header: 'Bệnh ở tim, hoặc nhồi máu cơ tim, các bệnh tim mạch khác', l4Guidance: '1 - Có | 0 - Không', width: 260, getValue: (r) => formatYesNoBHYT(gv(r, 'benh_tim', 'tienSuTimMach')), setValue: (r, v) => ({ ...r, benh_tim: v, tienSuTimMach: v }) },
  { id: 32, sytCode: 'pt_tim_mach', l1Group: '2. TIỀN SỬ BỆNH LÝ', l2Subgroup: 'Tiền sử bản thân', l3Header: 'Phẫu thuật can thiệp tim - mạch (thay van, bắc cầu nối, tạo hình mạch, máy tạo nhịp, đặt stent mạch, ghép tim)', l4Guidance: '1 - Có | 0 - Không', width: 340, getValue: (r) => formatYesNoBHYT(gv(r, 'pt_tim_mach', 'tienSuPhauThuatTim')), setValue: (r, v) => ({ ...r, pt_tim_mach: v, tienSuPhauThuatTim: v }) },
  { id: 33, sytCode: 'tang_ha', l1Group: '2. TIỀN SỬ BỆNH LÝ', l2Subgroup: 'Tiền sử bản thân', l3Header: 'Tăng huyết áp', l4Guidance: '1 - Có | 0 - Không', width: 140, getValue: (r) => formatYesNoBHYT(gv(r, 'tang_ha', 'tienSuTangHuyetAp')), setValue: (r, v) => ({ ...r, tang_ha: v, tienSuTangHuyetAp: v }) },
  { id: 34, sytCode: 'kho_tho', l1Group: '2. TIỀN SỬ BỆNH LÝ', l2Subgroup: 'Tiền sử bản thân', l3Header: 'Khó thở', l4Guidance: '1 - Có | 0 - Không', width: 120, getValue: (r) => formatYesNoBHYT(gv(r, 'kho_tho', 'tienSuKhoTho')), setValue: (r, v) => ({ ...r, kho_tho: v, tienSuKhoTho: v }) },
  { id: 35, sytCode: 'benh_phoi', l1Group: '2. TIỀN SỬ BỆNH LÝ', l2Subgroup: 'Tiền sử bản thân', l3Header: 'Bệnh phổi, hen, khí phế thũng, viêm phế quản mạn tính', l4Guidance: '1 - Có | 0 - Không', width: 250, getValue: (r) => formatYesNoBHYT(gv(r, 'benh_phoi', 'tienSuPhoi')), setValue: (r, v) => ({ ...r, benh_phoi: v, tienSuPhoi: v }) },
  { id: 36, sytCode: 'benh_than', l1Group: '2. TIỀN SỬ BỆNH LÝ', l2Subgroup: 'Tiền sử bản thân', l3Header: 'Bệnh thận, lọc máu', l4Guidance: '1 - Có | 0 - Không', width: 160, getValue: (r) => formatYesNoBHYT(gv(r, 'benh_than', 'tienSuThan')), setValue: (r, v) => ({ ...r, benh_than: v, tienSuThan: v }) },
  { id: 37, sytCode: 'nghien_ruou_bia', l1Group: '2. TIỀN SỬ BỆNH LÝ', l2Subgroup: 'Thói quen', l3Header: 'Nghiện rượu, bia', l4Guidance: '1 - Có | 0 - Không', width: 140, getValue: (r) => formatYesNoBHYT(gv(r, 'nghien_ruou_bia', 'tienSuRuouBia')), setValue: (r, v) => ({ ...r, nghien_ruou_bia: v, tienSuRuouBia: v }) },
  { id: 38, sytCode: 'benh_dai_thao_duong', l1Group: '2. TIỀN SỬ BỆNH LÝ', l2Subgroup: 'Tiền sử bản thân', l3Header: 'Đái tháo đường hoặc kiểm soát tăng đường huyết', l4Guidance: '1 - Có | 0 - Không', width: 230, getValue: (r) => formatYesNoBHYT(gv(r, 'benh_dai_thao_duong', 'tienSuDaiThaoDuong')), setValue: (r, v) => ({ ...r, benh_dai_thao_duong: v, tienSuDaiThaoDuong: v }) },
  { id: 39, sytCode: 'benh_tam_than', l1Group: '2. TIỀN SỬ BỆNH LÝ', l2Subgroup: 'Tiền sử bản thân', l3Header: 'Bệnh tâm thần', l4Guidance: '1 - Có | 0 - Không', width: 140, getValue: (r) => formatYesNoBHYT(gv(r, 'benh_tam_than', 'tienSuTamThan')), setValue: (r, v) => ({ ...r, benh_tam_than: v, tienSuTamThan: v }) },
  { id: 40, sytCode: 'mat_y_thuc', l1Group: '2. TIỀN SỬ BỆNH LÝ', l2Subgroup: 'Tiền sử bản thân', l3Header: 'Mất ý thức, rối loạn ý thức', l4Guidance: '1 - Có | 0 - Không', width: 180, getValue: (r) => formatYesNoBHYT(gv(r, 'mat_y_thuc', 'tienSuMatYThuc')), setValue: (r, v) => ({ ...r, mat_y_thuc: v, tienSuMatYThuc: v }) },
  { id: 41, sytCode: 'ngat_chong_mat', l1Group: '2. TIỀN SỬ BỆNH LÝ', l2Subgroup: 'Tiền sử bản thân', l3Header: 'Ngất, chóng mặt', l4Guidance: '1 - Có | 0 - Không', width: 150, getValue: (r) => formatYesNoBHYT(gv(r, 'ngat_chong_mat', 'tienSuNgatChongMat')), setValue: (r, v) => ({ ...r, ngat_chong_mat: v, tienSuNgatChongMat: v }) },
  { id: 42, sytCode: 'benh_tieu_hoa', l1Group: '2. TIỀN SỬ BỆNH LÝ', l2Subgroup: 'Tiền sử bản thân', l3Header: 'Bệnh tiêu hóa', l4Guidance: '1 - Có | 0 - Không', width: 140, getValue: (r) => formatYesNoBHYT(gv(r, 'benh_tieu_hoa', 'tienSuTieuHoa')), setValue: (r, v) => ({ ...r, benh_tieu_hoa: v, tienSuTieuHoa: v }) },
  { id: 43, sytCode: 'roi_loan_giac_ngu', l1Group: '2. TIỀN SỬ BỆNH LÝ', l2Subgroup: 'Tiền sử bản thân', l3Header: 'Rối loạn giấc ngủ, ngừng thở khi ngủ, ngủ rũ ban ngày, ngáy to', l4Guidance: '1 - Có | 0 - Không', width: 280, getValue: (r) => formatYesNoBHYT(gv(r, 'roi_loan_giac_ngu', 'tienSuRoiLoanGiacNgu')), setValue: (r, v) => ({ ...r, roi_loan_giac_ngu: v, tienSuRoiLoanGiacNgu: v }) },
  { id: 44, sytCode: 'tai_bien_mm_nao', l1Group: '2. TIỀN SỬ BỆNH LÝ', l2Subgroup: 'Tiền sử bản thân', l3Header: 'Tai biến mạch máu não hoặc liệt', l4Guidance: '1 - Có | 0 - Không', width: 220, getValue: (r) => formatYesNoBHYT(gv(r, 'tai_bien_mm_nao', 'tienSuTaiBien')), setValue: (r, v) => ({ ...r, tai_bien_mm_nao: v, tienSuTaiBien: v }) },
  { id: 45, sytCode: 'benh_cot_song', l1Group: '2. TIỀN SỬ BỆNH LÝ', l2Subgroup: 'Tiền sử bản thân', l3Header: 'Bệnh hoặc tổn thương cột sống', l4Guidance: '1 - Có | 0 - Không', width: 200, getValue: (r) => formatYesNoBHYT(gv(r, 'benh_cot_song', 'tienSuCotSong')), setValue: (r, v) => ({ ...r, benh_cot_song: v, tienSuCotSong: v }) },
  { id: 46, sytCode: 'sd_ruou_bia_thuong_xuyen', l1Group: '2. TIỀN SỬ BỆNH LÝ', l2Subgroup: 'Thói quen', l3Header: 'Sử dụng rượu, bia thường xuyên, liên tục', l4Guidance: '1 - Có | 0 - Không', width: 220, getValue: (r) => formatYesNoBHYT(gv(r, 'sd_ruou_bia_thuong_xuyen', 'tienSuRuouBiaLienTuc')), setValue: (r, v) => ({ ...r, sd_ruou_bia_thuong_xuyen: v, tienSuRuouBiaLienTuc: v }) },
  { id: 47, sytCode: 'nghien_ma_tuy', l1Group: '2. TIỀN SỬ BỆNH LÝ', l2Subgroup: 'Thói quen', l3Header: 'Sử dụng ma túy và chất gây nghiện', l4Guidance: '1 - Có | 0 - Không', width: 220, getValue: (r) => formatYesNoBHYT(gv(r, 'nghien_ma_tuy', 'tienSuMaTuy')), setValue: (r, v) => ({ ...r, nghien_ma_tuy: v, tienSuMaTuy: v }) },
  { id: 48, sytCode: 'benh_khac_ghi_ro', l1Group: '2. TIỀN SỬ BỆNH LÝ', l2Subgroup: 'Tiền sử bản thân', l3Header: 'Bệnh khác (ghi rõ)', l4Guidance: 'Nhập chi tiết bệnh khác', width: 180, getValue: (r) => gv(r, 'benh_khac_ghi_ro', 'tienSuBenhKhac'), setValue: (r, v) => ({ ...r, benh_khac_ghi_ro: v, tienSuBenhKhac: v }) },
  { id: 49, sytCode: 'dang_dieu_tri_benh', l1Group: '2. TIỀN SỬ BỆNH LÝ', l2Subgroup: 'Đang điều trị', l3Header: 'Ông (bà) có đang điều trị bệnh gì không?', l4Guidance: '1 - Có | 0 - Không', width: 220, getValue: (r) => formatYesNoBHYT(gv(r, 'dang_dieu_tri_benh')), setValue: (r, v) => ({ ...r, dang_dieu_tri_benh: v }) },
  { id: 50, sytCode: 'dieu_tri_benh_neu_co', l1Group: '2. TIỀN SỬ BỆNH LÝ', l2Subgroup: 'Đang điều trị', l3Header: 'Nếu có', l4Guidance: 'Mô tả chi tiết điều trị', width: 180, getValue: (r) => gv(r, 'dieu_tri_benh_neu_co', 'chiTietDieuTri'), setValue: (r, v) => ({ ...r, dieu_tri_benh_neu_co: v, chiTietDieuTri: v }) },
  { id: 51, sytCode: 'tien_su_thai_san', l1Group: '2. TIỀN SỬ BỆNH LÝ', l2Subgroup: 'Thai sản', l3Header: 'Tiền sử thai sản', l4Guidance: 'Nhập tự do', width: 160, getValue: (r) => gv(r, 'tien_su_thai_san', 'tienSuThaiSan'), setValue: (r, v) => ({ ...r, tien_su_thai_san: v, tienSuThaiSan: v }) },
  { id: 52, sytCode: 'chi_tiet_thai_san', l1Group: '2. TIỀN SỬ BỆNH LÝ', l2Subgroup: 'Thai sản', l3Header: 'Nếu có', l4Guidance: 'Mô tả chi tiết thai sản', width: 160, getValue: (r) => gv(r, 'chi_tiet_thai_san', 'chiTietThaiSan'), setValue: (r, v) => ({ ...r, chi_tiet_thai_san: v, chiTietThaiSan: v }) },

  // ==========================================================================
  // NHÓM 3: KHÁM THỂ LỰC (Cột 53 – 59)
  // ==========================================================================
  { id: 53, sytCode: 'chieucao', l1Group: '3. KHÁM THỂ LỰC', l2Subgroup: 'Sinh hiệu', l3Header: 'Chiều Cao *', l4Guidance: 'Tính theo cm (VD: 168)', width: 110, getValue: (r) => gv(r, 'chieucao', 'chieuCao'), setValue: (r, v) => ({ ...r, chieucao: v, chieuCao: v }) },
  { id: 54, sytCode: 'cannang', l1Group: '3. KHÁM THỂ LỰC', l2Subgroup: 'Sinh hiệu', l3Header: 'Cân nặng *', l4Guidance: 'Tính theo kg (VD: 65)', width: 110, getValue: (r) => gv(r, 'cannang', 'canNang'), setValue: (r, v) => ({ ...r, cannang: v, canNang: v }) },
  { id: 55, sytCode: 'nhiptho', l1Group: '3. KHÁM THỂ LỰC', l2Subgroup: 'Sinh hiệu', l3Header: 'Nhịp Thở *', l4Guidance: 'Số lần/phút (VD: 18)', width: 110, getValue: (r) => gv(r, 'nhiptho', 'nhipTho'), setValue: (r, v) => ({ ...r, nhiptho: v, nhipTho: v }) },
  { id: 56, sytCode: 'mach', l1Group: '3. KHÁM THỂ LỰC', l2Subgroup: 'Sinh hiệu', l3Header: 'Mạch *', l4Guidance: 'Lần/phút (VD: 75)', width: 100, getValue: (r) => gv(r, 'mach'), setValue: (r, v) => ({ ...r, mach: v }) },
  { id: 57, sytCode: 'huyetaptamthu', l1Group: '3. KHÁM THỂ LỰC', l2Subgroup: 'Huyết áp', l3Header: 'Huyết áp TT *', l4Guidance: 'Tâm thu (mmHg)', width: 120, getValue: (r) => gv(r, 'huyetaptamthu', 'huyetApTT'), setValue: (r, v) => ({ ...r, huyetaptamthu: v, huyetApTT: v }) },
  { id: 58, sytCode: 'huyetaptamtruong', l1Group: '3. KHÁM THỂ LỰC', l2Subgroup: 'Huyết áp', l3Header: 'Huyết áp TTr *', l4Guidance: 'Tâm trương (mmHg)', width: 120, getValue: (r) => gv(r, 'huyetaptamtruong', 'huyetApTTr'), setValue: (r, v) => ({ ...r, huyetaptamtruong: v, huyetApTTr: v }) },
  { id: 59, sytCode: 'phanloai', l1Group: '3. KHÁM THỂ LỰC', l2Subgroup: 'Đánh giá', l3Header: 'Phân Loại thể lực', l4Guidance: '1 - Loại 1 -> 5 - Loại 5', width: 130, getValue: (r) => formatClassificationBHYT(gv(r, 'phanloai', 'phanLoaiTheLuc')), setValue: (r, v) => ({ ...r, phanloai: v, phanLoaiTheLuc: v }) },

  // ==========================================================================
  // NHÓM 4: LÂM SÀNG - CHUYÊN KHOA (Cột 60 – 133)
  // ==========================================================================
  // Tuần Hoàn (60-63)
  { id: 60, sytCode: 'tuanhoan_chuaphathienbatthuong', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Tuần Hoàn', l3Header: 'Chưa phát hiện bất thường', l4Guidance: '1 - Chưa phát hiện bất thường | 0 - Bất thường', width: 160, getValue: (r) => formatNormalBHYT(gv(r, 'tuanhoan_chuaphathienbatthuong')), setValue: (r, v) => ({ ...r, tuanhoan_chuaphathienbatthuong: v }) },
  { id: 61, sytCode: 'tuanhoan_chandoansobo_icd', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Tuần Hoàn', l3Header: 'Chẩn Đoán Sơ Bộ', l4Guidance: 'Mã ICD sơ bộ', width: 150, getValue: (r) => gv(r, 'tuanhoan_chandoansobo_icd'), setValue: (r, v) => ({ ...r, tuanhoan_chandoansobo_icd: v }) },
  { id: 62, sytCode: 'tuanhoan_chandoanxacdinh_icd', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Tuần Hoàn', l3Header: 'Chẩn Đoán Xác Định', l4Guidance: 'Mã ICD xác định', width: 160, getValue: (r) => gv(r, 'tuanhoan_chandoanxacdinh_icd'), setValue: (r, v) => ({ ...r, tuanhoan_chandoanxacdinh_icd: v }) },
  { id: 63, sytCode: 'tuanhoan_phanloai', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Tuần Hoàn', l3Header: 'Phân loại', l4Guidance: '1 - Loại 1 -> 5 - Loại 5', width: 110, getValue: (r) => formatClassificationBHYT(gv(r, 'tuanhoan_phanloai')), setValue: (r, v) => ({ ...r, tuanhoan_phanloai: v }) },

  // Hô Hấp (64-67)
  { id: 64, sytCode: 'hohap_chuaphathienbatthuong', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Hô Hấp', l3Header: 'Chưa phát hiện bất thường', l4Guidance: '1 - Chưa phát hiện bất thường | 0 - Bất thường', width: 160, getValue: (r) => formatNormalBHYT(gv(r, 'hohap_chuaphathienbatthuong')), setValue: (r, v) => ({ ...r, hohap_chuaphathienbatthuong: v }) },
  { id: 65, sytCode: 'hohap_chandoansobo_icd', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Hô Hấp', l3Header: 'Chẩn Đoán Sơ Bộ', l4Guidance: 'Mã ICD', width: 150, getValue: (r) => gv(r, 'hohap_chandoansobo_icd'), setValue: (r, v) => ({ ...r, hohap_chandoansobo_icd: v }) },
  { id: 66, sytCode: 'hohap_chandoanxacdinh_icd', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Hô Hấp', l3Header: 'Chẩn Đoán Xác Định', l4Guidance: 'Mã ICD', width: 160, getValue: (r) => gv(r, 'hohap_chandoanxacdinh_icd'), setValue: (r, v) => ({ ...r, hohap_chandoanxacdinh_icd: v }) },
  { id: 67, sytCode: 'hohap_phanloai', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Hô Hấp', l3Header: 'Phân loại', l4Guidance: '1 - Loại 1 -> 5 - Loại 5', width: 110, getValue: (r) => formatClassificationBHYT(gv(r, 'hohap_phanloai')), setValue: (r, v) => ({ ...r, hohap_phanloai: v }) },

  // Tiêu Hóa (68-71)
  { id: 68, sytCode: 'tieuhoa_chuaphathienbatthuong', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Tiêu Hóa', l3Header: 'Chưa phát hiện bất thường', l4Guidance: '1 - Chưa phát hiện bất thường | 0 - Bất thường', width: 160, getValue: (r) => formatNormalBHYT(gv(r, 'tieuhoa_chuaphathienbatthuong')), setValue: (r, v) => ({ ...r, tieuhoa_chuaphathienbatthuong: v }) },
  { id: 69, sytCode: 'tieuhoa_chandoansobo_icd', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Tiêu Hóa', l3Header: 'Chẩn Đoán Sơ Bộ', l4Guidance: 'Mã ICD', width: 150, getValue: (r) => gv(r, 'tieuhoa_chandoansobo_icd'), setValue: (r, v) => ({ ...r, tieuhoa_chandoansobo_icd: v }) },
  { id: 70, sytCode: 'tieuhoa_chandoanxacdinh_icd', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Tiêu Hóa', l3Header: 'Chẩn Đoán Xác Định', l4Guidance: 'Mã ICD', width: 160, getValue: (r) => gv(r, 'tieuhoa_chandoanxacdinh_icd'), setValue: (r, v) => ({ ...r, tieuhoa_chandoanxacdinh_icd: v }) },
  { id: 71, sytCode: 'tieuhoa_phanloai', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Tiêu Hóa', l3Header: 'Phân loại', l4Guidance: '1 - Loại 1 -> 5 - Loại 5', width: 110, getValue: (r) => formatClassificationBHYT(gv(r, 'tieuhoa_phanloai')), setValue: (r, v) => ({ ...r, tieuhoa_phanloai: v }) },

  // Thận - Tiết Niệu (72-75)
  { id: 72, sytCode: 'than_chuaphathienbatthuong', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Thận - Tiết Niệu', l3Header: 'Chưa phát hiện bất thường', l4Guidance: '1 - Chưa phát hiện bất thường | 0 - Bất thường', width: 160, getValue: (r) => formatNormalBHYT(gv(r, 'than_chuaphathienbatthuong')), setValue: (r, v) => ({ ...r, than_chuaphathienbatthuong: v }) },
  { id: 73, sytCode: 'than_chandoansobo_icd', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Thận - Tiết Niệu', l3Header: 'Chẩn Đoán Sơ Bộ', l4Guidance: 'Mã ICD', width: 150, getValue: (r) => gv(r, 'than_chandoansobo_icd'), setValue: (r, v) => ({ ...r, than_chandoansobo_icd: v }) },
  { id: 74, sytCode: 'than_chandoanxacdinh_icd', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Thận - Tiết Niệu', l3Header: 'Chẩn Đoán Xác Định', l4Guidance: 'Mã ICD', width: 160, getValue: (r) => gv(r, 'than_chandoanxacdinh_icd'), setValue: (r, v) => ({ ...r, than_chandoanxacdinh_icd: v }) },
  { id: 75, sytCode: 'than_phanloai', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Thận - Tiết Niệu', l3Header: 'Phân loại', l4Guidance: '1 - Loại 1 -> 5 - Loại 5', width: 110, getValue: (r) => formatClassificationBHYT(gv(r, 'than_phanloai')), setValue: (r, v) => ({ ...r, than_phanloai: v }) },

  // Nội Tiết (76-79)
  { id: 76, sytCode: 'noitiet_chuaphathienbatthuong', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Nội Tiết', l3Header: 'Chưa phát hiện bất thường', l4Guidance: '1 - Chưa phát hiện bất thường | 0 - Bất thường', width: 160, getValue: (r) => formatNormalBHYT(gv(r, 'noitiet_chuaphathienbatthuong')), setValue: (r, v) => ({ ...r, noitiet_chuaphathienbatthuong: v }) },
  { id: 77, sytCode: 'noitiet_chandoansobo_icd', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Nội Tiết', l3Header: 'Chẩn Đoán Sơ Bộ', l4Guidance: 'Mã ICD', width: 150, getValue: (r) => gv(r, 'noitiet_chandoansobo_icd'), setValue: (r, v) => ({ ...r, noitiet_chandoansobo_icd: v }) },
  { id: 78, sytCode: 'noitiet_chandoanxacdinh_icd', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Nội Tiết', l3Header: 'Chẩn Đoán Xác Định', l4Guidance: 'Mã ICD', width: 160, getValue: (r) => gv(r, 'noitiet_chandoanxacdinh_icd'), setValue: (r, v) => ({ ...r, noitiet_chandoanxacdinh_icd: v }) },
  { id: 79, sytCode: 'noitiet_phanloai', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Nội Tiết', l3Header: 'Phân loại', l4Guidance: '1 - Loại 1 -> 5 - Loại 5', width: 110, getValue: (r) => formatClassificationBHYT(gv(r, 'noitiet_phanloai')), setValue: (r, v) => ({ ...r, noitiet_phanloai: v }) },

  // Cơ Xương Khớp (80-83)
  { id: 80, sytCode: 'coxuongkhop_chuaphathienbatthuong', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Cơ Xương Khớp', l3Header: 'Chưa phát hiện bất thường', l4Guidance: '1 - Chưa phát hiện bất thường | 0 - Bất thường', width: 160, getValue: (r) => formatNormalBHYT(gv(r, 'coxuongkhop_chuaphathienbatthuong')), setValue: (r, v) => ({ ...r, coxuongkhop_chuaphathienbatthuong: v }) },
  { id: 81, sytCode: 'coxuongkhop_chandoansobo_icd', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Cơ Xương Khớp', l3Header: 'Chẩn Đoán Sơ Bộ', l4Guidance: 'Mã ICD', width: 150, getValue: (r) => gv(r, 'coxuongkhop_chandoansobo_icd'), setValue: (r, v) => ({ ...r, coxuongkhop_chandoansobo_icd: v }) },
  { id: 82, sytCode: 'coxuongkhop_chandoanxacdinh_icd', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Cơ Xương Khớp', l3Header: 'Chẩn Đoán Xác Định', l4Guidance: 'Mã ICD', width: 160, getValue: (r) => gv(r, 'coxuongkhop_chandoanxacdinh_icd'), setValue: (r, v) => ({ ...r, coxuongkhop_chandoanxacdinh_icd: v }) },
  { id: 83, sytCode: 'coxuongkhop_phanloai', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Cơ Xương Khớp', l3Header: 'Phân loại', l4Guidance: '1 - Loại 1 -> 5 - Loại 5', width: 110, getValue: (r) => formatClassificationBHYT(gv(r, 'coxuongkhop_phanloai')), setValue: (r, v) => ({ ...r, coxuongkhop_phanloai: v }) },

  // Thần Kinh (84-87)
  { id: 84, sytCode: 'thankinh_chuaphathienbatthuong', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Thần Kinh', l3Header: 'Chưa phát hiện bất thường', l4Guidance: '1 - Chưa phát hiện bất thường | 0 - Bất thường', width: 160, getValue: (r) => formatNormalBHYT(gv(r, 'thankinh_chuaphathienbatthuong')), setValue: (r, v) => ({ ...r, thankinh_chuaphathienbatthuong: v }) },
  { id: 85, sytCode: 'thankinh_chandoansobo_icd', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Thần Kinh', l3Header: 'Chẩn Đoán Sơ Bộ', l4Guidance: 'Mã ICD', width: 150, getValue: (r) => gv(r, 'thankinh_chandoansobo_icd'), setValue: (r, v) => ({ ...r, thankinh_chandoansobo_icd: v }) },
  { id: 86, sytCode: 'thankinh_chandoanxacdinh_icd', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Thần Kinh', l3Header: 'Chẩn Đoán Xác Định', l4Guidance: 'Mã ICD', width: 160, getValue: (r) => gv(r, 'thankinh_chandoanxacdinh_icd'), setValue: (r, v) => ({ ...r, thankinh_chandoanxacdinh_icd: v }) },
  { id: 87, sytCode: 'thankinh_phanloai', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Thần Kinh', l3Header: 'Phân loại', l4Guidance: '1 - Loại 1 -> 5 - Loại 5', width: 110, getValue: (r) => formatClassificationBHYT(gv(r, 'thankinh_phanloai')), setValue: (r, v) => ({ ...r, thankinh_phanloai: v }) },

  // Tâm Thần (88-91)
  { id: 88, sytCode: 'tamthan_chuaphathienbatthuong', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Tâm Thần', l3Header: 'Chưa phát hiện bất thường', l4Guidance: '1 - Chưa phát hiện bất thường | 0 - Bất thường', width: 160, getValue: (r) => formatNormalBHYT(gv(r, 'tamthan_chuaphathienbatthuong')), setValue: (r, v) => ({ ...r, tamthan_chuaphathienbatthuong: v }) },
  { id: 89, sytCode: 'tamthan_chandoansobo_icd', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Tâm Thần', l3Header: 'Chẩn Đoán Sơ Bộ', l4Guidance: 'Mã ICD', width: 150, getValue: (r) => gv(r, 'tamthan_chandoansobo_icd'), setValue: (r, v) => ({ ...r, tamthan_chandoansobo_icd: v }) },
  { id: 90, sytCode: 'tamthan_chandoanxacdinh_icd', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Tâm Thần', l3Header: 'Chẩn Đoán Xác Định', l4Guidance: 'Mã ICD', width: 160, getValue: (r) => gv(r, 'tamthan_chandoanxacdinh_icd'), setValue: (r, v) => ({ ...r, tamthan_chandoanxacdinh_icd: v }) },
  { id: 91, sytCode: 'tamthan_phanloai', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Tâm Thần', l3Header: 'Phân loại', l4Guidance: '1 - Loại 1 -> 5 - Loại 5', width: 110, getValue: (r) => formatClassificationBHYT(gv(r, 'tamthan_phanloai')), setValue: (r, v) => ({ ...r, tamthan_phanloai: v }) },

  // Ngoại Khoa (92-95)
  { id: 92, sytCode: 'ngoaikhoa_chuaphathienbatthuong', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Ngoại Khoa', l3Header: 'Chưa phát hiện bất thường', l4Guidance: '1 - Chưa phát hiện bất thường | 0 - Bất thường', width: 160, getValue: (r) => formatNormalBHYT(gv(r, 'ngoaikhoa_chuaphathienbatthuong')), setValue: (r, v) => ({ ...r, ngoaikhoa_chuaphathienbatthuong: v }) },
  { id: 93, sytCode: 'ngoaikhoa_chandoansobo_icd', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Ngoại Khoa', l3Header: 'Chẩn Đoán Sơ Bộ', l4Guidance: 'Mã ICD', width: 150, getValue: (r) => gv(r, 'ngoaikhoa_chandoansobo_icd'), setValue: (r, v) => ({ ...r, ngoaikhoa_chandoansobo_icd: v }) },
  { id: 94, sytCode: 'ngoaikhoa_chandoanxacdinh_icd', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Ngoại Khoa', l3Header: 'Chẩn Đoán Xác Định', l4Guidance: 'Mã ICD', width: 160, getValue: (r) => gv(r, 'ngoaikhoa_chandoanxacdinh_icd'), setValue: (r, v) => ({ ...r, ngoaikhoa_chandoanxacdinh_icd: v }) },
  { id: 95, sytCode: 'ngoaikhoa_phanloai', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Ngoại Khoa', l3Header: 'Phân loại', l4Guidance: '1 - Loại 1 -> 5 - Loại 5', width: 110, getValue: (r) => formatClassificationBHYT(gv(r, 'ngoaikhoa_phanloai')), setValue: (r, v) => ({ ...r, ngoaikhoa_phanloai: v }) },

  // Da Liễu (96-99)
  { id: 96, sytCode: 'dalieu_chuaphathienbatthuong', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Da Liễu', l3Header: 'Chưa phát hiện bất thường', l4Guidance: '1 - Chưa phát hiện bất thường | 0 - Bất thường', width: 160, getValue: (r) => formatNormalBHYT(gv(r, 'dalieu_chuaphathienbatthuong')), setValue: (r, v) => ({ ...r, dalieu_chuaphathienbatthuong: v }) },
  { id: 97, sytCode: 'dalieu_chandoansobo_icd', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Da Liễu', l3Header: 'Chẩn Đoán Sơ Bộ', l4Guidance: 'Mã ICD', width: 150, getValue: (r) => gv(r, 'dalieu_chandoansobo_icd'), setValue: (r, v) => ({ ...r, dalieu_chandoansobo_icd: v }) },
  { id: 98, sytCode: 'dalieu_chandoanxacdinh_icd', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Da Liễu', l3Header: 'Chẩn Đoán Xác Định', l4Guidance: 'Mã ICD', width: 160, getValue: (r) => gv(r, 'dalieu_chandoanxacdinh_icd'), setValue: (r, v) => ({ ...r, dalieu_chandoanxacdinh_icd: v }) },
  { id: 99, sytCode: 'dalieu_phanloai', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Da Liễu', l3Header: 'Phân loại', l4Guidance: '1 - Loại 1 -> 5 - Loại 5', width: 110, getValue: (r) => formatClassificationBHYT(gv(r, 'dalieu_phanloai')), setValue: (r, v) => ({ ...r, dalieu_phanloai: v }) },

  // Sản Khoa (100-104)
  { id: 100, sytCode: 'sankhoa_tuchoikham', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Sản Khoa', l3Header: 'Từ Chối Khám', l4Guidance: '1 - Từ Chối Khám | 0 - Khám', width: 130, getValue: (r) => formatRefuseBHYT(gv(r, 'sankhoa_tuchoikham')), setValue: (r, v) => ({ ...r, sankhoa_tuchoikham: v }) },
  { id: 101, sytCode: 'sankhoa_chuaphathienbatthuong', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Sản Khoa', l3Header: 'Chưa phát hiện bất thường', l4Guidance: '1 - Chưa phát hiện bất thường | 0 - Bất thường', width: 160, getValue: (r) => formatNormalBHYT(gv(r, 'sankhoa_chuaphathienbatthuong')), setValue: (r, v) => ({ ...r, sankhoa_chuaphathienbatthuong: v }) },
  { id: 102, sytCode: 'sankhoa_chandoansobo_icd', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Sản Khoa', l3Header: 'Chẩn Đoán Sơ Bộ', l4Guidance: 'Mã ICD', width: 150, getValue: (r) => gv(r, 'sankhoa_chandoansobo_icd'), setValue: (r, v) => ({ ...r, sankhoa_chandoansobo_icd: v }) },
  { id: 103, sytCode: 'sankhoa_chandoanxacdinh_icd', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Sản Khoa', l3Header: 'Chẩn Đoán Xác Định', l4Guidance: 'Mã ICD', width: 160, getValue: (r) => gv(r, 'sankhoa_chandoanxacdinh_icd'), setValue: (r, v) => ({ ...r, sankhoa_chandoanxacdinh_icd: v }) },
  { id: 104, sytCode: 'sankhoa_phanloai', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Sản Khoa', l3Header: 'Phân loại', l4Guidance: '1 - Loại 1 -> 5 - Loại 5', width: 110, getValue: (r) => formatClassificationBHYT(gv(r, 'sankhoa_phanloai')), setValue: (r, v) => ({ ...r, sankhoa_phanloai: v }) },

  // Phụ Khoa (105-109)
  { id: 105, sytCode: 'phukhoa_tuchoikham', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Phụ Khoa', l3Header: 'Từ Chối Khám', l4Guidance: '1 - Từ Chối Khám | 0 - Khám', width: 130, getValue: (r) => formatRefuseBHYT(gv(r, 'phukhoa_tuchoikham')), setValue: (r, v) => ({ ...r, phukhoa_tuchoikham: v }) },
  { id: 106, sytCode: 'phukhoa_chuaphathienbatthuong', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Phụ Khoa', l3Header: 'Chưa phát hiện bất thường', l4Guidance: '1 - Chưa phát hiện bất thường | 0 - Bất thường', width: 160, getValue: (r) => formatNormalBHYT(gv(r, 'phukhoa_chuaphathienbatthuong')), setValue: (r, v) => ({ ...r, phukhoa_chuaphathienbatthuong: v }) },
  { id: 107, sytCode: 'phukhoa_chandoansobo_icd', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Phụ Khoa', l3Header: 'Chẩn Đoán Sơ Bộ', l4Guidance: 'Mã ICD', width: 150, getValue: (r) => gv(r, 'phukhoa_chandoansobo_icd'), setValue: (r, v) => ({ ...r, phukhoa_chandoansobo_icd: v }) },
  { id: 108, sytCode: 'phukhoa_chandoanxacdinh_icd', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Phụ Khoa', l3Header: 'Chẩn Đoán Xác Định', l4Guidance: 'Mã ICD', width: 160, getValue: (r) => gv(r, 'phukhoa_chandoanxacdinh_icd'), setValue: (r, v) => ({ ...r, phukhoa_chandoanxacdinh_icd: v }) },
  { id: 109, sytCode: 'phukhoa_phanloai', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Phụ Khoa', l3Header: 'Phân loại', l4Guidance: '1 - Loại 1 -> 5 - Loại 5', width: 110, getValue: (r) => formatClassificationBHYT(gv(r, 'phukhoa_phanloai')), setValue: (r, v) => ({ ...r, phukhoa_phanloai: v }) },

  // Mắt (110-113)
  { id: 110, sytCode: 'mat_chuaphathienbatthuong', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Mắt', l3Header: 'Chưa phát hiện bất thường', l4Guidance: '1 - Chưa phát hiện bất thường | 0 - Bất thường', width: 160, getValue: (r) => formatNormalBHYT(gv(r, 'mat_chuaphathienbatthuong')), setValue: (r, v) => ({ ...r, mat_chuaphathienbatthuong: v }) },
  { id: 111, sytCode: 'mat_chandoansobo_icd', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Mắt', l3Header: 'Chẩn Đoán Sơ Bộ', l4Guidance: 'Mã ICD', width: 150, getValue: (r) => gv(r, 'mat_chandoansobo_icd'), setValue: (r, v) => ({ ...r, mat_chandoansobo_icd: v }) },
  { id: 112, sytCode: 'mat_chandoanxacdinh_icd', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Mắt', l3Header: 'Chẩn Đoán Xác Định', l4Guidance: 'Mã ICD', width: 160, getValue: (r) => gv(r, 'mat_chandoanxacdinh_icd'), setValue: (r, v) => ({ ...r, mat_chandoanxacdinh_icd: v }) },
  { id: 113, sytCode: 'mat_phanloai', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Mắt', l3Header: 'Phân loại', l4Guidance: '1 - Loại 1 -> 5 - Loại 5', width: 110, getValue: (r) => formatClassificationBHYT(gv(r, 'mat_phanloai')), setValue: (r, v) => ({ ...r, mat_phanloai: v }) },

  // Tai Mũi Họng (114-117)
  { id: 114, sytCode: 'tmh_chuaphathienbatthuong', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Tai Mũi Họng', l3Header: 'Chưa phát hiện bất thường', l4Guidance: '1 - Chưa phát hiện bất thường | 0 - Bất thường', width: 160, getValue: (r) => formatNormalBHYT(gv(r, 'tmh_chuaphathienbatthuong')), setValue: (r, v) => ({ ...r, tmh_chuaphathienbatthuong: v }) },
  { id: 115, sytCode: 'tmh_chandoansobo_icd', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Tai Mũi Họng', l3Header: 'Chẩn Đoán Sơ Bộ', l4Guidance: 'Mã ICD', width: 150, getValue: (r) => gv(r, 'tmh_chandoansobo_icd'), setValue: (r, v) => ({ ...r, tmh_chandoansobo_icd: v }) },
  { id: 116, sytCode: 'tmh_chandoanxacdinh_icd', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Tai Mũi Họng', l3Header: 'Chẩn Đoán Xác Định', l4Guidance: 'Mã ICD', width: 160, getValue: (r) => gv(r, 'tmh_chandoanxacdinh_icd'), setValue: (r, v) => ({ ...r, tmh_chandoanxacdinh_icd: v }) },
  { id: 117, sytCode: 'tmh_phanloai', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Tai Mũi Họng', l3Header: 'Phân loại', l4Guidance: '1 - Loại 1 -> 5 - Loại 5', width: 110, getValue: (r) => formatClassificationBHYT(gv(r, 'tmh_phanloai')), setValue: (r, v) => ({ ...r, tmh_phanloai: v }) },

  // Răng Hàm Mặt (118-121)
  { id: 118, sytCode: 'rhm_chuaphathienbatthuong', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Răng Hàm Mặt', l3Header: 'Chưa phát hiện bất thường', l4Guidance: '1 - Chưa phát hiện bất thường | 0 - Bất thường', width: 160, getValue: (r) => formatNormalBHYT(gv(r, 'rhm_chuaphathienbatthuong')), setValue: (r, v) => ({ ...r, rhm_chuaphathienbatthuong: v }) },
  { id: 119, sytCode: 'rhm_chandoansobo_icd', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Răng Hàm Mặt', l3Header: 'Chẩn Đoán Sơ Bộ', l4Guidance: 'Mã ICD', width: 150, getValue: (r) => gv(r, 'rhm_chandoansobo_icd'), setValue: (r, v) => ({ ...r, rhm_chandoansobo_icd: v }) },
  { id: 120, sytCode: 'rhm_chandoanxacdinh_icd', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Răng Hàm Mặt', l3Header: 'Chẩn Đoán Xác Định', l4Guidance: 'Mã ICD', width: 160, getValue: (r) => gv(r, 'rhm_chandoanxacdinh_icd'), setValue: (r, v) => ({ ...r, rhm_chandoanxacdinh_icd: v }) },
  { id: 121, sytCode: 'rhm_phanloai', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Răng Hàm Mặt', l3Header: 'Phân loại', l4Guidance: '1 - Loại 1 -> 5 - Loại 5', width: 110, getValue: (r) => formatClassificationBHYT(gv(r, 'rhm_phanloai')), setValue: (r, v) => ({ ...r, rhm_phanloai: v }) },

  // Khám thị lực (122-127)
  { id: 122, sytCode: 'mat_khongkinh_mp', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Khám thị lực', l3Header: 'Không Kính (MP)', l4Guidance: 'Mắt phải không kính (VD: 10/10)', width: 140, getValue: (r) => gv(r, 'mat_khongkinh_mp'), setValue: (r, v) => ({ ...r, mat_khongkinh_mp: v }) },
  { id: 123, sytCode: 'mat_khongkinh_mt', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Khám thị lực', l3Header: 'Không Kính (MT)', l4Guidance: 'Mắt trái không kính (VD: 10/10)', width: 140, getValue: (r) => gv(r, 'mat_khongkinh_mt'), setValue: (r, v) => ({ ...r, mat_khongkinh_mt: v }) },
  { id: 124, sytCode: 'mat_kinhlo_mp', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Khám thị lực', l3Header: 'Kính Lỗ (MP)', l4Guidance: 'Kính lỗ mắt phải', width: 130, getValue: (r) => gv(r, 'mat_kinhlo_mp'), setValue: (r, v) => ({ ...r, mat_kinhlo_mp: v }) },
  { id: 125, sytCode: 'mat_kinhlo_mt', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Khám thị lực', l3Header: 'Kính Lỗ (MT)', l4Guidance: 'Kính lỗ mắt trái', width: 130, getValue: (r) => gv(r, 'mat_kinhlo_mt'), setValue: (r, v) => ({ ...r, mat_kinhlo_mt: v }) },
  { id: 126, sytCode: 'mat_cokinh_mp', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Khám thị lực', l3Header: 'Có Kính (MP)', l4Guidance: 'Mắt phải có kính', width: 130, getValue: (r) => gv(r, 'mat_cokinh_mp'), setValue: (r, v) => ({ ...r, mat_cokinh_mp: v }) },
  { id: 127, sytCode: 'mat_cokinh_mt', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Khám thị lực', l3Header: 'Không Kính (MT)', l4Guidance: 'Mắt trái có kính', width: 130, getValue: (r) => gv(r, 'mat_cokinh_mt'), setValue: (r, v) => ({ ...r, mat_cokinh_mt: v }) },

  // Khám khúc xạ (128-133)
  { id: 128, sytCode: 'mat_mp_docau', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Khám khúc xạ', l3Header: 'MP(Độ Cầu)', l4Guidance: 'Độ cầu mắt phải', width: 120, getValue: (r) => gv(r, 'mat_mp_docau'), setValue: (r, v) => ({ ...r, mat_mp_docau: v }) },
  { id: 129, sytCode: 'mat_mp_dotru', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Khám khúc xạ', l3Header: 'MP(Độ Trụ)', l4Guidance: 'Độ trụ mắt phải', width: 120, getValue: (r) => gv(r, 'mat_mp_dotru'), setValue: (r, v) => ({ ...r, mat_mp_dotru: v }) },
  { id: 130, sytCode: 'mat_mp_truc', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Khám khúc xạ', l3Header: 'MP(Trục)', l4Guidance: 'Trục mắt phải', width: 110, getValue: (r) => gv(r, 'mat_mp_truc'), setValue: (r, v) => ({ ...r, mat_mp_truc: v }) },
  { id: 131, sytCode: 'mat_mt_docau', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Khám khúc xạ', l3Header: 'MT(Độ Cầu)', l4Guidance: 'Độ cầu mắt trái', width: 120, getValue: (r) => gv(r, 'mat_mt_docau'), setValue: (r, v) => ({ ...r, mat_mt_docau: v }) },
  { id: 132, sytCode: 'mat_mt_dotru', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Khám khúc xạ', l3Header: 'MT(Độ Trụ)', l4Guidance: 'Độ trụ mắt trái', width: 120, getValue: (r) => gv(r, 'mat_mt_dotru'), setValue: (r, v) => ({ ...r, mat_mt_dotru: v }) },
  { id: 133, sytCode: 'mat_mt_truc', l1Group: '4. LÂM SÀNG - CHUYÊN KHOA', l2Subgroup: 'Khám khúc xạ', l3Header: 'MT(Trục)', l4Guidance: 'Trục mắt trái', width: 110, getValue: (r) => gv(r, 'mat_mt_truc'), setValue: (r, v) => ({ ...r, mat_mt_truc: v }) },

  // ==========================================================================
  // NHÓM 5: CẬN LÂM SÀNG ELAB & XÉT NGHIỆM (Cột 134 – 171)
  // ==========================================================================
  { id: 134, sytCode: 'loai_kham', l1Group: '5. CẬN LÂM SÀNG ELAB & XÉT NGHIỆM', l2Subgroup: 'Thông tin khám', l3Header: 'Loại khám', l4Guidance: 'Loại khám cận lâm sàng', width: 140, getValue: (r) => gv(r, 'loai_kham'), setValue: (r, v) => ({ ...r, loai_kham: v }) },
  { id: 135, sytCode: 'so_luong_hc', l1Group: '5. CẬN LÂM SÀNG ELAB & XÉT NGHIỆM', l2Subgroup: 'Huyết học', l3Header: 'Số lượng HC (M/µL)', l4Guidance: 'Đơn vị M/µL', width: 150, getValue: (r) => gv(r, 'so_luong_hc', 'soLuongHC'), setValue: (r, v) => ({ ...r, so_luong_hc: v, soLuongHC: v }) },
  { id: 136, sytCode: 'huyet_sac_to', l1Group: '5. CẬN LÂM SÀNG ELAB & XÉT NGHIỆM', l2Subgroup: 'Huyết học', l3Header: 'Huyết sắc tố (g/dL)', l4Guidance: 'Đơn vị g/dL', width: 150, getValue: (r) => gv(r, 'huyet_sac_to', 'huyetSacTo'), setValue: (r, v) => ({ ...r, huyet_sac_to: v, huyetSacTo: v }) },
  { id: 137, sytCode: 'hematocrit', l1Group: '5. CẬN LÂM SÀNG ELAB & XÉT NGHIỆM', l2Subgroup: 'Huyết học', l3Header: 'Hematocrit (%)', l4Guidance: 'Đơn vị %', width: 130, getValue: (r) => gv(r, 'hematocrit', 'hct'), setValue: (r, v) => ({ ...r, hematocrit: v, hct: v }) },
  { id: 138, sytCode: 'mcv', l1Group: '5. CẬN LÂM SÀNG ELAB & XÉT NGHIỆM', l2Subgroup: 'Huyết học', l3Header: 'MCV (fL)', l4Guidance: 'Đơn vị fL', width: 110, getValue: (r) => gv(r, 'mcv'), setValue: (r, v) => ({ ...r, mcv: v }) },
  { id: 139, sytCode: 'mch', l1Group: '5. CẬN LÂM SÀNG ELAB & XÉT NGHIỆM', l2Subgroup: 'Huyết học', l3Header: 'MCH (pg)', l4Guidance: 'Đơn vị pg', width: 110, getValue: (r) => gv(r, 'mch'), setValue: (r, v) => ({ ...r, mch: v }) },
  { id: 140, sytCode: 'mchc', l1Group: '5. CẬN LÂM SÀNG ELAB & XÉT NGHIỆM', l2Subgroup: 'Huyết học', l3Header: 'MCHC (g/Dl)', l4Guidance: 'Đơn vị g/dL', width: 120, getValue: (r) => gv(r, 'mchc'), setValue: (r, v) => ({ ...r, mchc: v }) },
  { id: 141, sytCode: 'rdw', l1Group: '5. CẬN LÂM SÀNG ELAB & XÉT NGHIỆM', l2Subgroup: 'Huyết học', l3Header: 'RDW (%)', l4Guidance: 'Đơn vị %', width: 110, getValue: (r) => gv(r, 'rdw', 'rdwCv'), setValue: (r, v) => ({ ...r, rdw: v, rdwCv: v }) },
  { id: 142, sytCode: 'so_luong_bach_cau', l1Group: '5. CẬN LÂM SÀNG ELAB & XÉT NGHIỆM', l2Subgroup: 'Bạch cầu', l3Header: 'Số lượng bạch cầu (K/µL)', l4Guidance: 'Đơn vị K/µL', width: 170, getValue: (r) => gv(r, 'so_luong_bach_cau', 'soLuongBachCau'), setValue: (r, v) => ({ ...r, so_luong_bach_cau: v, soLuongBachCau: v }) },
  { id: 143, sytCode: 'bach_cau_trung_tinh', l1Group: '5. CẬN LÂM SÀNG ELAB & XÉT NGHIỆM', l2Subgroup: 'Bạch cầu', l3Header: 'Số lượng bạch cầu trung tính (K/µL)', l4Guidance: 'Đơn vị K/µL', width: 210, getValue: (r) => gv(r, 'bach_cau_trung_tinh', 'neut'), setValue: (r, v) => ({ ...r, bach_cau_trung_tinh: v, neut: v }) },
  { id: 144, sytCode: 'bach_cau_lympho', l1Group: '5. CẬN LÂM SÀNG ELAB & XÉT NGHIỆM', l2Subgroup: 'Bạch cầu', l3Header: 'Số lượng bạch cầu lympho (K/µL)', l4Guidance: 'Đơn vị K/µL', width: 200, getValue: (r) => gv(r, 'bach_cau_lympho', 'lymph'), setValue: (r, v) => ({ ...r, bach_cau_lympho: v, lymph: v }) },
  { id: 145, sytCode: 'bach_cau_don_nhan', l1Group: '5. CẬN LÂM SÀNG ELAB & XÉT NGHIỆM', l2Subgroup: 'Bạch cầu', l3Header: 'Số lượng bạch cầu đơn nhân (K/µL)', l4Guidance: 'Đơn vị K/µL', width: 210, getValue: (r) => gv(r, 'bach_cau_don_nhan', 'mono'), setValue: (r, v) => ({ ...r, bach_cau_don_nhan: v, mono: v }) },
  { id: 146, sytCode: 'bach_cau_ai_toan', l1Group: '5. CẬN LÂM SÀNG ELAB & XÉT NGHIỆM', l2Subgroup: 'Bạch cầu', l3Header: 'Số lượng bạch cầu ái toan (K/µL)', l4Guidance: 'Đơn vị K/µL', width: 200, getValue: (r) => gv(r, 'bach_cau_ai_toan', 'eo'), setValue: (r, v) => ({ ...r, bach_cau_ai_toan: v, eo: v }) },
  { id: 147, sytCode: 'bach_cau_ai_kiem', l1Group: '5. CẬN LÂM SÀNG ELAB & XÉT NGHIỆM', l2Subgroup: 'Bạch cầu', l3Header: 'Số lượng bạch cầu ái kiềm (K/µL)', l4Guidance: 'Đơn vị K/µL', width: 200, getValue: (r) => gv(r, 'bach_cau_ai_kiem', 'baso'), setValue: (r, v) => ({ ...r, bach_cau_ai_kiem: v, baso: v }) },
  { id: 148, sytCode: 'so_luong_tieu_cau', l1Group: '5. CẬN LÂM SÀNG ELAB & XÉT NGHIỆM', l2Subgroup: 'Tiểu cầu', l3Header: 'Số lượng tiểu cầu (K/µL)', l4Guidance: 'Đơn vị K/µL', width: 170, getValue: (r) => gv(r, 'so_luong_tieu_cau', 'soLuongTieuCau'), setValue: (r, v) => ({ ...r, so_luong_tieu_cau: v, soLuongTieuCau: v }) },
  { id: 149, sytCode: 'duong_mau', l1Group: '5. CẬN LÂM SÀNG ELAB & XÉT NGHIỆM', l2Subgroup: 'Sinh hóa máu', l3Header: 'Đường máu (mml/L)', l4Guidance: 'Đơn vị mml/L', width: 150, getValue: (r) => gv(r, 'duong_mau', 'duongMau'), setValue: (r, v) => ({ ...r, duong_mau: v, duongMau: v }) },
  { id: 150, sytCode: 'ure', l1Group: '5. CẬN LÂM SÀNG ELAB & XÉT NGHIỆM', l2Subgroup: 'Sinh hóa máu', l3Header: 'Urê (mml/L)', l4Guidance: 'Đơn vị mml/L', width: 130, getValue: (r) => gv(r, 'ure', 'urea'), setValue: (r, v) => ({ ...r, ure: v, urea: v }) },
  { id: 151, sytCode: 'creatinin', l1Group: '5. CẬN LÂM SÀNG ELAB & XÉT NGHIỆM', l2Subgroup: 'Sinh hóa máu', l3Header: 'Creatinin (umol/L)', l4Guidance: 'Đơn vị umol/L', width: 150, getValue: (r) => gv(r, 'creatinin'), setValue: (r, v) => ({ ...r, creatinin: v }) },
  { id: 152, sytCode: 'asat_got', l1Group: '5. CẬN LÂM SÀNG ELAB & XÉT NGHIỆM', l2Subgroup: 'Men gan', l3Header: 'ASAT(GOT) (U/L)', l4Guidance: 'Đơn vị U/L', width: 140, getValue: (r) => gv(r, 'asat_got', 'asatGOT'), setValue: (r, v) => ({ ...r, asat_got: v, asatGOT: v }) },
  { id: 153, sytCode: 'alat_gpt', l1Group: '5. CẬN LÂM SÀNG ELAB & XÉT NGHIỆM', l2Subgroup: 'Men gan', l3Header: 'ALAT (GPT) (U/L)', l4Guidance: 'Đơn vị U/L', width: 140, getValue: (r) => gv(r, 'alat_gpt', 'alatGPT'), setValue: (r, v) => ({ ...r, alat_gpt: v, alatGPT: v }) },
  { id: 154, sytCode: 'ti_trong', l1Group: '5. CẬN LÂM SÀNG ELAB & XÉT NGHIỆM', l2Subgroup: 'Nước tiểu', l3Header: 'Tỉ trọng', l4Guidance: 'Tỉ trọng nước tiểu', width: 110, getValue: (r) => gv(r, 'ti_trong', 'sgNieu'), setValue: (r, v) => ({ ...r, ti_trong: v, sgNieu: v }) },
  { id: 155, sytCode: 'ph', l1Group: '5. CẬN LÂM SÀNG ELAB & XÉT NGHIỆM', l2Subgroup: 'Nước tiểu', l3Header: 'pH', l4Guidance: 'pH nước tiểu', width: 90, getValue: (r) => gv(r, 'ph', 'phNieu'), setValue: (r, v) => ({ ...r, ph: v, phNieu: v }) },
  { id: 156, sytCode: 'bach_cau_nuoc_tieu', l1Group: '5. CẬN LÂM SÀNG ELAB & XÉT NGHIỆM', l2Subgroup: 'Nước tiểu', l3Header: 'Bạch cầu', l4Guidance: 'Bạch cầu nước tiểu (Leukocytes)', width: 130, getValue: (r) => gv(r, 'bach_cau_nuoc_tieu', 'leukocytes'), setValue: (r, v) => ({ ...r, bach_cau_nuoc_tieu: v, leukocytes: v }) },
  { id: 157, sytCode: 'hong_cau_nuoc_tieu', l1Group: '5. CẬN LÂM SÀNG ELAB & XÉT NGHIỆM', l2Subgroup: 'Nước tiểu', l3Header: 'Hồng cầu (Ery/uL)', l4Guidance: 'Hồng cầu nước tiểu', width: 150, getValue: (r) => gv(r, 'hong_cau_nuoc_tieu', 'erythrocytes'), setValue: (r, v) => ({ ...r, hong_cau_nuoc_tieu: v, erythrocytes: v }) },
  { id: 158, sytCode: 'nitrit', l1Group: '5. CẬN LÂM SÀNG ELAB & XÉT NGHIỆM', l2Subgroup: 'Nước tiểu', l3Header: 'Nitrit (neg/pos)', l4Guidance: 'Âm tính / Dương tính', width: 130, getValue: (r) => gv(r, 'nitrit', 'nitrite'), setValue: (r, v) => ({ ...r, nitrit: v, nitrite: v }) },
  { id: 159, sytCode: 'protein_nuoc_tieu', l1Group: '5. CẬN LÂM SÀNG ELAB & XÉT NGHIỆM', l2Subgroup: 'Nước tiểu', l3Header: 'Protein (mg/dL)', l4Guidance: 'Đơn vị mg/dL', width: 140, getValue: (r) => gv(r, 'protein_nuoc_tieu', 'proteinNieu'), setValue: (r, v) => ({ ...r, protein_nuoc_tieu: v, proteinNieu: v }) },
  { id: 160, sytCode: 'glucose_nuoc_tieu', l1Group: '5. CẬN LÂM SÀNG ELAB & XÉT NGHIỆM', l2Subgroup: 'Nước tiểu', l3Header: 'Glucose (mg/dL)', l4Guidance: 'Đơn vị mg/dL', width: 140, getValue: (r) => gv(r, 'glucose_nuoc_tieu', 'glucoseNieu'), setValue: (r, v) => ({ ...r, glucose_nuoc_tieu: v, glucoseNieu: v }) },
  { id: 161, sytCode: 'the_cetonic', l1Group: '5. CẬN LÂM SÀNG ELAB & XÉT NGHIỆM', l2Subgroup: 'Nước tiểu', l3Header: 'Thể cetonic (mg/dL)', l4Guidance: 'Đơn vị mg/dL', width: 150, getValue: (r) => gv(r, 'the_cetonic', 'ketone'), setValue: (r, v) => ({ ...r, the_cetonic: v, ketone: v }) },
  { id: 162, sytCode: 'bilirubin', l1Group: '5. CẬN LÂM SÀNG ELAB & XÉT NGHIỆM', l2Subgroup: 'Nước tiểu', l3Header: 'Bilirubin (mg/dL)', l4Guidance: 'Đơn vị mg/dL', width: 140, getValue: (r) => gv(r, 'bilirubin'), setValue: (r, v) => ({ ...r, bilirubin: v }) },
  { id: 163, sytCode: 'urobilinogen', l1Group: '5. CẬN LÂM SÀNG ELAB & XÉT NGHIỆM', l2Subgroup: 'Nước tiểu', l3Header: 'Urobilinogen (mg/dL)', l4Guidance: 'Đơn vị mg/dL', width: 150, getValue: (r) => gv(r, 'urobilinogen'), setValue: (r, v) => ({ ...r, urobilinogen: v }) },
  { id: 164, sytCode: 'can_lam_sang_khac', l1Group: '5. CẬN LÂM SÀNG ELAB & XÉT NGHIỆM', l2Subgroup: 'Cận lâm sàng', l3Header: 'Khác (nếu có)', l4Guidance: 'Ghi chú khác', width: 150, getValue: (r) => gv(r, 'can_lam_sang_khac', 'canLamSangKhac'), setValue: (r, v) => ({ ...r, can_lam_sang_khac: v, canLamSangKhac: v }) },
  { id: 165, sytCode: 'kq_xquang', l1Group: '5. CẬN LÂM SÀNG ELAB & XÉT NGHIỆM', l2Subgroup: 'Chẩn đoán hình ảnh', l3Header: 'Kết quả Chẩn đoán hình ảnh (XQuang tim phổi thẳng)', l4Guidance: 'Mô tả kết quả X-Quang', width: 280, getValue: (r) => gv(r, 'kq_xquang', 'kqXQuangTimPhoi'), setValue: (r, v) => ({ ...r, kq_xquang: v, kqXQuangTimPhoi: v }) },
  { id: 166, sytCode: 'can_lam_sang_khac_2', l1Group: '5. CẬN LÂM SÀNG ELAB & XÉT NGHIỆM', l2Subgroup: 'Chẩn đoán hình ảnh', l3Header: 'Cận lâm sàng khác', l4Guidance: 'Cận lâm sàng bổ sung', width: 160, getValue: (r) => gv(r, 'can_lam_sang_khac_2', 'chiTietCanLamSangKhac'), setValue: (r, v) => ({ ...r, can_lam_sang_khac_2: v, chiTietCanLamSangKhac: v }) },
  { id: 167, sytCode: 'ket_qua_chi_tiet', l1Group: '5. CẬN LÂM SÀNG ELAB & XÉT NGHIỆM', l2Subgroup: 'Chẩn đoán hình ảnh', l3Header: 'Nếu có, liệt kê kết quả chi tiết', l4Guidance: 'Mô tả kết quả chi tiết', width: 210, getValue: (r) => gv(r, 'ket_qua_chi_tiet'), setValue: (r, v) => ({ ...r, ket_qua_chi_tiet: v }) },
  { id: 168, sytCode: 'xn_co_tu_cung', l1Group: '5. CẬN LÂM SÀNG ELAB & XÉT NGHIỆM', l2Subgroup: 'Sản phụ khoa', l3Header: 'XN Cổ tử cung', l4Guidance: 'Mô tả kết quả', width: 150, getValue: (r) => gv(r, 'xn_co_tu_cung', 'papSmear'), setValue: (r, v) => ({ ...r, xn_co_tu_cung: v, papSmear: v }) },
  { id: 169, sytCode: 'xn_hpv', l1Group: '5. CẬN LÂM SÀNG ELAB & XÉT NGHIỆM', l2Subgroup: 'Sản phụ khoa', l3Header: 'Xét nghiệm HPV (nếu có)', l4Guidance: 'Mô tả kết quả HPV', width: 180, getValue: (r) => gv(r, 'xn_hpv', 'hpv'), setValue: (r, v) => ({ ...r, xn_hpv: v, hpv: v }) },
  { id: 170, sytCode: 'xquang_nhu', l1Group: '5. CẬN LÂM SÀNG ELAB & XÉT NGHIỆM', l2Subgroup: 'Sản phụ khoa', l3Header: 'X-Quang nhũ (nếu có)', l4Guidance: 'Mô tả kết quả X-Quang vú', width: 180, getValue: (r) => gv(r, 'xquang_nhu', 'sieuAmTuyenVu'), setValue: (r, v) => ({ ...r, xquang_nhu: v, sieuAmTuyenVu: v }) },
  { id: 171, sytCode: 'sieu_am_2_tuyen_vu', l1Group: '5. CẬN LÂM SÀNG ELAB & XÉT NGHIỆM', l2Subgroup: 'Sản phụ khoa', l3Header: 'Siêu âm 02 tuyến vú (nếu có)', l4Guidance: 'Mô tả kết quả Siêu âm vú', width: 200, getValue: (r) => gv(r, 'sieu_am_2_tuyen_vu'), setValue: (r, v) => ({ ...r, sieu_am_2_tuyen_vu: v }) },

  // ==========================================================================
  // NHÓM 6: KẾT LUẬN & ĐỀ NGHỊ (Cột 172 – 173)
  // ==========================================================================
  { id: 172, sytCode: 'de_nghi', l1Group: '6. KẾT LUẬN & ĐỀ NGHỊ', l2Subgroup: 'Đề nghị', l3Header: 'Đề Nghị', l4Guidance: 'Chọn danh mục hoặc nội dung đề nghị', width: 200, getValue: (r) => gv(r, 'de_nghi', 'danhMucDeNghi'), setValue: (r, v) => ({ ...r, de_nghi: v, danhMucDeNghi: v }) },
  { id: 173, sytCode: 'ghi_ro', l1Group: '6. KẾT LUẬN & ĐỀ NGHỊ', l2Subgroup: 'Đề nghị', l3Header: 'Ghi rõ', l4Guidance: 'Chi tiết đề nghị / tư vấn bác sĩ', width: 220, getValue: (r) => gv(r, 'ghi_ro', 'yeuToNguyCoDeNghi'), setValue: (r, v) => ({ ...r, ghi_ro: v, yeuToNguyCoDeNghi: v }) }
];

/**
 * Xuất file Excel đơn sheet "Thông tin hành chính" chuẩn 4 tầng cấu trúc 173 cột
 */
export const exportSYTMultiSheetExcel = (records: HealthCheckupRecord[]) => {
  if (!records || records.length === 0) return false;

  const dataRows = records.map((r, idx) => {
    return SYT_GRID_SPEC.map((col) => {
      if (col.sytCode === 'stt') return String(idx + 1);
      return col.getValue(r);
    });
  });

  // Cấu trúc 4 tầng tiêu chuẩn:
  // Dòng 1: Hướng dẫn / Quy ước nhập liệu
  const row1_guidance = SYT_GRID_SPEC.map(c => c.l4Guidance);
  // Dòng 2: Nhóm / Chuyên khoa
  const row2_l2Subgroup = SYT_GRID_SPEC.map(c => c.l2Subgroup || '');
  // Dòng 3: Tên cột Tiếng Việt (Tiêu đề chính)
  const row3_l3Header = SYT_GRID_SPEC.map(c => c.l3Header);
  // Dòng 4: Mã trường Sở Y Tế (sytCode)
  const row4_sytCodeClean = SYT_GRID_SPEC.map(c => c.sytCode);

  const sheetData = [
    row1_guidance,
    row2_l2Subgroup,
    row3_l3Header,
    row4_sytCodeClean,
    ...dataRows
  ];

  const wb = XLSX.utils.book_new();
  const wsMain = XLSX.utils.aoa_to_sheet(sheetData);

  // Merge cell tự động cho Dòng 2
  const merges: XLSX.Range[] = [];
  let startCol = -1;
  let currentGroup = '';

  row2_l2Subgroup.forEach((groupName, colIdx) => {
    const trimmed = (groupName || '').trim();
    if (trimmed !== '') {
      if (trimmed === currentGroup) {
        // Trùng nhóm tiếp tục
      } else {
        if (startCol !== -1 && (colIdx - 1) > startCol) {
          merges.push({ s: { r: 1, c: startCol }, e: { r: 1, c: colIdx - 1 } });
        }
        startCol = colIdx;
        currentGroup = trimmed;
      }
    } else {
      if (startCol !== -1 && (colIdx - 1) > startCol) {
        merges.push({ s: { r: 1, c: startCol }, e: { r: 1, c: colIdx - 1 } });
      }
      startCol = -1;
      currentGroup = '';
    }
  });
  if (startCol !== -1 && (row2_l2Subgroup.length - 1) > startCol) {
    merges.push({ s: { r: 1, c: startCol }, e: { r: 1, c: row2_l2Subgroup.length - 1 } });
  }

  wsMain['!merges'] = merges;
  wsMain['!cols'] = SYT_GRID_SPEC.map(col => ({ wch: Math.max(col.l3Header.length + 5, 15) }));

  XLSX.utils.book_append_sheet(wb, wsMain, 'Thông tin hành chính');

  const fileName = `KhamSucKhoe_ThongTinHanhChinh_173Cot_TT25_${new Date().toISOString().split('T')[0]}.xlsx`;
  XLSX.writeFile(wb, fileName);
  return true;
};
