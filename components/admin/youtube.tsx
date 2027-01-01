/* Admin: uploads, comments and auto replies on YouTube. */
"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { send } from "@/lib/send";
import { toJpeg } from "@/lib/social-picture";
import type { Account } from "@/lib/social";
import type { Privacy, YtComment, YtRuleRow, YtSent, YtVideo } from "@/lib/youtube";
import { fileSize } from "@/lib/upload";
import { uploadToYoutube } from "@/lib/youtube-upload";
import { Dialog } from "../dialog";
import { Note } from "./note";
import { Face } from "./platform";
import { minute, Table } from "./table";
import { useAct } from "./use-act";

type Channel = Pick<Account, "id" | "name" | "handle" | "avatar" | "problem" | "followers"> & { gained: number | null };
type Props = { channels: Channel[]; rules: YtRuleRow[]; sent: YtSent[]; again: ReactNode };
const TABS = ["Upload", "Comments", "Auto replies", "Videos"] as const;
const API = "/api/admin/social/youtube";
const SHOW: Record<Privacy, string> = { public: "Everyone", unlisted: "People with the link", private: "Only me" };
const whole = (n: number) => n.toLocaleString("en-IN"), watch = (id: string) => `https://youtu.be/${id}`;
const list = (text: string) => text.split(/[,\n]/).map((w) => w.trim()).filter(Boolean);

/** Reads a channel's comments or videos from YouTube when they are first looked at. */
function useFrom<T>(id: string, what: "comments" | "videos", wanted: boolean) {
  const key = `${id}:${what}`, [got, setGot] = useState<{ key: string; rows: T[] | null; problem: string }>({ key: "", rows: null, problem: "" }), [round, setRound] = useState(0);
  useEffect(() => {
    if (!wanted) return;
    let gone = false;
    void send<T[]>(`${API}?id=${id}&what=${what}`, undefined, "GET").then((reply) => { if (!gone) setGot(reply.ok ? { key, rows: reply.data, problem: "" } : { key, rows: null, problem: reply.message }); });
    return () => { gone = true; };
  }, [id, what, wanted, key, round]);
  const mine = got.key === key;
  return { rows: mine ? got.rows : null, problem: mine ? got.problem : "", again: () => setRound((n) => n + 1), change: (to: (rows: T[]) => T[]) => setGot((g) => (g.rows ? { ...g, rows: to(g.rows) } : g)) };
}
const Loading = ({ problem, what, onAgain }: { problem: string; what: string; onAgain: () => void }) => problem
  ? <div role="alert" className="panel px-6 py-10 text-center"><p>{problem}</p><button type="button" className="btn mt-4" onClick={onAgain}>Try again</button></div>
  : <p role="status" className="panel px-6 py-10 text-center text-muted">Getting your {what} from YouTube…</p>;

