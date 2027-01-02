/* Makes the small notices from what really happened. */
import { isFree, plural, type Product } from "./catalog.ts";
import type { Pulse } from "./store.ts";

/** One short notice. `at` is when it happened; without it, the notice is a standing fact about the catalogue. */
export type Notice = { id: string; kind: "learn" | "award" | "buy" | "fact"; text: string; at?: string };

const SAID: Record<Pulse["type"], (title: string) => [Notice["kind"], string]> = {
  FREE_ENROLL: (t) => ["learn", `joined ${t}`],
  PURCHASE_SUCCESS: (t) => ["buy", `got ${t}`],
  CERTIFICATE_ISSUED: (t) => ["award", `earned the certificate for ${t}`],
  LESSON_COMPLETE: (t) => ["learn", `finished the lesson “${t}”`],
};

/** Only things that happened, from the last week, with a city if the host told us one and never a name. When little has happened, true facts about the courses fill in. */
export function notices(events: Pulse[], products: Product[]): Notice[] {
  const real = events.map((e, i): Notice => {
    const [kind, what] = SAID[e.type](e.title);
    return { id: `e${i}-${new Date(e.at).getTime()}`, kind, text: `${e.place ? `A learner in ${e.place}` : "A learner"} ${what}`, at: new Date(e.at).toISOString() };
  });
  const facts = products.filter((p) => p.kind === "course" && !p.waitlist && p.lessonsReady > 0).flatMap((p): Notice[] => [
    { id: `n-${p.slug}`, kind: "fact", text: `${p.title} has ${plural(p.lessonsReady, "lesson")} ready to start${isFree(p) ? ", free" : ""}` },
    ...(p.lessons === p.lessonsReady && !p.page?.noCertificate ? [{ id: `c-${p.slug}`, kind: "fact" as const, text: `Finish ${p.passPercent}% of ${p.title} and get a certificate anyone can check` }] : []),
  ]);
  return [...real, ...facts].slice(0, 24);
}
