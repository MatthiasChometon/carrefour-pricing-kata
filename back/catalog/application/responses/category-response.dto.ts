import { ApiProperty } from '@nestjs/swagger';

export class CategoryResponseDto {
  @ApiProperty({ example: 3 })
  readonly id!: number;

  @ApiProperty({ example: 'drinks' })
  readonly code!: string;

  @ApiProperty({ example: 'Drinks' })
  readonly label!: string;
}
