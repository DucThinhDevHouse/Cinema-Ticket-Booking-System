# Cinema Ticket Booking System

Nền tảng đặt vé xem phim trực tuyến cho chuỗi rạp chiếu phim tại Việt Nam, xây dựng theo kiến trúc hướng dịch vụ (SOA).

## Cấu trúc thư mục

```text
.
├── frontend/                 # Front-end SPA (React 19, Vite, React Router, TanStack Query 5, Tailwind CSS 4, Recharts)
├── backend/
│   ├── api/                  # Core Cinema Service (Express 5, Auth JWT/Refresh, RBAC/IDOR, Admin CRUD, Booking, OpenAPI 3.1)
│   ├── payment/              # Mock Payment Service (Express 5, PostgreSQL 17, HMAC webhook)
│   └── notification/         # Notification & E-Ticket Service (Express 5, Nodemailer/Mailpit, QR code)
├── db/
│   ├── init/                 # Script khởi tạo PostgreSQL (init-databases.sql)
│   ├── migrations/           # Knex migrations (booking core + auth & audit)
│   ├── seeds/                # Dữ liệu mẫu & tài khoản demo
│   └── README.md             # Thông tin kết nối DB, cấu trúc bảng & hướng dẫn cài đặt DB
├── packages/
│   └── shared/               # Zod 4 schemas, constants, pure domain helpers dùng chung FE/BE
├── e2e/                      # Kiểm thử End-to-End bằng Playwright
├── docs/                     # Đặc tả OpenAPI (Redocly), sơ đồ kiến trúc, tài liệu báo cáo
├── .env.example              # Mẫu biến môi trường (copy sang .env khi chạy cục bộ)
└── docker-compose.yml        # Chạy toàn bộ hệ thống cục bộ
```

## Yêu cầu môi trường

- Node.js >= 22 LTS
- PostgreSQL 17 (hoặc Docker & Docker Compose)

## Hướng dẫn cài đặt & chạy nhanh

1. Tạo tệp `.env` từ mẫu:
   ```bash
   cp .env.example .env
   ```
2. Xem chi tiết cấu hình & cài đặt cơ sở dữ liệu tại [`db/README.md`](./db/README.md).
3. Khởi chạy toàn bộ hệ thống bằng Docker Compose:
   ```bash
   docker compose up --build
   ```
   Hoặc chạy cục bộ sau khi khởi động PostgreSQL:
   ```bash
   npm install
   npm run db:migrate
   npm run db:seed
   npm run dev:api
   npm run dev:web
   ```
4. Truy cập các dịch vụ:
   - **Frontend SPA**: `http://localhost:5173`
   - **Core API & Swagger UI**: `http://localhost:4000/docs`
   - **Payment Service**: `http://localhost:4001/docs`
   - **Notification Service**: `http://localhost:4002/docs`
   - **Mailpit (hộp thư giả lập)**: `http://localhost:8025`

## Tài khoản demo (sau khi chạy seed)

| Vai trò | Email | Mật khẩu | Ghi chú |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@cinema.vn` | `Admin@123` | Toàn quyền hệ thống |
| **Manager** | `manager@cinema.vn` | `Manager@123` | Quản lý cụm rạp #1 |
| **Staff** | `staff@cinema.vn` | `Staff@123` | Nhân viên soát vé cụm rạp #1 |
| **Customer** | `customer@cinema.vn` | `Customer@123` | Khách hàng đã xác thực email |
| **Guest** | *(Không cần đăng nhập)* | — | Đặt vé & tra cứu bằng mã đặt chỗ |

## Kiểm thử

```bash
npm test                # Chạy unit, integration, component tests
npm run test:coverage   # Kiểm tra độ bao phủ backend/api (>= 60%)
npm run test:e2e        # Chạy Playwright E2E trên Docker Compose
npm run openapi:lint    # Kiểm tra chuẩn đặc tả OpenAPI 3.1
```
