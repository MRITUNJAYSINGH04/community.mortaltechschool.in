/* Admin, Auto DM: Instagram automations, the emails they collected, and everything they sent. */
import Link from "next/link";
import { AutoDm } from "@/components/admin/auto-dm";
import { ConnectButton } from "@/components/admin/connect-button";
import { Face } from "@/components/admin/platform";
import { Stat } from "@/components/admin/stat";
import { PageHead } from "@/components/admin/table";
import { webhookStep } from "@/lib/app-steps";
import { dmBoard, listEmails, listRules, listSent, type DmDay } from "@/lib/auto-dm";
import { doorTo } from "@/lib/doors";
import { adminPage } from "@/lib/page-guard";
import { PROBLEMS } from "@/lib/problems";
import { listAccounts } from "@/lib/social";
import { clockRuns } from "@/lib/worker";

type Search = Promise<{ problem?: string | string[]; connected?: string | string[] }>;
const CARDS: [string, Exclude<keyof DmDay, "day">][] = [["DMs sent", "messages"], ["Emails collected", "emails"], ["Followers gained", "followers"], ["Button clicks", "clicks"]];

export default async function Page({ searchParams }: { searchParams: Search }) {
  const admin = await adminPage("social"), { problem, connected } = await searchParams;
  const [rules, sent, emails, days, accounts, clock, door] = await Promise.all([listRules(), listSent(), listEmails(), dmBoard(), listAccounts(), clockRuns(), doorTo("instagram", admin.owner)]);
  const mine = accounts.filter((a) => a.platform === "instagram"), total = (part: DmDay[], key: Exclude<keyof DmDay, "day">) => part.reduce((n, d) => n + d[key], 0);
  return (
    <>
      <PageHead title="Auto DM" note="Someone comments or writes a word on Instagram, and your message with its link lands in their DMs." />
      {typeof problem === "string" && <p role="alert" className="mb-5 border-l-2 border-warn pl-3">{PROBLEMS[problem] ?? problem.slice(0, 300)}</p>}
      {typeof connected === "string" && <p role="status" className="mb-5 border-l-2 border-ok pl-3">Connected {connected.slice(0, 200)}. Now create an automation.</p>}
      {mine.length === 0 ? <div className="panel mb-6 flex flex-wrap items-center justify-between gap-4 border-signal/50 p-5"><div className="min-w-0 flex-1 basis-72"><h2 className="text-lg">Log in with Instagram to start</h2><p className="mt-1 text-muted">You log in on Instagram&apos;s own page and allow comments and messages. You can add more accounts after.</p></div><div className="flex flex-wrap items-center gap-4"><ConnectButton door={door} from="auto-dm" /></div></div>
        : <div className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-4">{mine.map((a) => <span key={a.id} className="flex items-center gap-3"><Face name={a.name} avatar={a.avatar} platform="instagram" /><span className="text-sm"><span className="block font-semibold">@{a.handle}</span><span className={a.problem ? "text-warn" : "text-low"}>{a.problem ? "Log in again" : "Connected"}</span></span></span>)}<div className="flex flex-wrap items-center gap-4 sm:ml-auto"><ConnectButton door={door} another={!mine.some((a) => a.problem)} from="auto-dm" main={mine.some((a) => a.problem)} /></div></div>}
      <div className="mb-8 grid gap-px overflow-hidden rounded-xl border border-line bg-line grid-cols-2 xl:grid-cols-4">{CARDS.map(([label, key]) => <Stat key={key} label={label} now={total(days.slice(30), key)} before={total(days.slice(0, 30), key)} days={days.slice(30).map((d) => ({ day: d.day, n: d[key] }))} />)}</div>
      <p className="-mt-6 mb-8 text-sm text-low">The last 30 days.</p>
      {!clock && <p className="mb-6 border-l-2 border-warn pl-3 text-sm text-muted">The minute clock isn&apos;t running, so people are only answered while this panel is open. The owner can start it under <Link className="link text-ink" href="/admin/settings#connections">Settings, Connections</Link>.</p>}
      <AutoDm rules={rules} sent={sent} emails={emails} accounts={mine.map(({ id, name, handle, avatar }) => ({ id, name, handle, avatar, platform: "instagram" as const }))} faster={admin.owner ? webhookStep() : null} />
    </>
  );
}
