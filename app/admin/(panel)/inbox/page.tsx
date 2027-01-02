/* Admin, Inbox: read and answer mail from connected mailboxes. */
import { Inbox } from "@/components/admin/inbox";
import { Mailboxes } from "@/components/admin/mailboxes";
import { PageHead } from "@/components/admin/table";
import { appKeys } from "@/lib/apps";
import { listMailboxes } from "@/lib/mailbox";
import { PROBLEMS } from "@/lib/problems";
import { adminPage } from "@/lib/page-guard";

type Search = Promise<{ problem?: string | string[]; connected?: string | string[] }>;

export default async function Page({ searchParams }: { searchParams: Search }) {
  const admin = await adminPage("inbox"), { problem, connected } = await searchParams;
  const [all, outlook] = await Promise.all([listMailboxes(), appKeys("outlook")]), boxes = all.filter((b) => admin.owner || !b.sends);
  return (
    <>
      <PageHead title="Inbox" note={boxes.length ? undefined : "Connect a mailbox to read and answer your mail here. It stays with your mail provider, and no copy is kept."} />
      {typeof problem === "string" && <p role="alert" className="mb-5 border-l-2 border-warn pl-3">{PROBLEMS[problem] ?? problem.slice(0, 300)}</p>}
      {typeof connected === "string" && <p role="status" className="mb-5 border-l-2 border-ok pl-3">Connected {connected.slice(0, 200)}.</p>}
      {boxes.length > 0 && <Inbox boxes={boxes} />}
      <Mailboxes boxes={boxes} outlook={Boolean(outlook)} owner={admin.owner} />
    </>
  );
}
