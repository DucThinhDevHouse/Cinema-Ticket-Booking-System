import express from 'express';
import { cacheControl } from '../../middlewares/cache-control.js';
import { createMoviesController } from './movies.controller.js';

export function createMoviesRouter(store) {
  const router = express.Router();
  const controller = createMoviesController(store);

  router.get('/movies/autocomplete', cacheControl('public, max-age=30'), controller.autocomplete);
  router.get('/movies/:idOrSlug', cacheControl('public, max-age=60'), controller.detail);
  router.get('/movies', cacheControl('public, max-age=60'), controller.list);
  router.get('/genres', cacheControl('public, max-age=300'), controller.listGenres);

  return router;
}
