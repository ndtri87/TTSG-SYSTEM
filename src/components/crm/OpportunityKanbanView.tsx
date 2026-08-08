import React, { useState } from 'react';
import { CRMOpportunity, CRMAccount, CRMContactRole } from '../../types';
import { Plus, X, Pencil, Trash2, Eye, Star, UserPlus, GripVertical } from 'lucide-react';
import { doc, updateDoc, deleteDoc, addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../../lib/db';

interface OpportunityKanbanViewProps {
  opportunities: CRMOpportunity[];
  accounts: CRMAccount[];
  onShowToast: (msg: string, type: 'success' | 'error' | 'info') => void;
  currentUserName?: string;
}

export const STAGES = [
  { id: 'Khảo sát', label: 'Khảo sát', color: 'bg-zinc-600', badge: 'bg-zinc-100 text-zinc-700' },
  { id: 'Trình độ chuyên môn', label: 'Trình độ chuyên môn', color: 'bg-zinc-600', badge: 'bg-zinc-100 text-zinc-700' },
  { id: 'Giá đưa ra', label: 'Giá đưa ra', color: 'bg-blue-600', badge: 'bg-blue-100 text-blue-800' },
  { id: 'Đàm phán', label: 'Đàm phán', color: 'bg-amber-600', badge: 'bg-amber-100 text-amber-800' },
  { id: 'Chốt đơn', label: 'Chốt đơn', color: 'bg-emerald-600', badge: 'bg-emerald-100 text-emerald-800' }
];

export const OpportunityKanbanView: React.FC<OpportunityKanbanViewProps> = ({
  opportunities,
  accounts,
  onShowToast,
  currentUserName = 'Jack Adams'
}) => {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<string | null>(null);

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [editingOpp, setEditingOpp] = useState<Partial<CRMOpportunity> | null>(null);
  const [viewingOpp, setViewingOpp] = useState<CRMOpportunity | null>(null);

  // Form State
  const [formData, setFormData] = useState<Partial<CRMOpportunity>>({
    name: '',
    accountName: '',
    stage: 'Khảo sát',
    amount: 0,
    closeDate: new Date().toISOString().split('T')[0],
    description: '',
    assignedStaff: currentUserName,
    team: 'Phòng Bán hàng',
    contacts: []
  });

  const [newContactName, setNewContactName] = useState('');
  const [newContactRole, setNewContactRole] = useState('Tạo quyết định');

  const handleDragStart = (e: React.DragEvent, id: string) => {
    e.dataTransfer.setData('text/plain', id);
    setDraggedId(id);
  };

  const handleDragOver = (e: React.DragEvent, stageId: string) => {
    e.preventDefault();
    if (dragOverStage !== stageId) {
      setDragOverStage(stageId);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOverStage(null);
  };

  const handleDrop = async (e: React.DragEvent, targetStage: string) => {
    e.preventDefault();
    setDragOverStage(null);
    const oppId = e.dataTransfer.getData('text/plain') || draggedId;
    if (!oppId) return;

    const opp = opportunities.find((o) => o.id === oppId);
    if (!opp || opp.stage === targetStage) return;

    try {
      // Update in Firestore
      const docRef = doc(db, 'crm_opportunities', oppId);
      await updateDoc(docRef, {
        stage: targetStage,
        updatedAt: serverTimestamp()
      });

      onShowToast(`Đã chuyển cơ hội "${opp.name}" sang giai đoạn "${targetStage}"`, 'success');
    } catch (err: any) {
      console.error('Error updating opportunity stage:', err);
      onShowToast('Cập nhật trạng thái thất bại', 'error');
    } finally {
      setDraggedId(null);
    }
  };

  const handleOpenAddModal = () => {
    setEditingOpp(null);
    setFormData({
      name: '',
      accountName: accounts.length > 0 ? accounts[0].name : '',
      stage: 'Khảo sát',
      amount: 5000,
      closeDate: new Date().toISOString().split('T')[0],
      description: '',
      assignedStaff: currentUserName,
      team: 'Phòng Bán hàng',
      contacts: [
        { name: 'Bradley Wyatt', role: 'Tạo quyết định', isPrimary: true }
      ]
    });
    setShowModal(true);
  };

  const handleOpenEditModal = (opp: CRMOpportunity) => {
    setEditingOpp(opp);
    setFormData({
      ...opp,
      contacts: opp.contacts || []
    });
    setShowModal(true);
  };

  const handleDeleteOpportunity = async (id: string, name: string) => {
    if (!window.confirm(`Bạn có chắc chắn muốn xóa cơ hội "${name}"?`)) return;
    try {
      await deleteDoc(doc(db, 'crm_opportunities', id));
      onShowToast(`Đã xóa cơ hội "${name}"`, 'success');
    } catch (err) {
      console.error(err);
      onShowToast('Xóa cơ hội thất bại', 'error');
    }
  };

  const handleAddContactToOpp = () => {
    if (!newContactName.trim()) return;
    const currentContacts = formData.contacts || [];
    const isFirst = currentContacts.length === 0;
    const updated = [
      ...currentContacts,
      { name: newContactName.trim(), role: newContactRole, isPrimary: isFirst }
    ];
    setFormData({ ...formData, contacts: updated });
    setNewContactName('');
  };

  const handleRemoveContactFromOpp = (index: number) => {
    const currentContacts = [...(formData.contacts || [])];
    currentContacts.splice(index, 1);
    setFormData({ ...formData, contacts: currentContacts });
  };

  const handleTogglePrimaryContact = (index: number) => {
    const currentContacts = (formData.contacts || []).map((c, i) => ({
      ...c,
      isPrimary: i === index
    }));
    setFormData({ ...formData, contacts: currentContacts });
  };

  const handleSaveOpportunity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name?.trim()) {
      onShowToast('Vui lòng nhập Tên cơ hội', 'error');
      return;
    }

    try {
      const payload = {
        name: formData.name.trim(),
        accountName: formData.accountName || 'Chưa gán',
        stage: formData.stage || 'Khảo sát',
        amount: Number(formData.amount) || 0,
        closeDate: formData.closeDate || 'Hôm nay',
        description: formData.description || '',
        notes: formData.description || '',
        assignedStaff: formData.assignedStaff || currentUserName,
        team: formData.team || 'Phòng Bán hàng',
        contacts: formData.contacts || [],
        updatedAt: serverTimestamp()
      };

      if (editingOpp && editingOpp.id) {
        await updateDoc(doc(db, 'crm_opportunities', editingOpp.id), payload);
        onShowToast(`Đã cập nhật cơ hội "${formData.name}"`, 'success');
      } else {
        await addDoc(collection(db, 'crm_opportunities'), {
          ...payload,
          createdAt: serverTimestamp()
        });
        onShowToast(`Đã tạo mới cơ hội "${formData.name}"`, 'success');
      }
      setShowModal(false);
    } catch (err) {
      console.error(err);
      onShowToast('Lưu cơ hội thất bại', 'error');
    }
  };

  return (
    <div className="space-y-3 text-xs">
      {/* Top Action Bar */}
      <div className="flex items-center justify-between bg-white p-3 rounded-none border border-zinc-200 shadow-2xs">
        <div className="flex items-center gap-2">
          <span className="font-extrabold text-sm text-zinc-900">Quản Lý Cơ Hội Kinh Doanh (Opportunities)</span>
          <span className="px-2 py-0.5 rounded bg-zinc-100 text-zinc-600 font-bold text-[11px]">
            {opportunities.length} cơ hội
          </span>
        </div>
        <button
          onClick={handleOpenAddModal}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 text-white rounded font-bold hover:bg-rose-700 transition"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm Cơ Hội Mới</span>
        </button>
      </div>

      {/* Kanban Board Grid */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
        {STAGES.map((col) => {
          const stageOpps = opportunities.filter((o) => o.stage === col.id || (!o.stage && col.id === 'Khảo sát'));
          const totalAmount = stageOpps.reduce((sum, o) => sum + (Number(o.amount) || 0), 0);
          const isOver = dragOverStage === col.id;

          return (
            <div
              key={col.id}
              onDragOver={(e) => handleDragOver(e, col.id)}
              onDragLeave={handleDragLeave}
              onDrop={(e) => handleDrop(e, col.id)}
              className={`bg-zinc-100/80 p-2.5 rounded-none border transition-all ${
                isOver ? 'border-rose-500 bg-rose-50/50 shadow-md ring-2 ring-rose-200' : 'border-zinc-200'
              } space-y-2.5 flex flex-col min-h-[500px]`}
            >
              {/* Stage Header */}
              <div className="pb-2 border-b border-zinc-200 space-y-1">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className={`w-2.5 h-2.5 rounded-xs ${col.color}`}></span>
                    <span className="font-black text-xs text-zinc-800 uppercase tracking-tight">{col.label}</span>
                  </div>
                  <span className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded ${col.badge}`}>
                    {stageOpps.length}
                  </span>
                </div>
                <div className="text-[11px] font-extrabold text-emerald-700 font-mono">
                  ${totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </div>
              </div>

              {/* Cards Container */}
              <div className="space-y-2 flex-1 overflow-y-auto custom-scrollbar">
                {stageOpps.map((op) => (
                  <div
                    key={op.id}
                    draggable
                    onDragStart={(e) => handleDragStart(e, op.id)}
                    className="p-3 bg-white rounded-none border border-zinc-200 shadow-2xs space-y-2 hover:shadow-md hover:border-zinc-400 transition cursor-grab active:cursor-grabbing group relative"
                  >
                    {/* Top title & price */}
                    <div className="flex items-start justify-between gap-1">
                      <div className="flex items-center gap-1">
                        <GripVertical className="w-3.5 h-3.5 text-zinc-300 group-hover:text-zinc-500 shrink-0" />
                        <h4
                          onClick={() => setViewingOpp(op)}
                          className="font-extrabold text-xs text-zinc-900 hover:text-rose-600 cursor-pointer line-clamp-2"
                        >
                          {op.name}
                        </h4>
                      </div>
                      <span className="font-extrabold text-xs text-emerald-700 font-mono shrink-0">
                        ${(Number(op.amount) || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </span>
                    </div>

                    {/* Account Name */}
                    <div className="flex items-center gap-1.5 text-[11px] text-zinc-600 font-medium">
                      <span className="w-2 h-2 bg-amber-500 inline-block rounded-xs shrink-0"></span>
                      <span className="truncate">{op.accountName || 'N/A'}</span>
                    </div>

                    {/* Footer Date & Actions */}
                    <div className="flex items-center justify-between pt-1.5 border-t border-zinc-100 text-[10px]">
                      <span className="px-1.5 py-0.5 rounded bg-zinc-100 font-mono text-zinc-600 font-medium">
                        📅 {op.closeDate || 'Th7 16'}
                      </span>

                      <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition">
                        <button
                          onClick={() => setViewingOpp(op)}
                          title="Xem Chi Tiết"
                          className="p-1 hover:bg-zinc-100 rounded text-zinc-500 hover:text-zinc-900"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleOpenEditModal(op)}
                          title="Chỉnh Sửa"
                          className="p-1 hover:bg-zinc-100 rounded text-zinc-500 hover:text-blue-600"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteOpportunity(op.id, op.name)}
                          title="Xóa"
                          className="p-1 hover:bg-zinc-100 rounded text-zinc-500 hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}

                {stageOpps.length === 0 && (
                  <div className="h-24 border-2 border-dashed border-zinc-200 rounded-none flex items-center justify-center text-zinc-400 text-[11px] font-medium">
                    Kéo thả vào đây
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* ➕ ADD / EDIT OPPORTUNITY MODAL (EspoCRM Style) */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-none max-w-2xl w-full p-5 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <span className="text-[10px] font-extrabold uppercase text-rose-600 tracking-wider">
                  {editingOpp ? 'Sửa Cơ Hội EspoCRM' : 'Thêm Mới Cơ Hội EspoCRM'}
                </span>
                <h3 className="font-extrabold text-base text-zinc-900">
                  {editingOpp ? `Sửa · Cơ hội > ${editingOpp.name}` : 'Thêm · Cơ hội'}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="p-1 hover:bg-zinc-100 rounded text-zinc-400 hover:text-zinc-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Form Body */}
            <form onSubmit={handleSaveOpportunity} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* Tên */}
                <div className="col-span-1 md:col-span-2">
                  <label className="block font-extrabold text-zinc-700 mb-1">
                    Tên *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name || ''}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="VD: Office Equipment Purchase & Installation"
                    className="w-full p-2 bg-zinc-50 border border-zinc-200 rounded font-medium focus:bg-white focus:ring-1 focus:ring-rose-500 outline-none"
                  />
                </div>

                {/* Tài khoản */}
                <div>
                  <label className="block font-extrabold text-zinc-700 mb-1">
                    Tài khoản
                  </label>
                  <select
                    value={formData.accountName || ''}
                    onChange={(e) => setFormData({ ...formData, accountName: e.target.value })}
                    className="w-full p-2 bg-zinc-50 border border-zinc-200 rounded font-medium outline-none"
                  >
                    {accounts.length > 0 ? (
                      accounts.map((acc) => (
                        <option key={acc.id} value={acc.name}>
                          {acc.name} ({acc.type || 'Khách hàng'})
                        </option>
                      ))
                    ) : (
                      <>
                        <option value="National Lumber">National Lumber</option>
                        <option value="Janeville">Janeville</option>
                        <option value="MoneyIntro">MoneyIntro</option>
                        <option value="Stop & Shop">Stop & Shop</option>
                        <option value="Stratabiz">Stratabiz</option>
                      </>
                    )}
                  </select>
                </div>

                {/* Mức (Stage) */}
                <div>
                  <label className="block font-extrabold text-zinc-700 mb-1">
                    Mức / Trạng thái
                  </label>
                  <select
                    value={formData.stage || 'Khảo sát'}
                    onChange={(e) => setFormData({ ...formData, stage: e.target.value as any })}
                    className="w-full p-2 bg-zinc-50 border border-zinc-200 rounded font-medium outline-none"
                  >
                    {STAGES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Ngày kết thúc */}
                <div>
                  <label className="block font-extrabold text-zinc-700 mb-1">
                    Ngày kết thúc *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.closeDate || ''}
                    onChange={(e) => setFormData({ ...formData, closeDate: e.target.value })}
                    placeholder="VD: Hôm nay hoặc YYYY-MM-DD"
                    className="w-full p-2 bg-zinc-50 border border-zinc-200 rounded font-medium outline-none"
                  />
                </div>

                {/* Tổng (Amount) */}
                <div>
                  <label className="block font-extrabold text-zinc-700 mb-1">
                    Tổng / Giá trị ($ USD hoặc VNĐ)
                  </label>
                  <input
                    type="number"
                    value={formData.amount || 0}
                    onChange={(e) => setFormData({ ...formData, amount: parseFloat(e.target.value) || 0 })}
                    className="w-full p-2 bg-zinc-50 border border-zinc-200 rounded font-mono font-bold text-emerald-700 outline-none"
                  />
                </div>

                {/* Người phụ trách */}
                <div>
                  <label className="block font-extrabold text-zinc-700 mb-1">
                    Người phụ trách
                  </label>
                  <select
                    value={formData.assignedStaff || currentUserName}
                    onChange={(e) => setFormData({ ...formData, assignedStaff: e.target.value })}
                    className="w-full p-2 bg-zinc-50 border border-zinc-200 rounded font-medium outline-none"
                  >
                    <option value="Jack Adams">Jack Adams</option>
                    <option value="Ben Smith">Ben Smith</option>
                    <option value="Adam Powers">Adam Powers</option>
                  </select>
                </div>

                {/* Nhóm */}
                <div>
                  <label className="block font-extrabold text-zinc-700 mb-1">
                    Nhóm
                  </label>
                  <select
                    value={formData.team || 'Phòng Bán hàng'}
                    onChange={(e) => setFormData({ ...formData, team: e.target.value })}
                    className="w-full p-2 bg-zinc-50 border border-zinc-200 rounded font-medium outline-none"
                  >
                    <option value="Phòng Bán hàng">Phòng Bán hàng</option>
                    <option value="Phòng CSKH">Phòng CSKH</option>
                    <option value="Phòng Marketing">Phòng Marketing</option>
                  </select>
                </div>
              </div>

              {/* Sổ liên lạc (Contacts Table inside Opportunity Modal) */}
              <div className="border border-zinc-200 rounded-none p-3 bg-zinc-50/50 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-black text-xs text-zinc-800 uppercase">Sổ liên lạc</span>
                  <span className="text-[10px] text-zinc-500 font-medium">Gắn liên hệ phụ trách cho cơ hội này</span>
                </div>

                {/* Existing attached contacts */}
                <div className="bg-white rounded border border-zinc-200 overflow-hidden text-[11px]">
                  <table className="w-full text-left">
                    <thead className="bg-zinc-100 text-zinc-600 font-bold border-b">
                      <tr>
                        <th className="p-2 w-8 text-center">Chính</th>
                        <th className="p-2">Tên liên hệ</th>
                        <th className="p-2">Vai trò</th>
                        <th className="p-2 w-10 text-center">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {(formData.contacts || []).map((c, idx) => (
                        <tr key={idx} className="hover:bg-zinc-50">
                          <td className="p-2 text-center">
                            <button
                              type="button"
                              onClick={() => handleTogglePrimaryContact(idx)}
                              title={c.isPrimary ? 'Liên hệ chính' : 'Đặt làm liên hệ chính'}
                              className={`p-1 rounded ${c.isPrimary ? 'text-amber-500' : 'text-zinc-300 hover:text-amber-400'}`}
                            >
                              <Star className="w-3.5 h-3.5 fill-current" />
                            </button>
                          </td>
                          <td className="p-2 font-extrabold text-zinc-900">{c.name}</td>
                          <td className="p-2 font-medium text-zinc-600">{c.role}</td>
                          <td className="p-2 text-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveContactFromOpp(idx)}
                              className="text-zinc-400 hover:text-rose-600"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                      {(formData.contacts || []).length === 0 && (
                        <tr>
                          <td colSpan={4} className="p-3 text-center text-zinc-400 font-medium text-[11px]">
                            Chưa có liên hệ nào được gắn.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Add new contact row inline */}
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={newContactName}
                    onChange={(e) => setNewContactName(e.target.value)}
                    placeholder="Nhập tên người liên hệ (VD: Bradley Wyatt)..."
                    className="flex-1 p-1.5 bg-white border border-zinc-200 rounded outline-none"
                  />
                  <select
                    value={newContactRole}
                    onChange={(e) => setNewContactRole(e.target.value)}
                    className="p-1.5 bg-white border border-zinc-200 rounded outline-none"
                  >
                    <option value="Tạo quyết định">Tạo quyết định</option>
                    <option value="Phụ thuộc">Phụ thuộc</option>
                    <option value="Người tư vấn">Người tư vấn</option>
                    <option value="Khác">Khác</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleAddContactToOpp}
                    className="flex items-center gap-1 px-2.5 py-1.5 bg-zinc-900 text-white rounded font-bold hover:bg-zinc-800 shrink-0"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Thêm</span>
                  </button>
                </div>
              </div>

              {/* Mô tả */}
              <div>
                <label className="block font-extrabold text-zinc-700 mb-1">
                  Mô tả / Ghi chú
                </label>
                <textarea
                  rows={3}
                  value={formData.description || ''}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Ghi chú thêm về cơ hội này..."
                  className="w-full p-2 bg-zinc-50 border border-zinc-200 rounded font-medium outline-none"
                />
              </div>

              {/* Actions */}
              <div className="pt-3 flex items-center justify-end gap-2 border-t">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 border border-zinc-300 rounded font-bold text-zinc-700 hover:bg-zinc-50"
                >
                  Bỏ qua
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-rose-600 text-white rounded font-extrabold hover:bg-rose-700 transition"
                >
                  Lưu
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 👁️ DETAIL VIEW MODAL */}
      {viewingOpp && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-none max-w-lg w-full p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-extrabold text-[10px]">
                  Cơ Hội: {viewingOpp.stage}
                </span>
                <h3 className="font-black text-base text-zinc-900 mt-1">{viewingOpp.name}</h3>
              </div>
              <button onClick={() => setViewingOpp(null)} className="p-1 hover:bg-zinc-100 rounded">
                <X className="w-5 h-5 text-zinc-400" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2 p-3 bg-zinc-50 rounded-none border border-zinc-200">
                <div>
                  <span className="font-bold text-zinc-500 text-[10px] block">TÀI KHOẢN:</span>
                  <span className="font-extrabold text-zinc-900">{viewingOpp.accountName}</span>
                </div>
                <div>
                  <span className="font-bold text-zinc-500 text-[10px] block">GIÁ TRỊ:</span>
                  <span className="font-black text-emerald-700 font-mono text-sm">
                    ${(Number(viewingOpp.amount) || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div>
                  <span className="font-bold text-zinc-500 text-[10px] block">NGÀY KẾT THÚC:</span>
                  <span className="font-bold text-zinc-800">{viewingOpp.closeDate}</span>
                </div>
                <div>
                  <span className="font-bold text-zinc-500 text-[10px] block">PHỤ TRÁCH:</span>
                  <span className="font-bold text-zinc-800">{viewingOpp.assignedStaff || 'Jack Adams'}</span>
                </div>
              </div>

              {viewingOpp.contacts && viewingOpp.contacts.length > 0 && (
                <div className="p-3 bg-zinc-50 rounded-none border border-zinc-200 space-y-1.5">
                  <span className="font-bold text-zinc-500 text-[10px] block uppercase">Sổ liên lạc:</span>
                  <div className="space-y-1">
                    {viewingOpp.contacts.map((c, i) => (
                      <div key={i} className="flex items-center justify-between text-xs font-medium">
                        <span className="font-bold text-zinc-900">{c.name}</span>
                        <span className="text-zinc-600 bg-white px-2 py-0.5 rounded border text-[10px]">{c.role}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {viewingOpp.description && (
                <div className="p-3 bg-zinc-50 rounded-none border border-zinc-200 space-y-1">
                  <span className="font-bold text-zinc-500 text-[10px] block uppercase">Mô tả / Ghi chú:</span>
                  <p className="text-zinc-800 whitespace-pre-wrap">{viewingOpp.description}</p>
                </div>
              )}
            </div>

            <div className="pt-3 flex justify-end gap-2 border-t">
              <button
                onClick={() => {
                  const target = viewingOpp;
                  setViewingOpp(null);
                  handleOpenEditModal(target);
                }}
                className="px-4 py-1.5 bg-zinc-900 text-white rounded font-bold hover:bg-zinc-800"
              >
                Sửa Thông Tin
              </button>
              <button
                onClick={() => setViewingOpp(null)}
                className="px-4 py-1.5 border border-zinc-300 rounded font-bold text-zinc-700 hover:bg-zinc-50"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
