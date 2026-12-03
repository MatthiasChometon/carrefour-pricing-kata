import { UnsupportedMediaTypeException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { requireJsonBody } from './json-content-type.middleware.ts';

const requestOf = (type: string | false | null, contentLength = '2'): Request =>
  ({
    is: vi.fn().mockReturnValue(type),
    headers: { 'content-length': contentLength },
  }) as unknown as Request;

describe('requireJsonBody', () => {
  it.each([
    ['a JSON body', 'application/json'],
    ['no body at all', null],
  ])('lets %s through', (_case, matched) => {
    const next = vi.fn();

    requireJsonBody(requestOf(matched), {} as unknown as Response, next);

    expect(next).toHaveBeenCalledWith();
  });

  it('lets an empty body through whatever its media type', () => {
    const next = vi.fn();

    requireJsonBody(requestOf(false, '0'), {} as unknown as Response, next);

    expect(next).toHaveBeenCalledWith();
  });

  it('answers 415 to a body of another media type', () => {
    const next = vi.fn();

    requireJsonBody(requestOf(false), {} as unknown as Response, next);

    expect(next).toHaveBeenCalledWith(expect.any(UnsupportedMediaTypeException));
  });
});
