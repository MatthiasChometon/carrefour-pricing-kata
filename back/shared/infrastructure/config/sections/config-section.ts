import type { ConfigSection, ConfigSectionClass } from './config-section.type.ts';

/** Ties a section to its token at compile time: the value must be an instance of that class. */
export const configSection = <T extends object>(
  provide: ConfigSectionClass<T>,
  useValue: T,
): ConfigSection<T> => ({ provide, useValue });
