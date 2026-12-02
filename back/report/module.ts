import { Module } from '@nestjs/common';
import pg from 'pg';
import type { Clock } from '../shared/domain/clock.type.ts';
import { CLOCK } from '../shared/infrastructure/clock/clock.token.ts';
import { ReportController } from './application/controller.ts';
import { RefreshRuleDailyStats } from './domain/refresh-rule-daily-stats.use-case.ts';
import { ReportRuleDailyStats } from './domain/report-rule-daily-stats.use-case.ts';
import { ReportRuleEffectiveness } from './domain/report-rule-effectiveness.use-case.ts';
import { ReportRuleUplift } from './domain/report-rule-uplift.use-case.ts';
import { ReportTopRules } from './domain/report-top-rules.use-case.ts';
import { RuleReportReader } from './domain/rule-report-reader.ts';
import { PgRuleReportReader } from './infrastructure/pg-rule-report-reader.ts';

/** Read-only slice over the sales: the only write is the refresh of a materialized view. */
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
  ],
})
export class ReportModule {}
