/* The class room: player, notes, files, lesson list and progress. */
"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { send } from "@/lib/send";
import { LESSON_NAMES, lessonsToPass, parts, percentDone, plural } from "@/lib/catalog";
import { toolsIn } from "@/lib/tools";
import type { IssuedCertificate, LearnFile, LearnLesson, LearnPage } from "@/lib/store";
import { glide } from "@/lib/glide";
import { clock } from "@/lib/time";
import { Claim } from "./claim";
import { LiveClasses } from "./live-classes";
import { ToolList } from "./tool-list";
import { Notes } from "./notes";
import { Markdown } from "./markdown";
import { Player, type PlayerHandle } from "./player";
import { Avatar, Cover, Icon, Progress, Status, Tick } from "./ui";
import type { SiteContent } from "@/lib/site-content";

const TABS = ["Overview", "Files and links", "Notes"] as const;

type Who = SiteContent["instructor"] & { youtube: string; instagram: string };

export function LearnRoom({ page, name, who }: { page: LearnPage; name: string; who: Who }) {
  const lessons = useMemo(() => page.modules.flatMap((m, i) => m.lessons.map((l) => ({ ...l, module: `Module ${i + 1}: ${m.title}` }))), [page]);
  const playable = lessons.filter((l) => l.ready);
  const [done, setDone] = useState(() => new Set(lessons.filter((l) => l.done).map((l) => l.id)));
  const [notes, setNotes] = useState(() => new Map(lessons.map((l) => [l.id, l.note])));
  const [currentId, setCurrentId] = useState(() => { const last = playable.find((l) => l.id === page.last); return (last && !last.done ? last : (playable.find((l) => !l.done) ?? last ?? playable[0]))?.id; });
  const [autoplay, setAutoplay] = useState(false);
  const [listOpen, setListOpen] = useState(true);
  const [error, setError] = useState("");
  const [certificate, setCertificate] = useState(page.certificate);
  const [celebrate, setCelebrate] = useState(false);
  const list = useRef<HTMLElement>(null);
  const player = useRef<PlayerHandle>(null), opened = useRef(0);

  const certifies = page.kind === "course" && (!page.noCertificate || Boolean(certificate));
  const current = playable.find((l) => l.id === currentId);
  const at = current ? playable.indexOf(current) : -1;
  const [previous, next] = [playable[at - 1], playable[at + 1]];
  const percent = percentDone(done.size, lessons.length);
  const toGo = Math.max(0, lessonsToPass(lessons.length, page.passPercent) - done.size);

  // Remember the lesson they are on, so they can carry on from another device. Losing one of these does no harm.
  useEffect(() => { if (currentId && !page.readOnly) void send("/api/progress", { lessonId: currentId }); }, [currentId, page.readOnly]);

  // Keep the current lesson in view in the list, without moving the page itself.
  useEffect(() => {
    const item = list.current?.querySelector<HTMLElement>("[aria-current=true]");
    if (item && list.current!.scrollHeight > list.current!.clientHeight) list.current!.scrollTo({ top: item.offsetTop - 160 });
  }, [currentId, listOpen]);

  function open(id: string) {
    setCurrentId(id);
    setAutoplay(true);
    opened.current = Date.now();
    scrollTo({ top: 0, behavior: glide() });
  }

  function advance() {
    // A double click would finish the next lesson too, because its button is in the same place.
    if (Date.now() - opened.current < 600) return;
    const earns = certifies && !certificate && toGo === 1 && !done.has(current!.id);
    if (!done.has(current!.id)) void mark(current!.id, true);
    // Passing the mark opens the certificate window, so stay here instead of starting the next video behind it.
    if (earns) player.current?.pause(); else if (next) open(next.id);
  }

  async function mark(id: string, isDone: boolean) {
    const update = (value: boolean) => setDone((set) => { const copy = new Set(set); if (value) copy.add(id); else copy.delete(id); return copy; });
    update(isDone);
    const reply = await send<{ passed?: boolean; certificate?: IssuedCertificate }>("/api/progress", { lessonId: id, done: isDone });
    setError(reply.ok ? "" : reply.message);
    if (!reply.ok) return update(!isDone);
    if (reply.data.certificate) setCertificate(reply.data.certificate);
    if (reply.data.passed) setCelebrate(true);
  }

  const claim = certifies && <Claim productId={page.id} title={page.title} name={name} done={done.size} total={lessons.length} percent={page.passPercent} certificate={certificate} onIssued={setCertificate} celebrate={celebrate} />;

  return (
    <>
      <header className="sticky top-0 z-20 border-b short:relative border-line bg-surface">
        <div className="flex h-16 items-center gap-4 px-5 sm:px-6">
          <Link href="/dashboard" className="btn btn-small shrink-0">My learning</Link>
          <p className="min-w-0 truncate font-display font-semibold max-sm:sr-only">{page.title}</p>
          {playable.length > 0 && (
            <>
              <p className="ml-auto whitespace-nowrap font-mono text-sm text-muted">{percent}%<span className="max-sm:sr-only"> complete</span></p>
              <Status tone={error || page.readOnly ? "warn" : "ok"} className="max-md:hidden">{error ? "Your last change wasn\'t saved" : page.readOnly ? "Progress can\'t be saved right now" : "Progress saved"}</Status>
              {/* On a phone the list sits below the lesson, so this jumps to it. */}
              <a href="#lessons" className="btn btn-small lg:hidden">Lessons</a>
              <button type="button" className="btn btn-small max-lg:hidden" aria-expanded={listOpen} aria-controls="lessons" aria-label="Lesson list" title={listOpen ? "Hide the lesson list" : "Show the lesson list"} onClick={() => setListOpen(!listOpen)}><Icon name="list" className="size-[18px]" /></button>
            </>
          )}
        </div>
      </header>
      {page.live && page.live.length > 0 && <LiveClasses classes={page.live} />}
      {page.readOnly && <p role="status" className="border-b border-warn/40 px-5 py-2.5 text-center text-sm">You can watch and read your lessons, but progress, notes and downloads can&apos;t be saved or opened for the moment. Try again in a few minutes.</p>}

      {!current ? (
        <main className="wrap max-w-4xl py-10">
          <Cover slug={page.slug} kind={page.kind} track={page.track} thumbnail={page.thumbnail} className="max-h-72 border border-line object-cover" />
          <div className="mb-6 mt-8 flex flex-wrap items-end justify-between gap-4"><h1 className="h1">{page.title}</h1></div>
          {claim}
          {page.files.length > 0 ? <Files files={page.files} /> : <p className="text-muted">Nothing has been added here yet. We&apos;ll email you if that changes.</p>}
        </main>
      ) : (
        <div className={`grid ${listOpen ? "lg:grid-cols-[minmax(0,1fr)_24.5rem]" : ""}`}>
          <main className="mx-auto w-full min-w-0 max-w-[70rem] pb-14 lg:px-8 lg:pt-6">
            {current.video && (
              <div className="max-lg:[&>div]:rounded-none max-lg:[&>div]:border-x-0">
                <Player key={current.id} handle={player} lessonId={current.id} title={current.title} cover={page} autoplay={autoplay} onEnded={() => done.has(current.id) || void mark(current.id, true)} />
              </div>
            )}
            <div key={current.id} className="build px-5 sm:px-6 lg:px-0">
              <div className="mb-5 mt-6 flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
                <div className="min-w-0 flex-1 basis-80"><p className="text-sm text-low">{current.module}{current.part && `, ${current.part}`}{current.kind !== "video" && ` (${LESSON_NAMES[current.kind].toLowerCase()})`}</p><h1 className="mt-1 text-[1.4rem] sm:text-[1.7rem]">{current.title}</h1></div>
                <div className="btn-row flex gap-3 max-sm:w-full">
                  <button type="button" className="btn" disabled={!previous} onClick={() => previous && open(previous.id)}>Previous</button>
                  {done.has(current.id) && !next ? <button type="button" className="btn" disabled>Completed</button> : (
                    <button type="button" className="btn btn-main" onClick={advance}>
                      {done.has(current.id) ? "Next lesson" : next ? "Complete and continue" : "Mark as complete"}
                    </button>
                  )}
                </div>
              </div>
              {error && <p role="alert" className="mb-4 text-warn">{error}</p>}
              {claim}
              {!current.video && <Written lesson={current} />}
              <LessonTabs key={current.id} count={current.files.length + page.files.length}
                overview={<>{current.video && current.link && <OpenLink lesson={current} />}{current.video && current.body ? <>{current.summary && <p className="mb-5 max-w-3xl whitespace-pre-line text-muted">{current.summary}</p>}<Markdown text={current.body} /></> : current.video && current.summary ? <p className="max-w-3xl whitespace-pre-line text-muted">{current.summary}</p> : <p className="text-muted">{next ? <>Up next: <button type="button" className="link text-left text-ink" onClick={() => open(next.id)}>{next.title}</button></> : "This is the last lesson."}</p>}{page.kind === "course" && <LessonTools lesson={current} />}{page.kind === "course" && <Teacher who={who} />}</>}
                downloads={current.files.length + page.files.length === 0 ? <p className="text-muted">This lesson has no files or links.</p> : <>
                  {current.files.length > 0 && <Files files={current.files} />}
                  {page.files.length > 0 && <Files title="For the whole course" files={page.files} />}
                </>}
                notes={<Notes lessonId={current.id} initial={notes.get(current.id) ?? ""} player={current.video ? player : undefined} onChange={(body) => setNotes((map) => new Map(map).set(current.id, body))} />} />
            </div>
          </main>

          <aside id="lessons" ref={list} aria-label="Course content" className={`thin-scroll border-line bg-surface max-lg:border-t lg:sticky lg:top-16 lg:h-[calc(100dvh-4rem)] lg:overflow-y-auto lg:border-l ${listOpen ? "" : "lg:hidden"}`}>
            <div className="border-b border-line p-5">
              <div className="mb-2.5 flex items-baseline justify-between gap-4"><h2 className="text-base">Course content</h2><p className="text-sm text-low">{done.size} of {lessons.length}</p></div>
              <Progress done={done.size} total={lessons.length} label="Lessons completed" />
              {certifies && !certificate && toGo > 0 && <p className="mt-3 text-sm text-low">{plural(toGo, "more lesson")} until you get your certificate.</p>}
            </div>
            {page.modules.map((module, i) => (
              <details key={i} open={module.lessons.some((l) => l.id === currentId)} className="border-b border-line">
                <summary className="flex items-center gap-3 px-5 py-4 hover:bg-raised">
                  <span className="min-w-0 flex-1"><span className="block font-mono text-xs text-low">Module {i + 1}</span><span className="block font-display text-[1rem] font-semibold leading-snug">{module.title}</span></span>
                  <span className="font-mono text-xs text-low">{module.lessons.filter((l) => done.has(l.id)).length}/{module.lessons.length}</span>
                  <Icon name="chevron" className="chevron size-[18px]" />
                </summary>
                <div className="pb-2">
                  {module.guide && !page.readOnly && <a className="tap mx-5 inline-flex items-center gap-2 lg:mb-2 lg:mt-1 text-sm text-mint hover:text-ink" href={`/api/guides/${module.id}`}><Icon name="file" className="size-4" />Study guide (PDF)<span className="sr-only">: {module.title}</span></a>}
                  {parts(module.lessons).map((part, p) => (
                    <div key={p}>
                      {part.name && <h3 className="px-5 pb-1 pt-3 text-[0.82rem] font-semibold text-ink">{part.name}</h3>}
                      <ol>
                        {part.lessons.map((lesson) => (
                          <li key={lesson.id} className={`flex items-start border-l-[3px] text-[0.92rem] leading-snug transition-colors ${lesson.id === currentId ? "border-signal bg-raised text-ink" : "border-transparent text-muted"} ${lesson.ready ? "hover:bg-raised hover:text-ink" : ""}`}>
                            <button type="button" disabled={!lesson.ready || page.readOnly} aria-pressed={done.has(lesson.id)} aria-label={`Done: ${lesson.title}`} onClick={() => mark(lesson.id, !done.has(lesson.id))} className="py-3 pl-4 pr-3"><Tick on={done.has(lesson.id)} /></button>
                            <button type="button" disabled={!lesson.ready} aria-current={lesson.id === currentId || undefined} onClick={() => open(lesson.id)} className="flex min-w-0 flex-1 items-start justify-between gap-3 py-3 pr-5 text-left">
                              <span>{lesson.title}{!lesson.ready && <span className="block text-xs text-low">Coming soon</span>}</span>
                              <span className="shrink-0 pt-0.5 font-mono text-xs tabular-nums text-low">{lesson.seconds ? clock(lesson.seconds) : lesson.kind !== "video" && LESSON_NAMES[lesson.kind]}</span>
                            </button>
                          </li>
                        ))}
                      </ol>
                    </div>
                  ))}
                </div>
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
            {name}{name === "Files and links" && count > 0 && <span className="ml-2 font-mono text-xs text-low">{count}</span>}
          </button>
        ))}
      </div>
      {panels.map((panel, i) => <div key={i} role="tabpanel" id={`panel-${i}`} aria-labelledby={`tab-${i}`} hidden={i !== tab} className="pt-6">{panel}</div>)}
    </>
  );
}

const Teacher = ({ who }: { who: Who }) => (
  <aside aria-label="Your instructor" className="mt-10 flex max-w-3xl items-start gap-4 border-t border-line pt-6">
    <Avatar who={who} />
    <div className="text-sm"><p className="text-base font-semibold leading-snug">{who.name}</p><p className="text-low">{who.role}</p><p className="mt-2 text-muted">{who.bio}</p><p className="mt-2 flex gap-4">{who.youtube && <a className="link tap" href={who.youtube} target="_blank" rel="noreferrer">YouTube</a>}{who.instagram && <a className="link tap" href={who.instagram} target="_blank" rel="noreferrer">Instagram</a>}</p></div>
  </aside>
);

/** Every tool the lesson talks about, with a link to get it. */
function LessonTools({ lesson }: { lesson: LearnLesson }) {
  const tools = toolsIn(lesson.title, lesson.summary, lesson.body);
  return tools.length > 0 && <section className="mt-10 max-w-3xl"><h2 className="mb-1 text-[1.2rem]">Tools in this lesson</h2><p className="mb-4 text-sm text-low">Links go to each tool&apos;s official site. Use them only on systems you own or may test.</p><ToolList tools={tools} /></section>;
}

/** A lesson you read or do, in the space where a video would be. */
function Written({ lesson }: { lesson: LearnLesson }) {
  return (
    <section className="panel mb-6 p-5 sm:p-8">
      {lesson.summary && <p className="mb-5 max-w-3xl whitespace-pre-line text-lg">{lesson.summary}</p>}
      {lesson.body && <Markdown text={lesson.body} />}
      {lesson.link && <OpenLink lesson={lesson} />}
      {!lesson.body && !lesson.link && <p className="text-muted">Everything for this lesson is under Files and links.</p>}
    </section>
  );
}

const OpenLink = ({ lesson }: { lesson: LearnLesson }) => (
  <p className="my-5"><a className="btn btn-main" href={`/api/lessons/${lesson.id}?open`} target="_blank" rel="noreferrer"><Icon name="link" className="size-[18px]" />{lesson.kind === "lab" ? "Open the lab" : "Open the link"}</a><span className="mt-2 block text-sm text-low">Opens in a new tab, on another site.</span></p>
);

function Files({ title, files }: { title?: string; files: LearnFile[] }) {
  return (
    <section className="[&+section]:mt-7">
      {title && <h3 className="mb-3 text-base">{title}</h3>}
      <ul className="build border border-line bg-surface">{files.map((f) => (
        <li key={f.id} className="flex items-center gap-4 border-line px-4 py-3 transition-colors hover:bg-raised sm:px-5 [&+li]:border-t">
          <Icon name={f.web ? "link" : "file"} className="size-5 text-low" /><span className="min-w-0 flex-1 break-words">{f.title}</span>
          <a className="btn btn-small" href={`/api/resources/${f.id}`} {...(f.web && { target: "_blank", rel: "noreferrer" })}>{f.web ? "Open" : "Download"}<span className="sr-only"> {f.title}</span></a>
        </li>
      ))}</ul>
    </section>
  );
}

