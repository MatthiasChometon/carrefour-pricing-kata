/** Which products to price, for which customer segment, at which instant. */
export type CandidateQuery = {
  productIds: number[];
  segmentCode: string;
  at: Date;
};
