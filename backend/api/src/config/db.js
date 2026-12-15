import knex from 'knex';
import knexConfig from '../../knexfile.js';

let instance = null;

export function getDb() {
  if (instance) return instance;
  const env = process.env.NODE_ENV || 'development';
  const cfg = knexConfig[env] || knexConfig.development;
  if (!cfg?.connection) return null;
  instance = knex(cfg);
  return instance;
}

export async function destroyDb() {
  if (instance) {
    await instance.destroy();
    instance = null;
  }
}
