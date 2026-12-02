import type { Locator, Page } from '@playwright/test';
import type { Role } from '../demo-users.ts';

/** Role names as messages/en.json words them. */
const ROLE_LABELS: Record<Role, string> = {
  pricing_manager: 'Pricing manager',
  data_analyst: 'Data analyst',
};

export type ThemeChoice = 'Light' | 'Dark' | 'System';

/** The banner of every signed-in page (English): sections, role, language, theme and sign-out. */
export type AppShell = {
  banner: Locator;
  mainNavigation: Locator;
  languageNavigation: Locator;
  themeToggle: Locator;
  signOutButton: Locator;
  skipLink: Locator;
  main: Locator;
  goHome: () => Promise<void>;
  roleBadge: (role: Role) => Locator;
  chooseTheme: (theme: ThemeChoice) => Promise<void>;
  switchToFrench: () => Promise<void>;
  signOut: () => Promise<void>;
};

export const appShell = (page: Page): AppShell => {
  const banner = page.getByRole('banner');
  const languageNavigation = page.getByRole('navigation', { name: 'Language' });
  const themeToggle = page.getByRole('button', { name: 'Change the colour theme' });
  const signOutButton = page.getByRole('button', { name: 'Sign out' });
  return {
    banner,
    mainNavigation: page.getByRole('navigation', { name: 'Main navigation' }),
    languageNavigation,
    themeToggle,
    signOutButton,
    skipLink: page.getByRole('link', { name: 'Skip to main content' }),
    main: page.getByRole('main'),
    goHome: async () => {
      await page.goto('/en');
    },
    roleBadge: (role) => banner.getByText(ROLE_LABELS[role], { exact: true }),
    chooseTheme: async (theme) => {
      await themeToggle.click();
      await page.getByRole('menuitemradio', { name: theme }).click();
    },
    switchToFrench: async () => {
      await languageNavigation.getByRole('link', { name: 'Français' }).click();
    },
    signOut: async () => {
      await signOutButton.click();
    },
  };
};
