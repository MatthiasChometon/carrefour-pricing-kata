import { ApiProperty } from '@nestjs/swagger';

export class DailyRuleStatsDto {
  @ApiProperty({ format: 'date', description: 'A day of Europe/Paris.', example: '2026-11-14' })
  readonly day!: string;

  @ApiProperty({ example: 131 })
  readonly lines!: number;

  @ApiProperty({ example: 209 })
  readonly units!: number;

  @ApiProperty({ example: 243120 })
  readonly revenueCents!: number;

  @ApiProperty({ example: 20990 })
  readonly discountCents!: number;
}
