import { ApiProperty } from '@nestjs/swagger';
import { ShadowingRuleDto } from './shadowing-rule.dto.ts';

/** OpenAPI only: the active rules that can keep the rule shown off a line (ADR 0028). */
export class RuleShadowingDto {
  @ApiProperty({
    description:
      'An active rule beats it everywhere it applies: it will never apply while the active ' +
      'rules and the catalogue stay as they are. False does not prove it will apply: see ' +
      '`shadowedBy`.',
    example: false,
  })
  readonly fullyShadowed!: boolean;

  @ApiProperty({
    type: [ShadowingRuleDto],
    description:
      'The active rules that may, each on its own, beat it on at least one product, segment and ' +
      'moment where it is in force, highest priority first, then by id; several rules that ' +
      'beat it only together are not listed. Empty for an archived or ended rule.',
  })
  readonly shadowedBy!: ShadowingRuleDto[];
}
