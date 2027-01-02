/* Admin: a course's modules and lessons. Add, drag, paste video links, and write notes. */
"use client";

import { useEffect, useRef, useState } from "react";
import { LESSON_NAMES, parts, type LessonKind } from "@/lib/catalog";
import { parseVideo, parseWeb, parseYouTube, videoLink } from "@/lib/links";
import type { EditorLesson, EditorProduct } from "@/lib/store";
import { clock } from "@/lib/time";
import { checkVideo, readLengths } from "@/lib/youtube-player";
import { Markdown } from "../markdown";
import { Icon } from "../ui";
import { Arrows, Files, Text } from "./fields";
import { lessonKey, type Change } from "./product-editor";
import { YouTubePicker } from "./youtube-picker";

type Spot = { m: number; l: number };
const same = (a: Spot | null, b: Spot) => a?.m === b.m && a.l === b.l;
const newLesson = (title = "", video = "", part = ""): EditorLesson => ({ key: lessonKey(), id: null, title, kind: "video", part, video, summary: "", body: "", link: "", seconds: null, preview: false, files: [] });
/** Matches the rule the server uses to decide whether a lesson can be opened. */
const isReady = (l: EditorLesson) => Boolean(l.video.trim() || l.body.trim() || l.link.trim() || l.files.length);

