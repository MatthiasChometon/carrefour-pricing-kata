// @vitest-environment jsdom
import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Role } from '@/shared/session/role';
import { renderWithIntl } from '@/shared/testing/render-with-intl';
import { MainNav } from './main-nav';
import { currentSection, navSections } from './nav-sections';

const pathname = vi.hoisted(() => ({ current: '/rules' }));
vi.mock('@/shared/i18n/navigation', async () => ({
  ...(await import('@/shared/testing/navigation-mock')).navigationMock,
  usePathname: (): string => pathname.current,
}));

const linksOf = (role: Role): [string, string | null][] => {
  renderWithIntl(<MainNav role={role} />);
  const nav = screen.getByRole('navigation', { name: 'Main navigation' });
  return within(nav)
    .getAllByRole('link')
    .map((link) => [link.textContent, link.getAttribute('href')]);
};

describe('MainNav', () => {
  it('gives a pricing manager the rules, a new rule, the simulator and the reports', () => {
    expect(linksOf('pricing_manager')).toEqual([
      ['Rules', '/rules'],
      ['New rule', '/rules/new'],
      ['Simulator', '/simulator'],
      ['Reports', '/reports'],
    ]);
  });

  it('gives a data analyst everything but the rule creation', () => {
    expect(linksOf('data_analyst')).toEqual([
      ['Rules', '/rules'],
      ['Simulator', '/simulator'],
      ['Reports', '/reports'],
    ]);
  });

  it('marks the section of the page as current', () => {
    pathname.current = '/rules/31/edit';
    renderWithIntl(<MainNav role="pricing_manager" />, 'fr');

    expect(screen.getByRole('link', { current: 'page' })).toHaveTextContent('Règles');
  });
});

describe('currentSection', () => {
  const items = navSections('pricing_manager');

  it.each([
    ['/rules', 'rules'],
    ['/rules/new', 'newRule'],
    ['/rules/12', 'rules'],
    ['/reports', 'reports'],
    ['/simulator', 'simulator'],
    ['/', undefined],
    ['/rulesets', undefined],
  ])('places %s under %s', (path, section) => {
    expect(currentSection(items, path)).toBe(section);
  });
});
