import React, { useState, useEffect } from 'react';
import {
  FileSpreadsheet,
  Plus,
  Search,
  Edit2,
  Trash2,
  CheckCircle2,
  ListFilter,
  Tag,
  Building,
  Users,
  AlertCircle,
  Send,
  Layers,
  Sparkles,
  ChevronRight,
  Database
} from 'lucide-react';
import { Button, Badge } from './UI';
import { useToast } from './Toast';

export interface CatalogItem {
  id: string;
  code: string;
  name: string;
  description?: string;
  group?: string;
  isSystem?: boolean;
}

export interface CatalogTable {
  id: string;
  title: string;
  icon: any;
  description: string;
  count: number;
  items: CatalogItem[];
}

const DEFAULT_CATALOGS: { [key: string]: CatalogItem[] } = {
  patient_types: [
    { id: 'pt_1', code: 'NT', name: 'Nội trú', description: 'Bệnh nhân điều trị nội trú tại lầu 6, 7, 8, 9, VIP' },
    { id: 'pt_2', code: 'XT', name: 'Ngoại trú', description: 'Bệnh nhân khám và điều trị ngoại trú lầu 1, lầu 4' },
    { id: 'pt_3', code: 'CC', name: 'Cấp cứu', description: 'Bệnh nhân tiếp nhận tại khoa Cấp cứu' }
  ],
  channels: [
    { id: 'ch_1', code: 'GG', name: 'Google review', description: 'Đánh giá trực tuyến trên Google Maps / Google Review' },
    { id: 'ch_2', code: 'HT', name: 'Hộp thư góp ý', description: 'Phiếu đóng góp ý kiến để tại các cây hộp thư' },
    { id: 'ch_3', code: 'NV', name: 'Nhân viên Bệnh viện', description: 'Phản ánh truyền đạt từ NVYT & các khoa phòng' },
    { id: 'ch_4', code: 'BV', name: 'Tại Bệnh viện', description: 'Gặp gỡ trực tiếp nhân viên CSKH tại Bệnh viện' },
    { id: 'ch_5', code: 'KS', name: 'Khảo sát', description: 'Khảo sát sự hài lòng người bệnh (mẫu QR / Giấy)' },
    { id: 'ch_6', code: 'DT', name: 'Điện thoại CS', description: 'Cuộc gọi thoại trực tiếp qua hotline CSKH' },
    { id: 'ch_7', code: 'TD', name: 'Tổng đài', description: 'Tiếp nhận qua tổng đài bệnh viện' },
    { id: 'ch_8', code: 'ZL', name: 'Zalo', description: 'Tin nhắn nhắn qua kênh Zalo OA Bệnh viện' },
    { id: 'ch_9', code: 'FB', name: 'Facebook', description: 'Fanpage Facebook Bệnh viện Tâm Trí Sài Gòn' }
  ],
  topics: [
    { id: 'tp_1', code: 'CD_1', name: '1. Chờ - Khám', group: '1. Thời gian chờ' },
    { id: 'tp_2', code: 'CD_2', name: '1. Chờ - CLS', group: '1. Thời gian chờ' },
    { id: 'tp_3', code: 'CD_3', name: '1. Chờ - Thanh toán', group: '1. Thời gian chờ' },
    { id: 'tp_4', code: 'CD_4', name: '1. Chờ - Lấy thuốc', group: '1. Thời gian chờ' },
    { id: 'tp_5', code: 'CD_5', name: '2. Chất lượng - Cấp cứu', group: '2. Chất lượng điều trị' },
    { id: 'tp_6', code: 'CD_6', name: '2. Chất lượng - Khám nội', group: '2. Chất lượng điều trị' },
    { id: 'tp_7', code: 'CD_7', name: '2. Chất lượng - Khám ngoại', group: '2. Chất lượng điều trị' },
    { id: 'tp_8', code: 'CD_8', name: '2. Chất lượng - Khám sản', group: '2. Chất lượng điều trị' },
    { id: 'tp_9', code: 'CD_9', name: '2. Chất lượng - Khám Nhi', group: '2. Chất lượng điều trị' },
    { id: 'tp_10', code: 'CD_10', name: '2. Chất lượng - Nội trú', group: '2. Chất lượng điều trị' },
    { id: 'tp_11', code: 'CD_11', name: '2. Chất lượng - Xét nghiệm', group: '2. Chất lượng điều trị' },
    { id: 'tp_12', code: 'CD_12', name: '2. Chất lượng - CĐHA', group: '2. Chất lượng điều trị' },
    { id: 'tp_13', code: 'CD_13', name: '2. Chất lượng - Căntin', group: '2. Chất lượng dịch vụ' },
    { id: 'tp_14', code: 'CD_14', name: '3. CSVC - Tiện ích cung cấp', group: '3. Cơ sở hạ tầng' },
    { id: 'tp_15', code: 'CD_15', name: '3. CSVC - Khu vực nội trú', group: '3. Cơ sở hạ tầng' },
    { id: 'tp_16', code: 'CD_16', name: '3. CSVC - Khu vực Toilet', group: '3. Cơ sở hạ tầng' },
    { id: 'tp_17', code: 'CD_17', name: '5. Giá - Khám', group: '5. Giá & Chi phí' },
    { id: 'tp_18', code: 'CD_18', name: '5. Giá - Nội trú', group: '5. Giá & Chi phí' },
    { id: 'tp_19', code: 'CD_19', name: '6. Nhân viên - Điều dưỡng', group: '6. Thái độ nhân viên' },
    { id: 'tp_20', code: 'CD_20', name: '6. Nhân viên - Bác sĩ', group: '6. Thái độ nhân viên' },
    { id: 'tp_21', code: 'CD_21', name: '7. Quy trình - Cấp cứu', group: '7. Quy trình y tế' },
    { id: 'tp_22', code: 'CD_22', name: '7. Quy trình - Nhập viện', group: '7. Quy trình y tế' },
    { id: 'tp_23', code: 'CD_23', name: '7. Quy trình - Bảo lãnh VP', group: '7. Quy trình y tế' },
    { id: 'tp_24', code: 'CD_24', name: '8. Thắc mắc - dịch vụ', group: '8. Thắc mắc' }
  ],
  departments: [
    { id: 'dp_1', code: 'K01', name: '1. Khoa VIP', description: 'Điều trị bệnh nhân nội trú VIP Lầu 9' },
    { id: 'dp_2', code: 'K02', name: '2. Khoa Nhi', description: 'Khám và điều trị Nhi khoa Lầu 6' },
    { id: 'dp_3', code: 'K03', name: '3. Khoa khám bệnh', description: 'Phòng khám ngoại trú Lầu 1' },
    { id: 'dp_4', code: 'K04', name: '4. Khoa Sản', description: 'Sản phụ khoa & Phòng sanh Lầu 2' },
    { id: 'dp_5', code: 'K05', name: '5. Khoa Xét nghiệm', description: 'Phòng xét nghiệm trung tâm' },
    { id: 'dp_6', code: 'K06', name: '6. Khoa CĐHA', description: 'Chẩn đoán hình ảnh (X-Quang, CT, Siêu âm)' },
    { id: 'dp_7', code: 'K07', name: '7. Khoa Cấp cứu', description: 'Khoa Cấp cứu Tầng trệt' },
    { id: 'dp_8', code: 'K09', name: '9. Khoa Nội', description: 'Nội tổng hợp Lầu 8' },
    { id: 'dp_9', code: 'K10', name: '10. Khoa Ngoại', description: 'Ngoại tổng hợp Lầu 7' },
    { id: 'dp_10', code: 'K11', name: '11. Khoa lọc thận', description: 'Đơn vị Lọc máu - Thận nhân tạo Lầu 3' },
    { id: 'dp_11', code: 'K12', name: '12. Khoa YHCT', description: 'Y học cổ truyền & VLTL' },
    { id: 'dp_12', code: 'K13', name: '13. Khoa Dược', description: 'Nhà thuốc & Quầy phát thuốc BHYT' },
    { id: 'dp_13', code: 'K15', name: '15. Phòng Hành chính', description: 'Bộ phận Hành chính & Cơ sở hạ tầng' },
    { id: 'dp_14', code: 'K16', name: '16. Phòng Kế toán - thu ngân', description: 'Thu ngân & Thanh toán viện phí' },
    { id: 'dp_15', code: 'K17', name: '17. Bảo vệ', description: 'Đội ngũ An ninh Bảo vệ cổng' },
    { id: 'dp_16', code: 'K18', name: '18. Vệ sinh', description: 'Đội ngũ Vệ sinh & Hộ lý' },
    { id: 'dp_17', code: 'K19', name: '19. Đơn vị nội soi tiêu hóa', description: 'Phòng Nội soi Tiêu hóa Lầu 4' }
  ],
  priorities: [
    { id: 'pr_1', code: 'P1', name: '1 - Cần phản hồi ngay', description: 'Xử lý gấp trong vòng 1-2 giờ' },
    { id: 'pr_2', code: 'P2', name: '2 - Giải quyết trong ngày', description: 'Hoàn tất xử lý trước cuối ngày' },
    { id: 'pr_3', code: 'P3', name: '3 - Hẹn giải quyết (chưa xác nhận thời gian)', description: 'Chuyển chuyên môn chờ phản hồi' },
    { id: 'pr_4', code: 'P4', name: '4 - Ghi nhận', description: 'Ghi nhận thông tin cải tiến' },
    { id: 'pr_5', code: 'P5', name: '5 - Ghi nhận', description: 'Ghi nhận đóng góp' }
  ],
  cs_staff: [
    { id: 'cs_1', code: 'CS01', name: 'Dung', description: 'Chuyên viên CSKH' },
    { id: 'cs_2', code: 'CS02', name: 'Trân', description: 'Chuyên viên CSKH' },
    { id: 'cs_3', code: 'CS03', name: 'Diễm', description: 'Chuyên viên CSKH' },
    { id: 'cs_4', code: 'CS04', name: 'Thu', description: 'Chuyên viên CSKH' },
    { id: 'cs_5', code: 'CS05', name: 'Tâm', description: 'Chuyên viên CSKH' },
    { id: 'cs_6', code: 'CS06', name: 'Tỷ', description: 'Chuyên viên CSKH' },
    { id: 'cs_7', code: 'CS07', name: 'Thoa', description: 'Chuyên viên CSKH' },
    { id: 'cs_8', code: 'CS08', name: 'Mai', description: 'Chuyên viên CSKH' },
    { id: 'cs_9', code: 'CS09', name: 'Bích', description: 'Chuyên viên CSKH' },
    { id: 'cs_10', code: 'CS10', name: 'Thanh Trúc', description: 'Chuyên viên CSKH' },
    { id: 'cs_11', code: 'CS11', name: 'Lê Hạnh', description: 'Chuyên viên CSKH' }
  ],
  statuses: [
    { id: 'st_1', code: 'KQ1', name: '1 - Đã giải quyết', description: 'Đã xử lý xong, khách hàng hài lòng' },
    { id: 'st_2', code: 'KQ2', name: '2 - Chưa giải quyết (Bệnh viện)', description: 'Đang xử lý nội bộ Bệnh viện' },
    { id: 'st_3', code: 'KQ3', name: '3 - Chưa giải quyết (Khách hàng)', description: 'Chờ phản hồi từ phía Bệnh nhân' },
    { id: 'st_4', code: 'KQ4', name: '4 - Thông tin sai', description: 'Thông tin không chính xác / không xác minh được' },
    { id: 'st_5', code: 'KQ5', name: '5 - Khách hàng kết thúc', description: 'Khách hàng tự cúp máy / kết thúc xử lý' },
    { id: 'st_6', code: 'KQ6', name: '6 - Ghi nhận', description: 'Đã lưu nhận xét khảo sát' }
  ],
  gui_statuses: [
    { id: 'gui_1', code: 'G1', name: 'Gửi', description: 'Đã gửi báo cáo Ban Giám Đốc' },
    { id: 'gui_2', code: 'G2', name: 'Gửi 1', description: 'Gửi báo cáo bổ sung đợt 1' },
    { id: 'gui_3', code: 'G3', name: 'Thoa đã gửi', description: 'Nhân viên Thoa đã gửi email báo cáo' },
    { id: 'gui_4', code: 'G4', name: 'X', description: 'Đã đóng hồ sơ' },
    { id: 'gui_5', code: 'G5', name: 'Chưa gửi', description: 'Chưa gửi báo cáo' }
  ]
};

