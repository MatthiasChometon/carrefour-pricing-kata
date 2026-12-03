'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import type { Category, CustomerSegment } from '@/shared/catalog/catalog.type';
import { ProductPicker } from '@/shared/catalog/product-picker';
import { useSegmentName } from '@/shared/catalog/use-segment-name';
import { Button } from '@/shared/ui/button';
import { FormField } from '@/shared/ui/form-field';
import { NativeSelect } from '@/shared/ui/native-select';
import type { RuleField } from '../values/rule-form.schema';
import type { RuleFormValues, TargetType } from '../values/rule-form-values';

/** One product (searched) or one category, then the customer segment. */
export const TargetFields = ({
  values,
  categories,
  segments,
  errorOf,
  onProductChange,
}: {
  values: RuleFormValues;
  categories: readonly Category[];
  segments: readonly CustomerSegment[];
  errorOf: (field: RuleField) => string | undefined;
  /** The product hidden input changes without a change event: the form is told here. */
  onProductChange: () => void;
}): React.JSX.Element => {
  const t = useTranslations('Rules.form');
  const tPicker = useTranslations('ProductPicker');
  const tSegment = useTranslations('Segments');
  const segmentName = useSegmentName(segments);
  const [targetType, setTargetType] = useState<TargetType>(values.targetType);
  const [product, setProduct] = useState({ id: values.productId, label: values.productLabel });
  const productError = errorOf('productId');
  return (
    <fieldset className="grid gap-4">
      <legend className="mb-2 font-medium">{t('target')}</legend>
      <div role="radiogroup" aria-label={t('targetType')} className="flex flex-wrap gap-4 text-sm">
        {(['product', 'category'] as const).map((type) => (
          <label key={type} className="flex items-center gap-2">
            <input
              type="radio"
              name="targetType"
              value={type}
              checked={targetType === type}
              className="accent-primary size-4"
              onChange={() => {
                setTargetType(type);
              }}
            />
            {type === 'product' ? t('targetProduct') : t('targetCategory')}
          </label>
        ))}
      </div>
      {targetType === 'product' ? (
        <div className="grid gap-2">
          <input type="hidden" name="productId" value={product.id} />
          <input type="hidden" name="productLabel" value={product.label} />
          <p className="text-sm" aria-live="polite">
            {product.id === ''
              ? tPicker('none')
              : tPicker('chosen', {
                  label: product.label === '' ? `#${product.id}` : product.label,
                })}
          </p>
          <ProductPicker
            invalid={productError !== undefined}
            describedBy={productError === undefined ? undefined : 'rule-productId-error'}
            onChoose={(chosen) => {
              setProduct({ id: String(chosen.id), label: chosen.label });
              onProductChange();
            }}
          />
          {productError !== undefined && (
            <p id="rule-productId-error" className="text-destructive text-sm">
              {productError}
            </p>
          )}
          {product.id !== '' && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-fit"
              onClick={() => {
                setProduct({ id: '', label: '' });
                onProductChange();
              }}
            >
              {tPicker('change')}
            </Button>
          )}
        </div>
      ) : (
        <FormField id="rule-categoryId" label={t('category')} error={errorOf('categoryId')}>
          {(control) => (
            <NativeSelect {...control} name="categoryId" defaultValue={values.categoryId}>
              <option value="">{t('chooseCategory')}</option>
              {categories.map((category) => (
                <option key={category.id} value={String(category.id)}>
                  {category.label}
                </option>
              ))}
            </NativeSelect>
          )}
        </FormField>
      )}
      <FormField id="rule-segmentCode" label={t('segment')} error={errorOf('segmentCode')}>
        {(control) => (
          <NativeSelect {...control} name="segmentCode" defaultValue={values.segmentCode}>
            <option value="">{tSegment('all')}</option>
            {segments.map((segment) => (
              <option key={segment.code} value={segment.code}>
                {segmentName(segment.code)}
              </option>
            ))}
          </NativeSelect>
        )}
      </FormField>
    </fieldset>
  );
};
