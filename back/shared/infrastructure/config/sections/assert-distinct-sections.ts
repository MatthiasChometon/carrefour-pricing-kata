import type { ConfigSection } from './config-section.type.ts';
import { DuplicateConfigSectionError } from './duplicate-config-section.error.ts';

export const assertDistinctSections = (sections: readonly ConfigSection[]): void => {
  const seen = new Set<ConfigSection['provide']>();
  for (const { provide } of sections) {
    if (seen.has(provide)) throw new DuplicateConfigSectionError(provide.name);
    seen.add(provide);
  }
};
