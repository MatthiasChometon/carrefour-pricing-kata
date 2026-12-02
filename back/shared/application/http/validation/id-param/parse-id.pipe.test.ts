import { describe, expect, it } from 'vitest';
import { ParseIdPipe } from './parse-id.pipe.ts';
import { RequestValidationException } from '../request-validation.exception.ts';

describe('ParseIdPipe', () => {
  const pipe = new ParseIdPipe();

  it.each<[string, number]>([
    ['1', 1],
    ['42', 42],
    ['9007199254740991', Number.MAX_SAFE_INTEGER],
  ])('turns %s into %d', (raw, id) => {
    expect(pipe.transform(raw)).toBe(id);
  });

  it.each([
    '0',
    '007',
    '-3',
    '+5',
    ' 5',
    '5 ',
    '1.5',
    '1.0',
    '1e3',
    '0x10',
    'abc',
    '',
    '9007199254740992',
  ])('rejects %j', (raw) => {
    expect(() => pipe.transform(raw)).toThrow(RequestValidationException);
  });

  it('rejects a value that is not the raw string', () => {
    expect(() => pipe.transform(12)).toThrow(RequestValidationException);
  });
});
