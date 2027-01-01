/** Where a visitor came from: a tag we put on a shared link, or the site that sent them. Kept for this visit only, so a sale can be matched to it. */
const KEY = "mts_source";
export function findSource(): string {
  const kept = trafficSource();
  if (kept) return kept;
  const tag = new URLSearchParams(location.search).get("utm_source") ?? new URLSearchParams(location.search).get("ref");
  let from = tag ?? "";
  if (!from && document.referrer && URL.canParse(document.referrer)) { const { host } = new URL(document.referrer); if (host !== location.host) from = host.replace(/^(www|l|lm|m|out)\./, ""); }
  const clean = from.toLowerCase().replace(/[^\w.:-]/g, "").slice(0, 60) || "direct";
  try { sessionStorage.setItem(KEY, clean); } catch { /* storage is blocked */ }
  return clean;
}
export const trafficSource = (): string => { try { return sessionStorage.getItem(KEY) ?? ""; } catch { return ""; } };
