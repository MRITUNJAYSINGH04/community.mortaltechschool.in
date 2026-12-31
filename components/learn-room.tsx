"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { send } from "@/lib/send";
import type { LearnPage } from "@/lib/store";
import { clock } from "@/lib/time";
import { Notes } from "./notes";
import { Player } from "./player";
import { Cover, Icon, Progress, Tick } from "./ui";

type File = { id: string; title: string };
const TABS = ["Overview", "Downloads", "Notes"] as const;

export function LearnRoom({ page }: { page: LearnPage }) {
  const lessons = useMemo(() => page.modules.flatMap((m, i) => m.lessons.map((l) => ({ ...l, module: `Module ${i + 1}: ${m.title}` }))), [page]);
  const playable = lessons.filter((l) => l.ready);
  const [done, setDone] = useState(() => new Set(lessons.filter((l) => l.done).map((l) => l.id)));
  const [notes, setNotes] = useState(() => new Map(lessons.map((l) => [l.id, l.note])));
  const [currentId, setCurrentId] = useState((playable.find((l) => !l.done) ?? playable[0])?.id);
  const [autoplay, setAutoplay] = useState(false);
  const [listOpen, setListOpen] = useState(true);
  const [error, setError] = useState("");
  const [certificate, setCertificate] = useState(page.certificate);
  const list = useRef<HTMLElement>(null);

  const current = playable.find((l) => l.id === currentId);
  const at = current ? playable.indexOf(current) : -1;
  const [previous, next] = [playable[at - 1], playable[at + 1]];
  const finished = page.kind === "course" && lessons.length > 0 && lessons.every((l) => done.has(l.id));
  const percent = lessons.length ? Math.floor((done.size / lessons.length) * 100) : 0;

  // Keep the current lesson in view in the list, without moving the page itself.
  useEffect(() => {
    const item = list.current?.querySelector<HTMLElement>("[aria-current=true]");
    if (item && list.current!.scrollHeight > list.current!.clientHeight) list.current!.scrollTo({ top: item.offsetTop - 160 });
  }, [currentId, listOpen]);

  function open(id: string) {
    setCurrentId(id);
    setAutoplay(true);
    scrollTo({ top: 0, behavior: "smooth" });
  }

  async function mark(id: string, isDone: boolean) {
    const update = (value: boolean) => setDone((set) => { const copy = new Set(set); if (value) copy.add(id); else copy.delete(id); return copy; });
    update(isDone);
    const reply = await send("/api/progress", { lessonId: id, done: isDone });
    setError(reply.ok ? "" : reply.message);
    if (!reply.ok) update(!isDone);
  }

  const claim = (finished || certificate) && <Claim productId={page.id} certificate={certificate} onIssued={setCertificate} />;

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-line bg-surface">
        <div className="flex h-16 items-center gap-4 px-5 sm:px-6">
          <Link href="/my-courses" className="btn btn-small shrink-0">My learning</Link>
          <p className="min-w-0 truncate font-display font-bold max-sm:sr-only">{page.title}</p>
          {playable.length > 0 && (
            <>
              <p className="ml-auto whitespace-nowrap font-mono text-sm text-muted">{percent}% complete</p>
              <button type="button" className="btn btn-small max-lg:hidden" aria-expanded={listOpen} aria-controls="lessons" aria-label="Lesson list" title={listOpen ? "Hide the lesson list" : "Show the lesson list"} onClick={() => setListOpen(!listOpen)}><Icon name="list" className="size-[18px]" /></button>
            </>
          )}
        </div>
      </header>

      {!current ? (
        <main className="wrap max-w-4xl py-10">
          <Cover slug={page.slug} kind={page.kind} track={page.track} thumbnail={page.thumbnail} className="max-h-72 rounded-xl border border-line object-cover" />
          <h1 className="h1 mb-6 mt-8">{page.title}</h1>
          {claim}
          {page.files.length > 0 ? <Files files={page.files} /> : <p className="text-muted">Nothing has been added here yet. We&apos;ll email you if that changes.</p>}
        </main>
      ) : (
        <div className={`grid ${listOpen ? "lg:grid-cols-[minmax(0,1fr)_24.5rem]" : ""}`}>
          <main className="mx-auto w-full min-w-0 max-w-[70rem] pb-14 lg:px-8 lg:pt-6">
            <div className="max-lg:[&>div]:rounded-none max-lg:[&>div]:border-x-0">
              <Player key={current.id} lessonId={current.id} title={current.title} cover={page} autoplay={autoplay} onEnded={() => done.has(current.id) || void mark(current.id, true)} />
            </div>
            <div className="px-5 sm:px-6 lg:px-0">
              <div className="mb-5 mt-6 flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
                <div className="min-w-0 flex-1 basis-80"><p className="text-sm text-low">{current.module}</p><h1 className="mt-1 text-[1.4rem] sm:text-[1.7rem]">{current.title}</h1></div>
                <div className="flex gap-3">
                  <button type="button" className="btn" disabled={!previous} onClick={() => previous && open(previous.id)}>Previous</button>
                  {done.has(current.id) && !next ? <button type="button" className="btn" disabled>Completed</button> : (
                    <button type="button" className="btn btn-main" onClick={() => { if (!done.has(current.id)) void mark(current.id, true); if (next) open(next.id); }}>
                      {done.has(current.id) ? "Next lesson" : next ? "Complete and continue" : "Mark as complete"}
                    </button>
                  )}
                </div>
              </div>
              {error && <p role="alert" className="mb-4 text-warn">{error}</p>}
              {claim}
              <LessonTabs key={current.id} count={current.files.length + page.files.length}
                overview={<>{current.summary ? <p className="max-w-3xl whitespace-pre-line text-muted">{current.summary}</p> : <p className="text-muted">{next ? <>Up next: <button type="button" className="link text-ink" onClick={() => open(next.id)}>{next.title}</button></> : "This is the last lesson."}</p>}</>}
                downloads={current.files.length + page.files.length === 0 ? <p className="text-muted">There are no downloads for this lesson.</p> : <>
                  {current.files.length > 0 && <Files files={current.files} />}
                  {page.files.length > 0 && <Files title="For the whole course" files={page.files} />}
                </>}
                notes={<Notes lessonId={current.id} initial={notes.get(current.id) ?? ""} onChange={(body) => setNotes((map) => new Map(map).set(current.id, body))} />} />
            </div>
          </main>

          <aside id="lessons" ref={list} aria-label="Course content" className={`thin-scroll border-line bg-surface max-lg:border-t lg:sticky lg:top-16 lg:h-[calc(100dvh-4rem)] lg:overflow-y-auto lg:border-l ${listOpen ? "" : "lg:hidden"}`}>
            <div className="border-b border-line p-5">
              <div className="mb-2.5 flex items-baseline justify-between gap-4"><h2 className="text-base">Course content</h2><p className="text-sm text-low">{done.size} of {lessons.length}</p></div>
              <Progress done={done.size} total={lessons.length} label="Lessons completed" />
            </div>
            {page.modules.map((module, i) => (
              <details key={i} open={module.lessons.some((l) => l.id === currentId)} className="border-b border-line">
                <summary className="flex items-center gap-3 px-5 py-4 hover:bg-raised">
                  <span className="min-w-0 flex-1"><span className="block font-mono text-xs text-low">Module {i + 1}</span><span className="block font-display text-[0.95rem] font-bold leading-snug">{module.title}</span></span>
                  <span className="font-mono text-xs text-low">{module.lessons.filter((l) => done.has(l.id)).length}/{module.lessons.length}</span>
                  <Icon name="chevron" className="chevron size-[18px]" />
                </summary>
                <ol className="pb-2">
                  {module.lessons.map((lesson) => (
                    <li key={lesson.id} className={`flex items-start border-l-[3px] text-[0.92rem] leading-snug ${lesson.id === currentId ? "border-signal bg-raised text-ink" : "border-transparent text-muted"} ${lesson.ready ? "hover:bg-raised hover:text-ink" : ""}`}>
                      <button type="button" disabled={!lesson.ready} aria-pressed={done.has(lesson.id)} aria-label={`Done: ${lesson.title}`} onClick={() => mark(lesson.id, !done.has(lesson.id))} className="py-3 pl-4 pr-3"><Tick on={done.has(lesson.id)} /></button>
                      <button type="button" disabled={!lesson.ready} aria-current={lesson.id === currentId || undefined} onClick={() => open(lesson.id)} className="flex min-w-0 flex-1 items-start justify-between gap-3 py-3 pr-5 text-left">
                        <span>{lesson.title}{!lesson.ready && <span className="block text-xs text-low">Coming soon</span>}</span>
                        {lesson.seconds && <span className="pt-0.5 font-mono text-xs tabular-nums text-low">{clock(lesson.seconds)}</span>}
                      </button>
                    </li>
                  ))}
                </ol>
              </details>
            ))}
          </aside>
        </div>
      )}
    </>
  );
}

