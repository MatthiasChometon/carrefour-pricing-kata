import type { Messages } from './messages';

/**
 * Namespaces only server components read (`getTranslations`): they stay on the server. Every
 * other namespace is serialised into the page for hydration, so a new client namespace can never
 * be missing in the browser; add a namespace here only once no client component reads it.
 */
export const SERVER_ONLY_NAMESPACES = ['Home', 'Metadata'] as const;

type ServerOnlyNamespace = (typeof SERVER_ONLY_NAMESPACES)[number];

export type ClientMessages = Omit<Messages, ServerOnlyNamespace>;

const isClientNamespace = (namespace: string): boolean =>
  !(SERVER_ONLY_NAMESPACES as readonly string[]).includes(namespace);

export const pickClientMessages = (messages: Messages): ClientMessages =>
  // Object.fromEntries loses the key types; the filter above is what makes this shape true.
  Object.fromEntries(
    Object.entries(messages).filter(([namespace]) => isClientNamespace(namespace)),
  ) as ClientMessages;