export const CatalogManagementView: React.FC = () => {
  const { showToast } = useToast();
  const [activeCatalogKey, setActiveCatalogKey] = useState<string>('departments');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [catalogsData, setCatalogsData] = useState<{ [key: string]: CatalogItem[] }>(() => {
    try {
      const saved = localStorage.getItem('crm_catalogs');
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {
      console.error('Error loading crm_catalogs from localStorage', e);
    }
    return DEFAULT_CATALOGS;
  });

  useEffect(() => {
    try {
      localStorage.setItem('crm_catalogs', JSON.stringify(catalogsData));
    } catch (e) {
      console.error('Error saving crm_catalogs to localStorage', e);
    }
  }, [catalogsData]);

  // Modal State
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [editingItem, setEditingItem] = useState<CatalogItem | null>(null);
  const [formCode, setFormCode] = useState<string>('');
  const [formName, setFormName] = useState<string>('');
  const [formDesc, setFormDesc] = useState<string>('');
  const [formGroup, setFormGroup] = useState<string>('');

  const catalogMeta = [
    { key: 'patient_types', title: '1. Loại bệnh nhân (Đối tượng)', icon: Users, desc: 'Phân loại Nội trú, Ngoại trú, Cấp cứu' },
    { key: 'channels', title: '2. Kênh tiếp nhận', icon: Send, desc: 'Google Review, Hotline, Khảo sát, Hộp thư...' },
    { key: 'topics', title: '3. Chủ đề chính', icon: Tag, desc: 'Phân loại nhóm vấn đề (Chờ, CSVC, Giá, Nhân viên)' },
    { key: 'departments', title: '4. Khoa / Phòng liên quan', icon: Building, desc: 'Danh sách 17 khoa phòng chuyên môn' },
    { key: 'priorities', title: '5. Mức độ ưu tiên', icon: AlertCircle, desc: 'Các cấp độ ưu tiên xử lý phản ánh' },
    { key: 'cs_staff', title: '6. Chuyên viên CSKH (Tên CS)', icon: Users, desc: 'Danh sách nhân sự thuộc bộ phận CSKH' },
    { key: 'statuses', title: '7. Kết quả xử lý', icon: CheckCircle2, desc: 'Trạng thái xử lý cuối cùng của phản ánh' },
    { key: 'gui_statuses', title: '8. Trạng thái Gửi báo cáo', icon: ListFilter, desc: 'Trạng thái báo cáo gửi Ban Giám Đốc' }
  ];

  const currentMeta = catalogMeta.find((c) => c.key === activeCatalogKey) || catalogMeta[0];
  const currentItems = catalogsData[activeCatalogKey] || [];

  const filteredItems = currentItems.filter((item) =>
    searchTerm === '' ||
    item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    item.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (item.description && item.description.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const handleOpenAdd = () => {
    setEditingItem(null);
    setFormCode(`MC-${Math.floor(100 + Math.random() * 900)}`);
    setFormName('');
    setFormDesc('');
    setFormGroup('');
    setShowAddModal(true);
  };

  const handleOpenEdit = (item: CatalogItem) => {
    setEditingItem(item);
    setFormCode(item.code);
    setFormName(item.name);
    setFormDesc(item.description || '');
    setFormGroup(item.group || '');
    setShowAddModal(true);
  };

  const handleSaveItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;

    if (editingItem) {
      setCatalogsData((prev) => ({
        ...prev,
        [activeCatalogKey]: prev[activeCatalogKey].map((it) =>
          it.id === editingItem.id
            ? { ...it, code: formCode, name: formName, description: formDesc, group: formGroup }
            : it
        )
      }));
      showToast(`Đã cập nhật mục "${formName}" vào danh mục!`, 'success');
    } else {
      const newItem: CatalogItem = {
        id: `cat_${Date.now()}`,
        code: formCode || `MC-${Math.floor(100 + Math.random() * 900)}`,
        name: formName,
        description: formDesc,
        group: formGroup
      };
      setCatalogsData((prev) => ({
        ...prev,
        [activeCatalogKey]: [newItem, ...prev[activeCatalogKey]]
      }));
      showToast(`Đã thêm mới mục "${formName}" vào danh mục!`, 'success');
    }
    setShowAddModal(false);
  };

  const handleDeleteItem = (id: string, name: string) => {
    if (!window.confirm(`Bạn có chắc chắn muốn xóa mục "${name}" khỏi danh mục?`)) return;
    setCatalogsData((prev) => ({
      ...prev,
      [activeCatalogKey]: prev[activeCatalogKey].filter((it) => it.id !== id)
    }));
    showToast(`Đã xóa mục "${name}"`, 'info');
  };

  return (
    <div className="space-y-4 font-sans text-xs">
      {/* HEADER BANNER */}
      <div className="bg-white border border-zinc-200 p-4 rounded-none shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-none bg-zinc-900 text-white flex items-center justify-center font-bold shadow-xs">
            <Database className="w-5 h-5 text-amber-400" />
          </div>
          <div>
            <h2 className="text-sm font-black text-zinc-900 tracking-tight flex items-center gap-2">
              Danh mục
            </h2>
            <p className="text-[11px] text-zinc-500 font-medium">
              Quản lý danh mục chuẩn hóa cho phân hệ Chăm sóc khách hàng & Tiếp nhận Góp ý bệnh nhân
            </p>
          </div>
        </div>

        <Button
          onClick={handleOpenAdd}
          className="bg-zinc-900 hover:bg-zinc-800 text-white font-bold h-8 px-3.5 text-xs gap-1.5 cursor-pointer shadow-xs"
        >
          <Plus className="w-3.5 h-3.5" /> Thêm mới
        </Button>
      </div>

      {/* CATALOG TABS SELECTOR */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
        {catalogMeta.map((cat) => {
          const Icon = cat.icon;
          const isActive = activeCatalogKey === cat.key;
          const count = (catalogsData[cat.key] || []).length;
          return (
            <button
              key={cat.key}
              onClick={() => {
                setActiveCatalogKey(cat.key);
                setSearchTerm('');
              }}
              className={`p-2.5 rounded-none border text-left transition-all cursor-pointer flex flex-col justify-between ${
                isActive
                  ? 'bg-zinc-900 text-white border-zinc-900 shadow-sm font-bold'
                  : 'bg-white hover:bg-zinc-100 text-zinc-700 border-zinc-200 shadow-2xs'
              }`}
            >
              <div className="flex items-center justify-between w-full mb-1">
                <Icon className={`w-4 h-4 ${isActive ? 'text-amber-400' : 'text-zinc-500'}`} />
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.2 rounded font-extrabold ${
                    isActive ? 'bg-zinc-800 text-amber-300' : 'bg-zinc-100 text-zinc-700 border border-zinc-200'
                  }`}
                >
                  {count}
                </span>
              </div>
              <p className="line-clamp-2 leading-tight font-bold text-[11px]">{cat.title}</p>
            </button>
          );
        })}
      </div>

      {/* MAIN CATALOG CONTENT BOARD */}
      <div className="bg-white rounded-none border border-zinc-200 shadow-xs p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-zinc-200">
          <div className="flex items-center gap-2">
            <currentMeta.icon className="w-4 h-4 text-zinc-800" />
            <h3 className="font-extrabold text-xs text-zinc-900 uppercase tracking-wide">
              {currentMeta.title} ({filteredItems.length} mục)
            </h3>
            <span className="text-[11px] text-zinc-400 font-medium">| {currentMeta.desc}</span>
          </div>

          <div className="relative w-full sm:w-64">
            <input
              type="text"
              placeholder="Tìm kiếm trong bảng danh mục..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 bg-zinc-50 border border-zinc-200 rounded text-xs outline-none focus:bg-white focus:border-zinc-400 font-medium"
            />
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-2.5" />
          </div>
        </div>

        {/* DATA TABLE */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-zinc-50 border-b border-zinc-200 text-zinc-500 font-bold uppercase text-[10px]">
                <th className="p-2.5 w-12 text-center">STT</th>
                <th className="p-2.5 w-24">Mã danh mục</th>
                <th className="p-2.5">Tên danh mục / Giá trị</th>
                {activeCatalogKey === 'topics' && <th className="p-2.5">Phân nhóm</th>}
                <th className="p-2.5">Mô tả / Ghi chú</th>
                <th className="p-2.5 w-24 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 font-medium">
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-zinc-400 font-medium">
                    Không tìm thấy mục nào khớp với từ khóa tìm kiếm.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item, idx) => (
                  <tr key={item.id} className="hover:bg-zinc-50/80 transition">
                    <td className="p-2.5 text-center font-mono text-zinc-400">{idx + 1}</td>
                    <td className="p-2.5 font-mono font-bold text-zinc-700">{item.code}</td>
                    <td className="p-2.5 font-extrabold text-zinc-900">{item.name}</td>
                    {activeCatalogKey === 'topics' && (
                      <td className="p-2.5">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-zinc-100 text-zinc-700 border border-zinc-200">
                          {item.group || 'Khác'}
                        </span>
                      </td>
                    )}
                    <td className="p-2.5 text-zinc-600">{item.description || '-'}</td>
                    <td className="p-2.5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => handleOpenEdit(item)}
                          className="p-1 hover:bg-amber-50 text-amber-700 rounded border border-transparent hover:border-amber-200 cursor-pointer"
                          title="Sửa"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteItem(item.id, item.name)}
                          className="p-1 hover:bg-rose-50 text-rose-600 rounded border border-transparent hover:border-rose-200 cursor-pointer"
                          title="Xóa"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ADD/EDIT MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-150">
          <form onSubmit={handleSaveItem} className="bg-white rounded-none max-w-md w-full p-5 shadow-2xl space-y-3 border border-zinc-200">
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="font-extrabold text-xs text-zinc-900 uppercase flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-amber-600" />
                {editingItem ? 'Sửa mục danh mục' : 'Thêm mục mới vào danh mục'}
              </h3>
            </div>

            <div className="space-y-2">
              <div>
                <label className="block font-bold text-zinc-700 mb-1">Mã định danh (Code)</label>
                <input
                  type="text"
                  required
                  value={formCode}
                  onChange={(e) => setFormCode(e.target.value)}
                  className="w-full p-2 border border-zinc-200 rounded font-mono font-bold"
                />
              </div>

              <div>
                <label className="block font-bold text-zinc-700 mb-1">Tên mục / Giá trị *</label>
                <input
                  type="text"
                  required
                  placeholder="Nhập tên mục danh mục..."
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full p-2 border border-zinc-200 rounded font-bold"
                />
              </div>

              {activeCatalogKey === 'topics' && (
                <div>
                  <label className="block font-bold text-zinc-700 mb-1">Phân nhóm chủ đề</label>
                  <input
                    type="text"
                    placeholder="VD: 1. Thời gian chờ"
                    value={formGroup}
                    onChange={(e) => setFormGroup(e.target.value)}
                    className="w-full p-2 border border-zinc-200 rounded"
                  />
                </div>
              )}

              <div>
                <label className="block font-bold text-zinc-700 mb-1">Mô tả / Ghi chú</label>
                <textarea
                  rows={2}
                  placeholder="Ghi chú chi tiết cho mục này..."
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  className="w-full p-2 border border-zinc-200 rounded"
                ></textarea>
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t">
              <Button type="button" variant="outline" onClick={() => setShowAddModal(false)} className="cursor-pointer">
                Hủy
              </Button>
              <Button type="submit" className="bg-zinc-900 text-white hover:bg-zinc-800 font-bold cursor-pointer">
                Lưu Thay Đổi
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
