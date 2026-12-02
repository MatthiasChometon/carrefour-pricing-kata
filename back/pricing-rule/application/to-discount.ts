import type { Discount } from '../domain/discount/discount.type.ts';
import type { CreateBuyXGetYRuleDto } from './dto/create/create-buy-x-get-y-rule.dto.ts';
import type { CreateFixedAmountRuleDto } from './dto/create/create-fixed-amount-rule.dto.ts';
import type { CreatePercentageRuleDto } from './dto/create/create-percentage-rule.dto.ts';

/** The discount fields of any create or update variant that names a `kind`. */
type DiscountFields =
  | Pick<CreatePercentageRuleDto, 'kind' | 'percentageOff'>
  | Pick<CreateFixedAmountRuleDto, 'kind' | 'amountOffCents'>
  | Pick<CreateBuyXGetYRuleDto, 'kind' | 'buyQuantity' | 'getQuantity'>;

export const toDiscount = (dto: DiscountFields): Discount => {
  switch (dto.kind) {
    case 'percentage':
      return { kind: 'percentage', percentageOff: dto.percentageOff };
    case 'fixed_amount':
      return { kind: 'fixed_amount', amountOffCents: dto.amountOffCents };
    case 'buy_x_get_y':
      return { kind: 'buy_x_get_y', buyQuantity: dto.buyQuantity, getQuantity: dto.getQuantity };
  }
};
