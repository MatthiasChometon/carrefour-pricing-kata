import { join } from 'node:path';

export const migrationsDirectory = (): string => join(import.meta.dirname, 'migrations');

export const seedDirectory = (): string => join(import.meta.dirname, 'seed');

export const envFilePath = (): string => join(import.meta.dirname, '..', '.env');
