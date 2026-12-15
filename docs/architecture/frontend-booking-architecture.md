# Kiến trúc Front-end & Luồng Đặt vé cốt lõi (Phần Người 2)

## 1. Cây Route (React Router Data Router + Lazy Loading)

```text
/                         -> MainLayout (Navbar + SearchAutocomplete + Outlet + Footer)
├── (index)               -> HomePage            [React.lazy]
├── movies                -> MoviesPage          [React.lazy] (URL params: q, status, genre, format, sort, page)
├── movies/:slug          -> MovieDetailPage     [React.lazy] (Chi tiết phim + Lọc suất chiếu)
├── showtimes             -> ShowtimesPage       [React.lazy] (URL params: cinemaId, date, format, timeSlot)
├── booking/:showtimeId   -> BookingPage         [React.lazy] (Luồng đặt vé Flux 4 bước)
└── bookings/lookup       -> BookingLookupPage   [React.lazy] (Tra cứu & hủy vé Guest/Customer)
```

Mọi trang đều được tách chunk qua `React.lazy` + `Suspense`, giúp bundle tải ban đầu luôn nhỏ gọn ($\le 250\text{ KB}$ gzip) và đạt điểm Lighthouse Performance $\ge 80$.

## 2. Phân loại và nơi lưu State

| Loại State | Công cụ lưu trữ | Ví dụ trong luồng Đặt vé |
| :--- | :--- | :--- |
| **Server state** | TanStack Query 5 | Danh sách phim, gợi ý autocomplete, lịch chiếu, sơ đồ ghế (`refetchInterval: 5000`), combo bắp nước, tính giá server |
| **URL state** | React Router `useSearchParams` | Bộ lọc `q`, `genre`, `format`, `cinemaId`, `date`, `timeSlot`, `sort`, `page` |
| **Flux workflow state** | `BookingContext` + `useReducer` (`bookingReducer`) | `step`, `selectedSeatIds`, `seatError`, `orphanSeatCodes`, `holdToken`, `holdExpiresAt`, `concessionQuantities`, `customerInfo`, `bookingResult` |
| **Form state** | `react-hook-form` + `zodResolver` | Biểu mẫu thông tin người đặt (`BookingCustomerForm`), biểu mẫu tra cứu vé (`BookingLookupPage`) |
| **Local UI state** | `useState` | Mở/đóng menu mobile, trạng thái dropdown autocomplete, hộp thoại xác nhận hủy vé |

## 3. Luồng dữ liệu Flux của quy trình Đặt vé

```text
UI Action (Click ghế / Đổi combo / Submit form)
        │
        ▼
Action Creator (BookingContext.actions.*)
        │
        ▼
Dispatcher (useReducer -> bookingReducer [pure function])
        │  - Kiểm tra quy tắc ghế lẻ (validateNoOrphanSeats)
        │  - Giới hạn tối đa 8 ghế/đơn
        │  - Hợp nhất trạng thái ghế mới nhất từ useSeatSync (mỗi 5 giây)
        ▼
Next Immutable State
        │
        ▼
React View re-render (SeatMap, ConcessionSelector, BookingCustomerForm, BookingSummary)
```

## 4. Tối ưu Responsive & Hiệu năng

- **Mobile-first (360px / 768px / 1280px)**:
  - Thanh điều hướng tự động gập thành menu di động ở `360px`.
  - Lưới `MovieCard` co giãn `1 -> 2 -> 3 -> 4` cột (`sm`, `md`, `lg`).
  - `SeatMap` hỗ trợ cuộn ngang mượt trên màn hình `360px` và căn giữa trên `768px`/`1280px`.
- **Chống CLS & tối ưu ảnh**: Tất cả poster có `aspect-[2/3]`, `width`/`height` cố định và `loading="lazy" decoding="async"`.
- **Khả năng truy cập (WCAG AA)**: Nhãn `<label htmlFor>`, thông báo lỗi `role="alert"`, `SeatMap` dùng `role="grid"` / `role="gridcell"` + `aria-pressed`, `SearchAutocomplete` hỗ trợ phím `ArrowDown`, `ArrowUp`, `Enter`, `Escape`.
