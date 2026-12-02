import { validateSync } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { MaxCharacters } from './max-characters.decorator.ts';

class Named {
  @MaxCharacters(3)
  readonly name: unknown;

  constructor(name: unknown) {
    this.name = name;
  }
}

const isValid = (name: unknown): boolean => validateSync(new Named(name)).length === 0;

describe('MaxCharacters', () => {
  it.each([
    ['abc', 'three letters'],
    ['😀😀😀', 'three emoji, six UTF-16 units'],
    ['  abc  ', 'three letters padded with spaces'],
    ['', 'nothing'],
  ])('accepts %j (%s)', (name) => {
    expect(isValid(name)).toBe(true);
  });

  it.each([
    ['abcd', 'four letters'],
    ['😀😀😀😀', 'four emoji'],
    [' ab cd ', 'four letters and an inner space'],
  ])('refuses %j (%s)', (name) => {
    expect(isValid(name)).toBe(false);
  });

  it('leaves the type check to @IsString', () => {
    expect(isValid(42)).toBe(true);
  });
});
