/* The small pieces used everywhere: icons, logo, covers, progress bars and badges. */
import type { ReactNode } from "react";
import { levelName, type Kind, type Level, type TrackId } from "@/lib/catalog";
import { coverArt } from "@/lib/cover-art";
import { LOGO } from "@/lib/site";
import type { SiteContent } from "@/lib/site-content";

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
  text: <path d="M5 6h14M5 11h14M5 16h9" />,
  lab: <><rect x="3" y="4" width="18" height="16" rx="1.5" /><path d="m7 9 3 3-3 3M13 15h4" /></>,
  link: <><path d="M14 4h6v6M20 4l-9 9" /><path d="M18 14v6H4V6h6" /></>,
  award: <><circle cx="12" cy="9" r="6" /><path d="m8.5 14-1.5 7 5-2.6 5 2.6-1.5-7M9.6 9l1.7 1.7 3.1-3.2" /></>,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  up: <path d="m6 15 6-6 6 6" />,
  volume: <><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" /><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" /></>,
  muted: <><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" /><path d="m16 9.5 5 5m0-5-5 5" /></>,
  expand: <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />,
  youtube: <><rect x="2.5" y="5.5" width="19" height="13" rx="4" /><path d="m10.3 9.3 4.6 2.7-4.6 2.7z" fill="currentColor" /></>,
  instagram: <><rect x="3.5" y="3.5" width="17" height="17" rx="5" /><circle cx="12" cy="12" r="4" /><path d="M16.8 7.2h.01" strokeWidth="2.6" /></>,
  telegram: <path d="M21 4 3 11.2l5.6 2 2.2 6.3 3.1-4 5 3.7zM8.6 13.2 21 4" />,
  whatsapp: <><path d="M4 20l1.3-4.2A8.2 8.2 0 1 1 8.4 19z" /><path d="M9 8.6c.2 3.2 2.9 6 6.2 6.4l1-1.7-2.2-1.1-.9.9c-1-.5-1.800-1.300-2.300-2.300l.9-.9L10.600 7.700z" fill="currentColor" stroke="none" /></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></>,
  shrink: <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />,
} satisfies Record<string, ReactNode>;

export const Icon = ({ name, className = "size-5" }: { name: keyof typeof PATHS; className?: string }) => (
  <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{PATHS[name]}</svg>
);

export const LogoMark = ({ className = "size-9" }: { className?: string }) => (
  <svg viewBox="0 0 100 100" className={`shrink-0 ${className}`} aria-hidden="true"><circle cx="50" cy="50" r="50" fill={LOGO.ring} /><circle cx="50" cy="50" r={LOGO.radius} fill={LOGO.disc} /><path d={LOGO.blocks} fill="#fff" /></svg>
);

export const Logo = ({ short }: { short?: boolean }) => (
  <span className="flex min-h-11 items-center gap-2.5 whitespace-nowrap font-display text-[1.1rem] font-semibold tracking-[-0.015em]"><LogoMark /><span className={short ? "max-sm:text-[1rem] max-[379px]:sr-only" : ""}>Mortal Tech School</span></span>
);

/** Your own thumbnail if there is one, otherwise a drawing made for the course. */
export function Cover({ slug, kind, track, thumbnail = "", className = "" }: { slug: string; kind: Kind; track: TrackId | null; thumbnail?: string; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- the address can be on any host, so Next's image service can't be used
  if (thumbnail) return <img src={thumbnail} alt="" loading="lazy" className={`aspect-video w-full bg-[#08090b] object-cover ${className}`} />;
  return (
    <svg viewBox="0 0 640 360" fill="none" aria-hidden="true" className={`block aspect-video w-full bg-[#08090b] font-mono ${className}`} dangerouslySetInnerHTML={{ __html: coverArt(slug, kind, track) }} />
  );
}

export function LevelBadge({ level }: { level: Level }) {
  const steps = level === "Beginner" ? 1 : level === "Intermediate" ? 2 : 3;
  return (
    <span className="inline-flex items-center gap-2 text-[0.8rem] font-semibold">
      <span className="flex items-end gap-0.5" aria-hidden="true">{["h-[5px]", "h-2", "h-[11px]"].map((h, i) => <span key={h} className={`w-[3px] rounded-[1px] ${h} ${i < steps ? "bg-ink" : "bg-edge"}`} />)}</span>
      {levelName(level)}
    </span>
  );
}

type Who = Pick<SiteContent["instructor"], "name" | "role" | "photo">;

export function Avatar({ who, large }: { who: Who; large?: boolean }) {
  const size = large ? "size-20 text-2xl" : "size-10 text-sm";
  if (who.photo)
    // eslint-disable-next-line @next/next/no-img-element -- can be on any host
    return <img src={who.photo} alt="" className={`shrink-0 rounded-[4px] border border-edge object-cover ${size}`} />;
  return <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-[4px] border border-edge bg-raised font-display font-semibold ${size}`}>{who.name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("")}</span>;
}

export const Instructor = ({ who }: { who: Who }) => (
  <span className="flex items-center gap-3">
    <Avatar who={who} />
    <span><span className="block font-semibold leading-snug">{who.name}</span><span className="block text-[0.8rem] text-low">{who.role.split(",")[0]}</span></span>
  </span>
);

export const Progress = ({ done, total, label }: { done: number; total: number; label: string }) => (
  <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} className="h-1 overflow-hidden bg-white/10">
    <div className="h-full origin-left bg-signal transition-transform duration-300" style={{ transform: `scaleX(${total ? done / total : 0})` }} />
  </div>
);

export const CheckItem = ({ children }: { children: ReactNode }) => <li className="flex gap-3"><Icon name="check" className="mt-[3px] size-[18px] text-ok" /><span>{children}</span></li>;

/** A square tick: filled when done. */
export const Tick = ({ on }: { on: boolean }) => (
  <span aria-hidden="true" className={`grid size-5 shrink-0 place-items-center rounded-[4px] border-[1.5px] ${on ? "border-ok bg-ok text-canvas" : "border-edge"}`}>{on && <Icon name="check" className="size-3 stroke-[3.5]" />}</span>
);

const TONES = { ok: "text-ok", ai: "text-ai", agents: "text-agents", low: "text-low", warn: "text-warn" };

/** A short fact about this part of the page, with a coloured dot. */
export const Status = ({ children, tone = "low", className = "" }: { children: ReactNode; tone?: keyof typeof TONES; className?: string }) => <span className={`status ${TONES[tone]} ${className}`}>{children}</span>;
