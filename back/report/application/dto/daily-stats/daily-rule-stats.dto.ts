import { ApiProperty } from '@nestjs/swagger';

export class DailyRuleStatsDto {
  @ApiProperty({ format: 'date', description: 'A day of Europe/Paris.', example: '2026-11-14' })
  readonly day!: string;

  @ApiProperty({ example: 131 })
  readonly lines!: number;

  @ApiProperty({ example: 209 })
  readonly units!: number;

  @ApiProperty({
    description:
      'Raw revenue of the lines the rule discounted that day: a stacked line counts whole for ' +
      'each of its rules.',
    example: 243120,
  })
  readonly revenueCents!: number;

  @ApiProperty({
    description:
      'The same lines, each split between its rules pro rata of their discounts, exact to the ' +
      'cent: adds up across rules.',
    example: 239870,
  })
  readonly attributedRevenueCents!: number;

  @ApiProperty({ example: 20990 })
  readonly discountCents!: number;
}
