import { randomUUID } from 'node:crypto';

const SAFE_ID = /^[\w-]{8,64}$/;

export function genReqId(req, res) {
  const incoming = req.headers['x-request-id'];
  const id = SAFE_ID.test(incoming ?? '') ? incoming : randomUUID();
  res.setHeader('X-Request-Id', id);
  return id;
}
