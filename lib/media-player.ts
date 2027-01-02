/* Gives YouTube, Vimeo and plain video files the same controls. */
import { loadYouTube, YT_HOST, type YTPlayer } from "./youtube-player.ts";

/** What /api/stream/authorize sends. `file` is an address on our own site. */
export type Source = { type: "youtube" | "file"; video: string } | { type: "vimeo"; video: string; hash?: string };
export type Phase = "playing" | "paused" | "ended";
type Events = { onPhase: (phase: Phase) => void; onError: () => void };

/** The same few controls for every kind of video, so the player around them doesn't need to know which one it has. */
export type Media = {
  play(): void; pause(): void; seek(seconds: number): void; time(): number; length(): number;
  volume(level: number): void; muted(on: boolean): void; speed(rate: number): void; destroy(): void;
};

export const openMedia = (source: Source, place: HTMLElement, title: string, from: number, events: Events): Promise<Media> =>
  source.type === "youtube" ? youTube(atob(source.video.replaceAll("-", "+").replaceAll("_", "/")), place, title, from, events) : source.type === "vimeo" ? vimeo(source, place, title, from, events) : file(source.video, place, title, from, events);

async function youTube(video: string, place: HTMLElement, title: string, from: number, { onPhase, onError }: Events): Promise<Media> {
  const YT = await loadYouTube();
  const target = document.createElement("div");
  place.replaceChildren(target);
  const PHASES: Record<number, Phase> = { 0: "ended", 1: "playing", 2: "paused" };
  const player: YTPlayer = new YT.Player(target, {
    host: YT_HOST, videoId: video, width: "100%", height: "100%",
    playerVars: { autoplay: 1, controls: 0, modestbranding: 1, rel: 0, showinfo: 0, iv_load_policy: 3, playsinline: 1, disablekb: 1, fs: 0, start: Math.floor(from), origin: location.origin },
    events: {
      onReady: (event: { target: YTPlayer }) => { const frame = event.target.getIframe(); frame.tabIndex = -1; frame.title = title; event.target.playVideo(); },
      onStateChange: (event: { data: number }) => { const phase = PHASES[event.data]; if (phase) onPhase(phase); },
      onError,
    },
  });
  // YouTube adds these functions only once its frame has loaded.
  return {
    play: () => player.playVideo?.(), pause: () => player.pauseVideo?.(), seek: (s) => player.seekTo?.(s, true), time: () => player.getCurrentTime?.() ?? 0, length: () => player.getDuration?.() || 0,
    volume: (level) => player.setVolume?.(level), muted: (on) => (on ? player.mute?.() : player.unMute?.()), speed: (rate) => player.setPlaybackRate?.(rate), destroy: () => player.destroy?.(),
  };
}

type VimeoPlayer = {
  on(event: string, handler: (data: { seconds: number; duration: number }) => void): void; play(): Promise<void>; pause(): Promise<void>; setCurrentTime(seconds: number): Promise<number>; getDuration(): Promise<number>;
  setVolume(level: number): Promise<number>; setMuted(on: boolean): Promise<boolean>; setPlaybackRate(rate: number): Promise<number>; destroy(): Promise<void>;
};
declare global {
  interface Window { Vimeo?: { Player: new (frame: HTMLIFrameElement) => VimeoPlayer } }
}

let vimeoScript: Promise<void> | null = null;
const loadVimeo = () =>
  (vimeoScript ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://player.vimeo.com/api/player.js";
    script.onload = () => resolve();
    script.onerror = () => { vimeoScript = null; script.remove(); reject(new Error("blocked")); };
    document.head.append(script);
  }));

async function vimeo({ video, hash }: { video: string; hash?: string }, place: HTMLElement, title: string, from: number, { onPhase, onError }: Events): Promise<Media> {
  await loadVimeo();
  const frame = document.createElement("iframe");
  frame.src = `https://player.vimeo.com/video/${video}?${new URLSearchParams({ ...(hash && { h: hash }), controls: "0", title: "0", byline: "0", portrait: "0", dnt: "1", autoplay: "1", keyboard: "0" })}`;
  frame.allow = "autoplay; encrypted-media";
  frame.tabIndex = -1;
  frame.title = title;
  place.replaceChildren(frame);
  const player = new window.Vimeo!.Player(frame);
  let now = from, length = 0;
  player.on("timeupdate", (data) => { now = data.seconds; length = data.duration; });
  player.on("play", () => onPhase("playing"));
  player.on("pause", () => { if (!length || now < length - 0.5) onPhase("paused"); });
  player.on("ended", () => onPhase("ended"));
  player.on("error", onError);
  const quiet = () => {}; // a browser that blocks autoplay rejects the promise; the visitor just presses play
  player.getDuration().then((seconds) => { length = seconds; if (from) void player.setCurrentTime(from).catch(quiet); }, onError);
  return {
    play: () => void player.play().catch(quiet), pause: () => void player.pause().catch(quiet), seek: (s) => { now = s; void player.setCurrentTime(s).catch(quiet); }, time: () => now, length: () => length,
    volume: (level) => void player.setVolume(level / 100).catch(quiet), muted: (on) => void player.setMuted(on).catch(quiet), speed: (rate) => void player.setPlaybackRate(rate).catch(quiet), destroy: () => void player.destroy().catch(quiet),
  };
}

async function file(address: string, place: HTMLElement, title: string, from: number, { onPhase, onError }: Events): Promise<Media> {
  const video = document.createElement("video");
  video.src = address;
  video.playsInline = true;
  video.disablePictureInPicture = true;
  video.setAttribute("controlslist", "nodownload noremoteplayback");
  video.setAttribute("aria-label", title);
  video.tabIndex = -1;
  video.onplay = () => onPhase("playing");
  video.onpause = () => { if (!video.ended) onPhase("paused"); };
  video.onended = () => onPhase("ended");
  video.onerror = onError;
  video.onloadedmetadata = () => { if (from) video.currentTime = from; };
  place.replaceChildren(video);
  // A browser that blocks autoplay says so here. Then it waits for a press on Play.
  const play = () => void video.play().catch((error: Error) => { if (error.name === "NotAllowedError") onPhase("paused"); });
  play();
  return {
    play, pause: () => video.pause(), seek: (s) => { video.currentTime = s; }, time: () => video.currentTime, length: () => video.duration || 0,
    volume: (level) => { video.volume = level / 100; }, muted: (on) => { video.muted = on; }, speed: (rate) => { video.playbackRate = rate; },
    destroy: () => { video.onerror = null; video.pause(); video.removeAttribute("src"); video.load(); video.remove(); },
  };
}
