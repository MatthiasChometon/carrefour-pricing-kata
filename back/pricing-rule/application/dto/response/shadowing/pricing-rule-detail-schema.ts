import { getSchemaPath } from '@nestjs/swagger';
import { RESPONSE_VARIANTS } from '../pricing-rule-response-schema.ts';
import { RuleShadowingDto } from './rule-shadowing.dto.ts';

const WITH_SHADOWING = {
  type: 'object',
  required: ['shadowing'],
  properties: { shadowing: { $ref: getSchemaPath(RuleShadowingDto) } },
};

/**
 * One rule as `GET /pricing-rules/:id` and activation return it: the rule and its shadowing. One
 * `allOf` per kind rather than one around the whole `oneOf`, so clients keep `kind` narrowing.
 */
export const PRICING_RULE_DETAIL_SCHEMA = {
  oneOf: Object.values(RESPONSE_VARIANTS).map((variant) => ({
    allOf: [{ $ref: getSchemaPath(variant) }, WITH_SHADOWING],
  })),
};
