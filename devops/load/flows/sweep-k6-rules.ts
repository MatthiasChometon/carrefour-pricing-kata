import { bodyOf, del, get } from '../lib/api-client.ts';
import { K6_RULE_PREFIX } from './k6-rule-prefix.constants.ts';

type DraftPage = {
  readonly items: readonly { readonly id: number; readonly name: string }[];
  readonly total: number;
};

const PAGE_SIZE = 100;

/**
 * Teardown: deletes the k6 drafts an interrupted iteration left behind (a run aborted between the
 * creation and the deletion), so the database ends as it started. Its requests are tagged
 * `teardown`, outside every endpoint threshold and percentile of the run.
 */
export const sweepK6Rules = (token: string): number => {
  const leftovers: number[] = [];
  for (let page = 1; ; page += 1) {
    const response = get(
      '/pricing-rules',
      { name: 'teardown', kind: 'cleanup', token },
      { status: 'draft', page, pageSize: PAGE_SIZE },
    );
    if (response.status !== 200) {
      break;
    }
    const drafts = bodyOf<DraftPage>(response);
    leftovers.push(
      ...drafts.items.filter((rule) => rule.name.startsWith(K6_RULE_PREFIX)).map((rule) => rule.id),
    );
    if (page * PAGE_SIZE >= drafts.total) {
      break;
    }
  }
  leftovers.forEach((id) =>
    del(`/pricing-rules/${id}`, { name: 'teardown', kind: 'cleanup', token }),
  );
  return leftovers.length;
};