export function YouTube({ channels, rules, sent, again }: Props) {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Upload"), [id, setId] = useState(channels[0]!.id);
  const channel = channels.find((c) => c.id === id) ?? channels[0]!;
  const comments = useFrom<YtComment>(channel.id, "comments", tab === "Comments" && !channel.problem), videos = useFrom<YtVideo>(channel.id, "videos", !channel.problem);
  const titles = new Map(videos.rows?.map((v) => [v.id, v.title]));
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-4">{channels.map((c) => {
        const inner = <><Face name={c.name} avatar={c.avatar} platform="youtube" /><span className="min-w-0 text-left text-sm"><span className="block truncate font-semibold">{c.name}</span><span className={c.problem ? "text-warn" : "text-low"}>{c.problem ? "Log in again" : `${c.followers === null ? "Connected" : `${whole(c.followers)} subscribers`}${c.gained ? `, ${c.gained > 0 ? "+" : ""}${whole(c.gained)} in 7 days` : ""}`}</span></span></>;
        return channels.length === 1 ? <span key={c.id} className="flex min-w-0 items-center gap-3">{inner}</span> : <button key={c.id} type="button" aria-pressed={c.id === channel.id} onClick={() => setId(c.id)} className="flex min-w-0 items-center gap-3 rounded-lg border border-transparent p-2 aria-pressed:border-edge aria-pressed:bg-raised">{inner}</button>;
      })}<div className="flex flex-wrap items-center gap-4 sm:ml-auto">{again}</div></div>
      <div role="tablist" aria-label="YouTube" className="thin-scroll mb-5 flex overflow-x-auto border-b border-line">{TABS.map((t) => <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`whitespace-nowrap border-b-2 px-4 py-3 font-semibold ${tab === t ? "border-signal" : "border-transparent text-muted hover:text-ink"}`}>{t}</button>)}</div>
      {channel.problem && tab !== "Auto replies" ? <p className="panel px-6 py-10 text-center text-muted">Connect this channel again to see this.</p> : <>
        {tab === "Comments" && (comments.rows ? <Comments key={channel.id} channel={channel} rows={comments.rows} titles={titles} onChange={comments.change} onAgain={comments.again} /> : <Loading problem={comments.problem} what="comments" onAgain={comments.again} />)}
        {tab === "Auto replies" && <Replies channels={channels} rules={rules} sent={sent} videos={videos.rows ?? []} titles={titles} />}
        {tab === "Videos" && (videos.rows ? <Videos rows={videos.rows} onAgain={videos.again} /> : <Loading problem={videos.problem} what="videos" onAgain={videos.again} />)}
        {/* Stays in place behind the other tabs, so an upload goes on while you look at something else. */}
        <div hidden={tab !== "Upload"}><Upload key={channel.id} channel={channel} onDone={videos.again} /></div>
      </>}
    </>
  );
}

/* ---------- Comments ---------- */

function Comments({ channel, rows, titles, onChange, onAgain }: { channel: Channel; rows: YtComment[]; titles: Map<string, string>; onChange: (to: (rows: YtComment[]) => YtComment[]) => void; onAgain: () => void }) {
  const [all, setAll] = useState(false), [find, setFind] = useState("");
  const needle = find.trim().toLowerCase(), open = rows.filter((c) => !c.answered);
  const shown = (all ? rows : open).filter((c) => !needle || `${c.person}\n${c.text}\n${titles.get(c.video) ?? ""}`.toLowerCase().includes(needle));
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input type="search" aria-label="Search comments" placeholder="Search comments" className="field min-w-0 flex-1 basis-60 sm:max-w-sm" value={find} onChange={(e) => setFind(e.target.value)} />
        <select aria-label="Which comments" className="field w-auto" value={all ? "all" : "open"} onChange={(e) => setAll(e.target.value === "all")}><option value="open">Not answered ({open.length})</option><option value="all">All ({rows.length})</option></select>
        <button type="button" className="btn sm:ml-auto" onClick={onAgain}>Refresh</button>
      </div>
      {shown.length === 0 ? <p className="panel px-6 py-10 text-center text-muted">{needle ? `Nothing matches “${find.trim()}”.` : all ? "No comments yet." : "Every recent comment has an answer."}</p>
        : <ul className="panel">{shown.map((c) => <Comment key={c.id} channel={channel} c={c} title={titles.get(c.video)} onChange={onChange} />)}</ul>}
      <p className="mt-3 text-sm text-low">The newest 100 comments on all your videos.</p>
    </>
  );
}

