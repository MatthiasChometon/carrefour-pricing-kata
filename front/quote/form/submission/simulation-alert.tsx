import { useTranslations } from 'next-intl';
import { Button } from '@/shared/ui/button';
import type { SimulationError } from './simulation-state';

/** Why the basket got no price; a failure that is not the basket's fault offers to try again. */
export const SimulationAlert = ({
  error,
  detail,
  reference,
  formId,
  ref,
}: {
  error: SimulationError;
  detail?: string | undefined;
  reference?: string | undefined;
  /** The simulator form, which the retry button submits again from outside it. */
  formId: string;
  ref: React.Ref<HTMLDivElement>;
}): React.JSX.Element => {
  const t = useTranslations('Simulator');
  const messages: Record<SimulationError, string> = {
    invalid: t('failures.invalid'),
    unknownProducts: t('failures.unknownProducts'),
    unknownSegment: t('failures.unknownSegment'),
    rateLimited: t('failures.rateLimited'),
    forbidden: t('failures.forbidden'),
    unavailable: t('failures.unavailable'),
    rejected: t('failures.rejected', { detail: detail ?? '' }),
  };
  const retryable = error === 'unavailable' || error === 'rateLimited' || error === 'rejected';
  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="alert"
      className="border-destructive/40 text-destructive grid gap-2 rounded-md border p-4 text-sm outline-none"
    >
      <p>{messages[error]}</p>
      {reference !== undefined && (
        <p className="text-muted-foreground text-xs">{t('reference', { reference })}</p>
      )}
      {retryable && (
        <Button type="submit" form={formId} variant="outline" className="w-fit">
          {t('retry')}
        </Button>
      )}
    </div>
  );
};
