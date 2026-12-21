/** `+380XXXXXXXXX`, or null when it is not a Ukrainian number. */
export function normalizePhone(input: string): string | null {
  const digits = input.replace(/\D/g, '');
  const local = /^(?:38)?(0\d{9})$/.exec(digits)?.[1];
  return local ? `+38${local}` : null;
}
