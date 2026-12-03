import { BadRequestException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { forbidPrototypeKeys } from './prototype-keys.middleware.ts';

const run = (json: string | undefined): ReturnType<typeof vi.fn> => {
  const next = vi.fn();
  const body: unknown = json === undefined ? undefined : JSON.parse(json);
  forbidPrototypeKeys({ body } as unknown as Request, {} as unknown as Response, next);
  return next;
};

describe('forbidPrototypeKeys', () => {
  it.each([
    ['no body', undefined],
    ['a plain object', '{"name":"a","lines":[{"productId":1}]}'],
    ['a scalar', '42'],
  ])('lets %s through', (_case, json) => {
    expect(run(json)).toHaveBeenCalledWith();
  });

  it.each([
    ['at the top', '{"__proto__":{"admin":true}}'],
    ['deep in an array', '{"lines":[{"productId":1,"__proto__":{}}]}'],
  ])('refuses a __proto__ member %s', (_case, json) => {
    expect(run(json)).toHaveBeenCalledWith(expect.any(BadRequestException));
  });
});
