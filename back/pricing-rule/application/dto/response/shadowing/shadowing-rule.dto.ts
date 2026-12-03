import { ApiProperty } from '@nestjs/swagger';
import {
  SHADOWING_REASONS,
  type ShadowingReason,
} from '../../../../domain/shadowing/shadowing-reason.ts';

/** OpenAPI only: an active rule that can keep the rule shown off a line. */
export class ShadowingRuleDto {
  @ApiProperty({ example: 12 })
  readonly id!: number;

  @ApiProperty({ example: 'Drinks -20 %' })
  readonly name!: string;

  @ApiProperty({ example: 80 })
  readonly priority!: number;

  @ApiProperty({ example: false })
  readonly stackable!: boolean;

  @ApiProperty({
    enum: SHADOWING_REASONS,
    description:
      '`higher_priority`: it ranks first. `same_priority`: it wins when it takes more off, or ' +
      'as much with a lower id (ADR 0013).',
    example: 'higher_priority',
  })
  readonly reason!: ShadowingReason;

  @ApiProperty({
    description:
      'It keeps the rule off every line the rule can apply to, from now on; otherwise only off ' +
      'some products, segments, moments or amounts.',
    example: true,
  })
  readonly everywhere!: boolean;
}
