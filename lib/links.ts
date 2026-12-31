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

function toUrl(text: string): URL | null {
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    return url.protocol === "https:" || url.protocol === "http:" ? url : null;
  } catch {
    return null;
  }
}
