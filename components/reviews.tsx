/* Approved reviews. */
import type { Review } from "@/lib/reviews";
import { Stars } from "./stars";

export function Reviews({ reviews }: { reviews: Review[] }) {
  const average = reviews.reduce((n, r) => n + r.stars, 0) / reviews.length;
  return (
    <>
      <p className="mb-5 flex flex-wrap items-center gap-3"><span className="font-display text-2xl font-semibold">{average.toFixed(1)}</span><Stars n={Math.round(average)} /><span className="text-sm text-low">from {reviews.length} {reviews.length === 1 ? "review" : "reviews"}</span></p>
      <ul className="grid gap-4 sm:grid-cols-2">{reviews.slice(0, 12).map((r) => (
        <li key={r.id} className="panel p-5"><Stars n={r.stars} />{r.body && <p className="mt-3 whitespace-pre-line">{r.body}</p>}<p className="mt-3 text-sm text-low">{r.name}{r.source && <>, <a className="link" href={r.source} target="_blank" rel="noreferrer nofollow">see the original</a></>}</p></li>
      ))}</ul>
    </>
  );
}
