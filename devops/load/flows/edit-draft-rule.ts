import { bodyOf, del, patch, post } from '../lib/api-client.ts';
import { expectStatus } from '../lib/expect-status.ts';
import { categoryId, integerBetween } from '../lib/random.ts';
import { K6_RULE_PREFIX } from './k6-rule-prefix.constants.ts';

type CreatedRule = { readonly id: number; readonly version: number };

/**
 * A manager drafting a promotion: create a draft rule owned by k6, adjust it, then delete it (an
 * unused draft can be deleted). It is never activated, so quotes and reports stay untouched.
 */
export const editDraftRule = (token: string): void => {
  const created = post(
    '/pricing-rules',
    {
      name: `${K6_RULE_PREFIX} ${__VU}-${__ITER}`,
      kind: 'percentage',
      percentageOff: integerBetween(5, 30),
      categoryId: categoryId(),
      validFrom: '2027-01-01T00:00:00.000Z',
    },
    { name: 'rule_create', kind: 'write', token },
  );
  if (!expectStatus(created, 201, 'rule creation')) {
    return;
  }
  const rule = bodyOf<CreatedRule>(created);
  const updated = patch(
    `/pricing-rules/${rule.id}`,
    { version: rule.version, kind: 'percentage', percentageOff: integerBetween(5, 30) },
    { name: 'rule_update', kind: 'write', token },
  );
  expectStatus(updated, 200, 'rule update');
  const deleted = del(`/pricing-rules/${rule.id}`, { name: 'rule_delete', kind: 'write', token });
  expectStatus(deleted, 204, 'rule deletion');
};
