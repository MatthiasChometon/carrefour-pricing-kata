import { TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/shared/i18n/navigation';
import type { RuleShadowing, ShadowingRule } from '../../data/pricing-rule.type';

/**
 * Warns that active rules can keep this one off a line (ADR 0028): it never applies when one of
 * them beats it everywhere, it only may not otherwise. Nothing shows when no rule can beat it.
 * The page reloads after an activation, so the warning shows as soon as the rule is active.
 */
export const RuleShadowingAlert = ({
  shadowing,
}: {
  shadowing: RuleShadowing;
}): React.JSX.Element | null => {
  const t = useTranslations('Rules.shadowing');
  if (shadowing.shadowedBy.length === 0) {
    return null;
  }
  const reasonOf = (rule: ShadowingRule): string =>
    rule.reason === 'higher_priority'
      ? t('higherPriority', { priority: rule.priority })
      : t('samePriority', { priority: rule.priority });
  return (
    <section
      aria-labelledby="rule-shadowing-title"
      className="grid gap-2 rounded-md border border-amber-600/50 p-4 text-sm dark:border-amber-400/50"
    >
      <h2 id="rule-shadowing-title" className="flex items-center gap-2 font-medium">
        <TriangleAlert aria-hidden="true" className="size-4 text-amber-700 dark:text-amber-400" />
        {shadowing.fullyShadowed ? t('fullyShadowedTitle') : t('mayBeShadowedTitle')}
      </h2>
      <p className="text-muted-foreground">
        {shadowing.fullyShadowed ? t('fullyShadowedDescription') : t('mayBeShadowedDescription')}
      </p>
      <ul className="grid list-disc gap-1 pl-5">
        {shadowing.shadowedBy.map((rule) => (
          <li key={rule.id}>
            <Link href={`/rules/${String(rule.id)}`} className="font-medium underline">
              {rule.name}
            </Link>{' '}
            <span className="text-muted-foreground">
              {t('beats', {
                reason: reasonOf(rule),
                where: rule.everywhere ? t('everywhere') : t('somewhere'),
              })}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
};
