import { Link, useSearchParams } from 'react-router';
import { Clock, MapPin, Users } from 'lucide-react';
import {
  MOVIE_FORMATS,
  formatDateVi,
  formatTimeVi,
  formatVnd,
} from '@cinema/shared';
import { useCinemas, useShowtimes } from '@/hooks/useBookingQueries.js';
import { Card, CardContent } from '@/components/ui/Card.jsx';
import { Input, Select } from '@/components/ui/Input.jsx';
import { Button } from '@/components/ui/Button.jsx';
import { Alert, Badge, Skeleton } from '@/components/ui/Badge.jsx';

export default function ShowtimesPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const filters = {
    page: Number(searchParams.get('page')) || 1,
    pageSize: 12,
    cinemaId: searchParams.get('cinemaId') || '',
    date: searchParams.get('date') || '',
    format: searchParams.get('format') || '',
    timeSlot: searchParams.get('timeSlot') || '',
  };

  const { data: cinemasRes } = useCinemas();
  const { data, isLoading, isError, error } = useShowtimes(filters);

  const cinemas = cinemasRes?.data ?? [];
  const showtimes = data?.data ?? [];
  const meta = data?.meta ?? { page: 1, totalPages: 1, total: 0 };

  function updateFilter(key, value) {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.set('page', '1');
    setSearchParams(next);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Lịch chiếu toàn hệ thống</h1>
        <p className="mt-1 text-sm text-slate-600">
          Lọc nhanh suất chiếu theo cụm rạp, ngày chiếu, định dạng (2D/3D/IMAX) và khung giờ.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="s-cinema" className="mb-1 block text-xs font-medium text-slate-600">
            Cụm rạp
          </label>
          <Select
            id="s-cinema"
            value={filters.cinemaId}
            onChange={(e) => updateFilter('cinemaId', e.target.value)}
          >
            <option value="">Tất cả cụm rạp</option>
            {cinemas.map((c) => (
              <option key={c.id} value={String(c.id)}>
                {c.name}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label htmlFor="s-date" className="mb-1 block text-xs font-medium text-slate-600">
            Ngày chiếu
          </label>
          <Input
            id="s-date"
            type="date"
            value={filters.date}
            onChange={(e) => updateFilter('date', e.target.value)}
          />
        </div>

        <div>
          <label htmlFor="s-format" className="mb-1 block text-xs font-medium text-slate-600">
            Định dạng
          </label>
          <Select
            id="s-format"
            value={filters.format}
            onChange={(e) => updateFilter('format', e.target.value)}
          >
            <option value="">Tất cả định dạng</option>
            {MOVIE_FORMATS.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label htmlFor="s-slot" className="mb-1 block text-xs font-medium text-slate-600">
            Khung giờ
          </label>
          <Select
            id="s-slot"
            value={filters.timeSlot}
            onChange={(e) => updateFilter('timeSlot', e.target.value)}
          >
            <option value="">Mọi khung giờ</option>
            <option value="morning">Buổi sáng (06:00 - 12:00)</option>
            <option value="afternoon">Buổi chiều (12:00 - 17:00)</option>
            <option value="evening">Buổi tối (17:00 - 22:00)</option>
            <option value="late">Suất khuya (sau 22:00)</option>
          </Select>
        </div>
      </div>

      <div className="flex items-center justify-between text-sm text-slate-600">
        <span>Tìm thấy {meta.total} suất chiếu mở bán</span>
        {(filters.cinemaId || filters.date || filters.format || filters.timeSlot) && (
          <Button variant="ghost" size="sm" onClick={() => setSearchParams({})}>
            Xóa bộ lọc
          </Button>
        )}
      </div>

      {isError && (
        <Alert variant="error">
          Không thể tải lịch chiếu: {error?.message || 'Lỗi kết nối'}
        </Alert>
      )}

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      ) : showtimes.length === 0 ? (
        <Alert variant="info">Không có suất chiếu nào phù hợp với bộ lọc.</Alert>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {showtimes.map((st) => (
            <Card key={st.id} className="transition-shadow hover:shadow-md">
              <CardContent className="flex gap-4 pt-5">
                {st.movie?.posterUrl && (
                  <img
                    src={st.movie.posterUrl}
                    alt={st.movie.title}
                    width={72}
                    height={108}
                    loading="lazy"
                    className="h-28 w-20 shrink-0 rounded-lg object-cover"
                  />
                )}
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="primary">{st.movie?.ageRating}</Badge>
                    <Badge variant="info">{st.format}</Badge>
                  </div>
                  <Link
                    to={`/movies/${st.movie?.slug}`}
                    className="mt-1 truncate font-semibold text-slate-900 hover:text-rose-600"
                  >
                    {st.movie?.title}
                  </Link>
                  <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                    <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {st.cinema?.name} · {st.room?.name}
                    </span>
                  </p>
                  <div className="mt-1 flex items-center gap-3 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-900">
                      <Clock className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />
                      {formatTimeVi(st.startTime)} · {formatDateVi(st.startTime)}
                    </span>
                    <span className="inline-flex items-center gap-1 text-emerald-700">
                      <Users className="h-3.5 w-3.5" aria-hidden="true" />
                      {st.availableSeats} ghế trống
                    </span>
                  </div>
                  <div className="mt-auto flex items-center justify-between pt-3">
                    <span className="text-sm font-bold text-rose-600">
                      Từ {formatVnd(st.basePrice)}
                    </span>
                    <Link
                      to={`/booking/${st.id}`}
                      className="inline-flex h-8 items-center rounded-lg bg-rose-600 px-3 text-xs font-medium text-white hover:bg-rose-700"
                    >
                      Chọn ghế
                    </Link>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
