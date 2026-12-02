import { prepareDatabase } from './database/prepare-database.ts';
import { readStackSettings } from './stack-settings.ts';

/** Playwright global setup: the dedicated database is migrated and seeded once per run. */
const globalSetup = async (): Promise<void> => {
  await prepareDatabase(readStackSettings().databaseUrl);
};

export default globalSetup;
