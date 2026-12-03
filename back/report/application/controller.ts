import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBody, ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { Roles } from '../../auth/public.ts';
import { ApiIdParam } from '../../shared/application/http/openapi/api-id-param.decorator.ts';
import { ApiProblemResponses } from '../../shared/application/http/openapi/api-problem-responses.decorator.ts';
import { IdParam } from '../../shared/application/http/validation/id-param/id-param.decorator.ts';
import { ExportRuleDailyStats } from '../domain/export/export-rule-daily-stats.use-case.ts';
import { RefreshRuleDailyStats } from '../domain/refresh/refresh-rule-daily-stats.use-case.ts';
import { ReportRuleDailyStats } from '../domain/daily-stats/report-rule-daily-stats.use-case.ts';
import { ReportRuleEffectiveness } from '../domain/effectiveness/report-rule-effectiveness.use-case.ts';
import { ReportRuleUplift } from '../domain/uplift/report-rule-uplift.use-case.ts';
import { ReportTopRules } from '../domain/ranking/report-top-rules.use-case.ts';
import { dailyStatsEtag } from './caching/daily-stats-etag.ts';
import { DailyStatsQueryDto } from './dto/daily-stats/daily-stats-query.dto.ts';
import { EffectivenessPageDto } from './dto/effectiveness/effectiveness-page.dto.ts';
import { EffectivenessQueryDto } from './dto/effectiveness/effectiveness-query.dto.ts';
import { ExportRequestDto } from './dto/export/export-request.dto.ts';
import { ExportSummaryDto } from './dto/export/export-summary.dto.ts';
import { RuleDailyStatsDto } from './dto/daily-stats/rule-daily-stats.dto.ts';
import { RuleUpliftDto } from './dto/uplift/rule-uplift.dto.ts';
import { TopRulesQueryDto } from './dto/ranking/top-rules-query.dto.ts';
import { TopRulesDto } from './dto/ranking/top-rules.dto.ts';
import { UpliftQueryDto } from './dto/uplift/uplift-query.dto.ts';
import {
  DAILY_STATS_PROBLEMS,
  EXPORT_PROBLEMS,
  PERIOD_PROBLEMS,
  TOP_RULES_PROBLEMS,
} from './openapi/report-problems.constants.ts';
import { ExportRateLimitGuard } from './rate-limit/export-rate-limit.guard.ts';
import { RefreshRateLimitGuard } from './rate-limit/refresh-rate-limit.guard.ts';
import { ReportCacheHeaders } from './caching/report-cache-headers.decorator.ts';
import type {
  EffectivenessPageResponse,
  ExportSummaryResponse,
  RuleDailyStatsResponse,
  RuleUpliftResponse,
  TopRulesResponse,
} from './report-response.type.ts';
import {
  toDailyStatsRequest,
  toEffectivenessRequest,
  toExportRequest,
  toTopRulesRequest,
  toUpliftRequest,
} from './to-report-request.ts';
import {
  toEffectivenessPageResponse,
  toExportSummaryResponse,
  toRuleDailyStatsResponse,
  toRuleUpliftResponse,
  toTopRulesResponse,
} from './to-report-response.ts';

/**
 * US2, read-only: how effective the pricing rules are. Periods are half-open and at most 366
 * days; money is in integer cents; rates are ratios rounded to 4 decimals.
 */
@ApiTags('reports')
@Controller('reports')
export class ReportController {
  constructor(
    private readonly effectiveness: ReportRuleEffectiveness,
    private readonly topRules: ReportTopRules,
    private readonly dailyStats: ReportRuleDailyStats,
    private readonly uplift: ReportRuleUplift,
    private readonly refreshDailyStats: RefreshRuleDailyStats,
    private readonly exportDailyStats: ExportRuleDailyStats,
  ) {}

  @Get('rules/effectiveness')
  @Roles('pricing_manager', 'data_analyst')
  @ReportCacheHeaders()
  @ApiOkResponse({
    description:
      'Whole Paris days from the daily materialized view, partial days and the days since its ' +
      'last refresh live from the receipts. Weak ETag of the body: 304 when unchanged.',
    type: EffectivenessPageDto,
  })
  @ApiProblemResponses({
    400: `${PERIOD_PROBLEMS} Or an unknown kind, sort or order, or a page out of range.`,
    422: 'Unknown segment (unknown_segment), like POST /quotes.',
    429: 'Too many requests.',
  })
  async ruleEffectiveness(
    @Query() query: EffectivenessQueryDto,
  ): Promise<EffectivenessPageResponse> {
    return toEffectivenessPageResponse(
      await this.effectiveness.execute(toEffectivenessRequest(query)),
    );
  }

