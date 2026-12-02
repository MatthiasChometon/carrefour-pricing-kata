'use client';

import { Trash2 } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { centsToEuros, EUROS_FORMAT } from '@/shared/format/money';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { MAX_QUANTITY, MIN_QUANTITY } from '../validation/simulation-form';

/** A product in the basket, with its shelf price for display and the quantity as typed. */
export type BasketLine = {
  productId: number;
  label: string;
  unitPriceCents: number;
  quantity: string;
};

/**
 * The basket: one row per product with its quantity (posted as `lineProductId` / `lineQuantity`)
 * and a remove button. A wrong quantity is marked and described by the basket's error.
 */
export const BasketLines = ({
  lines,
  invalidLines,
  quantityErrorId,
  onQuantityChange,
  onRemove,
}: {
  lines: readonly BasketLine[];
  invalidLines: readonly number[];
  quantityErrorId: string;
  onQuantityChange: (productId: number, quantity: string) => void;
  onRemove: (productId: number) => void;
}): React.JSX.Element => {
  const t = useTranslations('Simulator');
  const format = useFormatter();
  return (
    <ul className="grid gap-2">
      {lines.map((line, index) => {
        const id = `basket-quantity-${String(line.productId)}`;
        const invalid = invalidLines.includes(index);
        return (
          <li
            key={line.productId}
            className="grid grid-cols-[1fr_auto_auto] items-end gap-2 rounded-md border p-3"
          >
            <input type="hidden" name="lineProductId" value={line.productId} />
            <div className="grid gap-0.5">
              <span className="text-sm font-medium break-words">{line.label}</span>
              <span className="text-muted-foreground text-xs tabular-nums">
                {t('unitPrice', {
                  price: format.number(centsToEuros(line.unitPriceCents), EUROS_FORMAT),
                })}
              </span>
            </div>
            <div className="grid gap-1">
              <Label htmlFor={id} className="text-xs">
                {t('quantity')}
              </Label>
              <Input
                id={id}
                name="lineQuantity"
                inputMode="numeric"
                className="w-20"
                value={line.quantity}
                min={MIN_QUANTITY}
                max={MAX_QUANTITY}
                aria-invalid={invalid}
                {...(invalid ? { 'aria-describedby': quantityErrorId } : {})}
                onChange={(event) => {
                  onQuantityChange(line.productId, event.target.value);
                }}
              />
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={t('remove', { label: line.label })}
              onClick={() => {
                onRemove(line.productId);
              }}
            >
              <Trash2 aria-hidden="true" />
            </Button>
          </li>
        );
      })}
    </ul>
  );
};
