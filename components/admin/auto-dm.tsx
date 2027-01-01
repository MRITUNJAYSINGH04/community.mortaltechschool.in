"use client";

import { useState, type FormEvent } from "react";
import type { Button, Rule } from "@/lib/auto-dm";
import type { Account } from "@/lib/social";
import type { InstagramPost } from "@/lib/social-api";
import { send } from "@/lib/send";
import { Note } from "./note";
import { Face } from "./platform";
import { useAct } from "./use-act";

type Mine = Pick<Account, "id" | "name" | "handle" | "avatar" | "platform">;
type Draft = Omit<Rule, "id" | "active" | "words" | "replies"> & { id: string | null; words: string; replies: string };
const EMPTY: Draft = { id: null, name: "", accounts: [], posts: [], words: "", replies: "Sent! Check your DMs, {name}", message: "Hi {name}! Here is the link you asked for.", buttons: [{ label: "Open the link", url: "" }] };

export function AutoDm({ rules, accounts }: { rules: (Rule & { sent: number; waiting: number; failed: number })[]; accounts: Mine[] }) {
  const { act, busy, note } = useAct();
  const [draft, setDraft] = useState<Draft | null>(null);
  const edit = (r: Rule) => setDraft({ ...r, words: r.words.join(", "), replies: r.replies.join("\n") });
  return (
    <>
      {draft ? <RuleForm key={draft.id ?? "new"} start={draft} accounts={accounts} onClose={() => setDraft(null)} /> : <button type="button" className="btn btn-main mb-6" onClick={() => setDraft(EMPTY)}>New auto DM</button>}
      <div className="mb-3 empty:hidden"><Note note={note} /></div>
      <ul className="grid gap-3">{rules.map((r) => (
        <li key={r.id} className="panel flex flex-wrap items-center gap-x-6 gap-y-3 p-5">
          <div className="min-w-0 flex-1 basis-72"><p className="font-semibold">{r.name}</p><p className="mt-0.5 text-sm text-muted">{r.words.length ? `When a comment has ${r.words.map((w) => `“${w}”`).join(" or ")}` : "On any comment"}, {r.posts.length ? `${r.posts.length} chosen ${r.posts.length === 1 ? "post" : "posts"}` : "every post"}, {r.accounts.length ? accounts.filter((a) => r.accounts.includes(a.id)).map((a) => `@${a.handle}`).join(", ") || "no connected account" : "every account"}</p><p className="mt-1 line-clamp-1 text-sm text-low">{r.message}</p></div>
          <p className="text-sm text-muted"><span className="font-display text-xl font-semibold text-ink">{r.sent}</span> sent{r.waiting > 0 && `, ${r.waiting} waiting`}{r.failed > 0 && <span className="text-warn">, {r.failed} not sent</span>}</p>
          <div className="flex flex-wrap gap-2"><button type="button" role="switch" aria-checked={r.active} className={`btn btn-small w-16 ${r.active ? "btn-main" : ""}`} disabled={busy} onClick={() => act("/api/admin/social/rules", { id: r.id, active: !r.active }, "PATCH")}><span className="sr-only">{r.name}: </span>{r.active ? "On" : "Off"}</button><button type="button" className="btn btn-small" onClick={() => { edit(r); scrollTo({ top: 0 }); }}>Edit<span className="sr-only"> {r.name}</span></button><button type="button" className="btn btn-small text-muted" disabled={busy} onClick={() => confirm(`Delete "${r.name}"?`) && act("/api/admin/social/rules", { id: r.id }, "DELETE")}>Delete<span className="sr-only"> {r.name}</span></button></div>
        </li>
      ))}</ul>
      {rules.length === 0 && !draft && <p className="text-muted">None yet.</p>}
    </>
  );
}