  @Get('rules/top')
  @Roles('pricing_manager', 'data_analyst')
  @ReportCacheHeaders()
  @ApiOkResponse({
    description: 'The best and the worst rules on one metric. Weak ETag of the body.',
    type: TopRulesDto,
  })
  @ApiProblemResponses({
    400: TOP_RULES_PROBLEMS,
    429: 'Too many requests.',
  })
  async top(@Query() query: TopRulesQueryDto): Promise<TopRulesResponse> {
    return toTopRulesResponse(await this.topRules.execute(toTopRulesRequest(query)));
  }

  @Get('rules/:id/daily')
  @ApiIdParam()
  @Roles('pricing_manager', 'data_analyst')
  @ReportCacheHeaders()
  @ApiOkResponse({
    description:
      'Read from the daily materialized view, as fresh as `refreshedAt`. Weak ETag derived from ' +
      '`refreshedAt` and the query: 304 until the next refresh. Private, revalidated each time.',
    type: RuleDailyStatsDto,
  })
  @ApiProblemResponses({
    400: DAILY_STATS_PROBLEMS,
    404: 'No such rule.',
    429: 'Too many requests.',
  })
  async daily(
    @IdParam() id: number,
    @Query() query: DailyStatsQueryDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<RuleDailyStatsResponse> {
    const stats = await this.dailyStats.execute(toDailyStatsRequest(id, query));
    response.setHeader('ETag', dailyStatsEtag(stats));
    return toRuleDailyStatsResponse(stats);
  }

  @Get('rules/:id/uplift')
  @ApiIdParam()
  @Roles('pricing_manager', 'data_analyst')
  @ReportCacheHeaders()
  @ApiOkResponse({
    description:
      'Revenue of the targeted products over the period against a reference period of the ' +
      'same number of Paris days, so totals compare without a per-day average. A correlation, ' +
      'not the effect of the rule: see `upliftRate` for its limits. Weak ETag of the body.',
    type: RuleUpliftDto,
  })
  @ApiProblemResponses({
    400:
      `${PERIOD_PROBLEMS} Or a reference period given by one bound only, spanning another number ` +
      'of Paris days (November against October), or overlapping the period.',
    404: 'No such rule.',
    429: 'Too many requests.',
  })
  async ruleUplift(
    @IdParam() id: number,
    @Query() query: UpliftQueryDto,
  ): Promise<RuleUpliftResponse> {
    return toRuleUpliftResponse(await this.uplift.execute(toUpliftRequest(id, query)));
  }

  @Post('refresh')
  @Roles('pricing_manager')
  @UseGuards(RefreshRateLimitGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({
    description:
      'The daily statistics are refreshed (readers kept the previous ones meanwhile); ' +
      '`refreshedAt` of the daily report says when.',
  })
  @ApiProblemResponses({
    403: 'Only a pricing manager refreshes.',
    429: 'Two refreshes a minute at most, per user.',
  })
  async refresh(): Promise<void> {
    await this.refreshDailyStats.execute();
  }

  @Post('exports')
  @Roles('pricing_manager')
  @UseGuards(ExportRateLimitGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    description:
      'Each closed Paris day of the period replaces its partition of the BigQuery table whole ' +
      '(an empty day empties it): exporting the same days again changes nothing but ' +
      '`exported_at`. Synchronous, one load job per day.',
    type: ExportSummaryDto,
  })
  @ApiProblemResponses({
    400: EXPORT_PROBLEMS,
    403: 'Only a pricing manager exports.',
    409:
      'A day the daily statistics do not cover in full yet (export_period_not_closed): refresh ' +
      'them or wait; `closedUntil` is the first day not exportable.',
    429: 'Two exports a minute at most, per user.',
    503: 'BigQuery is not configured on this server (report_export_disabled).',
  })
  @ApiBody({ type: ExportRequestDto, required: false })
  async export(@Body() body: ExportRequestDto): Promise<ExportSummaryResponse> {
    return toExportSummaryResponse(await this.exportDailyStats.execute(toExportRequest(body)));
  }
}
