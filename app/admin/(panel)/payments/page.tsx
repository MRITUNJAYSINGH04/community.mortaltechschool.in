/* Admin, Payment links: make a page that takes a payment for anything. */
import { PayLinks } from "@/components/admin/pay-links";
import { PageHead } from "@/components/admin/table";
import { listPayLinks } from "@/lib/pay-links";
import { adminPage } from "@/lib/page-guard";
import { paymentsReady } from "@/lib/razorpay";
import { SITE } from "@/lib/site-url";

export default async function Page() {
  await adminPage("sales");
  const links = (await listPayLinks()).map((l) => ({ ...l, expiresAt: l.expiresAt && new Date(l.expiresAt).toISOString() }));
  return (
    <>
      <PageHead title="Payment links" note="Make a page that takes a payment for anything. People pay by UPI, QR, card, NetBanking or wallet, and the money goes to your Razorpay account." />
      {!paymentsReady() && <p className="panel mb-6 px-5 py-4 text-warn">Razorpay isn&apos;t connected, so nobody can pay yet.</p>}
      <PayLinks links={links} site={SITE} />
    </>
  );
}
