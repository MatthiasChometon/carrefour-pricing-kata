import { ApiProperty } from '@nestjs/swagger';
import type { FieldError } from './field-error.type.ts';

export class FieldErrorDto implements FieldError {
  @ApiProperty({ example: 'email' })
  readonly field!: string;

  @ApiProperty({ example: 'email must be an email' })
  readonly message!: string;
}
