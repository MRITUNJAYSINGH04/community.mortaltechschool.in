"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import type { Product } from "@/lib/catalog";
import { send } from "@/lib/send";
import { clock } from "@/lib/time";
import { loadYouTube, YT_HOST, type YTPlayer } from "@/lib/youtube-player";
import { Cover, Icon } from "./ui";

const SPEEDS = [1, 1.25, 1.5, 2];
const ENDED = 0, PLAYING = 1, PAUSED = 2; // from the YouTube player API
const position = {
  read: (id: string) => { try { return Number(localStorage.getItem(`mts_at_${id}`)) || 0; } catch { return 0; } },
  save: (id: string, at: number) => { try { localStorage.setItem(`mts_at_${id}`, String(Math.floor(at))); } catch { /* storage is blocked */ } },
};

/**
 * Plays an Unlisted YouTube video inside our own controls. The video ID is fetched only when someone presses play, and only if they are enrolled or the lesson is a free preview.
 * The shield keeps clicks and right-clicks away from YouTube's own links. It is a deterrent, not a lock: see SETUP.md.
 */
export function Player({ lessonId, title, cover, autoplay, onEnded }: { lessonId: string; title: string; cover: Pick<Product, "slug" | "kind" | "track" | "thumbnail">; autoplay: boolean; onEnded: () => void }) {
  const frame = useRef<HTMLDivElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const ended = useRef(onEnded);
  const [phase, setPhase] = useState<"idle" | "loading" | "playing" | "paused" | "ended">("idle");
  const [error, setError] = useState("");
  const [mark, setMark] = useState("");
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [volume, setVolume] = useState(100);
  const [muted, setMuted] = useState(false);
  const [full, setFull] = useState(false);
  useEffect(() => { ended.current = onEnded; });

  const alive = useRef(true);
  const start = useCallback(async () => {
    setPhase("loading");
    setError("");
    const [reply, YT] = await Promise.all([send<{ video: string; mark: string }>("/api/stream/authorize", { lessonId }), loadYouTube().catch(() => null)]);
    if (!alive.current || player.current) return;
    if (!reply.ok || !YT) {
      setError(reply.ok ? "The video player was blocked. Check your ad blocker or network, then try again." : reply.message);
      return setPhase("idle");
    }
    setMark(reply.data.mark);
    const target = document.createElement("div");
    slot.current!.replaceChildren(target);
    const from = position.read(lessonId);
    player.current = new YT.Player(target, {
      host: YT_HOST,
      videoId: reply.data.video,
      width: "100%",
      height: "100%",
      playerVars: { autoplay: 1, controls: 0, modestbranding: 1, rel: 0, showinfo: 0, iv_load_policy: 3, playsinline: 1, disablekb: 1, fs: 0, start: from, origin: location.origin },
      events: {
        onReady: (event: { target: YTPlayer }) => {
          const iframe = event.target.getIframe();
          iframe.tabIndex = -1;
          iframe.title = title;
          setLength(event.target.getDuration());
          event.target.playVideo();
        },
        onStateChange: (event: { data: number }) => {
          if (event.data === PLAYING) setPhase("playing");
          else if (event.data === PAUSED) setPhase("paused");
          else if (event.data === ENDED) { setPhase("ended"); position.save(lessonId, 0); ended.current(); }
        },
        onError: () => setError("This video can't be played right now. Email mortaltechschool@gmail.com and tell us which lesson."),
      },
    });
  }, [lessonId, title]);

  useEffect(() => {
    alive.current = true;
    if (autoplay) void start();
    const timer = setInterval(() => {
      const p = player.current;
      if (!p?.getCurrentTime) return;
      const now = p.getCurrentTime();
      setTime(now);
      setLength(p.getDuration() || 0);
      if (now > 5 && now < p.getDuration() - 15) position.save(lessonId, now);
    }, 500);
    const track = () => setFull(document.fullscreenElement === frame.current);
    document.addEventListener("fullscreenchange", track);
    return () => {
      alive.current = false;
      clearInterval(timer);
      document.removeEventListener("fullscreenchange", track);
      player.current?.destroy?.();
      player.current = null;
    };
    // A new lesson remounts this component, so this runs once per lesson.
  }, []);

  const toggle = () => {
    if (!player.current) return phase === "loading" ? undefined : void start();
    if (phase === "playing") player.current.pauseVideo();
    else player.current.playVideo();
  };
  const seek = (to: number) => {
    if (!player.current) return;
    const at = Math.min(Math.max(0, to), length);
    player.current.seekTo(at, true);
    setTime(at);
  };
  const changeVolume = (to: number) => {
    const level = Math.min(100, Math.max(0, to));
    setVolume(level);
    setMuted(level === 0);
    player.current?.setVolume(level);
    if (level) player.current?.unMute();
  };
  const toggleMute = () => { if (muted) player.current?.unMute(); else player.current?.mute(); setMuted(!muted); };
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
      <div className={`relative select-none overflow-hidden ${full ? "min-h-0 flex-1" : "aspect-video"}`}>
        <div ref={slot} className="pointer-events-none absolute inset-0 [&>iframe]:size-full" />
        {/* The shield: every click and right-click lands here, never on YouTube's page. */}
        <button type="button" tabIndex={-1} aria-hidden="true" onClick={toggle} onDoubleClick={toggleFull} className="absolute inset-0 cursor-default" />
        {mark && <span aria-hidden="true" className="watermark pointer-events-none absolute max-w-[60%] truncate font-mono text-[clamp(0.6rem,1.4vw,0.85rem)] text-white/50 [text-shadow:0_0_2px_rgb(0_0_0/0.9),0_0_4px_rgb(0_0_0/0.5)]">{mark}</span>}
        {(!started || phase === "ended" || error) && (
          <div className="absolute inset-0 bg-canvas">
            <Cover slug={cover.slug} kind={cover.kind} track={cover.track} thumbnail={cover.thumbnail} className={`absolute inset-0 size-full object-cover ${phase === "loading" ? "animate-pulse" : ""} ${error || phase === "ended" ? "opacity-25" : ""}`} />
            {phase === "loading" ? <p role="status" className="sr-only">Loading the video</p> : error || phase === "ended" ? (
              <div className="absolute inset-0 grid place-content-center justify-items-center gap-4 p-6 text-center">
                {error ? <p role="alert" className="max-w-sm">{error}</p> : <p className="font-display text-xl font-bold">Lesson finished</p>}
                <button type="button" className="btn bg-canvas" onClick={() => { if (error) { player.current?.destroy?.(); player.current = null; void start(); } else toggle(); }}>{error ? "Try again" : "Watch again"}</button>
              </div>
            ) : (
              <button type="button" aria-label="Play lesson" onClick={toggle} className="group absolute inset-0 grid w-full place-items-center">
                <span className="grid size-16 place-items-center rounded-full bg-signal text-canvas transition-transform group-hover:scale-105 sm:size-[76px]"><Icon name="play" className="size-8" /></span>
              </button>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-1 gap-y-1 border-t border-line bg-surface px-3 py-2 sm:gap-x-3">
        <Control label={phase === "playing" ? "Pause" : "Play"} onClick={toggle}><Icon name={phase === "playing" ? "pause" : "play"} /></Control>
        <input type="range" aria-label="Position" aria-valuetext={`${clock(time)} of ${clock(length)}`} min={0} max={Math.max(1, Math.floor(length))} value={Math.floor(time)} disabled={!started}
          onChange={(e) => seek(Number(e.target.value))} className="order-first h-6 w-full accent-signal sm:order-none sm:w-auto sm:min-w-0 sm:flex-1" />
        <span className="font-mono text-sm tabular-nums text-muted">{clock(time)} / {clock(length)}</span>
        <select aria-label="Playback speed" value={speed} onChange={(e) => { setSpeed(Number(e.target.value)); player.current?.setPlaybackRate(Number(e.target.value)); }} className="ml-auto h-10 rounded-md bg-surface px-1 font-mono text-sm sm:ml-0">
          {SPEEDS.map((s) => <option key={s} value={s}>{s}x</option>)}
        </select>
        <Control label={muted ? "Unmute" : "Mute"} onClick={toggleMute}><Icon name={muted ? "muted" : "volume"} /></Control>
        <input type="range" aria-label="Volume" min={0} max={100} value={muted ? 0 : volume} onChange={(e) => changeVolume(Number(e.target.value))} className="hidden h-6 w-20 accent-signal sm:block" />
        <Control label={full ? "Leave full screen" : "Full screen"} onClick={toggleFull}><Icon name={full ? "shrink" : "expand"} /></Control>
      </div>
    </div>
  );
}

const Control = ({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) => (
  <button type="button" aria-label={label} title={label} onClick={onClick} className="grid size-10 place-items-center rounded-lg text-muted hover:bg-raised hover:text-ink">{children}</button>
);