function RuleForm({ start, accounts, onClose }: { start: Draft; accounts: Mine[]; onClose: () => void }) {
  const { act, busy, note } = useAct();
  const [d, setD] = useState(start);
  const [every, setEvery] = useState(start.posts.length === 0);
  const [posts, setPosts] = useState<(InstagramPost & { account: string })[] | null>(null);
  const [trouble, setTrouble] = useState("");
  const set = (part: Partial<Draft>) => setD((old) => ({ ...old, ...part }));
  const button = (i: number, part: Partial<Button>) => set({ buttons: d.buttons.map((b, n) => (n === i ? { ...b, ...part } : b)) });
  const from = accounts.filter((a) => !d.accounts.length || d.accounts.includes(a.id));

  async function load() {
    setTrouble("Getting your posts…");
    const replies = await Promise.all(from.map(async (a) => ({ a, reply: await send<InstagramPost[]>(`/api/admin/social/accounts?id=${a.id}`, undefined, "GET") })));
    setPosts(replies.flatMap(({ a, reply }) => (reply.ok ? reply.data.map((p) => ({ ...p, account: a.handle })) : [])).sort((a, b) => b.at.localeCompare(a.at)));
    setTrouble(replies.flatMap(({ a, reply }) => (reply.ok ? [] : [`@${a.handle}: ${reply.message}`])).join(" "));
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    const reply = await act("/api/admin/social/rules", { id: d.id, name: d.name, accounts: d.accounts, posts: every ? [] : d.posts, words: d.words.split(/[,\n]/).map((w) => w.trim()).filter(Boolean), replies: d.replies.split("\n").map((w) => w.trim()).filter(Boolean), message: d.message, buttons: d.buttons.filter((b) => b.url.trim() || b.label.trim()).filter((b) => b.url.trim()) });
    if (reply.ok) onClose();
  }
  return (
    <form onSubmit={submit} className="panel mb-8 grid items-start gap-x-10 gap-y-6 p-5 lg:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="grid min-w-0 gap-6">
        <label><span className="label">Name, only for you</span><input required maxLength={100} placeholder="Free PDF reel" className="field" value={d.name} onChange={(e) => set({ name: e.target.value })} /></label>
        {accounts.length > 1 && <fieldset><legend className="label">Accounts</legend><p className="mb-2 text-sm text-muted">{d.accounts.length ? `${d.accounts.length} chosen.` : "Every account, also ones you add later."}</p><div className="flex flex-wrap gap-2">{accounts.map((a) => <label key={a.id} className="flex cursor-pointer items-center gap-2.5 border border-line px-3 py-2 has-checked:border-signal"><input type="checkbox" className="size-4 accent-signal" checked={d.accounts.includes(a.id)} onChange={(e) => { set({ accounts: e.target.checked ? [...d.accounts, a.id] : d.accounts.filter((id) => id !== a.id) }); setPosts(null); }} /><Face {...a} /><span className="text-sm">@{a.handle}</span></label>)}</div></fieldset>}
        <fieldset>
          <legend className="label">Which posts</legend>
          <div className="flex flex-wrap gap-x-6 gap-y-2"><label className="flex items-center gap-2.5"><input type="radio" name="which" className="size-4 accent-signal" checked={every} onChange={() => setEvery(true)} />Every post and reel</label><label className="flex items-center gap-2.5"><input type="radio" name="which" className="size-4 accent-signal" checked={!every} onChange={() => { setEvery(false); if (!posts) void load(); }} />Only the ones I choose{!every && d.posts.length > 0 && ` (${d.posts.length})`}</label></div>
          {!every && <div className="mt-3">{trouble && <p role="status" className="mb-2 text-sm text-muted">{trouble}</p>}{posts?.length === 0 && !trouble && <p className="text-sm text-muted">No posts found.</p>}
            {posts && posts.length > 0 && <ul className="thin-scroll grid max-h-96 grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-5">{posts.map((p) => (
              <li key={p.id}><label className="relative block cursor-pointer overflow-hidden rounded-md border-2 border-transparent has-checked:border-signal has-focus-visible:outline-2 has-focus-visible:outline-signal"><input type="checkbox" className="absolute left-2 top-2 size-4 accent-signal" checked={d.posts.includes(p.id)} onChange={(e) => set({ posts: e.target.checked ? [...d.posts, p.id] : d.posts.filter((id) => id !== p.id) })} />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {p.picture ? <img src={p.picture} alt="" referrerPolicy="no-referrer" className="aspect-square w-full object-cover" /> : <span className="grid aspect-square place-items-center bg-raised text-xs text-low">{p.kind === "VIDEO" ? "Reel" : "Post"}</span>}
                <span className="block truncate px-1.5 py-1 text-xs text-muted">{p.caption || new Date(p.at).toLocaleDateString("en-GB")}</span></label></li>
            ))}</ul>}</div>}
        </fieldset>
        <label><span className="label">Words in the comment</span><input className="field" placeholder="link, pdf, send" value={d.words} onChange={(e) => set({ words: e.target.value })} /><span className="mt-1 block text-sm text-low">Put commas between them. Leave it empty to answer every comment.</span></label>
        <label><span className="label">Message</span><textarea required rows={4} maxLength={900} className="field" value={d.message} onChange={(e) => set({ message: e.target.value })} /><span className="mt-1 block text-sm text-low">{"{name}"} becomes their Instagram name.</span></label>
        <fieldset><legend className="label">Buttons with a link (up to 3)</legend>
          <ul className="grid gap-2">{d.buttons.map((b, i) => <li key={i} className="flex flex-wrap gap-2"><input aria-label={`Button ${i + 1}: words`} maxLength={20} placeholder="Open the link" className="field min-w-0 flex-1 basis-36" value={b.label} onChange={(e) => button(i, { label: e.target.value })} /><input aria-label={`Button ${i + 1}: link`} type="url" placeholder="https://" className="field min-w-0 flex-[2] basis-52" value={b.url} onChange={(e) => button(i, { url: e.target.value })} /><button type="button" className="btn" onClick={() => set({ buttons: d.buttons.filter((_, n) => n !== i) })}>Remove<span className="sr-only"> button {i + 1}</span></button></li>)}</ul>
          {d.buttons.length < 3 && <button type="button" className="btn btn-small mt-3" onClick={() => set({ buttons: [...d.buttons, { label: "", url: "" }] })}>Add a button</button>}</fieldset>
        <label><span className="label">Public reply under the comment (optional)</span><textarea rows={3} className="field" value={d.replies} onChange={(e) => set({ replies: e.target.value })} /><span className="mt-1 block text-sm text-low">Write one on each line. A different one is picked each time.</span></label>
        <div className="flex flex-wrap items-center gap-4"><button className="btn btn-main" disabled={busy}>{d.id ? "Save" : "Save and turn on"}</button><button type="button" className="btn" onClick={onClose}>Cancel</button><Note note={note} /></div>
      </div>
      <figure aria-label="What they will see" className="rounded-2xl border border-line bg-canvas p-4 lg:sticky lg:top-8"><figcaption className="mb-4 text-center text-sm text-low">What they will see</figcaption>
        <div className="ml-auto w-fit max-w-[85%] rounded-2xl bg-white/10 px-3.5 py-2 text-sm">{d.words.split(",")[0]?.trim() || "Nice!"}</div>
        <div className="mt-3 max-w-[90%] overflow-hidden rounded-2xl bg-raised text-sm"><p className="whitespace-pre-line break-words px-3.5 py-2.5">{d.message.replaceAll("{name}", "@asha")}</p>{d.buttons.filter((b) => b.label).map((b, i) => <p key={i} className="border-t border-line px-3.5 py-2.5 text-center font-semibold">{b.label}</p>)}</div>
        <p className="mt-3 text-xs text-low">If Instagram doesn&apos;t allow buttons for this message, the links are sent as text.</p></figure>
    </form>
  );
}
