/* Admin: reading and writing email. */
"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { Folder, Letter, Mailbox, OpenLetter } from "@/lib/mailbox";
import { send } from "@/lib/send";
import { fileSize } from "@/lib/upload";

const when = (at: string) => { const d = new Date(at), today = new Date().toDateString() === d.toDateString(); return d.toLocaleString("en-GB", today ? { hour: "2-digit", minute: "2-digit" } : { day: "numeric", month: "short", ...(d.getFullYear() !== new Date().getFullYear() && { year: "numeric" }) }); };
type Writing = { to: string; subject: string; text: string; inReplyTo?: string; references?: string[] };

export function Inbox({ boxes }: { boxes: Mailbox[] }) {
  const [box, setBox] = useState(boxes[0]!.id);
  const [folder, setFolder] = useState("INBOX");
  const [folders, setFolders] = useState<Folder[]>([]);
  const [letters, setLetters] = useState<Letter[] | null>(null);
  const [open, setOpen] = useState<OpenLetter | null>(null);
  const [writing, setWriting] = useState<Writing | null>(null);
  const [note, setNote] = useState("");
  const turn = useRef(0), search = useRef("");
  const id = boxes.some((b) => b.id === box) ? box : boxes[0]!.id;

  const load = useCallback(async () => {
    const mine = ++turn.current;
    setLetters(null); setNote("");
    const reply = await send<{ folders: Folder[]; letters: Letter[] }>("/api/admin/inbox", { act: "list", id, folder, search: search.current });
    if (mine !== turn.current) return; // something newer was asked for meanwhile
    if (reply.ok) { setFolders(reply.data.folders); setLetters(reply.data.letters); } else { setLetters([]); setNote(reply.message); }
  }, [id, folder]);
  useEffect(() => { const timer = setTimeout(load); return () => clearTimeout(timer); }, [load]);

  async function read(letter: Letter) {
    const mine = ++turn.current;
    setWriting(null); setOpen(null); setNote("Opening…");
    const reply = await send<OpenLetter>("/api/admin/inbox", { act: "open", id, folder, uid: letter.uid });
    if (mine !== turn.current) return;
    setNote(reply.ok ? "" : reply.message);
    if (reply.ok) { setOpen(reply.data); setLetters((all) => all?.map((l) => (l.uid === letter.uid ? { ...l, seen: true } : l)) ?? null); }
  }
  async function mark(as: "unread" | "trash") {
    if (!open) return;
    const { uid } = open, reply = await send("/api/admin/inbox", { act: "mark", id, folder, uid, as });
    if (!reply.ok) return setNote(reply.message);
    setLetters((all) => (as === "trash" ? all?.filter((l) => l.uid !== uid) : all?.map((l) => (l.uid === uid ? { ...l, seen: false } : l))) ?? null);
    setOpen(null);
  }
  async function post(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!writing) return;
    setNote("Sending…");
    const reply = await send("/api/admin/inbox", { act: "send", id, ...writing });
    setNote(reply.ok ? `Sent to ${writing.to}.` : reply.message);
    if (reply.ok) setWriting(null);
  }
  const answer = (l: OpenLetter) => setWriting({ to: l.address, subject: /^re:/i.test(l.subject) ? l.subject : `Re: ${l.subject}`, text: `\n\n\nOn ${new Date(l.at).toLocaleString("en-GB")}, ${l.from} wrote:\n${l.text.trim().slice(0, 8000).split("\n").map((line) => `> ${line}`).join("\n")}`, inReplyTo: l.messageId || undefined, references: l.references.slice(-20) });
  const showing = Boolean(open || writing);

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        {boxes.length > 1 && <select aria-label="Mailbox" className="field w-auto max-w-full" value={id} onChange={(e) => { setBox(e.target.value); setFolder("INBOX"); setOpen(null); }}>{boxes.map((b) => <option key={b.id} value={b.id}>{b.address}</option>)}</select>}
        <select aria-label="Folder" className="field w-auto max-w-full" value={folder} onChange={(e) => { setFolder(e.target.value); setOpen(null); }}>{(folders.length ? folders : [{ path: folder, name: "Inbox" }]).map((f) => <option key={f.path} value={f.path}>{f.name}</option>)}</select>
        <form role="search" className="flex min-w-0 flex-1 basis-56 gap-2" onSubmit={(e) => { e.preventDefault(); setOpen(null); void load(); }}><input type="search" aria-label="Search mail" placeholder="Search" className="field min-w-0" onChange={(e) => { search.current = e.target.value.trim(); }} /><button className="btn">Search</button></form>
        <button type="button" className="btn btn-main" onClick={() => { setOpen(null); setWriting({ to: "", subject: "", text: "" }); }}>Write</button>
      </div>
      <p role="status" className="mb-3 text-sm text-muted">{note}</p>
      <div className="panel grid min-h-[30rem] lg:h-[calc(100dvh-16rem)] lg:grid-cols-[22rem_minmax(0,1fr)]">
        <div className={`thin-scroll min-w-0 overflow-y-auto border-line lg:border-r ${showing ? "max-lg:hidden" : ""}`}>
          {!letters ? <p className="p-5 text-muted">Getting your mail…</p> : letters.length === 0 ? <p className="p-5 text-muted">Nothing here.</p> : (
            <ul className="divide-y divide-line">{letters.map((l) => (
              <li key={l.uid}><button type="button" aria-current={open?.uid === l.uid ? "true" : undefined} onClick={() => read(l)} className="block w-full px-4 py-3 text-left hover:bg-raised aria-[current]:bg-raised">
                <span className="flex items-baseline justify-between gap-3"><span className={`min-w-0 truncate ${l.seen ? "text-muted" : "font-semibold"}`}>{!l.seen && <span className="mr-2 inline-block size-2 rounded-full bg-signal align-middle"><span className="sr-only">Unread: </span></span>}{l.from}</span><time className="shrink-0 font-mono text-xs text-low" dateTime={l.at}>{when(l.at)}</time></span>
                <span className={`block truncate text-sm ${l.seen ? "text-low" : ""}`}>{l.subject}</span></button></li>
            ))}</ul>
          )}
        </div>
        <div className={`thin-scroll min-w-0 overflow-y-auto ${showing ? "" : "max-lg:hidden"}`}>
          {showing && <button type="button" className="btn btn-small m-4 mb-0 lg:hidden" onClick={() => { setOpen(null); setWriting(null); }}>Back to the list</button>}
          {writing ? (
            <form onSubmit={post} className="grid gap-4 p-5">
              <label><span className="label">To</span><input type="email" required className="field" value={writing.to} onChange={(e) => setWriting({ ...writing, to: e.target.value })} /></label>
              <label><span className="label">Subject</span><input className="field" maxLength={300} value={writing.subject} onChange={(e) => setWriting({ ...writing, subject: e.target.value })} /></label>
              <label><span className="label">Message</span><textarea rows={14} required className="field" value={writing.text} autoFocus onFocus={(e) => e.target.setSelectionRange(0, 0)} onChange={(e) => setWriting({ ...writing, text: e.target.value })} /></label>
              <div className="flex gap-3"><button className="btn btn-main">Send</button><button type="button" className="btn" onClick={() => setWriting(null)}>Cancel</button></div>
            </form>
          ) : open ? <Opened key={open.uid} letter={open} file={(n) => `/api/admin/inbox/file?${new URLSearchParams({ id, folder, uid: String(open.uid), n: String(n) })}`} onAnswer={() => answer(open)} onMark={mark} /> : <p className="grid h-full place-items-center p-5 text-low">Choose a message to read it.</p>}
        </div>
      </div>
    </section>
  );
}

