import type { DiscountValue } from '../../domain/discount/discount-value.type.ts';
import type { CreateBuyXGetYRuleDto } from '../dto/create/create-buy-x-get-y-rule.dto.ts';
import type { CreateFixedAmountRuleDto } from '../dto/create/create-fixed-amount-rule.dto.ts';
import type { CreatePercentageRuleDto } from '../dto/create/create-percentage-rule.dto.ts';

/** The discount fields of any create or update variant that names a `kind`. */
type DiscountFields =
  | Pick<CreatePercentageRuleDto, 'kind' | 'percentageOff'>
  | Pick<CreateFixedAmountRuleDto, 'kind' | 'amountOffCents'>
  | Pick<CreateBuyXGetYRuleDto, 'kind' | 'buyQuantity' | 'getQuantity'>;

/** Keeps the fields of the kind only: a variant DTO also carries the common rule fields. */
export const toDiscount = (dto: DiscountFields): DiscountValue => {
  if (dto.kind === 'percentage') {
    return { kind: dto.kind, percentageOff: dto.percentageOff };
  }
  if (dto.kind === 'fixed_amount') {
    return { kind: dto.kind, amountOffCents: dto.amountOffCents };
  }
  return { kind: dto.kind, buyQuantity: dto.buyQuantity, getQuantity: dto.getQuantity };
};
