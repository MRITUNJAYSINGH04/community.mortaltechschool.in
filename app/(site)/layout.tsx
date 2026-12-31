import Link from "next/link";
import type { ReactNode } from "react";
import { NavLink } from "@/components/nav-link";
import { PricingProvider } from "@/components/pricing-context";
import { PulseNotices } from "@/components/pulse";
import { Icon, Logo } from "@/components/ui";
import { getUser } from "@/lib/users";
import { getViewer } from "@/lib/http";
import { isAdminEmail } from "@/lib/session";
import { CHANNELS, EMAIL } from "@/lib/site";
import { canSell, getCatalog, getRates, getRegion } from "@/lib/region";

export default async function SiteLayout({ children }: { children: ReactNode }) {
  const [region, rates, products] = await Promise.all([getRegion(), getRates(), getCatalog()]);
  const viewer = await getViewer().catch(() => null);
  const user = viewer && !viewer.orderId ? await getUser(viewer.email).catch(() => undefined) : undefined;
  return (
    <PricingProvider region={region} rates={rates} onSale={products.filter(canSell).map((p) => p.slug)}>
      <a href="#content" className="btn btn-main sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50">Skip to content</a>
      <header className="no-print sticky top-0 z-30 border-b border-line bg-canvas">
        <nav className="wrap flex h-[4.25rem] items-center" aria-label="Main">
          <Link href="/" className="rounded-lg"><Logo short /></Link>
          <div className="ml-auto flex items-center gap-4 sm:gap-8">
            <NavLink href="/courses">Courses</NavLink>
            <span className="max-[345px]:hidden"><NavLink href="/community">Community</NavLink></span>
            {user && isAdminEmail(user.email) && <a href="/admin" className="hidden text-[0.95rem] font-medium text-muted hover:text-ink sm:block">Admin</a>}
            {viewer ? <Link href="/dashboard" className="btn btn-small min-h-10 whitespace-nowrap">My learning</Link> : <Link href="/login" className="btn btn-small min-h-10 whitespace-nowrap">Sign in</Link>}
          </div>
        </nav>
      </header>
      <div id="content" className="site">{children}</div>
      <PulseNotices />
      <footer className="no-print border-t border-line bg-surface py-14 text-sm">
        <div className="wrap grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.5fr_0.8fr_0.8fr_1.3fr]">
          <div className="max-w-sm">
            <Logo />
            <p className="mt-4 text-muted">Cybersecurity and AI courses by Mritunjay Singh. Practise only on systems you own or have written permission to test.</p>
          </div>
          <FooterLinks title="Learn" links={[["All courses", "/courses"], ["Free cheat sheet", "/toolkit"], ["My learning", "/dashboard"], ["Community", "/community"], ["Check a certificate", "/verify"]]} />
          <FooterLinks title="Help" links={[["Questions", "/#faq"], ["Refunds", "/policies#refunds"], ["Privacy", "/policies#privacy"], ["Terms", "/policies#terms"]]} />
          <div>
            <p className="font-semibold">Contact us</p>
            <ul className="mt-2 text-muted">
              <li><a className="flex items-center gap-2.5 py-1.5 hover:text-ink" href={`mailto:${EMAIL}`}><Icon name="mail" className="size-[18px]" />{EMAIL}</a></li>
              {([["instagram", CHANNELS.instagram], ["instagram", CHANNELS.founder], ["youtube", CHANNELS.youtube], ["telegram", CHANNELS.telegram]] as const).map(([icon, c]) => (
                <li key={c.href}><a className="flex items-center gap-2.5 py-1.5 hover:text-ink" href={c.href} target="_blank" rel="noopener"><Icon name={icon} className="size-[18px]" /><span className="sr-only">{c.name}: </span>{c.handle}</a></li>
              ))}
            </ul>
          </div>
        </div>
        <p className="wrap mt-12 text-xs text-low">© {new Date().getFullYear()} Mortal Tech School. <a className="link" href="https://www.exchangerate-api.com">Rates By Exchange Rate API</a></p>
      </footer>
    </PricingProvider>
  );
}

const FooterLinks = ({ title, links }: { title: string; links: [string, string][] }) => (
  <div>
    <p className="font-semibold">{title}</p>
    <ul className="mt-2 text-muted">{links.map(([name, href]) => <li key={href}><a className="inline-block py-1.5 hover:text-ink" href={href}>{name}</a></li>)}</ul>
  </div>
);
