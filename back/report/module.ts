import { Module } from '@nestjs/common';
import pg from 'pg';
import type { Clock } from '../shared/domain/clock.type.ts';
import { CLOCK } from '../shared/infrastructure/clock/clock.token.ts';
import { ReportController } from './application/controller.ts';
import { ExportRuleDailyStats } from './domain/export/export-rule-daily-stats.use-case.ts';
import { RefreshRuleDailyStats } from './domain/refresh/refresh-rule-daily-stats.use-case.ts';
import { ReportRuleDailyStats } from './domain/daily-stats/report-rule-daily-stats.use-case.ts';
import { ReportRuleEffectiveness } from './domain/effectiveness/report-rule-effectiveness.use-case.ts';
import { ReportRuleUplift } from './domain/uplift/report-rule-uplift.use-case.ts';
import { ReportTopRules } from './domain/ranking/report-top-rules.use-case.ts';
import { ReportExporter } from './domain/exporter/report-exporter.ts';
import { RuleReportReader } from './domain/reading/rule-report-reader.ts';
import { ReportConfig } from './infrastructure/config/report-config.ts';
import { createReportExporter } from './infrastructure/bigquery/create-report-exporter.ts';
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
      provide: ReportRuleEffectiveness,
      useFactory: (reader: RuleReportReader, clock: Clock): ReportRuleEffectiveness =>
        new ReportRuleEffectiveness(reader, clock),
      inject: [RuleReportReader, CLOCK],
    },
    {
      provide: ReportTopRules,
      useFactory: (reader: RuleReportReader, clock: Clock): ReportTopRules =>
        new ReportTopRules(reader, clock),
      inject: [RuleReportReader, CLOCK],
    },
    {
      provide: ReportRuleDailyStats,
      useFactory: (reader: RuleReportReader, clock: Clock): ReportRuleDailyStats =>
        new ReportRuleDailyStats(reader, clock),
      inject: [RuleReportReader, CLOCK],
    },
    {
      provide: ReportRuleUplift,
      useFactory: (reader: RuleReportReader, clock: Clock): ReportRuleUplift =>
        new ReportRuleUplift(reader, clock),
      inject: [RuleReportReader, CLOCK],
    },
    {
      provide: RefreshRuleDailyStats,
      useFactory: (reader: RuleReportReader): RefreshRuleDailyStats =>
        new RefreshRuleDailyStats(reader),
      inject: [RuleReportReader],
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
        exporter: ReportExporter,
        clock: Clock,
      ): ExportRuleDailyStats => new ExportRuleDailyStats(reader, exporter, clock),
      inject: [RuleReportReader, ReportExporter, CLOCK],
    },
  ],
})
export class ReportModule {}
