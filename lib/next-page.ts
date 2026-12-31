export const HOME = "/my-courses";
export const ADMIN_HOME = "/admin";

/** After signing in, only ever send people to one of our own pages. */
export const safeNext = (next: unknown): string => (typeof next === "string" && /^\/(learn|courses)\/[a-z0-9-]+$/.test(next) ? next : HOME);