function LessonTabs({ count, overview, downloads, notes }: { count: number; overview: ReactNode; downloads: ReactNode; notes: ReactNode }) {
  const [tab, setTab] = useState(0);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const panels = [overview, downloads, notes];
  function onKey(event: KeyboardEvent) {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    const to = (tab + step + TABS.length) % TABS.length;
    setTab(to);
    buttons.current[to]?.focus();
  }
  return (
    <>
      <div role="tablist" aria-label="Lesson" className="tabs" onKeyDown={onKey}>
        {TABS.map((name, i) => (
          <button key={name} ref={(el) => { buttons.current[i] = el; }} type="button" role="tab" id={`tab-${i}`} aria-selected={i === tab} aria-controls={`panel-${i}`} tabIndex={i === tab ? 0 : -1} className="tab" onClick={() => setTab(i)}>
            {name}{name === "Downloads" && count > 0 && <span className="ml-2 font-mono text-xs text-low">{count}</span>}
          </button>
        ))}
      </div>
      {panels.map((panel, i) => <div key={i} role="tabpanel" id={`panel-${i}`} aria-labelledby={`tab-${i}`} hidden={i !== tab} className="pt-6">{panel}</div>)}
    </>
  );
}

function Files({ title, files }: { title?: string; files: File[] }) {
  return (
    <section className="[&+section]:mt-7">
      {title && <h3 className="mb-3 text-base">{title}</h3>}
      <ul className="panel divide-y divide-line">{files.map((f) => (
        <li key={f.id} className="flex items-center gap-4 px-4 py-3 sm:px-5">
          <Icon name="file" className="size-5 text-low" /><span className="min-w-0 flex-1 break-words">{f.title}</span>
          <a className="btn btn-small" href={`/api/resources/${f.id}`}>Download<span className="sr-only"> {f.title}</span></a>
        </li>
      ))}</ul>
    </section>
  );
}

