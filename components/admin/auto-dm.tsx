/* Admin: the Auto DM page, with its figures, list, emails and history. dm-wizard.tsx makes or edits one. */
"use client";

import { useRef, useState } from "react";
import type { Collected, RuleRow, Sent } from "@/lib/auto-dm";
import { TRIGGERS } from "@/lib/dm-text";
import { Dialog } from "../dialog";
import { blank, Chooser, DmWizard, TriggerIcon, type Draft, type Mine } from "./dm-wizard";
import { Note } from "./note";
import { StepBody, type SetupStep } from "./setup";
import { minute, Table } from "./table";
import { useAct } from "./use-act";

type Props = { rules: RuleRow[]; sent: Sent[]; emails: Collected[]; accounts: Mine[]; faster: SetupStep | null };
const SORTS = { new: "Newest first", runs: "Most runs", clicks: "Most button clicks", followers: "Most followers gained" } as const;
type Sort = keyof typeof SORTS;
const TABS = ["Automations", "Emails", "Activity", "Speed"] as const;

/** Opens in Excel and Sheets. A cell that starts like a formula gets a quote in front, so it stays text. */
function download(name: string, rows: (string | number)[][]) {
  const cell = (v: string | number) => `"${String(v).replace(/^[=+\-@\t\r]/, "'$&").replaceAll('"', '""')}"`, a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n")], { type: "text/csv" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function More({ name, onEdit, onCopy, onDelete }: { name: string; onEdit: () => void; onCopy: () => void; onDelete: () => void }) {
  const box = useRef<HTMLDetailsElement>(null), item = "rounded px-3 py-2 text-left hover:bg-white/10";
  const shut = (run: () => void) => () => { if (box.current) box.current.open = false; run(); };
  return (
    <details ref={box} className="relative max-lg:-ml-3 max-lg:-mr-3" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false; }}>
      <summary className="grid size-11 place-items-center rounded-lg text-muted hover:bg-raised hover:text-ink" aria-label={`More for ${name}`}><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="size-5"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg></summary>
      <div className="absolute right-0 top-full z-10 grid w-40 rounded-lg border border-edge bg-raised p-1 text-sm shadow-2xl"><button type="button" className={item} onClick={shut(onEdit)}>Edit</button><button type="button" className={item} onClick={shut(onCopy)}>Make a copy</button><button type="button" className={item} onClick={shut(onDelete)}>Delete</button></div>
    </details>
  );
}

