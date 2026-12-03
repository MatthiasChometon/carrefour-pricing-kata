import { ApiProperty } from '@nestjs/swagger';
import {
  HISTORY_ACTIONS,
  HISTORY_SUBJECTS,
  type HistoryAction,
  type HistorySubject,
} from '../../../../domain/history/history-entry-kind.ts';
import { FieldChangeDto } from './field-change.dto.ts';

/** OpenAPI only: one write to the rule or to one of its time windows. */
export class RuleHistoryEntryDto {
  @ApiProperty({ example: '2026-09-16T08:00:00.000Z' })
  readonly at!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'Id of the user who made it, or the script that did (`seed`); `null` when none was named.',
    example: '7',
  })
  readonly actor!: string | null;

  @ApiProperty({ enum: HISTORY_ACTIONS, example: 'updated' })
  readonly action!: HistoryAction;

  @ApiProperty({
    enum: HISTORY_SUBJECTS,
    description: 'The rule itself, or one of its time windows.',
    example: 'rule',
  })
  readonly subject!: HistorySubject;

  @ApiProperty({
    type: [FieldChangeDto],
    description:
      'The fields whose value differs, in the order of the rule. Columns the store sets ' +
      '(version, createdAt, updatedAt) are left out.',
  })
  readonly changes!: FieldChangeDto[];
}
