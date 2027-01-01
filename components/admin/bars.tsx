/** A short ranked list with a thin bar behind each number. */
export function Bars({ title, note, rows, empty }: { title: string; note: string; rows: { key: string; name: string; n: number; extra?: string }[]; empty: string }) {
  const most = Math.max(1, ...rows.map((r) => r.n));
  return (
    <section className="panel min-w-0 p-5"><h2 className="text-lg">{title}</h2><p className="mb-5 mt-1 text-sm text-low">{note}</p>
      {rows.length === 0 ? <p className="text-muted">{empty}</p> : <ol className="grid grid-cols-1 gap-4">{rows.map((r) => <li key={r.key}><p className="mb-1.5 flex justify-between gap-4 text-[0.93rem]"><span className="min-w-0 truncate">{r.name}</span><span className="whitespace-nowrap font-mono text-muted">{r.n.toLocaleString("en")}{r.extra && <span className="text-low">, {r.extra}</span>}</span></p><div className="h-1 bg-white/10" aria-hidden="true"><div className="h-full rounded-r-[2px] bg-signal" style={{ width: `${(r.n / most) * 100}%` }} /></div></li>)}</ol>}
    </section>
  );
}
