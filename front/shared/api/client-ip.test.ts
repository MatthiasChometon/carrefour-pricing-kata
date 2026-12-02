import { describe, expect, it } from 'vitest';
import { readClientIp } from './client-ip';

describe('readClientIp', () => {
  it('takes the right-most X-Forwarded-For entry, never one the client wrote', () => {
    const headers = new Headers({ 'x-forwarded-for': '6.6.6.6, 203.0.113.7' });

    expect(readClientIp(headers)).toBe('203.0.113.7');
  });

  it('falls back to X-Real-IP', () => {
    expect(readClientIp(new Headers({ 'x-real-ip': ' 198.51.100.2 ' }))).toBe('198.51.100.2');
  });

  it('is undefined without any address header', () => {
    expect(readClientIp(new Headers({ 'x-forwarded-for': ' ' }))).toBeUndefined();
  });
});
