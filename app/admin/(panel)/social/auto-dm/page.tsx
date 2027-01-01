import Link from "next/link";
import { AutoDm } from "@/components/admin/auto-dm";
import { minute, PageHead, Table } from "@/components/admin/table";
import { listRules, listSent } from "@/lib/auto-dm";
import { adminPage } from "@/lib/page-guard";
import { listAccounts } from "@/lib/social";
import { clockRuns } from "@/lib/worker";

export default async function Page() {
  await adminPage("social");
  const [rules, sent, accounts, clock] = await Promise.all([listRules(), listSent(), listAccounts(), clockRuns()]);
  const mine = accounts.filter((a) => a.platform === "instagram");
  return (
    <>
      <PageHead title="Auto DM" note="Someone comments on your Instagram post, and your message with its link lands in their DMs." />
      {mine.length === 0 && <div className="panel mb-6 flex flex-wrap items-center justify-between gap-4 p-5"><p className="min-w-0 flex-1 basis-72">Connect an Instagram Business or Creator account first. You can already write your messages.</p><Link href="/admin/social/accounts" className="btn btn-main">Connect Instagram</Link></div>}
      {!clock && <p className="mb-6 border-l-2 border-warn pl-3 text-sm text-muted">The minute clock isn&apos;t running, so comments are only answered while this panel is open. The owner can start it under <Link className="link text-ink" href="/admin/settings#connections">Settings, Connections</Link>.</p>}
      <AutoDm rules={rules} accounts={mine.map(({ id, name, handle, avatar, platform }) => ({ id, name, handle, avatar, platform }))} />
      <h2 className="mb-4 mt-12 text-[1.4rem]">Latest comments answered</h2>
      <Table empty="None yet." head={["When", "Account", "Person", "Comment", "Auto DM", "Result"]} rows={sent.map((s) => ({ key: s.comment_id, cells: [<span key="w" className="whitespace-nowrap font-mono text-low">{minute(s.at)}</span>, s.account, s.person && `@${s.person}`, <span key="b" className="line-clamp-2 max-w-64">{s.body}</span>, s.rule ?? "Deleted", <span key="s" className={s.status === "sent" ? "text-ok" : s.status === "failed" ? "text-warn" : "text-muted"}>{{ sent: "Sent", failed: "Not sent", waiting: "Waiting" }[s.status]}{s.problem && <span className="block max-w-72 text-sm text-muted">{s.problem}</span>}</span>] }))} />
    </>
  );
}
