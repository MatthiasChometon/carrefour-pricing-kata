'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { useActionState, useEffect, useRef, useState } from 'react';
import type { CustomerSegment, Product } from '@/shared/catalog/catalog.type';
import { ProductPicker } from '@/shared/catalog/product-picker';
import { useSegmentName } from '@/shared/catalog/use-segment-name';
import { centsToEuros, EUROS_FORMAT } from '@/shared/format/money';
import { Button } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty-state';
import { FormField } from '@/shared/ui/form-field';
import { Input } from '@/shared/ui/input';
import { NativeSelect } from '@/shared/ui/native-select';
import { BasketLines, type BasketLine } from './basket-lines';
import { QuoteResult } from '../result/quote-result';
import { QuoteResultSkeleton } from '../result/quote-result-skeleton';
import { SimulationAlert } from './submission/simulation-alert';
import {
  DEFAULT_SEGMENT,
  readSimulationForm,
  validateSimulation,
  type SimulationFieldErrors,
} from './validation/simulation-form';
import { INITIAL_SIMULATION_STATE, type SimulationState } from './submission/simulation-state';

const QUANTITY_ERROR_ID = 'basket-quantity-error';
const FORM_ID = 'simulator-form';

type SimulateAction = (previous: SimulationState, form: FormData) => Promise<SimulationState>;

/** Errors found in the browser before sending, tied to the attempt they were found after. */
type BrowserCheck = { afterAttempt: number; errors: SimulationFieldErrors };

/**
 * The basket simulator: pick products and quantities, a segment and an instant, then price it.
 * The result is announced once, and the focus moves to its heading (or to what went wrong).
 */
export const Simulator = ({
  segments,
  now,
  action,
}: {
  segments: readonly CustomerSegment[];
  /** The Paris wall-clock time the page was rendered at, the default instant. */
  now: string;
  action: SimulateAction;
}): React.JSX.Element => {
  const t = useTranslations('Simulator');
  const format = useFormatter();
  const segmentName = useSegmentName(segments);
  const [state, formAction, pending] = useActionState(action, INITIAL_SIMULATION_STATE);
  // Controlled: React resets the uncontrolled fields of a form after its action has run.
  const [lines, setLines] = useState<BasketLine[]>([]);
  const [segmentCode, setSegmentCode] = useState(DEFAULT_SEGMENT);
  const [at, setAt] = useState(now);
  const [browserCheck, setBrowserCheck] = useState<BrowserCheck | undefined>(undefined);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const browserErrors =
    browserCheck?.afterAttempt === state.attempt ? browserCheck.errors : undefined;
  const errors = browserErrors ?? (state.status === 'refused' ? state.fieldErrors : {});
  const announced = pending ? undefined : state;

  useEffect(() => {
    if (state.status === 'priced') {
      resultHeading.current?.focus();
      return;
    }
    if (state.status === 'refused' || browserErrors !== undefined) {
      const invalid = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
      (invalid ?? alertRef.current)?.focus();
    }
  }, [state, browserErrors]);

  const addProduct = (product: Product): void => {
    setLines((current) =>
      current.some((line) => line.productId === product.id)
        ? current.map((line) =>
            line.productId === product.id
              ? { ...line, quantity: String((Number(line.quantity) || 0) + 1) }
              : line,
          )
        : [
            ...current,
            {
              productId: product.id,
              label: product.label,
              unitPriceCents: product.basePriceCents,
              quantity: '1',
            },
          ],
    );
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
      <form
        ref={formRef}
        id={FORM_ID}
        action={formAction}
        noValidate
        className="grid content-start gap-6"
        onSubmit={(event) => {
          const check = validateSimulation(readSimulationForm(new FormData(event.currentTarget)));
          if (!check.success) {
            event.preventDefault();
            setBrowserCheck({ afterAttempt: state.attempt, errors: check.errors });
            return;
          }
          setBrowserCheck(undefined);
        }}
      >
        <fieldset className="grid gap-3">
          <legend className="mb-2 font-medium">{t('basket')}</legend>
          <ProductPicker onChoose={addProduct} />
          {lines.length === 0 ? (
            <p className="text-muted-foreground text-sm">{t('emptyBasket')}</p>
          ) : (
            <BasketLines
              lines={lines}
              invalidLines={errors.quantities ?? []}
              quantityErrorId={QUANTITY_ERROR_ID}
              onQuantityChange={(productId, quantity) => {
                setLines((current) =>
                  current.map((line) =>
                    line.productId === productId ? { ...line, quantity } : line,
                  ),
                );
              }}
              onRemove={(productId) => {
                setLines((current) => current.filter((line) => line.productId !== productId));
              }}
            />
          )}
          {errors.quantities !== undefined && (
            <p id={QUANTITY_ERROR_ID} className="text-destructive text-sm">
              {t('errors.quantity')}
            </p>
          )}
          {errors.basket === 'empty' && (
            <p className="text-destructive text-sm">{t('errors.basketEmpty')}</p>
          )}
          {errors.basket === 'tooMany' && (
            <p className="text-destructive text-sm">{t('errors.basketTooMany')}</p>
          )}
          {errors.basket === 'invalidProduct' && (
            <p className="text-destructive text-sm">{t('errors.basketInvalidProduct')}</p>
          )}
          {errors.basket === 'duplicate' && (
            <p className="text-destructive text-sm">{t('errors.basketDuplicate')}</p>
          )}
        </fieldset>
        <fieldset className="grid gap-4">
          <legend className="mb-2 font-medium">{t('context')}</legend>
          <FormField id="simulator-segment" label={t('segment')}>
            {(control) => (
              <NativeSelect
                {...control}
                name="segmentCode"
                value={segmentCode}
                onChange={(event) => {
                  setSegmentCode(event.target.value);
                }}
              >
                {segments.map((segment) => (
                  <option key={segment.code} value={segment.code}>
                    {segmentName(segment.code)}
                  </option>
                ))}
              </NativeSelect>
            )}
          </FormField>
          <FormField
            id="simulator-at"
            label={t('at')}
            hint={t('atHint')}
            error={errors.at === undefined ? undefined : t('errors.atInvalid')}
          >
            {(control) => (
              <Input
                {...control}
                type="datetime-local"
                name="at"
                value={at}
                onChange={(event) => {
                  setAt(event.target.value);
                }}
              />
            )}
          </FormField>
        </fieldset>
        <Button type="submit" disabled={pending} aria-busy={pending} className="w-fit">
          {pending ? t('simulating') : t('simulate')}
        </Button>
      </form>
      <div className="grid content-start gap-4">
        <p className="sr-only" aria-live="polite">
          {announced?.status === 'priced' &&
            t('announce', {
              lines: announced.quote.lines.length,
              total: format.number(centsToEuros(announced.quote.totalCents), EUROS_FORMAT),
            })}
        </p>
        {browserErrors === undefined && state.status === 'refused' && !pending && (
          <SimulationAlert
            ref={alertRef}
            formId={FORM_ID}
            error={state.error}
            detail={state.detail}
            reference={state.reference}
          />
        )}
        {browserErrors !== undefined && (
          <SimulationAlert ref={alertRef} formId={FORM_ID} error="invalid" />
        )}
        {pending && <QuoteResultSkeleton />}
        {!pending && state.status === 'priced' && (
          <QuoteResult quote={state.quote} segments={segments} headingRef={resultHeading} />
        )}
        {!pending && state.status === 'idle' && (
          <EmptyState title={t('result.idleTitle')} description={t('result.idleDescription')} />
        )}
      </div>
    </div>
  );
};