function Comment({ channel, c, title, onChange }: { channel: Channel; c: YtComment; title?: string; onChange: (to: (rows: YtComment[]) => YtComment[]) => void }) {
  const [open, setOpen] = useState(false), [text, setText] = useState(""), [busy, setBusy] = useState(false), [problem, setProblem] = useState("");
  async function run(body: object, then: (reply: { id?: string }) => void) {
    setBusy(true); setProblem("");
    const reply = await send<{ id?: string }>(API, { id: channel.id, comment: c.id, ...body });
    setBusy(false);
    if (reply.ok) then(reply.data); else setProblem(reply.message);
  }
  const answer = (event: FormEvent) => { event.preventDefault(); void run({ act: "reply", text }, ({ id = "" }) => { setOpen(false); setText(""); onChange((rows) => rows.map((r) => (r.id === c.id ? { ...r, answered: true, replies: [...r.replies, { id, person: channel.handle || channel.name, text, at: new Date().toISOString(), ours: true }] } : r))); }); };
  return (
    <li className="border-t border-line px-5 py-4 first:border-t-0">
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-sm"><span className="font-semibold">{c.person}</span><span className="text-low">{minute(c.at)}{c.likes > 0 && `, ${whole(c.likes)} ${c.likes === 1 ? "like" : "likes"}`}</span></p>
      <p className="mt-1 whitespace-pre-line break-words">{c.text}</p>
      <p className="mt-1 truncate text-sm text-low">On <a className="link" href={`https://www.youtube.com/watch?v=${c.video}&lc=${c.id}`} target="_blank" rel="noreferrer">{title ?? "this video"}</a></p>
      {c.replies.length > 0 && <ul className="mt-3 grid gap-2 border-l border-edge pl-4 text-sm">{c.replies.map((r) => <li key={r.id}><span className={`font-semibold ${r.ours ? "text-ok" : ""}`}>{r.ours ? "You" : r.person}</span> <span className="whitespace-pre-line break-words text-muted">{r.text}</span></li>)}{c.more > 0 && <li className="text-low">{c.more} more on YouTube</li>}</ul>}
      {open ? <form onSubmit={answer} className="mt-3 grid gap-3"><textarea autoFocus rows={3} maxLength={2000} required aria-label={`Reply to ${c.person}`} className="field" value={text} onChange={(e) => setText(e.target.value)} /><div className="flex flex-wrap gap-3"><button className="btn btn-main btn-small" disabled={busy || !text.trim()}>{busy ? "Sending…" : "Reply publicly"}</button><button type="button" className="btn btn-small" onClick={() => setOpen(false)}>Cancel</button></div></form>
        : <div className="mt-3 flex flex-wrap gap-3"><button type="button" className="btn btn-small" onClick={() => setOpen(true)}>Reply<span className="sr-only"> to {c.person}</span></button><button type="button" className="btn btn-small text-muted" disabled={busy} onClick={() => confirm(`Remove this comment by ${c.person} from YouTube? Nobody will see it any more.`) && void run({ act: "hide" }, () => onChange((rows) => rows.filter((r) => r.id !== c.id)))}>Remove<span className="sr-only"> the comment by {c.person}</span></button></div>}
      {problem && <p role="alert" className="mt-2 text-sm text-warn">{problem}</p>}
    </li>
  );
}

/* ---------- Automatic replies ---------- */

type RuleDraft = { id: string | null; name: string; accounts: string[]; videos: string[]; words: string; any: boolean; replies: string };

