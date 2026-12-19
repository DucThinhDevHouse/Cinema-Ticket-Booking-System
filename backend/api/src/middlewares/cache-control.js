export const cacheControl = (value) => (_req, res, next) => {
  res.set('Cache-Control', value);
  next();
};
