/* The video player. It wraps YouTube, Vimeo, Google Drive and MP4 in one set of controls. */
"use client";

import { useCallback, useEffect, useImperativeHandle, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import type { Product } from "@/lib/catalog";
import { openMedia, type Media, type Phase, type Source } from "@/lib/media-player";
import { send } from "@/lib/send";
import { clock } from "@/lib/time";
import { glide } from "@/lib/glide";
import { Cover, Icon } from "./ui";

const SPEEDS = [1, 1.25, 1.5, 2];
const position = {
  read: (id: string) => { try { return Number(localStorage.getItem(`mts_at_${id}`)) || 0; } catch { return 0; } },
  save: (id: string, at: number) => { try { localStorage.setItem(`mts_at_${id}`, String(Math.floor(at))); } catch { /* storage is blocked */ } },
};

/** Lets the notes under a video read its position and jump to one. */
export type PlayerHandle = { time: () => number | null; jump: (seconds: number) => void; pause: () => void };

/**
 * Plays a lesson inside our own controls. The video is asked for only when someone presses play, and only sent if they are enrolled or the lesson is a free preview.
 * The shield keeps clicks and right-clicks away from the video itself. It is a deterrent, not a lock: see SETUP.md.
 */
export function Player({ lessonId, title, cover, autoplay, onEnded, handle }: {
  lessonId: string; title: string; cover: Pick<Product, "slug" | "kind" | "track" | "thumbnail">; autoplay: boolean; onEnded: () => void; handle?: RefObject<PlayerHandle | null>;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const player = useRef<Media | null>(null);
  const ended = useRef(onEnded);
  const [phase, setPhase] = useState<"idle" | "loading" | Phase>("idle");
  const [error, setError] = useState("");
  const [mark, setMark] = useState("");
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [volume, setVolume] = useState(100);
  const [muted, setMuted] = useState(false);
  const [full, setFull] = useState(false);
  useEffect(() => { ended.current = onEnded; });

  // A video that never starts would otherwise show the cover for ever. If it starts after all, the message goes away again.
  useEffect(() => {
    if (phase !== "loading") return;
    const timer = setTimeout(() => { setError("This is taking longer than it should. Check your connection, then try again."); setPhase("idle"); }, 20_000);
    return () => clearTimeout(timer);
  }, [phase]);

  const alive = useRef(true);
  const start = useCallback(async (from = position.read(lessonId)) => {
    setPhase("loading");
    setError("");
    const reply = await send<Source & { mark: string }>("/api/stream/authorize", { lessonId });
    if (!alive.current || player.current) return;
    if (!reply.ok) { setError(reply.message); return setPhase("idle"); }
    setMark(reply.data.mark);
    try {
      const media = await openMedia(reply.data, slot.current!, title, from, {
        onPhase: (next) => { if (!alive.current) return; setPhase(next); if (next === "playing") setError(""); if (next === "ended") { position.save(lessonId, 0); ended.current(); } },
        onError: () => setError("This video can't be played right now. Email mortaltechschool@gmail.com and tell us which lesson."),
      });
      if (alive.current) player.current = media; else media.destroy();
    } catch {
      if (!alive.current) return;
      setError("The video player was blocked. Check your ad blocker or network, then try again.");
      setPhase("idle");
    }
  }, [lessonId, title]);

  useImperativeHandle(handle, () => ({
    time: () => player.current?.time() ?? null,
    pause: () => player.current?.pause(),
    jump: (seconds) => { if (player.current) { player.current.seek(seconds); player.current.play(); } else void start(seconds); frame.current?.scrollIntoView({ block: "nearest", behavior: glide() }); },
  }), [start]);

  useEffect(() => {
    alive.current = true;
    const begin = autoplay ? setTimeout(() => void start()) : undefined;
    const timer = setInterval(() => {
      const p = player.current;
      if (!p) return;
      const now = p.time();
      setTime(now);
      setLength(p.length());
      if (now > 5 && now < p.length() - 15) position.save(lessonId, now);
    }, 500);
    const track = () => setFull(document.fullscreenElement === frame.current);
    document.addEventListener("fullscreenchange", track);
    return () => {
      alive.current = false;
      clearTimeout(begin);
      clearInterval(timer);
      document.removeEventListener("fullscreenchange", track);
      player.current?.destroy();
      player.current = null;
    };
    // A new lesson remounts this component, so this runs once per lesson.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggle = () => {
    if (!player.current) return phase === "loading" ? undefined : void start();
    if (phase === "playing") player.current.pause();
    else player.current.play();
  };
  const seek = (to: number) => {
    if (!player.current) return;
    const at = Math.min(Math.max(0, to), length);
    player.current.seek(at);
    setTime(at);
  };
  const changeVolume = (to: number) => {
    const level = Math.min(100, Math.max(0, to));
    setVolume(level);
    setMuted(level === 0);
    player.current?.volume(level);
    if (level) player.current?.muted(false);
  };
  const toggleMute = () => { player.current?.muted(!muted); setMuted(!muted); };
  const toggleFull = () => {
    if (full) {
      if (document.fullscreenElement) void document.exitFullscreen();
      return setFull(false);
    }
    // iPhones and some embedded browsers can't make the player fullscreen, so fill the window instead.
    const fill = () => { if (alive.current && !document.fullscreenElement) setFull(true); };
    if (!frame.current?.requestFullscreen) return fill();
    frame.current.requestFullscreen().catch(fill);
    setTimeout(fill, 800);
  };

  function onKey(event: KeyboardEvent) {
    const key = event.key.toLowerCase();
    if (key === "f12" || ((event.ctrlKey || event.metaKey) && ((event.shiftKey && ["i", "j", "c"].includes(key)) || key === "u"))) return event.preventDefault();
    if (event.ctrlKey || event.metaKey || event.altKey || (event.target as HTMLElement).closest("select")) return;
    const onButton = (event.target as HTMLElement).closest("button");
    const onSlider = (event.target as HTMLElement).closest("input");
    if ((key === " " && !onButton) || key === "k") toggle();
    else if (key === "arrowleft" && !onSlider) seek(time - 5);
    else if (key === "arrowright" && !onSlider) seek(time + 5);
    else if (key === "m") toggleMute();
    else if (key === "f") toggleFull();
    else if (key === "escape" && full && !document.fullscreenElement) setFull(false);
    else return;
    event.preventDefault();
  }

  const started = phase !== "idle" && phase !== "loading";
  return (
    <div ref={frame} role="region" aria-label={`Video: ${title}`} onKeyDown={onKey} onContextMenu={(e) => e.preventDefault()}
      className={`flex flex-col bg-black ${full ? "fixed inset-0 z-50" : "panel overflow-hidden"}`}>
      <div className={`relative select-none overflow-hidden ${full ? "min-h-0 flex-1" : "aspect-video short:max-h-[calc(100dvh-3.75rem)]"}`}>
        <div ref={slot} className="pointer-events-none absolute inset-0 [&>*]:size-full" />
        {/* The shield: every click and right-click lands here, never on the video's own page. */}
        <button type="button" tabIndex={-1} aria-hidden="true" onClick={toggle} onDoubleClick={toggleFull} className="absolute inset-0 cursor-default" />
        {mark && <span aria-hidden="true" className="watermark pointer-events-none absolute max-w-[60%] truncate font-mono text-[clamp(0.6rem,1.4vw,0.85rem)] text-white/50 [text-shadow:0_0_2px_rgb(0_0_0/0.9),0_0_4px_rgb(0_0_0/0.5)]">{mark}</span>}
        {(!started || phase === "ended" || error) && (
          <div className="absolute inset-0 bg-canvas">
            <Cover slug={cover.slug} kind={cover.kind} track={cover.track} thumbnail={cover.thumbnail} className={`absolute inset-0 size-full object-cover ${phase === "loading" ? "animate-pulse" : ""} ${error || phase === "ended" ? "opacity-25" : ""}`} />
            {phase === "loading" ? <p role="status" className="sr-only">Loading the video</p> : error || phase === "ended" ? (
              <div className="absolute inset-0 grid place-content-center justify-items-center gap-4 p-6 text-center">
                {error ? <p role="alert" className="max-w-sm">{error}</p> : <p className="font-display text-xl font-semibold">Lesson finished</p>}
                <button type="button" className="btn bg-canvas" onClick={() => { if (error) { player.current?.destroy(); player.current = null; void start(); } else toggle(); }}>{error ? "Try again" : "Watch again"}</button>
              </div>
            ) : (
              <button type="button" aria-label="Play lesson" onClick={toggle} className="group absolute inset-0 grid w-full place-items-center">
                <span className="grid size-16 place-items-center rounded-[6px] bg-signal text-canvas transition-transform group-hover:scale-105 sm:size-[76px]"><Icon name="play" className="size-8" /></span>
              </button>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-y-1 border-t border-line bg-surface px-3 py-2 sm:gap-x-3">
        <Control label={phase === "playing" ? "Pause" : "Play"} onClick={toggle}><Icon name={phase === "playing" ? "pause" : "play"} /></Control>
        <input type="range" aria-label="Position" aria-valuetext={`${clock(time)} of ${clock(length)}`} min={0} max={Math.max(1, Math.floor(length))} value={Math.floor(time)} disabled={!started}
          onChange={(e) => seek(Number(e.target.value))} className="order-first h-9 w-full accent-signal sm:h-6 sm:order-none sm:w-auto sm:min-w-0 sm:flex-1" />
        <span className="whitespace-nowrap font-mono text-xs tabular-nums text-muted sm:text-sm">{clock(time)} / {clock(length)}</span>
        <select aria-label="Playback speed" value={speed} onChange={(e) => { setSpeed(Number(e.target.value)); player.current?.speed(Number(e.target.value)); }} className="ml-auto h-11 max-sm:w-16 rounded-md lg:h-10 bg-surface px-1 font-mono text-sm sm:ml-0">
          {SPEEDS.map((s) => <option key={s} value={s}>{s}x</option>)}
        </select>
        {/* A phone has its own volume keys, so the button only shows there when there is sound to turn back on. */}
        <span className={muted ? "" : "max-sm:hidden"}><Control label={muted ? "Unmute" : "Mute"} onClick={toggleMute}><Icon name={muted ? "muted" : "volume"} /></Control></span>
        <input type="range" aria-label="Volume" min={0} max={100} value={muted ? 0 : volume} onChange={(e) => changeVolume(Number(e.target.value))} className="hidden h-6 w-20 accent-signal sm:block" />
        <Control label={full ? "Leave full screen" : "Full screen"} onClick={toggleFull}><Icon name={full ? "shrink" : "expand"} /></Control>
      </div>
    </div>
  );
}

const Control = ({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) => (
  <button type="button" aria-label={label} title={label} onClick={onClick} className="grid size-11 place-items-center lg:size-10 rounded-lg text-muted hover:bg-raised hover:text-ink">{children}</button>
);
