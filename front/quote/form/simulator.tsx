'use client';

import { useFormatter, useTranslations } from 'next-intl';
import type { CustomerSegment } from '@/shared/catalog/catalog.type';
import { centsToEuros, EUROS_FORMAT } from '@/shared/format/money';
import { Button } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/state/empty-state';
import { QuoteResult } from '../result/quote-result';
import { QuoteResultSkeleton } from '../result/quote-result-skeleton';
import { BasketFieldset } from './basket/basket-fieldset';
import { useBasket } from './basket/use-basket';
import { ContextFieldset } from './context-fieldset';
import { SimulationAlert } from './submission/simulation-alert';
import { useSimulation, type SimulateAction } from './submission/use-simulation';

const FORM_ID = 'simulator-form';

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
  const basket = useBasket();
  const simulation = useSimulation(action);
  const { state, formAction, pending, browserErrors, onSubmit, errors } = simulation;
  const { formRef, alertRef, resultHeadingRef } = simulation;
  const announced = pending ? undefined : state;

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
      <form
        ref={formRef}
        id={FORM_ID}
        action={formAction}
        noValidate
        className="grid content-start gap-6"
        onSubmit={onSubmit}
      >
        <BasketFieldset basket={basket} errors={errors} />
        <ContextFieldset segments={segments} now={now} errors={errors} />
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
            reference={state.reference}
          />
        )}
        {browserErrors !== undefined && (
          <SimulationAlert ref={alertRef} formId={FORM_ID} error="invalid" />
        )}
        {pending && <QuoteResultSkeleton />}
        {!pending && state.status === 'priced' && (
          <QuoteResult quote={state.quote} segments={segments} headingRef={resultHeadingRef} />
        )}
        {!pending && state.status === 'idle' && (
          <EmptyState title={t('result.idleTitle')} description={t('result.idleDescription')} />
        )}
      </div>
    </div>
  );
};
