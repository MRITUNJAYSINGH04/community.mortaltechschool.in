/* Admin: a plain table, page headings, the search box, and how dates are written. */
import type { ReactNode } from "react";

export function Table({ head, rows, empty }: { head: string[]; rows: { key: string; cells: ReactNode[] }[]; empty: string }) {
  if (!rows.length) return <p className="panel px-6 py-10 text-center text-muted">{empty}</p>;
  return (
    <div className="panel thin-scroll relative overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead><tr>{head.map((h) => <th key={h} className="whitespace-nowrap px-5 py-3 font-medium text-low">{h}</th>)}</tr></thead>
        <tbody>{rows.map((row) => <tr key={row.key} className="border-t border-line hover:bg-raised">{row.cells.map((cell, i) => <td key={i} className="px-5 py-3 align-middle">{cell}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

export const PageHead = ({ title, note, children }: { title: string; note?: string; children?: ReactNode }) => (
  <div className="mb-7 flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-[1.7rem]">{title}</h1>{note && <p className="mt-1.5 max-w-2xl text-muted">{note}</p>}</div>{children}</div>
);

export const Search = ({ value, hint }: { value: string; hint: string }) => (
  <form role="search" className="flex w-full gap-2 sm:w-auto"><input name="q" type="search" defaultValue={value} aria-label={`Search by ${hint.toLowerCase()}`} placeholder={hint} className="field min-w-0 sm:w-72" /><button className="btn">Search</button></form>
);

export const searchFrom = async (params: Promise<{ q?: string | string[] }>) => { const { q } = await params; return (typeof q === "string" ? q : "").trim().slice(0, 200); };
/** Days and times in the panel are India time, like the reports. */
export const day = (date: Date | string) => new Date(date).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
export const minute = (date: Date | string) => new Date(date).toLocaleString("en-GB", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