function Opened({ letter: l, file, onAnswer, onMark }: { letter: OpenLetter; file: (n: number) => string; onAnswer: () => void; onMark: (as: "unread" | "trash") => void }) {
  const [pictures, setPictures] = useState(false);
  const remote = /<img[^>]+src\s*=\s*["']?https?:/i.test(l.html) || /url\(["']?https?:/i.test(l.html);
  // The letter is shown in a sealed frame: no scripts, no forms, and no pictures from outside until asked, because those tell the sender you opened it.
  const page = `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:${pictures ? " https:" : ""}"><meta name="referrer" content="no-referrer"><base target="_blank"><style>body{margin:16px;font:15px/1.55 system-ui,sans-serif;color:#111;background:#fff;overflow-wrap:anywhere}img{max-width:100%;height:auto}table{max-width:100%}</style>${l.html}`;
  return (
    <article className="flex min-h-full flex-col p-5">
      <h2 className="text-xl">{l.subject}</h2>
      <p className="mt-2 text-sm"><strong>{l.from}</strong> <span className="break-all text-muted">{l.address}</span></p>
      <p className="text-sm text-low">To {l.to || "you"}, {new Date(l.at).toLocaleString("en-GB")}</p>
      <div className="my-4 flex flex-wrap gap-3"><button type="button" className="btn btn-small btn-main" onClick={onAnswer}>Reply</button><button type="button" className="btn btn-small" onClick={() => onMark("unread")}>Mark as unread</button><button type="button" className="btn btn-small text-muted" onClick={() => onMark("trash")}>Move to bin</button>{remote && !pictures && <button type="button" className="btn btn-small" onClick={() => setPictures(true)}>Show pictures</button>}</div>
      {l.files.length > 0 && <ul className="mb-4 flex flex-wrap gap-2">{l.files.map((f, n) => <li key={n}><a className="btn btn-small" href={file(n)} download>{f.name} <span className="text-low">{fileSize(f.size)}</span></a></li>)}</ul>}
      {l.cut && <p role="status" className="mb-4 text-sm text-warn">This email is bigger than 12 MB, so some of it is missing here. Open it with your mail provider to get every file.</p>}
      {l.html ? <iframe title="Message" sandbox="allow-popups allow-popups-to-escape-sandbox" srcDoc={page} className="min-h-96 w-full flex-1 rounded-md bg-white" /> : <p className="whitespace-pre-wrap break-words">{l.text || "This message is empty."}</p>}
    </article>
  );
}
