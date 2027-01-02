/* A course's modules and lessons, with free previews. */
"use client";

import { useRef, useState } from "react";
import { LESSON_NAMES, parts, plural, type Lesson, type Product } from "@/lib/catalog";
import type { PreviewText } from "@/lib/store";
import { clock, duration } from "@/lib/time";
import { EnrolButton } from "./checkout";
import { Dialog } from "./dialog";
import { Markdown } from "./markdown";
import { Player } from "./player";
import { Icon } from "./ui";

const ICONS = { video: "watch", article: "text", lab: "lab", resource: "link" } as const;

export function Syllabus({ product }: { product: Product }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState<Lesson | null>(null);
  const [text, setText] = useState<PreviewText | string | null>(null);
  const isCourse = product.kind === "course", asked = useRef("");

  async function preview(lesson: Lesson) {
    asked.current = lesson.id;
    setOpen(lesson);
    setText(null);
    dialog.current?.showModal();
    if (lesson.kind === "video") return;
    const reply = await fetch(`/api/lessons/${lesson.id}`).then((r) => r.json() as Promise<PreviewText & { message?: string }>).catch(() => null);
    if (asked.current !== lesson.id) return; // another one was opened meanwhile
    setText(!reply ? "We couldn't load this. Check your connection and try again." : (reply.message ?? reply));
  }

  return (
    <>
      <div className="border border-line bg-surface">
        {product.modules.map((module, i) => {
          const seconds = module.lessons.every((l) => l.seconds) ? module.lessons.reduce((n, l) => n + l.seconds!, 0) : 0;
          return (
            <details key={i} open={i === 0} className="border-b border-line last:border-0">
              <summary className="flex items-center gap-4 px-4 py-4 transition-colors hover:bg-raised sm:px-6">
                <span className="w-6 shrink-0 self-start pt-[3px] font-mono text-[0.85rem] text-low">{i + 1}</span>
                {/* A phone has no room for a second column, so the count goes under the name. */}
                <div className="min-w-0 flex-1 sm:flex sm:items-center sm:gap-4"><h3 className="min-w-0 flex-1 text-[1.08rem] leading-snug">{module.title}</h3>
                <p className="mt-1 shrink-0 text-sm text-low sm:mt-0 sm:text-right">{plural(module.lessons.length, isCourse ? "lesson" : "item")}{seconds > 0 && <><span className="sm:hidden">, </span><span className="sm:block">{duration(seconds)}</span></>}</p></div>
                <Icon name="chevron" className="chevron size-[18px]" />
              </summary>
              <div className="border-t border-line bg-canvas pb-2 text-[0.94rem] text-muted">
                {parts(module.lessons).map((part, p) => (
                  <div key={p}>
                    {part.name && <h4 className="px-4 pb-1 pt-4 font-semibold text-ink sm:pl-[4.25rem] sm:pr-6">{part.name}</h4>}
                    <ol>
                      {part.lessons.map((lesson, n) => (
                        <li key={lesson.id || n}>
                          {lesson.preview ? (
                            <button type="button" onClick={() => preview(lesson)} className="flex min-h-11 w-full items-center gap-3 px-4 py-2.5 text-left text-ink transition-colors hover:bg-raised sm:pl-[4.25rem] sm:pr-6">
                              <Icon name={ICONS[lesson.kind]} className="size-[18px] text-ok" /><span className="min-w-0 flex-1">{lesson.title}<span className="block text-[0.82rem] font-semibold text-ok sm:hidden">Free preview</span></span>
                              <span className="shrink-0 text-[0.82rem] max-sm:hidden font-semibold text-ok">Free preview</span><Length seconds={lesson.seconds} />
                            </button>
                          ) : (
                            <span className="flex items-center gap-3 px-4 py-2.5 sm:pl-[4.25rem] sm:pr-6">{isCourse && <Icon name={lesson.kind === "video" ? "lock" : ICONS[lesson.kind]} className="size-[17px] text-low" />}<span className="min-w-0 flex-1">{lesson.title}</span>{lesson.kind !== "video" && <span className="text-[0.82rem] text-low">{LESSON_NAMES[lesson.kind]}</span>}<Length seconds={lesson.seconds} /></span>
                          )}
                        </li>
                      ))}
                    </ol>
                  </div>
                ))}
              </div>
            </details>
          );
        })}
      </div>
      <Dialog ref={dialog} title={open?.title ?? "Free preview"} wide onClose={() => setOpen(null)}>
        {open?.kind === "video" && <Player lessonId={open.id} title={open.title} cover={product} autoplay onEnded={() => {}} />}
        {open && open.kind !== "video" && (typeof text === "string" ? <p role="alert">{text}</p> : !text ? <div role="status" aria-label="Loading" className="skeleton h-40" /> : (
          <div>{text.summary && <p className="mb-4 text-muted">{text.summary}</p>}<Markdown text={text.body} />{text.link && <a className="btn mt-5" href={`/api/lessons/${open.id}?open`} target="_blank" rel="noreferrer">Open the {open.kind === "lab" ? "lab" : "link"}</a>}</div>
        ))}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-5"><p className="text-muted">The full course has {plural(product.lessons, "lesson")}.</p><div onClick={() => dialog.current?.close()}><EnrolButton product={product} /></div></div>
      </Dialog>
    </>
  );
}

const Length = ({ seconds }: { seconds: number | null }) => (seconds ? <span className="shrink-0 font-mono text-[0.8rem] tabular-nums text-low">{clock(seconds)}</span> : null);
