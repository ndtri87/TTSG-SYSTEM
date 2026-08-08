import React, { useState } from 'react';
import { Modal, Input, SearchableSelect, Button, Textarea } from './UI';
import { Plus, Trash2 } from 'lucide-react';
import { Asset, AssetCategory, PresetAsset, UserProfile, Department } from '../types';
import { getTreeSortedDepartments } from '../lib/utils';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/db';
import { useToast } from './Toast';

const DEVICE_TYPES = [
  'Máy tính để bàn', 'Laptop', 'Màn hình', 'Máy in', 'Máy scan', 'Máy photocopy', 'UPS', 'Switch', 
  'Router/Firewall', 'Access Point WiFi', 'Server', 'Storage/NAS', 'Thiết bị lưu trữ ngoài', 
  'Camera/NVR', 'Máy chấm công', 'Máy đọc mã vạch', 'Máy ký số/Token', 'Thiết bị hội nghị', 'Phần mềm/License'
].map(t => ({ label: t, value: t }));

const STATUS_TYPES = [
  'Đang sử dụng', 'Dự phòng', 'Hư hỏng', 'Chờ sửa chữa', 'Đề nghị thanh lý', 'Mất/không tìm thấy'
].map(t => ({ label: t, value: t }));

const RESULT_TYPES = [
  { label: 'Khớp', value: 'Khớp' },
  { label: 'Thừa', value: 'Thừa' },
  { label: 'Thiếu', value: 'Thiếu' },
  { label: 'Sai lệch', value: 'Sai lệch' }
];

