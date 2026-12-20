import { useState } from 'react';
import { Link } from 'react-router';
import { Calendar, Film, Sparkles, Ticket } from 'lucide-react';
import { MOVIE_STATUSES } from '@cinema/shared';
import { useMovies } from '@/hooks/useBookingQueries.js';
import { SearchAutocomplete } from '@/components/common/SearchAutocomplete.jsx';
import { MovieCard } from '@/components/common/MovieCard.jsx';
import { Alert, Skeleton } from '@/components/ui/Badge.jsx';

export default function HomePage() {
  const [activeTab, setActiveTab] = useState(MOVIE_STATUSES.NOW_SHOWING);
  const { data, isLoading, isError, error } = useMovies({
    status: activeTab,
    page: 1,
    pageSize: 8,
    sort: '-releaseDate',
  });

  const movies = data?.data ?? [];

  return (
    <div className="space-y-8">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-slate-900 px-6 py-10 text-white shadow-sm sm:px-10 sm:py-14">
        <div className="relative z-10 max-w-2xl space-y-4">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/20 px-3 py-1 text-xs font-semibold text-rose-200">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Đặt vé nhanh · Chọn ghế trực quan · Hỗ trợ Guest Checkout
          </span>
          <h1 className="text-2xl font-bold tracking-tight sm:text-4xl">
            Trải nghiệm điện ảnh đỉnh cao tại hệ thống rạp CineViet
          </h1>
          <p className="text-sm text-slate-300 sm:text-base">
            Tìm phim yêu thích, lọc suất chiếu theo rạp, định dạng 2D/3D/IMAX và chọn ghế
            nhanh chóng, chọn ghế trực quan ngay trên sơ đồ rạp.
          </p>

          <div className="pt-2">
            <SearchAutocomplete
              className="max-w-lg text-slate-900"
              placeholder="Tìm tên phim, đạo diễn (ví dụ: Hành Tinh Cát, Đào...)"
            />
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              to="/showtimes"
              className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-rose-700"
            >
              <Calendar className="h-4 w-4" aria-hidden="true" />
              Xem lịch chiếu hôm nay
            </Link>
            <Link
              to="/bookings/lookup"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-600 bg-slate-800/80 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
            >
              <Ticket className="h-4 w-4" aria-hidden="true" />
              Tra cứu &amp; hủy vé
            </Link>
          </div>
        </div>
      </section>

      {/* Movies Tabs */}
      <section aria-labelledby="movies-section-heading" className="space-y-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <Film className="h-5 w-5 text-rose-600" aria-hidden="true" />
            <h2 id="movies-section-heading" className="text-xl font-bold text-slate-900">
              Danh sách phim
            </h2>
          </div>

          <div className="flex items-center gap-2" role="tablist" aria-label="Trạng thái phim">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === MOVIE_STATUSES.NOW_SHOWING}
              onClick={() => setActiveTab(MOVIE_STATUSES.NOW_SHOWING)}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                activeTab === MOVIE_STATUSES.NOW_SHOWING
                  ? 'bg-rose-600 text-white'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              Đang chiếu
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === MOVIE_STATUSES.COMING_SOON}
              onClick={() => setActiveTab(MOVIE_STATUSES.COMING_SOON)}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                activeTab === MOVIE_STATUSES.COMING_SOON
                  ? 'bg-rose-600 text-white'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              Sắp chiếu
            </button>
            <Link
              to="/movies"
              className="ml-2 text-sm font-medium text-rose-600 hover:underline"
            >
              Xem tất cả &rarr;
            </Link>
          </div>
        </div>

        {isError && (
          <Alert variant="error">
            Không thể tải danh sách phim: {error?.message || 'Lỗi kết nối máy chủ'}
          </Alert>
        )}

        {isLoading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="space-y-3">
                <Skeleton className="aspect-[2/3] w-full" />
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            ))}
          </div>
        ) : movies.length === 0 ? (
          <Alert variant="info">Hiện chưa có phim nào trong danh mục này.</Alert>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {movies.map((movie) => (
              <MovieCard key={movie.id} movie={movie} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
