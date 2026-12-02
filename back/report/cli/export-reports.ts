import 'reflect-metadata';
import { join } from 'node:path';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../../app.module.ts';
import { toExportSummaryResponse } from '../application/to-report-response.ts';
import { ExportRuleDailyStats } from '../domain/export/export-rule-daily-stats.use-case.ts';
import { DomainError } from '../../shared/domain/domain-error.ts';
import { InvalidConfigError } from '../../shared/infrastructure/config/loading/invalid-config.error.ts';
import { loadConfig } from '../../shared/infrastructure/config/loading/load-config.ts';
import { loadEnvFileIfPresent } from '../../shared/infrastructure/config/loading/load-env-file.ts';
import { InvalidExportArgumentError } from './invalid-export-argument.error.ts';
import { parseExportArgs } from './parse-export-args.ts';

/**
 * `pnpm --filter @oneprice/back report:export [--from YYYY-MM-DD] [--to YYYY-MM-DD]`: the same
 * use case as POST /reports/exports, for a scheduler (cron, Cloud Scheduler job) that holds no
 * user token. Run from dist (decorators need the compiled output): `report:export` builds first,
 * `report:export:run` runs the dist already built (what a scheduler calls after the deploy's
 * build). Prints the summary as JSON and exits 1 on a refused period, a bad argument or a missing
 * configuration.
 *
 * It sits in `report/cli/`, beside `module.ts`, as a composition root of the slice (it reads the
 * configuration and boots the app), not in `application/`, which never reaches the infrastructure.
 */
const exportReports = async (): Promise<void> => {
  loadEnvFileIfPresent(join(process.cwd(), '.env'));
  const request = parseExportArgs(process.argv.slice(2));
  const config = loadConfig(process.env);
  const context = await NestFactory.createApplicationContext(
    AppModule.register(config),
    // No HTTP edge here: Nest's own logger, warnings and errors only.
    { logger: ['error', 'warn'] },
  );
  try {
    const summary = await context.get(ExportRuleDailyStats).execute(request);
    console.log(JSON.stringify(toExportSummaryResponse(summary)));
  } finally {
    await context.close();
  }
};

const isExpectedFailure = (error: unknown): error is Error =>
  error instanceof DomainError ||
  error instanceof InvalidConfigError ||
  error instanceof InvalidExportArgumentError;

try {
  await exportReports();
} catch (error) {
  if (!isExpectedFailure(error)) {
    throw error;
  }
  console.error(error.message);
  process.exitCode = 1;
}