export function Curriculum({ product, change, channels }: { product: EditorProduct; change: Change; channels: { id: string; name: string }[] }) {
  const isCourse = product.kind === "course";
  const [open, setOpen] = useState<number | null>(0);
  const [spot, setSpot] = useState<Spot | null>(null);
  const [dragged, setDragged] = useState<Spot | null>(null);
  const [over, setOver] = useState<Spot | null>(null);
  const [reading, setReading] = useState(false);

  const lessons = product.modules.flatMap((m) => m.lessons);
  const without = lessons.filter((l) => !isReady(l)).length;
  const unread = lessons.flatMap((l) => (l.seconds ? [] : (parseYouTube(l.video) ?? [])));
  const lesson = spot && product.modules[spot.m]?.lessons[spot.l];

  const setSeconds = (video: string, seconds: number) => change((d) => { for (const l of d.modules.flatMap((m) => m.lessons)) if (parseYouTube(l.video) === video) l.seconds = seconds; });
  async function measure(videos: string[]) {
    setReading(true);
    await readLengths(videos, setSeconds);
    setReading(false);
  }

  function moveLesson(from: Spot, to: Spot) {
    change((d) => { const target = d.modules[to.m]!.lessons; const part = target[to.l]?.part ?? ""; const [item] = d.modules[from.m]!.lessons.splice(from.l, 1); target.splice(to.l, 0, { ...item!, part }); }); // it joins the sub-section it lands in
    setSpot((s) => (s ? to : s));
  }
  function moveModule(from: number, to: number) {
    change((d) => { d.modules.splice(to, 0, ...d.modules.splice(from, 1)); });
    setSpot(null);
    setOpen((o) => (o === from ? to : o === to ? from : o));
  }
  /** Changes one sub-section: a run of neighbouring lessons with the same name. */
  const changeParts = (m: number, edit: (groups: { name: string; lessons: EditorLesson[] }[]) => void) => {
    change((d) => { const groups = parts(d.modules[m]!.lessons); edit(groups); d.modules[m]!.lessons = groups.flatMap((g) => g.lessons.map((l) => ({ ...l, part: g.name }))); });
    setSpot(null);
  };
  function addPart(m: number) {
    const used = new Set(product.modules[m]!.lessons.map((l) => l.part));
    let n = 1;
    while (used.has(`Sub-section ${n}`)) n++;
    change((d) => { d.modules[m]!.lessons.push(newLesson("", "", `Sub-section ${n}`)); });
    setSpot({ m, l: product.modules[m]!.lessons.length });
  }
  function addLesson(m: number) {
    change((d) => { const list = d.modules[m]!.lessons; list.push(newLesson("", "", list.at(-1)?.part)); });
    setSpot({ m, l: product.modules[m]!.lessons.length });
  }

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="min-w-0">
        {isCourse && (
          <details className="panel mb-5 text-sm">
            <summary className="flex items-center gap-3 px-5 py-3.5"><span className="min-w-0 flex-1"><strong className="font-semibold">Set every video to Unlisted</strong> <span className="text-muted">and leave “Allow embedding” on. What this does and doesn&apos;t protect</span></span><Icon name="chevron" className="chevron size-[18px]" /></summary>
            <p className="px-5 pb-5 text-muted">
              The player hides YouTube&apos;s links and buttons, and only enrolled students are sent a video. It can&apos;t stop everyone: a student with technical skills can still find the video ID in their browser, and an Unlisted video opens for anyone who has its link. YouTube&apos;s rules also don&apos;t allow covering its player or selling access to videos hosted there, so YouTube could block these videos or act on your channel. Keep your original files.
            </p>
          </details>
        )}
        <p className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
          <span>{isCourse ? `${lessons.length} lessons. ${without ? `${without} still need content.` : "All are ready."}` : `${lessons.length} items, shown on the product page. Attach what people get under Files and links.`}</span>
          {isCourse && channels.length > 0 && <YouTubePicker channels={channels} used={lessons.flatMap((l) => parseYouTube(l.video) ?? [])} modules={product.modules.map((m) => m.title)} onAdd={(m, videos) => {
            change((d) => {
              const list = (d.modules[m] ??= { id: null, title: "New module", handsOn: false, lessons: [] }).lessons;
              // The first lines of a YouTube description say what the video is about. The links and hashtags below them don't belong here.
              for (const v of videos) list.push({ ...newLesson(v.title, videoLink(v.id), list.at(-1)?.part), seconds: v.seconds || null, summary: v.about.split(/\n\s*\n|https?:|#/)[0]!.trim().slice(0, 600) });
            });
            setOpen(m);
          }} />}
          {isCourse && (reading || unread.length > 0) && <button type="button" className="btn btn-small" disabled={reading} onClick={() => measure(unread)}>{reading ? `Reading lengths, ${unread.length} left` : `Read ${unread.length} missing video ${unread.length === 1 ? "length" : "lengths"}`}</button>}
        </p>

        {product.modules.map((module, m) => (
          <section key={module.id ?? `new-${m}`} className="panel mb-3 overflow-hidden">
            <div className="flex items-center gap-2 pr-3">
              <button type="button" aria-expanded={open === m} onClick={() => setOpen(open === m ? null : m)} className="flex min-w-0 flex-1 items-center gap-4 px-5 py-4 text-left hover:bg-raised">
                <span className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-center sm:gap-4"><span className="min-w-0 flex-1"><span className="block font-mono text-xs text-low">{isCourse ? "Module" : "Part"} {m + 1}</span><span className="block font-display font-semibold leading-snug">{module.title || "Untitled"}</span></span>
                <span className="shrink-0 text-sm text-low max-sm:mt-0.5">{isCourse ? `${module.lessons.filter(isReady).length} of ${module.lessons.length} ready` : `${module.lessons.length} items`}</span></span>
                <Icon name="chevron" className={`size-[18px] text-low transition-transform ${open === m ? "rotate-180" : ""}`} />
              </button>
              <Arrows name={module.title} index={m} count={product.modules.length} onMove={(to) => moveModule(m, to)} />
            </div>

            {open === m && (
              <>
                <ol>
                  {module.lessons.map((l, i) => {
                    const here = { m, l: i };
                    const wrong = (l.video.trim() !== "" && !parseVideo(l.video)) || (l.link.trim() !== "" && !parseWeb(l.link));
                    const first = l.part !== "" && module.lessons[i - 1]?.part !== l.part;
                    const groups = first ? parts(module.lessons) : [];
                    const group = first ? parts(module.lessons.slice(0, i + 1)).length - 1 : -1;
                    return (
                      <li key={l.id ?? `new-${i}`} draggable onDragStart={(e) => { setDragged(here); e.dataTransfer.effectAllowed = "move"; }} onDragEnd={() => { setDragged(null); setOver(null); }}
                        onDragOver={(e) => { if (dragged) { e.preventDefault(); if (!same(over, here)) setOver(here); } }} onDrop={(e) => { e.preventDefault(); if (dragged && !same(dragged, here)) moveLesson(dragged, here); setDragged(null); setOver(null); }}
                        className={`border-t ${dragged && same(over, here) ? "border-signal" : "border-line"} ${same(dragged, here) ? "opacity-40" : ""}`}>
                        {first && (
                          <div className="flex flex-wrap items-center gap-2 bg-canvas py-1.5 pl-5 pr-3">
                            <input aria-label="Sub-section name" className="h-9 min-w-0 flex-1 basis-40 bg-transparent font-semibold" maxLength={200} value={l.part}
                              onChange={(e) => { const name = e.target.value; change((d) => { const list = d.modules[m]!.lessons; for (let n = i; list[n]?.part === l.part; n++) list[n]!.part = name || " "; }); }} />
                            <button type="button" className="text-sm text-low hover:text-ink" onClick={() => changeParts(m, (g) => { g[group]!.name = ""; })}>Ungroup</button>
                            <Arrows name={l.part} index={group} count={groups.length} onMove={(to) => changeParts(m, (g) => { g.splice(to, 0, ...g.splice(group, 1)); })} />
                          </div>
                        )}
                        <button type="button" aria-current={same(spot, here) || undefined} onClick={() => setSpot(here)} className="flex w-full items-center gap-3 border-l-[3px] border-transparent px-4 py-2.5 text-left text-[0.92rem] text-muted hover:bg-raised hover:text-ink aria-[current]:border-signal aria-[current]:bg-raised aria-[current]:text-ink">
                          <svg viewBox="0 0 8 14" className="w-2 shrink-0 cursor-grab text-low" fill="currentColor" aria-hidden="true">{[2, 7, 12].flatMap((y) => [1.5, 6.5].map((x) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.2" />))}</svg>
                          <span className="min-w-0 flex-1">{l.title || <em>Untitled</em>}</span>
                          {l.preview && <span className="shrink-0 text-xs font-semibold text-ok">Free preview</span>}
                          {l.files.length > 0 && <span className="flex shrink-0 items-center gap-1 font-mono text-xs text-low"><Icon name="file" className="size-3.5" />{l.files.length}<span className="sr-only"> files</span></span>}
                          {isCourse && <span className={`shrink-0 font-mono text-xs ${wrong || !isReady(l) ? "text-warn" : "text-low"}`}>{wrong ? "Wrong link" : !isReady(l) ? "Empty" : l.seconds ? clock(l.seconds) : LESSON_NAMES[l.kind]}</span>}
                        </button>
                      </li>
                    );
                  })}
                </ol>
                <div className="grid gap-4 border-t border-line p-5">
                  <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
                    <div className="min-w-0 flex-1 basis-60"><Text label={isCourse ? "Module title" : "Part title"} value={module.title} onChange={(v) => change((d) => { d.modules[m]!.title = v; })} /></div>
                    {isCourse && <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-signal" checked={module.handsOn} onChange={(e) => change((d) => { d.modules[m]!.handsOn = e.target.checked; })} />Mostly hands-on</label>}
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <button type="button" className="btn btn-small" onClick={() => addLesson(m)}>Add {isCourse ? "lesson" : "item"}</button>
                    {isCourse && <button type="button" className="btn btn-small" onClick={() => addPart(m)}>Add sub-section</button>}
                    <button type="button" className="btn btn-small ml-auto text-muted" onClick={() => { if (confirm(`Remove "${module.title}" and its ${module.lessons.length} ${isCourse ? "lessons" : "items"}?${isCourse ? " Students lose their progress and notes for them when you save." : ""}`)) { change((d) => { d.modules.splice(m, 1); }); setSpot(null); } }}>Remove {isCourse ? "module" : "part"}</button>
                  </div>
                  {isCourse && <PasteLinks onAdd={(lines) => {
                    change((d) => {
                      const list = d.modules[m]!.lessons;
                      for (const { title, video } of lines) {
                        const empty = title ? undefined : list.find((l) => l.kind === "video" && !l.video);
                        if (empty) Object.assign(empty, { video, seconds: null });
                        else list.push(newLesson(title || `Lesson ${list.length + 1}`, video, list.at(-1)?.part));
                      }
                    });
                    void measure(lines.map((l) => parseYouTube(l.video)!));
                  }} />}
                </div>
              </>
            )}
          </section>
        ))}
        <button type="button" className="btn mt-2" onClick={() => { change((d) => { d.modules.push({ id: null, title: isCourse ? "New module" : "New part", handsOn: false, lessons: [] }); }); setOpen(product.modules.length); }}>Add {isCourse ? "module" : "part"}</button>
      </div>

      {lesson && spot ? (
        <LessonPanel key={lesson.key} lesson={lesson} spot={spot} count={product.modules[spot.m]!.lessons.length} isCourse={isCourse}
          parts={[...new Set(product.modules[spot.m]!.lessons.map((l) => l.part).filter((p) => p.trim()))]} change={(edit) => change((d) => { const l = d.modules.flatMap((x) => x.lessons).find((x) => x.key === lesson.key); if (l) edit(l); })}
          onMove={(to) => moveLesson(spot, { m: spot.m, l: to })} onClose={() => setSpot(null)}
          onRemove={() => { if (!lesson.id || confirm(`Remove "${lesson.title}"? Students lose their progress and notes for it when you save.`)) { change((d) => { d.modules[spot.m]!.lessons.splice(spot.l, 1); }); setSpot(null); } }} />
      ) : (
        <div className="panel grid min-h-60 place-items-center p-8 text-center text-muted max-xl:hidden">Choose {isCourse ? "a lesson to edit its video, description and files." : "an item to edit it."}</div>
      )}
    </div>
  );
}

function LessonPanel({ lesson, spot, count, isCourse, parts, change, onMove, onRemove, onClose }: {
  lesson: EditorLesson; spot: Spot; count: number; isCourse: boolean; parts: string[]; change: (edit: (lesson: EditorLesson) => void) => void; onMove: (to: number) => void; onRemove: () => void; onClose: () => void;
}) {
  const video = parseVideo(lesson.video);
  const wrong = lesson.video.trim() !== "" && !video;
  const badLink = lesson.link.trim() !== "" && !parseWeb(lesson.link);
  const isYouTube = Boolean(parseYouTube(lesson.video));
  return (
    <section aria-label="Edit lesson" className="panel thin-scroll z-30 grid gap-5 overflow-y-auto p-5 max-xl:fixed max-xl:inset-x-0 max-xl:bottom-0 max-xl:max-h-[85dvh] max-xl:rounded-b-none max-xl:border-edge max-xl:shadow-2xl xl:sticky xl:top-52 xl:max-h-[calc(100dvh-14rem)]">
      <div className="flex items-center justify-between">
        <h2 className="text-lg">Edit {isCourse ? "lesson" : "item"}</h2>
        <span className="flex items-center"><Arrows name={lesson.title} index={spot.l} count={count} onMove={onMove} /><button type="button" aria-label="Close" onClick={onClose} className="grid size-9 place-items-center rounded-lg text-muted hover:bg-raised hover:text-ink"><Icon name="close" className="size-[18px]" /></button></span>
      </div>
      <Text label="Title" value={lesson.title} onChange={(v) => change((l) => { l.title = v; })} />
      {isCourse && (
        <>
          <div className="grid grid-cols-2 gap-4">
            <label><span className="label">Kind</span><select className="field" value={lesson.kind} onChange={(e) => change((l) => { l.kind = e.target.value as LessonKind; })}>{Object.entries(LESSON_NAMES).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
            <div><Text label="Sub-section (optional)" value={lesson.part} list="parts" onChange={(v) => change((l) => { l.part = v; })} /><datalist id="parts">{parts.map((p) => <option key={p} value={p} />)}</datalist></div>
          </div>
          <div>
            <label className="block"><span className="label">Video link{lesson.kind !== "video" && " (optional)"}</span><input className="field font-mono text-sm" aria-invalid={wrong} value={lesson.video} placeholder="YouTube, Vimeo, Google Drive or .mp4" onChange={(e) => change((l) => { if (parseVideo(e.target.value) !== parseVideo(l.video)) l.seconds = null; l.video = e.target.value; })} /></label>
            {wrong && <p className="mt-1.5 text-sm text-warn">We can&apos;t play this link. Use YouTube, Vimeo, a Google Drive file or a direct https:// link that ends in .mp4.</p>}
          </div>
          {video && (isYouTube
            ? <><VideoPreview key={video} video={video} known={lesson.seconds} onLength={(seconds) => change((l) => { l.seconds = seconds; })} /><p className="border-l-2 border-warn pl-3 text-sm text-muted">Set this video to <strong className="font-semibold text-ink">Unlisted</strong> in YouTube Studio, and leave “Allow embedding” on.</p></>
            : <OtherPreview key={video} video={video} known={lesson.seconds} onLength={(seconds) => change((l) => { l.seconds = seconds; })} />)}
          <label className="block"><span className="label">Short description (optional)</span><textarea rows={2} maxLength={2000} className="field" value={lesson.summary} onChange={(e) => change((l) => { l.summary = e.target.value; })} /></label>
          <div>
            <label className="block"><span className="label">Lesson text{lesson.kind === "video" && " (optional)"}</span><textarea rows={7} maxLength={30_000} className="field font-mono text-sm leading-relaxed" value={lesson.body} placeholder={"## Heading\n\nWrite in Markdown. **Bold**, `code`, lists and links all work."} onChange={(e) => change((l) => { l.body = e.target.value; })} /></label>
            {lesson.body.trim() && <details className="mt-2"><summary className="text-sm text-muted hover:text-ink">See how it will look</summary><div className="mt-3 border border-line p-4 text-sm"><Markdown text={lesson.body} /></div></details>}
          </div>
          <div>
            <label className="block"><span className="label">Lab or outside link (optional)</span><input className="field font-mono text-sm" aria-invalid={badLink} value={lesson.link} placeholder="https://…" onChange={(e) => change((l) => { l.link = e.target.value; })} /></label>
            {badLink && <p className="mt-1.5 text-sm text-warn">Links must start with https://</p>}
          </div>
          <label className="flex cursor-pointer gap-3"><input type="checkbox" className="mt-1 size-4 shrink-0 accent-signal" checked={lesson.preview} onChange={(e) => change((l) => { l.preview = e.target.checked; })} /><span>Free preview<span className="block text-sm text-muted">Anyone can open this lesson without signing in.</span></span></label>
          <div><p className="label">Files and links for this lesson</p><Files files={lesson.files} onChange={(edit) => change((l) => edit(l.files))} /></div>
        </>
      )}
      <button type="button" className="btn btn-small justify-self-start text-muted" onClick={onRemove}>Remove {isCourse ? "lesson" : "item"}</button>
    </section>
  );
}

/** Vimeo, Drive and MP4. An MP4 tells us its length; for the others you type it in, and it's optional. */
function OtherPreview({ video, known, onLength }: { video: string; known: number | null; onLength: (seconds: number | null) => void }) {
  const isFile = video.startsWith("mp4:"), isDrive = video.startsWith("drive:");
  const [id, hash] = video.slice(6).split(":");
  return (
    <div>
      {isFile ? <video src={video.slice(4)} controls preload="metadata" className="aspect-video w-full border border-line bg-canvas" onLoadedMetadata={(e) => { const seconds = Math.round(e.currentTarget.duration); if (seconds > 0 && seconds !== known) onLength(seconds); }} />
        : <iframe title="Video preview" className="aspect-video w-full border border-line bg-canvas" src={isDrive ? videoLink(video).replace("/view", "/preview") : `https://player.vimeo.com/video/${id}?dnt=1${hash ? `&h=${hash}` : ""}`} />}
      <label className="mt-3 block"><span className="label">Length in minutes (optional)</span><input type="number" min={0} step="0.1" className="field font-mono" value={known ? Math.round(known / 6) / 10 : ""} onChange={(e) => onLength(Number(e.target.value) > 0 ? Math.round(Number(e.target.value) * 60) : null)} /></label>
      {(isFile || isDrive) && <p className="mt-2 text-sm text-muted">Students get this through our own server, which hides the link{isDrive && ". Unless a Google service account is set up, the file must be shared as “Anyone with the link”"}. Long videos use up Vercel&apos;s free data allowance quickly, so prefer YouTube or Vimeo for those.</p>}
    </div>
  );
}

/** Shows the video the way students' browsers will get it, and picks up its length. */
function VideoPreview({ video, known, onLength }: { video: string; known: number | null; onLength: (seconds: number) => void }) {
  const place = useRef<HTMLDivElement>(null);
  const latest = useRef({ known, onLength });
  const [problem, setProblem] = useState("");
  useEffect(() => { latest.current = { known, onLength }; });
  useEffect(() => checkVideo(place.current!, video, (result) => {
    if ("problem" in result) setProblem(result.problem);
    else if (result.seconds !== latest.current.known) latest.current.onLength(result.seconds);
  }), [video]);
  return (
    <div>
      <div ref={place} className="aspect-video overflow-hidden rounded-lg border border-line bg-canvas [&>iframe]:size-full" />
      <p role="status" className={`mt-2 text-sm ${problem ? "text-warn" : "text-low"}`}>{problem || (known ? <>Length <span className="font-mono">{clock(known)}</span>, read from YouTube</> : "Checking the video…")}</p>
    </div>
  );
}

/** Fills in many lessons at once: a link alone goes to the next lesson without a video; "Title, link" adds a new lesson. */
function PasteLinks({ onAdd }: { onAdd: (lines: { title: string; video: string }[]) => void }) {
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  function add() {
    const good: { title: string; video: string }[] = [];
    const bad: string[] = [];
    for (const line of text.split("\n").map((l) => l.trim()).filter(Boolean)) {
      const link = line.split(/\s+/).at(-1)!;
      const video = parseYouTube(link);
      if (video) good.push({ title: line.slice(0, line.length - link.length).replace(/[\s,|:-]+$/, ""), video: `https://youtu.be/${video}` });
      else bad.push(line);
    }
    if (good.length) onAdd(good);
    setText(bad.join("\n"));
    setNote(`${good.length} added.${bad.length ? ` ${bad.length} not recognised, left in the box.` : ""}`);
  }
  return (
    <details>
      <summary className="btn btn-small">Paste many YouTube links</summary>
      <p className="mb-2 mt-3 text-sm text-muted">One per line. A link by itself goes to the next lesson that has no video. A title followed by a link adds a new lesson.</p>
      <textarea rows={5} aria-label="YouTube links, one per line" className="field font-mono text-sm" value={text} onChange={(e) => setText(e.target.value)} placeholder={"https://youtu.be/…\nNew lesson title, https://youtu.be/…"} />
      <button type="button" className="btn btn-small mt-2" disabled={!text.trim()} onClick={add}>Add links</button> <span role="status" className="ml-2 text-sm text-muted">{note}</span>
    </details>
  );
}
