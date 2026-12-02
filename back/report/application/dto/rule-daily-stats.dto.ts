import { ApiProperty } from '@nestjs/swagger';
import { DailyRuleStatsDto } from './daily-rule-stats.dto.ts';

export class RuleDailyStatsDto {
  @ApiProperty({ example: 7 })
  readonly ruleId!: number;

  @ApiProperty({ format: 'date', description: 'First Paris day included.', example: '2026-11-01' })
  readonly from!: string;

  @ApiProperty({ format: 'date', description: 'First Paris day excluded.', example: '2026-12-01' })
  readonly to!: string;

  @ApiProperty({
    description: 'When the daily statistics were last refreshed: later sales are not counted.',
    example: '2026-12-02T03:00:00.000Z',
  })
  readonly refreshedAt!: string;

  @ApiProperty({
    type: [DailyRuleStatsDto],
    description: 'One entry per day, zeros on the days the rule discounted nothing.',
  })
  readonly days!: DailyRuleStatsDto[];
}
