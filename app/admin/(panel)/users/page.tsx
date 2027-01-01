/* Admin, Learners: everyone with an account or a purchase, and buttons to give or take away access. */
import { numberOf } from "@/lib/certificate-path";
import { AccessButton, AccountButtons, BlockButton, CertificateButton, GrantForm } from "@/components/admin/access";
import { day, PageHead, Search, searchFrom } from "@/components/admin/table";
import { aboutWords } from "@/lib/community";
import { contact } from "@/lib/phone";
import { percentDone } from "@/lib/catalog";
import { listOffers } from "@/lib/offers";
import { adminPage } from "@/lib/page-guard";
import { SITE } from "@/lib/site-url";
import { listAllProducts, listPeople } from "@/lib/store";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  await adminPage("people");
  const search = await searchFrom(searchParams);
  const [people, products, offers] = await Promise.all([listPeople(search.toLowerCase()), listAllProducts(), listOffers()]);
  return (
    <>
      <PageHead title="Learners" note="Everyone who has signed in, bought something or been given access. The latest 200 are shown."><Search value={search} hint="Name or email" /></PageHead>
      <section className="panel mb-6 p-5"><h2 className="mb-4 text-lg">Give someone access</h2><GrantForm products={products.map(({ id, title }) => ({ id, title }))} site={SITE} offers={offers.map(({ id, email, product, percent, amount, currency, bought }) => ({ id, email: contact(email), product, percent, amount, currency, bought }))} /></section>
      {people.length === 0 ? <p className="panel px-6 py-10 text-center text-muted">{search ? "Nobody matches that search." : "Nobody yet."}</p> : (
        <ul className="border border-line bg-surface">
          {people.map((p) => {
            const open = p.access.filter((a) => !a.revoked).length, studied = p.access.filter((a) => a.lessons > 0), certificates = p.access.filter((a) => a.certificate).length;
            const progress = percentDone(studied.reduce((n, a) => n + a.done, 0), studied.reduce((n, a) => n + a.lessons, 0));
            return (
              <li key={p.email} className="border-line [&+li]:border-t">
                <details open={people.length === 1 || undefined}>
                  <summary className="grid items-center gap-x-6 gap-y-1 px-5 py-3.5 transition-colors hover:bg-raised md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,0.8fr)_minmax(0,0.9fr)_4.5rem]">
                    <span className="min-w-0"><span className="block truncate font-semibold">{p.name || contact(p.email)}</span>{p.name && <span className="block truncate text-sm text-low">{contact(p.email)}{p.unconfirmed && ", email not checked"}</span>}</span>
                    <span className="text-sm text-muted">{p.login_count ? <>{p.login_count} {p.login_count === 1 ? "sign-in" : "sign-ins"}, {p.provider}<span className="block text-low">{p.country ?? "Country unknown"}{p.currency && `, ${p.currency}`}</span></> : "Hasn't signed in yet"}</span>
                    <span className="text-sm text-muted">{p.last_login ? <>Last seen <span className="font-mono">{day(p.last_login)}</span></> : p.joined_at && <>Added <span className="font-mono">{day(p.joined_at)}</span></>}</span>
                    <span className="text-sm text-muted">{studied.length > 0 ? <><span className="font-mono">{progress}%</span> done</> : "No lessons"}{certificates > 0 && <span className="block text-gold">{certificates} {certificates === 1 ? "certificate" : "certificates"}</span>}</span>
                    <span className={`text-sm font-semibold ${p.blocked ? "text-warn" : open ? "text-ok" : "text-low"}`}>{p.blocked ? "Blocked" : `${open} open`}</span>
                  </summary>
                  <div className="border-t border-line bg-canvas px-5 py-4">
                    {(p.profession || p.phone) && <p className="mb-4 text-sm text-muted">{[...aboutWords(p.profession, p.detail), p.phone && `+${p.phone}`].filter(Boolean).join(", ")}</p>}
                    {p.access.length === 0 ? <p className="text-sm text-muted">Nothing in their library.</p> : (
                      <ul className="grid gap-2.5">{p.access.map((a) => (
                        <li key={a.id} className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm"><span className="min-w-0 flex-1 basis-60 font-medium">{a.title}</span>{a.lessons > 0 && <span className="font-mono text-muted">{percentDone(a.done, a.lessons)}%</span>}{a.certificate ? <a className="link font-mono" href={`/verify/${a.certificate}`}>{numberOf(a.certificate)}</a> : a.kind === "course" && !a.revoked && <CertificateButton id={a.id} email={p.email} name={p.name} title={a.title} />}<span className="text-low">{a.source === "admin" ? "You added it" : a.orderId?.startsWith("free_") ? "Enrolled free" : <span className="font-mono">{a.orderId}</span>}</span><span><AccessButton id={a.id} email={p.email} revoked={a.revoked} /></span></li>
                      ))}</ul>
                    )}
                    {p.id && <p className="mt-5 flex flex-wrap items-center gap-4 border-t border-line pt-4 text-sm text-low"><AccountButtons id={p.id} who={contact(p.email)} unconfirmed={p.unconfirmed} /><BlockButton id={p.id} email={contact(p.email)} blocked={p.blocked} />Blocking closes this person&apos;s library and stops them signing in.</p>}
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
