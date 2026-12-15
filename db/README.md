# Cơ sở dữ liệu — Cinema Ticket Booking System

Thư mục `db/` tập trung toàn bộ tài nguyên cơ sở dữ liệu PostgreSQL 17 (Knex 3) của hệ thống:

```text
db/
├── init/
│   └── init-databases.sql                             # Khởi tạo các DB tách biệt (Database-per-Service)
├── migrations/
│   ├── 20261208090000_create_booking_core_tables.js   # Bảng rạp, phòng, ghế, phim, suất chiếu, đặt vé
│   └── 20261208100000_create_auth_and_audit_tables.js # Bảng người dùng, refresh token, xác thực, audit log
├── seeds/
│   ├── 01_booking_sample_data.js                      # Dữ liệu mẫu rạp, phòng, ghế, phim, suất chiếu, combo
│   └── 02_auth_demo_users.js                          # 4 tài khoản demo (admin, manager, staff, customer)
└── README.md                                          # Tài liệu cấu hình & kết nối DB
```

---

## 1. Thông tin kết nối Database (Môi trường cục bộ)

| Tham số | Giá trị mặc định (Local / `.env`) | Giá trị trong Docker Network |
| :--- | :--- | :--- |
| **DBMS** | PostgreSQL 17 | PostgreSQL 17 (`postgres:17-alpine`) |
| **Host** | `localhost` | `postgres` |
| **Port** | `5432` | `5432` |
| **User** | `cinema_user` | `cinema_user` |
| **Password** | `change_me_local_dev_password` | `change_me_local_dev_password` |
| **Timezone** | `Asia/Ho_Chi_Minh` | `Asia/Ho_Chi_Minh` |
| **Core API DB** | `cinema_api` | `cinema_api` |
| **Test DB** | `cinema_api_test` | `cinema_api_test` |
| **Payment DB** | `cinema_payment` | `cinema_payment` |
| **Notification DB** | `cinema_notification` | `cinema_notification` |

### Chuỗi kết nối mẫu (`DATABASE_URL`)

```env
API_DATABASE_URL=postgres://cinema_user:change_me_local_dev_password@localhost:5432/cinema_api
API_TEST_DATABASE_URL=postgres://cinema_user:change_me_local_dev_password@localhost:5432/cinema_api_test
PAYMENT_DATABASE_URL=postgres://cinema_user:change_me_local_dev_password@localhost:5432/cinema_payment
NOTIFICATION_DATABASE_URL=postgres://cinema_user:change_me_local_dev_password@localhost:5432/cinema_notification
```

---

## 2. Cấu trúc bảng (Core API — `cinema_api`)

### Nhóm Xác thực, Phân quyền & Nhật ký
- `users`: `id`, `email` (unique), `password_hash`, `full_name`, `phone`, `role` (`customer`, `staff`, `manager`, `admin`), `cinema_id` (FK → `cinemas`), `is_verified`, `is_locked`, `created_at`, `updated_at`.
- `refresh_tokens`: `id`, `user_id` (FK → `users`), `family_id`, `token_hash` (SHA-256 unique), `expires_at`, `revoked_at`, `replaced_by_hash`, `user_agent`, `ip_address`, `created_at`.
- `email_verification_tokens`: token xác thực email (lưu dạng băm).
- `password_reset_tokens`: token đặt lại mật khẩu (lưu dạng băm).
- `audit_logs`: ghi nhận thao tác quan trọng (`user_id`, `action`, `resource`, `resource_id`, `metadata`, `ip_address`).

### Nhóm Rạp, Phim, Lịch chiếu & Đặt vé
- `cinemas`, `rooms`, `seats` (unique `(room_id, seat_code)`).
- `genres`, `movies`, `movie_genres`.
- `price_rules`, `concessions`.
- `showtimes` (index `(movie_id, start_time)`, `(cinema_id, start_time)`, `(status, start_time)`).
- `seat_holds` (giữ ghế tạm thời, unique `(showtime_id, seat_id)`).
- `bookings`, `booking_seats` (unique `(showtime_id, seat_id)`), `booking_concessions`, `idempotency_keys`.

---

## 3. Hướng dẫn cài đặt & kết nối DB

### Cách 1: Dùng Docker Compose (Khuyên dùng)
```bash
cp .env.example .env
docker compose up --build
```
Docker sẽ tự động chạy `db/init/init-databases.sql`, tạo 4 database và chạy `npm run db:migrate`.

### Cách 2: Dùng PostgreSQL cài trực tiếp trên máy (Windows / Linux / macOS)
1. Đảm bảo dịch vụ PostgreSQL đang chạy trên cổng `5432`.
2. Tạo user và database:
   ```sql
   CREATE USER cinema_user WITH PASSWORD 'change_me_local_dev_password' CREATEDB;
   ```
   Sau đó chạy file khởi tạo:
   ```bash
   psql -U postgres -f db/init/init-databases.sql
   ```
3. Kiểm tra tệp `.env` ở thư mục gốc dự án (đã được tạo sẵn từ `.env.example`, sử dụng host `localhost:5432`).
4. Chạy migration và seed dữ liệu mẫu:
   ```bash
   npm run db:migrate
   npm run db:seed
   ```

---

## 4. Tài khoản demo sau khi chạy Seed (`02_auth_demo_users.js`)

| Vai trò | Email | Mật khẩu | Phạm vi |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@cinema.vn` | `Admin@123` | Toàn quyền hệ thống |
| **Manager** | `manager@cinema.vn` | `Manager@123` | Quản lý cụm rạp #1 (`scopeToCinema`) |
| **Staff** | `staff@cinema.vn` | `Staff@123` | Soát vé cụm rạp #1 |
| **Customer** | `customer@cinema.vn` | `Customer@123` | Khách hàng đã xác thực email |
