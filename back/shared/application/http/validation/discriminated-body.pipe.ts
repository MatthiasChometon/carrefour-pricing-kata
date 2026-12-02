import type { PipeTransform, Type } from '@nestjs/common';
import { RequestValidationException } from './request-validation.exception.ts';
import { createValidationPipe } from './validation.pipe.ts';

/**
 * Validates a body against the DTO class its discriminator names (e.g. `kind`), so each variant
 * only accepts its own fields: whitelist + forbidNonWhitelisted reject the fields of the others.
 * `whenAbsent` is the class used when the body carries no discriminator (partial updates).
 */
export class DiscriminatedBodyPipe implements PipeTransform<unknown, Promise<unknown>> {
  private readonly validation = createValidationPipe();

  constructor(
    private readonly discriminator: string,
    private readonly variants: Readonly<Record<string, Type>>,
    private readonly whenAbsent?: Type,
  ) {}

  async transform(body: unknown): Promise<unknown> {
    return await this.validation.transform(body, { type: 'body', metatype: this.variantOf(body) });
  }

  private variantOf(body: unknown): Type {
    const tag =
      typeof body === 'object' && body !== null ? readTag(body, this.discriminator) : undefined;
    const variant =
      tag === undefined
        ? this.whenAbsent
        : typeof tag === 'string' && Object.hasOwn(this.variants, tag)
          ? this.variants[tag]
          : undefined;
    if (variant === undefined) {
      throw new RequestValidationException([
        {
          field: this.discriminator,
          message: `${this.discriminator} must be one of: ${Object.keys(this.variants).join(', ')}`,
        },
      ]);
    }
    return variant;
  }
}

const readTag = (body: object, discriminator: string): unknown =>
  (body as Record<string, unknown>)[discriminator];
