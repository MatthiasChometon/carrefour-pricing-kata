/** A WHERE clause (empty when nothing filters) and the values of its `$n` placeholders. */
export type SqlWhere = { readonly where: string; readonly values: readonly unknown[] };
