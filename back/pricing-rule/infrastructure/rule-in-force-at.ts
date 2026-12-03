const PARIS = `'Europe/Paris'`;

/**
 * SQL predicate: the pricing rule aliased `rule` is in force at `instant` (a placeholder or an
 * expression castable to `timestamptz`). In force means active, inside its half-open validity
 * period `[valid_from, valid_until)` and, when it has time windows, inside one of them, read in
 * Europe/Paris wall-clock time (`starts_at` inclusive, `ends_at` exclusive).
 *
 * The rule list (`activeAt` filter, `ruleInForceAt`, over the tables) and the price engine
 * (`POST /quotes`, `offerInForceAt`, over the published views) both use this one predicate, so
 * that "in force" can never mean two different things.
 *
 * Two SQL copies of the time-window part exist, because a migration and a seed cannot import
 * TypeScript: `rule_activity` in `db/migrations/0011_rule_effectiveness_hybrid.sql` (eligible
 * receipts of the reports, which also bound the period by `activated_at` / `archived_at` instead
 * of the current status) and the pricing of `db/seed/0005_sale_lines.sql`. One TypeScript copy
 * exists, because the shadowing warning compares two rules over a period rather than at an
 * instant: `domain/shadowing/meeting/share-a-moment.ts` (validity and Paris windows) and
 * `domain/shadowing/covering/covers-everywhere.ts` (ADR 0028). Change all four together. The same
 * semantics are checked on each side by:
 * - `PgPricingRuleRepository › … › keeps only the rules in force at the activeAt instant, Paris
 *   time windows included` (this predicate);
 * - `PgRuleReportReader › … › counts as eligible only the receipts inside the Paris time windows
 *   of a rule` and `… › view for whole days, live for the rest` (the 0011 copy);
 * - `seed › applies time-windowed rules only inside their Europe/Paris window` (the seed copy);
 * - the "Status and validity" and "Time windows" rows of `shadowing-of.test.ts` (the TypeScript
 *   copy).
 */
const inForceAt = (windows: string, rule: string, instant: string): string => `(
    ${rule}.status = 'active'
    and ${rule}.valid_from <= ${instant}::timestamptz
    and (${rule}.valid_until is null or ${rule}.valid_until > ${instant}::timestamptz)
    and (
      not exists (select 1 from ${windows} w where w.pricing_rule_id = ${rule}.id)
      or exists (
        select 1 from ${windows} w
        where w.pricing_rule_id = ${rule}.id
          and w.iso_weekday = extract(isodow from ${instant}::timestamptz at time zone ${PARIS})::smallint
          and w.starts_at <= (${instant}::timestamptz at time zone ${PARIS})::time
          and w.ends_at > (${instant}::timestamptz at time zone ${PARIS})::time
      )
    )
  )`;

/** Over the tables of the slice: for its own queries (the rule list). */
export const ruleInForceAt = (rule: string, instant: string): string =>
  inForceAt('pricing_rule_time_window', rule, instant);

/**
 * Over the published read models of migration 0013 (ADR 0023): `rule` aliases
 * `pricing_rule_offer` and the windows come from `pricing_rule_offer_window`, so another slice
 * that prices with it reads no table of pricing-rule.
 */
export const offerInForceAt = (offer: string, instant: string): string =>
  inForceAt('pricing_rule_offer_window', offer, instant);
