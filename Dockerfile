# ============================================================================
# GIAI ĐOẠN 1: DỰNG ỨNG DỤNG (BUILD STAGE)
# ============================================================================
FROM node:20-alpine AS builder

WORKDIR /app

# Sao chép tệp kê khai gói để cài đặt thư viện
COPY package*.json ./

# Cài đặt tất cả dependencies (bao gồm devDependencies cho việc biên dịch)
RUN npm ci

# Sao chép mã nguồn của dự án
COPY . .

# Biên dịch cả Client (Vite) và Server (using esbuild sang dist/server.cjs)
RUN npm run build

# ============================================================================
# GIAI ĐOẠN 2: CHẠY PRODUCTION (PRODUCTION RUNNER STAGE)
# ============================================================================
FROM node:20-alpine AS runner

WORKDIR /app

# Thiết lập môi trường sản xuất
ENV NODE_ENV=production

# Sao chép tệp kê khai gói
COPY package*.json ./

# Chỉ cài đặt các dependencies cần thiết cho runtime (loại bỏ devDependencies)
RUN npm ci --omit=dev

# Sao chép thư mục sản phẩm đã biên dịch ở giai đoạn trên
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/fonts ./fonts

# Tạo thư mục lưu trữ dữ liệu dạng JSON cục bộ (trong trường hợp không sử dụng MongoDB)
RUN mkdir -p /app/data

# Thiết lập cổng hoạt động mặc định cho dự án
EXPOSE 3000

# Lệnh khởi chạy ứng dụng chính thức
CMD ["node", "dist/server.cjs"]
