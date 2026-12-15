import {
  movieAutocompleteQuerySchema,
  movieListQuerySchema,
} from '@cinema/shared';
import { NotFoundError } from '../../errors/app-error.js';
import { parseQuery } from '../../middlewares/validate.js';

export function createMoviesController(store) {
  return {
    async list(req, res) {
      const query = parseQuery(movieListQuerySchema, req.query);
      const { rows, total } = await store.listMovies(query);
      res.json({
        data: rows,
        meta: {
          page: query.page,
          pageSize: query.pageSize,
          total,
          totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
        },
      });
    },

    async autocomplete(req, res) {
      const query = parseQuery(movieAutocompleteQuerySchema, req.query);
      const suggestions = await store.autocompleteMovies(query);
      res.json({ data: suggestions });
    },

    async detail(req, res) {
      const movie = await store.findMovieByIdOrSlug(req.params.idOrSlug);
      if (!movie) {
        throw new NotFoundError('Không tìm thấy phim');
      }
      const { rows: showtimes } = await store.listShowtimes({
        movieId: movie.id,
        page: 1,
        pageSize: 50,
      });
      res.json({ data: { ...movie, showtimes } });
    },

    async listGenres(_req, res) {
      const genres = await store.listGenres();
      res.json({ data: genres });
    },
  };
}
