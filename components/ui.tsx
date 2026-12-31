import type { ReactNode } from "react";
import { levelName, type Kind, type Level, type TrackId } from "@/lib/catalog";
import { coverArt } from "@/lib/cover-art";
import { INSTRUCTOR } from "@/lib/site";

const PATHS = {
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  chevron: <path d="m6 9 6 6 6-6" />,
  lock: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  watch: <><circle cx="12" cy="12" r="9" /><path d="m10.5 8.8 5 3.2-5 3.2z" fill="currentColor" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7.5V12l3 2" /></>,
  play: <path d="M8 5v14l11-7z" fill="currentColor" />,
  pause: <path d="M8 5v14M16 5v14" strokeWidth="3.5" />,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
  list: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M15 4v16" /></>,
  file: <path d="M6 3h8l4 4v14H6zM14 3v4h4" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  up: <path d="m6 15 6-6 6 6" />,
  volume: <><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" /><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" /></>,
  muted: <><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" /><path d="m16 9.5 5 5m0-5-5 5" /></>,
  expand: <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />,
  shrink: <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />,
} satisfies Record<string, ReactNode>;

export const Icon = ({ name, className = "size-5" }: { name: keyof typeof PATHS; className?: string }) => (
  <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{PATHS[name]}</svg>
);

export const Logo = ({ short }: { short?: boolean }) => (
  <span className="flex items-center gap-2.5 whitespace-nowrap font-display text-[1.06rem] font-bold tracking-[-0.01em]">
    <svg viewBox="0 0 32 32" className="size-[30px] shrink-0" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#131922" />
      <path d="M7 22V10l6 7 6-7v12" fill="none" stroke="#f2f5f8" strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M22.5 22H26" stroke="#00ff85" strokeWidth="2.8" strokeLinecap="round" />
    </svg>
    <span className={short ? "max-sm:sr-only" : ""}>Mortal Tech School</span>
  </span>
);

/** Your own thumbnail if there is one, otherwise a drawing made for the course. */
export function Cover({ slug, kind, track, thumbnail = "", className = "" }: { slug: string; kind: Kind; track: TrackId | null; thumbnail?: string; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- the address can be on any host, so Next's image service can't be used
  if (thumbnail) return <img src={thumbnail} alt="" loading="lazy" className={`aspect-video w-full bg-[#0b1016] object-cover ${className}`} />;
  return (
    <svg viewBox="0 0 640 360" fill="none" aria-hidden="true" className={`block aspect-video w-full bg-[#0b1016] font-mono ${className}`} dangerouslySetInnerHTML={{ __html: coverArt(slug, kind, track) }} />
  );
}

export function LevelBadge({ level }: { level: Level }) {
  const steps = level === "Beginner" ? 1 : level === "Intermediate" ? 2 : 3;
  return (
    <span className="inline-flex items-center gap-2 text-[0.8rem] font-semibold">
      <span className="flex items-end gap-0.5" aria-hidden="true">{["h-[5px]", "h-2", "h-[11px]"].map((h, i) => <span key={h} className={`w-[3px] rounded-[1px] ${h} ${i < steps ? "bg-signal" : "bg-edge"}`} />)}</span>
      {levelName(level)}
    </span>
  );
}

export function Avatar({ large }: { large?: boolean }) {
  const size = large ? "size-20 text-2xl" : "size-10 text-sm";
  if (INSTRUCTOR.photo)
    // eslint-disable-next-line @next/next/no-img-element -- a small local file that needs no resizing
    return <img src={INSTRUCTOR.photo} alt="" className={`shrink-0 rounded-full border border-edge object-cover ${size}`} />;
  return <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-full border border-edge bg-raised font-display font-bold ${size}`}>{INSTRUCTOR.name.split(" ").map((w) => w[0]).join("")}</span>;
}

export const Instructor = () => (
  <span className="flex items-center gap-3">
    <Avatar />
    <span><span className="block font-semibold leading-snug">{INSTRUCTOR.name}</span><span className="block text-[0.8rem] text-low">Founder, {INSTRUCTOR.brand}</span></span>
  </span>
);

export const Progress = ({ done, total, label }: { done: number; total: number; label: string }) => (
  <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} className="h-1.5 overflow-hidden rounded-full bg-white/10">
    <div className="h-full rounded-full bg-signal transition-[width] duration-300" style={{ width: `${total ? Math.round((done / total) * 100) : 0}%` }} />
  </div>
);

export const CheckItem = ({ children }: { children: ReactNode }) => <li className="flex gap-3"><Icon name="check" className="mt-[3px] size-[18px] text-ok" /><span>{children}</span></li>;

/** A round tick: filled when done. */
export const Tick = ({ on }: { on: boolean }) => (
  <span aria-hidden="true" className={`grid size-5 shrink-0 place-items-center rounded-full border-[1.5px] ${on ? "border-ok bg-ok text-canvas" : "border-edge"}`}>{on && <Icon name="check" className="size-3 stroke-[3.5]" />}</span>
);
