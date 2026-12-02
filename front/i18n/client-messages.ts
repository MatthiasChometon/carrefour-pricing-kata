import type { Messages } from './messages';

/**
 * Namespaces read by client components (`'use client'` + `useTranslations`). Only these are
 * serialised into the page for hydration; the rest of the catalogue stays on the server.
 */
export const CLIENT_NAMESPACES = ['Errors', 'Shell', 'SignIn'] as const;

export type ClientMessages = Pick<Messages, (typeof CLIENT_NAMESPACES)[number]>;

export const pickClientMessages = (messages: Messages): ClientMessages => ({
  Errors: messages.Errors,
  Shell: messages.Shell,
  SignIn: messages.SignIn,
});
