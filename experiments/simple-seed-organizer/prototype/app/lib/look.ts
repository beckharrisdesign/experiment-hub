/**
 * Which pages wear the Peace Love & Compost look. The page decides, not the
 * session: a password reset link signs people in before they choose a new
 * password, and that page should look the same either way. `/` is the one
 * exception, because it is the landing page signed out and the seed list
 * signed in. The seed list moves over in round two of
 * openspec/changes/seed-organizer-plc-pivot.
 */

const PLC_PATHS = new Set([
  "/pricing",
  "/login",
  "/forgot-password",
  "/reset-password",
  "/privacy",
  "/terms",
]);

export function usesPlcLook(
  pathname: string,
  { signedIn }: { signedIn: boolean },
): boolean {
  if (pathname === "/") return !signedIn;
  return PLC_PATHS.has(pathname);
}
