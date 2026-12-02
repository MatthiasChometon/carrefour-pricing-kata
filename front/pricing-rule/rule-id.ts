const MAX_ID = Number.MAX_SAFE_INTEGER;

/** The rule id of a route segment, or undefined when it cannot be one (the page then 404s). */
export const parseRuleId = (segment: string): number | undefined => {
  if (!/^[1-9]\d{0,15}$/.test(segment)) {
    return undefined;
  }
  const id = Number(segment);
  return id <= MAX_ID ? id : undefined;
};
