/** YouTube's own player script, loaded once and only when a video is needed. */
export type YTPlayer = {
  playVideo(): void; pauseVideo(): void; seekTo(seconds: number, allowAhead: boolean): void; getCurrentTime(): number; getDuration(): number;
  setVolume(volume: number): void; mute(): void; unMute(): void; setPlaybackRate(rate: number): void; getIframe(): HTMLIFrameElement; destroy(): void;
};
type YTApi = { Player: new (element: HTMLElement, options: Record<string, unknown>) => YTPlayer };
declare global {
  interface Window { YT?: YTApi; onYouTubeIframeAPIReady?: () => void }
}
export const YT_HOST = "https://www.youtube-nocookie.com";

let api: Promise<YTApi> | null = null;
export function loadYouTube(): Promise<YTApi> {
  return (api ??= new Promise((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT);
    window.onYouTubeIframeAPIReady = () => resolve(window.YT!);
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = () => { api = null; script.remove(); reject(new Error("blocked")); };
    document.head.append(script);
  }));
}

export type VideoCheck = { seconds: number } | { problem: string };

/** Puts a video in `place` and reports its length, or why students wouldn't be able to watch it. Call the result to remove it. */
export function checkVideo(place: HTMLElement, video: string, report: (result: VideoCheck) => void): () => void {
  let player: YTPlayer | undefined, over = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const finish = (result: VideoCheck) => { if (!over) { over = true; clearTimeout(timer); report(result); } };
  const target = document.createElement("div");
  place.replaceChildren(target);
  timer = setTimeout(() => finish({ problem: "YouTube didn't answer, so we don't know this video's length yet." }), 15_000);
  loadYouTube().then((YT) => {
    if (over) return;
    const read = (p: YTPlayer) => { const seconds = Math.round(p.getDuration?.() || 0); if (seconds > 0) finish({ seconds }); else if (!over) setTimeout(() => read(p), 400); };
    player = new YT.Player(target, {
      host: YT_HOST, videoId: video, width: "100%", height: "100%", playerVars: { rel: 0, playsinline: 1, origin: location.origin },
      events: {
        onReady: (event: { target: YTPlayer }) => read(event.target),
        onError: (event: { data: number }) => finish({ problem: [101, 150].includes(event.data) ? "YouTube won't let this video play on other sites. Turn on “Allow embedding” in YouTube Studio." : "YouTube can't open this video. Check the link, and that it's Unlisted, not Private." }),
      },
    });
  }, () => finish({ problem: "YouTube was blocked, so we couldn't check this video. Turn off your ad blocker for this page." }));
  return () => { over = true; clearTimeout(timer); player?.destroy?.(); place.replaceChildren(); };
}

/** Finds the length of many videos, three at a time, out of sight. */
export async function readLengths(videos: string[], found: (video: string, seconds: number) => void): Promise<void> {
  const queue = [...new Set(videos)];
  await Promise.all([0, 1, 2].map(async () => {
    for (let video = queue.shift(); video; video = queue.shift()) {
      const id = video;
      const place = document.createElement("div");
      place.style.cssText = "position:fixed;left:-9999px;top:0;width:320px;height:180px";
      document.body.append(place);
      await new Promise<void>((resolve) => {
        const remove = checkVideo(place, id, (result) => { if ("seconds" in result) found(id, result.seconds); setTimeout(() => { remove(); place.remove(); resolve(); }); });
      });
    }
  }));
}
