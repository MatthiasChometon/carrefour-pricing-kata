/** The current instant, injected so that time-dependent rules can be tested at a fixed date. */
export type Clock = () => Date;
