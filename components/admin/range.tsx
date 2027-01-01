/* Admin: the 7, 30 and 90 day buttons. */
import Link from "next/link";

export const RANGES = [7, 30, 90];
export const rangeFrom = async (params: Promise<{ days?: string | string[] }>) => { const asked = Number((await params).days); return RANGES.includes(asked) ? asked : 30; };
export const Range = ({ path, days, extra = "" }: { path: string; days: number; extra?: string }) => (
  <nav aria-label="Date range" className="flex pl-px pt-px">{RANGES.map((n) => <Link key={n} href={`${path}?days=${n}${extra}`} aria-current={n === days ? "true" : undefined} className="chip inline-flex items-center whitespace-nowrap px-3 aria-[current]:border-ink aria-[current]:bg-ink aria-[current]:text-canvas">{n} days</Link>)}</nav>
);
