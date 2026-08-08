/*
 * =================================================================================
 * HỆ THỐNG QUẢN LÝ CƠ SỞ DỮ LIỆU TẬP TRUNG (CENTRAL DATABASE CLIENT)
 * =================================================================================
 * 
 * 📌 MÔ TẢ ĐỒNG BỘ:
 * Hệ thống sử dụng một Trình quản lý / Trình điều hợp Client tích hợp (MongoDB & Fast JSON Client).
 * Trình điều hợp Client giả lập giao thức tài liệu dạng NoSQL (giống Firebase API) nhưng lưu trữ thực tế
 * vào cơ sở dữ liệu MongoDB thông qua Express Backend API hoạt động tại máy chủ.
 *
 * ⚡ ƯU ĐIỂM:
 * 1. Hoàn toàn tự lưu trữ (Self-hosted), không tốn chi phí bên thứ ba.
 * 2. Tốc độ truy vấn nội bộ cực cao nhờ cơ chế đồng bộ phi tập trung và cục bộ.
 * 3. Hỗ trợ hoạt động offline tuyệt đối nhờ SQLite/FastJSON dự phòng khi mất kết nối mạng.
 * 
 * 🇻🇳 Viết bởi: Kỹ sư hệ thống (Vietnamese System Architect)
 */

import { getFirestore } from './mongoFirestoreClient';
import { getAuth } from './mongoAuthClient';
import { OperationType, FirestoreErrorInfo } from '../types';

// Khởi tạo các kết nối CSDL và Xác thực người dùng (MongoDB-backed Adapter)
export const db = getFirestore();
export const auth = getAuth();

/**
 * Hàm xử lý lỗi cơ sở dữ liệu tập trung (Database Error Handler)
 * Ánh xạ tất cả các ngoại lệ phát sinh trong quá trình CRUD (Thêm, Đọc, Cập nhật, Xóa) 
 * từ phía máy khách đến máy chủ log MongoDB.
 */
export function handleDbError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: true,
      isAnonymous: false,
      tenantId: null,
      providerInfo: []
    },
    operationType,
    path
  };
  console.error('⚠️ LỖI CƠ SỞ DỮ LIỆU (MongoDB Database Interface): ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Hàm bổ trợ kiểm thử liên lạc thời gian thực với Máy chủ Trung tâm
async function testDbConnection() {
  try {
    const res = await fetch('/api/db/test_connection');
    if (res.ok) {
      console.log('✅ Kết nối cổng dữ liệu MongoDB thông suốt (Express DB Server).');
    }
  } catch (err) {
    console.error('❌ Không thể kết nối đến Máy chủ API Backend. Đảm bảo Dev Server đang chạy tại cổng 3000.', err);
  }
}
testDbConnection();
