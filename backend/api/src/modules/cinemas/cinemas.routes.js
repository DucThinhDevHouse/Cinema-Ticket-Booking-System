import express from 'express';
import { cacheControl } from '../../middlewares/cache-control.js';

export function createCinemasRouter(store) {
  const router = express.Router();

  router.get('/cinemas', cacheControl('public, max-age=300'), async (_req, res) => {
    const cinemas = await store.listCinemas();
    res.json({ data: cinemas });
  });

  return router;
}
