/** The server fixes the coach's identity to "coach" and prefixes every rider with "rider-". */
export function isCoachIdentity(identity: string): boolean {
  return identity === "coach";
}
