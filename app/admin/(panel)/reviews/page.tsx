/* Admin, Reviews: approve, hide or add reviews. */
import { AddReview } from "@/components/admin/add-review";
import { ReviewButtons } from "@/components/admin/review-buttons";
import { PageHead } from "@/components/admin/table";
import { Stars } from "@/components/stars";
import { adminPage } from "@/lib/page-guard";
import { contact } from "@/lib/phone";
import { listReviews } from "@/lib/reviews";
import { listAllProducts } from "@/lib/store";

export default async function Page() {
  await adminPage("people");
  const [reviews, products] = await Promise.all([listReviews(), listAllProducts()]), waiting = reviews.filter((r) => r.status === "waiting").length;
  return (
    <>
      <PageHead title="Reviews" note={`Learners write these from their course. One shows on the site only after you approve it.${waiting ? ` ${waiting} ${waiting === 1 ? "is" : "are"} waiting.` : ""}`} />
      {products.length > 0 && <div className="mb-6"><AddReview products={products.map(({ id, title }) => ({ id, title }))} /></div>}
      {reviews.length === 0 ? <p className="panel px-6 py-10 text-center text-muted">No reviews yet. Learners see a form under their course.</p> : (
        <ul className="grid gap-3">{reviews.map((r) => (
          <li key={r.id} className="panel flex flex-wrap items-start gap-x-8 gap-y-4 p-5">
            <div className="min-w-0 flex-1 basis-80"><Stars n={r.stars} /><p className="mt-2 whitespace-pre-line">{r.body || <span className="text-low">No words, only stars.</span>}</p><p className="mt-2 text-sm text-low">{r.name} ({r.email.startsWith("by-hand:") ? "added by you" : contact(r.email)}) about {r.title}</p></div>
            <ReviewButtons id={r.id} name={r.name} status={r.status} />
          </li>
        ))}</ul>
      )}
    </>
  );
}
