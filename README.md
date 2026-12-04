# Cinema Ticket Booking System

Nền tảng đặt vé xem phim trực tuyến cho chuỗi rạp chiếu phim tại Việt Nam, xây dựng theo kiến trúc hướng dịch vụ (SOA).

## Kiến trúc tổng quan

```text
.
├── apps/
│   └── web/                  # Front-end SPA (React 19, Vite, React Router 8, TanStack Query 5, Tailwind CSS 4, shadcn/ui)
├── services/
│   ├── api/                  # Core Cinema Service (Express 5, PostgreSQL 17, Knex 3, OpenAPI 3.1, SSR share page)
│   ├── payment/              # Mock Payment Service (Express 5, PostgreSQL 17, HMAC webhook)
│   └── notification/         # Notification & E-Ticket Service (Express 5, Nodemailer/Mailpit, QR code)
├── packages/
│   └── shared/               # Zod 4 schemas, constants, pure domain helpers dùng chung FE/BE
├── e2e/                      # Kiểm thử End-to-End bằng Playwright
├── docker/                   # Script khởi tạo PostgreSQL (database-per-service)
├── docs/                     # Đặc tả OpenAPI (Redocly), sơ đồ kiến trúc, tài liệu báo cáo
└── docker-compose.yml        # Chạy toàn bộ hệ thống cục bộ
```

## Yêu cầu môi trường

- Node.js >= 22 LTS
- Docker & Docker Compose

## Hướng dẫn cài đặt & chạy nhanh

1. Sao chép tệp biến môi trường mẫu:
   ```bash
   cp .env.example .env
   ```
2. Khởi chạy toàn bộ hệ thống bằng Docker Compose:
   ```bash
   docker compose up --build
   ```
3. Truy cập các dịch vụ:
   - **Web SPA**: `http://localhost:5173`
   - **Core API & Swagger UI**: `http://localhost:4000/docs`
   - **Payment Service**: `http://localhost:4001/docs`
   - **Notification Service**: `http://localhost:4002/docs`
   - **Mailpit (hộp thư giả lập)**: `http://localhost:8025`

## Tài khoản demo (sau khi chạy seed)

| Vai trò | Email | Mật khẩu | Ghi chú |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@cinema.local` | `Admin@123456` | Toàn quyền hệ thống |
| **Manager** | `manager.q1@cinema.local` | `Manager@123456` | Quản lý cụm rạp Quận 1 |
| **Staff** | `staff.q1@cinema.local` | `Staff@123456` | Nhân viên soát vé cụm rạp Quận 1 |
| **Customer** | `customer@cinema.local` | `Customer@123456` | Khách hàng đã xác thực email |
| **Guest** | *(Không cần đăng nhập)* | — | Đặt vé & tra cứu bằng mã đặt chỗ |

## Kiểm thử

```bash
npm test                # Chạy unit, integration, component tests
npm run test:coverage   # Kiểm tra độ bao phủ services/api (>= 60%)
npm run test:e2e        # Chạy Playwright E2E trên Docker Compose
npm run openapi:lint    # Kiểm tra chuẩn đặc tả OpenAPI 3.1
```
