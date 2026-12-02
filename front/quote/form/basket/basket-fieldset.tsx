import { useTranslations } from 'next-intl';
import { ProductPicker } from '@/shared/catalog/product-picker';
import type { SimulationFieldErrors } from '../validation/simulation-form';
import { BasketLines } from './basket-lines';
import type { Basket } from './use-basket';

const QUANTITY_ERROR_ID = 'basket-quantity-error';

/** The basket part of the simulator: the product search, the lines, and what is wrong with them. */
export const BasketFieldset = ({
  basket,
  errors,
}: {
  basket: Basket;
  errors: SimulationFieldErrors;
}): React.JSX.Element => {
  const t = useTranslations('Simulator');
  const basketErrors = {
    empty: t('errors.basketEmpty'),
    tooMany: t('errors.basketTooMany'),
    invalidProduct: t('errors.basketInvalidProduct'),
    duplicate: t('errors.basketDuplicate'),
  };
  return (
    <fieldset className="grid gap-3">
      <legend className="mb-2 font-medium">{t('basket')}</legend>
      <ProductPicker onChoose={basket.add} />
      {basket.lines.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t('emptyBasket')}</p>
      ) : (
        <BasketLines
          lines={basket.lines}
          invalidLines={errors.quantities ?? []}
          quantityErrorId={QUANTITY_ERROR_ID}
          onQuantityChange={basket.changeQuantity}
          onRemove={basket.remove}
        />
      )}
      {errors.quantities !== undefined && (
        <p id={QUANTITY_ERROR_ID} className="text-destructive text-sm">
          {t('errors.quantity')}
        </p>
      )}
      {errors.basket !== undefined && (
        <p className="text-destructive text-sm">{basketErrors[errors.basket]}</p>
      )}
    </fieldset>
  );
};
