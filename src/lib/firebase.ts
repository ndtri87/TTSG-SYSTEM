// TỆP LỊCH SỬ KHẢ THÍCH - BACKWARD COMPATIBLE FILE
// Để tối ưu hóa và trực quan hơn, toàn bộ mã nguồn đã được tái cấu trúc sang '/src/lib/db.ts'.
// Tệp này đóng vai trò cầu nối tương thích ngược và sẽ được thu dọn dần.

export { db, auth, handleDbError as handleFirestoreError } from './db';
