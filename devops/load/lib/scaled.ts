import { RATE_SCALE, TIME_SCALE } from './settings.ts';

/** A duration in seconds, divided by TIME_SCALE, in k6's format. */
export const duration = (seconds: number): string =>
  `${Math.max(1, Math.round(seconds / TIME_SCALE))}s`;

/** An arrival rate (iterations per second), multiplied by RATE_SCALE. */
export const rate = (perSecond: number): number => Math.max(1, Math.round(perSecond * RATE_SCALE));

export type Stage = { readonly target: number; readonly duration: string };

/** Ramping stages from [seconds, iterations per second] pairs. */
export const stages = (steps: readonly (readonly [number, number])[]): Stage[] =>
  steps.map(([seconds, perSecond]) => ({ duration: duration(seconds), target: rate(perSecond) }));
