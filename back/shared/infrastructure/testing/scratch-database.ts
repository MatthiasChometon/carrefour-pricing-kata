import type { Pool } from 'pg';
import { createPool } from '../database/pool.ts';
import { serverUrl, withDatabaseName } from './test-database-url.ts';

export type ScratchDatabase = {
  pool: Pool;
  drop: () => Promise<void>;
};

export const createScratchDatabase = async (name: string): Promise<ScratchDatabase> => {
  await recreateDatabase(name);
  const pool = createPool(withDatabaseName(serverUrl(), name));
  return {
    pool,
    drop: async () => {
      await pool.end();
      await dropDatabase(name);
    },
  };
};

export const recreateDatabase = async (name: string): Promise<void> => {
  await dropDatabase(name);
  await runOnServer(`create database ${name}`);
};

const dropDatabase = async (name: string): Promise<void> => {
  await runOnServer(`drop database if exists ${name} with (force)`);
};

const runOnServer = async (statement: string): Promise<void> => {
  const admin = createPool(serverUrl());
  try {
    await admin.query(statement);
  } finally {
    await admin.end();
  }
};
