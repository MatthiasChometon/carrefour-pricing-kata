import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { getSession } from '@/shared/session/session';
import { canWriteRules } from '@/pricing-rule/access/can-write-rules';
import { loadRuleFormCatalog } from '@/pricing-rule/form/load-rule-form-catalog';
import { RuleForm } from '@/pricing-rule/form/rule-form';
import { RuleFormLayout } from '@/pricing-rule/form/rule-form-layout';
import { EMPTY_RULE_FORM } from '@/pricing-rule/form/values/empty-rule-form';
import { saveRule } from '@/pricing-rule/form/saving/save-rule.action';
import { ErrorState } from '@/shared/ui/state/error-state';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getTranslations('Rules.form'))('createTitle'),
});

/** A new draft rule; only a pricing manager reaches the form, the others go back to the list. */
const NewRulePage = async ({
  params,
}: PageProps<'/[locale]/rules/new'>): Promise<React.JSX.Element> => {
  const [{ locale }, session] = await Promise.all([params, getSession()]);
  if (!canWriteRules(session?.role)) {
    redirect(`/${locale}/rules`);
  }
  const [catalog, t] = await Promise.all([loadRuleFormCatalog(), getTranslations('Rules')]);
  return (
    <RuleFormLayout
      backHref="/rules"
      backLabel={t('detail.back')}
      title={t('form.createTitle')}
      description={t('form.createDescription')}
    >
      {catalog.ok ? (
        <RuleForm
          mode={{ kind: 'create' }}
          initialValues={EMPTY_RULE_FORM}
          categories={catalog.data.categories}
          segments={catalog.data.segments}
          action={saveRule}
        />
      ) : (
        <ErrorState
          title={t('form.catalogErrorTitle')}
          description={t('loadError.description')}
          reference={catalog.problem.correlationId}
        />
      )}
    </RuleFormLayout>
  );
};

export default NewRulePage;
