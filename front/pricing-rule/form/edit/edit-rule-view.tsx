import { useTranslations } from 'next-intl';
import { EmptyState } from '@/shared/ui/state/empty-state';
import { ErrorState } from '@/shared/ui/state/error-state';
import { RuleForm } from '../rule-form';
import { RuleFormLayout } from '../rule-form-layout';
import { saveRule } from '../saving/save-rule.action';
import { ruleToFormValues } from '../values/rule-to-form-values';
import type { RuleToEdit } from './load-rule-to-edit';

/**
 * Edits a draft or an active rule at the version just read. The form is keyed by that version, so
 * the reload offered after a conflict starts it again from the newer rule. An archived rule, or a
 * catalogue that could not be read, shows why the form is missing instead.
 */
export const EditRuleView = ({ rule, productLabel, catalog }: RuleToEdit): React.JSX.Element => {
  const t = useTranslations('Rules');
  return (
    <RuleFormLayout
      backHref={`/rules/${String(rule.id)}`}
      backLabel={t('form.backToRule')}
      title={t('form.editTitle', { name: rule.name })}
      description={
        rule.status === 'active' ? t('form.editActiveDescription') : t('form.editDraftDescription')
      }
    >
      {rule.status === 'archived' && (
        <EmptyState title={t('form.archivedTitle')} description={t('form.archivedDescription')} />
      )}
      {rule.status !== 'archived' && !catalog.ok && (
        <ErrorState
          title={t('form.catalogErrorTitle')}
          description={t('loadError.description')}
          reference={catalog.problem.correlationId}
        />
      )}
      {rule.status !== 'archived' && catalog.ok && (
        <RuleForm
          key={rule.version}
          mode={{ kind: 'edit', id: rule.id, version: rule.version, status: rule.status }}
          initialValues={ruleToFormValues(rule, productLabel)}
          categories={catalog.data.categories}
          segments={catalog.data.segments}
          action={saveRule}
        />
      )}
    </RuleFormLayout>
  );
};
