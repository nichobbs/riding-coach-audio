/** The coach role is free when no connected participant has a coach identity. */
export function canBecomeCoach(identities: string[]): boolean {
  return !identities.some((id) => id.startsWith("coach-"));
}
