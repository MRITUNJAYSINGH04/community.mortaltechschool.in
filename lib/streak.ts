/* Counts a study streak. */
/** Days in a row, from a list like ["2026-12-31", "2026-12-30"], newest first. A streak is still alive if the last day was yesterday. */
export function streak(days: string[], today: string): { current: number; best: number } {
  const numbers = [...new Set(days.map((d) => Date.parse(`${d}T00:00:00Z`) / 86_400_000))].sort((a, b) => b - a);
  const now = Date.parse(`${today}T00:00:00Z`) / 86_400_000;
  let best = 0, run = 0, current = 0;
  numbers.forEach((day, i) => {
    run = i > 0 && numbers[i - 1] === day + 1 ? run + 1 : 1;
    best = Math.max(best, run);
    if (numbers[0]! >= now - 1 && numbers[0]! - day === run - 1 && run === i + 1) current = run;
  });
  return { current, best };
}
