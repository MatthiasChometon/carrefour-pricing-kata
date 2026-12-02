/**
 * The only texts of the last-resort error page. That page renders without the i18n provider, so it
 * cannot read the catalogues at runtime; importing en.json and fr.json would ship both whole
 * catalogues in its bundle. A unit test keeps these copies equal to the catalogues.
 */
export const GLOBAL_ERROR_MESSAGES = {
  en: { title: 'Something went wrong', retry: 'Try again' },
  fr: { title: 'Une erreur est survenue', retry: 'Réessayer' },
} as const;
