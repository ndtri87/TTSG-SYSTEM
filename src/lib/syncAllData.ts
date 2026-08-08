import { collection, addDoc, serverTimestamp, getDocs, query, where } from 'firebase/firestore';
import { db } from './firebase';
import { DepartmentType, TaskStatus, TaskPriority } from '../types';
import { DEPT_CSV, INCIDENT_CSV, PROCUREMENT_CSV } from './dataStrings';

function parseCSV(csv: string) {
  const lines = csv.split('\n');
  const result = [];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i]?.trim();
    if (!line) continue;
    const currentline = [];
    let inQuotes = false;
    let start = 0;
    for (let j = 0; j < line.length; j++) {
      if (line[j] === '\"') inQuotes = !inQuotes;
      if (line[j] === ',' && !inQuotes) {
        currentline.push(line.substring(start, j).replace(/\"/g, '').trim());
        start = j + 1;
      }
    }
    currentline.push(line.substring(start).replace(/\"/g, '').trim());
    result.push(currentline);
  }
  return result;
}

export async function syncAllData() {
  console.log("Starting full data sync...");

  // 1. Sync Departments
  const deptLines = parseCSV(DEPT_CSV);
  const deptsSnap = await getDocs(collection(db, 'departments'));
  const deptsMap = new Map<string, string>();
  
  // Use a unique compound key: type:parentId:name to prevent collisions of same-named floors/units in different buildings
  deptsSnap.forEach(d => {
    const data = d.data();
    const parentId = data.parentId || '';
    const key = `${data.type}:${parentId}:${data.name.toLowerCase().trim()}`;
    deptsMap.set(key, d.id);
  });

  const getOrCreateDept = async (name: string, type: DepartmentType, parentId: string | null = null) => {
    const parentStr = parentId || '';
    const key = `${type}:${parentStr}:${name.toLowerCase().trim()}`;
    if (deptsMap.has(key)) return deptsMap.get(key)!;
    
    const docRef = await addDoc(collection(db, 'departments'), {
      name: name.trim(),
      type,
      parentId,
      createdAt: serverTimestamp()
    });
    const id = docRef.id;
    deptsMap.set(key, id);
    return id;
  };

  const hierarchyMap = new Map<string, string>();

  for (const line of deptLines) {
    const [id, zone, floor, unit] = line;
    if (!zone || !floor || !unit) continue;

    const buildingId = await getOrCreateDept(zone, 'building');
    const floorKey = `${zone} | ${floor}`;
    let floorId: string;
    if (hierarchyMap.has(floorKey)) {
      floorId = hierarchyMap.get(floorKey)!;
    } else {
      floorId = await getOrCreateDept(floor, 'floor', buildingId);
      hierarchyMap.set(floorKey, floorId);
    }
    await getOrCreateDept(unit, 'unit', floorId);
  }

  // Refresh and load final departments for precise path-based lookup
  const finalDeptsSnap = await getDocs(collection(db, 'departments'));
  const finalDepts = finalDeptsSnap.docs.map(d => ({ id: d.id, ...d.data() } as any));

  // Find a unit department ID in a specific building and floor
  const findDeptId = (buildingName: string, floorName: string, unitName: string): string => {
    if (!buildingName || !floorName || !unitName) return 'unassigned';
    
    // 1. Find building
    const bld = finalDepts.find(d => 
      d.type === 'building' && d.name.toLowerCase().trim() === buildingName.toLowerCase().trim()
    );
    if (!bld) {
      // Fallback block mapping
      const fallbackUnt = finalDepts.find(d => 
        d.type === 'unit' && d.name.toLowerCase().trim() === unitName.toLowerCase().trim()
      );
      return fallbackUnt ? fallbackUnt.id : 'unassigned';
    }

    // 2. Find floor under building
    const flr = finalDepts.find(d => 
      d.type === 'floor' && d.parentId === bld.id && d.name.toLowerCase().trim() === floorName.toLowerCase().trim()
    );
    if (!flr) {
      const fallbackUnt = finalDepts.find(d => 
        d.type === 'unit' && d.name.toLowerCase().trim() === unitName.toLowerCase().trim()
      );
      return fallbackUnt ? fallbackUnt.id : 'unassigned';
    }

    // 3. Find unit under floor
    const unt = finalDepts.find(d => 
      d.type === 'unit' && d.parentId === flr.id && d.name.toLowerCase().trim() === unitName.toLowerCase().trim()
    );
    
    if (unt) return unt.id;

    // Final fallback: search anywhere in unit list
    const fallbackUnt = finalDepts.find(d => 
      d.type === 'unit' && d.name.toLowerCase().trim() === unitName.toLowerCase().trim()
    );
    return fallbackUnt ? fallbackUnt.id : 'unassigned';
  };

  // 2. Sync Incidents (Tasks)
  const incidentLines = parseCSV(INCIDENT_CSV);
  let incidentCount = 0;

  const usersSnap = await getDocs(collection(db, 'users'));
  const usersMap = new Map<string, string>();
  usersSnap.forEach(u => usersMap.set(u.data().displayName.toLowerCase().trim(), u.id));

  for (const line of incidentLines) {
    const [stt, incidentId, timeStr, building, floor, deptName, requester, phone, category, description, priorityStr, statusStr, handlerName, lastUpdate, notes] = line;
    if (!incidentId || incidentId === "Mã sự vụ") continue;

    const title = `[Sự vụ] ${incidentId} - ${description.substring(0, 50)}${description.length > 50 ? '...' : ''}`;
    const q = query(collection(db, 'tasks'), where('incidentId', '==', incidentId));
    const snap = await getDocs(q);
    if (!snap.empty) continue;

    const deptId = findDeptId(building, floor, deptName);
    const assigneeId = usersMap.get(handlerName.toLowerCase().trim()) || null;

    const priority: TaskPriority = 
      priorityStr === 'CAO' ? 'high' : 
      priorityStr === 'THẤP' ? 'low' : 'medium';
    
    const status: TaskStatus = 
      statusStr === 'HOÀN THÀNH' ? 'completed' :
      statusStr === 'ĐANG LÀM' ? 'doing' : 'todo';

    // Parse date from timeStr (M/D/YYYY H:mm:ss)
    let createdAtDate = new Date();
    if (timeStr) {
      const parsed = new Date(timeStr);
      if (!isNaN(parsed.getTime())) {
        createdAtDate = parsed;
      }
    }

    let mappedCategory = 'Khác';
    if (category) {
      const catLower = category.toLowerCase().trim();
      if (catLower.includes('phần cứng') || catLower.includes('máy in') || catLower.includes('mạng') || catLower.includes('thiết bị') || catLower.includes('áp chuột') || catLower.includes('ups') || catLower.includes('wifi') || catLower.includes('ap-')) {
        mappedCategory = 'Phần cứng';
      } else if (catLower.includes('phần mềm') || catLower.includes('email') || catLower.includes('emr') || catLower.includes('chấm công') || catLower.includes('mật khẩu') || catLower.includes('hệ thống') || catLower.includes('dịch vụ') || catLower.includes('room alert') || catLower.includes('ký số') || catLower.includes('danh mục')) {
        mappedCategory = 'Phần mềm';
      } else if (catLower.includes('nghiệp vụ') || catLower.includes('hỗ trợ') || catLower.includes('theo dõi')) {
        mappedCategory = 'Nghiệp vụ';
      } else {
        mappedCategory = 'Khác';
      }
    }

    await addDoc(collection(db, 'tasks'), {
      incidentId,
      title,
      description,
      status,
      priority,
      category: mappedCategory,
      departmentId: deptId,
      creatorId: 'system',
      assigneeId,
      requesterName: requester,
      requesterPhone: phone,
      notes,
      createdAt: createdAtDate,
      updatedAt: serverTimestamp(),
      commentsCount: 0,
      dueDate: null
    });
    incidentCount++;
  }

  // 3. Sync Procurement (Bỏ đồng bộ Mua Sắm theo yêu cầu của người dùng)
  let procurementCount = 0;
  console.log("Procurement sync is disabled by user request.");

  return { incidentCount, procurementCount };
}

