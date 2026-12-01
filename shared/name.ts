export const MAX_NAME_LENGTH = 30;

/** Trims a display name; null when blank or longer than MAX_NAME_LENGTH. */
export function normalizeName(input: string): string | null {
  const name = input.trim();
  return name.length >= 1 && name.length <= MAX_NAME_LENGTH ? name : null;
}