export function AutoDm({ rules, sent, emails, accounts, faster }: Props) {
  const { act, busy, note } = useAct();
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<Draft | null>(null), [round, setRound] = useState(0);
  const [tab, setTab] = useState<(typeof TABS)[number]>("Automations"), [find, setFind] = useState(""), [sort, setSort] = useState<Sort>("new");
  const open = (d: Draft | null) => { setDraft(d); setRound(round + 1); dialog.current?.showModal(); };
  const edit = (r: RuleRow, copy = false) => open({ ...r, id: copy ? null : r.id, name: copy ? `${r.name} (copy)`.slice(0, 100) : r.name, words: r.words.join(", "), any: !r.words.length, replies: r.replies.join("\n") });
  const where = (r: RuleRow) => (r.accounts.length ? accounts.filter((a) => r.accounts.includes(a.id)).map((a) => `@${a.handle}`).join(", ") || "No connected account" : "All accounts");
  const what = (r: RuleRow) => (r.trigger !== "comment" ? { dm: "DM", story: "Story reply", live: "Live", share: "Shared post" }[r.trigger] : r.scope === "chosen" ? (r.posts.length > 1 ? `${r.posts.length} posts` : "Post or reel") : r.scope === "next" ? "Next post" : "Any post");
  const needle = find.trim().toLowerCase();
  const shown = rules.filter((r) => !needle || [r.name, r.message, ...r.words, where(r)].join("\n").toLowerCase().includes(needle)).sort((a, b) => (sort === "new" ? 0 : b[sort] - a[sort]));
  const counts = { Automations: rules.length, Emails: emails.length, Activity: 0, Speed: 0 };
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4 border-b border-line">
        <div role="tablist" aria-label="Auto DM" className="thin-scroll -mb-px flex min-w-0 overflow-x-auto">{TABS.filter((t) => t !== "Speed" || faster).map((t) => <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`whitespace-nowrap border-b-2 px-4 py-3 font-semibold ${tab === t ? "border-signal" : "border-transparent text-muted hover:text-ink"}`}>{t}{counts[t] > 0 && ` (${counts[t]})`}</button>)}</div>
        <button type="button" className="btn btn-main mb-3" onClick={() => open(null)}>Create automation</button>
      </div>
      <div className="mb-3 empty:hidden"><Note note={note} /></div>

      {tab === "Automations" && (rules.length === 0 ? <div className="panel px-6 py-12 text-center"><h2 className="text-lg">No automations yet</h2><p className="mx-auto mt-2 max-w-md text-muted">Make one in three short steps: where it listens, which words start it, and what people get.</p><button type="button" className="btn btn-main mt-5" onClick={() => open(null)}>Create your first one</button></div> : <>
        <div className="mb-4 flex flex-wrap gap-3"><input type="search" aria-label="Search automations" placeholder="Search by name, words or message" className="field min-w-0 flex-1 basis-60 sm:max-w-sm" value={find} onChange={(e) => setFind(e.target.value)} />
          <select aria-label="Sort" className="field w-auto sm:ml-auto" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>{Object.entries(SORTS).map(([id, text]) => <option key={id} value={id}>{text}</option>)}</select>
          <button type="button" className="btn" onClick={() => download("auto-dms.csv", [["Name", "Account", "Starts with", "Words", "Follow-ups", "Followers gained", "Emails", "Runs", "Button clicks", "Status"], ...shown.map((r) => [r.name, where(r), what(r), r.words.join(" | "), r.followups.length, r.followers, r.emails, r.runs, r.clicks, r.active ? "Active" : "Off"])])}>Export</button></div>
        <div className="panel">
          <div aria-hidden="true" className="hidden grid-cols-[minmax(0,1fr)_8rem_4rem_7rem_6rem_2.75rem] gap-4 px-5 py-3 text-sm text-low lg:grid"><span>Automation</span><span>Followers gained</span><span>Runs</span><span>Button clicks</span><span>Status</span><span /></div>
          <ul>{shown.map((r) => (
            <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-4 gap-y-2 border-t border-line px-5 py-3.5 max-lg:first:border-t-0 lg:grid-cols-[minmax(0,1fr)_8rem_4rem_7rem_6rem_2.75rem]">
              <button type="button" className="group flex min-w-0 items-center gap-4 text-left" onClick={() => edit(r)}>
                <span className="relative grid h-14 w-11 shrink-0 place-items-center overflow-hidden rounded-md bg-raised text-low"><TriggerIcon trigger={r.trigger} />
                  {/* eslint-disable-next-line @next/next/no-img-element -- it comes from Instagram, whose picture links run out */}
                  {r.cover && <img src={r.cover} alt="" referrerPolicy="no-referrer" ref={(img) => { if (img?.complete && !img.naturalWidth) img.hidden = true; }} onError={(e) => { e.currentTarget.hidden = true; }} className="absolute inset-0 size-full object-cover [&[hidden]]:hidden" />}</span>
                <span className="min-w-0"><span className="block truncate font-semibold group-hover:underline">{r.name}</span><span className="block truncate text-sm text-muted">{where(r)} · {what(r)}</span><span className="block truncate text-sm text-low">{r.words.length ? r.words.join(", ") : `Any ${TRIGGERS[r.trigger].say}`}{r.followups.length > 0 && ` · ${r.followups.length} follow-up${r.followups.length > 1 ? "s" : ""}`}{r.failed > 0 && <span className="text-warn"> · {r.failed} not sent</span>}</span></span>
              </button>
              <dl className="order-last col-span-3 flex flex-wrap gap-x-5 gap-y-1 text-sm lg:order-none lg:grid lg:grid-cols-[8rem_4rem_7rem] lg:gap-4">{([["Followers", r.followers], ["Runs", r.runs], ["Clicks", r.clicks]] as const).map(([name, n]) => <div key={name} className="flex gap-1.5"><dt className="text-low lg:sr-only">{name}</dt><dd className="font-semibold tabular-nums lg:text-base">{n.toLocaleString("en-IN")}</dd></div>)}</dl>
              <button type="button" role="switch" aria-checked={r.active} aria-label={`${r.name}: on or off`} disabled={busy} onClick={() => act("/api/admin/social/rules", { id: r.id, active: !r.active }, "PATCH")} className="flex items-center gap-2 py-2 text-sm"><span className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${r.active ? "bg-signal" : "bg-edge"}`}><span className={`absolute left-0.5 top-0.5 size-4 rounded-full transition-transform ${r.active ? "translate-x-4 bg-canvas" : "bg-ink"}`} /></span><span className="hidden sm:inline lg:inline">{r.active ? "Active" : "Off"}</span></button>
              <More name={r.name} onEdit={() => edit(r)} onCopy={() => edit(r, true)} onDelete={() => { if (confirm(`Delete "${r.name}"?`)) void act("/api/admin/social/rules", { id: r.id }, "DELETE"); }} />
            </li>
          ))}</ul>
          {shown.length === 0 && <p className="border-t border-line px-6 py-10 text-center text-muted">Nothing matches “{find.trim()}”.</p>}
        </div>
      </>)}

      {tab === "Emails" && <>
        {emails.length > 0 && <div className="mb-4 flex justify-end"><button type="button" className="btn" onClick={() => download("auto-dm-emails.csv", [["Email", "Person", "Account", "Automation", "Date"], ...emails.map((e) => [e.email, e.person && `@${e.person}`, `@${e.account}`, e.rule ?? "Deleted", new Date(e.at).toISOString()])])}>Export</button></div>}
        <Table empty="Switch on “Ask for their email first” in an automation, and the emails people send show up here." head={["Email", "Person", "Account", "Automation", "Date"]} rows={emails.map((e) => ({ key: e.id, cells: [e.email, e.person && `@${e.person}`, `@${e.account}`, e.rule ?? "Deleted", <span key="d" className="whitespace-nowrap font-mono text-low">{minute(e.at)}</span>] }))} />
      </>}

      {tab === "Activity" && <Table empty="Nobody has started an automation yet." head={["When", "Account", "Person", "They wrote", "Automation", "Result"]} rows={sent.map((s) => ({ key: s.comment_id, cells: [<span key="w" className="whitespace-nowrap font-mono text-low">{minute(s.at)}</span>, `@${s.account}`, s.person && `@${s.person}`, <span key="b" className="line-clamp-2 max-w-64">{s.body || "No words"}</span>, s.rule ?? "Deleted", <span key="s" className={s.status === "sent" ? "text-ok" : s.status === "failed" ? "text-warn" : "text-muted"}>{s.status === "asked" ? (s.stage === "email" ? "Asked for their email" : "Waiting for their answer") : { sent: "Sent", failed: "Not sent", waiting: s.problem ? "Waiting" : "Sending" }[s.status]}{s.problem && <span className="block max-w-72 text-sm text-muted">{s.problem}</span>}{s.more.sent > 0 && <span className="block text-sm text-muted">{s.more.sent} follow-up{s.more.sent > 1 && "s"} sent</span>}{s.more.next && <span className="block text-sm text-muted">Next follow-up: {minute(s.more.next)}</span>}{s.more.problem && <span className="block max-w-72 text-sm text-muted">Follow-ups stopped: {s.more.problem}</span>}</span>] }))} />}

      {tab === "Speed" && faster && <section className="panel max-w-3xl p-5"><h2 className="text-lg">{faster.title}</h2><StepBody step={faster} /></section>}

      <Dialog ref={dialog} wide={Boolean(draft)} stay={Boolean(draft)} title={draft ? TRIGGERS[draft.trigger].when : "Start an auto DM when someone…"}>
        {draft ? <DmWizard key={round} start={draft} accounts={accounts} onDone={() => { dialog.current?.close(); setTab("Automations"); }} /> : <Chooser onPick={(trigger) => setDraft(blank(trigger, accounts))} />}
      </Dialog>
    </>
  );
}
