import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, IsString } from 'class-validator';

/** Shape only: the domain checks the weekday range, the HH:MM format, the order and overlaps. */
export class TimeWindowDto {
  @ApiProperty({ description: 'ISO weekday: 1 = Monday .. 7 = Sunday.', example: 6 })
  @IsNumber()
  readonly isoWeekday!: number;

  @ApiProperty({ description: 'Europe/Paris wall-clock time, HH:MM.', example: '17:00' })
  @IsString()
  readonly startsAt!: string;

  @ApiProperty({
    description: 'Europe/Paris wall-clock time, HH:MM, exclusive; 24:00 ends the day.',
    example: '19:00',
  })
  @IsString()
  readonly endsAt!: string;
}
