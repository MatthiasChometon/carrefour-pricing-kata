import { useState } from 'react';
import type { RuleField, RuleFieldErrors } from '../values/rule-form.schema';

/** The fields edited since `of`, the errors they were edited after. */
type Edited = { of: RuleFieldErrors; fields: ReadonlySet<RuleField> };

const NOTHING_EDITED: ReadonlySet<RuleField> = new Set();

/**
 * The errors still standing: once a field is edited, its error goes away until the next attempt
 * checks it again. New errors (another identity) start with no field edited.
 */
export const useStandingErrors = (
  errors: RuleFieldErrors,
): { standing: RuleFieldErrors; markEdited: (field: RuleField) => void } => {
  const [edited, setEdited] = useState<Edited>({ of: errors, fields: NOTHING_EDITED });
  const fields = edited.of === errors ? edited.fields : NOTHING_EDITED;
  const standing: RuleFieldErrors = Object.fromEntries(
    Object.entries(errors).filter(([field]) => !fields.has(field as RuleField)),
  );
  return {
    standing,
    markEdited: (field) => {
      if (errors[field] !== undefined && !fields.has(field)) {
        setEdited({ of: errors, fields: new Set([...fields, field]) });
      }
    },
  };
};
