# HƯỚNG DẪN KIẾN TRÚC & PHÁT TRIỂN HỆ THỐNG (SYSTEM ARCHITECTURE GUIDE)

Chào mừng bạn đến với tài liệu hướng dẫn kỹ thuật chi tiết của hệ thống! Tài liệu này được tạo ra để đồng hành cùng bạn trong việc nắm bắt toàn vẹn mã nguồn, cơ sở dữ liệu và định hướng mở rộng ứng dụng dễ dàng về sau.

---

## 🚀 0. CHẠY ỨNG DỤNG TRÊN MÁY LOCAL (LOCAL DEV QUICKSTART)

### Lần đầu tiên (setup)
1. Cài MongoDB Community qua Homebrew (chỉ 1 lần): `brew install mongodb-community`
2. Tạo file `.env` ở thư mục gốc dự án với nội dung:
   ```
   MONGODB_URI=mongodb://127.0.0.1:27017/ttsg_db
   ```
   (Nếu không có file `.env` hoặc không set biến này, server tự động dùng JSON fallback tại `./data/` — vẫn chạy được, chỉ không khuyến khích dùng lâu dài vì không mở rộng tốt.)
3. Cài dependencies: `npm install`

### Mỗi lần muốn chạy app
1. **Khởi động MongoDB** (nếu chưa chạy sẵn dạng service):
   ```bash
   brew services start mongodb-community
   ```
   Kiểm tra đã chạy chưa: `brew services list | grep mongo` (trạng thái phải là `started`).
   > Mẹo: đăng ký qua `brew services` thì MongoDB sẽ **tự khởi động lại mỗi khi mở máy** — bước này thường chỉ cần làm 1 lần duy nhất.
2. **Khởi động server**, đứng tại thư mục gốc dự án:
   ```bash
   npm run dev
   ```
   Log hiện `Successfully connected to MongoDB!` và `Server running at http://0.0.0.0:3000` là thành công.
