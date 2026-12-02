/** An IP range in CIDR notation, such as `173.245.48.0/20`. */
export type Cidr = {
  readonly address: string;
  readonly prefix: number;
  readonly family: 'ipv4' | 'ipv6';
};
