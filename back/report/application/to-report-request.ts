import type { DailyStatsRequest } from '../domain/daily-stats/daily-stats-request.type.ts';
import type { EffectivenessRequest } from '../domain/effectiveness/effectiveness-request.type.ts';
import type { ExportRequest } from '../domain/export/export-request.type.ts';
import type { TopRulesRequest } from '../domain/ranking/top-rules-request.type.ts';
import type { UpliftRequest } from '../domain/uplift/uplift-request.type.ts';
import type { DailyStatsQueryDto } from './dto/daily-stats/daily-stats-query.dto.ts';
import type { EffectivenessQueryDto } from './dto/effectiveness/effectiveness-query.dto.ts';
import type { ExportRequestDto } from './dto/export/export-request.dto.ts';
import type { TopRulesQueryDto } from './dto/ranking/top-rules-query.dto.ts';
import type { UpliftQueryDto } from './dto/uplift/uplift-query.dto.ts';

const instantOf = (value: string | undefined): Date | undefined =>
  value === undefined ? undefined : new Date(value);

export const toEffectivenessRequest = (dto: EffectivenessQueryDto): EffectivenessRequest => ({
  from: instantOf(dto.from),
  to: instantOf(dto.to),
  ...(dto.segmentCode !== undefined && { segmentCode: dto.segmentCode }),
  ...(dto.kind !== undefined && { kind: dto.kind }),
  ...(dto.sort !== undefined && { sort: dto.sort }),
  ...(dto.order !== undefined && { order: dto.order }),
  ...(dto.page !== undefined && { page: dto.page }),
  ...(dto.pageSize !== undefined && { pageSize: dto.pageSize }),
});

export const toTopRulesRequest = (dto: TopRulesQueryDto): TopRulesRequest => ({
  from: instantOf(dto.from),
  to: instantOf(dto.to),
  ...(dto.metric !== undefined && { metric: dto.metric }),
  ...(dto.limit !== undefined && { limit: dto.limit }),
});

export const toDailyStatsRequest = (
  ruleId: number,
  dto: DailyStatsQueryDto,
): DailyStatsRequest => ({
  ruleId,
  ...(dto.from !== undefined && { from: dto.from }),
  ...(dto.to !== undefined && { to: dto.to }),
});

export const toUpliftRequest = (ruleId: number, dto: UpliftQueryDto): UpliftRequest => ({
  ruleId,
  from: instantOf(dto.from),
  to: instantOf(dto.to),
  referenceFrom: instantOf(dto.referenceFrom),
  referenceTo: instantOf(dto.referenceTo),
});

/** A request without a body exports the default period. */
export const toExportRequest = (dto: ExportRequestDto): ExportRequest => ({
  ...(dto.from !== undefined && { from: dto.from }),
  ...(dto.to !== undefined && { to: dto.to }),
});
