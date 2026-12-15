import { Link } from 'react-router';
import { Clock, Star } from 'lucide-react';
import { formatDateVi } from '@cinema/shared';
import { Badge } from '@/components/ui/Badge.jsx';

export function MovieCard({ movie }) {
  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs transition-shadow hover:shadow-md">
      <Link
        to={`/movies/${movie.slug}`}
        className="relative block aspect-[2/3] w-full overflow-hidden bg-slate-100"
      >
        <img
          src={movie.posterUrl}
          alt={`Poster phim ${movie.title}`}
          width={400}
          height={600}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute left-2.5 top-2.5 flex gap-1.5">
          <Badge variant="primary" className="shadow-xs">
            {movie.ageRating}
          </Badge>
          {movie.status === 'coming_soon' && (
            <Badge variant="dark" className="shadow-xs">
              Sắp chiếu
            </Badge>
          )}
        </div>
        {movie.rating > 0 && (
          <div className="absolute right-2.5 top-2.5 flex items-center gap-1 rounded-md bg-slate-900/85 px-2 py-0.5 text-xs font-semibold text-amber-300">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
            <span>{Number(movie.rating).toFixed(1)}</span>
          </div>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="mb-1.5 flex flex-wrap gap-1">
          {(movie.formats ?? []).map((fmt) => (
            <Badge key={fmt} variant="info">
              {fmt}
            </Badge>
          ))}
        </div>

        <Link
          to={`/movies/${movie.slug}`}
          className="line-clamp-2 text-base font-semibold text-slate-900 hover:text-rose-600"
        >
          {movie.title}
        </Link>

        <div className="mt-1.5 flex items-center gap-3 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            {movie.durationMinutes} phút
          </span>
          <span>Khởi chiếu: {formatDateVi(movie.releaseDate)}</span>
        </div>

        <div className="mt-auto pt-4">
          <Link
            to={`/movies/${movie.slug}`}
            className="inline-flex h-9 w-full items-center justify-center rounded-lg bg-rose-600 px-3 text-sm font-medium text-white transition-colors hover:bg-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2"
          >
            {movie.status === 'now_showing' ? 'Mua vé ngay' : 'Xem chi tiết'}
          </Link>
        </div>
      </div>
    </article>
  );
}
