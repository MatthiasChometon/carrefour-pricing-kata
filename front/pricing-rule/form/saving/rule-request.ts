import type { components } from '@/shared/api/schema';
import type { RuleInput } from '../values/rule-form.schema';

type Schemas = components['schemas'];

export type CreateRuleBody =
  | Schemas['CreatePercentageRuleDto']
  | Schemas['CreateFixedAmountRuleDto']
  | Schemas['CreateBuyXGetYRuleDto'];

export type UpdateRuleBody =
  | Schemas['UpdatePricingRuleBaseDto']
  | Schemas['UpdatePercentageRuleDto']
  | Schemas['UpdateFixedAmountRuleDto']
  | Schemas['UpdateBuyXGetYRuleDto'];

/** The POST body of a new rule: every field, the discount of its kind. */
export const toCreateRuleBody = (input: RuleInput): CreateRuleBody => ({
  name: input.name,
  description: input.description,
  productId: 'productId' in input.target ? input.target.productId : null,
  categoryId: 'categoryId' in input.target ? input.target.categoryId : null,
  segmentCode: input.segmentCode,
  validFrom: input.validFrom.toISOString(),
  validUntil: input.validUntil?.toISOString() ?? null,
  priority: input.priority,
  stackable: input.stackable,
  timeWindows: input.timeWindows,
  ...input.discount,
});

/**
 * The PATCH body of an edited rule. A draft is rewritten whole; an active rule is frozen except
 * for its name, description, priority and end of validity (ADR 0012), so only those are sent.
 */
export const toUpdateRuleBody = (
  input: RuleInput,
  { version, status }: { version: number; status: 'draft' | 'active' },
): UpdateRuleBody =>
  status === 'draft'
    ? { version, ...toCreateRuleBody(input) }
    : {
        version,
        name: input.name,
        description: input.description,
        priority: input.priority,
        validUntil: input.validUntil?.toISOString() ?? null,
      };
