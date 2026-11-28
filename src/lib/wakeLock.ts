export async function acquireWakeLock(
  nav: Pick<Navigator, "wakeLock">,
): Promise<{ release(): Promise<void> } | null> {
  if (!nav.wakeLock) return null;
  try {
    const sentinel = await nav.wakeLock.request("screen");
    return { release: () => sentinel.release() };
  } catch {
    return null;
  }
}
