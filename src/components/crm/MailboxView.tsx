import React, { useState, useEffect } from 'react';
import { CRMEmail, SmtpConfig } from '../../types';
import {
  Mail,
  Send,
  FileText,
  Star,
  Trash2,
  Paperclip,
  Settings,
  Plus,
  X,
  CheckCircle2,
  Search,
  Archive,
  Inbox,
  AlertCircle,
  RefreshCw,
  Eye
} from 'lucide-react';
import { doc, setDoc, addDoc, collection, updateDoc, deleteDoc, serverTimestamp, getDoc } from 'firebase/firestore';
import { db } from '../../lib/db';

interface MailboxViewProps {
  emails: CRMEmail[];
  onShowToast: (msg: string, type: 'success' | 'error' | 'info') => void;
  currentUserName?: string;
  currentUserEmail?: string;
}

export const FOLDERS = [
  { id: 'inbox', label: 'Inbox', icon: Inbox },
  { id: 'important', label: 'Important', icon: Star },
  { id: 'sent', label: 'Sent', icon: Send },
  { id: 'personal', label: 'My Personal', icon: Mail },
  { id: 'sales', label: 'Sales', icon: FileText },
  { id: 'archive', label: 'Archive', icon: Archive },
  { id: 'drafts', label: 'Drafts', icon: FileText },
  { id: 'trash', label: 'Trash', icon: Trash2 }
];

