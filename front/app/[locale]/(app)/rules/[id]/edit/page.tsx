import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { getSession } from '@/shared/session/session';
import { loadProducts } from '@/shared/catalog/catalog-data';
import { canWriteRules } from '@/pricing-rule/access/can-write-rules';
import { loadRuleOrNotFound } from '@/pricing-rule/detail/load-rule-or-not-found';
import { RuleLoadError } from '@/pricing-rule/detail/rule-load-error';
import { loadRuleFormCatalog } from '@/pricing-rule/form/load-rule-form-catalog';
import { RuleForm } from '@/pricing-rule/form/rule-form';
import { RuleFormLayout } from '@/pricing-rule/form/rule-form-layout';
import { ruleToFormValues } from '@/pricing-rule/form/values/rule-to-form-values';
import { saveRule } from '@/pricing-rule/form/saving/save-rule.action';
import { EmptyState } from '@/shared/ui/empty-state';
import { ErrorState } from '@/shared/ui/error-state';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getTranslations('Rules.form'))('editShortTitle'),
});

/**
 * Edits a draft or an active rule at the version just read. The form is keyed by that version, so
 * the reload offered after a conflict starts it again from the newer rule.
 */
const EditRulePage = async ({
  params,
}: PageProps<'/[locale]/rules/[id]/edit'>): Promise<React.JSX.Element> => {
  const [{ locale, id }, session] = await Promise.all([params, getSession()]);
  if (!canWriteRules(session?.role)) {
    redirect(`/${locale}/rules/${id}`);
  }
  const [result, catalog, t] = await Promise.all([
    loadRuleOrNotFound(id),
    loadRuleFormCatalog(),
    getTranslations('Rules'),
  ]);
  if (!result.ok) {
    return <RuleLoadError problem={result.problem} />;
  }
  const rule = result.data;
  const product = rule.productId === null ? undefined : await loadProducts([rule.productId]);
  const productLabel = product?.ok === true ? (product.data[0]?.label ?? '') : '';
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

export default EditRulePage;
