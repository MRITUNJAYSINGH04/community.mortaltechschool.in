/* Writes lengths of time and dates. */
/** 754 becomes "12:34". */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds || 0));
  const [h, m, r] = [Math.floor(s / 3600), Math.floor((s % 3600) / 60), String(s % 60).padStart(2, "0")];
  return h ? `${h}:${String(m).padStart(2, "0")}:${r}` : `${m}:${r}`;
}

/** 5400 becomes "1 h 30 min". */
export function duration(seconds: number): string {
  const minutes = Math.max(1, Math.round(seconds / 60));
  const [h, m] = [Math.floor(minutes / 60), minutes % 60];
  return [h && `${h} h`, m && `${m} min`].filter(Boolean).join(" ");
}

/** Certificates are dated in India, where the school is, so the ID, the printed date and LinkedIn always agree. */
export function indianMonth(at: Date | string): { year: number; month: number } {
  const [year, month] = new Date(at).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }).split("-").map(Number);
  return { year: year!, month: month! };
}
