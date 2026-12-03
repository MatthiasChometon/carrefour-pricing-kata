import { ApiProperty } from '@nestjs/swagger';
import { RuleHistoryEntryDto } from './rule-history-entry.dto.ts';

export class RuleHistoryPageDto {
  @ApiProperty({ type: [RuleHistoryEntryDto], description: 'Newest first.' })
  readonly items!: RuleHistoryEntryDto[];

  @ApiProperty({ example: 1 })
  readonly page!: number;

  @ApiProperty({ example: 20 })
  readonly pageSize!: number;

  @ApiProperty({ description: 'Entries, all pages together.', example: 3 })
  readonly total!: number;
}
