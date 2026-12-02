import type { Role } from '@/shared/session/role';

export type NavSection = 'rules' | 'newRule' | 'simulator' | 'reports';

export type NavItem = { section: NavSection; href: string };

const RULES: NavItem = { section: 'rules', href: '/rules' };
const NEW_RULE: NavItem = { section: 'newRule', href: '/rules/new' };
const SIMULATOR: NavItem = { section: 'simulator', href: '/simulator' };
const REPORTS: NavItem = { section: 'reports', href: '/reports' };

/**
 * The sections a role reaches. Both roles read the rules, simulate a basket and read the reports;
 * only a pricing manager creates a rule. The pages and the API check the role again.
 */
export const navSections = (role: Role): readonly NavItem[] =>
  role === 'pricing_manager' ? [RULES, NEW_RULE, SIMULATOR, REPORTS] : [RULES, SIMULATOR, REPORTS];

const isUnder = (pathname: string, href: string): boolean =>
  pathname === href || pathname.startsWith(`${href}/`);

/** The item the page belongs to: the deepest one whose path holds it (`/rules/new` over `/rules`). */
export const currentSection = (
  items: readonly NavItem[],
  pathname: string,
): NavSection | undefined =>
  items
    .filter((item) => isUnder(pathname, item.href))
    .reduce<NavItem | undefined>(
      (deepest, item) =>
        deepest === undefined || item.href.length > deepest.href.length ? item : deepest,
      undefined,
    )?.section;
