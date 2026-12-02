/**
 * Reading a posted form as text. A missing field, or a file where text was expected, reads as an
 * empty string: the schema that runs next turns it into a field error.
 */
const asText = (value: FormDataEntryValue | null | undefined): string =>
  typeof value === 'string' ? value : '';

/** The first value of a field. */
export const formText = (form: FormData, name: string): string => asText(form.get(name));

/** Every value of a repeated field (one per row), in order. */
export const formTexts = (form: FormData, name: string): string[] => form.getAll(name).map(asText);

/** A checkbox: posted as 'on' when ticked, absent otherwise. */
export const formChecked = (form: FormData, name: string): boolean => form.get(name) === 'on';
