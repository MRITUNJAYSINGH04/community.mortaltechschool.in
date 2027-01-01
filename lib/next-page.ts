/* Where to go after signing in, and never to another site. */
export const HOME = "/dashboard";

/** After signing in, only ever send people to one of our own pages. `enrol=1` carries on with what they were getting, and `code` is a discount. */
export const safeNext = (next: unknown): string => (typeof next === "string" && /^\/(learn|courses|p|groups|offer)\/[a-z0-9-]+(\?enrol=1(&code=[\w-]{1,40})?)?$/.test(next) ? next : HOME);
