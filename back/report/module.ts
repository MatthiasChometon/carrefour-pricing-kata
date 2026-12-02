import { Module } from '@nestjs/common';
import pg from 'pg';
import type { Clock } from '../shared/domain/clock.type.ts';
import { CLOCK } from '../shared/infrastructure/clock/clock.token.ts';
import { ReportController } from './application/controller.ts';
import { ReportRuleDailyStats } from './domain/daily-stats/report-rule-daily-stats.use-case.ts';
import { ReportedRuleDirectory } from './domain/directory/reported-rule-directory.ts';
import { ReportRuleEffectiveness } from './domain/effectiveness/report-rule-effectiveness.use-case.ts';
import { ExportRuleDailyStats } from './domain/export/export-rule-daily-stats.use-case.ts';
import { ReportExporter } from './domain/exporter/report-exporter.ts';
import { ReportTopRules } from './domain/ranking/report-top-rules.use-case.ts';
import { RuleReportReader } from './domain/reading/rule-report-reader.ts';
import { DailyStatsRefresher } from './domain/refresh/daily-stats-refresher.ts';
import { RefreshRuleDailyStats } from './domain/refresh/refresh-rule-daily-stats.use-case.ts';
import { ReportRuleUplift } from './domain/uplift/report-rule-uplift.use-case.ts';
import { createReportExporter } from './infrastructure/bigquery/create-report-exporter.ts';
import { ReportConfig } from './infrastructure/config/report-config.ts';
import { PgDailyStatsRefresher } from './infrastructure/daily-stats/pg-daily-stats-refresher.ts';
import { PgReportedRuleDirectory } from './infrastructure/directory/pg-reported-rule-directory.ts';
import { PgRuleReportReader } from './infrastructure/reading/pg-rule-report-reader.ts';

/**
 * Read-only slice over the sales: the only writes are the refresh of a materialized view and the
 * export of its closed days to the warehouse.
 */
@Module({
  controllers: [ReportController],
  providers: [
    {
      provide: RuleReportReader,
      useFactory: (pool: pg.Pool): RuleReportReader => new PgRuleReportReader(pool),
      inject: [pg.Pool],
    },
    {
      provide: ReportedRuleDirectory,
      useFactory: (pool: pg.Pool): ReportedRuleDirectory => new PgReportedRuleDirectory(pool),
      inject: [pg.Pool],
    },
    {
      provide: DailyStatsRefresher,
      useFactory: (pool: pg.Pool): DailyStatsRefresher => new PgDailyStatsRefresher(pool),
      inject: [pg.Pool],
    },
    {
      provide: ReportRuleEffectiveness,
      useFactory: (
        reader: RuleReportReader,
        directory: ReportedRuleDirectory,
        clock: Clock,
      ): ReportRuleEffectiveness => new ReportRuleEffectiveness(reader, directory, clock),
      inject: [RuleReportReader, ReportedRuleDirectory, CLOCK],
    },
    {
      provide: ReportTopRules,
      useFactory: (reader: RuleReportReader, clock: Clock): ReportTopRules =>
        new ReportTopRules(reader, clock),
      inject: [RuleReportReader, CLOCK],
    },
    {
      provide: ReportRuleDailyStats,
      useFactory: (
        reader: RuleReportReader,
        directory: ReportedRuleDirectory,
        clock: Clock,
      ): ReportRuleDailyStats => new ReportRuleDailyStats(reader, directory, clock),
      inject: [RuleReportReader, ReportedRuleDirectory, CLOCK],
    },
    {
      provide: ReportRuleUplift,
      useFactory: (
        reader: RuleReportReader,
        directory: ReportedRuleDirectory,
        clock: Clock,
      ): ReportRuleUplift => new ReportRuleUplift(reader, directory, clock),
      inject: [RuleReportReader, ReportedRuleDirectory, CLOCK],
    },
    {
      provide: RefreshRuleDailyStats,
      useFactory: (refresher: DailyStatsRefresher): RefreshRuleDailyStats =>
        new RefreshRuleDailyStats(refresher),
      inject: [DailyStatsRefresher],
    },
    {
      provide: ReportExporter,
      useFactory: (config: ReportConfig): ReportExporter =>
        createReportExporter(config.values.bigQueryExport),
      inject: [ReportConfig],
    },
    {
      provide: ExportRuleDailyStats,
      useFactory: (
        reader: RuleReportReader,
        refresher: DailyStatsRefresher,
        exporter: ReportExporter,
        clock: Clock,
      ): ExportRuleDailyStats => new ExportRuleDailyStats(reader, refresher, exporter, clock),
      inject: [RuleReportReader, DailyStatsRefresher, ReportExporter, CLOCK],
    },
  ],
})
export class ReportModule {}
