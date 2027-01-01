/* Admin, YouTube: upload videos, answer comments, and set up auto replies. */
import Link from "next/link";
import { ConnectButton } from "@/components/admin/connect-button";
import { PageHead } from "@/components/admin/table";
import { YouTube } from "@/components/admin/youtube";
import { doorTo } from "@/lib/doors";
import { adminPage } from "@/lib/page-guard";
import { PROBLEMS } from "@/lib/problems";
import { listAccounts } from "@/lib/social";
import { clockRuns } from "@/lib/worker";
import { listYtRules, listYtSent } from "@/lib/youtube";

type Search = Promise<{ problem?: string | string[]; connected?: string | string[] }>;

export default async function Page({ searchParams }: { searchParams: Search }) {
  const admin = await adminPage("social"), { problem, connected } = await searchParams;
  const [accounts, rules, sent, clock, door] = await Promise.all([listAccounts(), listYtRules(), listYtSent(), clockRuns(), doorTo("youtube", admin.owner)]);
  const mine = accounts.filter((a) => a.platform === "youtube");
  return (
    <>
      <PageHead title="YouTube" note="Upload and schedule videos, and answer comments by hand or automatically." />
      {typeof problem === "string" && <p role="alert" className="mb-5 border-l-2 border-warn pl-3">{PROBLEMS[problem] ?? problem.slice(0, 300)}</p>}
      {typeof connected === "string" && <p role="status" className="mb-5 border-l-2 border-ok pl-3">Connected {connected.slice(0, 200)}.</p>}
      {mine.length === 0 ? (
        <div className="panel flex flex-wrap items-center justify-between gap-4 border-signal/50 p-5"><div className="min-w-0 flex-1 basis-72"><h2 className="text-lg">Connect your channel to start</h2><p className="mt-1 text-muted">You log in on Google&apos;s own page, choose the channel, and tick the box for YouTube.</p></div><div className="flex flex-wrap items-center gap-4"><ConnectButton door={door} from="youtube" /></div></div>
      ) : (
        <>
          {!clock && <p className="mb-6 border-l-2 border-warn pl-3 text-sm text-muted">The minute clock isn&apos;t running, so auto replies only go out while this panel is open. The owner can start it under <Link className="link text-ink" href="/admin/settings#connections">Settings, Connections</Link>.</p>}
          <YouTube channels={mine.map(({ id, name, handle, avatar, problem, followers, gained }) => ({ id, name, handle, avatar, problem, followers, gained }))} rules={rules} sent={sent} again={<ConnectButton door={door} another from="youtube" main={false} />} />
        </>
      )}
    </>
  );
}
