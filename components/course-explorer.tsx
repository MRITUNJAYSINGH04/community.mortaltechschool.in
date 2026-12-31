"use client";

import Link from "next/link";
import { useState } from "react";
import { LESSON_NAMES, plural, TRACK_NAMES, type Product } from "@/lib/catalog";
import { Icon } from "./ui";

/** Look through any course's modules and lessons without leaving the page. */
export function CourseExplorer({ courses }: { courses: Product[] }) {
  const [slug, setSlug] = useState(courses[0]!.slug);
  const [open, setOpen] = useState(0);
  const course = courses.find((c) => c.slug === slug)!;
  const current = course.modules[open];
  const choose = (next: string) => { setSlug(next); setOpen(0); };
  return (
    <div className="grid border border-line bg-surface lg:grid-cols-[17rem_minmax(0,1fr)_minmax(0,1fr)]" data-piece>
      <label className="border-b border-line p-4 lg:hidden"><span className="label">Course</span><select className="field" value={slug} onChange={(e) => choose(e.target.value)}>{courses.map((c) => <option key={c.slug} value={c.slug}>{c.title}</option>)}</select></label>
      <ul className="max-lg:hidden" aria-label="Courses">
        {courses.map((c) => (
          <li key={c.slug} className="border-b border-line last:border-0">
            <button type="button" aria-pressed={c.slug === slug} onClick={() => choose(c.slug)} className="block w-full px-5 py-3.5 text-left transition-colors hover:bg-raised aria-pressed:bg-raised aria-pressed:shadow-[inset_2px_0_0_var(--color-signal)]">
              <span className="block text-[0.95rem] font-semibold leading-snug">{c.title}</span><span className="mt-0.5 block text-[0.8rem] text-low">{c.track ? TRACK_NAMES[c.track] : "Course"}</span>
            </button>
          </li>
        ))}
      </ul>
      <ol key={slug} className="build thin-scroll max-h-[34rem] overflow-y-auto border-line lg:border-l" aria-label={`Modules in ${course.title}`}>
        {course.modules.map((m, i) => (
          <li key={i} className="border-b border-line last:border-0">
            <button type="button" aria-pressed={i === open} onClick={() => setOpen(i)} className="flex w-full items-center gap-4 px-5 py-3.5 text-left text-muted transition-colors hover:bg-raised hover:text-ink aria-pressed:bg-raised aria-pressed:text-ink">
              <span className="w-5 shrink-0 font-mono text-[0.8rem] text-low">{i + 1}</span><span className="min-w-0 flex-1 text-[0.95rem] font-medium leading-snug">{m.title}</span><span className="shrink-0 font-mono text-[0.8rem] text-low">{m.lessons.length}</span>
            </button>
          </li>
        ))}
      </ol>
      <div className="flex max-h-[34rem] flex-col border-line max-lg:border-t lg:border-l">
        <ol key={`${slug}-${open}`} className="build thin-scroll min-h-0 flex-1 overflow-y-auto px-5 py-3" aria-label={current ? `Lessons in ${current.title}` : "Lessons"}>
          {current?.lessons.map((l, i) => (
            <li key={i} className="flex items-baseline gap-3 py-1.5 text-[0.92rem] text-muted"><span aria-hidden="true" className="size-1 shrink-0 -translate-y-0.5 bg-edge" /><span className="min-w-0 flex-1">{l.title}</span>{l.preview ? <span className="text-xs font-semibold text-ok">Free preview</span> : l.kind !== "video" && <span className="text-xs text-low">{LESSON_NAMES[l.kind]}</span>}</li>
          ))}
        </ol>
        <Link href={`/courses/${course.slug}`} className="flex min-h-14 items-center justify-between gap-4 border-t border-line px-5 font-semibold transition-colors hover:bg-raised">{course.waitlist ? "See the plan" : "See the course"}<span className="flex items-center gap-3 text-sm font-normal text-low">{plural(course.modules.length, "module")}, {plural(course.lessons, "lesson")}<Icon name="chevron" className="size-4 -rotate-90 text-ink" /></span></Link>
      </div>
    </div>
  );
}
