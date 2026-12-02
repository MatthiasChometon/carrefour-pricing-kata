import { describe, expect, it } from 'vitest';
import { formChecked, formText, formTexts } from './form-data';

const posted = (entries: [string, string | Blob][]): FormData => {
  const form = new FormData();
  for (const [name, value] of entries) {
    form.append(name, value);
  }
  return form;
};

describe('form data readers', () => {
  it('reads a text field, and a missing or file field as an empty string', () => {
    const form = posted([
      ['name', 'Summer'],
      ['upload', new Blob(['x'])],
    ]);

    expect([formText(form, 'name'), formText(form, 'missing'), formText(form, 'upload')]).toEqual([
      'Summer',
      '',
      '',
    ]);
  });

  it('reads every row of a repeated field in order', () => {
    const form = posted([
      ['line', '1'],
      ['line', '2'],
    ]);

    expect(formTexts(form, 'line')).toEqual(['1', '2']);
  });

  it('reads a checkbox as ticked only when posted as on', () => {
    expect([
      formChecked(posted([['stackable', 'on']]), 'stackable'),
      formChecked(posted([]), 'stackable'),
    ]).toEqual([true, false]);
  });
});
