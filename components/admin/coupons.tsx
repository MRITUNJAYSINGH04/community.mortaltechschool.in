/* Admin: makes and lists discount codes. */
"use client";

import type { FormEvent } from "react";
import type { Coupon } from "@/lib/coupons";
import { Copy } from "./copy";
import { Note } from "./note";
import { useAct } from "./use-act";

export type CouponRow = Omit<Coupon, "expires_at"> & { expires_at: string | null };

/** With `only`, new codes are for that one product, and each has a link that puts the code in by itself. */
export function Coupons({ coupons, products = [], only }: { coupons: CouponRow[]; products?: { id: string; title: string }[]; only?: { id: string; link: string } }) {
  const { act, busy, note } = useAct();
  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget, data = new FormData(form), text = (key: string) => String(data.get(key) ?? "");
    const reply = await act("/api/admin/coupons", { code: text("code"), percent: Number(text("percent")), productId: only?.id ?? (text("product") || null), maxUses: text("uses") ? Number(text("uses")) : null, expiresAt: text("until") ? new Date(`${text("until")}T23:59:59+05:30`).toISOString() : null }, "POST", "The code works now.");
    if (reply.ok) form.reset();
  }
  return (
    <>
      <form onSubmit={add} className={`panel mb-5 grid items-end gap-4 p-5 sm:grid-cols-2 ${only ? "" : "lg:grid-cols-[1fr_7rem_1.4fr_7rem_10rem_auto]"}`}>
        <label><span className="label">Code</span><input name="code" required maxLength={30} placeholder="LAUNCH20" className="field font-mono uppercase" /></label>
        <label><span className="label">Off (%)</span><input name="percent" type="number" required min={1} max={95} className="field font-mono" /></label>
        {!only && <label><span className="label">Works on</span><select name="product" className="field"><option value="">Everything</option>{products.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select></label>}
        <label><span className="label">Uses</span><input name="uses" type="number" min={1} placeholder="Any" className="field font-mono" /></label>
        <label><span className="label">Last day</span><input name="until" type="date" className="field" /></label>
        <button className="btn btn-main" disabled={busy}>Add code</button>
        <div className="empty:hidden sm:col-span-full"><Note note={note} /></div>
      </form>
      {coupons.length === 0 ? <p className="text-muted">No codes yet.</p> : (
        <ul className="panel divide-y divide-line">{coupons.map((c) => {
          const over = (c.expires_at && new Date(c.expires_at) < new Date()) || (c.max_uses !== null && c.uses >= c.max_uses);
          return (
            <li key={c.code} className="flex flex-wrap items-center gap-x-6 gap-y-2 px-5 py-3.5">
              <span className="min-w-0 flex-1 basis-56"><span className="font-mono font-semibold">{c.code}</span><span className="block text-sm text-muted">{c.percent}% off {c.product ?? "everything"}, used {c.uses}{c.max_uses ? ` of ${c.max_uses}` : ""} {c.uses === 1 && !c.max_uses ? "time" : "times"}{c.expires_at && `, until ${c.expires_at.slice(0, 10)}`}</span></span>
              <span className={`text-sm font-semibold ${c.active && !over ? "text-ok" : "text-low"}`}>{over ? "Finished" : c.active ? "On" : "Off"}</span>
              {only && c.active && !over && <Copy text={`${only.link}?code=${c.code}`} label="Copy link" />}
              <button type="button" className="btn btn-small" disabled={busy} onClick={() => act("/api/admin/coupons", { code: c.code, active: !c.active }, "PATCH")}>{c.active ? "Turn off" : "Turn on"}<span className="sr-only"> {c.code}</span></button>
              <button type="button" className="btn btn-small text-muted" disabled={busy} onClick={() => confirm(`Delete ${c.code}?`) && act("/api/admin/coupons", { code: c.code }, "DELETE")}>Delete<span className="sr-only"> {c.code}</span></button>
            </li>
          );
        })}</ul>
      )}
    </>
  );
}
