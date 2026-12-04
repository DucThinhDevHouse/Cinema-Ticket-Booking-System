# Mock Payment Service (`services/payment`)

Dịch vụ thanh toán giả lập (Express 5, PostgreSQL 17, Knex 3).

## Chức năng
- Tạo phiên thanh toán (payment intent) cho đơn đặt vé từ `services/api`.
- Mô phỏng xác nhận thanh toán thành công / thất bại / hoàn tiền (khi hủy vé theo chính sách).
- Gửi webhook callback về `services/api` được ký bằng HMAC-SHA256 kèm `timestamp` và `eventId` chống giả mạo và phát lại (replay attack).
- Xác thực lời gọi đến bằng API Key (so sánh an toàn thời gian) và/hoặc Ed25519 Service Token (`aud`, `scope`, hạn 60s).

## Endpoint chính
- `GET /health` — Kiểm tra trạng thái dịch vụ
- `POST /api/v1/payments/intents` — Tạo giao dịch thanh toán
- `POST /api/v1/payments/:id/confirm` — Xác nhận thanh toán giả lập & phát webhook
- `POST /api/v1/payments/:id/refund` — Hoàn tiền giao dịch

## Cách kiểm thử
```bash
npm test --workspace=@cinema/payment
```
