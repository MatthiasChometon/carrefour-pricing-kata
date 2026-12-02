import { ApiProperty } from '@nestjs/swagger';
import {
  PRICING_RULE_STATUSES,
  type PricingRuleStatus,
} from '../../../domain/status/pricing-rule-status.ts';
import { TimeWindowDto } from '../time-window.dto.ts';

/** OpenAPI only: what every rule shows, whatever its kind. */
export abstract class PricingRuleResponseBaseDto {
  @ApiProperty({ example: 31 })
  readonly id!: number;

  @ApiProperty({ example: 'Coffee -10 % on Saturday evenings' })
  readonly name!: string;

  @ApiProperty({ type: String, nullable: true, example: 'Loyalty week' })
  readonly description!: string | null;

  @ApiProperty({ type: Number, nullable: true, example: 12 })
  readonly productId!: number | null;

  @ApiProperty({ type: Number, nullable: true, example: null })
  readonly categoryId!: number | null;

  @ApiProperty({ type: String, nullable: true, example: 'loyalty' })
  readonly segmentCode!: string | null;

  @ApiProperty({ example: '2026-09-30T22:00:00.000Z' })
  readonly validFrom!: string;

  @ApiProperty({ type: String, nullable: true, example: '2026-10-31T23:00:00.000Z' })
  readonly validUntil!: string | null;

  @ApiProperty({ example: 50 })
  readonly priority!: number;

  @ApiProperty({ example: false })
  readonly stackable!: boolean;

  @ApiProperty({ enum: PRICING_RULE_STATUSES, example: 'draft' })
  readonly status!: PricingRuleStatus;

  @ApiProperty({ description: 'Send it back in PATCH requests.', example: 1 })
  readonly version!: number;

  @ApiProperty({ type: [TimeWindowDto] })
  readonly timeWindows!: TimeWindowDto[];

  @ApiProperty({ example: '2026-09-01T08:00:00.000Z' })
  readonly createdAt!: string;

  @ApiProperty({ example: '2026-09-01T08:00:00.000Z' })
  readonly updatedAt!: string;
}
