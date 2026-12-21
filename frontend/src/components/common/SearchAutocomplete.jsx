import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { Search, X } from 'lucide-react';
import { useDebounce } from '@/hooks/useDebounce.js';
import { useMovieAutocomplete } from '@/hooks/useBookingQueries.js';
import { Badge } from '@/components/ui/Badge.jsx';

export function SearchAutocomplete({
  className = '',
  placeholder = 'Tìm tên phim, đạo diễn...',
  onSelect,
}) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef(null);

  const debouncedQuery = useDebounce(query, 250);
  const { data, isFetching } = useMovieAutocomplete(debouncedQuery);
  const suggestions = data?.data ?? [];

  useEffect(() => {
    function handleOutsideClick(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  function handleSubmit(e) {
    e.preventDefault();
    const trimmed = query.trim();
    setIsOpen(false);
    if (activeIndex >= 0 && suggestions[activeIndex]) {
      navigate(`/movies/${suggestions[activeIndex].slug}`);
      onSelect?.();
      return;
    }
    if (trimmed) {
      navigate(`/movies?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/movies');
    }
    onSelect?.();
  }

  function handleKeyDown(e) {
    if (!isOpen || suggestions.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (e.key === 'Escape') {
      setIsOpen(false);
      setActiveIndex(-1);
    }
  }

  function selectMovie(movie) {
    setQuery(movie.title);
    setIsOpen(false);
    setActiveIndex(-1);
    navigate(`/movies/${movie.slug}`);
    onSelect?.();
  }

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <form onSubmit={handleSubmit} role="search" className="relative flex items-center">
        <Search
          className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
            setActiveIndex(-1);
          }}
          onFocus={() => {
            if (query.trim().length > 0) setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          aria-label="Tìm kiếm phim"
          role="combobox"
          aria-expanded={isOpen && query.trim().length > 0}
          aria-controls="movie-autocomplete-list"
          aria-autocomplete="list"
          className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/30"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setIsOpen(false);
            }}
            aria-label="Xóa từ khóa tìm kiếm"
            className="absolute right-2.5 text-slate-400 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </form>

      {isOpen && debouncedQuery.trim().length > 0 && (
        <ul
          id="movie-autocomplete-list"
          role="listbox"
          className="absolute z-50 mt-1.5 max-h-72 w-full overflow-y-auto overscroll-contain rounded-xl border border-slate-200 bg-white shadow-lg"
        >
          {isFetching ? (
            <li className="px-4 py-3 text-sm text-slate-500">Đang tìm phim...</li>
          ) : suggestions.length === 0 ? (
            <li className="px-4 py-3 text-sm text-slate-500">
              Không tìm thấy phim phù hợp cho &ldquo;{debouncedQuery}&rdquo;
            </li>
          ) : (
            suggestions.map((movie, idx) => (
              <li
                key={movie.id}
                role="option"
                aria-selected={idx === activeIndex}
                onMouseDown={(e) => {
                  e.preventDefault();
                  selectMovie(movie);
                }}
                onMouseEnter={() => setActiveIndex(idx)}
                className={`flex cursor-pointer items-center gap-3 px-3 py-2.5 text-sm transition-colors ${
                  idx === activeIndex ? 'bg-rose-50 text-rose-900' : 'hover:bg-slate-50'
                }`}
              >
                <img
                  src={movie.posterUrl}
                  alt={movie.title}
                  width={36}
                  height={54}
                  loading="lazy"
                  className="h-12 w-8 shrink-0 rounded object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium text-slate-900">{movie.title}</div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                    <Badge variant="primary">{movie.ageRating}</Badge>
                    {(movie.formats ?? []).map((fmt) => (
                      <Badge key={fmt}>{fmt}</Badge>
                    ))}
                  </div>
                </div>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
