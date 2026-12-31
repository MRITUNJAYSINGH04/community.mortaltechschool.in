"use client";

import { useRef, useState } from "react";
import { plural, type Lesson, type Product } from "@/lib/catalog";
import { clock, duration } from "@/lib/time";
import { EnrolButton } from "./checkout";
import { Dialog } from "./dialog";
import { Player } from "./player";
import { Icon } from "./ui";

export function Syllabus({ product }: { product: Product }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [watching, setWatching] = useState<Lesson | null>(null);
  const isCourse = product.kind === "course";
  return (
    <>
      <div className="panel divide-y divide-line overflow-hidden">
        {product.modules.map((module, i) => {
          const seconds = module.lessons.every((l) => l.seconds) ? module.lessons.reduce((n, l) => n + l.seconds!, 0) : 0;
          return (
            <details key={i} open={i === 0}>
              <summary className="flex items-center gap-4 px-4 py-4 hover:bg-raised sm:px-6">
                <div className="min-w-0 flex-1">
                  <span className="font-mono text-[0.8rem] text-low">{isCourse ? "Module" : "Part"} {i + 1}</span>
                  <h3 className="text-[1.05rem] leading-snug">{module.title}</h3>
                </div>
                <span className="shrink-0 text-right text-sm text-low">{plural(module.lessons.length, isCourse ? "lesson" : "item")}{seconds > 0 && <span className="block">{duration(seconds)}</span>}</span>
                <Icon name="chevron" className="chevron size-[18px]" />
              </summary>
              <ol className="bg-white/[0.012] text-[0.92rem] text-muted">
                {module.lessons.map((lesson, n) => (
                  <li key={lesson.id || n} className="border-t border-line">
                    {lesson.preview ? (
                      <button type="button" onClick={() => { setWatching(lesson); dialog.current?.showModal(); }} className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-ink hover:bg-raised sm:px-6">
                        <Icon name="watch" className="size-[18px] text-osint" /><span className="min-w-0 flex-1">{lesson.title}</span>
                        <span className="shrink-0 text-[0.82rem] font-semibold text-osint">Free preview</span><Length seconds={lesson.seconds} />
                      </button>
                    ) : (
                      <span className="flex items-center gap-3 px-4 py-2.5 sm:px-6">{isCourse && <Icon name="lock" className="size-[17px] text-low" />}<span className="min-w-0 flex-1">{lesson.title}</span><Length seconds={lesson.seconds} /></span>
                    )}
                  </li>
                ))}
              </ol>
            </details>
          );
        })}
      </div>
      <Dialog ref={dialog} title={watching?.title ?? "Free preview"} wide onClose={() => setWatching(null)}>
        {watching && <Player lessonId={watching.id} title={watching.title} cover={product} autoplay onEnded={() => {}} />}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4"><p className="text-muted">Like it? The full course has {plural(product.lessons, "lesson")}.</p><div onClick={() => dialog.current?.close()}><EnrolButton product={product} /></div></div>
      </Dialog>
    </>
  );
}

const Length = ({ seconds }: { seconds: number | null }) => (seconds ? <span className="shrink-0 font-mono text-[0.8rem] tabular-nums text-low">{clock(seconds)}</span> : null);
