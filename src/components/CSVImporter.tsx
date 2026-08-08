/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from 'react';
import { Upload, FileSpreadsheet, Check, AlertCircle, RefreshCw, Layers, CheckSquare, Monitor, ChevronRight, ShoppingCart, Users } from 'lucide-react';
import { Card, Button, Select, Badge } from './UI';
import { useToast } from './Toast';
import { db } from '../lib/firebase';
import { collection, addDoc, getDocs, writeBatch, doc, serverTimestamp } from 'firebase/firestore';
import { DepartmentType, TaskPriority, TaskStatus, AssetStatus, AssetType } from '../types';
import * as XLSX from 'xlsx';
import { normalizeCategory, generateSystemCode } from '../lib/utils';
import { format } from 'date-fns';

interface CSVImporterProps {
  currentUser: any;
  onImportComplete?: () => void;
}

type ImportType = 'departments' | 'assets' | 'tasks' | 'purchasingProposals' | 'purchasingSuppliers' | 'purchasingPOs';

export const CSVImporter: React.FC<CSVImporterProps> = ({ currentUser, onImportComplete }) => {
  const { showToast } = useToast();
  const [importType, setImportType] = useState<ImportType>('departments');
  const [file, setFile] = useState<File | null>(null);
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvRows, setCsvRows] = useState<string[][]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [importProgress, setImportProgress] = useState<string>('');
  const [logMessages, setLogMessages] = useState<string[]>([]);
  const [isSuccess, setIsSuccess] = useState(false);
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Mappings state: stores mapping of DB-field -> CSV-column index (-1 means not mapped)
  const [mappings, setMappings] = useState<Record<string, number>>({});

  const [fileBuffer, setFileBuffer] = useState<ArrayBuffer | null>(null);
  const [fileEncoding, setFileEncoding] = useState<string>('utf-8');

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Definition of fields required/optional for each import type
  const fieldDefinitions: Record<ImportType, { key: string; label: string; required: boolean; helper: string; guessKeywords: string[] }[]> = {
    departments: [
      { key: 'zone', label: 'Khu vực (Building / Block)', required: true, helper: 'Ví dụ: Khu A, Block B, Khu điều trị', guessKeywords: ['khu', 'block', 'building', 'tòa', 'toa nhas'] },
      { key: 'floor', label: 'Tầng lầu (Floor)', required: true, helper: 'Ví dụ: Tầng 1, Lầu 2, Tầng trệt', guessKeywords: ['tầng', 'tang', 'lầu', 'lau', 'floor'] },
      { key: 'unit', label: 'Tên Khoa/Phòng (Department Name)', required: true, helper: 'Ví dụ: Khoa Cấp Cứu, Phòng Hành Chính', guessKeywords: ['khoa', 'phòng', 'phong', 'unit', 'department', 'tên khoa'] },
      { key: 'description', label: 'Mô tả khoa phòng (Description)', required: false, helper: 'Ghi chú thêm về khoa phòng', guessKeywords: ['mô tả', 'mo ta', 'description', 'ghi chú', 'notes'] }
    ],
    assets: [
      { key: 'categoryName', label: 'Tên Loại sản phẩm (Category)', required: true, helper: 'Ví dụ: Laptops, Máy in, APC UPS, PC', guessKeywords: ['loại', 'loai', 'nhóm', 'category', 'phân loại'] },
      { key: 'assetName', label: 'Tên Sản phẩm / Thiết bị (Asset Name)', required: true, helper: 'Ví dụ: HP ProBook 450 G8, Dell Optiplex', guessKeywords: ['tên sản phẩm', 'tên thiết bị', 'asset', 'name', 'sản phẩm', 'thiết bị'] },
      { key: 'serialNumber', label: 'Số Sê-ri / Serial Number', required: true, helper: 'Số serial dán trên thiết bị', guessKeywords: ['serial', 'sê ri', 'sê-ri', 'sn', 's/n', 'mã máy'] },
      { key: 'status', label: 'Trạng thái (Status)', required: false, helper: 'Ví dụ: Sẵn sàng (available), Đang sử dụng (in-use), Hỏng (broken), Bảo trì (maintenance)', guessKeywords: ['trạng thái', 'status', 'tình trạng'] },
      { key: 'departmentName', label: 'Khoa phòng quản lý', required: false, helper: 'Tên khoa phòng đang quản lý thiết bị này', guessKeywords: ['khoa', 'phòng', 'phong', 'department', 'own', 'sở hữu'] },
      { key: 'quantity', label: 'Số lượng mua (Quantity)', required: false, helper: 'Số lượng ban đầu', guessKeywords: ['số lượng', 'so luong', 'qty', 'quantity'] },
      { key: 'notes', label: 'Ghi chú tài sản (Notes)', required: false, helper: 'Mô tả thêm hiện trạng', guessKeywords: ['ghi chú', 'ghichu', 'note', 'notes', 'mô tả'] }
    ],
    tasks: [
      { key: 'title', label: 'Tiêu đề sự vụ (Title)', required: true, helper: 'Mô tả tóm tắt sự cố (ví dụ: Hỏng máy in khoa Ngoại)', guessKeywords: ['tiêu đề', 'tieu de', 'title', 'sự cố', 'su co'] },
      { key: 'description', label: 'Nội dung chi tiết lỗi (Description)', required: true, helper: 'Mô tả chi tiết tình trạng hư hỏng', guessKeywords: ['mô tả', 'nội dung', 'chi tiết', 'description', 'details'] },
      { key: 'priority', label: 'Mức độ ưu tiên (Priority)', required: false, helper: 'Giá trị text: Cao (high), Thường (medium), Thấp (low)', guessKeywords: ['ưu tiên', 'uu tien', 'priority', 'mức độ'] },
      { key: 'status', label: 'Trạng thái sự vụ (Status)', required: false, helper: 'Giá trị text: Chưa xử lý (todo), Đang xử lý (doing), Đã hoàn thành (completed)', guessKeywords: ['trạng thái', 'status', 'tiến độ'] },
      { key: 'requesterName', label: 'Tên người báo hỏng / Yêu cầu', required: false, helper: 'Ví dụ: Điều dưỡng An', guessKeywords: ['người yêu cầu', 'requester', 'người báo', 'người gửi'] },
      { key: 'requesterPhone', label: 'SĐT liên hệ', required: false, helper: 'Số điện thoại khi cần liên lạc gấp', guessKeywords: ['sđt', 'điện thoại', 'phone', 'tel', 'sdt'] },
      { key: 'departmentName', label: 'Khoa phòng bị sự cố', required: false, helper: 'Tên khoa phòng xảy ra sự cố', guessKeywords: ['khoa', 'phòng', 'phong', 'department', 'nơi xảy ra'] },
      { key: 'category', label: 'Phân loại công việc', required: false, helper: 'Ví dụ: Phần cứng, Phần mềm, Nghiệp vụ', guessKeywords: ['loại', 'danh mục', 'category', 'phần cứng', 'phần mềm'] }
    ],
    purchasingProposals: [
      { key: 'code', label: 'Mã Phiếu yêu cầu (PR Code)', required: false, helper: 'Ví dụ: PR/D12-26-5421 (Sẽ tự tạo nếu trống)', guessKeywords: ['mã pr', 'pr code', 'mã số', 'code'] },
      { key: 'title', label: 'Tiêu đề đề xuất PR (Title)', required: true, helper: 'Mô tả chi tiết hạng mục mua sắm', guessKeywords: ['tiêu đề', 'tên phiếu', 'tên yêu cầu', 'title', 'yêu cầu', 'nội dung'] },
      { key: 'departmentName', label: 'Tên Khoa/Phòng đề xuất (Department)', required: true, helper: 'Tên khoa phòng yêu cầu mua sắm (Khớp với sơ đồ bệnh viện)', guessKeywords: ['khoa phòng', 'bộ phận', 'phòng ban', 'khoa', 'phòng', 'department'] },
      { key: 'proposerName', label: 'Họ tên người đề xuất', required: true, helper: 'Ví dụ: Bác sỹ Nguyễn Hoàng', guessKeywords: ['người đề xuất', 'người yêu cầu', 'nhân viên', 'proposer', 'creater', 'họ tên'] },
      { key: 'category', label: 'Phân loại mua sắm', required: true, helper: 'Giá trị gồm: medical_supplies, medicine, chemical, office_supplies, technology_devices, other', guessKeywords: ['phân loại', 'nhóm', 'loại', 'category'] },
      { key: 'estimatedCost', label: 'Ước tính kinh phí (VND)', required: true, helper: 'Ví dụ: 45000000', guessKeywords: ['kinh phí', 'tổng tiền', 'chi phí', 'giá trị', 'estimatedcost', 'amount', 'cost'] },
      { key: 'supplierName', label: 'Nhà cung cấp dự kiến', required: false, helper: 'Ví dụ: CÔNG TY TNHH THIẾT BỊ TOÀN TÂM', guessKeywords: ['nhà cung cấp', 'nhà thầu', 'supplier', 'vendor'] },
      { key: 'status', label: 'Trạng thái đề xuất', required: false, helper: 'Giá trị: pending_dept, pending_purchasing, pending_director, approved, completed', guessKeywords: ['trạng thái', 'status', 'tiến độ'] },
      { key: 'date', label: 'Ngày đề xuất', required: false, helper: 'Ví dụ: 15/06/2026', guessKeywords: ['ngày', 'date', 'ngày lập'] }
    ],
    purchasingSuppliers: [
      { key: 'name', label: 'Tên Nhà Cung Cấp đối tác (Công ty)', required: true, helper: 'Ví dụ: CÔNG TY TNHH THIẾT BỊ TOÀN TÂM', guessKeywords: ['tên nhà cung cấp', 'tên công ty', 'tên đối tác', 'nhà cung cấp', 'supplier', 'name', 'vendor'] },
      { key: 'shortName', label: 'Viết tắt tên CT', required: false, helper: 'Ví dụ: TD Medical', guessKeywords: ['viết tắt tên ct', 'viết tắt', 'tên viết tắt', 'shortname'] },
      { key: 'taxCode', label: 'Mã số thuế', required: true, helper: 'Mã số thuế doanh nghiệp (10 hoặc 13 chữ số)', guessKeywords: ['mã số thuế', 'mst', 'tax', 'taxcode'] },
      { key: 'group', label: 'Nhóm hàng', required: false, helper: 'Ví dụ: Thuốc, BIOMED, HC, HCXN, VTYT, M&E, DV thuê ngoài, Hành chánh', guessKeywords: ['nhóm hàng', 'nhóm vật tư', 'nhóm', 'group', 'lĩnh vực'] },
      { key: 'serviceProvided', label: 'Dịch vụ cung cấp', required: false, helper: 'Mô tả dịch vụ / hàng hóa cung cấp', guessKeywords: ['dịch vụ cung cấp', 'dịch vụ', 'hàng hóa', 'service'] },
      { key: 'address', label: 'Địa chỉ trụ sở', required: false, helper: 'Ví dụ: Quận 10, TP.HCM', guessKeywords: ['địa chỉ', 'address'] },
      { key: 'phone', label: 'SĐT liên lạc (Công ty)', required: false, helper: 'SĐT chung của công ty', guessKeywords: ['đt', 'điện thoại', 'phone', 'tel'] },
      { key: 'email', label: 'Thư điện tử Email (Công ty)', required: false, helper: 'Email chung của công ty', guessKeywords: ['email', 'thư điện tử', 'mail'] },
      { key: 'website', label: 'Website', required: false, helper: 'Website công ty', guessKeywords: ['website', 'web', 'trang web'] },
      { key: 'fax', label: 'Fax', required: false, helper: 'Số Fax', guessKeywords: ['fax'] },
      
      { key: 'representative', label: 'Đại diện bởi', required: false, helper: 'Người đại diện pháp luật', guessKeywords: ['đại diện bởi', 'đại diện', 'người đại diện'] },
      { key: 'position', label: 'Chức vụ', required: false, helper: 'Chức vụ người đại diện', guessKeywords: ['chức vụ', 'vị trí', 'position'] },
      { key: 'authorizationLetter', label: 'Giấy ủy quyền', required: false, helper: 'Thông tin giấy ủy quyền', guessKeywords: ['giấy ủy quyền', 'ủy quyền', 'authorization'] },
      
      { key: 'beneficiaryName', label: 'Tên người thụ hưởng', required: false, helper: 'Tên thụ hưởng khi chuyển khoản', guessKeywords: ['tên người thụ hưởng', 'người thụ hưởng', 'thụ hưởng'] },
      { key: 'bankAccount', label: 'Số tài khoản ngân hàng', required: false, helper: 'Số tài khoản chuyển khoản', guessKeywords: ['số tài khoản', 'stk', 'tài khoản'] },
      { key: 'bankName', label: 'Ngân hàng', required: false, helper: 'Tên ngân hàng đầy đủ', guessKeywords: ['ngân hàng', 'nh'] },
      { key: 'bankAbbreviation', label: 'Viết tắt tên ngân hàng', required: false, helper: 'Ví dụ: Techcombank, VCB', guessKeywords: ['viết tắt nh', 'viết tắt ngân hàng', 'ngân hàng viết tắt'] },
      { key: 'bankBranch', label: 'Chi nhánh ngân hàng', required: false, helper: 'Ví dụ: Chợ Lớn', guessKeywords: ['chi nhánh', 'chi nhánh nh'] },
      { key: 'pgd', label: 'Phòng giao dịch PGD', required: false, helper: 'Phòng giao dịch', guessKeywords: ['pgd', 'phòng giao dịch'] },
      { key: 'city', label: 'Tỉnh/Thành Phố', required: false, helper: 'Tỉnh thành ngân hàng hoặc trụ sở', guessKeywords: ['tỉnh/thành phố', 'tỉnh', 'thành phố', 'tỉnh thành'] },
      
      { key: 'contactName', label: 'Người liên hệ trực tiếp', required: false, helper: 'Ví dụ: Chị Hà Anh, Anh Vũ', guessKeywords: ['người liên hệ', 'contact', 'người liên hệ trực tiếp'] },
      { key: 'contactPhone', label: 'Số liên hệ trực tiếp', required: false, helper: 'Số điện thoại cá nhân liên hệ', guessKeywords: ['số liên hệ', 'sđt liên hệ', 'điện thoại liên hệ'] },
      { key: 'orderEmail', label: 'Email đặt hàng (Email order)', required: false, helper: 'Email gửi đơn hàng PO', guessKeywords: ['email order', 'email đặt hàng', 'order email'] },
      { key: 'notes', label: 'Ghi chú', required: false, helper: 'Ghi chú thêm', guessKeywords: ['ghi chú', 'notes', 'mô tả thêm'] },
      { key: 'rating', label: 'Điểm đánh giá tín nhiệm (1-5)', required: false, helper: 'Nhập số từ 1 đến 5', guessKeywords: ['đánh giá', 'điểm', 'rating', 'sao'] }
    ],
    purchasingPOs: [
      { key: 'poCode', label: 'Mã số đơn hàng PO (PO Code)', required: true, helper: 'Ví dụ: PO/D12-26-8973 (Phân biệt trùng lặp)', guessKeywords: ['mã po', 'mã đơn hàng po', 'số po', 'pocode', 'po code', 'mã số po', 'đơn hàng po'] },
      { key: 'prCode', label: 'Mã đề xuất PR liên kết', required: false, helper: 'Ví dụ: PR/D12-26-4022', guessKeywords: ['mã pr', 'prcode', 'pr code', 'mã số pr'] },
      { key: 'supplierName', label: 'Tên Nhà cung cấp chính thức', required: true, helper: 'Tên công ty đối tác', guessKeywords: ['nhà cung cấp', 'nha cung cap', 'supplier', 'ncc', 'đối tác'] },
      { key: 'totalAmount', label: 'Tổng giá trị đơn hàng (VND)', required: true, helper: 'Ví dụ: 120000000', guessKeywords: ['tổng giá trị', 'tổng tiền', 'trị giá', 'kinh phí', 'tổng kinh phí', 'total amount', 'amount', 'giá trị'] },
      { key: 'category', label: 'Phân loại danh mục', required: false, helper: 'Giá trị: medical_supplies, office_supplies, technology_devices, other', guessKeywords: ['danh mục', 'phân loại', 'category', 'loại po'] },
      { key: 'departmentName', label: 'Bộ phận nhận bàn giao', required: false, helper: 'Khoa phòng tiếp nhận (Ví dụ: Khoa Cấp Cứu)', guessKeywords: ['bộ phận', 'phòng ban', 'khoa phòng', 'department', 'khoa'] },
      { key: 'issuedDate', label: 'Ngày ban hành PO', required: false, helper: 'Ví dụ: 12/06/2026', guessKeywords: ['ngày ban hành', 'ngày lập po', 'ngày po', 'issued date', 'date'] },
      { key: 'deliveryStatus', label: 'Tiến độ giao nhận', required: false, helper: 'Giá trị: pending, delivering, delivered', guessKeywords: ['giao nhận', 'delivery', 'trạng thái giao', 'tiến độ giao'] },
      { key: 'paymentStatus', label: 'Tiến độ thanh toán', required: false, helper: 'Giá trị: unpaid, partially_paid, paid', guessKeywords: ['thanh toán', 'payment', 'trạng thái thanh toán', 'tiến độ thanh toán'] },
      { key: 'group', label: 'Nhóm hàng', required: false, helper: 'Nhóm hàng hóa dịch vụ', guessKeywords: ['nhóm hàng', 'nhom hang', 'group'] },
      { key: 'detailGroup', label: 'Chi tiết nhóm hàng', required: false, helper: 'Phân loại chi tiết hàng hóa', guessKeywords: ['chi tiết nhóm hàng', 'detail group'] },
      { key: 'proposalDate', label: 'Ngày đề xuất', required: false, helper: 'Ví dụ: 10/06/2026', guessKeywords: ['ngày đề xuất', 'proposal date'] },
      { key: 'proposalMonth', label: 'Tháng đề xuất', required: false, helper: 'Ví dụ: 06/2026', guessKeywords: ['tháng đề xuất', 'proposal month'] },
      { key: 'receivedDate', label: 'Ngày nhận đề xuất', required: false, helper: 'Ví dụ: 11/06/2026', guessKeywords: ['ngày nhận đề xuất', 'received date'] },
      { key: 'proposerName', label: 'Họ tên người đề xuất', required: false, helper: 'Ví dụ: Nguyễn Văn A', guessKeywords: ['người đề xuất', 'proposer name', 'proposer'] },
      { key: 'approverName', label: 'Tên người duyệt đề xuất', required: false, helper: 'Ví dụ: Lê Văn B', guessKeywords: ['người duyệt', 'approver name', 'approver'] },
      { key: 'neededDate', label: 'Ngày cần hàng', required: false, helper: 'Ví dụ: 20/06/2026', guessKeywords: ['ngày cần hàng', 'needed date'] },
      { key: 'poDate', label: 'Ngày đặt hàng chính thức', required: false, helper: 'Ví dụ: 15/06/2026', guessKeywords: ['ngày đặt hàng', 'po date'] },
      { key: 'reason', label: 'Lý do mua hàng', required: false, helper: 'Mục đích trang bị', guessKeywords: ['lý do', 'lý do mua hàng', 'reason', 'mục đích'] },
      { key: 'prItemNo', label: 'Số dòng PR', required: false, helper: 'Số thứ tự dòng trong PR', guessKeywords: ['pr item', 'pritem'] },
      { key: 'poItemNo', label: 'Số dòng PO', required: false, helper: 'Số thứ tự dòng trong PO', guessKeywords: ['po item', 'poitem'] },
      { key: 'itemNamePr', label: 'Tên hàng hóa theo PR', required: false, helper: 'Tên hàng trong đề xuất PR', guessKeywords: ['tên hàng pr', 'item name pr', 'tên pr'] },
      { key: 'itemNameInvoice', label: 'Tên hàng hóa theo hóa đơn', required: false, helper: 'Tên hàng ghi nhận trên Hóa đơn', guessKeywords: ['tên hàng hóa đơn', 'tên hóa đơn', 'item name invoice'] },
      { key: 'unit', label: 'Đơn vị tính', required: false, helper: 'Ví dụ: Bộ, Chiếc, Máy', guessKeywords: ['đơn vị tính', 'dvt', 'unit'] },
      { key: 'quantity', label: 'Số lượng đặt mua', required: false, helper: 'Ví dụ: 5', guessKeywords: ['số lượng', 'so luong', 'qty', 'quantity'] },
      { key: 'unitPrice', label: 'Đơn giá chưa VAT', required: false, helper: 'Đơn giá chưa thuế', guessKeywords: ['đơn giá', 'don gia', 'unit price', 'unitprice'] },
      { key: 'subtotal', label: 'Thành tiền chưa VAT', required: false, helper: 'Bằng Số lượng x Đơn giá', guessKeywords: ['thành tiền', 'thanh tien', 'subtotal'] },
      { key: 'vatRate', label: 'Thuế suất VAT', required: false, helper: 'Ví dụ: 5% hoặc 10%', guessKeywords: ['thuế suất', 'thuế vat', 'vat rate', 'vatrate'] },
      { key: 'vatAmount', label: 'Tiền thuế VAT', required: false, helper: 'Tổng tiền thuế', guessKeywords: ['tiền thuế', 'tiền vat', 'vat amount'] },
      { key: 'invoiceNo', label: 'Số hóa đơn đỏ', required: false, helper: 'Ký hiệu số hóa đơn tài chính', guessKeywords: ['số hóa đơn', 'số hoá đơn', 'invoice no', 'invoice number'] },
      { key: 'invoiceDate', label: 'Ngày xuất hóa đơn', required: false, helper: 'Ví dụ: 18/06/2026', guessKeywords: ['ngày hóa đơn', 'ngày xuất hóa đơn', 'invoice date'] },
      { key: 'spec', label: 'Quy cách / Thông số kỹ thuật', required: false, helper: 'Thông tin cấu hình thiết bị', guessKeywords: ['quy cách', 'thông số kỹ thuật', 'spec', 'specification'] },
      { key: 'expiryDate', label: 'Hạn sử dụng sản phẩm', required: false, helper: 'Ví dụ: 30/12/2028', guessKeywords: ['hạn sử dụng', 'hsd', 'expiry date', 'expiry'] },
      { key: 'manufacturer', label: 'Hãng sản xuất', required: false, helper: 'Hãng sản xuất thiết bị/vật tư', guessKeywords: ['hãng sản xuất', 'hãng', 'manufacturer'] },
      { key: 'country', label: 'Nước sản xuất', required: false, helper: 'Ví dụ: USA, Germany, Vietnam', guessKeywords: ['nước sản xuất', 'nước', 'country'] },
      { key: 'tenderWinner', label: 'Đơn vị trúng thầu', required: false, helper: 'Nhà thầu trúng thầu', guessKeywords: ['đơn vị trúng thầu', 'nhà thầu trúng thầu', 'tender winner'] },
      { key: 'tenderDecisionNo', label: 'Số quyết định trúng thầu', required: false, helper: 'Số QĐ phê duyệt kết quả thầu', guessKeywords: ['số quyết định trúng thầu', 'quyết định trúng thầu', 'tender decision no'] },
      { key: 'tenderValidity', label: 'Thời hạn hiệu lực thầu', required: false, helper: 'Hiệu lực kết quả thầu', guessKeywords: ['hiệu lực thầu', 'tender validity'] },
      { key: 'licenseNo', label: 'Số ĐKKD / Giấy phép lưu hành', required: false, helper: 'Số giấy phép lưu hành sản phẩm y tế', guessKeywords: ['số dkkd', 'giấy phép lưu hành', 'license no'] },
      { key: 'insuranceNo', label: 'Số Giấy chứng nhận bảo hiểm', required: false, helper: 'Số Hợp đồng/Giấy bảo hiểm (cho xe cộ)', guessKeywords: ['số bảo hiểm', 'giấy chứng nhận bảo hiểm', 'insurance no'] },
      { key: 'issueDate', label: 'Ngày cấp bảo hiểm', required: false, helper: 'Ngày ban hành BH', guessKeywords: ['ngày cấp bảo hiểm', 'issue date'] },
      { key: 'tgbhCode', label: 'Mã TGBH', required: false, helper: 'Mã thời gian bảo hành / TGBH', guessKeywords: ['mã tgbh', 'tgbh'] },
      { key: 'licensePlate', label: 'Biển kiểm soát xe', required: false, helper: 'Biển số đăng ký xe', guessKeywords: ['biển kiểm soát', 'biển số xe', 'license plate', 'biển số'] },
      { key: 'vehicleType', label: 'Nhóm / Loại xe', required: false, helper: 'Ví dụ: Xe cứu thương, Xe tải chuyên dụng', guessKeywords: ['loại xe', 'nhóm xe', 'vehicle type'] },
      { key: 'vehicleModel', label: 'Mẫu xe (Model)', required: false, helper: 'Ví dụ: Ford Transit, Toyota', guessKeywords: ['mẫu xe', 'đời xe', 'vehicle model'] },
      { key: 'chassisNo', label: 'Số khung xe', required: false, helper: 'Số khung gầm xe', guessKeywords: ['số khung', 'chassis no'] },
      { key: 'engineNo', label: 'Số máy xe', required: false, helper: 'Số động cơ xe', guessKeywords: ['số máy', 'engine no'] },
      { key: 'vehicleCapacity', label: 'Số chỗ ngồi / Tải trọng', required: false, helper: 'Ví dụ: 9 chỗ hoặc 1.5 tấn', guessKeywords: ['số chỗ', 'tải trọng', 'vehicle capacity'] },
      { key: 'vehicleValue', label: 'Giá trị xe thị trường', required: false, helper: 'Giá trị phương tiện', guessKeywords: ['giá trị xe', 'vehicle value'] },
      { key: 'gtx', label: 'Mã GTX', required: false, helper: 'Mã hóa gtx', guessKeywords: ['mã gtx', 'gtx'] },
      { key: 'equipmentModel', label: 'Model / Nhãn hiệu thiết bị', required: false, helper: 'Model máy móc thiết bị CNTT/Y tế', guessKeywords: ['model thiết bị', 'equipment model', 'nhãn hiệu thiết bị'] },
      { key: 'equipmentManufacturer', label: 'Hãng sản xuất thiết bị', required: false, helper: 'Nhà sản xuất thiết bị y tế/cntt', guessKeywords: ['hãng sản xuất thiết bị', 'equipment manufacturer'] },
      { key: 'equipmentCountry', label: 'Nước sản xuất thiết bị', required: false, helper: 'Nước xuất xứ thiết bị', guessKeywords: ['nước sản xuất thiết bị', 'equipment country'] },
      { key: 'equipmentYear', label: 'Năm sản xuất thiết bị', required: false, helper: 'Ví dụ: 2025', guessKeywords: ['năm sản xuất thiết bị', 'equipment year'] },
      { key: 'serialNo', label: 'Số S/N (Serial No) thiết bị', required: false, helper: 'Số Serial dán trên thiết bị', guessKeywords: ['số s/n', 'serial no', 'serialno', 'serial'] },
      { key: 'installationDate', label: 'Ngày lắp đặt', required: false, helper: 'Ví dụ: 22/06/2026', guessKeywords: ['ngày lắp đặt', 'installation date'] },
      { key: 'acceptanceDate', label: 'Ngày nghiệm thu bàn giao', required: false, helper: 'Ngày ký BB nghiệm thu', guessKeywords: ['ngày nghiệm thu', 'acceptance date'] },
      { key: 'warrantyPeriod', label: 'Thời gian bảo hành (Tháng)', required: false, helper: 'Ví dụ: 12 hoặc 24', guessKeywords: ['thời gian bảo hành', 'hạn bảo hành', 'warranty period'] },
      { key: 'warrantyExpiryDate', label: 'Ngày hết hạn bảo hành', required: false, helper: 'Ví dụ: 22/06/2028', guessKeywords: ['ngày hết bảo hành', 'warranty expiry'] },
      { key: 'maintenanceFrequency', label: 'Tần suất bảo trì định kỳ', required: false, helper: 'Ví dụ: 6 tháng / lần', guessKeywords: ['tần suất bảo dưỡng', 'maintenance frequency'] },
      { key: 'installationLocation', label: 'Vị trí lắp đặt chi tiết', required: false, helper: 'Ví dụ: Phòng mổ số 3', guessKeywords: ['vị trí lắp đặt', 'phòng lắp đặt', 'installation location'] },
      { key: 'contractTerm', label: 'Thời hạn hợp đồng (Tháng)', required: false, helper: 'Hiệu lực thực hiện hợp đồng', guessKeywords: ['thời hạn hợp đồng', 'contract term'] },
      { key: 'paymentTerm', label: 'Thời hạn thanh toán (Tháng)', required: false, helper: 'Hạn cuối chuyển tiền', guessKeywords: ['thời hạn thanh toán', 'payment term'] },
      { key: 'paymentConditions', label: 'Chi tiết điều kiện thanh toán', required: false, helper: 'Tạm ứng, thanh toán theo đợt...', guessKeywords: ['điều kiện thanh toán', 'payment conditions'] },
      { key: 'paymentMethod', label: 'Phương thức thanh toán', required: false, helper: 'Ví dụ: Chuyển khoản, Tiền mặt', guessKeywords: ['phương thức thanh toán', 'payment method'] },
      { key: 'attachedDocs', label: 'Chứng từ bàn giao đính kèm', required: false, helper: 'Hóa đơn, CO/CQ, Tờ khai hải quan...', guessKeywords: ['chứng từ bàn giao', 'attached docs'] },
      { key: 'procurementProgress', label: 'Tiến độ mua sắm thực tế', required: false, helper: 'Ví dụ: Đã ký hợp đồng, Đã nhập kho', guessKeywords: ['tiến độ mua sắm', 'procurement progress'] },
      { key: 'orderDate', label: 'Ngày đặt hàng chính thức', required: false, helper: 'Ngày chốt đặt hàng', guessKeywords: ['ngày đặt hàng', 'order date'] },
      { key: 'expectedCompletionDate', label: 'Ngày giao hàng dự kiến', required: false, helper: 'Ví dụ: 25/06/2026', guessKeywords: ['giao hàng dự kiến', 'expected completion date'] },
      { key: 'deliveryDate', label: 'Ngày giao hàng thực tế', required: false, helper: 'Ngày bàn giao thực tế', guessKeywords: ['giao hàng thực tế', 'delivery date'] },
      { key: 'notes', label: 'Ghi chú đơn hàng PO', required: false, helper: 'Các lưu ý thêm khác', guessKeywords: ['ghi chú', 'notes'] }
    ]
  };

  // Helper function to robustly parse CSV including quotes and separators
  const parseCSVText = (text: string): string[][] => {
    const lines = text.split(/\r?\n/);
    const result: string[][] = [];
    
    // Choose separator: comma (,) or semicolon (;)
    let separator = ',';
    if (lines.length > 0) {
      const firstLine = lines[0];
      const commas = (firstLine.match(/,/g) || []).length;
      const semicolons = (firstLine.match(/;/g) || []).length;
      const tabs = (firstLine.match(/\t/g) || []).length;
      
      if (semicolons > commas && semicolons > tabs) {
        separator = ';';
      } else if (tabs > commas && tabs > semicolons) {
        separator = '\t';
      }
    }

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      
      const currentLine = [];
      let inQuotes = false;
      let start = 0;
      
      for (let j = 0; j < line.length; j++) {
        const char = line[j];
        if (char === '"') {
          inQuotes = !inQuotes;
        } else if (char === separator && !inQuotes) {
          let val = line.substring(start, j).trim();
          // Remove wrapping double quotes
          if (val.startsWith('"') && val.endsWith('"')) {
            val = val.substring(1, val.length - 1);
          }
          currentLine.push(val.replace(/""/g, '"'));
          start = j + 1;
        }
      }
      
      let finalVal = line.substring(start).trim();
      if (finalVal.startsWith('"') && finalVal.endsWith('"')) {
        finalVal = finalVal.substring(1, finalVal.length - 1);
      }
      currentLine.push(finalVal.replace(/""/g, '"'));
      result.push(currentLine);
    }
    return result;
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      processFile(selectedFile, fileEncoding);
    }
  };

  const decodeAndParseBuffer = (buffer: ArrayBuffer, encoding: string) => {
    try {
      const decoder = new TextDecoder(encoding);
      let text = decoder.decode(buffer);
      
      // Remove BOM if present (especially in UTF-8 BOM files from Excel)
      if (encoding === 'utf-8' && text.charCodeAt(0) === 0xFEFF) {
        text = text.substring(1);
      }

      const allRows = parseCSVText(text);
      
      if (allRows.length < 2) {
        showToast('Tệp dữ liệu trống hoặc không chứa dòng dữ liệu khả dụng', 'error');
        return;
      }

      const headers = allRows[0];
      const dataRows = allRows.slice(1);
      
      setCsvHeaders(headers);
      setCsvRows(dataRows);
      
      // Auto-detect columns mapping
      const initialMappings: Record<string, number> = {};
      const fields = fieldDefinitions[importType];
      
      fields.forEach(f => {
        let matchedIdx = -1;
        // Strategy 1: Exact match
        matchedIdx = headers.findIndex(h => h.toLowerCase().trim() === f.label.toLowerCase().trim() || h.toLowerCase().trim() === f.key.toLowerCase().trim());
        
        // Strategy 2: Keyword match
        if (matchedIdx === -1) {
          matchedIdx = headers.findIndex(h => {
            const hLower = h.toLowerCase().trim();
            return f.guessKeywords.some(kw => hLower.includes(kw) || kw.includes(hLower));
          });
        }
        
        initialMappings[f.key] = matchedIdx; // if -1, user will map it manually or leave unmapped
      });

      setMappings(initialMappings);
      setStep(2);
    } catch (err: any) {
      showToast(`Lỗi giải mã file với mã hóa ${encoding.toUpperCase()}: ${err.message}`, 'error');
    }
  };

  const processFile = (selectedFile: File, encodingToUse: string = fileEncoding) => {
    const isCSV = selectedFile.name.toLowerCase().endsWith('.csv');
    const isTXT = selectedFile.name.toLowerCase().endsWith('.txt');
    const isExcel = selectedFile.name.toLowerCase().endsWith('.xlsx') || selectedFile.name.toLowerCase().endsWith('.xls');

    if (!isCSV && !isTXT && !isExcel) {
      showToast('Xin mời bạn vui lòng chọn tệp định dạng .CSV, .TXT hoặc EXCEL (.XLSX, .XLS)', 'error');
      return;
    }

    setIsLoading(true);
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const buffer = event.target?.result as ArrayBuffer;
        setFileBuffer(buffer);
        setFile(selectedFile);
        
        if (isExcel) {
          const workbook = XLSX.read(buffer, { type: 'array' });
          const sheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[sheetName];
          const rawRows = XLSX.utils.sheet_to_json<any[]>(worksheet, { header: 1 });
          
          if (rawRows.length < 2) {
            showToast('Tệp Excel trống hoặc không chứa dòng dữ liệu khả dụng', 'error');
            setFile(null);
            setFileBuffer(null);
            setIsLoading(false);
            return;
          }

          // Convert all values in each row to safe strings, replacing null/undefined with empty string
          const allRows = rawRows.map(row => 
            Array.isArray(row)
              ? row.map(val => (val === null || val === undefined) ? '' : String(val).trim())
              : []
          );

          const headers = allRows[0];
          const dataRows = allRows.slice(1);

          setCsvHeaders(headers);
          setCsvRows(dataRows);

          // Auto-detect columns mapping
          const initialMappings: Record<string, number> = {};
          const fields = fieldDefinitions[importType];
          
          fields.forEach(f => {
            let matchedIdx = -1;
            // Strategy 1: Exact match
            matchedIdx = headers.findIndex(h => h.toLowerCase().trim() === f.label.toLowerCase().trim() || h.toLowerCase().trim() === f.key.toLowerCase().trim());
            
            // Strategy 2: Keyword match
            if (matchedIdx === -1) {
              matchedIdx = headers.findIndex(h => {
                const hLower = h.toLowerCase().trim();
                return f.guessKeywords.some(kw => hLower.includes(kw) || kw.includes(hLower));
              });
            }
            
            initialMappings[f.key] = matchedIdx; // if -1, user will map it manually or leave unmapped
          });

          setMappings(initialMappings);
          setStep(2);
          showToast(`Đã tải và giải mã tệp Excel thành công với ${headers.length} cột và ${dataRows.length} dòng dữ liệu!`, 'success');
        } else {
          decodeAndParseBuffer(buffer, encodingToUse);
          showToast(`Đã tải và giải mã tệp với mã hóa ${encodingToUse.toUpperCase()} thành công!`, 'success');
        }
      } catch (err: any) {
        showToast(`Lỗi khi đọc tệp dữ liệu: ${err.message}`, 'error');
      } finally {
        setIsLoading(false);
      }
    };
    reader.readAsArrayBuffer(selectedFile);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile) {
      processFile(droppedFile, fileEncoding);
    }
  };

  const executeImport = async () => {
    // Validate required fields mapping
    const fields = fieldDefinitions[importType];
    const missingFields = fields.filter(f => f.required && (mappings[f.key] === undefined || mappings[f.key] === -1));
    
    if (missingFields.length > 0) {
      showToast(`Vui lòng ánh xạ cột cho các trường bắt buộc: ${missingFields.map(f => f.label).join(', ')}`, 'error');
      return;
    }

    setIsLoading(true);
    setStep(3);
    setIsSuccess(false);
    setLogMessages([]);
    setImportProgress('Đang khởi động phân tích và import cơ sở dữ liệu...');

    const addLog = (msg: string) => {
      setLogMessages(prev => [...prev, `${new Date().toLocaleTimeString()} - ${msg}`]);
    };

    try {
      if (importType === 'departments') {
        await importDepartments(addLog);
      } else if (importType === 'assets') {
        await importAssets(addLog);
      } else if (importType === 'tasks') {
        await importTasks(addLog);
      } else if (importType === 'purchasingProposals') {
        await importPurchasingProposals(addLog);
      } else if (importType === 'purchasingSuppliers') {
        await importPurchasingSuppliers(addLog);
      } else if (importType === 'purchasingPOs') {
        await importPurchasingPOs(addLog);
      }
      setIsSuccess(true);
      showToast('Đã hoàn tất nhập dữ liệu CSV thành công!', 'success');
      if (onImportComplete) onImportComplete();
    } catch (err: any) {
      addLog(`[LỖI NGHIÊM TRỌNG]: ${err.message}`);
      showToast(`Có lỗi xảy ra trong quá trình Import: ${err.message}`, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  // Helper: Retrieve string value of mapped column for a row
  const getMappedValue = (row: string[], key: string): string => {
    const colIdx = mappings[key];
    if (colIdx === undefined || colIdx === -1 || colIdx >= row.length) return '';
    return row[colIdx]?.trim() || '';
  };

  // 1. IMPORT DEPARTMENTS: Zone -> Floor -> Unit
  const importDepartments = async (addLog: (msg: string) => void) => {
    addLog(`Đang khởi động nhập sơ đồ hành chính bệnh viện...`);
    setImportProgress('Đang tải danh sách Khoa phòng hiện trị...');
    
    // Load existing departments to prevent duplicates
    const deptsSnap = await getDocs(collection(db, 'departments'));
    const deptsMap = new Map<string, string>(); // Key: "type:parentId:name_lower" => ID
    
    deptsSnap.forEach(docSnap => {
      const data = docSnap.data();
      const parentId = data.parentId || '';
      const key = `${data.type}:${parentId}:${data.name.toLowerCase().trim()}`;
      deptsMap.set(key, docSnap.id);
    });

    addLog(`Đang có sẵn ${deptsSnap.size} phân cấp khoa phòng trong dữ liệu.`);
    
    const getOrCreateDeptId = async (name: string, type: DepartmentType, parentId: string | null = null): Promise<string> => {
      const parentStr = parentId || '';
      const key = `${type}:${parentStr}:${name.toLowerCase().trim()}`;
      
      if (deptsMap.has(key)) {
        return deptsMap.get(key)!;
      }

      // Add to firestore
      const docRef = await addDoc(collection(db, 'departments'), {
        name: name.trim(),
        type,
        parentId,
        createdAt: serverTimestamp(),
        description: type === 'unit' ? 'Được tạo tự động qua Import CSV' : undefined
      });
      
      deptsMap.set(key, docRef.id);
      return docRef.id;
    };

    let importedCount = 0;
    let index = 0;
    
    for (const row of csvRows) {
      index++;
      const zoneName = getMappedValue(row, 'zone');
      const floorName = getMappedValue(row, 'floor');
      const unitName = getMappedValue(row, 'unit');
      const desc = getMappedValue(row, 'description');

      if (!zoneName || !floorName || !unitName) {
        addLog(`Bỏ qua dòng ${index + 1}: Thiếu thông tin Khu vực, Tầng lầu hoặc Tên Khoa phòng.`);
        continue;
      }

      setImportProgress(`Đang xử lý dòng ${index}/${csvRows.length}: ${unitName}...`);

      // 1. Get/Create building (Khu vực)
      const buildingId = await getOrCreateDeptId(zoneName, 'building');
      
      // 2. Get/Create floor (Tầng) under building
      const floorId = await getOrCreateDeptId(floorName, 'floor', buildingId);
      
      // 3. Get/Create unit (Khoa phòng) under floor
      const unitKey = `unit:${floorId}:${unitName.toLowerCase().trim()}`;
      let unitId: string;
      
      if (deptsMap.has(unitKey)) {
        unitId = deptsMap.get(unitKey)!;
      } else {
        const docRef = await addDoc(collection(db, 'departments'), {
          name: unitName.trim(),
          type: 'unit',
          parentId: floorId,
          description: desc || 'Được tạo qua Import CSV',
          createdAt: serverTimestamp()
        });
        unitId = docRef.id;
        deptsMap.set(unitKey, unitId);
        importedCount++;
        addLog(`[THÀNH CÔNG] Đã tạo đơn vị: ${zoneName} > ${floorName} > ${unitName}`);
      }
    }

    setImportProgress(`Đã hoàn tất nhập dữ liệu sơ đồ khoa phòng!`);
    addLog(`Đã tạo mới hành chính thành công ${importedCount} khoa phòng mới và liên kết các sơ đồ Khu/Tầng tương ứng!`);
  };

  // 2. IMPORT ASSETS: Category -> Asset
  const importAssets = async (addLog: (msg: string) => void) => {
    addLog(`Đang khởi động nhập danh mục tài sản và thiết bị CNTT...`);
    setImportProgress('Đang đồng bộ dữ liệu Loại sản phẩm & phòng ban...');

    // A. Load asset categories to avoid duplicate names
    const catSnap = await getDocs(collection(db, 'assetCategories'));
    const catMap = new Map<string, string>(); // name_lower -> id
    catSnap.forEach(d => {
      const data = d.data();
      if (!data.deleted) {
        catMap.set(data.name.toLowerCase().trim(), d.id);
      }
    });

    const getOrCreateCategoryId = async (name: string): Promise<string> => {
      const nameKey = name.toLowerCase().trim();
      if (catMap.has(nameKey)) return catMap.get(nameKey)!;

      const docRef = await addDoc(collection(db, 'assetCategories'), {
        name: name.trim(),
        description: 'Tạo tự động qua import CSV'
      });
      catMap.set(nameKey, docRef.id);
      return docRef.id;
    };

    // B. Load departments to match owners
    const deptSnap = await getDocs(collection(db, 'departments'));
    const deptMap = new Map<string, string>(); // name_lower -> id
    deptSnap.forEach(d => {
      deptMap.set(d.data().name.toLowerCase().trim(), d.id);
    });

    let index = 0;
    let importedCount = 0;

    for (const row of csvRows) {
      index++;
      const catName = getMappedValue(row, 'categoryName');
      const assetName = getMappedValue(row, 'assetName');
      const serialNumber = getMappedValue(row, 'serialNumber');
      const statusStr = getMappedValue(row, 'status');
      const deptName = getMappedValue(row, 'departmentName');
      const qtyStr = getMappedValue(row, 'quantity');
      const notes = getMappedValue(row, 'notes');

      if (!catName || !assetName || !serialNumber) {
        addLog(`Bỏ qua dòng ${index + 1}: Thiếu Loại sản phẩm, Tên thiết bị hoặc Số Sê-ri.`);
        continue;
      }

      setImportProgress(`Đang xử lý dòng ${index}/${csvRows.length}: ${assetName}...`);

      const categoryId = await getOrCreateCategoryId(catName);
      
      // Match department
      let departmentId = 'system';
      if (deptName) {
        const foundId = deptMap.get(deptName.toLowerCase().trim());
        if (foundId) {
          departmentId = foundId;
        } else {
          addLog(`[KHUYÊN CÁO] Dòng ${index + 1}: Không tìm thấy Khoa phòng '${deptName}' trong hệ thống, gán tạm vào hệ thống.`);
        }
      }

      // Check serial conflict in existing database
      const qExist = collection(db, 'assets'); // simple fetch since it's already running local/mongo
      const existSnap = await getDocs(qExist);
      const isExist = existSnap.docs.some(d => d.data().serialNumber === serialNumber);
      
      if (isExist) {
        addLog(`Dòng ${index + 1}: Thiết bị có số Sê-ri '${serialNumber}' đã tồn tại, tự động bỏ qua để chống ghi đè lỗi.`);
        continue;
      }

      // Determine proper asset status
      let finalStatus: AssetStatus = 'available';
      if (statusStr) {
        const lowerStatus = statusStr.toLowerCase();
        if (lowerStatus.includes('sử dụng') || lowerStatus.includes('in-use') || lowerStatus.includes('inuse')) {
          finalStatus = 'in-use';
        } else if (lowerStatus.includes('hỏng') || lowerStatus.includes('broken') || lowerStatus.includes('lỗi')) {
          finalStatus = 'broken';
        } else if (lowerStatus.includes('trì') || lowerStatus.includes('maintenance')) {
          finalStatus = 'maintenance';
        }
      }

      const quantity = parseInt(qtyStr, 10) || 1;

      // Create Asset
      await addDoc(collection(db, 'assets'), {
        name: assetName,
        type: 'hardware' as AssetType,
        serialNumber: serialNumber,
        categoryId: categoryId,
        status: finalStatus,
        departmentId: departmentId,
        quantity: quantity,
        notes: notes || 'Import từ File CSV',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        inventoryId: generateSystemCode('MKK'),
        voucherId: generateSystemCode('PN'),
        voucherDate: new Date().toISOString().split('T')[0]
      });

      importedCount++;
      addLog(`[THÀNH CÔNG] Đã tạo Tài sản: ${assetName} (Sê-ri: ${serialNumber})`);
    }

    setImportProgress(`Đã hoàn tất nhập dữ liệu Tài sản & sản phẩm!`);
    addLog(`Đã tạo thành công ${importedCount} thiết bị CNTT mới và thiết lập tự phân loại sản phẩm tương ứng!`);
  };

  // 3. IMPORT TASKS: Core incidents logs with department matching
  const importTasks = async (addLog: (msg: string) => void) => {
    addLog(`Đang khởi động tạo loạt công việc / sự vụ IT hỗ trợ...`);
    setImportProgress('Đang đồng bộ Sơ đồ Khoa phòng & Chuyên viên...');

    // Load departments to match unit
    const deptSnap = await getDocs(collection(db, 'departments'));
    const deptMap = new Map<string, string>(); // name_lower -> id
    deptSnap.forEach(d => {
      deptMap.set(d.data().name.toLowerCase().trim(), d.id);
    });

    let index = 0;
    let importedCount = 0;

    for (const row of csvRows) {
      index++;
      const title = getMappedValue(row, 'title');
      const description = getMappedValue(row, 'description');
      const priorityStr = getMappedValue(row, 'priority');
      const statusStr = getMappedValue(row, 'status');
      const reqName = getMappedValue(row, 'requesterName');
      const reqPhone = getMappedValue(row, 'requesterPhone');
      const deptName = getMappedValue(row, 'departmentName');
      const cat = getMappedValue(row, 'category');

      if (!title || !description) {
        addLog(`Bỏ qua dòng ${index + 1}: Thiếu Tiêu đề hoặc Nội dung chi tiết sự vụ.`);
        continue;
      }

      setImportProgress(`Đang xử lý dòng ${index}/${csvRows.length}: ${title}...`);

      // Match department
      let departmentId = 'unassigned';
      if (deptName) {
        const foundId = deptMap.get(deptName.toLowerCase().trim());
        if (foundId) {
          departmentId = foundId;
        } else {
          addLog(`[KHUYÊN CÁO] Dòng ${index + 1}: Không tìm thấy Khoa phòng '${deptName}', gán sự vụ vào dạng phòng chưa phân loại.`);
        }
      }

      // Priority mapping
      let priority: TaskPriority = 'medium';
      if (priorityStr) {
        const lowerPri = priorityStr.toLowerCase();
        if (lowerPri.includes('cao') || lowerPri.includes('high')) {
          priority = 'high';
        } else if (lowerPri.includes('thấp') || lowerPri.includes('low')) {
          priority = 'low';
        }
      }

      // Status mapping
      let status: TaskStatus = 'todo';
      if (statusStr) {
        const lowerSt = statusStr.toLowerCase();
        if (lowerSt.includes('xong') || lowerSt.includes('thành') || lowerSt.includes('completed') || lowerSt.includes('done')) {
          status = 'completed';
        } else if (lowerSt.includes('đang làm') || lowerSt.includes('doing') || lowerSt.includes('tiến hành') || lowerSt.includes('processing')) {
          status = 'doing';
        }
      }

      // Category standardization
      const matchedCategory = normalizeCategory(cat);

      // Insert Task
      await addDoc(collection(db, 'tasks'), {
        title: title,
        description: description,
        status: status,
        priority: priority,
        category: matchedCategory,
        departmentId: departmentId,
        creatorId: currentUser.uid || 'system',
        requesterName: reqName || 'Nhân viên khoa',
        requesterPhone: reqPhone || '',
        createdAt: new Date(),
        updatedAt: new Date(),
        commentsCount: 0,
        incidentId: `INC-${Math.floor(100000 + Math.random() * 900000)}`
      });

      importedCount++;
      addLog(`[THÀNH CÔNG] Đã tạo sự cố IT: ${title}`);
    }

    setImportProgress(`Đã hoàn tất nhập dữ liệu Sự vụ IT!`);
    addLog(`Đã lập thành công ${importedCount} hồ sơ sự vụ/câu hỏi kỹ thuật mới!`);
  };

  // 4. IMPORT PURCHASING PROPOSALS: PR
  const importPurchasingProposals = async (addLog: (msg: string) => void) => {
    addLog(`Đang khởi động nhập danh sách đề xuất mua sắm...`);
    setImportProgress('Đang tải danh sách khoa phòng bệnh viện...');

    // Load departments to match unit
    const deptSnap = await getDocs(collection(db, 'departments'));
    const deptMap = new Map<string, string>(); // name_lower -> id
    deptSnap.forEach(d => {
      deptMap.set(d.data().name.toLowerCase().trim(), d.id);
    });

    let index = 0;
    let importedCount = 0;

    for (const row of csvRows) {
      index++;
      const code = getMappedValue(row, 'code');
      const title = getMappedValue(row, 'title');
      const deptName = getMappedValue(row, 'departmentName');
      const proposerName = getMappedValue(row, 'proposerName');
      const category = getMappedValue(row, 'category');
      const estimatedCostStr = getMappedValue(row, 'estimatedCost');
      const supplierName = getMappedValue(row, 'supplierName');
      const statusStr = getMappedValue(row, 'status');
      const dateStr = getMappedValue(row, 'date');

      if (!title || !proposerName || !category) {
        addLog(`Bỏ qua dòng ${index + 1}: Thiếu Tiêu đề, Người đề xuất hoặc Phân loại mua sắm.`);
        continue;
      }

      setImportProgress(`Đang xử lý dòng ${index}/${csvRows.length}: ${title}...`);

      // Match department
      let departmentId = 'system';
      if (deptName) {
        const foundId = deptMap.get(deptName.toLowerCase().trim());
        if (foundId) {
          departmentId = foundId;
        } else {
          addLog(`[KHUYÊN CÁO] Dòng ${index + 1}: Không tìm thấy Khoa phòng '${deptName}', gán tạm vào Admin hệ thống.`);
        }
      }

      // Cost parse
      const estimatedCost = parseFloat(estimatedCostStr.replace(/[^0-9.-]+/g, '')) || 0;

      // Code generate if missing
      const finalCode = code || `PR/${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

      // Status mapping
      let finalStatus = 'pending_dept';
      if (statusStr) {
        const lowerStat = statusStr.toLowerCase();
        if (lowerStat.includes('khoa') || lowerStat.includes('dept')) {
          finalStatus = 'pending_dept';
        } else if (lowerStat.includes('mua') || lowerStat.includes('purchasing')) {
          finalStatus = 'pending_purchasing';
        } else if (lowerStat.includes('đốc') || lowerStat.includes('director')) {
          finalStatus = 'pending_director';
        } else if (lowerStat.includes('duyệt') || lowerStat.includes('approved')) {
          finalStatus = 'approved';
        } else if (lowerStat.includes('đặt') || lowerStat.includes('ordering')) {
          finalStatus = 'ordering';
        } else if (lowerStat.includes('giao') || lowerStat.includes('delivering')) {
          finalStatus = 'delivering';
        } else if (lowerStat.includes('thành') || lowerStat.includes('completed')) {
          finalStatus = 'completed';
        } else if (lowerStat.includes('bác') || lowerStat.includes('rejected')) {
          finalStatus = 'rejected';
        }
      }

      const finalDate = dateStr || format(new Date(), 'dd/MM/yyyy');

      // Create Purchase Proposal document
      await addDoc(collection(db, 'purchasingProposals'), {
        code: finalCode,
        title: title,
        departmentId: departmentId,
        proposerName: proposerName,
        category: category,
        estimatedCost: estimatedCost,
        supplierName: supplierName || 'Chưa xác định',
        status: finalStatus,
        date: finalDate,
        createdAt: new Date().toISOString(),
        poCode: '-'
      });

      importedCount++;
      addLog(`[THÀNH CÔNG] Đã tạo Đề xuất PR: ${finalCode} - ${title}`);
    }

    setImportProgress(`Đã hoàn tất nhập dữ liệu Đề xuất Mua sắm!`);
    addLog(`Đã tạo thành công ${importedCount} Đề xuất mua sắm PR mới trên dữ liệu đám mây.`);
  };

  // 5. IMPORT PURCHASING SUPPLIERS: Supplier
  const importPurchasingSuppliers = async (addLog: (msg: string) => void) => {
    addLog(`Đang khởi động nhập danh sách đối tác nhà cung cấp...`);
    setImportProgress('Đang so sánh kiểm tra trùng lặp mã số thuế...');

    // Load suppliers to check existing tax codes
    const supSnap = await getDocs(collection(db, 'purchasingSuppliers'));
    const existMST = new Set<string>();
    supSnap.forEach(d => {
      const data = d.data();
      if (data.taxCode) {
        existMST.add(data.taxCode.trim());
      }
    });

    let index = 0;
    let importedCount = 0;

    for (const row of csvRows) {
      index++;
      const name = getMappedValue(row, 'name');
      const shortName = getMappedValue(row, 'shortName');
      const taxCode = getMappedValue(row, 'taxCode');
      const group = getMappedValue(row, 'group') || 'other';
      const serviceProvided = getMappedValue(row, 'serviceProvided');
      const address = getMappedValue(row, 'address');
      const phone = getMappedValue(row, 'phone');
      const email = getMappedValue(row, 'email');
      const website = getMappedValue(row, 'website');
      const fax = getMappedValue(row, 'fax');
      
      const representative = getMappedValue(row, 'representative');
      const position = getMappedValue(row, 'position');
      const authorizationLetter = getMappedValue(row, 'authorizationLetter');
      
      const beneficiaryName = getMappedValue(row, 'beneficiaryName');
      const bankAccount = getMappedValue(row, 'bankAccount');
      const bankName = getMappedValue(row, 'bankName');
      const bankAbbreviation = getMappedValue(row, 'bankAbbreviation');
      const bankBranch = getMappedValue(row, 'bankBranch');
      const pgd = getMappedValue(row, 'pgd');
      const city = getMappedValue(row, 'city');
      
      const contactName = getMappedValue(row, 'contactName');
      const contactPhone = getMappedValue(row, 'contactPhone');
      const orderEmail = getMappedValue(row, 'orderEmail');
      const notes = getMappedValue(row, 'notes');
      const ratingStr = getMappedValue(row, 'rating');

      if (!name || !taxCode) {
        addLog(`Bỏ qua dòng ${index + 1}: Thiếu Tên nhà cung cấp hoặc Mã số thuế.`);
        continue;
      }

      setImportProgress(`Đang xử lý dòng ${index}/${csvRows.length}: ${name}...`);

      // Duplicate Tax Code Check
      if (existMST.has(taxCode.trim())) {
        addLog(`Dòng ${index + 1}: Đối tác MST '${taxCode}' đã tồn tại trong CSDL, bỏ qua chống trùng lặp.`);
        continue;
      }

      const rating = parseInt(ratingStr, 10) || 5;

      // Create Supplier doc
      await addDoc(collection(db, 'purchasingSuppliers'), {
        name: name,
        shortName: shortName || '',
        taxCode: taxCode,
        group: group,
        serviceProvided: serviceProvided || '',
        address: address || '',
        phone: phone || '',
        email: email || '',
        website: website || '',
        fax: fax || '',
        representative: representative || '',
        position: position || '',
        authorizationLetter: authorizationLetter || '',
        beneficiaryName: beneficiaryName || '',
        bankAccount: bankAccount || '',
        bankName: bankName || '',
        bankAbbreviation: bankAbbreviation || '',
        bankBranch: bankBranch || '',
        pgd: pgd || '',
        city: city || '',
        contactName: contactName || 'Chưa cập nhật',
        contactPhone: contactPhone || '',
        orderEmail: orderEmail || '',
        notes: notes || '',
        rating: rating,
        status: 'active'
      });

      existMST.add(taxCode.trim());
      importedCount++;
      addLog(`[THÀNH CÔNG] Đã tạo Đối tác: ${name} (MST: ${taxCode})`);
    }

    setImportProgress(`Đã hoàn tất nhập danh mục Nhà cung cấp!`);
    addLog(`Đã tải tổng cộng ${importedCount} hồ sơ đối tác vận hành an toàn vào kho dữ liệu.`);
  };

  // 6. IMPORT PURCHASING POs: PO
  const importPurchasingPOs = async (addLog: (msg: string) => void) => {
    addLog(`Đang khởi động nhập danh sách đơn đặt hàng PO...`);
    setImportProgress('Đang so sánh kiểm tra trùng lặp mã số đơn hàng PO...');

    // Load existing POs to check duplicate poCodes
    const poSnap = await getDocs(collection(db, 'purchasingPOs'));
    const existPO = new Set<string>();
    poSnap.forEach(d => {
      const data = d.data();
      if (data.poCode) {
        existPO.add(data.poCode.trim().toUpperCase());
      }
    });

    let index = 0;
    let importedCount = 0;

    for (const row of csvRows) {
      index++;
      const poCodeRaw = getMappedValue(row, 'poCode');
      const supplierName = getMappedValue(row, 'supplierName');
      const totalAmountStr = getMappedValue(row, 'totalAmount');
      
      if (!poCodeRaw || !supplierName || !totalAmountStr) {
        addLog(`Bỏ qua dòng ${index + 1}: Thiếu mã số đơn hàng PO, tên nhà cung cấp hoặc tổng giá trị.`);
        continue;
      }

      const poCode = poCodeRaw.trim();
      const totalAmount = parseFloat(totalAmountStr.replace(/[^0-9.-]+/g, '')) || 0;

      // Duplicate poCode check
      if (existPO.has(poCode.toUpperCase())) {
        addLog(`Dòng ${index + 1}: Đơn đặt hàng PO mã số '${poCode}' đã tồn tại trong CSDL, bỏ qua để chống trùng lặp.`);
        continue;
      }

      setImportProgress(`Đang xử lý dòng ${index}/${csvRows.length}: ${poCode}...`);

      const prCode = getMappedValue(row, 'prCode') || 'Không qua PR';
      const category = getMappedValue(row, 'category') || 'medical_supplies';
      const departmentName = getMappedValue(row, 'departmentName') || 'Văn phòng hành chính';
      const issuedDate = getMappedValue(row, 'issuedDate') || format(new Date(), 'dd/MM/yyyy');
      const deliveryStatus = getMappedValue(row, 'deliveryStatus') || 'pending';
      const paymentStatus = getMappedValue(row, 'paymentStatus') || 'unpaid';

      const group = getMappedValue(row, 'group');
      const detailGroup = getMappedValue(row, 'detailGroup');
      const proposalDate = getMappedValue(row, 'proposalDate');
      const proposalMonth = getMappedValue(row, 'proposalMonth');
      const receivedDate = getMappedValue(row, 'receivedDate');
      const proposerName = getMappedValue(row, 'proposerName');
      const approverName = getMappedValue(row, 'approverName');
      const neededDate = getMappedValue(row, 'neededDate');
      const poDate = getMappedValue(row, 'poDate');
      const reason = getMappedValue(row, 'reason');
      const prItemNo = getMappedValue(row, 'prItemNo');
      const poItemNo = getMappedValue(row, 'poItemNo');
      const itemNamePr = getMappedValue(row, 'itemNamePr');
      const itemNameInvoice = getMappedValue(row, 'itemNameInvoice');
      const unit = getMappedValue(row, 'unit');
      
      const quantityStr = getMappedValue(row, 'quantity');
      const quantity = quantityStr ? Number(quantityStr) : undefined;
      
      const unitPriceStr = getMappedValue(row, 'unitPrice');
      const unitPrice = unitPriceStr ? Number(unitPriceStr) : undefined;
      
      const subtotalStr = getMappedValue(row, 'subtotal');
      const subtotal = subtotalStr ? Number(subtotalStr) : undefined;
      
      const vatRate = getMappedValue(row, 'vatRate');
      
      const vatAmountStr = getMappedValue(row, 'vatAmount');
      const vatAmount = vatAmountStr ? Number(vatAmountStr) : undefined;
      
      const invoiceNo = getMappedValue(row, 'invoiceNo');
      const invoiceDate = getMappedValue(row, 'invoiceDate');
      const spec = getMappedValue(row, 'spec');
      const expiryDate = getMappedValue(row, 'expiryDate');
      const manufacturer = getMappedValue(row, 'manufacturer');
      const country = getMappedValue(row, 'country');
      const tenderWinner = getMappedValue(row, 'tenderWinner');
      const tenderDecisionNo = getMappedValue(row, 'tenderDecisionNo');
      const tenderValidity = getMappedValue(row, 'tenderValidity');
      const licenseNo = getMappedValue(row, 'licenseNo');
      const insuranceNo = getMappedValue(row, 'insuranceNo');
      const issueDate = getMappedValue(row, 'issueDate');
      const tgbhCode = getMappedValue(row, 'tgbhCode');
      const licensePlate = getMappedValue(row, 'licensePlate');
      const vehicleType = getMappedValue(row, 'vehicleType');
      const vehicleModel = getMappedValue(row, 'vehicleModel');
      const chassisNo = getMappedValue(row, 'chassisNo');
      const engineNo = getMappedValue(row, 'engineNo');
      const vehicleCapacity = getMappedValue(row, 'vehicleCapacity');
      
      const vehicleValueStr = getMappedValue(row, 'vehicleValue');
      const vehicleValue = vehicleValueStr ? Number(vehicleValueStr) : undefined;
      
      const gtx = getMappedValue(row, 'gtx');
      const equipmentModel = getMappedValue(row, 'equipmentModel');
      const equipmentManufacturer = getMappedValue(row, 'equipmentManufacturer');
      const equipmentCountry = getMappedValue(row, 'equipmentCountry');
      const equipmentYear = getMappedValue(row, 'equipmentYear');
      const serialNo = getMappedValue(row, 'serialNo');
      const installationDate = getMappedValue(row, 'installationDate');
      const acceptanceDate = getMappedValue(row, 'acceptanceDate');
      const warrantyPeriod = getMappedValue(row, 'warrantyPeriod');
      const warrantyExpiryDate = getMappedValue(row, 'warrantyExpiryDate');
      const maintenanceFrequency = getMappedValue(row, 'maintenanceFrequency');
      const installationLocation = getMappedValue(row, 'installationLocation');
      const contractTerm = getMappedValue(row, 'contractTerm');
      const paymentTerm = getMappedValue(row, 'paymentTerm');
      const paymentConditions = getMappedValue(row, 'paymentConditions');
      const paymentMethod = getMappedValue(row, 'paymentMethod') || 'Chuyển khoản ngân hàng';
      const attachedDocs = getMappedValue(row, 'attachedDocs');
      const procurementProgress = getMappedValue(row, 'procurementProgress');
      const orderDate = getMappedValue(row, 'orderDate');
      const expectedCompletionDate = getMappedValue(row, 'expectedCompletionDate');
      const deliveryDate = getMappedValue(row, 'deliveryDate');
      const notes = getMappedValue(row, 'notes') || 'Import từ File Excel/CSV';

      // Create PO doc
      await addDoc(collection(db, 'purchasingPOs'), {
        id: Math.random().toString(),
        poCode,
        prCode,
        supplierName,
        totalAmount,
        category,
        departmentName,
        issuedDate,
        deliveryStatus,
        paymentStatus,
        attachment: '',
        attachmentUrl: '',
        group,
        detailGroup,
        proposalDate,
        proposalMonth,
        receivedDate,
        proposerName,
        approverName,
        neededDate,
        poDate,
        reason,
        prItemNo,
        poItemNo,
        itemNamePr,
        itemNameInvoice,
        unit,
        quantity,
        unitPrice,
        subtotal,
        vatRate,
        vatAmount,
        invoiceNo,
        invoiceDate,
        spec,
        expiryDate,
        manufacturer,
        country,
        tenderWinner,
        tenderDecisionNo,
        tenderValidity,
        licenseNo,
        insuranceNo,
        issueDate,
        tgbhCode,
        licensePlate,
        vehicleType,
        vehicleModel,
        chassisNo,
        engineNo,
        vehicleCapacity,
        vehicleValue,
        gtx,
        equipmentModel,
        equipmentManufacturer,
        equipmentCountry,
        equipmentYear,
        serialNo,
        installationDate,
        acceptanceDate,
        warrantyPeriod,
        warrantyExpiryDate,
        maintenanceFrequency,
        installationLocation,
        contractTerm,
        paymentTerm,
        paymentConditions,
        paymentMethod,
        attachedDocs,
        procurementProgress,
        orderDate,
        expectedCompletionDate,
        deliveryDate,
        notes,
        createdAt: new Date().toISOString()
      });

      existPO.add(poCode.toUpperCase());
      importedCount++;
      addLog(`[THÀNH CÔNG] Đã tạo Đơn đặt hàng PO: ${poCode} (Nhà CC: ${supplierName}, Trị giá: ${totalAmount.toLocaleString()} VNĐ)`);
    }

    setImportProgress(`Đã hoàn tất nhập danh sách Đơn đặt hàng PO!`);
    addLog(`Đã tải tổng cộng ${importedCount} hồ sơ PO thành công vào hệ thống.`);
  };

  const resetImporter = () => {
    setFile(null);
    setFileBuffer(null);
    setCsvHeaders([]);
    setCsvRows([]);
    setMappings({});
    setStep(1);
    setIsSuccess(false);
    setLogMessages([]);
    setImportProgress('');
  };

  return (
    <Card 
      title="Cơ chế Nhập dữ liệu tự động (CSV Bulk Import Studio)" 
      icon={<FileSpreadsheet className="w-5 h-5 text-emerald-600" />} 
      className="p-0 border-none shadow-xl shadow-zinc-200/50"
    >
      <div className="p-8">
        <p className="text-xs font-bold text-zinc-400 uppercase tracking-widest mb-6">
          Giải pháp nhập dữ liệu cực nhanh thông qua ánh xạ cột từ file mẫu. Thích hợp cho thiết lập nhanh sơ đồ bệnh viện, thiết bị CNTT và lịch sử sự cố hỗ trợ.
        </p>

        {/* STEP 1: Select Type & Upload */}
        {step === 1 && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
              <button 
                onClick={() => setImportType('departments')} 
                className={`p-6 rounded-none border-2 text-left transition-all flex flex-col gap-3 group relative overflow-hidden ${
                  importType === 'departments' 
                    ? 'border-tmmc-light bg-tmmc-light/10/10 shadow-lg shadow-blue-500/5' 
                    : 'border-zinc-100 hover:border-zinc-200 bg-white'
                }`}
              >
                <div className={`w-12 h-12 rounded-none flex items-center justify-center ${importType === 'departments' ? 'bg-tmmc-dark text-white' : 'bg-zinc-50 text-zinc-600 group-hover:bg-zinc-100'}`}>
                  <Layers className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-base font-black tracking-tight text-zinc-900 leading-none mb-1">Cơ cấu & Khoa phòng</h4>
                  <p className="text-xs font-medium text-zinc-400">Khu vực, Tầng lầu, các Đơn vị hành chính toàn viện.</p>
                </div>
              </button>

              <button 
                onClick={() => setImportType('assets')} 
                className={`p-6 rounded-none border-2 text-left transition-all flex flex-col gap-3 group relative overflow-hidden ${
                  importType === 'assets' 
                    ? 'border-emerald-500 bg-emerald-50/10 shadow-lg shadow-emerald-500/5' 
                    : 'border-zinc-100 hover:border-zinc-200 bg-white'
                }`}
              >
                <div className={`w-12 h-12 rounded-none flex items-center justify-center ${importType === 'assets' ? 'bg-emerald-500 text-white' : 'bg-zinc-50 text-zinc-600 group-hover:bg-zinc-100'}`}>
                  <Monitor className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-base font-black tracking-tight text-zinc-900 leading-none mb-1">Phân loại & Sản phẩm</h4>
                  <p className="text-xs font-medium text-zinc-400">Danh sách thiết bị, máy móc, Sê-ri, loại và địa bàn dùng.</p>
                </div>
              </button>

              <button 
                onClick={() => setImportType('tasks')} 
                className={`p-6 rounded-none border-2 text-left transition-all flex flex-col gap-3 group relative overflow-hidden ${
                  importType === 'tasks' 
                    ? 'border-purple-500 bg-purple-50/10 shadow-lg shadow-purple-500/5' 
                    : 'border-zinc-100 hover:border-zinc-200 bg-white'
                }`}
              >
                <div className={`w-12 h-12 rounded-none flex items-center justify-center ${importType === 'tasks' ? 'bg-purple-500 text-white' : 'bg-zinc-50 text-zinc-600 group-hover:bg-zinc-100'}`}>
                  <CheckSquare className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-base font-black tracking-tight text-zinc-900 leading-none mb-1">Hồ sơ Sự vụ IT</h4>
                  <p className="text-xs font-medium text-zinc-400">Lịch sử sửa chữa, các vé báo lỗi hỏng và tiến độ xử lý.</p>
                </div>
              </button>

              <button 
                onClick={() => setImportType('purchasingProposals')} 
                className={`p-6 rounded-none border-2 text-left transition-all flex flex-col gap-3 group relative overflow-hidden ${
                  importType === 'purchasingProposals' 
                    ? 'border-tmmc-light bg-tmmc-light/10/10 shadow-lg shadow-indigo-500/5' 
                    : 'border-zinc-100 hover:border-zinc-200 bg-white'
                }`}
              >
                <div className={`w-12 h-12 rounded-none flex items-center justify-center ${importType === 'purchasingProposals' ? 'bg-tmmc-dark text-white' : 'bg-zinc-50 text-zinc-600 group-hover:bg-zinc-100'}`}>
                  <ShoppingCart className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-base font-black tracking-tight text-zinc-900 leading-none mb-1">Đề xuất PR</h4>
                  <p className="text-xs font-medium text-zinc-400">Danh sách yêu cầu mua sắm vật tư y tế, tủ máy hóa chất.</p>
                </div>
              </button>

              <button 
                onClick={() => setImportType('purchasingSuppliers')} 
                className={`p-6 rounded-none border-2 text-left transition-all flex flex-col gap-3 group relative overflow-hidden ${
                  importType === 'purchasingSuppliers' 
                    ? 'border-rose-500 bg-rose-50/10 shadow-lg shadow-rose-500/5' 
                    : 'border-zinc-100 hover:border-zinc-200 bg-white'
                }`}
              >
                <div className={`w-12 h-12 rounded-none flex items-center justify-center ${importType === 'purchasingSuppliers' ? 'bg-rose-500 text-white' : 'bg-zinc-50 text-zinc-600 group-hover:bg-zinc-100'}`}>
                  <Users className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-base font-black tracking-tight text-zinc-900 leading-none mb-1">Đối tác & NCC</h4>
                  <p className="text-xs font-medium text-zinc-400">Danh mục nhà cung cấp, thông tin liên lạc, mã số thuế.</p>
                </div>
              </button>

              <button 
                onClick={() => setImportType('purchasingPOs')} 
                className={`p-6 rounded-none border-2 text-left transition-all flex flex-col gap-3 group relative overflow-hidden ${
                  importType === 'purchasingPOs' 
                    ? 'border-emerald-500 bg-emerald-50/10 shadow-lg shadow-emerald-500/5' 
                    : 'border-zinc-100 hover:border-zinc-200 bg-white'
                }`}
              >
                <div className={`w-12 h-12 rounded-none flex items-center justify-center ${importType === 'purchasingPOs' ? 'bg-emerald-500 text-white' : 'bg-zinc-50 text-zinc-600 group-hover:bg-zinc-100'}`}>
                  <FileSpreadsheet className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-base font-black tracking-tight text-zinc-900 leading-none mb-1">Đơn đặt hàng PO</h4>
                  <p className="text-xs font-medium text-zinc-400">Nhập tất cả trường dữ liệu của đơn đặt hàng PO vào hệ thống.</p>
                </div>
              </button>
            </div>

            {/* Encoding Selector */}
            <div className="bg-zinc-50/50 border border-zinc-100 p-6 rounded-none flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <h5 className="text-sm font-black text-zinc-900 leading-none flex items-center gap-1.5 flex-wrap">
                  Bộ mã hóa Tiếng Việt (File Encoding) <span className="text-[10px] text-zinc-400 font-bold bg-zinc-100 px-1.5 py-0.5 rounded uppercase font-sans">Chỉ dùng cho .CSV/.TXT</span>
                </h5>
                <p className="text-[11px] font-bold text-zinc-400">
                  NẾU TỆP CSV KHI TẢI LÊN BỊ LỖI PHÔNG CHỮ (MẤT DẤU HOẶC HIỂN THỊ KÍ TỰ LẠ), HÃY THỬ ĐỔI SANG BỘ MÃ HOÁ "WINDOWS-1258" (MÃ TIẾNG VIỆT AN-SI CỦA EXCEL). TỆP EXCEL CHUẨN (.XLSX) KHÔNG BỊ LỖI NÀY.
                </p>
              </div>
              <div className="w-full md:w-80">
                <select
                  id="csv-encoding-select"
                  value={fileEncoding}
                  onChange={(e) => {
                    setFileEncoding(e.target.value);
                    showToast(`Đã chọn bộ mã hóa tệp: ${e.target.value.toUpperCase()}`, 'success');
                  }}
                  className="w-full h-11 px-4 rounded-none border border-zinc-200 bg-white text-xs font-black uppercase tracking-wider text-zinc-700 focus:outline-none focus:border-tmmc-light shadow-sm cursor-pointer"
                >
                  <option value="utf-8">UTF-8 (Mặc định chuẩn Unicode)</option>
                  <option value="windows-1258">Windows-1258 (Tiếng Việt từ Microsoft Excel)</option>
                  <option value="windows-1252">Windows-1252 (Western European Latin-1)</option>
                </select>
              </div>
            </div>

            {/* Dropzone */}
            <div 
              id="csv-dropzone"
              onDragOver={handleDragOver}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-zinc-200 hover:border-tmmc-light/40/80 rounded-none p-12 text-center bg-zinc-50/40 hover:bg-zinc-50/10 transition-all cursor-pointer group flex flex-col items-center justify-center min-h-[220px]"
            >
              <div className="w-16 h-16 rounded-none bg-white border border-zinc-100 flex items-center justify-center text-zinc-400 group-hover:text-tmmc-light group-hover:border-tmmc-light/20 group-hover:scale-105 transition-all shadow-sm mb-4">
                <Upload className="w-8 h-8" />
              </div>
              <p className="text-sm font-black text-zinc-800 mb-1">Nhấp đúp chuột hoặc Kéo thả tệp EXCEL / CSV / TXT vào đây</p>
              <p className="text-xs font-medium text-zinc-400">Hỗ trợ các định dạng tệp: .xlsx, .xls, .csv hoặc .txt (Tối đa 10MB)</p>
              <input 
                id="csv-file-input"
                type="file" 
                ref={fileInputRef} 
                onChange={handleFileChange} 
                className="hidden" 
                accept=".csv,.txt,.xlsx,.xls" 
              />
            </div>
          </div>
        )}

        {/* STEP 2: Configure column mappings */}
        {step === 2 && (
          <div className="space-y-8 animate-in fade-in duration-300">
            <div className="flex items-center justify-between bg-zinc-50 p-6 rounded-none border border-zinc-100">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-white rounded-none flex items-center justify-center text-emerald-500 font-bold border border-zinc-100">
                  <FileSpreadsheet className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-base font-black text-zinc-900 tracking-tight leading-none mb-1">{file?.name}</h4>
                  <p className="text-xs font-bold text-zinc-400">Tổng cộng {csvRows.length} dòng dữ liệu sẵn sàng import.</p>
                </div>
              </div>
              <Button variant="outline" onClick={resetImporter} className="h-10 text-xs font-black select-none gap-2">
                <RefreshCw className="w-4 h-4" /> CHỌN LẠI TỆP KHÁC
              </Button>
            </div>

            {/* Dry Run / CSV Preview Block */}
            <div className="space-y-3">
              <div id="preview-header-bar" className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h4 className="text-xs font-black text-zinc-400 uppercase tracking-widest">Xem trước bảng dữ liệu nguồn mẫu (3 dòng đầu)</h4>
                
                {file?.name.toLowerCase().endsWith('.xlsx') || file?.name.toLowerCase().endsWith('.xls') ? (
                  <span className="text-[10px] text-emerald-600 font-black bg-emerald-50 border border-emerald-100 px-3 py-1 rounded-none uppercase tracking-wider">
                    Chuẩn tài liệu Excel (Tự động tải phông Việt)
                  </span>
                ) : (
                  <div className="flex items-center gap-2 bg-zinc-50 px-3 py-1.5 rounded-none border border-zinc-100 self-start sm:self-auto">
                    <span className="text-[10px] font-black text-zinc-500 uppercase tracking-wider">Đổi bộ mã hóa:</span>
                    <select
                      id="preview-encoding-select"
                      value={fileEncoding}
                      onChange={(e) => {
                        const newEnc = e.target.value;
                        setFileEncoding(newEnc);
                        if (fileBuffer) {
                          decodeAndParseBuffer(fileBuffer, newEnc);
                          showToast(`Đã chuyển đổi phông chữ sang mã hóa ${newEnc.toUpperCase()}!`, 'success');
                        }
                      }}
                      className="h-7 px-2 py-0 rounded-none border border-zinc-200 bg-white text-[10px] font-black uppercase tracking-wider text-zinc-700 focus:outline-none focus:border-tmmc-light shadow-sm cursor-pointer"
                    >
                      <option value="utf-8">UTF-8 (Unicode chuẩn)</option>
                      <option value="windows-1258">Windows-1258 (Excel tiếng Việt)</option>
                      <option value="windows-1252">Windows-1252 (Western Europe)</option>
                    </select>
                  </div>
                )}
              </div>
              <div className="overflow-x-auto rounded-none border border-zinc-100 max-h-56">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-zinc-50 border-b border-zinc-100">
                    <tr>
                      {csvHeaders.map((h, i) => (
                        <th key={i} className="px-4 py-3 font-black text-zinc-400 uppercase tracking-widest">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-50 font-medium text-zinc-600">
                    {csvRows.slice(0, 3).map((row, rIdx) => (
                      <tr key={rIdx} className="hover:bg-zinc-50/20">
                        {csvHeaders.map((_, cIdx) => (
                          <td key={cIdx} className="px-4 py-3 truncate max-w-[200px]" title={row[cIdx]}>{row[cIdx] || <span className="text-zinc-300">N/A</span>}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Mappings Matrix */}
            <div className="bg-white border border-zinc-100 rounded-none p-6 md:p-8 space-y-6">
              <div>
                <h4 className="text-lg font-black text-zinc-900 tracking-tight leading-none mb-1">Cấu hình ánh xạ các dòng cột dữ liệu</h4>
                <p className="text-xs font-bold text-zinc-400 uppercase tracking-widest mt-1">Kết nối cột có sẵn trong file với biến số tương ứng của phần mềm</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
                {fieldDefinitions[importType].map((f) => {
                  const currentValue = mappings[f.key] !== undefined ? String(mappings[f.key]) : '-1';
                  return (
                    <div key={f.key} className="flex flex-col gap-2 p-4 bg-zinc-50/40 border border-zinc-50 rounded-none">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-black text-zinc-800 flex items-center gap-1.5 leading-none">
                          {f.label}
                          {f.required ? (
                            <span className="text-rose-500 text-xs font-black" title="Bắt buộc">*</span>
                          ) : (
                            <span className="text-[9px] text-zinc-400 font-bold bg-zinc-100 px-1.5 py-0.5 rounded uppercase">Tùy chọn</span>
                          )}
                        </label>
                        {mappings[f.key] !== undefined && mappings[f.key] !== -1 && (
                          <span className="text-[10px] text-emerald-600 font-bold flex items-center gap-0.5">
                            <Check className="w-3.5 h-3.5" /> Đã khớp cột
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-zinc-400 font-medium leading-normal mb-1">{f.helper}</p>
                      
                      <select 
                        value={currentValue}
                        onChange={(e) => {
                          const val = parseInt(e.target.value, 10);
                          setMappings(prev => ({ ...prev, [f.key]: val }));
                        }}
                        className="w-full text-xs font-bold bg-white border border-zinc-250 py-2.5 px-4 rounded-none focus:outline-none focus:ring-2 focus:ring-tmmc-light/20 focus:border-tmmc-light tracking-tight text-zinc-800 transition-all cursor-pointer shadow-sm"
                      >
                        <option value="-1">-- Không ánh xạ / Bỏ chọn cột --</option>
                        {csvHeaders.map((header, idx) => (
                          <option key={idx} value={idx}>
                            Cột [{idx + 1}]: {header}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>

              <div className="pt-6 border-t border-zinc-100 flex justify-end gap-4">
                <Button variant="outline" onClick={resetImporter} className="h-12 px-6 rounded-none font-black text-zinc-650">
                  HỦY BỎ
                </Button>
                <Button onClick={executeImport} className="h-12 px-8 rounded-none font-black shadow-lg shadow-none gap-2">
                  BẮT ĐẦU NHẬP LIỆU ({csvRows.length} DÀNG) <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: Progress & logs console */}
        {step === 3 && (
          <div className="space-y-6 animate-in fade-in duration-300">
            <div className="bg-zinc-950 text-emerald-400 font-mono text-xs rounded-none p-6 md:p-8 shadow-2xl space-y-4 max-h-[420px] overflow-y-auto">
              {/* Progress and status */}
              <div className="flex items-center justify-between border-b border-zinc-900 pb-4">
                <div className="flex items-center gap-3">
                  {isLoading ? (
                    <RefreshCw className="w-5 h-5 text-blue-400 animate-spin" />
                  ) : isSuccess ? (
                    <Check className="w-5 h-5 text-emerald-500" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-rose-500" />
                  )}
                  <span className="font-bold uppercase tracking-wider">
                    {isLoading ? 'ĐANG TIẾN HÀNH THÊM DỮ LIỆU' : isSuccess ? 'NHẬP DỮ LIỆU HOÀN TẤT' : 'GẶP SỰ CỐ TRONG QUÚ TRÌNH'}
                  </span>
                </div>
                <Badge variant={isSuccess ? 'success' : isLoading ? 'warning' : 'error'}>
                  {isSuccess ? 'Xong' : isLoading ? 'Đang chạy' : 'Lỗi'}
                </Badge>
              </div>

              <div className="font-bold text-zinc-200 select-all p-2 bg-zinc-900/50 rounded-none">
                Cập nhật: {importProgress}
              </div>

              {/* Logs output */}
              <div className="space-y-1.5 font-medium select-text">
                {logMessages.map((msg, idx) => (
                  <div key={idx} className={
                    msg.includes('[LỖI') ? 'text-rose-400 font-bold' : 
                    msg.includes('[THÀNH CÔNG]') ? 'text-emerald-400 font-bold' : 'text-zinc-300'
                  }>
                    {msg}
                  </div>
                ))}
                {isLoading && (
                  <div className="text-zinc-500 animate-pulse">▋ Đang tiến hành hàng đợi...</div>
                )}
              </div>
            </div>

            {!isLoading && (
              <div className="flex justify-end pt-4 gap-4">
                <Button variant="outline" onClick={resetImporter} className="h-12 px-6 rounded-none font-black gap-1.5">
                  <RefreshCw className="w-4 h-4" /> NHẬP FILE KHÁC MỚI
                </Button>
                {isSuccess && (
                  <Button onClick={() => setStep(1)} className="h-12 px-8 rounded-none font-black bg-zinc-900 hover:bg-zinc-800 text-white">
                    QUAY LẠI TỔNG QUAN
                  </Button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </Card>
  );
};
