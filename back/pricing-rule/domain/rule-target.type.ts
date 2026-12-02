/** A rule targets exactly one product or exactly one category. */
export type RuleTarget =
  { type: 'product'; productId: number } | { type: 'category'; categoryId: number };

/** The target as a client sends it: both ids are optional until the domain checks them. */
export type RuleTargetInput = { productId: number | undefined; categoryId: number | undefined };