function Claim({ productId, certificate, onIssued }: { productId: string; certificate: string | null; onIssued: (id: string) => void }) {
  const [error, setError] = useState("");
  async function claim(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reply = await send<{ id: string }>("/api/certificates", { productId, name: new FormData(event.currentTarget).get("name") });
    if (reply.ok) onIssued(reply.data.id);
    else setError(reply.message);
  }
  return (
    <section className="panel mb-6 border-ok/40 p-6">
      <h2 className="text-lg">{certificate ? "Your certificate is ready" : "You've finished the course"}</h2>
      {certificate ? (
        <p className="mt-2">Anyone can check it at <Link className="link font-mono" href={`/verify/${certificate}`}>/verify/{certificate}</Link>.</p>
      ) : (
        <form onSubmit={claim} className="mt-3 flex flex-wrap items-end gap-3">
          <label className="min-w-0 flex-1 basis-60"><span className="label">Name on the certificate</span><input name="name" required minLength={2} maxLength={80} autoComplete="name" className="field" /></label>
          <button className="btn btn-main">Get my certificate</button>
          <p className="w-full text-sm text-muted">{error ? <span role="alert" className="text-warn">{error}</span> : "Check the spelling: it can't be changed later. Anyone with the certificate link can see this name."}</p>
        </form>
      )}
    </section>
  );
}
