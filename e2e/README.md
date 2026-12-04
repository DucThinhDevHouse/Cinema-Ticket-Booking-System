# End-to-End Tests (`e2e`)

Kiểm thử End-to-End bằng Playwright chạy trên môi trường Docker Compose, bao phủ 5 luồng nghiệp vụ chính:
1. Thiết lập hệ thống (Admin)
2. Đăng ký, xác thực email (qua Mailpit) & đăng nhập (Customer)
3. Đặt vé có tài khoản (Customer)
4. Đặt vé không cần tài khoản & tra cứu bằng mã đặt chỗ (Guest)
5. Vận hành suất chiếu & soát vé (Manager & Staff)

## Cách chạy
```bash
docker compose up -d
npm run test:e2e
```
