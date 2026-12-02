import { ApiProperty } from '@nestjs/swagger';

export class ProductResponseDto {
  @ApiProperty({ example: 12 })
  readonly id!: number;

  @ApiProperty({ example: '3017620422003' })
  readonly ean!: string;

  @ApiProperty({ example: 'Ground coffee 250 g' })
  readonly label!: string;

  @ApiProperty({ example: 3 })
  readonly categoryId!: number;

  @ApiProperty({ description: 'Price before any rule, in cents.', example: 450 })
  readonly basePriceCents!: number;
}
