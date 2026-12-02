/** The bounds a client asked for; either may be left out and is then defaulted. */
export type RequestedPeriod = {
  from?: Date | undefined;
  to?: Date | undefined;
};
