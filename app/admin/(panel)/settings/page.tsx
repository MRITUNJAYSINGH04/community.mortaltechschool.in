import { SheetPanel } from "@/components/admin/sheet-panel";
import { PageHead } from "@/components/admin/table";
import { Tick } from "@/components/ui";
import { adminPage } from "@/lib/page-guard";
import { checks } from "@/lib/setup-checks";
import { sheetReady, sheetStatus } from "@/lib/sheet";
import { listLog } from "@/lib/store";

export default async function Page() {
  await adminPage();
  const [log, sheet] = await Promise.all([listLog(), sheetStatus()]);
  return (
    <>
      <PageHead title="Settings" note="These are set in Vercel, under Settings, then Environment Variables. Redeploy after changing one. SETUP.md explains each step." />
      <SheetPanel ready={sheetReady()} waiting={sheet.waiting} lastSent={sheet.lastSent && `${new Date(sheet.lastSent).toISOString().slice(0, 16).replace("T", " ")} UTC`} problem={sheet.problem} url={process.env.SHEET_URL ?? ""} />
      <ul className="panel mb-12 divide-y divide-line">
        {checks().map((c) => (
          <li key={c.name} className="flex gap-4 px-5 py-4">
            <span className="pt-0.5"><Tick on={c.ok} /></span>
            <div className="min-w-0"><p className="font-semibold">{c.name}<span className={`ml-3 text-sm font-normal ${c.ok || c.optional ? "text-low" : "text-warn"}`}>{c.ok ? "Set" : c.optional ? "Not set" : "Missing"}</span></p>{!c.ok && <p className="mt-0.5 text-sm text-muted">{c.missing}</p>}<p className="mt-1 break-words font-mono text-xs text-low">{c.keys}</p></div>
          </li>
        ))}
      </ul>
      <h2 className="mb-4 text-lg">Recent admin activity</h2>
      {log.length === 0 ? <p className="text-muted">Nothing yet.</p> : (
        <ul className="panel divide-y divide-line text-sm">
          {log.map((entry, i) => <li key={i} className="flex flex-wrap gap-x-5 px-5 py-2.5"><time className="font-mono text-low" dateTime={new Date(entry.at).toISOString()}>{new Date(entry.at).toISOString().slice(0, 16).replace("T", " ")} UTC</time><span>{entry.action}</span></li>)}
        </ul>
      )}
    </>
  );
}
