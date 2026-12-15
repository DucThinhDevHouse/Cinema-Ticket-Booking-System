import { getDb } from '../config/db.js';
import { createKnexStore } from './knex.store.js';
import { createMemoryStore } from './memory.store.js';

export function createStore({ db = undefined, useMemory = false } = {}) {
  if (useMemory) return createMemoryStore();
  const knexInstance = db === undefined ? getDb() : db;
  if (knexInstance) return createKnexStore(knexInstance);
  return createMemoryStore();
}
