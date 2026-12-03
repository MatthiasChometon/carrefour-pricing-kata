import { ApiProperty, type ApiPropertyOptions } from '@nestjs/swagger';
import type { HistoryValue } from '../../../../domain/history/rule-history-entry.type.ts';

/** A plain value of any of the types a rule or a time window holds. */
const HISTORY_VALUE: ApiPropertyOptions = {
  oneOf: [{ type: 'string' }, { type: 'number' }, { type: 'boolean' }],
  nullable: true,
};

/** OpenAPI only: one field an entry changed. */
export class FieldChangeDto {
  @ApiProperty({
    description:
      'The field as the rule or its time window shows it, e.g. `status`, `validUntil`, `startsAt`.',
    example: 'status',
  })
  readonly field!: string;

  @ApiProperty({
    ...HISTORY_VALUE,
    description: 'Its value before; `null` on a creation, or when it had none.',
    example: 'draft',
  })
  readonly from!: HistoryValue;

  @ApiProperty({
    ...HISTORY_VALUE,
    description: 'Its value after; `null` on a deletion, or when it has none.',
    example: 'active',
  })
  readonly to!: HistoryValue;
}
