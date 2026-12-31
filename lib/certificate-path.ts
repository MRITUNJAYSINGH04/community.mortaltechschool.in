/** First words of addresses the site uses itself, so nobody's certificate can sit on top of a page. */
const TAKEN = new Set("admin api auth community courses dashboard learn login my-courses policies toolkit verify".split(" "));

export const slugOf = (text: string) => text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-$/, "");

/** The address of a certificate: asha-rao/cybersecurity-ai-defense. A name with no Latin letters uses the certificate's ID instead. */
export function certificatePath(name: string, course: string, id: string, extra = "") {
  const slug = slugOf(name);
  return `${slug.length < 2 || TAKEN.has(slug) ? id.toLowerCase() : slug}${extra && `-${extra}`}/${course}`;
}
export const PATH = /^[a-z0-9]+(-[a-z0-9]+)*\/[a-z0-9]+(-[a-z0-9]+)*$/;
