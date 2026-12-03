// @vitest-environment jsdom
import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithIntl } from '@/shared/testing/render-with-intl';
import type { ShadowingRule } from '../../data/pricing-rule.type';
import { RuleShadowingAlert } from './rule-shadowing-alert';

vi.mock(
  '@/shared/i18n/navigation',
  async () => (await import('@/shared/testing/navigation-mock')).navigationMock,
);

const shadowingRule = (overrides: Partial<ShadowingRule> = {}): ShadowingRule => ({
  id: 12,
  name: 'Drinks -20 %',
  priority: 80,
  stackable: false,
  reason: 'higher_priority',
  everywhere: false,
  ...overrides,
});

describe('RuleShadowingAlert', () => {
  it('shows nothing when no active rule can beat the rule', () => {
    const { container } = renderWithIntl(
      <RuleShadowingAlert shadowing={{ fullyShadowed: false, shadowedBy: [] }} />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it('says the rule may lose, and links each rule that can beat it with why and where', () => {
    renderWithIntl(
      <RuleShadowingAlert
        shadowing={{
          fullyShadowed: false,
          shadowedBy: [
            shadowingRule(),
            shadowingRule({ id: 15, name: 'Coffee -5 %', priority: 50, reason: 'same_priority' }),
          ],
        }}
      />,
    );

    const alert = screen.getByRole('region', {
      name: 'Other active rules may apply instead of this one',
    });
    expect(within(alert).getByRole('link', { name: 'Drinks -20 %' })).toHaveAttribute(
      'href',
      '/rules/12',
    );
    const [first, second] = within(alert).getAllByRole('listitem');
    expect(first).toHaveTextContent('Drinks -20 % higher priority (80), in some cases');
    expect(second).toHaveTextContent('Coffee -5 % same priority (50)');
  });

  it('says a rule beaten everywhere will never apply, in French too', () => {
    renderWithIntl(
      <RuleShadowingAlert
        shadowing={{ fullyShadowed: true, shadowedBy: [shadowingRule({ everywhere: true })] }}
      />,
      'fr',
    );

    expect(
      screen.getByRole('region', { name: 'Cette règle ne s’appliquera jamais' }),
    ).toHaveTextContent('priorité plus haute (80), partout');
  });
});
