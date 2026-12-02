import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { getSession } from '@/shared/session/session';
import { canWriteRules } from '@/pricing-rule/access/can-write-rules';
import { RuleLoadError } from '@/pricing-rule/detail/rule-load-error';
import { EditRuleView } from '@/pricing-rule/form/edit/edit-rule-view';
import { loadRuleToEdit } from '@/pricing-rule/form/edit/load-rule-to-edit';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getTranslations('Rules.form'))('editShortTitle'),
});

/** Edits a rule: only a pricing manager reaches the form, the others go back to the rule. */
const EditRulePage = async ({
  params,
}: PageProps<'/[locale]/rules/[id]/edit'>): Promise<React.JSX.Element> => {
  const [{ locale, id }, session] = await Promise.all([params, getSession()]);
  if (!canWriteRules(session?.role)) {
    redirect(`/${locale}/rules/${id}`);
  }
  const loaded = await loadRuleToEdit(id);
  return loaded.ok ? <EditRuleView {...loaded.data} /> : <RuleLoadError problem={loaded.problem} />;
};

export default EditRulePage;
