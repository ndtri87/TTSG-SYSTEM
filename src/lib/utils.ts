import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function generateSystemCode(prefix: string): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const dateStr = `${year}${month}${day}`;
  
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let randStr = '';
  for (let i = 0; i < 4; i++) {
    randStr += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `${prefix}-${dateStr}-${randStr}`;
}

export function ensureEmail(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  if (trimmed.includes('@')) {
    return trimmed;
  }
  // Allow letters, numbers, underscores and dots for custom usernames
  return `${trimmed.toLowerCase()}@bvtamtrisaigon.com.vn`;
}

export function extractUsername(email: string | null | undefined): string {
  if (!email) return '';
  if (email.endsWith('@bvtamtrisaigon.com.vn')) {
    return email.split('@')[0];
  }
  return email;
}

export function normalizeCategory(cat: string | undefined | null): 'Phần cứng' | 'Phần mềm' | 'Nghiệp vụ' | 'Khác' {
  if (!cat) return 'Khác';
  const clean = cat.trim();
  if (clean === 'Phần cứng' || clean === 'Phần mềm' || clean === 'Nghiệp vụ' || clean === 'Khác') {
    return clean as 'Phần cứng' | 'Phần mềm' | 'Nghiệp vụ' | 'Khác';
  }
  const cleanLower = clean.toLowerCase();
  if (
    cleanLower.includes('cứng') || 
    cleanLower.includes('thiết bị') || 
    cleanLower.includes('máy in') || 
    cleanLower.includes('mạng') || 
    cleanLower.includes('wifi') || 
    cleanLower.includes('internet') || 
    cleanLower.includes('ups') || 
    cleanLower.includes('ap-') || 
    cleanLower.includes('aruba') || 
    cleanLower.includes('port mạng') || 
    cleanLower.includes('tivi')
  ) {
    return 'Phần cứng';
  }
  if (
    cleanLower.includes('mềm') || 
    cleanLower.includes('hệ thống') || 
    cleanLower.includes('emr') || 
    cleanLower.includes('chấm công') || 
    cleanLower.includes('mật khẩu') || 
    cleanLower.includes('ý lệnh') || 
    cleanLower.includes('ký số') || 
    cleanLower.includes('email') || 
    cleanLower.includes('dịch vụ') || 
    cleanLower.includes('room alert') || 
    cleanLower.includes('danh mục') || 
    cleanLower.includes('chữ ký số')
  ) {
    return 'Phần mềm';
  }
  if (
    cleanLower.includes('nghiệp vụ') || 
    cleanLower.includes('quy trình') || 
    cleanLower.includes('hướng dẫn') || 
    cleanLower.includes('hỗ trợ') || 
    cleanLower.includes('bảo hiểm') || 
    cleanLower.includes('báo cáo') || 
    cleanLower.includes('hóa đơn')
  ) {
    return 'Nghiệp vụ';
  }
  return 'Khác';
}

export function getTreeSortedDepartments(departments: { id: string; name: string; type: string; parentId?: string | null }[]): { label: string; value: string }[] {
  const sortFn = (a: any, b: any) => {
    const nameA = (a.name || '').toLowerCase();
    const nameB = (b.name || '').toLowerCase();
    const isGroundA = nameA.includes('trệt') || nameA === 'g';
    const isGroundB = nameB.includes('trệt') || nameB === 'g';
    if (isGroundA && !isGroundB) return -1;
    if (!isGroundA && isGroundB) return 1;
    return (a.name || '').localeCompare(b.name || '', 'vi', { numeric: true, sensitivity: 'base' });
  };

  const buildings = departments.filter(d => d.type === 'building').sort(sortFn);
  const floors = departments.filter(d => d.type === 'floor').sort(sortFn);
  const units = departments.filter(d => d.type === 'unit').sort(sortFn);

  const unitPaths = units.map(unit => {
    let floorNode = unit.parentId ? floors.find(f => f.id === unit.parentId) : null;
    let buildingNode = floorNode?.parentId ? buildings.find(b => b.id === floorNode.parentId) : null;
    
    // Fallback: direct building parent (e.g., floating unit)
    if (unit.parentId && !floorNode) {
      const directBuilding = buildings.find(b => b.id === unit.parentId);
      if (directBuilding) {
        buildingNode = directBuilding;
      }
    }
    
    return {
      unit,
      floor: floorNode || null,
      building: buildingNode || null
    };
  });

  // Sort flat array strictly according to tree hierarchy
  unitPaths.sort((a, b) => {
    // 1. Compare Building
    if (a.building && !b.building) return -1;
    if (!a.building && b.building) return 1;
    if (a.building && b.building) {
      const comp = sortFn(a.building, b.building);
      if (comp !== 0) return comp;
    }
    
    // 2. Compare Floor
    if (a.floor && !b.floor) return -1;
    if (!a.floor && b.floor) return 1;
    if (a.floor && b.floor) {
      const comp = sortFn(a.floor, b.floor);
      if (comp !== 0) return comp;
    }
    
    // 3. Compare Unit name
    return sortFn(a.unit, b.unit);
  });

  return unitPaths.map(p => {
    let label = '';
    if (p.building && p.floor) {
      label = `${p.building.name} > ${p.floor.name} > ${p.unit.name}`;
    } else if (p.floor) {
      label = `${p.floor.name} > ${p.unit.name}`;
    } else if (p.building) {
      label = `${p.building.name} > ${p.unit.name}`;
    } else {
      label = p.unit.name;
    }
    return {
      label,
      value: p.unit.id
    };
  });
}
