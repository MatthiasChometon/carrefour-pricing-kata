import type { Type } from '@nestjs/common';
import { getSchemaPath } from '@nestjs/swagger';
import type { DiscriminatedSchema } from './discriminated-schema.type.ts';

export type KindVariants = { percentage: Type; fixed_amount: Type; buy_x_get_y: Type };

/** A `oneOf` discriminated by `kind`, so clients see one exact shape per kind of rule. */
export const byKind = (variants: KindVariants): DiscriminatedSchema => ({
  oneOf: Object.values(variants).map((variant) => ({ $ref: getSchemaPath(variant) })),
  discriminator: {
    propertyName: 'kind',
    mapping: Object.fromEntries(
      Object.entries(variants).map(([kind, variant]) => [kind, getSchemaPath(variant)]),
    ),
  },
});
