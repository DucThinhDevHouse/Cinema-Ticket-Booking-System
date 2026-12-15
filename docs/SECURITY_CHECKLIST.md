# Security Checklist (Mục 3.1 — Cinema Ticket Booking System)

Bảng đối chiếu đầy đủ các biện pháp bảo mật bắt buộc cho phân hệ Người 3 và cách kiểm chứng tự động.

| STT | Hạng mục bảo mật (Mục 3.1) | Cách triển khai trong mã nguồn | Cách kiểm chứng | Trạng thái |
| --- | --- | --- | --- | --- |
| 1 | So sánh API key an toàn thời gian | `verifyApiKey()` dùng `crypto.timingSafeEqual` trong `services/shared-s2s/src/apiKey.js`; gắn trên `POST /api/v1/payments/sessions` | `services/shared-s2s/tests/apiKey.test.js` (9 test), `payment.integration.test.js` (401 khi sai/thiếu key) | Đạt |
| 2 | Webhook HMAC-SHA256, cửa sổ <= 5 phút & chống phát lại `event_id` | `signWebhookPayload()`, `verifyWebhookSignature()`, `createWebhookAuthMiddleware()` trong `services/shared-s2s/src/hmac.js`; bảng `webhook_events` chống trùng `event_id` | `services/shared-s2s/tests/hmac.test.js` (10 test: sai chữ ký/quá 5 phút trả 401, trùng `event_id` trả 409) | Đạt |
| 3 | Service token ký Ed25519 (`jose`) có `aud`, `scope`, hạn <= 60s | `signServiceToken()`, `verifyServiceToken()`, `createServiceTokenMiddleware()` trong `services/shared-s2s/src/serviceToken.js`; gắn trên `services/notification` | `services/shared-s2s/tests/serviceToken.test.js` (9 test), `notification.integration.test.js` (sai `aud` -> 401, sai `scope` -> 403) | Đạt |
| 4 | Timeout HTTP nội bộ & truyền `X-Request-Id` xuyên service | `fetchWithTimeout()` (`AbortSignal.timeout`) và `requestIdMiddleware()` trong `services/shared-s2s/src/httpClient.js` | `payment.integration.test.js` xác nhận `x-request-id` truyền xuyên sang webhook Core | Đạt |
| 5 | Ghi log JSON không rò bí mật | `createLogger()` và `createHttpLogger()` trong `services/shared-s2s/src/logger.js` cấu hình `pino.redact` ẩn `password`, `token`, `apiKey`, `secret`, `authorization`, `x-api-key`, `x-webhook-signature`, `cookie` | `npm run security:check-leaks` kiểm thử thực tế log `pino` và file log | Đạt |
| 6 | Chống XSS trong email HTML & trang chia sẻ SSR | `escapeHtml()` trong `services/shared-s2s/src/sanitize.js` áp dụng trên mọi trường dữ liệu trong `services/notification/src/templates.js` và `services/ssr-share/src/templates.js`; chặn giao thức `javascript:` ở `verifyUrl` | `escape.test.js` (8 test), `notification.integration.test.js`, `ssr-share.integration.test.js` | Đạt |
| 7 | Che thông tin cá nhân (PII masking) khi Guest tra cứu | `maskEmail()`, `maskPhone()`, `maskName()`, `maskGuestBooking()` trong `services/shared-s2s/src/sanitize.js` | `masking.test.js` (9 test) & Playwright Flow 4 | Đạt |
| 8 | Phân quyền Staff & cô lập cụm rạp (`authorize`, `scopeToCinema`) | `services/checkin-module/src/middlewares/stubs.js` và `checkin.service.js`; sai rạp hoặc tài nguyên rạp khác trả `404` | `checkin.integration.test.js` (401, 403 cho Customer, 404 khi soát vé/xem suất chiếu rạp khác) | Đạt |
| 9 | Allowlist DTO & `Cache-Control: no-store` cho dữ liệu cá nhân | `services/checkin-module/src/dto/checkin.dto.js`, `noStoreCacheMiddleware`, header `Cache-Control: no-store` trên Check-in, Guest lookup/cancel và Ticket API | `checkin.integration.test.js` xác nhận không lộ cột nội bộ và luôn có `cache-control: no-store` | Đạt |
| 10 | Bảo vệ HTTP Header (`helmet`: CSP, HSTS, `nosniff`) & `compression` | `createHelmetMiddleware()` và `createCompressionMiddleware()` trong `services/shared-s2s/src/httpSecurity.js` áp dụng trên mọi service | `payment.integration.test.js`, `ssr-share.integration.test.js` xác nhận header CSP, HSTS, `nosniff` | Đạt |
| 11 | Giới hạn kích thước body (vượt quá trả `413`) | `express.json({ limit: '100kb' })` kết hợp `createSafeErrorHandler()` trả `413 Payload Too Large` | `payment.integration.test.js` gửi payload > 100kb nhận `413` | Đạt |
| 12 | Giới hạn `pageSize` tối đa 100 & `statement_timeout` PostgreSQL | `paginationQuerySchema` (`max(100)`) trên API danh sách; `SET statement_timeout = 5000` trong `pool.afterCreate` của Knex (`services/payment/src/db.js`, `knexfile.js`, `services/core-mock/src/db.js`) | `schemas.test.js`, `checkin.integration.test.js` (`pageSize=101` trả `400`) | Đạt |
| 13 | Rate-limit cho route soát vé & route tra cứu vé Guest | `createCheckinRateLimiter()` trên `POST /api/v1/checkin/scan` và `createGuestLookupRateLimiter()` trên `POST /api/v1/guest/bookings/lookup` | `checkin.integration.test.js` xác nhận cả hai limiter trả `429` khi vượt ngưỡng | Đạt |
| 14 | Error handler không rò stack trace hay lỗi CSDL | `createSafeErrorHandler()` trong `services/shared-s2s/src/httpSecurity.js` chỉ trả `{ error: 'Internal server error' }` | `payment.integration.test.js` mô phỏng lỗi CSDL trả `500` không kèm stack/SQL | Đạt |
| 15 | Không lưu bí mật trong mã nguồn, `VITE_*`, `dist/` và kiểm tra lỗ hổng phụ thuộc | Chỉ có `.env.example`, kiểm tra tự động bằng `scripts/check-security-leaks.mjs` và `npm audit` | `npm run security:check-leaks`, `npm run security:audit` | Đạt |

## Lệnh kiểm tra bảo mật nhanh

```bash
npm run build:web
npm run security:check-leaks
npm run security:audit
npm run openapi:lint
npm run test:coverage
```
