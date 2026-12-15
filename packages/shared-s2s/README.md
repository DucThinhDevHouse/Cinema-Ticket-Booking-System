# Shared S2S Module (`@cinema/shared-s2s`)

Thư viện bảo mật Server-to-Server, RFC 7807 ProblemDetails, HTTP hardening, logging, OpenAPI 3.1 generator và tiện ích dùng chung cho `services/api`, `services/payment`, `services/notification` và module `ssr` / `tickets`.

## Chức năng chính

- `apiKey.js`: Xác thực API key bằng `crypto.timingSafeEqual` và middleware `createApiKeyMiddleware`.
- `hmac.js`: Ký và xác minh webhook HMAC-SHA256, giới hạn cửa sổ thời gian 5 phút và chống phát lại bằng `event_id` (`createWebhookAuthMiddleware`).
- `serviceToken.js`: Ký và xác minh JWT nội bộ bằng Ed25519 (`jose`) có `aud`, `scope`, hạn tối đa 60 giây; tự động hỗ trợ cả khóa PEM mã hóa base64 (`SERVICE_JWT_*_KEY_BASE64` của `repo-nhom`) lẫn PEM thô.
- `httpClient.js`: `fetchWithTimeout` gắn timeout cho mọi lời gọi nội bộ và truyền `X-Request-Id` xuyên service.
- `httpSecurity.js`: `sendProblem` (RFC 7807 `application/problem+json` khớp `services/api/src/middlewares/error-handler.js`), `helmet` (CSP, HSTS, `nosniff`), `compression`, rate-limit tra cứu Guest và error handler an toàn (413 khi quá body limit, không lộ stack trace hay lỗi CSDL).
- `logger.js`: `pino` + `pino-http` định dạng JSON, tự động ẩn mật khẩu, token, API key và chữ ký webhook.
- `sanitize.js`: `escapeHtml` chống XSS và các hàm che thông tin cá nhân (`maskEmail`, `maskPhone`, `maskName`, `maskGuestBooking`).
- `schemas.js` & `openapi.js`: Bộ schema Zod 4 dùng chung và bộ sinh đặc tả OpenAPI 3.1 bằng `@asteasolutions/zod-to-openapi` (đạt chuẩn `redocly lint`).

## Cách kiểm thử

```bash
npm run test:unit
npm run openapi:generate
npm run openapi:lint
```
