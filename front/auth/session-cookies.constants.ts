/** httpOnly cookie holding the API access token; the browser's JavaScript never reads it. */
export const SESSION_COOKIE = 'oneprice_session';

/** httpOnly cookie holding the signed-in e-mail, shown in the header (the token has no e-mail). */
export const SESSION_EMAIL_COOKIE = 'oneprice_email';
