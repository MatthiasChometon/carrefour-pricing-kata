import type * as React from 'react';
import { vi } from 'vitest';

type Href = string | { pathname: string; query?: Record<string, string> };

const toUrl = (href: Href): string => {
  if (typeof href === 'string') {
    return href;
  }
  const query = new URLSearchParams(href.query).toString();
  return query === '' ? href.pathname : `${href.pathname}?${query}`;
};

export const routerMock = { push: vi.fn(), replace: vi.fn(), refresh: vi.fn() };

/**
 * Stand-in for `@/i18n/navigation` in component tests: links are plain anchors whose href shows
 * the target, the router is a set of spies. Use with `vi.mock('@/shared/i18n/navigation', () => navigationMock)`.
 */
export const navigationMock = {
  Link: ({
    href,
    children,
    ...props
  }: Omit<React.ComponentProps<'a'>, 'href'> & { href: Href }): React.JSX.Element => (
    <a href={toUrl(href)} {...props}>
      {children}
    </a>
  ),
  getPathname: ({ href, locale }: { href: Href; locale: string }): string =>
    `/${locale}${toUrl(href)}`,
  useRouter: (): typeof routerMock => routerMock,
  usePathname: (): string => '/rules',
  redirect: vi.fn(),
};
