import { collection, addDoc, serverTimestamp, getDocs, query, where } from 'firebase/firestore';
import { db } from './firebase';

const csvData = `Stt,Ngày đề xuất,Ngày nhận đề xuất,Khoa/phòng yêu cầu,Người yêu cầu,Người duyệt đề xuất,Hạng mục mua sắm,Số lượng,Đơn vị tính,Tiến độ mua hàng,Ngày dự kiến xong đơn hàng,Ngày hoàn thành đơn hàng thực tế,Ghi chú
1,13/04/2026,20/04/2026,IT ,Mr. Quyền,Bác Tuấn,RAM Laptop DDR4 BUS3200 ,1,Thanh,Chưa xử lý,,,
2,13/04/2026,20/04/2026,IT ,Mr. Quyền,Bác Tuấn,USB 3.2 OTG SanDisk Ultra 32GB(SDDDC4-032G-G46),1,Cái,Chưa xử lý,,,
3,13/04/2026,20/04/2026,IT ,Mr. Quyền,Bác Tuấn,Máy tính để bàn ASUS P500MV Core i5-210H/16G DDR5/512G-SSD/,2,Bộ,Chưa xử lý,,,
4,13/04/2026,20/04/2026,IT ,Mr. Quyền,Bác Tuấn,Màn hình máy tính ASUS_VA24 DQ,2,Cái,Chưa xử lý,,,
5,13/04/2026,20/04/2026,IT ,Mr. Quyền,Bác Tuấn,Bàn làm việc,2,Cái,Chưa xử lý,,,
6,13/04/2026,20/04/2026,IT ,Mr. Quyền,Bác Tuấn,Ghế làm việc,2,Cái,Chưa xử lý,,,
7,13/04/2026,20/04/2026,IT ,Mr. Quyền,Bác Tuấn,"Hộp đựng ổ cứng 2,5 inch USB 3.0 Ugreen",1,Hộp,Chưa xử lý,,,
8,13/04/2026,20/04/2026,IT ,Mr. Quyền,Bác Tuấn,Dây rút nhựa 30cm,5,Bọc,Chưa xử lý,,,
9,13/04/2026,20/04/2026,IT ,Mr. Quyền,Bác Tuấn,Bộ phụ kiện mũi khoan/vít đa năng G1-BPK015,1,Bộ,Chưa xử lý,,,
10,13/04/2026,20/04/2026,IT ,Mr. Quyền,Bác Tuấn,Dây xoắn SWB19:(3 bọc trắng 2 bọc đen),5,Bọc,Chưa xử lý,,,
11,13/04/2026,20/04/2026,IT ,Mr. Quyền,Bác Tuấn,Tool nhấn mạng Ugreen NW252 ,1,Cái,Chưa xử lý,,,
12,13/04/2026,20/04/2026,IT ,Mr. Quyền,Bác Tuấn,Combo máy khoan và máy vít pin HUKAN CB12V-V3,1,Bộ,Chưa xử lý,,,
13,13/04/2026,20/04/2026,IT ,Mr. Quyền,Bác Tuấn,Thang nhôm gấp Nikita DL06,1,Cái,Chưa xử lý,,,`;

function parseCSV(csv: string) {
  const lines = csv.split('\n');
  const result = [];
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i]) continue;
    const currentline = [];
    let inQuotes = false;
    let start = 0;
    for (let j = 0; j < lines[i].length; j++) {
      if (lines[i][j] === '\"') inQuotes = !inQuotes;
      if (lines[i][j] === ',' && !inQuotes) {
        currentline.push(lines[i].substring(start, j).replace(/\"/g, ''));
        start = j + 1;
      }
    }
    currentline.push(lines[i].substring(start).replace(/\"/g, ''));
    
    result.push({
      stt: currentline[0],
      ngayDeXuat: currentline[1],
      ngayNhan: currentline[2],
      khoaPhong: currentline[3]?.trim(),
      nguoiYeuCau: currentline[4],
      nguoiDuyet: currentline[5],
      hangMuc: currentline[6],
      soLuong: currentline[7],
      donVi: currentline[8],
      tienDo: currentline[9],
      ghiChu: currentline[12]
    });
  }
  return result;
}

export async function syncProcurementData() {
  const items = parseCSV(csvData);
  console.log(`Found ${items.length} items to sync.`);
  
  const deptsSnap = await getDocs(collection(db, 'departments'));
  const deptsMap = new Map();
  deptsSnap.forEach(doc => {
    deptsMap.set(doc.data().name.toLowerCase(), doc.id);
  });

  let itDeptId = deptsMap.get('it') || deptsMap.get('it ') || '';
  if (!itDeptId) {
    const building = (deptsSnap.docs as any[]).find((d: any) => d.data().type === 'building');
    const floor = (deptsSnap.docs as any[]).find((d: any) => d.data().type === 'floor' && d.data().parentId === building?.id);
    
    const newDept = await addDoc(collection(db, 'departments'), {
      name: 'IT',
      type: 'unit',
      parentId: floor?.id || null,
      createdAt: serverTimestamp()
    });
    itDeptId = newDept.id;
    deptsMap.set('it', itDeptId);
  }

  let count = 0;
  for (const item of items) {
    const title = `[Mua sắm] ${item.hangMuc}`;
    const q = query(collection(db, 'tasks'), where('title', '==', title));
    const snap = await getDocs(q);
    
    if (!snap.empty) {
      console.log(`Skipping already imported: ${item.hangMuc}`);
      continue;
    }

    const deptId = deptsMap.get(item.khoaPhong?.toLowerCase()) || itDeptId;
    
    await addDoc(collection(db, 'tasks'), {
      title,
      description: `Số lượng: ${item.soLuong} ${item.donVi}\nNgười yêu cầu: ${item.nguoiYeuCau}\nNgười duyệt: ${item.nguoiDuyet}\nNgày đề xuất: ${item.ngayDeXuat}`,
      status: 'todo',
      priority: 'medium',
      category: 'Đề xuất mua sắm',
      departmentId: deptId,
      creatorId: 'system',
      requesterName: item.nguoiYeuCau,
      notes: item.ghiChu,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      commentsCount: 0,
      dueDate: null
    });
    console.log(`Imported: ${item.hangMuc}`);
    count++;
  }
  
  return count;
}
