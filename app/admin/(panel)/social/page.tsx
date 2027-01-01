/* Admin, Social posts: write once, and post to many accounts now or later. */
import Link from "next/link";
import { SocialPosts } from "@/components/admin/social-posts";
import { PageHead } from "@/components/admin/table";
import { adminPage } from "@/lib/page-guard";
import { listAccounts, listPosts } from "@/lib/social";
import { storageUsed } from "@/lib/storage";
import { clockRuns } from "@/lib/worker";

export default async function Page() {
  await adminPage("social");
  const [accounts, posts, used, clock] = await Promise.all([listAccounts(), listPosts(), storageUsed(), clockRuns()]);
  return (
    <>
      <PageHead title="Social posts" note="Write once, tick the accounts, and post now or at a time you choose." />
      {accounts.length === 0 && <div className="panel mb-6 flex flex-wrap items-center justify-between gap-4 p-5"><p className="min-w-0 flex-1 basis-72">No accounts are connected yet. You can already write drafts.</p><Link href="/admin/social/accounts" className="btn btn-main">Connect an account</Link></div>}
      {!clock && <p className="mb-6 border-l-2 border-warn pl-3 text-sm text-muted">The minute clock isn&apos;t running, so scheduled posts only go out while this panel is open. The owner can start it under <Link className="link text-ink" href="/admin/settings#connections">Settings, Connections</Link>.</p>}
      <SocialPosts accounts={accounts.map(({ id, platform, name, handle, avatar, problem }) => ({ id, platform, name, handle, avatar, problem }))} posts={posts.map((p) => ({ ...p, run_at: p.run_at && new Date(p.run_at).toISOString(), created_at: new Date(p.created_at).toISOString() }))} />
      <p className="mt-6 text-sm text-low">{Math.round(used.bytes / 1_048_576).toLocaleString("en")} MB of 1,024 MB of file storage is in use. A file is deleted two days after its post has gone out everywhere.</p>
    </>
  );
}
