import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import pg from 'pg';
import { backDirectory } from '../paths.ts';
import { SEED_TODAY } from './seed-calendar.constants.ts';

const DATABASE_NAME = /^[a-z_][a-z0-9_]{0,62}$/;
/** The seed wipes the business tables: only a database named as disposable may be targeted. */
const DISPOSABLE_SEGMENTS: readonly string[] = ['test', 'e2e'];

const isDisposable = (name: string): boolean =>
  name.split('_').some((segment) => DISPOSABLE_SEGMENTS.includes(segment));

const databaseNameOf = (url: URL): string => {
  const name = decodeURIComponent(url.pathname.slice(1));
  if (!DATABASE_NAME.test(name)) {
    throw new Error(`Unexpected end-to-end database name: "${name}"`);
  }
  if (!isDisposable(name)) {
    throw new Error(
      `Refusing to seed "${name}": an end-to-end database name needs a "test" or "e2e" segment.`,
    );
  }
  return name;
};

/** Creates the dedicated database when it does not exist yet, through the `postgres` database. */
const ensureDatabase = async (databaseUrl: string): Promise<void> => {
  const target = new URL(databaseUrl);
  const name = databaseNameOf(target);
  const maintenance = new URL(databaseUrl);
  maintenance.pathname = '/postgres';
  const client = new pg.Client({ connectionString: maintenance.toString() });
  await client.connect();
  try {
    const existing = await client.query('select 1 from pg_database where datname = $1', [name]);
    if (existing.rowCount === 0) {
      // Identifiers cannot be bound as parameters: the name is checked against DATABASE_NAME above.
      await client.query(`create database "${name}"`);
    }
  } finally {
    await client.end();
  }
};

/** Runs one of the back's database scripts (`db/migrate.ts`, `db/seed.ts`) on the given database. */
const runBackScript = (script: string, databaseUrl: string): void => {
  execFileSync(process.execPath, [join('db', script)], {
    cwd: backDirectory(),
    env: {
      ...process.env,
      DATABASE_URL: databaseUrl,
      PGOPTIONS: `-c oneprice.seed_today=${SEED_TODAY}`,
    },
    stdio: 'inherit',
  });
};

/**
 * Brings the end-to-end database to a known state: created if needed, every migration applied,
 * then the realistic seed (it clears the business tables first, so a rerun starts from the same data)
 * on the pinned calendar of `SEED_TODAY`.
 */
export const prepareDatabase = async (databaseUrl: string): Promise<void> => {
  await ensureDatabase(databaseUrl);
  runBackScript('migrate.ts', databaseUrl);
  runBackScript('seed.ts', databaseUrl);
};
