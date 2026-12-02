import type { Pool } from 'pg';

export const resetSchema = async (pool: Pool): Promise<void> => {
  await pool.query('drop schema public cascade');
  await pool.query('create schema public');
};
