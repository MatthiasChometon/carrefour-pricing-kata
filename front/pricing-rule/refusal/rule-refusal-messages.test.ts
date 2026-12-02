import { describe, expect, it } from 'vitest';
import { catalogueMessage, inBothLocales } from '@/shared/testing/catalogue-message';
import { RULE_FORM_ERROR_BY_CODE, RULE_VIOLATION_BY_CODE } from '../form/saving/rule-problem';
import { RULE_STATUS_ERROR_BY_CODE } from '../status/rule-status-error';
import { COMMON_RULE_REFUSAL_BY_CODE } from './common-rule-refusal';

const common = Object.values(COMMON_RULE_REFUSAL_BY_CODE);

/** Each problem code a rule screen maps, as the message it ends on, plus the fallbacks. */
const paths = [
  ...Object.values(RULE_VIOLATION_BY_CODE).map(([, error]) => `Rules.form.errors.${error}`),
  ...[...Object.values(RULE_FORM_ERROR_BY_CODE), ...common, 'forbidden', 'rejected'].map(
    (error) => `Rules.form.formErrors.${error}`,
  ),
  ...[...Object.values(RULE_STATUS_ERROR_BY_CODE), ...common, 'forbidden', 'failed'].map(
    (error) => `Rules.actions.errors.${error}`,
  ),
];

describe('rule refusal messages', () => {
  it.each(inBothLocales([...new Set(paths)]))('%s has a message at %s', (locale, path) => {
    expect(catalogueMessage(locale, path)).toBeDefined();
  });
});
