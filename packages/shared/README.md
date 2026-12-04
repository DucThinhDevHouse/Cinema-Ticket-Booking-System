# `@cinema/shared`

Thư viện dùng chung giữa Front-end (`apps/web`) và các dịch vụ Back-end (`services/*`).

## Chức năng
- **Constants**: Vai trò (`guest`, `customer`, `staff`, `manager`, `admin`), trạng thái suất chiếu (`scheduled`, `on_sale`, `started`, `completed`), trạng thái đặt vé, loại ghế (`standard`, `vip`, `couple`), định dạng phim (`2D`, `3D`, `IMAX`).
- **Schemas (Zod 4)**: Kiểm chứng dữ liệu đầu vào dùng chung cho form (react-hook-form) và REST API (Express + `zod-to-openapi`).
- **Utils**: Các hàm thuần khiết: định dạng tiền VND và ngày giờ `Asia/Ho_Chi_Minh` bằng `Intl`, kiểm tra quy tắc ghế lẻ (orphan seat), tính tổng tiền vé & bắp nước.

## Cách kiểm thử
```bash
npm test --workspace=@cinema/shared
```
