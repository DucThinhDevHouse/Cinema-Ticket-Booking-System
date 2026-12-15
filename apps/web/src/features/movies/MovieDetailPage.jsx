import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { Calendar, Clock, MapPin, Star, Users } from 'lucide-react';
import {
  MOVIE_FORMATS,
  formatDateVi,
  formatTimeVi,
  formatVnd,
  getVietnamDateString,
  matchesTimeSlot,
} from '@cinema/shared';
import { useCinemas, useMovieDetail } from '@/hooks/useBookingQueries.js';
import { Card, CardContent } from '@/components/ui/Card.jsx';
import { Select } from '@/components/ui/Input.jsx';
import { Alert, Badge, Skeleton } from '@/components/ui/Badge.jsx';

export default function MovieDetailPage() {
  const { slug } = useParams();
  const { data, isLoading, isError, error } = useMovieDetail(slug);
  const { data: cinemasRes } = useCinemas();

  const [selectedCinemaId, setSelectedCinemaId] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedFormat, setSelectedFormat] = useState('');
  const [selectedTimeSlot, setSelectedTimeSlot] = useState('');

  const movie = data?.data;
  const cinemas = cinemasRes?.data ?? [];
  const allShowtimes = movie?.showtimes ?? [];

  const availableDates = useMemo(() => {
    const unique = [...new Set(allShowtimes.map((s) => getVietnamDateString(s.startTime)))];
    return unique.sort();
  }, [allShowtimes]);

  const filteredShowtimes = useMemo(() => {
    return allShowtimes.filter((st) => {
      if (selectedCinemaId && String(st.cinemaId) !== selectedCinemaId) return false;
      if (selectedDate && getVietnamDateString(st.startTime) !== selectedDate) return false;
      if (selectedFormat && st.format !== selectedFormat) return false;
      if (selectedTimeSlot && !matchesTimeSlot(st.startTime, selectedTimeSlot)) return false;
      return true;
    });
  }, [allShowtimes, selectedCinemaId, selectedDate, selectedFormat, selectedTimeSlot]);

  const groupedByCinema = useMemo(() => {
    const map = new Map();
    for (const st of filteredShowtimes) {
      const key = st.cinema?.name ?? `Rạp #${st.cinemaId}`;
      const entry = map.get(key) ?? { cinema: st.cinema, items: [] };
      entry.items.push(st);
      map.set(key, entry);
    }
    return [...map.values()];
  }, [filteredShowtimes]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (isError || !movie) {
    return (
      <Alert variant="error">
        {error?.message || 'Không tìm thấy thông tin phim.'}
      </Alert>
    );
  }

  return (
    <div className="space-y-8">
      {/* Movie Overview */}
      <Card className="overflow-hidden">
        <div className="grid grid-cols-1 gap-6 p-5 md:grid-cols-12 md:p-6">
          <div className="md:col-span-4 lg:col-span-3">
            <img
              src={movie.posterUrl}
              alt={`Poster phim ${movie.title}`}
              width={400}
              height={600}
              className="aspect-[2/3] w-full rounded-xl object-cover shadow-sm"
            />
          </div>

          <div className="flex flex-col space-y-4 md:col-span-8 lg:col-span-9">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="primary">{movie.ageRating}</Badge>
              {(movie.formats ?? []).map((fmt) => (
                <Badge key={fmt} variant="info">
                  {fmt}
                </Badge>
              ))}
              {movie.rating > 0 && (
                <Badge variant="warning" className="gap-1">
                  <Star className="h-3 w-3 fill-amber-600 text-amber-600" aria-hidden="true" />
                  {Number(movie.rating).toFixed(1)}/10
                </Badge>
              )}
            </div>

            <div>
              <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
                {movie.title}
              </h1>
              {movie.originalTitle && (
                <p className="mt-0.5 text-sm text-slate-500">{movie.originalTitle}</p>
              )}
            </div>

            <div className="flex flex-wrap gap-4 text-sm text-slate-700">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-rose-600" aria-hidden="true" />
                {movie.durationMinutes} phút
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-rose-600" aria-hidden="true" />
                Khởi chiếu: {formatDateVi(movie.releaseDate)}
              </span>
            </div>

            <p className="text-sm leading-relaxed text-slate-700">{movie.synopsis}</p>

            <dl className="grid grid-cols-1 gap-2 border-t border-slate-100 pt-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs font-medium text-slate-500">Thể loại</dt>
                <dd className="mt-0.5 font-medium text-slate-800">
                  {(movie.genres ?? []).map((g) => g.name).join(', ') || 'Đang cập nhật'}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">Đạo diễn</dt>
                <dd className="mt-0.5 font-medium text-slate-800">
                  {movie.director || 'Đang cập nhật'}
                </dd>
              </div>
              {movie.castList && (
                <div className="sm:col-span-2">
                  <dt className="text-xs font-medium text-slate-500">Diễn viên</dt>
                  <dd className="mt-0.5 text-slate-800">{movie.castList}</dd>
                </div>
              )}
            </dl>
          </div>
        </div>
      </Card>

      {/* Showtimes Filter & Picker */}
      <section aria-labelledby="showtimes-heading" className="space-y-4">
        <h2 id="showtimes-heading" className="text-xl font-bold text-slate-900">
          Lịch chiếu &amp; Chọn suất
        </h2>

        <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="st-date" className="mb-1 block text-xs font-medium text-slate-600">
              Ngày chiếu
            </label>
            <Select
              id="st-date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
            >
              <option value="">Tất cả ngày</option>
              {availableDates.map((d) => (
                <option key={d} value={d}>
                  {formatDateVi(`${d}T00:00:00+07:00`)}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label htmlFor="st-cinema" className="mb-1 block text-xs font-medium text-slate-600">
              Cụm rạp
            </label>
            <Select
              id="st-cinema"
              value={selectedCinemaId}
              onChange={(e) => setSelectedCinemaId(e.target.value)}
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
            <label htmlFor="st-format" className="mb-1 block text-xs font-medium text-slate-600">
              Định dạng
            </label>
            <Select
              id="st-format"
              value={selectedFormat}
              onChange={(e) => setSelectedFormat(e.target.value)}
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
            <label htmlFor="st-slot" className="mb-1 block text-xs font-medium text-slate-600">
              Khung giờ
            </label>
            <Select
              id="st-slot"
              value={selectedTimeSlot}
              onChange={(e) => setSelectedTimeSlot(e.target.value)}
            >
              <option value="">Mọi khung giờ</option>
              <option value="morning">Buổi sáng (06:00 - 12:00)</option>
              <option value="afternoon">Buổi chiều (12:00 - 17:00)</option>
              <option value="evening">Buổi tối (17:00 - 22:00)</option>
              <option value="late">Suất khuya (sau 22:00)</option>
            </Select>
          </div>
        </div>

        {groupedByCinema.length === 0 ? (
          <Alert variant="info">
            Chưa có suất chiếu mở bán phù hợp với bộ lọc. Hãy thử chọn ngày hoặc cụm rạp khác.
          </Alert>
        ) : (
          <div className="space-y-4">
            {groupedByCinema.map(({ cinema, items }) => (
              <Card key={cinema?.id ?? items[0].cinemaId}>
                <CardContent className="space-y-3 pt-5">
                  <div>
                    <h3 className="font-semibold text-slate-900">{cinema?.name}</h3>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      {cinema?.address}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {items.map((st) => (
                      <Link
                        key={st.id}
                        to={`/booking/${st.id}`}
                        className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5 transition-all hover:border-rose-500 hover:bg-rose-50/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-lg font-bold text-slate-900">
                              {formatTimeVi(st.startTime)}
                            </span>
                            <Badge variant="info">{st.format}</Badge>
                          </div>
                          <div className="mt-0.5 text-xs text-slate-500">
                            {formatDateVi(st.startTime)} · {st.room?.name}
                          </div>
                          <div className="mt-1 inline-flex items-center gap-1 text-xs text-emerald-700">
                            <Users className="h-3.5 w-3.5" aria-hidden="true" />
                            Còn {st.availableSeats}/{st.totalSeats} ghế
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-xs text-slate-500">Từ</div>
                          <div className="text-sm font-bold text-rose-600">
                            {formatVnd(st.basePrice)}
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
