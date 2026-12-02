import { ApiProperty } from '@nestjs/swagger';
import type { TokenResponse } from './token-response.type.ts';

/** The OpenAPI description of TokenResponse: the compiler keeps both shapes the same. */
export class TokenResponseDto implements TokenResponse {
  @ApiProperty({ description: 'HS256 JWT, sent back as "Authorization: Bearer <token>".' })
  readonly accessToken!: string;

  @ApiProperty({ enum: ['Bearer'] })
  readonly tokenType!: 'Bearer';

  @ApiProperty({ description: 'Lifetime of the token, in seconds.', example: 900 })
  readonly expiresIn!: number;
}
