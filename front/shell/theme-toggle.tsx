'use client';

import dynamic from 'next/dynamic';
import { ThemeToggleButton } from './theme-toggle-button';

/**
 * The theme menu, loaded after hydration: Radix's dropdown stays out of the first-load bundle and
 * off the main thread at start-up. Until then a disabled trigger keeps its place (no layout shift).
 */
export const ThemeToggle = dynamic(
  () => import('./theme-menu').then((module) => module.ThemeMenu),
  { ssr: false, loading: () => <ThemeToggleButton disabled /> },
);
