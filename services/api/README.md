# Core Cinema Service (`services/api`)

Dịch vụ lõi của hệ thống Cinema Ticket Booking System (Express 5, Node 22 ESM, PostgreSQL 17, Knex 3).

## Chức năng
- Xác thực & phân quyền: JWT Access Token (15 phút, in-memory) + Refresh Token xoay vòng (cookie `HttpOnly`, `Secure`, `SameSite=Strict`), RBAC (`guest`, `customer`, `staff`, `manager`, `admin`), `scopeToCinema` chống IDOR.
- Quản lý nghiệp vụ rạp: cụm rạp (`cinemas`), phòng chiếu & sơ đồ ghế (`rooms`), phim & thể loại (`movies`), bảng giá & bắp nước (`pricing`), suất chiếu (`showtimes`), đặt vé & giữ ghế (`bookings`), vé điện tử & soát vé (`tickets`), thống kê báo cáo (`reports`).
- Giao tiếp dịch vụ: gọi `services/payment` và `services/notification` bằng API key, token dịch vụ Ed25519 (hạn 60s), nhận webhook ký HMAC-SHA256.
- Tài liệu hóa API: tự động sinh OpenAPI 3.1 từ Zod schema, phục vụ Swagger UI tại `/docs`.
- Trang chia sẻ SSR nhẹ (`ssr`) cho OpenGraph preview, escape toàn bộ dữ liệu động.

## Cấu trúc module (`src/modules/`)
- `auth/` — Đăng ký, xác thực email, đăng nhập, refresh token, đăng xuất, quên/đặt lại mật khẩu
- `users/` — Hồ sơ cá nhân, quản trị người dùng
- `cinemas/` — Quản lý cụm rạp
- `rooms/` — Quản lý phòng chiếu & sơ đồ ghế
- `movies/` — Quản lý phim, thể loại, tìm kiếm gợi ý (autocomplete)
- `pricing/` — Bảng giá vé & combo bắp nước
- `showtimes/` — Lập lịch & vòng đời suất chiếu (`scheduled` → `on_sale` → `started` → `completed`)
- `bookings/` — Giữ ghế, đặt vé (customer & guest), tra cứu mã đặt chỗ, hủy vé, webhook thanh toán
- `tickets/` — Vé điện tử, soát vé (check-in), danh sách khán giả
- `reports/` — Báo cáo doanh thu, số vé bán, tỉ lệ lấp đầy
- `ssr/` — Trang chia sẻ phim/suất chiếu render phía server
- `health/` — Kiểm tra trạng thái dịch vụ & CSDL (`GET /health`)

## Cách kiểm thử
```bash
npm test --workspace=@cinema/api
npm run test:coverage --workspace=@cinema/api   # Yêu cầu độ bao phủ >= 60%
```
