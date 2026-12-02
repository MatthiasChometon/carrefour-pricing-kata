import { existsSync } from 'node:fs';

/** Loads a dotenv file when it exists; variables already set in the environment win. */
export const loadEnvFileIfPresent = (envFilePath: string): void => {
  if (existsSync(envFilePath)) {
    process.loadEnvFile(envFilePath);
  }
};
