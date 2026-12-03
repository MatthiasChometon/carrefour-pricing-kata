/** Buy X get Y: floor(quantity / (X + Y)) × Y units of the line are free (ADR 0013). */
export const freeUnitsOf = (quantity: number, buyQuantity: number, getQuantity: number): number =>
  Math.floor(quantity / (buyQuantity + getQuantity)) * getQuantity;
