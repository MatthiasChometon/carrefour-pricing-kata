import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Min } from 'class-validator';

/** Activating or archiving is a write like a patch: it is based on the version the client read. */
export class ChangePricingRuleStatusDto {
  @ApiProperty({ description: 'The version last read; 409 if the rule changed since.', example: 1 })
  @IsInt()
  @Min(1)
  readonly version!: number;
}
