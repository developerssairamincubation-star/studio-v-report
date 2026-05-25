import type { PoolClient } from 'pg';

import { pool } from '../../src/db/pool';

let client: PoolClient | null = null;

beforeEach(async () => {
  client = await pool.connect();
  await client.query('BEGIN');
});

afterEach(async () => {
  if (!client) {
    return;
  }

  await client.query('ROLLBACK');
  client.release();
  client = null;
});
