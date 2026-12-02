import type { Locator } from '@playwright/test';

/**
 * The definition of a term in a description list of `scope`: the first term with exactly that
 * text, paired with its definition by position (each `dt` has one `dd`). Call it once the list is
 * rendered: the terms are read once, the definition it returns is retried by `expect`.
 */
export const definitionOf = async (scope: Locator, term: string): Promise<Locator> => {
  const terms = await scope.getByRole('term').allInnerTexts();
  const index = terms.findIndex((text) => text.trim() === term);
  if (index === -1) {
    throw new Error(`No term "${term}" among: ${terms.join(', ')}`);
  }
  return scope.getByRole('definition').nth(index);
};
