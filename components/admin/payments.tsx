/* Admin: who paid, who pressed pay and stopped, and who was refunded. */
"use client";

import { useMemo, useRef, useState } from "react";
import { Dialog } from "@/components/dialog";
import { contact, isPhoneEmail } from "@/lib/phone";
import { format } from "@/lib/pricing";
import type { Payment } from "@/lib/reports";
import { sheetNames } from "@/lib/sheet-names";
import { saveCsv } from "./csv";

const IN = { timeZone: "Asia/Kolkata" } as const;
const when = (at: string) => `${new Date(at).toLocaleDateString("en-GB", { ...IN, day: "2-digit", month: "short", year: "numeric" })}, ${new Date(at).toLocaleTimeString("en-US", { ...IN, hour: "2-digit", minute: "2-digit" })}`;
const STATES: Record<Payment["state"], string> = { paid: "Paid", refunded: "Refunded", stopped: "Not finished", later: "Paid on another try", open: "Paying now" };
const SHOW = [["all", "All"], ["paid", "Paid"], ["stopped", "Not finished"], ["refunded", "Refunded"]] as const;
export type Show = (typeof SHOW)[number][0];
const PERIODS = [[0, "All time"], [1, "Today"], [7, "Last 7 days"], [30, "Last 30 days"], [91, "Last 3 months"], [365, "Last 12 months"]] as const;
const SORTS = { newest: "Newest first", oldest: "Oldest first", most: "Highest amount", least: "Lowest amount" };
/** Days since 1970 in India, so "today" starts at midnight there. */
const dayOf = (at: string | number) => Math.floor((new Date(at).getTime() + 19_800_000) / 86_400_000);
const phoneOf = (p: Payment) => (p.phone ? `+${p.phone.replace(/^\+/, "")}` : isPhoneEmail(p.email) ? contact(p.email) : "");
const mailOf = (p: Payment) => (isPhoneEmail(p.email) ? "" : p.email);

function Amount({ p }: { p: Payment }) {
  const text = format(p.amount, p.currency);
  if (p.state === "paid") return <span className="font-medium text-ok">+{text}</span>;
  return <span className={p.state === "refunded" ? "text-low line-through" : "text-low"}>{text}{p.state === "stopped" && <span className="ml-1.5 text-warn" title="Not finished"><span aria-hidden="true">⚠</span><span className="sr-only">Not finished</span></span>}</span>;
}

