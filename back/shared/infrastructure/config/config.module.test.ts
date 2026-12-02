import { describe, expect, it } from 'vitest';
import { ConfigModule } from './config.module.ts';
import { configSection } from './sections/config-section.ts';
import { DuplicateConfigSectionError } from './sections/duplicate-config-section.error.ts';

class FirstSection {
  readonly name = 'first';
}

class SecondSection {
  readonly name = 'second';
}

describe('ConfigModule.register', () => {
  it('provides and exports each section under its own class', () => {
    const first = new FirstSection();
    const second = new SecondSection();

    const module = ConfigModule.register([
      configSection(FirstSection, first),
      configSection(SecondSection, second),
    ]);

    expect(module.providers).toEqual([
      { provide: FirstSection, useValue: first },
      { provide: SecondSection, useValue: second },
    ]);
    expect(module.exports).toEqual([FirstSection, SecondSection]);
  });

  it('refuses two sections for one class instead of silently keeping the last', () => {
    expect(() =>
      ConfigModule.register([
        configSection(FirstSection, new FirstSection()),
        configSection(FirstSection, new FirstSection()),
      ]),
    ).toThrow(DuplicateConfigSectionError);
  });
});
