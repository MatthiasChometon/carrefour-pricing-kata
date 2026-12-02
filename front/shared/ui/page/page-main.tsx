import { cn } from '../cn';

const WIDTHS = {
  narrow: 'max-w-xl',
  form: 'max-w-3xl',
  detail: 'max-w-4xl',
  home: 'max-w-5xl',
  wide: 'max-w-6xl',
} as const;

export type PageWidth = keyof typeof WIDTHS;

/**
 * The `main` landmark of a page: the target of the skip link (`#main`, focusable once loaded),
 * centred at one of the page widths. A skeleton passes `busy` so assistive technology waits.
 * `className` adds the page's own grid, gap or padding.
 */
export const PageMain = ({
  width,
  busy = false,
  className,
  children,
}: {
  width?: PageWidth;
  busy?: boolean;
  className?: string;
  children: React.ReactNode;
}): React.JSX.Element => (
  <main
    id="main"
    tabIndex={busy ? undefined : -1}
    aria-busy={busy ? true : undefined}
    className={cn('mx-auto px-4 py-8', width === undefined ? undefined : WIDTHS[width], className)}
  >
    {children}
  </main>
);