/** Everyone who pressed pay, and whether they finished. */
export function Payments({ payments, now, limit, start = "all" }: { payments: Payment[]; now: number; limit: number; start?: Show }) {
  const [show, setShow] = useState<Show>(start), [period, setPeriod] = useState(0), [kind, setKind] = useState(""), [sort, setSort] = useState<keyof typeof SORTS>("newest");
  const [search, setSearch] = useState(""), [size, setSize] = useState(10), [page, setPage] = useState(0), [open, setOpen] = useState<Payment | null>(null);
  const details = useRef<HTMLDialogElement>(null);
  const change = <T,>(set: (value: T) => void) => (value: T) => { set(value); setPage(0); };
  const span = useMemo(() => {
    const want = search.trim().toLowerCase(), from = dayOf(now) - period;
    return payments.filter((p) => (!period || dayOf(p.at) > from) && (!kind || p.kind === kind) && (!want || [p.name, mailOf(p), phoneOf(p), p.title, p.id, p.payment, p.coupon].some((t) => t?.toLowerCase().includes(want))));
  }, [payments, now, period, kind, search]);
  const found = useMemo(() => {
    const list = span.filter((p) => show === "all" || p.state === show);
    return sort === "newest" ? list : sort === "oldest" ? list.toReversed() : list.toSorted((a, b) => (a.amount - b.amount) * (sort === "most" ? -1 : 1));
  }, [span, show, sort]);
  const people = (states: Payment["state"][]) => new Set(span.filter((p) => states.includes(p.state)).map((p) => p.email)).size;
  const all = new Set(span.map((p) => p.email)).size, bought = people(["paid", "refunded"]), share = all ? Math.round((bought / all) * 100) : 0;
  const pages = Math.max(1, Math.ceil(found.length / size)), here = Math.min(page, pages - 1);
  const kinds = [...new Set(payments.map((p) => p.kind))];
  const save = () => saveCsv("payments", ["Date", "Name", "Email", "Phone", "Product", "Type", "Amount", "Currency", "Status", "Country", "Came from", "Coupon", "Payment ID", "Order ID"],
    found.map((p) => [when(p.at), p.name, mailOf(p), phoneOf(p), p.title, p.kind, String(p.amount), p.currency, STATES[p.state], sheetNames.country(p.country), p.source, p.coupon ?? "", p.payment ?? "", p.id]));
  const facts = open && ([["Status", STATES[open.state]], ["Product", open.title], ["Name", open.name], ["Email", mailOf(open)], ["Phone", phoneOf(open)], ["Pressed pay", when(open.started)], ["Paid", open.payment ? when(open.at) : ""], ["Country", sheetNames.country(open.country)], ["Came from", open.source], ["Coupon", open.coupon ?? ""], ["Payment ID", open.payment ?? ""], ["Order ID", open.id], ...open.answers.map((a) => [a.q, a.a])] as [string, string][]).filter(([, value]) => value);
  return (
    <section aria-labelledby="payments" className="mt-10">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id="payments" className="text-[1.4rem]">Payments</h2>
        <select aria-label="Period" className="field w-auto" value={period} onChange={(e) => change(setPeriod)(Number(e.target.value))}>{PERIODS.map(([days, name]) => <option key={days} value={days}>{name}</option>)}</select>
      </div>
      <dl className="mb-6 grid grid-cols-2 gap-px border border-line bg-line lg:grid-cols-4">
        {([["People who pressed pay", all], ["Paid", bought], ["Didn't finish", people(["stopped"])], ["Finished out of all", `${share}%`]] as const).map(([name, n]) => <div key={name} className="flex flex-col-reverse justify-end bg-surface p-5"><dt className="mt-2 text-sm text-muted">{name}</dt><dd className="font-display text-[1.7rem] font-semibold leading-none tracking-[-0.03em]">{n.toLocaleString("en-IN")}</dd></div>)}
      </dl>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div role="group" aria-label="Show" className="flex flex-wrap pl-px pt-px">{SHOW.map(([id, name]) => <button key={id} type="button" aria-pressed={show === id} className="chip px-3.5" onClick={() => change(setShow)(id)}>{name}<span className="ml-1.5 font-mono">{id === "all" ? span.length : span.filter((p) => p.state === id).length}</span></button>)}</div>
        <div className="flex w-full flex-wrap gap-3 xl:ml-auto xl:w-auto">
          <input type="search" aria-label="Search payments" placeholder="Name, email, phone or ID" className="field min-w-0 flex-1 basis-56" value={search} onChange={(e) => change(setSearch)(e.target.value)} />
          {kinds.length > 1 && <select aria-label="Type" className="field w-auto" value={kind} onChange={(e) => change(setKind)(e.target.value)}><option value="">All types</option>{kinds.map((k) => <option key={k} value={k}>{k}s</option>)}</select>}
          <select aria-label="Sort" className="field w-auto" value={sort} onChange={(e) => change(setSort)(e.target.value as keyof typeof SORTS)}>{Object.entries(SORTS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
          <button type="button" className="btn" disabled={!found.length} onClick={save}>Export</button>
        </div>
      </div>
      {!found.length ? <p className="panel px-6 py-10 text-center text-muted">{payments.length ? "No payments match this." : "Nobody has pressed pay yet. Every try shows up here, paid or not."}</p> : (
        <div className="panel thin-scroll relative overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead><tr>{["Date", "Customer", "Product", "Amount"].map((h) => <th key={h} className={`whitespace-nowrap px-5 py-3 font-medium text-low ${h === "Date" || h === "Product" ? "max-md:hidden" : ""}`}>{h}</th>)}<th className="px-3 py-3"><span className="sr-only">Details</span></th></tr></thead>
            <tbody>{found.slice(here * size, (here + 1) * size).map((p) => (
              <tr key={p.id} className="border-t border-line hover:bg-raised">
                <td className="whitespace-nowrap px-5 py-3 text-muted max-md:hidden">{when(p.at)}</td>
                <td className="px-5 py-3 [overflow-wrap:anywhere]"><span className="block">{p.name || contact(p.email)}</span><span className="block text-low">{[p.name && mailOf(p), (p.name || mailOf(p)) && phoneOf(p)].filter(Boolean).join(", ")}</span><span className="mt-1 block text-low md:hidden">{p.title}</span><span className="block text-low md:hidden">{when(p.at)}</span></td>
                <td className="min-w-64 px-5 py-3 max-md:hidden"><span className="mr-2.5 inline-block whitespace-nowrap rounded border border-line px-2 py-0.5 text-xs text-muted">{p.kind}</span>{p.title}</td>
                <td className="whitespace-nowrap px-5 py-3 tabular-nums"><Amount p={p} />{(p.state === "refunded" || p.state === "later" || p.state === "open") && <span className="block text-xs text-low">{STATES[p.state]}</span>}</td>
                <td className="px-3 py-3 text-right"><button type="button" className="btn btn-small" aria-label={`Open the payment by ${p.name || contact(p.email)}, ${when(p.at)}`} onClick={() => { setOpen(p); details.current?.showModal(); }}>Open</button></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm text-muted">
        <label className="flex items-center gap-2">Rows<select className="field w-auto" value={size} onChange={(e) => change(setSize)(Number(e.target.value))}>{[10, 25, 50, 100].map((n) => <option key={n}>{n}</option>)}</select></label>
        <p role="status">{found.length.toLocaleString("en-IN")} {found.length === 1 ? "payment" : "payments"}{payments.length >= limit && `, from the newest ${limit.toLocaleString("en-IN")}`}</p>
        <div className="flex items-center gap-3"><button type="button" className="btn btn-small" disabled={!here} onClick={() => setPage(here - 1)}>Previous</button><span>{here + 1} of {pages}</span><button type="button" className="btn btn-small" disabled={here >= pages - 1} onClick={() => setPage(here + 1)}>Next</button></div>
      </div>
      <p className="mt-5 text-sm text-low">&quot;Not finished&quot; means they opened Razorpay and closed it, or the payment failed. Someone who then paid is counted once, as paid. Make refunds in Razorpay: access closes here by itself.</p>
      <Dialog ref={details} title={open ? format(open.amount, open.currency) : ""}>
        {open && facts && <>
          <dl className="grid gap-2.5 text-sm">{facts.map(([name, value], i) => <div key={i} className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3"><dt className="text-low">{name}</dt><dd className="break-words">{value}</dd></div>)}</dl>
          {open.state === "stopped" && mailOf(open) && <a className="btn btn-main mt-5 w-full" href={`mailto:${encodeURIComponent(mailOf(open))}?subject=${encodeURIComponent(`Can I help with ${open.title}?`)}&body=${encodeURIComponent(`Hi${open.name ? ` ${open.name.split(" ")[0]}` : ""},\n\nI saw that your payment for ${open.title} didn't go through. Did something go wrong? Reply here and I'll help.\n\nMortal Tech School`)}`}>Write to them</a>}
        </>}
      </Dialog>
    </section>
  );
}
