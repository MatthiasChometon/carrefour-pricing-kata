/** The options Node's scrypt takes; `maxmem` follows from the cost so that it never refuses. */
export type ScryptOptions = { N: number; r: number; p: number; maxmem: number };

export const scryptOptions = (
  cost: number,
  blockSize: number,
  parallelization: number,
): ScryptOptions => ({
  N: cost,
  r: blockSize,
  p: parallelization,
  maxmem: 256 * cost * blockSize,
});
