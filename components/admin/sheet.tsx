"use client";

import { useMemo, useState } from "react";
import type { Cell, Sheet as Data } from "@/lib/reports";

const PAGE = 100;
const shown = (cell: Cell, kind: string) => (cell === null || cell === "" ? "" : kind === "date" ? new Date(cell).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : kind === "number" ? Number(cell).toLocaleString("en-IN") : String(cell));
/* A cell that starts like a formula would run when the file is opened in Excel. */
const csv = (text: string) => `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`;

/** A table that works like a small spreadsheet: search it, sort it, split it by category, open a row, or download it. */
export function Sheet({ name, sheet: { columns, groups, rows }, empty }: { name: string; sheet: Data; empty: string }) {
  const [search, setSearch] = useState("");
  const [by, setBy] = useState(groups[0] ?? 0);
  const [only, setOnly] = useState<string | null>(null);
  const [sort, setSort] = useState<{ column: number; down: boolean } | null>(null);
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<Cell[] | null>(null);

  const counts = useMemo(() => { const all = new Map<string, number>(); for (const r of rows) { const key = String(r[by] ?? "") || "Not given"; all.set(key, (all.get(key) ?? 0) + 1); } return [...all].sort((a, b) => b[1] - a[1]); }, [rows, by]);
  const found = useMemo(() => {
    const want = search.trim().toLowerCase();
    const list = rows.filter((r) => (only === null || (String(r[by] ?? "") || "Not given") === only) && (!want || r.some((c) => String(c ?? "").toLowerCase().includes(want))));
    if (sort) list.sort((a, b) => { const x = a[sort.column] ?? "", y = b[sort.column] ?? ""; return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y))) * (sort.down ? -1 : 1); });
    return list;
  }, [rows, search, only, by, sort]);
  const pages = Math.max(1, Math.ceil(found.length / PAGE)), here = Math.min(page, pages - 1);

  function download() {
    const text = [columns.map((c) => csv(c.name)).join(","), ...found.map((r) => r.map((c, i) => csv(shown(c, columns[i]!.kind === "number" ? "text" : columns[i]!.kind))).join(","))].join("\r\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob(["\ufeff", text], { type: "text/csv" }));
    link.download = `${name}-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }
  if (!rows.length) return <p className="panel px-6 py-10 text-center text-muted">{empty}</p>;
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <input type="search" aria-label="Search this sheet" placeholder="Search" className="field w-full sm:w-64" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} />
        {groups.length > 1 && <label className="flex items-center gap-2 text-sm text-muted">Split by<select className="field w-auto" value={by} onChange={(e) => { setBy(Number(e.target.value)); setOnly(null); setPage(0); }}>{groups.map((g) => <option key={g} value={g}>{columns[g]!.name}</option>)}</select></label>}
        <button type="button" className="btn ml-auto" onClick={download}>Download CSV</button>
      </div>
      <div role="group" aria-label={`Split by ${columns[by]!.name}`} className="mb-4 flex flex-wrap pl-px pt-px">
        <button type="button" aria-pressed={only === null} className="chip px-3.5" onClick={() => { setOnly(null); setPage(0); }}>All <span className="ml-1.5 font-mono">{rows.length}</span></button>
        {counts.slice(0, 14).map(([key, n]) => <button key={key} type="button" aria-pressed={only === key} className="chip max-w-72 px-3.5" onClick={() => { setOnly(only === key ? null : key); setPage(0); }}><span className="truncate">{key}</span><span className="ml-1.5 font-mono">{n}</span></button>)}
      </div>
      <p role="status" className="mb-2 text-sm text-low">{found.length.toLocaleString("en")} {found.length === 1 ? "row" : "rows"}{rows.length >= 5000 && ", newest 5,000"}</p>
      <div className="panel thin-scroll relative max-h-[70dvh] overflow-auto">
        <table className="w-full border-separate border-spacing-0 text-left text-sm">
          <thead><tr><th className="sticky top-0 border-b border-r border-line bg-raised px-3 py-2 font-mono font-normal text-low"><span className="sr-only">Row</span></th>{columns.map((c, i) => (
            <th key={c.name} aria-sort={sort?.column === i ? (sort.down ? "descending" : "ascending") : undefined} className="sticky top-0 whitespace-nowrap border-b border-r border-line bg-raised font-medium"><button type="button" className="flex w-full items-center gap-2 px-3 py-2 text-muted hover:text-ink" onClick={() => setSort(sort?.column === i ? (sort.down ? null : { column: i, down: true }) : { column: i, down: false })}>{c.name}<span aria-hidden="true" className="text-xs">{sort?.column === i ? (sort.down ? "▼" : "▲") : ""}</span></button></th>
          ))}</tr></thead>
          <tbody>{found.slice(here * PAGE, (here + 1) * PAGE).map((row, n) => (
            <tr key={n} className="hover:bg-raised"><td className="border-b border-r border-line p-0"><button type="button" className="w-full px-3 py-2 text-left font-mono text-low hover:text-ink" onClick={() => setOpen(row)}>{here * PAGE + n + 1}<span className="sr-only">: open this row</span></button></td>
              {row.map((c, i) => <td key={i} className={`max-w-80 truncate border-b border-r border-line px-3 py-2 ${columns[i]!.kind === "text" ? "" : "whitespace-nowrap font-mono"} ${columns[i]!.kind === "number" ? "text-right" : ""}`} onDoubleClick={() => setOpen(row)}>{shown(c, columns[i]!.kind)}</td>)}</tr>
          ))}</tbody>
        </table>
      </div>
      {pages > 1 && <div className="mt-3 flex items-center gap-3 text-sm"><button type="button" className="btn btn-small" disabled={!here} onClick={() => setPage(here - 1)}>Previous</button><span className="text-muted">Page {here + 1} of {pages}</span><button type="button" className="btn btn-small" disabled={here >= pages - 1} onClick={() => setPage(here + 1)}>Next</button></div>}
      {open && (
        <div className="panel fixed bottom-5 right-5 z-40 max-h-[80dvh] w-[min(26rem,calc(100vw-2.5rem))] overflow-y-auto bg-raised p-5 shadow-2xl" role="dialog" aria-label="Row details">
          <div className="mb-3 flex items-center justify-between gap-4"><strong>{String(open[0] || open[1] || "Details")}</strong><button type="button" className="btn btn-small" autoFocus onClick={() => setOpen(null)}>Close</button></div>
          <dl className="grid gap-2.5 text-sm">{columns.map((c, i) => <div key={c.name}><dt className="text-low">{c.name}</dt><dd className="break-words">{shown(open[i]!, c.kind) || "Not given"}</dd></div>)}</dl>
        </div>
      )}
    </div>
  );
}
