/**
 * One reader, one address: trimmed and lowercased. Null when it can't be an
 * address, or holds anything that could add recipients or headers to an email.
 */
export function readAddress(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const address = value.trim().toLowerCase();
  if (address.length > 254) return null;
  return /^[^\s@,;<>()[\]\\":]+@[^\s@,;<>()[\]\\":.]+(\.[^\s@,;<>()[\]\\":.]+)+$/.test(address) ? address : null;
}
