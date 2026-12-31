import { INSTRUCTOR } from "@/lib/site";
import { Logo } from "./ui";

/** Used for the previews and for real certificates at /verify. */
export function Certificate({ name, title, lessons, id, date, sample }: { name: string; title: string; lessons?: number; id: string; date?: string; sample?: boolean }) {
  return (
    <figure className="@container relative rounded-md border border-edge bg-surface p-7 sm:p-11">
      <span aria-hidden="true" className="pointer-events-none absolute inset-2 rounded-sm border border-line" />
      <div className="flex items-center justify-between gap-4"><Logo />{sample && <span className="text-xs text-low">Sample</span>}</div>
      <p className="mt-9 text-sm text-low">This certifies that</p>
      <p className="mb-5 mt-1 break-words font-display text-[clamp(1.5rem,7cqw,2.6rem)] font-semibold leading-[1.1] tracking-[-0.02em]">{name}</p>
      <p className="text-sm text-low">completed {lessons ? `all ${lessons} lessons of` : "every lesson of"}</p>
      <p className="font-display text-[clamp(1.05rem,3.2cqw,1.3rem)] font-semibold leading-snug">{title}</p>
      <div className="mt-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-t border-line pt-4 text-sm">
        <span><span className="block font-semibold">{INSTRUCTOR.name}</span><span className="text-xs text-low">Instructor{date && `, ${date}`}</span></span>
        <span className="sm:text-right"><span className="block font-mono">{id}</span><span className="text-xs text-low">mortaltechschool.in/verify</span></span>
      </div>
    </figure>
  );
}
