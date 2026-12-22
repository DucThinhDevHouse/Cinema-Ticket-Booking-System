# Hướng dẫn Biến môi trường (API Keys & URLs) khi Deploy lên Render & Vercel

> **Lưu ý:** Trước khi điền, chạy lệnh sau ở máy local để sinh cặp khóa Ed25519 mới cho production:
> ```powershell
> node scripts/generate-ed25519-keys.mjs
> ```

---

## 1. Render — `cinema-api`

```env
NODE_ENV=production
PORT=4000
DB_STATEMENT_TIMEOUT_MS=5000
# DATABASE_URL tự động nối từ cinema-api-db

JWT_ACCESS_SECRET=<chuoi_random_it_nhat_32_ky_tu>
PAYMENT_API_KEY=<chuoi_random_giong_het_ben_cinema_payment>
PAYMENT_WEBHOOK_HMAC_SECRET=<chuoi_random_giong_het_ben_cinema_payment>
SERVICE_JWT_PRIVATE_KEY_BASE64=<gia_tri_SERVICE_JWT_PRIVATE_KEY_BASE64>

PAYMENT_SERVICE_URL=https://<ten-cinema-payment>.onrender.com
NOTIFICATION_SERVICE_URL=https://<ten-cinema-notification>.onrender.com
WEB_APP_URL=https://<ten-app>.vercel.app
CORS_ALLOWED_ORIGINS=https://<ten-app>.vercel.app
```

*(Sau khi `cinema-api` chạy xong lần đầu, mở **Shell** trên Render chạy `npm run db:seed` 1 lần để nạp dữ liệu phim, rạp, suất chiếu và 4 tài khoản demo).*

---

## 2. Render — `cinema-payment`

```env
NODE_ENV=production
PORT=4001
DB_STATEMENT_TIMEOUT_MS=5000
# DATABASE_URL tự động nối từ cinema-api-db (dùng bảng migration riêng knex_migrations_payment)

API_BASE_URL=https://<ten-cinema-api>.onrender.com
CORS_ALLOWED_ORIGINS=https://<ten-app>.vercel.app
PAYMENT_API_KEY=<giong_het_ben_cinema_api>
PAYMENT_WEBHOOK_HMAC_SECRET=<giong_het_ben_cinema_api>
```

---

## 3. Render — `cinema-notification`

```env
NODE_ENV=production
PORT=4002
CORS_ALLOWED_ORIGINS=https://<ten-app>.vercel.app
SERVICE_JWT_PUBLIC_KEY_BASE64=<gia_tri_SERVICE_JWT_PUBLIC_KEY_BASE64>

SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=<gmail_cua_ban@gmail.com>
SMTP_PASS=<app_password_16_ky_tu_cua_google>
SMTP_FROM=Cinema Ticket Booking <no-reply@cinema.local>
```

---

## 4. Vercel — Frontend (`frontend`)

```env
VITE_API_BASE_URL=https://<ten-cinema-api>.onrender.com/api/v1
VITE_PAYMENT_API_URL=https://<ten-cinema-payment>.onrender.com
```
