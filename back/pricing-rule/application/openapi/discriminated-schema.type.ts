/** The subset of an OpenAPI schema object used to document a `kind`-discriminated union. */
export type DiscriminatedSchema = {
  oneOf: { $ref: string }[];
  discriminator?: { propertyName: string; mapping: Record<string, string> };
};
