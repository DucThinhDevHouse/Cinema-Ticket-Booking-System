# Module `auth`

- **Chức năng**: Xác thực người dùng (JWT 15m, Refresh Token xoay vòng, xác thực email, quên mật khẩu).
- **Endpoint chính**: `/api/v1/auth/*`
- **Bảng dữ liệu**: `users, refresh_tokens, email_verification_tokens`
- **Cách kiểm thử**: `npm test --workspace=@cinema/api`
