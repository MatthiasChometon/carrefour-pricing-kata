import { describe, expect, it } from 'vitest';
import { securityHeaders } from './security-headers';

const names = (isProduction: boolean): string[] =>
  securityHeaders({ isProduction }).map((header) => header.key);

describe('securityHeaders', () => {
  it('forbids sniffing, framing and leaking full referrers', () => {
    expect(names(false)).toEqual(
      expect.arrayContaining(['X-Content-Type-Options', 'X-Frame-Options', 'Referrer-Policy']),
    );
  });

  it('pins HTTPS in production only', () => {
    expect(names(true)).toContain('Strict-Transport-Security');
    expect(names(false)).not.toContain('Strict-Transport-Security');
  });
});