export const AuditModal: React.FC<{ 
  isOpen: boolean; 
  onClose: () => void; 
  newAudit: any; 
  setNewAudit: (a: any) => void; 
  handleCreateAudit: (e: React.FormEvent) => void; 
  departments: Department[];
  users: UserProfile[];
  assets: Asset[];
  assetCategories: AssetCategory[];
  presetAssets: PresetAsset[];
}> = ({ isOpen, onClose, newAudit, setNewAudit, handleCreateAudit, departments, users, assets, assetCategories, presetAssets = [] }) => {
  const { showToast } = useToast();
  const [currentAsset, setCurrentAsset] = useState<any>({});
  const [assetSource, setAssetSource] = useState<'system' | 'preset'>(assets.length > 0 ? 'system' : 'preset');

  const getDescendantCategoryIds = (catIdOrName: string): string[] => {
    if (!catIdOrName) return [];
    
    // Find the category by either ID or Name
    const rootCat = assetCategories.find(c => 
      c.id === catIdOrName || 
      (c.name && c.name.toLowerCase().trim() === catIdOrName.toLowerCase().trim())
    );

    const idsAndNames = new Set<string>();
    idsAndNames.add(catIdOrName);
    
    if (rootCat) {
      idsAndNames.add(rootCat.id);
      if (rootCat.name) idsAndNames.add(rootCat.name);
      
      // BFS queue to gather all children
      const queue = [rootCat.id];
      let index = 0;
      while (index < queue.length) {
        const currentId = queue[index];
        const children = assetCategories.filter(c => c.parentId === currentId);
        for (const child of children) {
          if (!idsAndNames.has(child.id)) {
            idsAndNames.add(child.id);
            if (child.name) idsAndNames.add(child.name);
            queue.push(child.id);
          }
        }
        index++;
      }
    }
    
    return Array.from(idsAndNames);
  };

  const getFullCategoryPath = (catId: string): string => {
    const cat = assetCategories.find(c => c.id === catId);
    if (!cat) return catId || '';
    const name = cat.name || '';
    if (cat.parentId) {
      const parentPath = getFullCategoryPath(cat.parentId);
      return parentPath ? `${parentPath} > ${name}` : name;
    }
    return name;
  };

  const filteredAssets = currentAsset.deviceType
    ? assets.filter(a => {
        const allowedTargets = getDescendantCategoryIds(currentAsset.deviceType).map(v => v.toLowerCase().trim());
        const assetCatId = (a.categoryId || '').toLowerCase().trim();
        return allowedTargets.includes(assetCatId);
      })
    : assets;

  const filteredPresetAssets = currentAsset.deviceType
    ? presetAssets.filter(p => {
        const allowedTargets = getDescendantCategoryIds(currentAsset.deviceType).map(v => v.toLowerCase().trim());
        const catId = (p.categoryId || '').toLowerCase().trim();
        return allowedTargets.includes(catId);
      })
    : presetAssets;

  const mapStatusSystemToVietnamese = (status: string): string => {
    switch (status) {
      case 'available': return 'Dự phòng';
      case 'in-use': return 'Đang sử dụng';
      case 'maintenance': return 'Chờ sửa chữa';
      case 'broken': return 'Hư hỏng';
      default: return 'Đang sử dụng';
    }
  };

  const handleAssetSelect = async (val: string) => {
    if (assetSource === 'system') {
      const matchedAsset = assets.find(a => a.id === val);
      if (matchedAsset) {
        const matchedDept = departments.find(d => d.id === matchedAsset.departmentId);
        
        setCurrentAsset({
          ...currentAsset,
          deviceType: matchedAsset.categoryId,
          assetName: val,
          serialActual: matchedAsset.serialNumber || '',
          location: matchedDept ? matchedDept.name : (matchedAsset.departmentId || ''),
          userActual: matchedAsset.userId || '',
          statusActual: mapStatusSystemToVietnamese(matchedAsset.status),
          comparisonResult: 'Khớp'
        });
      } else {
        // Custom typed text or non-system name
        setCurrentAsset({
          ...currentAsset,
          assetName: val,
          comparisonResult: 'Thừa'
        });

        // Save to presets automatically if they select/type a custom name
        if (val && val.trim()) {
          if (!currentAsset.deviceType) {
            showToast('Vui lòng chọn "Loại thiết bị" trước khi nhập tên tài sản tự nhập để lưu vào mẫu sẵn!', 'warning');
          } else {
            const alreadyExists = presetAssets.some(p => p.name.toLowerCase().trim() === val.toLowerCase().trim() && p.categoryId === currentAsset.deviceType);
            if (!alreadyExists) {
              try {
                await addDoc(collection(db, 'presetAssets'), {
                  name: val.trim(),
                  categoryId: currentAsset.deviceType,
                  unit: 'Cái',
                  createdAt: serverTimestamp()
                });
                showToast(`Đã tự động thêm thiết bị mẫu "${val.trim()}" vào danh mục sẵn!`, 'success');
              } catch (e) {
                console.error("Error saving preset asset:", e);
              }
            }
          }
        }
      }
    } else {
      // Preset asset (thiết bị mẫu)
      const matchedPreset = presetAssets.find(p => p.id === val);
      if (matchedPreset) {
        setCurrentAsset({
          ...currentAsset,
          deviceType: matchedPreset.categoryId,
          assetName: matchedPreset.name,
          serialActual: '',
          location: '',
          userActual: '',
          statusActual: 'Đang sử dụng',
          comparisonResult: 'Thừa'
        });
      } else {
        // Custom typed text
        setCurrentAsset({
          ...currentAsset,
          assetName: val,
          comparisonResult: 'Thừa'
        });

        // Save to presets automatically if they select/type a custom name
        if (val && val.trim()) {
          if (!currentAsset.deviceType) {
            showToast('Vui lòng chọn "Loại thiết bị" trước khi nhập tên tài sản tự nhập để lưu vào mẫu sẵn!', 'warning');
          } else {
            const alreadyExists = presetAssets.some(p => p.name.toLowerCase().trim() === val.toLowerCase().trim() && p.categoryId === currentAsset.deviceType);
            if (!alreadyExists) {
              try {
                await addDoc(collection(db, 'presetAssets'), {
                  name: val.trim(),
                  categoryId: currentAsset.deviceType,
                  unit: 'Cái',
                  createdAt: serverTimestamp()
                });
                showToast(`Đã tự động thêm thiết bị mẫu "${val.trim()}" vào danh mục sẵn!`, 'success');
              } catch (e) {
                console.error("Error saving preset asset:", e);
              }
            }
          }
        }
      }
    }
  };

  const addAsset = () => {
    setNewAudit({...newAudit, assets: [...newAudit.assets, currentAsset]});
    setCurrentAsset({});
  };

  const removeAsset = (index: number) => {
    setNewAudit({...newAudit, assets: newAudit.assets.filter((_, i) => i !== index)});
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={newAudit.id ? "CẬP NHẬT PHIẾU KIỂM KÊ" : "THÊM PHIẾU KIỂM KÊ"} maxWidth="max-w-[1400px]">
      <form onSubmit={handleCreateAudit} className="space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Input label="Ngày kiểm kê" type="date" value={newAudit.inventoryDate} onChange={e => setNewAudit({...newAudit, inventoryDate: e.target.value})} required />
          <SearchableSelect 
            label="Khoa/Phòng kiểm kê" 
            options={getTreeSortedDepartments(departments)} 
            value={newAudit.department} 
            onChange={val => {
              const chosenDept = departments.find(d => d.id === val);
              setNewAudit({
                ...newAudit, 
                department: val,
                deptRepresentative: chosenDept?.name || ''
              });
            }} 
          />
          <Input label="Người kiểm kê" value={newAudit.auditor} readOnly />
          <Input 
            label="Đại diện khoa/phòng" 
            value={newAudit.deptRepresentative || ''} 
            onChange={e => setNewAudit({...newAudit, deptRepresentative: e.target.value})} 
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
          <Textarea 
            label="Ghi chú phiếu kiểm kê" 
            placeholder="Nhập ghi chú cho đợt kiểm kê này..." 
            value={newAudit.notes || ''} 
            onChange={e => setNewAudit({...newAudit, notes: e.target.value})} 
            rows={2}
          />
          <div className="space-y-1">
            <span className="text-xs font-bold text-zinc-500 uppercase tracking-widest block mb-1">Đính kèm biên bản có chữ ký (Ảnh minh chứng / File URL)</span>
            <Input 
              value={newAudit.signedReportUrl || ''} 
              onChange={e => setNewAudit({...newAudit, signedReportUrl: e.target.value})} 
              placeholder="Dán link ảnh / file biên bản ký tên có chữ ký..."
              className="w-full !mb-0"
            />
            {newAudit.signedReportUrl && (
              <div className="mt-2.5 flex items-center gap-3 bg-emerald-50 text-emerald-805 border border-emerald-150 p-2 rounded-none text-[10px] font-bold">
                <span className="truncate flex-1">📋 Đã liên kết: {newAudit.signedReportUrl}</span>
                <button 
                  type="button" 
                  onClick={() => setNewAudit({...newAudit, signedReportUrl: ''})}
                  className="text-rose-600 hover:text-rose-800 font-extrabold shrink-0"
                >Hủy gỡ</button>
              </div>
            )}
          </div>
        </div>

        <div className="border-t pt-4">
            <h4 className="font-bold mb-4">Nhập tài sản vào kiểm kê</h4>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-2 mb-4">
                <SearchableSelect 
                  label="Loại thiết bị" 
                  options={assetCategories.length > 0
                    ? assetCategories
                        .map(c => ({ label: getFullCategoryPath(c.id), value: c.id }))
                        .sort((a,b) => (a.label || '').localeCompare(b.label || '', 'vi', { sensitivity: 'base' }))
                    : DEVICE_TYPES} 
                  value={currentAsset.deviceType || ''} 
                  onChange={val => setCurrentAsset(prev => ({ ...prev, deviceType: val }))} 
                />
                <div className="flex flex-col gap-1.5 col-span-1">
                  <div className="flex justify-between items-center h-5">
                    <span className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Tên tài sản</span>
                    <div className="flex bg-zinc-100 rounded-none p-0.5 text-[10px] border border-zinc-200">
                      <button
                        type="button" 
                        onClick={() => {
                          setAssetSource('system');
                          setCurrentAsset(prev => ({ ...prev, assetName: '' }));
                        }}
                        className={`px-1.5 py-0.5 rounded-none font-extrabold transition-all duration-150 ${assetSource === 'system' ? 'bg-white shadow text-tmmc-light' : 'text-zinc-500 hover:text-zinc-700'}`}
                      >Hệ thống ({assets.length})</button>
                      <button
                        type="button"
                        onClick={() => {
                          setAssetSource('preset');
                          setCurrentAsset(prev => ({ ...prev, assetName: '' }));
                        }}
                        className={`px-1.5 py-0.5 rounded-none font-extrabold transition-all duration-150 ${assetSource === 'preset' ? 'bg-white shadow text-tmmc-light' : 'text-zinc-500 hover:text-zinc-700'}`}
                      >Mẫu ({presetAssets.length})</button>
                    </div>
                  </div>
                  <SearchableSelect 
                    placeholder={assetSource === 'system' ? "Chọn tài sản hệ thống..." : "Nhập tên hoặc chọn thiết bị mẫu..."}
                    options={assetSource === 'system'
                      ? filteredAssets.map(a => ({ label: `${a.name}${a.serialNumber ? ` | S/N: ${a.serialNumber}` : ''}${a.inventoryId ? ` | Mã: ${a.inventoryId}` : ''}`, value: a.id }))
                      : filteredPresetAssets.map(p => ({ label: `${p.name} (${getFullCategoryPath(p.categoryId)})`, value: p.id }))
                    } 
                    value={currentAsset.assetName || ''} 
                    onChange={handleAssetSelect} 
                  />
                </div>
                <Input label="Khu vực/vị trí thực tế" value={currentAsset.location || ''} onChange={e => setCurrentAsset({...currentAsset, location: e.target.value})} />
                <Input label="Serial thực tế" value={currentAsset.serialActual || ''} onChange={e => setCurrentAsset({...currentAsset, serialActual: e.target.value})} />
                <SearchableSelect label="Người dùng thực tế" options={users.map(u => ({label: u.displayName || u.email, value: u.uid}))} value={currentAsset.userActual || ''} onChange={val => setCurrentAsset({...currentAsset, userActual: val})} />
                <SearchableSelect label="Tình trạng thực tế" options={STATUS_TYPES} value={currentAsset.statusActual || ''} onChange={val => setCurrentAsset({...currentAsset, statusActual: val})} />
                <SearchableSelect label="KQ Đối chiếu" options={RESULT_TYPES} value={currentAsset.comparisonResult || ''} onChange={val => setCurrentAsset({...currentAsset, comparisonResult: val})} />
                <Input label="Ghi chú thiết bị" placeholder="Ghi chú riêng cho thiết bị này..." value={currentAsset.notes || ''} onChange={e => setCurrentAsset({...currentAsset, notes: e.target.value})} />
            </div>
            <div className="flex justify-end mb-4">
                <Button type="button" onClick={addAsset} className="px-6 py-2">Thêm vào phiếu</Button>
            </div>
            
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b bg-zinc-50">
                    <th className="p-2">STT</th><th className="p-2">Tên TS</th><th className="p-2">Loại</th>
                    <th className="p-2">Vị trí</th><th className="p-2">Serial</th><th className="p-2">Người dùng</th><th className="p-2">Tình trạng</th>
                    <th className="p-2">KQ</th>
                    <th className="p-2">Ghi chú thiết bị</th>
                    <th className="p-2 text-center">Hành động</th>
                  </tr>
                </thead>
                <tbody>
                  {newAudit.assets.map((asset: any, index: number) => {
                    const matchedAsset = assets.find(a => a.id === asset.assetName);
                    const matchedCategory = assetCategories.find(c => c.id === asset.deviceType);
                    const matchedUser = users.find(u => u.uid === asset.userActual);
                    return (
                      <tr key={index} className="border-b">
                        <td className="p-2">{index + 1}</td>
                        <td className="p-2 font-bold text-zinc-900">{matchedAsset ? matchedAsset.name : asset.assetName}</td>
                        <td className="p-2">{matchedCategory ? matchedCategory.name : asset.deviceType}</td>
                        <td className="p-2">{asset.location}</td>
                        <td className="p-2 font-mono">{asset.serialActual}</td>
                        <td className="p-2">{matchedUser ? (matchedUser.displayName || matchedUser.email) : asset.userActual}</td>
                        <td className="p-2">{asset.statusActual}</td>
                        <td className="p-2"><span className="font-bold">{asset.comparisonResult}</span></td>
                        <td className="p-2 text-zinc-500 truncate max-w-[150px]" title={asset.notes}>{asset.notes || '—'}</td>
                        <td className="p-2 text-center">
                          <button type="button" onClick={() => removeAsset(index)}>
                            <Trash2 className="w-4 h-4 text-red-500 hover:text-red-700 transition-colors mx-auto" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
        </div>

        <Button type="submit" variant="primary" className="w-full">Lưu phiếu kiểm kê</Button>
      </form>
    </Modal>
  );
};
