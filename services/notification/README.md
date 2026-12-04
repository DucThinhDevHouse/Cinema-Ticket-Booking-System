# Notification & E-Ticket Service (`services/notification`)

Dịch vụ gửi email và sinh mã QR vé điện tử (Express 5, PostgreSQL 17, Knex 3, Nodemailer + Mailpit, `qrcode`).

## Chức năng
- Gửi email xác thực tài khoản và đặt lại mật khẩu.
- Tạo mã QR vé điện tử (`qrcode`) và gửi email vé điện tử sau khi thanh toán thành công.
- Gửi email xác nhận hủy vé; lưu lịch sử gửi thông báo trong CSDL riêng.
- Escape toàn bộ dữ liệu động trong template email HTML để tránh XSS/HTML injection.
- Xác thực lời gọi server-to-server bằng API Key và/hoặc Ed25519 Service Token.

## Endpoint chính
- `GET /health` — Kiểm tra trạng thái dịch vụ
- `POST /api/v1/notifications/verify-email` — Gửi email xác thực
- `POST /api/v1/notifications/e-ticket` — Sinh QR & gửi vé điện tử
- `POST /api/v1/notifications/booking-cancelled` — Gửi email hủy vé

## Cách kiểm thử
```bash
npm test --workspace=@cinema/notification
```
