/* Works out a certificate's address and number. */
/** First words of addresses the site uses itself, so nobody's certificate can sit on top of a page. */
export const TAKEN = new Set("admin api auth certificate-of community course courses dashboard go groups learn links login my-courses offer opengraph-image p pay policies products robots sitemap toolkit verify welcome www mail".split(" "));

export const slugOf = (text: string) => text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-$/, "");

/** The address of a certificate: asha-rao/cybersecurity-ai-defense. A name with no Latin letters uses the certificate's number instead. */
export function certificatePath(name: string, course: string, id: string, extra = "") {
  const slug = slugOf(name);
  return `${slug.length < 2 || TAKEN.has(slug) ? id.toLowerCase() : slug}${extra && `-${extra}`}/${course}`;
}
export const PATH = /^[a-z0-9]+(-[a-z0-9]+)*\/[a-z0-9]+(-[a-z0-9]+)*$/;

/** How a certificate's number is written: #482913. The longer IDs from before have no sign. */
export const numberOf = (id: string) => (/^\d{6}$/.test(id) ? `#${id}` : id);

/** Whether someone's certificate also lives at their own name, such as asha-rao.mortaltechschool.in. "course" means the name alone already opens an earlier one of theirs. */
export type Own = "name" | "course" | null;
/** The address to print and share, without https://. */
export function addressOf(path: string, own: Own, host: string) {
  const [person, course] = path.split("/"), bare = host.replace(/^www\./, "");
  return own && person !== "verify" ? `${person}.${bare}${own === "course" ? `/${course}` : ""}` : `${bare}/${path}`;
}

/** What to do with a visit to <label>.<our domain>: show that person's certificate, or send them to the main site. */
export function ownAddress(label: string, pathname: string): { show: string } | "pass" | "main" {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(label) || TAKEN.has(label)) return "main";
  if (pathname === "/") return { show: `/certificate-of/${label}` };
  if (/^\/verify\/[\w-]+\/certificate\.(png|pdf)$/.test(pathname)) return "pass";
  const course = pathname.slice(1);
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(course) && !TAKEN.has(course) ? { show: `/${label}/${course}` } : "main";
}
