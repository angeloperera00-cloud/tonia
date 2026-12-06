/**
 * Tonia's private access: one password (TONIA_PASSWORD) and an httpOnly, HMAC-signed session
 * cookie (AUTH_SECRET). Every page, server action and download checks the session on the server.
 *
 * In development only (NODE_ENV !== "production"), when TONIA_PASSWORD is not set, the password
 * is "tonia-dev" so the app can be tried locally. In production nothing opens without it.
 */
export const SESSION_COOKIE = "tonia-session";
export const SESSION_DAYS = 30;
export const DEV_PASSWORD = "tonia-dev";

export const isProduction = () => process.env.NODE_ENV === "production";

/** The configured password, the development fallback, or null when sign-in is not configured. */
export function configuredPassword(): { password: string; isDev: boolean } | null {
  const password = process.env.TONIA_PASSWORD;
  if (password && password.length >= 8) return { password, isDev: false };
  return isProduction() ? null : { password: DEV_PASSWORD, isDev: true };
}

export const PUBLIC_PATHS = ["/login"];
export const isPublicPath = (pathname: string) => PUBLIC_PATHS.includes(pathname);
