import type { Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { noStore } from './no-store.middleware.ts';

describe('noStore', () => {
  it('forbids caching by default, then hands over to the next handler', () => {
    const setHeader = vi.fn();
    const next = vi.fn();

    noStore(Object.create(null) as Request, { setHeader } as unknown as Response, next);

    expect(setHeader).toHaveBeenCalledWith('Cache-Control', 'no-store');
    expect(next).toHaveBeenCalledOnce();
  });
});
