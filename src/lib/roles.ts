/** The server gives coaches a "coach-" identity prefix and riders "rider-". */
export function isCoachIdentity(identity: string): boolean {
  return identity.startsWith("coach-");
}
