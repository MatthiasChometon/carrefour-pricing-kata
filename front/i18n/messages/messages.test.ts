import { describe, expect, it } from 'vitest';
import { messages } from './messages';

/** Every leaf key of a catalogue, as dotted paths (`Shell.nav.rules`). */
const leafKeys = (catalogue: object, prefix = ''): string[] =>
  Object.entries(catalogue).flatMap(([key, value]) =>
    typeof value === 'object' && value !== null
      ? leafKeys(value as object, `${prefix}${key}.`)
      : [`${prefix}${key}`],
  );

describe('message catalogues', () => {
  it('give French exactly the keys of English, no more, no less', () => {
    expect(leafKeys(messages.fr).sort()).toEqual(leafKeys(messages.en).sort());
  });

  it.each(Object.entries(messages))('leave no %s message empty', (_locale, catalogue) => {
    const values = leafKeys(catalogue).map((path) =>
      path
        .split('.')
        .reduce<unknown>((node, key) => (node as Record<string, unknown>)[key], catalogue),
    );

    expect(values.every((value) => typeof value === 'string' && value.trim() !== '')).toBe(true);
  });
});