function Replies({ channels, rules, sent, videos, titles }: { channels: Channel[]; rules: YtRuleRow[]; sent: YtSent[]; videos: YtVideo[]; titles: Map<string, string> }) {
  const { act, busy, note } = useAct(), dialog = useRef<HTMLDialogElement>(null), [draft, setDraft] = useState<RuleDraft | null>(null), [round, setRound] = useState(0);
  const open = (d: RuleDraft) => { setDraft(d); setRound(round + 1); dialog.current?.showModal(); };
  const fresh = () => open({ id: null, name: "", accounts: [], videos: [], words: "", any: false, replies: "Hi {name}, here it is: https://\nHere you go {name}: https://" });
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4"><p className="max-w-2xl text-muted">When someone comments a word, your reply goes up under their comment within a few minutes. YouTube has no private messages, so everyone can see it.</p><button type="button" className="btn btn-main" onClick={fresh}>Create auto reply</button></div>
      <div className="mb-3 empty:hidden"><Note note={note} /></div>
      {rules.length === 0 ? <p className="panel px-6 py-10 text-center text-muted">No auto replies yet.</p> : <ul className="panel">{rules.map((r) => (
        <li key={r.id} className="flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-line px-5 py-4 first:border-t-0">
          <div className="min-w-0 flex-1 basis-64"><p className="truncate font-semibold">{r.name}</p><p className="truncate text-sm text-muted">{r.words.length ? r.words.join(", ") : "Any comment"} · {r.videos.length === 0 ? "All videos" : r.videos.length === 1 ? titles.get(r.videos[0]!) ?? "1 video" : `${r.videos.length} videos`}</p><p className="text-sm text-low">{whole(r.runs)} sent{r.waiting > 0 && `, ${r.waiting} waiting`}{r.failed > 0 && <span className="text-warn">, {r.failed} not sent</span>}</p></div>
          <button type="button" role="switch" aria-checked={r.active} aria-label={`${r.name}: on or off`} disabled={busy} onClick={() => act(`${API}/rules`, { id: r.id, active: !r.active }, "PATCH")} className="flex items-center gap-2 py-2 text-sm"><span className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${r.active ? "bg-signal" : "bg-edge"}`}><span className={`absolute left-0.5 top-0.5 size-4 rounded-full transition-transform ${r.active ? "translate-x-4 bg-canvas" : "bg-muted"}`} /></span>{r.active ? "On" : "Off"}</button>
          <div className="flex gap-2"><button type="button" className="btn btn-small" onClick={() => open({ ...r, words: r.words.join(", "), any: !r.words.length, replies: r.replies.join("\n") })}>Edit<span className="sr-only"> {r.name}</span></button><button type="button" className="btn btn-small text-muted" disabled={busy} onClick={() => { if (confirm(`Delete "${r.name}"?`)) void act(`${API}/rules`, { id: r.id }, "DELETE"); }}>Delete<span className="sr-only"> {r.name}</span></button></div>
        </li>
      ))}</ul>}
      <h2 className="mb-3 mt-10 text-lg">What went out</h2>
      <Table empty="Nobody has been answered yet." head={["When", "Person", "They wrote", "Reply", "Result"]} rows={sent.map((s) => ({ key: s.comment_id, cells: [<span key="w" className="whitespace-nowrap font-mono text-low">{minute(s.at)}</span>, s.person, <span key="b" className="line-clamp-2 max-w-56">{s.body}</span>, <span key="r" className="line-clamp-2 max-w-64">{s.reply || s.rule}</span>,
        s.status === "sent" ? <a key="s" className="link text-ok" href={`https://www.youtube.com/watch?v=${s.video_id}&lc=${s.comment_id}`} target="_blank" rel="noreferrer">Sent</a> : <span key="s" className={s.status === "failed" ? "text-warn" : "text-muted"}>{s.status === "failed" ? "Not sent" : "Waiting"}{s.problem && `. ${s.problem}`}</span>] }))} />
      <p className="mt-3 text-sm text-low">Up to 120 replies a day and 30 an hour. Google&apos;s free limit sets this, and a calm pace keeps YouTube from taking them for spam. This list goes back 30 days.</p>
      <Dialog ref={dialog} wide stay title={draft?.id ? "Edit auto reply" : "New auto reply"}>{draft && <RuleForm key={round} start={draft} channels={channels} videos={videos} onDone={() => dialog.current?.close()} />}</Dialog>
    </>
  );
}

function RuleForm({ start, channels, videos, onDone }: { start: RuleDraft; channels: Channel[]; videos: YtVideo[]; onDone: () => void }) {
  const { act, busy, note } = useAct(), [d, setD] = useState(start), [some, setSome] = useState(start.videos.length > 0);
  const set = (part: Partial<RuleDraft>) => setD((old) => ({ ...old, ...part }));
  const words = d.any ? [] : list(d.words), replies = d.replies.split("\n").map((r) => r.trim()).filter(Boolean);
  const problem = !d.any && !words.length ? "Write at least one word, or choose any comment." : some && !d.videos.length ? "Choose at least one video." : !replies.length ? "Write at least one reply." : replies.some((r) => /https:\/\/(\s|$)/.test(r)) ? "Finish the link in your reply." : "";
  const save = async (event: FormEvent) => { event.preventDefault(); if ((await act(`${API}/rules`, { id: d.id, name: d.name.trim() || (words.length ? words.slice(0, 3).join(", ") : "Any comment"), accounts: d.accounts, videos: some ? d.videos : [], words, replies })).ok) onDone(); };
  const toggle = (all: string[], id: string, on: boolean) => (on ? [...all, id] : all.filter((x) => x !== id));
  return (
    <form onSubmit={save} className="grid gap-6">
      <div><label><span className="label">When a comment has one of these words</span><input className="field" disabled={d.any} placeholder="link, notes, pdf" value={d.words} onChange={(e) => set({ words: e.target.value })} /></label><label className="mt-2 flex items-center gap-2 text-sm text-muted"><input type="checkbox" className="size-4 accent-signal" checked={d.any} onChange={(e) => set({ any: e.target.checked })} />Any comment</label></div>
      <fieldset><legend className="label">On</legend>
        <div className="flex flex-wrap gap-x-6 gap-y-2"><label className="flex items-center gap-2"><input type="radio" name="some" className="size-4 accent-signal" checked={!some} onChange={() => setSome(false)} />All videos</label><label className="flex items-center gap-2"><input type="radio" name="some" className="size-4 accent-signal" checked={some} onChange={() => setSome(true)} />Only some videos</label></div>
        {some && (videos.length ? <ul className="thin-scroll mt-3 grid max-h-64 gap-px overflow-y-auto border border-line bg-line">{videos.map((v) => <li key={v.id} className="bg-surface"><label className="flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-raised"><input type="checkbox" className="size-4 shrink-0 accent-signal" checked={d.videos.includes(v.id)} onChange={(e) => set({ videos: toggle(d.videos, v.id, e.target.checked) })} />
          {/* eslint-disable-next-line @next/next/no-img-element -- it comes from YouTube */}
          {v.picture && <img src={v.picture} alt="" className="aspect-video w-16 shrink-0 rounded object-cover" />}<span className="min-w-0 truncate">{v.title}</span></label></li>)}</ul> : <p className="mt-2 text-sm text-muted">Your videos couldn&apos;t be loaded yet. Close this and open it again in a moment.</p>)}
      </fieldset>
      {channels.length > 1 && <fieldset><legend className="label">Channels</legend><p className="mb-2 text-sm text-muted">None ticked means all of them.</p><div className="flex flex-wrap gap-x-6 gap-y-2">{channels.map((c) => <label key={c.id} className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-signal" checked={d.accounts.includes(c.id)} onChange={(e) => set({ accounts: toggle(d.accounts, c.id, e.target.checked) })} />{c.name}</label>)}</div></fieldset>}
      <label><span className="label">Your reply</span><textarea rows={5} className="field" value={d.replies} onChange={(e) => set({ replies: e.target.value })} /><span className="mt-1 block text-sm text-low">Put each version on its own line and one is picked each time. The same text over and over can be taken for spam. {"{name}"} becomes the person&apos;s name.</span></label>
      <label><span className="label">Name, only for you (optional)</span><input maxLength={100} className="field" value={d.name} onChange={(e) => set({ name: e.target.value })} /></label>
      <div className="flex flex-wrap items-center gap-4"><button className="btn btn-main" disabled={busy || Boolean(problem)}>{d.id ? "Save" : "Save and turn on"}</button><span className="text-sm text-muted">{problem}</span><Note note={note} /></div>
    </form>
  );
}

/* ---------- Videos ---------- */

function Videos({ rows, onAgain }: { rows: YtVideo[]; onAgain: () => void }) {
  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-4"><p className="text-muted">{rows.length === 50 ? "Your latest 50 videos" : `${rows.length} ${rows.length === 1 ? "video" : "videos"}`}</p><button type="button" className="btn" onClick={onAgain}>Refresh</button></div>
      {rows.length === 0 ? <p className="panel px-6 py-10 text-center text-muted">No videos yet.</p> : <ul className="panel">{rows.map((v) => (
        <li key={v.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-line px-5 py-4 first:border-t-0">
          {/* eslint-disable-next-line @next/next/no-img-element -- it comes from YouTube */}
          <span className="relative block aspect-video w-32 shrink-0 overflow-hidden rounded-md bg-raised">{v.picture && <img src={v.picture} alt="" loading="lazy" className="size-full object-cover" />}<span className="absolute bottom-1 right-1 rounded bg-canvas/90 px-1 font-mono text-xs">{v.length}</span></span>
          <div className="min-w-0 flex-1 basis-56"><a className="line-clamp-2 font-semibold hover:underline" href={watch(v.id)} target="_blank" rel="noreferrer">{v.title}</a><p className="mt-0.5 text-sm text-low">{v.publishAt ? `Goes public ${minute(v.publishAt)}` : `${minute(v.at)}, ${SHOW[v.privacy].toLowerCase()}`}</p></div>
          <dl className="flex gap-5 text-sm">{([["Views", v.views], ["Likes", v.likes], ["Comments", v.comments]] as const).map(([name, n]) => <div key={name}><dt className="text-low">{name}</dt><dd className="font-semibold tabular-nums">{whole(n)}</dd></div>)}</dl>
        </li>
      ))}</ul>}
    </>
  );
}

/* ---------- Uploading ---------- */

const sendThumbnail = async (channel: string, video: string, picture: File): Promise<string> => {
  const jpeg = await toJpeg(picture, false);
  const reply = await fetch(`${API}/thumbnail?id=${channel}&video=${video}`, { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: jpeg }).catch(() => null);
  return reply?.ok ? "" : ((await reply?.json().catch(() => null)) as { message?: string } | null)?.message ?? "The thumbnail couldn't be sent.";
};
type Form = { title: string; description: string; tags: string; privacy: Privacy; at: string; altered: boolean };
const EMPTY: Form = { title: "", description: "", tags: "", privacy: "public", at: "", altered: false };

function Upload({ channel, onDone }: { channel: Channel; onDone: () => void }) {
  const [f, setF] = useState(EMPTY), [file, setFile] = useState<File | null>(null), [picture, setPicture] = useState<File | null>(null), [notify, setNotify] = useState(true), [round, setRound] = useState(0);
  const [percent, setPercent] = useState<number | null>(null), [note, setNote] = useState<{ text: string; bad: boolean; id?: string } | null>(null), stop = useRef<AbortController>(null);
  const set = (part: Partial<Form>) => setF((old) => ({ ...old, ...part })), going = percent !== null;
  useEffect(() => { if (!going) return; const warn = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener("beforeunload", warn); return () => removeEventListener("beforeunload", warn); }, [going]);
  useEffect(() => () => stop.current?.abort(), []);
  async function start(event: FormEvent) {
    event.preventDefault();
    if (!file) return;
    setNote(null); setPercent(0);
    const control = (stop.current = new AbortController());
    const begun = await send<{ address: string }>(API, { act: "upload", id: channel.id, title: f.title, description: f.description, tags: list(f.tags), privacy: f.privacy, publishAt: f.at ? new Date(f.at).toISOString() : null, altered: f.altered, notify, size: file.size, type: file.type.startsWith("video/") ? file.type : "application/octet-stream" });
    const done = begun.ok ? await uploadToYoutube(begun.data.address, file, setPercent, control.signal) : begun;
    if (!done.ok) { setPercent(null); return setNote({ text: done.message, bad: true }); }
    const wrong = picture ? await sendThumbnail(channel.id, done.id, picture) : "";
    setPercent(null);
    setNote({ text: `${f.at ? `Uploaded. YouTube makes it public on ${minute(new Date(f.at))}.` : "Uploaded. YouTube needs a few minutes to get it ready."}${wrong && ` The thumbnail wasn't added: ${wrong}`}`, bad: Boolean(wrong), id: done.id });
    setF(EMPTY); setFile(null); setPicture(null); setRound(round + 1);
    onDone();
  }
  return (
    <form onSubmit={start} className="panel grid max-w-3xl gap-5 p-5">
      <p className="text-muted">The file goes straight from your browser to YouTube, so it can be any size. To post one short video to Instagram and YouTube together, use Social posts.</p>
      <fieldset disabled={going} className="grid gap-5">
        <label><span className="label">Video</span><input key={`v${round}`} required type="file" accept="video/*,.mkv" className="field text-sm" onChange={(e) => { const chosen = e.target.files?.[0] ?? null; setFile(chosen); if (chosen && !f.title) set({ title: chosen.name.replace(/\.\w+$/, "").replace(/[<>]/g, "").slice(0, 100) }); }} />{file && <span className="mt-1 block text-sm text-low">{fileSize(file.size)}</span>}</label>
        <label><span className="label">Title</span><input required maxLength={100} className="field" value={f.title} onChange={(e) => set({ title: e.target.value })} /></label>
        <label><span className="label">Description</span><textarea rows={7} maxLength={5000} className="field" value={f.description} onChange={(e) => set({ description: e.target.value })} /></label>
        <label><span className="label">Tags (optional)</span><input className="field" placeholder="ethical hacking, cyber security" value={f.tags} onChange={(e) => set({ tags: e.target.value })} /><span className="mt-1 block text-sm text-low">With a comma between them.</span></label>
        <label><span className="label">Thumbnail (optional)</span><input key={`t${round}`} type="file" accept="image/*" className="field text-sm" onChange={(e) => setPicture(e.target.files?.[0] ?? null)} /><span className="mt-1 block text-sm text-low">1280 by 720 looks best.</span></label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label><span className="label">Schedule (optional)</span><input type="datetime-local" className="field" value={f.at} onChange={(e) => set({ at: e.target.value })} /><span className="mt-1 block text-sm text-low">Your own local time. The video stays private until then, and YouTube makes it public.</span></label>
          {!f.at && <label><span className="label">Who can watch</span><select className="field" value={f.privacy} onChange={(e) => set({ privacy: e.target.value as Privacy })}>{Object.entries(SHOW).map(([id, text]) => <option key={id} value={id}>{text}</option>)}</select></label>}
        </div>
        <label className="flex items-start gap-2.5 text-sm"><input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-signal" checked={f.altered} onChange={(e) => set({ altered: e.target.checked })} /><span>It shows something that looks real but was made or changed with AI<span className="block text-low">YouTube asks you to say so, and adds a label.</span></span></label>
        <label className="flex items-center gap-2.5 text-sm"><input type="checkbox" className="size-4 accent-signal" checked={notify} onChange={(e) => setNotify(e.target.checked)} />Tell subscribers about it</label>
      </fieldset>
      {going ? <div><div role="progressbar" aria-label="Upload" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-raised"><div className="h-full bg-signal transition-[width]" style={{ width: `${percent}%` }} /></div><div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm"><span className="text-muted">{percent < 100 ? `${percent}% sent. Keep this page open.` : "Finishing…"}</span><button type="button" className="btn btn-small" onClick={() => stop.current?.abort()}>Stop</button></div></div>
        : <div className="flex flex-wrap items-center gap-4"><button className="btn btn-main" disabled={!file || !f.title.trim()}>{f.at ? "Upload and schedule" : "Upload"}</button></div>}
      {note && <div><Note note={note} />{note.id && <a className="link text-sm" href={watch(note.id)} target="_blank" rel="noreferrer">Open the video</a>}</div>}
    </form>
  );
}
