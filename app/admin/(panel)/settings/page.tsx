/* Admin, Settings: what is set up and what is missing, connections, the minute clock and the team. Only the owner can open it. */
import { Connections } from "@/components/admin/connections";
import { Team } from "@/components/admin/team";
import { listTeam } from "@/lib/admin";
import { appRows } from "@/lib/app-steps";
import { SITE } from "@/lib/site-url";
import { telegramBot } from "@/lib/telegram";
import { clockRuns } from "@/lib/worker";
import { GooglePanel } from "@/components/admin/google-panel";
import { minute, PageHead } from "@/components/admin/table";
import { Tick } from "@/components/ui";
import { appKeys } from "@/lib/apps";
import { googleLogin, mailFrom, sheetPlace } from "@/lib/google";
import { adminPage } from "@/lib/page-guard";
import { checks } from "@/lib/setup-checks";
import { bridgeReady, sheetStatus } from "@/lib/sheet";
import { listLog } from "@/lib/store";

export default async function Page({ searchParams }: { searchParams: Promise<{ google?: string | string[] }> }) {
  await adminPage("owner");
  const [log, sheet, team, apps, telegram, clock, place, login, google, mail, { google: came }] = await Promise.all([listLog(), sheetStatus(), listTeam(), appRows(), telegramBot(), clockRuns(), sheetPlace(), googleLogin(), appKeys("youtube"), mailFrom(), searchParams]);
  return (
    <>
      <PageHead title="Settings" />
      <Team site={SITE} team={team.map((m) => ({ ...m, last_login: m.last_login && new Date(m.last_login).toISOString() }))} />
      <h2 className="mb-4 text-[1.4rem]">Google</h2>
      <GooglePanel app={Boolean(google)} login={login} account={Boolean(place)} mail={mail ?? ""} title={place?.title ?? ""} url={place?.id ? `https://docs.google.com/spreadsheets/d/${place.id}/edit` : (process.env.SHEET_URL ?? "")} script={bridgeReady()} waiting={sheet.waiting} lastSent={sheet.lastSent && minute(sheet.lastSent)} problem={sheet.problem} came={typeof came === "string" ? came.slice(0, 300) : ""} />
      <div id="connections" />
      <Connections apps={apps} telegram={telegram} clock={clock} local={!process.env.VERCEL} />
      <h2 className="mb-2 text-[1.4rem]">Site setup</h2>
      <p className="mb-5 max-w-2xl text-muted">These are set in Vercel, under Settings, then Environment Variables. Redeploy after changing one. SETUP.md explains each step.</p>
      <ul className="panel mb-12 divide-y divide-line">
        {(await checks()).map((c) => (
          <li key={c.name} className="flex gap-4 px-5 py-4">
            <span className="pt-0.5"><Tick on={c.ok} /></span>
            <div className="min-w-0"><p className="font-semibold">{c.name}<span className={`ml-3 text-sm font-normal ${c.ok || c.optional ? "text-low" : "text-warn"}`}>{c.ok ? "Set" : c.optional ? "Not set" : "Missing"}</span></p>{!c.ok && <p className="mt-0.5 text-sm text-muted">{c.missing}</p>}<p className="mt-1 break-words font-mono text-xs text-low">{c.keys}</p></div>
          </li>
        ))}
      </ul>
      <h2 className="mb-4 text-lg">Recent admin activity</h2>
      {log.length === 0 ? <p className="text-muted">Nothing yet.</p> : (
        <ul className="panel divide-y divide-line text-sm">
          {log.map((entry, i) => <li key={i} className="flex flex-wrap gap-x-5 px-5 py-2.5"><time className="font-mono text-low" dateTime={new Date(entry.at).toISOString()}>{minute(entry.at)}</time><span className="min-w-0 flex-1">{entry.action}</span>{entry.who && <span className="text-low">{entry.who}</span>}</li>)}
        </ul>
      )}
    </>
  );
}
