import { describe, expect, it } from 'vitest';
import { normalizeForwardedFor } from './forwarded-for';

describe('normalizeForwardedFor', () => {
  it('drops the address headers a client sent straight to Next.js', () => {
    const headers = new Headers({ 'x-forwarded-for': '6.6.6.6', 'x-real-ip': '6.6.6.6' });

    normalizeForwardedFor(headers, 0);

    expect(headers.has('x-forwarded-for')).toBe(false);
    expect(headers.has('x-real-ip')).toBe(false);
  });

  it('keeps only the address the trusted proxy saw', () => {
    const headers = new Headers({ 'x-forwarded-for': '6.6.6.6, 203.0.113.7' });

    normalizeForwardedFor(headers, 1);

    expect(headers.get('x-forwarded-for')).toBe('203.0.113.7');
  });
});
