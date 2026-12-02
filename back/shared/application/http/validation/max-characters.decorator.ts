import { ValidateBy, type ValidationOptions } from 'class-validator';

const characterCount = (text: string): number => Array.from(text.trim()).length;

/**
 * At most `max` characters once trimmed, counted in code points like the domain and PostgreSQL's
 * char_length: `@MaxLength` counts UTF-16 units, so it would refuse 120 emoji the domain accepts
 * and accept padding the domain then trims away.
 */
export const MaxCharacters = (max: number, options?: ValidationOptions): PropertyDecorator =>
  ValidateBy(
    {
      name: 'maxCharacters',
      constraints: [max],
      validator: {
        validate: (value: unknown): boolean =>
          typeof value !== 'string' || characterCount(value) <= max,
        defaultMessage: (): string =>
          `$property must be at most ${String(max)} characters long once trimmed`,
      },
    },
    options,
  );
