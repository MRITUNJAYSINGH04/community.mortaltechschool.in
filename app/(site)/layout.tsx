/* The frame around every public page: header, phone menu, notices and footer. It also works out the visitor's country, prices and account once for the whole page. */
import Link from "next/link";
import type { ReactNode } from "react";
import { NavLink } from "@/components/nav-link";
import { PhoneMenu } from "@/components/phone-menu";
import { PricingProvider } from "@/components/pricing-context";
import { Traffic } from "@/components/traffic";
import { offersFor } from "@/lib/offers";
import { contact } from "@/lib/phone";
import { PulseNotices } from "@/components/pulse";
import { Icon, Logo } from "@/components/ui";
import { VerifyBox } from "@/components/verify-box";
import { getViewer } from "@/lib/http";
import { hasAccount } from "@/lib/session";
import { getUser } from "@/lib/users";
import { PreviewBar } from "@/components/preview-bar";
import { getContent, isPreview } from "@/lib/content";
import { socials, type Link as SiteLink } from "@/lib/site-content";
import { canSell, getCatalog, getRates, getRegion, getZones } from "@/lib/region";

export default async function SiteLayout({ children }: { children: ReactNode }) {
  const [region, rates, zones, products, content, preview] = await Promise.all([getRegion(), getRates(), getZones(), getCatalog(), getContent(), isPreview()]);
  const { bar, menu, motion, footer, links } = content;
  const viewer = await getViewer().catch(() => null);
  // A phone's menu has room for more than the header: its own links, then the first list of the footer.
  const phoneLinks = [...menu, ...(footer.columns[0]?.links ?? [])].filter((l, i, all) => l.href.startsWith("/") && all.findIndex((o) => o.href === l.href) === i);
  const [user, offers] = hasAccount(viewer) ? await Promise.all([getUser(viewer.email).catch(() => undefined), offersFor(viewer.email).catch(() => ({}))]) : [undefined, {}];
  return (
    <PricingProvider region={region} rates={rates} zones={zones} onSale={products.filter(canSell).map((p) => p.slug)} me={hasAccount(viewer) ? contact(viewer.email) : null} buyer={{ name: user?.name ?? "", phone: user?.phone ?? "" }} offers={offers}>
      <Traffic />
      <a href="#content" className="btn btn-main sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50">Skip to content</a>
      {preview && <PreviewBar />}
      {bar.on && (
        <p className="no-print bg-signal px-5 py-2.5 text-center text-sm font-semibold text-black">{bar.text}{bar.href && <> <a href={bar.href} className="ml-2 underline underline-offset-4">{bar.label}</a></>}</p>
      )}
      <header className="no-print sticky top-0 z-30 short:relative border-b border-line bg-canvas">
        <nav className="wrap flex h-[4.25rem] items-center" aria-label="Main">
          <Link href="/" className="rounded-lg"><Logo short /></Link>
          <div className="ml-auto flex items-center gap-2 md:gap-8">
            {menu.map(({ label, href }) => <span key={href + label} className="max-md:hidden"><NavLink href={href}>{label}</NavLink></span>)}
            {viewer ? <Link href="/dashboard" className="btn btn-small whitespace-nowrap">My learning</Link> : <Link href="/login" className="btn btn-small whitespace-nowrap">Sign in</Link>}
            <PhoneMenu links={phoneLinks} />
          </div>
        </nav>
      </header>
      <div id="content" className="site">{children}</div>
      {motion.notices && <PulseNotices />}
      <footer className="no-print border-t border-line bg-surface py-10 text-sm sm:py-14">
        <div className="wrap grid grid-cols-2 gap-x-6 gap-y-8 sm:gap-10 lg:grid-cols-[1.5fr_0.8fr_0.8fr_1.3fr]">
          <div className="max-w-sm max-lg:col-span-2">
            <Logo />
            <p className="mt-4 text-muted">{footer.text}</p>
          </div>
          {footer.columns.map((column) => <FooterLinks key={column.title} {...column} />)}
          <div className="max-lg:col-span-2">
            <p className="font-semibold">Contact us</p>
            <ul className="mt-2 text-muted max-lg:grid max-lg:gap-x-6 sm:max-lg:grid-cols-2">
              <li><a className="flex items-center gap-2.5 py-3 lg:py-1.5 hover:text-ink" href={`mailto:${links.email}`}><Icon name="mail" className="size-[18px]" />{links.email}</a></li>
              {socials(content).map((c) => (
                <li key={c.href}><a className="flex items-center gap-2.5 py-3 lg:py-1.5 hover:text-ink" href={c.href} target="_blank" rel="noopener"><Icon name={c.icon} className="size-[18px]" /><span className="sr-only">{c.name}: </span>{c.handle}</a></li>
              ))}
            </ul>
          </div>
        </div>
        <div className="wrap mt-8 flex sm:mt-10 flex-wrap items-center justify-between gap-x-10 gap-y-3 border-t border-line pt-7"><p><strong className="font-semibold">Verify a certificate</strong><span className="block text-muted">Enter its number to see who completed the course.</span></p><VerifyBox id="verify-footer" compact /></div>
      </footer>
    </PricingProvider>
  );
}

const FooterLinks = ({ title, links }: { title: string; links: SiteLink[] }) => (
  <div>
    <p className="font-semibold">{title}</p>
    <ul className="mt-2 text-muted">{links.map(({ label, href }) => <li key={href + label}><a className="block py-3 hover:text-ink lg:inline-block lg:py-1.5" href={href}>{label}</a></li>)}</ul>
  </div>
);
