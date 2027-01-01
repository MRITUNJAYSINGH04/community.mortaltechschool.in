import { SocialAccounts } from "@/components/admin/social-accounts";
import { PageHead } from "@/components/admin/table";
import { appKeys } from "@/lib/apps";
import { adminPage } from "@/lib/page-guard";
import { PROBLEMS } from "@/lib/problems";
import { listAccounts, PLATFORMS, type Platform } from "@/lib/social";

type Search = Promise<{ problem?: string | string[]; connected?: string | string[] }>;

export default async function Page({ searchParams }: { searchParams: Search }) {
  const admin = await adminPage("social"), { problem, connected } = await searchParams;
  const [accounts, ...keys] = await Promise.all([listAccounts(), ...(Object.keys(PLATFORMS) as Platform[]).map(async (id) => ({ id, name: PLATFORMS[id], ready: (await appKeys(id)) !== null }))]);
  return (
    <>
      <PageHead title="Accounts" note="Connect as many as you like. Everything goes through each platform's official door, so we never ask for a password." />
      {typeof problem === "string" && <p role="alert" className="mb-5 border-l-2 border-warn pl-3">{PROBLEMS[problem] ?? problem.slice(0, 300)}</p>}
      {typeof connected === "string" && <p role="status" className="mb-5 border-l-2 border-ok pl-3">Connected {connected.slice(0, 200)}.</p>}
      <SocialAccounts owner={admin.owner} platforms={keys} accounts={accounts.map((a) => ({ ...a, expires_at: a.expires_at && new Date(a.expires_at).toISOString() }))} />
    </>
  );
}
