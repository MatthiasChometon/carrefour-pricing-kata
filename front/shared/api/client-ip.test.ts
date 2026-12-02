import { describe, expect, it } from 'vitest';
import { readClientIp } from './client-ip';

describe('readClientIp', () => {
  it('takes the right-most X-Forwarded-For entry', () => {
    const headers = new Headers({ 'x-forwarded-for': '6.6.6.6, 203.0.113.7' });

    expect(readClientIp(headers)).toBe('203.0.113.7');
  });

  it('ignores X-Real-IP, which proxy.ts strips', () => {
    expect(readClientIp(new Headers({ 'x-real-ip': '198.51.100.2' }))).toBeUndefined();
  });

  it('is undefined without any address', () => {
    expect(readClientIp(new Headers({ 'x-forwarded-for': ' ' }))).toBeUndefined();
  });
});
