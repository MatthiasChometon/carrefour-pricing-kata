import { existsSync } from 'node:fs';

export const readDatabaseUrl = (envFilePath: string): string => {
  if (existsSync(envFilePath)) {
    process.loadEnvFile(envFilePath);
  }
  const databaseUrl = process.env['DATABASE_URL'];
  if (databaseUrl === undefined || databaseUrl === '') {
    throw new Error('DATABASE_URL is not set (see back/.env.example)');
  }
  return databaseUrl;
};
