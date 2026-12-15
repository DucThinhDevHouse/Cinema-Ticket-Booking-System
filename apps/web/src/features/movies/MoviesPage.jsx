import { useSearchParams } from 'react-router';
import { MOVIE_FORMATS, MOVIE_STATUSES } from '@cinema/shared';
import { useGenres, useMovies } from '@/hooks/useBookingQueries.js';
import { MovieCard } from '@/components/common/MovieCard.jsx';
import { Button } from '@/components/ui/Button.jsx';
import { Input, Select } from '@/components/ui/Input.jsx';
import { Alert, Skeleton } from '@/components/ui/Badge.jsx';

export default function MoviesPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const filters = {
    page: Number(searchParams.get('page')) || 1,
    pageSize: 8,
    q: searchParams.get('q') || '',
    status: searchParams.get('status') || '',
    genre: searchParams.get('genre') || '',
    format: searchParams.get('format') || '',
    sort: searchParams.get('sort') || '-releaseDate',
  };

  const { data: genresRes } = useGenres();
  const { data, isLoading, isError, error } = useMovies(filters);

  const genres = genresRes?.data ?? [];
  const movies = data?.data ?? [];
  const meta = data?.meta ?? { page: 1, totalPages: 1, total: 0 };

  function updateFilter(key, value) {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.set('page', '1');
    setSearchParams(next);
  }

  function resetFilters() {
    setSearchParams({});
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Kho phim &amp; Tìm kiếm</h1>
        <p className="mt-1 text-sm text-slate-600">
          Lọc phim theo từ khóa, thể loại, định dạng chiếu và sắp xếp.
        </p>
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-6">
        <div className="lg:col-span-2">
          <label htmlFor="filter-q" className="mb-1 block text-xs font-medium text-slate-600">
            Từ khóa
          </label>
          <Input
            id="filter-q"
            type="search"
            placeholder="Tên phim, đạo diễn..."
            value={filters.q}
            onChange={(e) => updateFilter('q', e.target.value)}
          />
        </div>

        <div>
          <label htmlFor="filter-status" className="mb-1 block text-xs font-medium text-slate-600">
            Trạng thái
          </label>
          <Select
            id="filter-status"
            value={filters.status}
            onChange={(e) => updateFilter('status', e.target.value)}
          >
            <option value="">Tất cả</option>
            <option value={MOVIE_STATUSES.NOW_SHOWING}>Đang chiếu</option>
            <option value={MOVIE_STATUSES.COMING_SOON}>Sắp chiếu</option>
          </Select>
        </div>

        <div>
          <label htmlFor="filter-genre" className="mb-1 block text-xs font-medium text-slate-600">
            Thể loại
          </label>
          <Select
            id="filter-genre"
            value={filters.genre}
            onChange={(e) => updateFilter('genre', e.target.value)}
          >
            <option value="">Tất cả thể loại</option>
            {genres.map((g) => (
              <option key={g.id} value={g.slug}>
                {g.name}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label htmlFor="filter-format" className="mb-1 block text-xs font-medium text-slate-600">
            Định dạng
          </label>
          <Select
            id="filter-format"
            value={filters.format}
            onChange={(e) => updateFilter('format', e.target.value)}
          >
            <option value="">Tất cả định dạng</option>
            {MOVIE_FORMATS.map((fmt) => (
              <option key={fmt} value={fmt}>
                {fmt}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label htmlFor="filter-sort" className="mb-1 block text-xs font-medium text-slate-600">
            Sắp xếp
          </label>
          <Select
            id="filter-sort"
            value={filters.sort}
            onChange={(e) => updateFilter('sort', e.target.value)}
          >
            <option value="-releaseDate">Mới phát hành</option>
            <option value="-rating">Đánh giá cao nhất</option>
            <option value="title">Tên A - Z</option>
            <option value="durationMinutes">Thời lượng tăng dần</option>
          </Select>
        </div>
      </div>

      <div className="flex items-center justify-between text-sm text-slate-600">
        <span>Tìm thấy {meta.total} phim</span>
        {(filters.q || filters.status || filters.genre || filters.format) && (
          <Button variant="ghost" size="sm" onClick={resetFilters}>
            Xóa bộ lọc
          </Button>
        )}
      </div>

      {isError && (
        <Alert variant="error">
          Lỗi tải danh sách phim: {error?.message || 'Vui lòng thử lại'}
        </Alert>
      )}

      {isLoading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="aspect-[2/3] w-full" />
          ))}
        </div>
      ) : movies.length === 0 ? (
        <Alert variant="info">Không có phim nào khớp với bộ lọc hiện tại.</Alert>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {movies.map((movie) => (
              <MovieCard key={movie.id} movie={movie} />
            ))}
          </div>

          {meta.totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                disabled={meta.page <= 1}
                onClick={() => updateFilter('page', String(meta.page - 1))}
              >
                Trang trước
              </Button>
              <span className="text-sm text-slate-600">
                Trang {meta.page} / {meta.totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={meta.page >= meta.totalPages}
                onClick={() => updateFilter('page', String(meta.page + 1))}
              >
                Trang sau
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
