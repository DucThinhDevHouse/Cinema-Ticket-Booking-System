import express from 'express';
import {
  renderMovieShareHtml,
  renderNotFoundHtml,
  renderShowtimeShareHtml,
} from './ssr.templates.js';

export function createSsrRouter(store) {
  const router = express.Router();
  const webAppUrl = (
    process.env.WEB_APP_URL ||
    (process.env.CORS_ALLOWED_ORIGINS || 'http://localhost:5173').split(',')[0]
  ).replace(/\/$/, '');
  const ssrBaseUrl = (
    process.env.SSR_SHARE_URL ||
    process.env.API_PUBLIC_URL ||
    `http://localhost:${process.env.PORT || process.env.API_PORT || 4000}`
  ).replace(/\/$/, '');

  router.get('/movies/:slug', async (req, res) => {
    const slug = req.params.slug;
    const movie = await store.findMovieByIdOrSlug(slug);
    if (!movie) {
      return res.status(404).type('html').send(renderNotFoundHtml('Không tìm thấy phim'));
    }
    const shareUrl = `${ssrBaseUrl}/share/movies/${encodeURIComponent(movie.slug || slug)}`;
    res.set('Cache-Control', 'public, max-age=60');
    return res.status(200).type('html').send(renderMovieShareHtml({ movie, shareUrl, webAppUrl }));
  });

  router.get('/showtimes/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(404).type('html').send(renderNotFoundHtml('Không tìm thấy suất chiếu'));
    }
    const showtime = await store.findShowtimeById(id);
    if (!showtime) {
      return res.status(404).type('html').send(renderNotFoundHtml('Không tìm thấy suất chiếu'));
    }
    const shareUrl = `${ssrBaseUrl}/share/showtimes/${encodeURIComponent(String(id))}`;
    res.set('Cache-Control', 'public, max-age=60');
    return res.status(200).type('html').send(renderShowtimeShareHtml({ showtime, shareUrl, webAppUrl }));
  });

  return router;
}
