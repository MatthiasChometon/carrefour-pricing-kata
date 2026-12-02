import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = { title: 'OnePrice' };

type RootLayoutProps = Readonly<{ children: ReactNode }>;

const RootLayout = ({ children }: RootLayoutProps): React.JSX.Element => (
  <html lang="en">
    <body>{children}</body>
  </html>
);

export default RootLayout;
