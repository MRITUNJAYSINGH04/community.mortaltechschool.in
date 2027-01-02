/* Admin: writes and schedules posts. */
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import type { Account, Platform, Post } from "@/lib/social";
import { INSTAGRAM_MOST, problemsFor, TOO_BIG } from "@/lib/social-rules";
import { shrinkVideo } from "@/lib/shrink-video";
import { toJpeg } from "@/lib/social-picture";
import { addFromDrive, forgetFile, measure, uploadFile } from "@/lib/upload";
import { send } from "@/lib/send";
import { Note } from "./note";
import { Face, PlatformIcon } from "./platform";
import { PostMediaTile, type PostFile } from "./post-media";
import { useAct } from "./use-act";

type Mine = Pick<Account, "id" | "platform" | "name" | "handle" | "avatar" | "problem">;
type Row = Omit<Post, "run_at" | "created_at"> & { run_at: string | null; created_at: string };
type Draft = { id: string | null; title: string; caption: string; link: string; privacy: Post["privacy"]; media: PostFile[]; accounts: string[]; at: string };
const NAMES: Record<Platform, string> = { instagram: "Instagram", facebook: "Facebook", youtube: "YouTube", linkedin: "LinkedIn" };
const EMPTY: Draft = { id: null, title: "", caption: "", link: "", privacy: "public", media: [], accounts: [], at: "" };
const local = (iso: string) => { const d = new Date(iso); return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16); };
const show = (iso: string) => new Date(iso).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function SocialPosts({ accounts, posts }: { accounts: Mine[]; posts: Row[] }) {
  const router = useRouter(), { act, busy, note, setNote } = useAct();
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [looking, setLooking] = useState(false);
  const given = useRef(new Map<string, File>()), going = useRef(new Map<string, AbortController>()), queue = useRef(Promise.resolve());
  const [fit, setFit] = useState(true), [small, setSmall] = useState(true), [drive, setDrive] = useState("");
  const moved = draft.media.find((m) => m.state && m.state !== "Waiting") ?? draft.media.find((m) => m.state), uploading = Boolean(moved), unready = draft.media.some((m) => m.state || m.failed);
  useEffect(() => { if (!uploading) return; const warn = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener("beforeunload", warn); return () => removeEventListener("beforeunload", warn); }, [uploading]);
  const top = useRef<HTMLFormElement>(null);
  const set = (part: Partial<Draft>) => setDraft((d) => ({ ...d, ...part }));
  const platforms = (Object.keys(NAMES) as Platform[]).filter((p) => accounts.some((a) => a.platform === p));
  const chosen = accounts.filter((a) => draft.accounts.includes(a.id)), to = platforms.filter((p) => chosen.some((a) => a.platform === p));
  const problems = to.flatMap((p) => problemsFor(p, draft));
  const moving = posts.some((p) => p.status === "queued" && p.targets.some((t) => t.status === "working" || (t.status === "waiting" && (!p.run_at || new Date(p.run_at) <= new Date()))));
  useEffect(() => { if (!moving) return; const timer = setInterval(() => router.refresh(), 6000); return () => clearInterval(timer); }, [moving, router]);

  const change = (id: string, part: Partial<PostFile>) => setDraft((d) => ({ ...d, media: d.media.map((m) => (m.id === id ? { ...m, ...part } : m)) }));
  /** Shows the files at once. They upload one after another while the rest of the post is written. */
  function add(event: ChangeEvent<HTMLInputElement>) {
    const files = [...(event.target.files ?? [])].map((file) => ({ id: `new-${crypto.randomUUID()}`, file }));
    event.target.value = "";
    setNote(null);
    setDraft((d) => ({ ...d, media: [...d.media, ...files.map(({ id, file }): PostFile => ({ id, local: id, name: file.name, type: file.type, size: shrinks(file) ? INSTAGRAM_MOST : file.size, width: null, height: null, seconds: null, preview: URL.createObjectURL(file), state: "Waiting" }))] }));
    for (const { id, file } of files) { given.current.set(id, file); start(id); }
  }
  const shrinks = (file: File) => small && file.type.startsWith("video/") && file.size > INSTAGRAM_MOST;
  function start(id: string) {
    const file = given.current.get(id)!, control = new AbortController(), lighter = shrinks(file);
    going.current.set(id, control);
    change(id, { state: "Waiting", percent: 0, failed: undefined });
    queue.current = queue.current.then(async () => {
      if (control.signal.aborted) return;
      change(id, await measure(file));
      const failed = (message: string) => { if (!control.signal.aborted) change(id, { failed: message, state: undefined }); };
      let ready = file;
      if (file.type.startsWith("image/")) { ready = await toJpeg(file, fit); change(id, { preview: URL.createObjectURL(ready) }); }
      else if (lighter) {
        const made = await shrinkVideo(file, INSTAGRAM_MOST, (percent) => change(id, { state: "Making it fit Instagram", percent }), control.signal);
        if (!made.ok) return failed(`${made.message} Or untick "Make bigger videos fit Instagram" and try again.`);
        ready = made.file;
      }
      change(id, { state: "Uploading", percent: 0 });
      const reply = await uploadFile(ready, "social", (percent) => change(id, percent < 100 ? { percent } : { state: "Nearly done", percent }), control.signal);
      if (!reply.ok) return failed(reply.message);
      if (control.signal.aborted) return void forgetFile(reply.file.id);
      given.current.delete(id);
      change(id, { ...reply.file, state: undefined, percent: undefined });
    }).catch((error: Error) => { console.error(error); change(id, { failed: "Something went wrong. Try again.", state: undefined }); });
  }
  function remove(m: PostFile) {
    going.current.get(m.id)?.abort();
    given.current.delete(m.id);
    if (m.preview?.startsWith("blob:")) URL.revokeObjectURL(m.preview);
    setDraft((d) => ({ ...d, media: d.media.filter((x) => x.id !== m.id) }));
    if (!m.id.startsWith("new-")) void forgetFile(m.id);
  }
  async function addDrive() {
    if (!drive.trim() || looking) return;
    setNote(null); setLooking(true);
    const reply = await addFromDrive(drive.trim());
    setLooking(false);
    if (!reply.ok) return setNote({ text: reply.message, bad: true });
    setDraft((d) => ({ ...d, media: [...d.media, { ...reply.file, preview: reply.look }] })); setDrive("");
  }
  async function save(asDraft: boolean) {
    const reply = await act("/api/admin/social/posts", { id: draft.id, title: draft.title, caption: draft.caption, link: draft.link, privacy: draft.privacy, media: draft.media.map((m) => m.id), accounts: draft.accounts, runAt: draft.at ? new Date(draft.at).toISOString() : null, draft: asDraft }, "POST",
      asDraft ? "Draft saved." : draft.at ? `Scheduled for ${show(new Date(draft.at).toISOString())}.` : "Posting now. You can leave this page.");
    if (reply.ok) { draft.media.forEach((m) => m.preview?.startsWith("blob:") && URL.revokeObjectURL(m.preview)); setDraft(EMPTY); }
  }
  const submit = (event: FormEvent) => { event.preventDefault(); void save(false); };
  const edit = (p: Row, copy = false) => { for (const m of p.media.filter((x) => !x.gone)) void send<{ look: string }>(`/api/admin/uploads?id=${m.id}`, undefined, "GET").then((reply) => { if (reply.ok) change(m.id, { preview: reply.data.look }); });
    setDraft({ id: copy ? null : p.id, title: p.title, caption: p.caption, link: p.link, privacy: p.privacy, media: p.media.filter((m) => !m.gone), accounts: p.targets.map((t) => t.account), at: !copy && p.run_at ? local(p.run_at) : "" }); top.current?.scrollIntoView(); };
  const tick = (ids: string[], on: boolean) => set({ accounts: on ? [...new Set([...draft.accounts, ...ids])] : draft.accounts.filter((id) => !ids.includes(id)) });
  const able = accounts.filter((a) => !a.problem).map((a) => a.id);

  const coming = posts.filter((p) => p.status === "queued" && p.targets.some((t) => t.status === "waiting" || t.status === "working")).sort((a, b) => (a.run_at ?? a.created_at).localeCompare(b.run_at ?? b.created_at));
  const drafts = posts.filter((p) => p.status === "draft"), done = posts.filter((p) => p.status === "queued" && !coming.includes(p));
  const list = (title: string, rows: Row[]) => rows.length > 0 && <section className="mt-10"><h2 className="mb-4 text-[1.4rem]">{title}</h2><ul className="grid gap-3">{rows.map((p) => <PostRow key={p.id} post={p} busy={busy} onEdit={() => edit(p)} onCopy={() => edit(p, true)} onDelete={() => confirm("Delete this from the list? Anything already posted stays online.") && act("/api/admin/social/posts", { id: p.id }, "DELETE")} onRetry={(target) => act("/api/admin/social/posts", { target }, "PATCH")} />)}</ul></section>;

  return (
    <>
      <form ref={top} onSubmit={submit} className="panel grid scroll-mt-32 items-start gap-x-8 gap-y-6 p-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="grid min-w-0 gap-5">
          <div>
            <span className="label">Pictures or video</span>
            {draft.media.length > 0 && <ul className={`mb-4 grid items-start gap-3 ${draft.media.length === 1 ? "max-w-sm" : "sm:grid-cols-2 xl:grid-cols-3"}`}>{draft.media.map((m) => <PostMediaTile key={m.local ?? m.id} file={m} onRemove={() => remove(m)} onRetry={() => start(m.id)} />)}</ul>}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2"><label className="btn focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-signal">{draft.media.length ? "Add more" : "Upload"}<input type="file" multiple accept="image/*,video/mp4,video/quicktime" className="sr-only" onChange={add} /></label>
              <label className="flex items-center gap-2 text-sm text-muted"><input type="checkbox" className="size-4 accent-signal" checked={fit} onChange={(e) => setFit(e.target.checked)} />Trim pictures to fit Instagram</label>
              <label className="flex items-center gap-2 text-sm text-muted"><input type="checkbox" className="size-4 accent-signal" checked={small} onChange={(e) => setSmall(e.target.checked)} />Make bigger videos fit Instagram (300 MB)</label></div>
            <p className="mt-2 text-sm text-muted">{uploading ? "Keep this page open until the upload is done. You can write the caption meanwhile." : "From your computer or phone. MP4 or MOV, up to 500 MB."}</p>
            <div className="mt-4"><label className="label" htmlFor="from-drive">Or paste a Google Drive link</label>
              <div className="flex flex-wrap gap-2"><input id="from-drive" type="url" maxLength={1000} placeholder="https://drive.google.com/file/d/…" className="field min-w-0 flex-1 basis-56" value={drive} onChange={(e) => setDrive(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void addDrive(); } }} /><button type="button" className="btn" disabled={!drive.trim() || looking} onClick={addDrive}>{looking ? "Looking…" : "Add"}</button></div>
              <span className="mt-1 block text-sm text-low">In Google Drive press Share, and choose Anyone with the link. Keep the file there until the post is out.</span></div>
          </div>
          <label><span className="label">Caption</span><textarea rows={7} maxLength={5000} className="field" value={draft.caption} onChange={(e) => set({ caption: e.target.value })} /><span className="mt-1 block text-right font-mono text-xs text-low">{draft.caption.length}</span></label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label><span className="label">Link (optional)</span><input type="url" maxLength={1000} placeholder="https://" className="field" value={draft.link} onChange={(e) => set({ link: e.target.value })} /><span className="mt-1 block text-sm text-low">Added to Facebook, LinkedIn and YouTube. Instagram captions can&apos;t hold links.</span></label>
            {(to.includes("youtube") || draft.title) && <label><span className="label">YouTube title</span><input maxLength={100} className="field" value={draft.title} onChange={(e) => set({ title: e.target.value })} /></label>}
            {to.includes("youtube") && <label><span className="label">Who can watch on YouTube</span><select className="field" value={draft.privacy} onChange={(e) => set({ privacy: e.target.value as Draft["privacy"] })}><option value="public">Everyone</option><option value="unlisted">People with the link</option><option value="private">Only me</option></select></label>}
          </div>
        </div>
        <div className="grid min-w-0 gap-5">
          <fieldset className="min-w-0">
            <legend className="label">Post to</legend>
            {accounts.length === 0 ? <p className="text-sm text-muted">Connect an account first.</p> : (
              <>
                <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-sm"><button type="button" className="link" onClick={() => tick(able, true)}>All {able.length}</button>{platforms.length > 1 && platforms.map((p) => <button key={p} type="button" className="link" onClick={() => tick(accounts.filter((a) => a.platform === p && !a.problem).map((a) => a.id), true)}>All {NAMES[p]}</button>)}{draft.accounts.length > 0 && <button type="button" className="link text-muted" onClick={() => set({ accounts: [] })}>None</button>}</div>
                <ul className="thin-scroll grid max-h-80 gap-px overflow-y-auto border border-line bg-line">{accounts.map((a) => (
                  <li key={a.id} className="bg-surface"><label className={`flex items-center gap-3 px-3 py-2.5 ${a.problem ? "opacity-60" : "cursor-pointer hover:bg-raised"}`}><input type="checkbox" className="size-4 shrink-0 accent-signal" disabled={Boolean(a.problem)} checked={draft.accounts.includes(a.id)} onChange={(e) => tick([a.id], e.target.checked)} /><Face {...a} /><span className="min-w-0"><span className="block truncate font-medium">{a.name}</span><span className="block truncate text-sm text-low">{a.problem ? "Connect it again" : a.handle ? `@${a.handle.replace(/^@/, "")}` : NAMES[a.platform]}</span></span></label></li>
                ))}</ul>
              </>
            )}
          </fieldset>
          <label><span className="label">When</span><input type="datetime-local" className="field" value={draft.at} onChange={(e) => set({ at: e.target.value })} /><span className="mt-1 block text-sm text-low">Leave it empty to post now. This is your own local time.</span></label>
          {problems.length > 0 && <ul className="grid gap-1.5 border-l-2 border-warn pl-3 text-sm">{problems.map((p) => <li key={p}>{p}{p === TOO_BIG && " Upload the file here with \"Make bigger videos fit Instagram\" ticked, or untick Instagram."}</li>)}</ul>}
          <div className="flex flex-wrap gap-3"><button className="btn btn-main" disabled={busy || unready || !chosen.length || problems.length > 0}>{moved ? `Uploading${moved.percent ? ` ${moved.percent}%` : ""}…` : <>{draft.at ? "Schedule" : "Post now"}{chosen.length > 1 && ` to ${chosen.length}`}</>}</button><button type="button" className="btn" disabled={busy || unready} onClick={() => save(true)}>Save draft</button>{draft.id && <button type="button" className="btn" onClick={() => setDraft(EMPTY)}>Stop editing</button>}</div>
          <Note note={note} />
        </div>
      </form>
      {list("Coming up", coming)}
      {list("Drafts", drafts)}
      {list("Posted", done)}
      {posts.length === 0 && accounts.length > 0 && <p className="mt-10 text-muted">Nothing posted from here yet.</p>}
    </>
  );
}

function PostRow({ post: p, busy, onEdit, onCopy, onDelete, onRetry }: { post: Row; busy: boolean; onEdit: () => void; onCopy: () => void; onDelete: () => void; onRetry: (target: string) => void }) {
  const fresh = p.targets.every((t) => t.status === "waiting");
  return (
    <li className="panel p-4 sm:p-5">
      <div className="flex flex-wrap items-start gap-x-6 gap-y-3">
        <div className="min-w-0 flex-1 basis-64"><p className="line-clamp-2 whitespace-pre-line">{p.title || p.caption || <span className="text-low">No words</span>}</p><p className="mt-1 text-sm text-low">{p.run_at ? show(p.run_at) : show(p.created_at)}{p.media.length > 0 && `, ${p.media.length} ${p.media.length === 1 ? "file" : "files"}`}</p></div>
        <div className="flex flex-wrap gap-2">{(p.status === "draft" || fresh) && <button type="button" className="btn btn-small" disabled={busy} onClick={onEdit}>Edit</button>}<button type="button" className="btn btn-small" disabled={busy} onClick={onCopy}>Use again</button><button type="button" className="btn btn-small text-muted" disabled={busy} onClick={onDelete}>Delete</button></div>
      </div>
      {p.targets.length > 0 && <ul className="mt-4 grid gap-2 border-t border-line pt-4 text-sm">{p.targets.map((t) => (
        <li key={t.id} className="flex flex-wrap items-center gap-x-3 gap-y-1"><PlatformIcon platform={t.platform} className="size-4 text-muted" /><span className="font-medium">{t.name}</span>
          <span className={{ waiting: "text-muted", working: "text-ai", posted: "text-ok", failed: "text-warn" }[t.status]}>{{ waiting: p.status === "draft" ? "Draft" : "Waiting", working: "Posting", posted: "Posted", failed: "Not posted" }[t.status]}</span>
          {t.link && <Link href={t.link} target="_blank" rel="noreferrer" className="link">Open it</Link>}{t.problem && <span className="min-w-0 basis-full text-muted sm:basis-auto">{t.problem}</span>}
          {t.status === "failed" && <button type="button" className="link" disabled={busy} onClick={() => onRetry(t.id)}>Try again</button>}</li>
      ))}</ul>}
    </li>
  );
}
