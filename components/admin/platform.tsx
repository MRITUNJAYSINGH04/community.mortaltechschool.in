/* The logo of a social platform, and an account's picture. */
"use client";

import type { Platform } from "@/lib/social";

const PATHS: Record<Platform, string> = {
  instagram: "M7.500 2.500h9a5 5 0 0 1 5 5v9a5 5 0 0 1-5 5h-9a5 5 0 0 1-5-5v-9a5 5 0 0 1 5-5zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM17.300 6.700v.010",
  facebook: "M14 21v-8h2.800l.500-3.300H14V7.800c0-1 .400-1.700 1.800-1.700h1.600V3.200C17 3.100 16.200 3 15.200 3c-2.700 0-4.500 1.600-4.500 4.400v2.300H7.800V13h2.900v8z",
  youtube: "M21.500 8a3 3 0 0 0-2.100-2.100C17.500 5.400 12 5.400 12 5.400s-5.500 0-7.400.500A3 3 0 0 0 2.500 8 31 31 0 0 0 2 12a31 31 0 0 0 .500 4 3 3 0 0 0 2.100 2.100c1.900.500 7.400.500 7.400.500s5.500 0 7.400-.500a3 3 0 0 0 2.100-2.100 31 31 0 0 0 .500-4 31 31 0 0 0-.500-4zM10 15.200V8.800l5.300 3.200z",
  linkedin: "M4 9.500v11M4 4v.010M9.500 20.500v-11M9.500 14a4 4 0 0 1 8-.500v7",
};
export const PlatformIcon = ({ platform, className = "size-5" }: { platform: Platform; className?: string }) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.700" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`shrink-0 ${className}`}><path d={PATHS[platform]} /></svg>;

export const Face = ({ name, avatar, platform }: { name: string; avatar: string; platform: Platform }) => (
  <span className="relative shrink-0">
    <span aria-hidden="true" className="grid size-10 place-items-center rounded-full bg-raised font-semibold">{name.slice(0, 1).toUpperCase()}</span>
    {/* The letter stays behind the picture, because platforms let their picture links run out. */}
    {/* eslint-disable-next-line @next/next/no-img-element -- it comes from the platform */}
    {avatar && <img src={avatar} alt="" referrerPolicy="no-referrer" ref={(img) => { if (img?.complete && !img.naturalWidth) img.hidden = true; }} onError={(e) => { e.currentTarget.hidden = true; }} className="absolute inset-0 size-10 rounded-full object-cover [&[hidden]]:hidden" />}
    <span className="absolute -bottom-1 -right-1 grid size-5 place-items-center rounded-full bg-canvas"><PlatformIcon platform={platform} className="size-3.5" /></span>
  </span>
);
