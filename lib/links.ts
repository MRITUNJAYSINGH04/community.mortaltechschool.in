/* Understands YouTube, Vimeo, Drive and other links that admins paste. */
/** Turns whatever the admin pastes into a bare ID. Returns null when it is not a link we recognise. */
export function parseYouTube(input: string): string | null {
  const text = input.trim();
  if (/^[\w-]{11}$/.test(text)) return text;
  const url = toUrl(text);
  if (!url) return null;
  const host = url.hostname.replace(/^(www|m|music)\./, "");
  const [first, second] = url.pathname.split("/").filter(Boolean);
  const id =
    host === "youtu.be" ? first
    : host === "youtube.com" || host === "youtube-nocookie.com"
      ? first === "watch" ? url.searchParams.get("v") : ["embed", "shorts", "live", "v"].includes(first ?? "") ? second : null
      : null;
  return id && /^[\w-]{11}$/.test(id) ? id : null;
}

export function parseDrive(input: string): string | null {
  const text = input.trim();
  const isId = (id: string | null | undefined): id is string => Boolean(id && /^[\w-]{20,100}$/.test(id));
  if (isId(text)) return text;
  const url = toUrl(text);
  if (!url || !/^(drive|docs)\.google\.com$|^drive\.usercontent\.google\.com$/.test(url.hostname)) return null;
  if (url.pathname.includes("/folders/")) return null; // a folder cannot be downloaded as one file
  const id = url.pathname.match(/\/d\/([\w-]+)/)?.[1] ?? url.searchParams.get("id");
  return isId(id) ? id : null;
}

/**
 * A lesson video, stored as one short string: a bare YouTube ID, "vimeo:<id>" or "vimeo:<id>:<hash>", "drive:<id>", or "mp4:<https link>".
 * Those stored strings are accepted here too, so a saved lesson can be saved again.
 */
export function parseVideo(input: string): string | null {
  const text = input.trim();
  const stored = text.match(/^(vimeo|drive|mp4):(.+)$/);
  if (stored?.[1] === "vimeo") return /^\d+(:[\da-f]+)?$/.test(stored[2]!) ? text : null;
  if (stored?.[1] === "drive") return parseDrive(stored[2]!) && text;
  if (stored?.[1] === "mp4") return parseWeb(stored[2]!) && text;
  const youTube = parseYouTube(text);
  if (youTube) return youTube;
  const url = toUrl(text);
  if (!url) return null;
  if (/^(www\.|player\.)?vimeo\.com$/.test(url.hostname)) {
    const [, id, hash] = url.pathname.match(/\/(\d+)(?:\/([\da-f]+))?/) ?? [];
    const key = hash ?? url.searchParams.get("h");
    return id ? `vimeo:${id}${key && /^[\da-f]+$/.test(key) ? `:${key}` : ""}` : null;
  }
  const drive = parseDrive(text);
  if (drive) return `drive:${drive}`;
  return url.protocol === "https:" && /\.(mp4|webm|m4v)$/i.test(url.pathname) ? `mp4:${url.href}` : null;
}

/** The link to show in the editor for a stored video. */
export function videoLink(video: string): string {
  if (video.startsWith("vimeo:")) return `https://vimeo.com/${video.slice(6).replace(":", "/")}`;
  if (video.startsWith("drive:")) return driveLink(video.slice(6));
  if (video.startsWith("mp4:")) return video.slice(4);
  return video && `https://youtu.be/${video}`;
}

export const driveLink = (id: string) => `https://drive.google.com/file/d/${id}/view`;

/** Any secure web address, for labs, tools and other pages outside this site. */
export function parseWeb(input: string): string | null {
  const text = input.trim();
  return URL.canParse(text) && new URL(text).protocol === "https:" ? new URL(text).href : null;
}

function toUrl(text: string): URL | null {
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    return url.protocol === "https:" || url.protocol === "http:" ? url : null;
  } catch {
    return null;
  }
}
