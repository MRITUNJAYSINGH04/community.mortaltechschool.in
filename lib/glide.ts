/* How the page scrolls by itself. People who asked their phone or computer for less movement get a plain jump. */
export const glide = (): ScrollBehavior => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");