3. **Mở trình duyệt**: [http://localhost:3000](http://localhost:3000)
4. **Xem/sửa dữ liệu trực quan**: mở MongoDB Compass, kết nối `mongodb://127.0.0.1:27017`, chọn database `ttsg_db`.

### Dừng ứng dụng
- Server: nhấn `Ctrl + C` tại terminal đang chạy `npm run dev`.
- MongoDB (tuỳ chọn, thường không cần tắt): `brew services stop mongodb-community`

### Sự cố thường gặp
| Hiện tượng | Nguyên nhân / cách xử lý |
| :--- | :--- |
| Log báo `MONGODB_URI is not set` | Chưa tạo file `.env`, hoặc chạy lệnh không đứng đúng thư mục gốc dự án. |
| Log báo `Failed to connect to MongoDB, falling back to local JSON storage` | MongoDB chưa được khởi động — chạy `brew services start mongodb-community`. |
| `Error: listen EADDRINUSE: address already in use 0.0.0.0:3000` | Đã có 1 tiến trình `npm run dev` khác đang chạy — tìm và dừng: `lsof -tiTCP:3000 \| xargs kill -9` |
| Sau khi `git pull` báo lỗi thiếu module | Chạy lại `npm install`. |

---

## 📂 1. CẤU TRÚC THƯ CHỤC (PROJECT STRUCTURE)

Ứng dụng của chúng ta là sự kết hợp tối ưu giữa **React + Vite (Frontend)** và **Express + MongoDB (Backend)**. Các tệp tin được bố trí khoa học:

*   **`/src/lib/db.ts`** *(Mới)*: Trái tim quản trị cơ sở dữ liệu và định danh kết nối, cầu nối đồng bộ đến MongoDB qua REST API và SQLite/JSON dự phòng khi offline.
*   **`/src/components/FirebaseProvider.tsx`** *(Tên gọi cũ thuận tiện - Hiện là Cổng Database Provider)*: Quản lý vòng đời đăng nhập tài khoản nhân sự (Login, Register), lưu trữ cấu hình Profile và phân cấp phân quyền thời gian thực thời điểm khởi động.
*   **`/src/App.tsx`** : Trang nền điều hướng trung tâm, phân chia Tab làm việc lớn, nhận diện sự dồn nén dữ liệu qua thời gian thực (Real-time listener).
*   **`/src/components/AssetManagement.tsx`**: Phân hệ đồ sộ quản lý Tài sản Thiết bị (Vật tư Y tế, Máy tính, Server...), in ấn bàn giao Biên bản & phiếu nhập kho/ xuất kho, kiểm kê trực quan.
*   **`/src/components/CSVImporter.tsx`**: Công cụ nhập excel thông minh hàng loạt cho Khoa phòng, Thiết bị và Sự vụ CNTT.
*   **`/src/components/KanbanBoard.tsx`**: Bảng điều phối tác vụ kéo thả trực quan theo quy trình vận hành CNTT bệnh viện.
*   **`/src/types.ts`**: Tập hợp các Định lý Kiểu dữ liệu (TypeScript Interfaces/Enums) minh bạch, đảm bảo tự động đề xuất cú pháp (Auto-complete) tuyệt đối an toàn.

---

## 💾 2. CƠ CHẾ CƠ SỞ DỮ LIỆU KHÔNG DEPENDENCY DƯ THỪA (SELF-HOSTED DB LAYER)

Hệ thống đã loại bỏ hoàn toàn sự phụ thuộc vào các dịch vụ Firebase Cloud trả phí của bên thứ ba:
1.  **Về mặt dữ liệu**: Toàn bộ luồng đọc/ghi (`addDoc`, `updateDoc`, `query`, `onSnapshot`) được ánh xạ trực tiếp sang **MongoDB** vật lý nội bộ của máy chủ (Fallback: CSDL JSON tốc độ cao tại `./data/`).
2.  **Về mặt biên dịch**: Bạn có thể giữ từ khóa `firebase` làm định lý khai báo thư viện để tận dụng khả năng tự hoàn thiện nhắc lệnh (Type-safe IntelliSense), trong khi thời gian tải (Vite bundler) đã cấu hình định tuyến (Alias) tệp nén sang mã nguồn chạy độc lập MongoDB nội bộ của chúng ta.

---

## ⚡ 3. CHỈ DẪN QUY TẮC ĐỊNH DANH TỰ ĐỘNG PHÁT SINH (AUTO CODE GENERATOR)

Đáp ứng yêu cầu nghiệp vụ chuyên nghiệp, toàn bộ các loại mã nhận diện toàn ứng dụng được hệ thống **tự phát sinh theo cấu trúc quy chuẩn** thông qua hàm `generateSystemCode(...)` tại `@/src/lib/utils.ts`:

*   **Mã phiếu nhập kho**: **`PN-YYYYMMDD-[RAND]`** (Ví dụ: `PN-20260605-A7B8`) - Thêm giá trị kiểm chứng ngẫu nhiên tạo tính độc bản cao.
*   **Mã phiếu xuất kho/bàn giao**: **`PX-YYYYMMDD-[RAND]`** (Ví dụ: `PX-20260605-K3L9`).
*   **Mã phiếu thu hồi**: **`PT-YYYYMMDD-[RAND]`**.
*   **Mã phiếu thanh lý**: **`PTL-YYYYMMDD-[RAND]`**.
*   **Mã kiểm kê thiết bị**: **`MKK-YYYYMMDD-[RAND]`** (Ví dụ: `MKK-20260605-E2P4`).
*   **Mã Sự vụ / Sự cố CNTT**: **`INC-YYYYMMDD-[RAND]`** (Ví dụ: `INC-20260605-V8N5`).

---

## 🛠️ 4. CHỮ KÝ PHÂN QUYỀN HỆ THỐNG (ROLE & SECURITY MATRIX)

Hệ thống bảo vệ nghiêm ngặt các nghiệp vụ quan trọng dựa trên `profile.role` và hỗ trợ ghi đè quyền trực tiếp bởi Chủ sở hữu qua địa chỉ Email hoặc UID:

| Vai trò (Role) | Mô tả | Quyền hạn mặc định |
| :--- | :--- | :--- |
| **Owner (Chủ sở hữu)** | Quản trị viên tối cao bệnh viện (Đăng nhập qua `nguyendinhtri1987@gmail.com`...) | Được kiểm soát, in ấn, cấu hình bảng quyền, import/export tất cả nguồn tài nguyên. |
| **IT Staff (Kỹ sư IT)** | Kỹ sư trực hỗ trợ, thủ kho thiết bị | Thêm mới thiết bị, bàn giao, luân chuyển kho, xử lý tác vụ hỗ trợ khoa phòng. |
| **Member (Nhân viên)** | Điều dưỡng, Bác sĩ tại các Khoa phòng | Tạo yêu cầu hỗ trợ (Ticket), theo dõi trạng thái, xem tài sản được phân bố riêng tại khoa. |

---

## 💡 5. LỜI KHUYÊN CHO VIỆC PHÁT TRIỂN TIẾP THEO (DEVELOPER TIPS)

1.  **Khi thêm một Loại Tài sản mới**: Hãy vào `/src/types.ts` để khai báo bổ sung cấu trúc dán nhãn, bảo đảm trình kiểm tra cú pháp TypeScript không báo lỗi.
2.  **Khi thiết kế tính năng mới**: Nên tận dụng các khối giao diện UI nền tảng đã tối ưu sẵn trong `/src/components/UI.tsx` (như `<Card>`, `<Input>`, `<Modal>`, `<Select>`) để lưu giữ tính đồng bộ thẩm mỹ tối đa.
3.  **Lệnh kiểm tra hệ thống**:
    *   `npm run lint` để rà soát lỗi chính tả hoặc biến thiếu khai báo.
    *   `npm run build` để kiểm nghiệm tính thông suốt của khâu đóng gói sản xuất.

*Chúc bạn có những trải nghiệm phát triển tuyệt vời trên hệ thống sáng tạo này! Nếu có thêm bất kỳ câu hỏi nào, chúng tôi luôn sẵn lòng giải đáp chuyên sâu.*