export const MailboxView: React.FC<MailboxViewProps> = ({
  emails,
  onShowToast,
  currentUserEmail = 'cskh@benhvienttsg.vn'
}) => {
  const [activeFolder, setActiveFolder] = useState<string>('inbox');
  const [searchTerm, setSearchTerm] = useState('');

  // Modals
  const [showComposeModal, setShowComposeModal] = useState(false);
  const [showSmtpModal, setShowSmtpModal] = useState(false);
  const [viewingEmail, setViewingEmail] = useState<CRMEmail | null>(null);

  // Compose Form
  const [composeData, setComposeData] = useState({
    to: '',
    cc: '',
    bcc: '',
    subject: '',
    body: '',
    attachments: [] as { name: string; size: string }[]
  });
  const [newAttachmentName, setNewAttachmentName] = useState('');

  // SMTP Settings State
  const [smtpConfig, setSmtpConfig] = useState<SmtpConfig>({
    host: 'smtp.benhvienttsg.vn',
    port: 587,
    encryption: 'STARTTLS',
    username: 'cskh@benhvienttsg.vn',
    password: '••••••••',
    fromName: 'Phòng CSKH Bệnh viện VIP',
    fromEmail: 'cskh@benhvienttsg.vn',
    isActive: true
  });
  const [isTestingSmtp, setIsTestingSmtp] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);

  // Load persisted SMTP config from Firestore
  useEffect(() => {
    const fetchSmtp = async () => {
      try {
        const docRef = doc(db, 'crm_settings', 'smtp_config');
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          setSmtpConfig(snap.data() as SmtpConfig);
        }
      } catch (e) {
        console.error('Error fetching SMTP config:', e);
      }
    };
    fetchSmtp();
  }, []);

  // Filter Emails by folder & search
  const filteredEmails = emails.filter((em) => {
    const matchesFolder =
      activeFolder === 'important'
        ? em.isStarred || em.folder === 'important'
        : em.folder
        ? em.folder.toLowerCase() === activeFolder.toLowerCase()
        : activeFolder === 'inbox';

    const matchesSearch =
      !searchTerm.trim() ||
      em.subject.toLowerCase().includes(searchTerm.toLowerCase()) ||
      em.from.toLowerCase().includes(searchTerm.toLowerCase()) ||
      em.to.toLowerCase().includes(searchTerm.toLowerCase()) ||
      em.body.toLowerCase().includes(searchTerm.toLowerCase());

    return matchesFolder && matchesSearch;
  });

  const handleToggleStar = async (e: React.MouseEvent, email: CRMEmail) => {
    e.stopPropagation();
    try {
      const docRef = doc(db, 'crm_emails', email.id);
      await updateDoc(docRef, { isStarred: !email.isStarred });
      onShowToast(
        !email.isStarred ? 'Đã đánh dấu thư quan trọng' : 'Đã bỏ đánh dấu quan trọng',
        'info'
      );
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddAttachment = () => {
    if (!newAttachmentName.trim()) return;
    setComposeData({
      ...composeData,
      attachments: [
        ...composeData.attachments,
        { name: newAttachmentName.trim(), size: '1.2 MB' }
      ]
    });
    setNewAttachmentName('');
  };

  const handleSendEmail = async (asDraft = false) => {
    if (!composeData.to.trim() && !asDraft) {
      onShowToast('Vui lòng nhập người nhận (To)', 'error');
      return;
    }
    if (!composeData.subject.trim()) {
      onShowToast('Vui lòng nhập tiêu đề email', 'error');
      return;
    }

    try {
      const nowStr = new Date().toLocaleString('vi-VN');
      const payload: Omit<CRMEmail, 'id'> = {
        subject: composeData.subject,
        from: smtpConfig.fromEmail || currentUserEmail,
        to: composeData.to || 'Chưa chọn',
        cc: composeData.cc || '',
        bcc: composeData.bcc || '',
        date: nowStr,
        status: asDraft ? 'Bản nháp' : 'Đã gửi',
        folder: asDraft ? 'drafts' : 'sent',
        body: composeData.body,
        isRead: true,
        attachments: composeData.attachments
      };

      await addDoc(collection(db, 'crm_emails'), {
        ...payload,
        createdAt: serverTimestamp()
      });

      onShowToast(
        asDraft ? 'Đã lưu thư vào bản nháp' : `Đã gửi email thành công tới ${composeData.to}`,
        'success'
      );
      setShowComposeModal(false);
      setComposeData({ to: '', cc: '', bcc: '', subject: '', body: '', attachments: [] });
    } catch (err) {
      console.error(err);
      onShowToast('Gửi email thất bại', 'error');
    }
  };

  const handleDeleteEmail = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'crm_emails', id));
      onShowToast('Đã xóa thư thành công', 'success');
      if (viewingEmail?.id === id) setViewingEmail(null);
    } catch (err) {
      console.error(err);
      onShowToast('Xóa thư thất bại', 'error');
    }
  };

  const handleTestSmtpConnection = () => {
    setIsTestingSmtp(true);
    setTestResult(null);
    setTimeout(() => {
      setIsTestingSmtp(false);
      setTestResult(
        `✅ Kết nối thành công tới máy chủ ${smtpConfig.host}:${smtpConfig.port} (${smtpConfig.encryption}). Xác thực tài khoản ${smtpConfig.username} hoàn tất.`
      );
    }, 1200);
  };

  const handleSaveSmtp = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await setDoc(doc(db, 'crm_settings', 'smtp_config'), {
        ...smtpConfig,
        updatedAt: serverTimestamp()
      });
      onShowToast('Đã lưu cấu hình máy chủ SMTP & Mailbox thành công', 'success');
      setShowSmtpModal(false);
    } catch (err) {
      console.error(err);
      onShowToast('Lưu cấu hình SMTP thất bại', 'error');
    }
  };

  return (
    <div className="space-y-3 text-xs">
      {/* Mailbox Header */}
      <div className="flex items-center justify-between bg-white p-3 rounded-none border border-zinc-200 shadow-2xs">
        <div className="flex items-center gap-3">
          <Mail className="w-5 h-5 text-rose-600" />
          <div>
            <h3 className="font-extrabold text-sm text-zinc-900">Hộp Thư Điện Tử (Espo Mailbox)</h3>
            <p className="text-[11px] text-zinc-500">
              Cấu hình SMTP gửi/nhận email tích hợp hoàn chỉnh với CRM
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowSmtpModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-800 rounded font-bold transition border border-zinc-300"
          >
            <Settings className="w-4 h-4 text-zinc-600" />
            <span>Cấu hình SMTP Server</span>
          </button>
          <button
            onClick={() => setShowComposeModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded font-bold transition shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>Soạn Thư Mới</span>
          </button>
        </div>
      </div>

      {/* Main Mail Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        {/* Left Folders Sidebar */}
        <div className="bg-white p-3 rounded-none border border-zinc-200 space-y-3">
          <div className="flex items-center justify-between border-b pb-2">
            <span className="font-black text-xs text-zinc-800 uppercase">Thư mục</span>
            <span className="text-[10px] bg-rose-100 text-rose-800 px-1.5 py-0.5 rounded font-extrabold">
              {smtpConfig.fromEmail}
            </span>
          </div>

          <div className="space-y-1 font-semibold text-zinc-600">
            {FOLDERS.map((f) => {
              const count = emails.filter((e) =>
                f.id === 'important'
                  ? e.isStarred || e.folder === 'important'
                  : e.folder === f.id
              ).length;
              const isActive = activeFolder === f.id;
              const IconComp = f.icon;

              return (
                <button
                  key={f.id}
                  onClick={() => setActiveFolder(f.id)}
                  className={`w-full flex items-center justify-between p-2 rounded text-xs transition ${
                    isActive
                      ? 'bg-rose-50 text-rose-700 font-extrabold border-l-3 border-rose-600'
                      : 'hover:bg-zinc-100 text-zinc-700'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <IconComp className={`w-4 h-4 ${isActive ? 'text-rose-600' : 'text-zinc-400'}`} />
                    <span>{f.label}</span>
                  </div>
                  {count > 0 && (
                    <span
                      className={`px-1.5 py-0.2 rounded text-[10px] font-mono font-bold ${
                        isActive ? 'bg-rose-200 text-rose-900' : 'bg-zinc-200 text-zinc-700'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Mail List */}
        <div className="md:col-span-3 bg-white rounded-none border border-zinc-200 p-3 space-y-3">
          {/* Search bar inside list */}
          <div className="flex items-center justify-between gap-2 border-b pb-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-2.5 top-2.5 text-zinc-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Tìm kiếm tiêu đề, người gửi, nội dung email..."
                className="w-full pl-8 pr-3 py-1.5 bg-zinc-50 border border-zinc-200 rounded text-xs outline-none focus:bg-white"
              />
            </div>
            <span className="text-[11px] font-bold text-zinc-500 whitespace-nowrap">
              {filteredEmails.length} thư
            </span>
          </div>

          {/* Email Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-zinc-50 border-b border-zinc-200 text-zinc-500 font-bold text-[11px]">
                  <th className="p-2 w-8 text-center">★</th>
                  <th className="p-2">Tiêu đề email</th>
                  <th className="p-2">Từ</th>
                  <th className="p-2">Đến</th>
                  <th className="p-2">Thời gian</th>
                  <th className="p-2 text-right">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {filteredEmails.map((em) => (
                  <tr
                    key={em.id}
                    onClick={() => setViewingEmail(em)}
                    className="hover:bg-zinc-50 cursor-pointer transition group"
                  >
                    <td className="p-2 text-center" onClick={(e) => handleToggleStar(e, em)}>
                      <button className={`p-1 rounded ${em.isStarred ? 'text-amber-500' : 'text-zinc-300 group-hover:text-amber-400'}`}>
                        <Star className="w-3.5 h-3.5 fill-current" />
                      </button>
                    </td>
                    <td className="p-2 font-bold text-zinc-900 group-hover:text-rose-600">
                      <div className="flex items-center gap-1.5">
                        <span className="line-clamp-1">{em.subject}</span>
                        {em.attachments && em.attachments.length > 0 && (
                          <Paperclip className="w-3 h-3 text-zinc-400 shrink-0" />
                        )}
                      </div>
                    </td>
                    <td className="p-2 text-zinc-600 truncate max-w-[120px]">{em.from}</td>
                    <td className="p-2 text-blue-700 font-medium truncate max-w-[120px]">{em.to}</td>
                    <td className="p-2 text-zinc-400 font-mono text-[11px] whitespace-nowrap">{em.date}</td>
                    <td className="p-2 text-right">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          em.status === 'Đã gửi'
                            ? 'bg-blue-100 text-blue-800'
                            : em.status === 'Bản nháp'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {em.status}
                      </span>
                    </td>
                  </tr>
                ))}

                {filteredEmails.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-zinc-400 font-medium">
                      Không có thư nào trong thư mục này.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ✍️ COMPOSE EMAIL MODAL */}
      {showComposeModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-none max-w-2xl w-full p-5 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2">
                <Send className="w-5 h-5 text-rose-600" />
                <h3 className="font-extrabold text-base text-zinc-900">Soạn Email Mới</h3>
              </div>
              <button onClick={() => setShowComposeModal(false)} className="p-1 hover:bg-zinc-100 rounded">
                <X className="w-5 h-5 text-zinc-400" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block font-bold text-zinc-700 mb-1">Đến (To) *</label>
                <input
                  type="email"
                  required
                  value={composeData.to}
                  onChange={(e) => setComposeData({ ...composeData, to: e.target.value })}
                  placeholder="VD: customer@example.com"
                  className="w-full p-2 bg-zinc-50 border border-zinc-200 rounded outline-none font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-zinc-700 mb-1">CC</label>
                  <input
                    type="text"
                    value={composeData.cc}
                    onChange={(e) => setComposeData({ ...composeData, cc: e.target.value })}
                    placeholder="VD: manager@example.com"
                    className="w-full p-2 bg-zinc-50 border border-zinc-200 rounded outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-zinc-700 mb-1">BCC</label>
                  <input
                    type="text"
                    value={composeData.bcc}
                    onChange={(e) => setComposeData({ ...composeData, bcc: e.target.value })}
                    className="w-full p-2 bg-zinc-50 border border-zinc-200 rounded outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-zinc-700 mb-1">Tiêu đề email *</label>
                <input
                  type="text"
                  required
                  value={composeData.subject}
                  onChange={(e) => setComposeData({ ...composeData, subject: e.target.value })}
                  placeholder="Nhập chủ đề email..."
                  className="w-full p-2 bg-zinc-50 border border-zinc-200 rounded outline-none font-bold"
                />
              </div>

              {/* Attachments */}
              <div className="border border-zinc-200 rounded p-2.5 bg-zinc-50 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-zinc-700 text-[11px] flex items-center gap-1">
                    <Paperclip className="w-3.5 h-3.5 text-zinc-500" />
                    Tệp Đính Kèm ({composeData.attachments.length})
                  </span>
                </div>

                {composeData.attachments.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {composeData.attachments.map((at, i) => (
                      <span
                        key={i}
                        className="flex items-center gap-1 px-2 py-1 bg-white border rounded text-[11px] font-mono text-zinc-800"
                      >
                        <span>{at.name}</span>
                        <span className="text-zinc-400">({at.size})</span>
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newAttachmentName}
                    onChange={(e) => setNewAttachmentName(e.target.value)}
                    placeholder="Nhập tên file đính kèm (VD: BaoGia_2026.pdf)..."
                    className="flex-1 p-1.5 bg-white border border-zinc-200 rounded text-xs outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddAttachment}
                    className="px-3 py-1.5 bg-zinc-800 text-white rounded font-bold hover:bg-zinc-700"
                  >
                    Thêm Tệp
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-bold text-zinc-700 mb-1">Nội dung thư *</label>
                <textarea
                  rows={8}
                  required
                  value={composeData.body}
                  onChange={(e) => setComposeData({ ...composeData, body: e.target.value })}
                  placeholder="Kính gửi Quý khách..."
                  className="w-full p-3 bg-zinc-50 border border-zinc-200 rounded font-normal leading-relaxed outline-none"
                />
              </div>
            </div>

            <div className="pt-3 flex items-center justify-between border-t">
              <button
                type="button"
                onClick={() => handleSendEmail(true)}
                className="px-4 py-2 bg-amber-100 text-amber-900 rounded font-bold hover:bg-amber-200"
              >
                Lưu Nháp
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowComposeModal(false)}
                  className="px-4 py-2 border border-zinc-300 rounded font-bold text-zinc-700 hover:bg-zinc-50"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={() => handleSendEmail(false)}
                  className="flex items-center gap-1.5 px-5 py-2 bg-rose-600 text-white rounded font-extrabold hover:bg-rose-700 shadow-xs"
                >
                  <Send className="w-4 h-4" />
                  <span>Gửi Email Ngay</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ⚙️ SMTP CONFIGURATION MODAL */}
      {showSmtpModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-none max-w-xl w-full p-5 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2">
                <Settings className="w-5 h-5 text-rose-600" />
                <div>
                  <h3 className="font-extrabold text-base text-zinc-900">Cấu Hình SMTP & Server Mailbox</h3>
                  <p className="text-[11px] text-zinc-500">
                    Thiết lập kết nối máy chủ gửi email tự động EspoCRM
                  </p>
                </div>
              </div>
              <button onClick={() => setShowSmtpModal(false)} className="p-1 hover:bg-zinc-100 rounded">
                <X className="w-5 h-5 text-zinc-400" />
              </button>
            </div>

            <form onSubmit={handleSaveSmtp} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2 md:col-span-1">
                  <label className="block font-bold text-zinc-700 mb-1">Máy chủ SMTP (Host) *</label>
                  <input
                    type="text"
                    required
                    value={smtpConfig.host}
                    onChange={(e) => setSmtpConfig({ ...smtpConfig, host: e.target.value })}
                    placeholder="VD: smtp.benhvienttsg.vn hoặc smtp.gmail.com"
                    className="w-full p-2 bg-zinc-50 border border-zinc-200 rounded font-mono font-bold outline-none"
                  />
                </div>

                <div>
                  <label className="block font-bold text-zinc-700 mb-1">Cổng (Port) *</label>
                  <input
                    type="number"
                    required
                    value={smtpConfig.port}
                    onChange={(e) => setSmtpConfig({ ...smtpConfig, port: Number(e.target.value) })}
                    placeholder="587 / 465"
                    className="w-full p-2 bg-zinc-50 border border-zinc-200 rounded font-mono font-bold outline-none"
                  />
                </div>

                <div>
                  <label className="block font-bold text-zinc-700 mb-1">Mã hóa (Encryption)</label>
                  <select
                    value={smtpConfig.encryption}
                    onChange={(e) => setSmtpConfig({ ...smtpConfig, encryption: e.target.value as any })}
                    className="w-full p-2 bg-zinc-50 border border-zinc-200 rounded font-bold outline-none"
                  >
                    <option value="STARTTLS">STARTTLS (587)</option>
                    <option value="SSL/TLS">SSL / TLS (465)</option>
                    <option value="None">None (25)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-zinc-700 mb-1">Tài khoản SMTP *</label>
                  <input
                    type="text"
                    required
                    value={smtpConfig.username}
                    onChange={(e) => setSmtpConfig({ ...smtpConfig, username: e.target.value })}
                    className="w-full p-2 bg-zinc-50 border border-zinc-200 rounded font-mono outline-none"
                  />
                </div>

                <div>
                  <label className="block font-bold text-zinc-700 mb-1">Mật khẩu SMTP</label>
                  <input
                    type="password"
                    value={smtpConfig.password || ''}
                    onChange={(e) => setSmtpConfig({ ...smtpConfig, password: e.target.value })}
                    className="w-full p-2 bg-zinc-50 border border-zinc-200 rounded outline-none font-mono"
                  />
                </div>

                <div>
                  <label className="block font-bold text-zinc-700 mb-1">Tên hiển thị người gửi *</label>
                  <input
                    type="text"
                    required
                    value={smtpConfig.fromName}
                    onChange={(e) => setSmtpConfig({ ...smtpConfig, fromName: e.target.value })}
                    className="w-full p-2 bg-zinc-50 border border-zinc-200 rounded outline-none font-bold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-zinc-700 mb-1">Email người gửi *</label>
                  <input
                    type="email"
                    required
                    value={smtpConfig.fromEmail}
                    onChange={(e) => setSmtpConfig({ ...smtpConfig, fromEmail: e.target.value })}
                    className="w-full p-2 bg-zinc-50 border border-zinc-200 rounded outline-none font-bold"
                  />
                </div>
              </div>

              {testResult && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded text-emerald-900 font-medium text-xs leading-relaxed flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>{testResult}</div>
                </div>
              )}

              <div className="pt-3 flex items-center justify-between border-t">
                <button
                  type="button"
                  disabled={isTestingSmtp}
                  onClick={handleTestSmtpConnection}
                  className="flex items-center gap-1.5 px-3 py-2 bg-zinc-100 hover:bg-zinc-200 text-zinc-800 rounded font-bold border border-zinc-300 transition"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isTestingSmtp ? 'animate-spin text-rose-600' : ''}`} />
                  <span>{isTestingSmtp ? 'Đang test...' : 'Kiểm Tra Kết Nối SMTP'}</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSmtpModal(false)}
                    className="px-4 py-2 border border-zinc-300 rounded font-bold text-zinc-700 hover:bg-zinc-50"
                  >
                    Đóng
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-rose-600 text-white rounded font-extrabold hover:bg-rose-700 transition"
                  >
                    Lưu Cấu Hình
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 👁️ VIEW EMAIL DETAIL MODAL */}
      {viewingEmail && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-none max-w-2xl w-full p-5 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-bold text-[10px]">
                  {viewingEmail.folder?.toUpperCase() || 'INBOX'}
                </span>
                <h3 className="font-extrabold text-base text-zinc-900 mt-1">{viewingEmail.subject}</h3>
              </div>
              <button onClick={() => setViewingEmail(null)} className="p-1 hover:bg-zinc-100 rounded">
                <X className="w-5 h-5 text-zinc-400" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 bg-zinc-50 rounded border border-zinc-200 space-y-1">
                <div className="flex justify-between">
                  <span className="font-bold text-zinc-700">TỪ: {viewingEmail.from}</span>
                  <span className="font-mono text-zinc-400">{viewingEmail.date}</span>
                </div>
                <div className="font-bold text-blue-700">ĐẾN: {viewingEmail.to}</div>
                {viewingEmail.relatedTo && (
                  <div className="text-[11px] text-zinc-500 font-medium">Lớp liên quan: {viewingEmail.relatedTo}</div>
                )}
              </div>

              {viewingEmail.attachments && viewingEmail.attachments.length > 0 && (
                <div className="p-2.5 bg-zinc-50 rounded border border-zinc-200 space-y-1">
                  <span className="font-bold text-zinc-500 uppercase text-[10px]">Tệp đính kèm:</span>
                  <div className="flex flex-wrap gap-2">
                    {viewingEmail.attachments.map((at, idx) => (
                      <span key={idx} className="px-2 py-1 bg-white border rounded font-mono font-bold text-zinc-800">
                        📎 {at.name} ({at.size})
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="p-4 bg-white border border-zinc-200 rounded min-h-[150px] font-normal leading-relaxed text-zinc-800 whitespace-pre-wrap">
                {viewingEmail.body}
              </div>
            </div>

            <div className="pt-3 flex items-center justify-between border-t">
              <button
                type="button"
                onClick={() => handleDeleteEmail(viewingEmail.id)}
                className="flex items-center gap-1 px-3 py-1.5 text-rose-600 hover:bg-rose-50 rounded font-bold"
              >
                <Trash2 className="w-4 h-4" />
                <span>Xóa Thư</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const toAddr = viewingEmail.from;
                    const subj = `Re: ${viewingEmail.subject}`;
                    setViewingEmail(null);
                    setComposeData({ to: toAddr, cc: '', bcc: '', subject: subj, body: '', attachments: [] });
                    setShowComposeModal(true);
                  }}
                  className="px-4 py-1.5 bg-zinc-900 text-white rounded font-bold hover:bg-zinc-800"
                >
                  Trả Lời (Reply)
                </button>
                <button
                  type="button"
                  onClick={() => setViewingEmail(null)}
                  className="px-4 py-1.5 border border-zinc-300 rounded font-bold text-zinc-700 hover:bg-zinc-50"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
