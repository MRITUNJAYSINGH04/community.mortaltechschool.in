/* Admin, Accounts: the connected Instagram, Facebook, YouTube and LinkedIn accounts. */
import { SocialAccounts } from "@/components/admin/social-accounts";
import { PageHead } from "@/components/admin/table";
import { allDoors } from "@/lib/doors";
import { adminPage } from "@/lib/page-guard";
import { PROBLEMS } from "@/lib/problems";
import { listAccounts } from "@/lib/social";

type Search = Promise<{ problem?: string | string[]; connected?: string | string[] }>;

export default async function Page({ searchParams }: { searchParams: Search }) {
  const admin = await adminPage("social"), { problem, connected } = await searchParams;
  const [accounts, doors] = await Promise.all([listAccounts(), allDoors(admin.owner)]);
  return (
    <>
      <PageHead title="Accounts" note="Press a button, log in on the platform's own page, and it's connected. Add as many accounts as you like." />
      {typeof problem === "string" && <p role="alert" className="mb-5 border-l-2 border-warn pl-3">{PROBLEMS[problem] ?? problem.slice(0, 300)}</p>}
      {typeof connected === "string" && <p role="status" className="mb-5 border-l-2 border-ok pl-3">Connected {connected.slice(0, 200)}.</p>}
      <SocialAccounts doors={doors} accounts={accounts.map((a) => ({ ...a, expires_at: a.expires_at && new Date(a.expires_at).toISOString() }))} />
    </>
  );
}
