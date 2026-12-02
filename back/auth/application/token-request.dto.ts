import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, Length, MaxLength } from 'class-validator';

export class TokenRequestDto {
  @ApiProperty({ example: 'manager@oneprice.example', maxLength: 254 })
  @IsEmail()
  @MaxLength(254)
  readonly email!: string;

  @ApiProperty({ example: 'demo-manager-password', minLength: 1, maxLength: 128 })
  @IsString()
  @Length(1, 128)
  readonly password!: string;

  @ApiProperty({
    description:
      'Cloudflare Turnstile response token produced by the sign-in widget, single use, checked ' +
      'before the credentials.',
    example: 'XXXX.DUMMY.TOKEN.XXXX',
    minLength: 1,
    maxLength: 2048,
  })
  @IsString()
  @Length(1, 2048)
  readonly captchaToken!: string;
}
