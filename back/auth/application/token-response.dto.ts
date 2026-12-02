import { ApiProperty } from '@nestjs/swagger';

export class TokenResponseDto {
  @ApiProperty({ description: 'HS256 JWT, sent back as "Authorization: Bearer <token>".' })
  readonly accessToken!: string;

  @ApiProperty({ enum: ['Bearer'] })
  readonly tokenType!: 'Bearer';

  @ApiProperty({ description: 'Lifetime of the token, in seconds.', example: 900 })
  readonly expiresIn!: number;
}
