import { describe, expect, it } from 'vitest';
import en from '@/messages/en.json';
import fr from '@/messages/fr.json';
import { GLOBAL_ERROR_MESSAGES } from './global-error-messages';

describe('global error messages', () => {
  it('match the Errors texts of both catalogues', () => {
    expect(GLOBAL_ERROR_MESSAGES).toEqual({
      en: { title: en.Errors.errorTitle, retry: en.Errors.retry },
      fr: { title: fr.Errors.errorTitle, retry: fr.Errors.retry },
    });
  });
});
