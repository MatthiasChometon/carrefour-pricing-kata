import { ApiProperty } from '@nestjs/swagger';

export class CustomerSegmentResponseDto {
  @ApiProperty({ example: 'loyalty' })
  readonly code!: string;

  @ApiProperty({ example: 'Loyalty card holder' })
  readonly label!: string;
}
