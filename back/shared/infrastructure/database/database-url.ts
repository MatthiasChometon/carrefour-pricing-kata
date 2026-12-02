import { loadEnvFileIfPresent } from '../config/loading/load-env-file.ts';

export const readDatabaseUrl = (envFilePath: string): string => {
  loadEnvFileIfPresent(envFilePath);
  const databaseUrl = process.env['DATABASE_URL'];
  if (databaseUrl === undefined || databaseUrl === '') {
    throw new Error('DATABASE_URL is not set (see .env.example)');
  }
  return databaseUrl;
};
