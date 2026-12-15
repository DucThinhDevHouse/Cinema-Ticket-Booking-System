# Front-end SPA (`apps/web`)

Ứng dụng Single Page Application đặt vé xem phim xây dựng bằng React 19, Vite, JavaScript (ES2023/JSX), React Router (Data Router), TanStack Query 5, Tailwind CSS 4, shadcn/ui, Recharts, react-hook-form và Zod 4.

## Kiến trúc thư mục `src/`
- `router/` — Định tuyến Data Router (route object, route lồng nhau, lazy loading theo route để giữ bundle ban đầu $\le 250\text{ KB}$ gzip)
- `contexts/` — `AuthContext` (access token trong bộ nhớ), `BookingContext` (mẫu Flux với Context + `useReducer` cho luồng đặt vé)
- `lib/` — `apiClient.js` (HTTP client + silent refresh), `queryClient.js` (TanStack Query), `utils.js`
- `hooks/` — Custom hooks dùng chung (`useDebounce`, `useSeatSync`, ...)
- `components/`
  - `ui/` — Thành phần shadcn/ui tùy biến
  - `layout/` — `MainLayout`, `AdminLayout`, `Navbar`, `Footer`
  - `booking/` — `SeatMap`, `ConcessionSelector`, `BookingSummary`
  - `common/` — `DataTable`, `MovieCard`, `SearchAutocomplete`, `ProtectedRoute`
- `features/` — Các màn hình theo nghiệp vụ: `home`, `movies`, `booking`, `auth`, `account`, `staff`, `admin`
- `tests/` — Kiểm thử component và hàm thuần khiết bằng Vitest + React Testing Library

## Cách chạy & kiểm thử
```bash
npm run dev --workspace=@cinema/web
npm test --workspace=@cinema/web
```
