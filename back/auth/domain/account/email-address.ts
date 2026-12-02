/**
 * An e-mail address as accounts are keyed: trimmed and lower case, so that `Ana@Shop.test ` and
 * `ana@shop.test` are the same account. The only way in is `EmailAddress.of`.
 */
export class EmailAddress {
  private constructor(readonly value: string) {}

  static of(typed: string): EmailAddress {
    return new EmailAddress(typed.trim().toLowerCase());
  }

  equals(other: EmailAddress): boolean {
    return this.value === other.value;
  }
}
