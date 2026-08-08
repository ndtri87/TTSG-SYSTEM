import React, { useState, useEffect } from 'react';
import { X, Save, Building2, Users, UserCheck, Calendar, Phone, CheckSquare, BookOpen } from 'lucide-react';
import { doc, addDoc, updateDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../../lib/db';
import { cn } from '../../lib/utils';

export type GenericModalType =
  | 'account'
  | 'contact'
  | 'lead'
  | 'meeting'
  | 'call'
  | 'task'
  | 'kb';

interface GenericCRMCrudModalProps {
  type: GenericModalType;
  initialData?: any;
  onClose: () => void;
  onShowToast: (msg: string, type: 'success' | 'error' | 'info') => void;
  currentUserName?: string;
  accountsList?: { id: string; name: string }[];
}

export const GenericCRMCrudModal: React.FC<GenericCRMCrudModalProps> = ({
  type,
  initialData,
  onClose,
  onShowToast,
  currentUserName = 'Jack Adams',
  accountsList = []
}) => {
  const [formData, setFormData] = useState<any>({});

  const csStaffNames = React.useMemo(() => {
    let list: string[] = [
      'Dung', 'Trân', 'Diễm', 'Thu', 'Tâm', 'Tỷ', 'Thoa', 'Mai', 'Bích', 'Thanh Trúc', 'Lê Hạnh', 'Jack Adams', 'Adam Powers', 'Ben Smith'
    ];
    try {
      const saved = localStorage.getItem('crm_catalogs');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && Array.isArray(parsed.cs_staff) && parsed.cs_staff.length > 0) {
          const names = parsed.cs_staff.map((item: any) => item.name).filter(Boolean);
          if (names.length > 0) {
            const merged = [...names];
            ['Jack Adams', 'Adam Powers', 'Ben Smith'].forEach((std) => {
              if (!merged.includes(std)) {
                merged.push(std);
              }
            });
            list = merged;
          }
        }
      }
    } catch (e) {
      console.error('Error parsing crm_catalogs in GenericCRMCrudModal', e);
    }
    return list;
  }, []);

  useEffect(() => {
    if (initialData) {
      setFormData({ ...initialData });
    } else {
      // Set defaults based on type
      if (type === 'account') {
        setFormData({
          name: '',
          type: 'Khách hàng',
          industry: 'Y tế & Chăm sóc sức khỏe',
          country: 'Vietnam',
          phone: '',
          email: '',
          address: '',
          assignedStaff: currentUserName,
          status: 'Hoạt động',
          notes: ''
        });
      } else if (type === 'contact') {
        setFormData({
          name: '',
          accountName: accountsList.length > 0 ? accountsList[0].name : '',
          title: 'Phụ trách Liên hệ',
          phone: '',
          email: '',
          isPrimary: false,
          notes: ''
        });
      } else if (type === 'lead') {
        setFormData({
          name: '',
          source: 'Hotline CSKH',
          serviceInterest: 'Gói khám VIP',
          phone: '',
          email: '',
          status: 'Mới',
          assignedStaff: currentUserName,
          notes: ''
        });
      } else if (type === 'meeting') {
        setFormData({
          title: '',
          date: new Date().toISOString().split('T')[0],
          time: '09:00',
          duration: '30 phút',
          location: 'Phòng Họp Bán Hàng EspoCRM',
          status: 'Lên lịch',
          attendees: currentUserName,
          notes: ''
        });
      } else if (type === 'call') {
        setFormData({
          title: 'Tư vấn hợp đồng dịch vụ',
          direction: 'Gọi ra (Outbound)',
          phone: '',
          customerName: '',
          date: new Date().toLocaleString('vi-VN'),
          duration: '05:00',
          status: 'Đã hoàn thành',
          assignedStaff: currentUserName,
          notes: ''
        });
      } else if (type === 'task') {
        setFormData({
          title: '',
          priority: 'Cao',
          status: 'Đang thực hiện',
          dueDate: new Date().toISOString().split('T')[0],
          department: 'Phòng Bán hàng & CSKH',
          assignedTo: currentUserName,
          description: ''
        });
      } else if (type === 'kb') {
        setFormData({
          title: '',
          category: 'Quy trình CSKH & Vận hành',
          content: '',
          author: currentUserName,
          updatedAt: new Date().toLocaleDateString('vi-VN')
        });
      }
    }
  }, [type, initialData, currentUserName, accountsList]);

  const getCollectionName = (t: GenericModalType) => {
    switch (t) {
      case 'account': return 'crm_accounts';
      case 'contact': return 'crm_contacts';
      case 'lead': return 'crm_leads';
      case 'meeting': return 'crm_meetings';
      case 'call': return 'crm_calls';
      case 'task': return 'crm_tasks';
      case 'kb': return 'crm_kb';
      default: return 'crm_accounts';
    }
  };

  const getTitle = () => {
    const isEdit = Boolean(initialData && initialData.id);
    const prefix = isEdit ? 'Chỉnh Sửa' : 'Thêm Mới';
    switch (type) {
      case 'account': return `${prefix} Tài Khoản (Account)`;
      case 'contact': return `${prefix} Liên Hệ (Contact)`;
      case 'lead': return `${prefix} Khách Tiềm Năng (Lead)`;
      case 'meeting': return `${prefix} Cuộc Hẹn (Meeting)`;
      case 'call': return `${prefix} Cuộc Gọi (Call)`;
      case 'task': return `${prefix} Nhiệm Vụ (Task)`;
      case 'kb': return `${prefix} Hướng Dẫn Kỹ Thuật (Knowledge Base)`;
      default: return `${prefix} Mục CRM`;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const collectionName = getCollectionName(type);

    try {
      if (initialData && initialData.id) {
        // Edit existing
        const docRef = doc(db, collectionName, initialData.id);
        await updateDoc(docRef, {
          ...formData,
          updatedAt: serverTimestamp()
        });
        onShowToast(`Đã cập nhật thành công!`, 'success');
      } else {
        // Create new
        await addDoc(collection(db, collectionName), {
          ...formData,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
        onShowToast(`Đã thêm mới thành công vào ${collectionName}!`, 'success');
      }
      onClose();
    } catch (err) {
      console.error('Error saving generic item:', err);
      onShowToast('Lưu dữ liệu thất bại', 'error');
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-none max-w-xl w-full p-5 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto text-xs">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b pb-3">
          <div className="flex items-center gap-2">
            {type === 'account' && <Building2 className="w-5 h-5 text-amber-600" />}
            {type === 'contact' && <Users className="w-5 h-5 text-blue-600" />}
            {type === 'lead' && <UserCheck className="w-5 h-5 text-emerald-600" />}
            {type === 'meeting' && <Calendar className="w-5 h-5 text-purple-600" />}
            {type === 'call' && <Phone className="w-5 h-5 text-rose-600" />}
            {type === 'task' && <CheckSquare className="w-5 h-5 text-indigo-600" />}
            {type === 'kb' && <BookOpen className="w-5 h-5 text-teal-600" />}
            <h3 className="font-extrabold text-base text-zinc-900">{getTitle()}</h3>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-zinc-100 rounded text-zinc-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Dynamic Form */}
        <form onSubmit={handleSubmit} className="space-y-3">
          {/* 1. ACCOUNT FIELDS */}
          {type === 'account' && (
            <div className="space-y-3">
              <div>
                <label className="block font-bold text-zinc-700 mb-1">Tên tài khoản / Doanh nghiệp *</label>
                <input
                  type="text"
                  required
                  value={formData.name || ''}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="VD: Công ty TNHH May Tây Hồ"
                  className="w-full p-2 bg-zinc-50 border rounded outline-none font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-zinc-700 mb-1">Phân loại</label>
                  <select
                    value={formData.type || 'Khách hàng'}
                    onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                    className="w-full p-2 bg-zinc-50 border rounded outline-none"
                  >
                    <option value="Khách hàng">Khách hàng</option>
                    <option value="Bệnh nhân">Bệnh nhân</option>
                    <option value="Đối tác">Đối tác</option>
                    <option value="Đại lý">Đại lý</option>
                    <option value="Nhà đầu tư">Nhà đầu tư</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-zinc-700 mb-1">Lĩnh vực</label>
                  <input
                    type="text"
                    value={formData.industry || ''}
                    onChange={(e) => setFormData({ ...formData, industry: e.target.value })}
                    placeholder="VD: Thời trang, Y tế, Điện máy..."
                    className="w-full p-2 bg-zinc-50 border rounded outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-zinc-700 mb-1">Điện thoại</label>
                  <input
                    type="text"
                    value={formData.phone || ''}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full p-2 bg-zinc-50 border rounded outline-none font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-zinc-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={formData.email || ''}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full p-2 bg-zinc-50 border rounded outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-zinc-700 mb-1">Địa chỉ</label>
                <input
                  type="text"
                  value={formData.address || ''}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  className="w-full p-2 bg-zinc-50 border rounded outline-none"
                />
              </div>
            </div>
          )}

          {/* 2. CONTACT FIELDS */}
          {type === 'contact' && (
            <div className="space-y-3">
              <div>
                <label className="block font-bold text-zinc-700 mb-1">Họ và Tên liên hệ *</label>
                <input
                  type="text"
                  required
                  value={formData.name || ''}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="VD: Nguyễn Văn A"
                  className="w-full p-2 bg-zinc-50 border rounded outline-none font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-zinc-700 mb-1">Thuộc Tài Khoản</label>
                  <input
                    type="text"
                    value={formData.accountName || ''}
                    onChange={(e) => setFormData({ ...formData, accountName: e.target.value })}
                    placeholder="VD: Stop & Shop"
                    className="w-full p-2 bg-zinc-50 border rounded outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-zinc-700 mb-1">Chức danh / Vai trò</label>
                  <input
                    type="text"
                    value={formData.title || ''}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    placeholder="VD: Trưởng phòng HR, Giám đốc..."
                    className="w-full p-2 bg-zinc-50 border rounded outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-zinc-700 mb-1">Điện thoại *</label>
                  <input
                    type="text"
                    required
                    value={formData.phone || ''}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full p-2 bg-zinc-50 border rounded outline-none font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-zinc-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={formData.email || ''}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full p-2 bg-zinc-50 border rounded outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* 3. LEAD FIELDS */}
          {type === 'lead' && (
            <div className="space-y-3">
              <div>
                <label className="block font-bold text-zinc-700 mb-1">Tên Khách Hàng Tiềm Năng *</label>
                <input
                  type="text"
                  required
                  value={formData.name || ''}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="VD: Trần Thị B"
                  className="w-full p-2 bg-zinc-50 border rounded outline-none font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-zinc-700 mb-1">Nguồn Tiếp Nhận</label>
                  <select
                    value={formData.source || 'Hotline CSKH'}
                    onChange={(e) => setFormData({ ...formData, source: e.target.value })}
                    className="w-full p-2 bg-zinc-50 border rounded outline-none"
                  >
                    <option value="Hotline CSKH">Hotline CSKH</option>
                    <option value="Google Review">Google Review</option>
                    <option value="Facebook Ads">Facebook Ads</option>
                    <option value="Zalo OA">Zalo OA</option>
                    <option value="Website">Website</option>
                    <option value="Giới thiệu">Giới thiệu</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-zinc-700 mb-1">Trạng thái Lead</label>
                  <select
                    value={formData.status || 'Mới'}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="w-full p-2 bg-zinc-50 border rounded outline-none"
                  >
                    <option value="Mới">Mới</option>
                    <option value="Đang tiến hành">Đang tiến hành</option>
                    <option value="Chỉ định">Chỉ định</option>
                    <option value="Đã chuyển đổi">Đã chuyển đổi</option>
                    <option value="Thùng rác">Thùng rác</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-zinc-700 mb-1">Số Điện thoại *</label>
                  <input
                    type="text"
                    required
                    value={formData.phone || ''}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full p-2 bg-zinc-50 border rounded outline-none font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-zinc-700 mb-1">Dịch vụ quan tâm</label>
                  <input
                    type="text"
                    value={formData.serviceInterest || ''}
                    onChange={(e) => setFormData({ ...formData, serviceInterest: e.target.value })}
                    placeholder="VD: Gói khám VIP, Tầm soát..."
                    className="w-full p-2 bg-zinc-50 border rounded outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* 4. MEETING FIELDS */}
          {type === 'meeting' && (
            <div className="space-y-3">
              <div>
                <label className="block font-bold text-zinc-700 mb-1">Tên / Tiêu đề cuộc hẹn *</label>
                <input
                  type="text"
                  required
                  value={formData.title || ''}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="VD: Họp trao đổi hợp đồng KSK"
                  className="w-full p-2 bg-zinc-50 border rounded outline-none font-bold"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-bold text-zinc-700 mb-1">Ngày *</label>
                  <input
                    type="text"
                    required
                    value={formData.date || ''}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                    className="w-full p-2 bg-zinc-50 border rounded outline-none font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-zinc-700 mb-1">Giờ *</label>
                  <input
                    type="text"
                    required
                    value={formData.time || '09:00'}
                    onChange={(e) => setFormData({ ...formData, time: e.target.value })}
                    className="w-full p-2 bg-zinc-50 border rounded outline-none font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-zinc-700 mb-1">Thời lượng</label>
                  <input
                    type="text"
                    value={formData.duration || '30 phút'}
                    onChange={(e) => setFormData({ ...formData, duration: e.target.value })}
                    className="w-full p-2 bg-zinc-50 border rounded outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-zinc-700 mb-1">Địa điểm</label>
                <input
                  type="text"
                  value={formData.location || ''}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  placeholder="VD: Phòng Họp A, Tầng 3"
                  className="w-full p-2 bg-zinc-50 border rounded outline-none"
                />
              </div>
            </div>
          )}

          {/* 5. CALL FIELDS */}
          {type === 'call' && (
            <div className="space-y-3">
              <div>
                <label className="block font-bold text-zinc-700 mb-1">Tiêu đề cuộc gọi *</label>
                <input
                  type="text"
                  required
                  value={formData.title || ''}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="VD: Gọi tư vấn kết quả xét nghiệm"
                  className="w-full p-2 bg-zinc-50 border rounded outline-none font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-zinc-700 mb-1">Tên Khách Hàng</label>
                  <input
                    type="text"
                    value={formData.customerName || ''}
                    onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                    className="w-full p-2 bg-zinc-50 border rounded outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-zinc-700 mb-1">Số điện thoại *</label>
                  <input
                    type="text"
                    required
                    value={formData.phone || ''}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full p-2 bg-zinc-50 border rounded outline-none font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-zinc-700 mb-1">Loại cuộc gọi</label>
                  <select
                    value={formData.direction || 'Gọi ra (Outbound)'}
                    onChange={(e) => setFormData({ ...formData, direction: e.target.value })}
                    className="w-full p-2 bg-zinc-50 border rounded outline-none"
                  >
                    <option value="Gọi ra (Outbound)">Gọi ra (Outbound)</option>
                    <option value="Gọi vào (Inbound)">Gọi vào (Inbound)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-zinc-700 mb-1">Trạng thái</label>
                  <select
                    value={formData.status || 'Đã hoàn thành'}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="w-full p-2 bg-zinc-50 border rounded outline-none"
                  >
                    <option value="Đã hoàn thành">Đã hoàn thành</option>
                    <option value="Cuộc gọi nhỡ">Cuộc gọi nhỡ</option>
                    <option value="Lên lịch gọi lại">Lên lịch gọi lại</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* 6. TASK FIELDS */}
          {type === 'task' && (
            <div className="space-y-3">
              <div>
                <label className="block font-bold text-zinc-700 mb-1">Tên Nhiệm Vụ *</label>
                <input
                  type="text"
                  required
                  value={formData.title || ''}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="VD: Xử lý hợp đồng bổ sung"
                  className="w-full p-2 bg-zinc-50 border rounded outline-none font-bold"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-bold text-zinc-700 mb-1">Ưu tiên</label>
                  <select
                    value={formData.priority || 'Cao'}
                    onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                    className="w-full p-2 bg-zinc-50 border rounded outline-none"
                  >
                    <option value="Khẩn cấp">Khẩn cấp</option>
                    <option value="Cao">Cao</option>
                    <option value="Trung bình">Trung bình</option>
                    <option value="Thấp">Thấp</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-zinc-700 mb-1">Trạng thái</label>
                  <select
                    value={formData.status || 'Đang thực hiện'}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="w-full p-2 bg-zinc-50 border rounded outline-none"
                  >
                    <option value="Chưa bắt đầu">Chưa bắt đầu</option>
                    <option value="Đang thực hiện">Đang thực hiện</option>
                    <option value="Đã hoàn thành">Đã hoàn thành</option>
                    <option value="Tạm hoãn">Tạm hoãn</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-zinc-700 mb-1">Hạn chót *</label>
                  <input
                    type="text"
                    required
                    value={formData.dueDate || ''}
                    onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                    className="w-full p-2 bg-zinc-50 border rounded outline-none font-mono"
                  />
                </div>
              </div>
            </div>
          )}

          {/* 7. KNOWLEDGE BASE FIELDS */}
          {type === 'kb' && (
            <div className="space-y-3">
              <div>
                <label className="block font-bold text-zinc-700 mb-1">Tiêu đề bài viết / Quy trình *</label>
                <input
                  type="text"
                  required
                  value={formData.title || ''}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="VD: Quy trình tiếp nhận phản ánh BHYT..."
                  className="w-full p-2 bg-zinc-50 border rounded outline-none font-bold"
                />
              </div>

              <div>
                <label className="block font-bold text-zinc-700 mb-1">Danh mục KB</label>
                <input
                  type="text"
                  value={formData.category || 'Quy trình CSKH'}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  className="w-full p-2 bg-zinc-50 border rounded outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-zinc-700 mb-1">Nội dung chi tiết *</label>
                <textarea
                  rows={6}
                  required
                  value={formData.content || ''}
                  onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                  placeholder="Ghi rõ hướng dẫn từng bước..."
                  className="w-full p-3 bg-zinc-50 border rounded outline-none leading-relaxed"
                />
              </div>
            </div>
          )}

          {/* Người phụ trách / Tác giả */}
          {type !== 'contact' && (() => {
            const currentVal = type === 'task' ? (formData.assignedTo || '') :
                               type === 'meeting' ? (formData.attendees || '') :
                               type === 'kb' ? (formData.author || '') :
                               (formData.assignedStaff || '');
            const finalOptions = [...csStaffNames];
            if (currentVal && !finalOptions.includes(currentVal)) {
              finalOptions.unshift(currentVal);
            }

            return (
              <div>
                <label className="block font-bold text-zinc-700 mb-1">
                  {type === 'kb' ? 'Tác giả' : 'Người phụ trách'}
                </label>
                <select
                  value={currentVal}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (type === 'task') {
                      setFormData({ ...formData, assignedTo: val });
                    } else if (type === 'meeting') {
                      setFormData({ ...formData, attendees: val });
                    } else if (type === 'kb') {
                      setFormData({ ...formData, author: val });
                    } else {
                      setFormData({ ...formData, assignedStaff: val });
                    }
                  }}
                  className="w-full p-2 border rounded outline-none text-xs font-bold transition-all bg-zinc-50 text-zinc-800 border-zinc-300 hover:border-zinc-400 focus:border-zinc-900 focus:bg-white cursor-pointer"
                >
                  {!currentVal && <option value="">-- Chọn {type === 'kb' ? 'tác giả' : 'người phụ trách'} --</option>}
                  {finalOptions.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
            );
          })()}

          {/* Shared Notes / Description */}
          {type !== 'kb' && (
            <div>
              <label className="block font-bold text-zinc-700 mb-1">Ghi chú / Mô tả</label>
              <textarea
                rows={2}
                value={formData.notes || formData.description || ''}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value, description: e.target.value })}
                className="w-full p-2 bg-zinc-50 border rounded outline-none"
              />
            </div>
          )}

          {/* Buttons */}
          <div className="pt-3 flex justify-end gap-2 border-t">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 border border-zinc-300 rounded font-bold text-zinc-700 hover:bg-zinc-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="flex items-center gap-1.5 px-5 py-1.5 bg-zinc-900 text-white rounded font-extrabold hover:bg-zinc-800 transition"
            >
              <Save className="w-4 h-4" />
              <span>Lưu Dữ Liệu</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
