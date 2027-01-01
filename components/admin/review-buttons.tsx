/* Admin: approve, hide or delete a review. */
"use client";

import { Note } from "./note";
import { useAct } from "./use-act";

export function ReviewButtons({ id, name, status }: { id: string; name: string; status: "waiting" | "shown" | "hidden" }) {
  const { act, busy, note } = useAct(), set = (to: string) => act("/api/admin/reviews", { id, status: to }, "PATCH");
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className={`text-sm font-semibold ${status === "shown" ? "text-ok" : status === "waiting" ? "text-warn" : "text-low"}`}>{{ waiting: "Waiting", shown: "On the site", hidden: "Hidden" }[status]}</span>
      {status !== "shown" && <button type="button" className="btn btn-small btn-main" disabled={busy} onClick={() => set("shown")}>Approve<span className="sr-only"> the review by {name}</span></button>}
      {status !== "hidden" && <button type="button" className="btn btn-small" disabled={busy} onClick={() => set("hidden")}>Hide<span className="sr-only"> the review by {name}</span></button>}
      <button type="button" className="btn btn-small" disabled={busy} onClick={() => confirm(`Delete the review by ${name}? This can't be undone.`) && act("/api/admin/reviews", { id }, "DELETE")}>Delete<span className="sr-only"> the review by {name}</span></button>
      <Note note={note} />
    </div>
  );
}
