'use client';

import { Pencil } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useOptimistic, useRef, useTransition } from 'react';
import { toast } from 'sonner';
import { Link, useRouter } from '@/shared/i18n/navigation';
import { Button, buttonVariants } from '@/shared/ui/button';
import { RuleStatusBadge } from '@/shared/pricing-vocabulary/rule-status-badge';
import type { PricingRuleStatus } from '@/shared/pricing-vocabulary/rule-status';
import { ConfirmActionButton } from './confirm-action-button';
import { activateRule, archiveRule, deleteRule } from './rule-status.actions';
import type { RuleStatusOutcome } from './rule-status-error';
import { useStatusErrorMessage } from './use-status-error-message';

type Props = { id: number; version: number; status: PricingRuleStatus; canWrite: boolean };

/**
 * The status of a rule and what a pricing manager can do from it. The new status shows at once
 * (optimistic) and falls back if the API refuses; a conflict reloads the rule.
 */
export const RuleStatusPanel = ({ id, version, status, canWrite }: Props): React.JSX.Element => {
  const t = useTranslations('Rules');
  const errorMessage = useStatusErrorMessage();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [shownStatus, showStatus] = useOptimistic(status);
  const statusRef = useRef<HTMLParagraphElement>(null);

  const run = (
    next: PricingRuleStatus | undefined,
    change: () => Promise<RuleStatusOutcome>,
    done: string,
  ): void => {
    startTransition(async () => {
      if (next !== undefined) {
        showStatus(next);
      }
      const outcome = await change();
      if (!outcome.ok) {
        toast.error(errorMessage(outcome.error));
        if (outcome.error === 'conflict' || outcome.error === 'notFound') {
          router.refresh();
        }
        return;
      }
      toast.success(done);
      if (next === undefined) {
        router.push('/rules');
        return;
      }
      router.refresh();
      // The button that was pressed is gone: keep the focus on the status it changed.
      statusRef.current?.focus();
    });
  };

  return (
    <section aria-label={t('actions.label')} className="grid gap-3">
      <p
        ref={statusRef}
        tabIndex={-1}
        className="flex items-center gap-2 outline-none"
        aria-live="polite"
      >
        <span className="text-muted-foreground text-sm">{t('columns.status')}</span>
        <RuleStatusBadge status={shownStatus} />
        {pending && <span className="text-muted-foreground text-sm">{t('actions.working')}</span>}
      </p>
      {canWrite ? (
        <div className="flex flex-wrap gap-2">
          {shownStatus !== 'archived' &&
            (pending ? (
              // A link cannot be disabled: while a change runs, a disabled button stands in for it.
              <Button variant="outline" disabled>
                <Pencil aria-hidden="true" />
                {t('detail.edit')}
              </Button>
            ) : (
              <Link
                href={`/rules/${String(id)}/edit`}
                className={buttonVariants({ variant: 'outline' })}
              >
                <Pencil aria-hidden="true" />
                {t('detail.edit')}
              </Link>
            ))}
          {shownStatus === 'draft' && (
            <ConfirmActionButton
              label={t('actions.activate')}
              title={t('actions.activateTitle')}
              description={t('actions.activateDescription')}
              disabled={pending}
              onConfirm={() => {
                run('active', () => activateRule(id, version), t('actions.activated'));
              }}
            />
          )}
          {shownStatus !== 'archived' && (
            <ConfirmActionButton
              label={t('actions.archive')}
              title={t('actions.archiveTitle')}
              description={t('actions.archiveDescription')}
              disabled={pending}
              onConfirm={() => {
                run('archived', () => archiveRule(id, version), t('actions.archived'));
              }}
            />
          )}
          {shownStatus === 'draft' && (
            <ConfirmActionButton
              label={t('actions.delete')}
              title={t('actions.deleteTitle')}
              description={t('actions.deleteDescription')}
              destructive
              disabled={pending}
              onConfirm={() => {
                run(undefined, () => deleteRule(id), t('actions.deleted'));
              }}
            />
          )}
        </div>
      ) : (
        <p className="text-muted-foreground text-sm">{t('detail.readOnly')}</p>
      )}
    </section>
  );
};
