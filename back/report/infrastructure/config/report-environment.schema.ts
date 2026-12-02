import { existsSync } from 'node:fs';
import { z } from 'zod';

/** BigQuery dataset and table names: letters, digits and underscores (no `$` partition decorator). */
const bigQueryName = z
  .string()
  .regex(/^\w{1,1024}$/, { error: 'must be letters, digits and underscores only' });

/** The settings of the report slice: the export to BigQuery, on once a project and a dataset are set. */
export const reportEnvironmentSchema = z
  .object({
    BIGQUERY_PROJECT_ID: z
      .string()
      .regex(/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/, { error: 'must be a Google Cloud project id' })
      .optional(),
    BIGQUERY_DATASET: bigQueryName.optional(),
    BIGQUERY_TABLE: bigQueryName.default('rule_daily_stats'),
    BIGQUERY_LOCATION: z.string().min(2).default('EU'),
    /** Read by the Google client itself (Application Default Credentials); checked here early. */
    GOOGLE_APPLICATION_CREDENTIALS: z
      .string()
      .refine((path) => existsSync(path), { error: 'must point to an existing key file' })
      .optional(),
  })
  .refine(
    (env) => (env.BIGQUERY_PROJECT_ID === undefined) === (env.BIGQUERY_DATASET === undefined),
    {
      error: 'BIGQUERY_PROJECT_ID and BIGQUERY_DATASET go together: set both, or neither',
      path: ['BIGQUERY_DATASET'],
    },
  );
