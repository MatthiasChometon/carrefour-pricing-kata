import { Controller, Get, HttpCode, HttpStatus, Post, Query, Res, UseGuards } from '@nestjs/common';
import { ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { Roles } from '../../shared/application/auth/roles.decorator.ts';
import { ApiIdParam } from '../../shared/application/http/openapi/api-id-param.decorator.ts';
import { ApiProblemResponses } from '../../shared/application/http/openapi/api-problem-responses.decorator.ts';
import { IdParam } from '../../shared/application/http/validation/id-param.decorator.ts';
import { RefreshRuleDailyStats } from '../domain/refresh-rule-daily-stats.use-case.ts';
import { ReportRuleDailyStats } from '../domain/report-rule-daily-stats.use-case.ts';
import { ReportRuleEffectiveness } from '../domain/report-rule-effectiveness.use-case.ts';
import { ReportRuleUplift } from '../domain/report-rule-uplift.use-case.ts';
import { ReportTopRules } from '../domain/report-top-rules.use-case.ts';
import { dailyStatsEtag } from './daily-stats-etag.ts';
import { DailyStatsQueryDto } from './dto/daily-stats-query.dto.ts';
import { EffectivenessPageDto } from './dto/effectiveness-page.dto.ts';
import { EffectivenessQueryDto } from './dto/effectiveness-query.dto.ts';
import { RuleDailyStatsDto } from './dto/rule-daily-stats.dto.ts';
import { RuleUpliftDto } from './dto/rule-uplift.dto.ts';
import { TopRulesQueryDto } from './dto/top-rules-query.dto.ts';
import { TopRulesDto } from './dto/top-rules.dto.ts';
import { UpliftQueryDto } from './dto/uplift-query.dto.ts';
import { RefreshRateLimitGuard } from './refresh-rate-limit.guard.ts';
import { ReportCacheHeaders } from './report-cache-headers.decorator.ts';
import type {
  EffectivenessPageResponse,
  RuleDailyStatsResponse,
  RuleUpliftResponse,
  TopRulesResponse,
} from './report-response.type.ts';
import {
  toDailyStatsRequest,
  toEffectivenessRequest,
  toTopRulesRequest,
  toUpliftRequest,
} from './to-report-request.ts';
import {
  toEffectivenessPageResponse,
  toRuleDailyStatsResponse,
  toRuleUpliftResponse,
  toTopRulesResponse,
} from './to-report-response.ts';

const PERIOD_PROBLEMS = 'Invalid date, `from` not before `to`, or a period over 366 days.';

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
    400: `${PERIOD_PROBLEMS} Or an unknown metric, or a limit out of 1..50.`,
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
    400: 'Invalid id or date, `from` not before `to`, or more than 366 days.',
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
      'same number of Paris days. Weak ETag of the body.',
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
}
