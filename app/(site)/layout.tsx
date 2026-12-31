import Link from "next/link";
import type { ReactNode } from "react";
import { CurrencyPicker, PricingProvider } from "@/components/pricing-context";
import { SearchBox, SearchProvider } from "@/components/search";
import { Logo } from "@/components/ui";
import { getUser } from "@/lib/users";
import { getViewer } from "@/lib/http";
import { isAdminEmail } from "@/lib/session";
import { canSell, getCatalog, getChosenCurrency, getRates, getRegion } from "@/lib/region";

export default async function SiteLayout({ children }: { children: ReactNode }) {
  const [region, chosen, rates, products] = await Promise.all([getRegion(), getChosenCurrency(), getRates(), getCatalog()]);
  const viewer = await getViewer().catch(() => null);
  const user = viewer && !viewer.orderId ? await getUser(viewer.email).catch(() => undefined) : undefined;
  return (
    <PricingProvider region={region} chosen={chosen} rates={rates} onSale={products.filter(canSell).map((p) => p.slug)}>
      <SearchProvider>
        <a href="#content" className="btn btn-main sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50">Skip to content</a>
        <header className="no-print sticky top-0 z-30 border-b border-line bg-canvas">
          <nav className="wrap flex h-[4.25rem] items-center gap-3 sm:gap-6" aria-label="Main">
            <Link href="/" className="rounded-lg"><Logo short /></Link>
            <SearchBox className="hidden w-full max-w-sm md:block" />
            <div className="ml-auto flex items-center gap-3 sm:gap-6">
              <Link href="/#courses" className="hidden text-[0.95rem] font-medium text-muted hover:text-ink lg:block">Catalogue</Link>
              <a href="https://community.mortaltechschool.in" className="hidden text-[0.95rem] font-medium text-muted hover:text-ink lg:block">Community</a>
              <CurrencyPicker />
              {user && isAdminEmail(user.email) && <a href="/admin" className="hidden text-[0.95rem] font-medium text-muted hover:text-ink sm:block">Admin</a>}
              {viewer ? <Link href="/my-courses" className="btn btn-small min-h-10 whitespace-nowrap">My library</Link> : <Link href="/login" className="btn btn-small min-h-10 whitespace-nowrap">Sign in</Link>}
            </div>
          </nav>
        </header>
        <div id="content">{children}</div>
        <footer className="no-print border-t border-line bg-surface py-14 text-sm">
          <div className="wrap grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.8fr_1fr_1fr_1fr]">
            <div className="max-w-sm">
              <Logo />
              <p className="mt-4 text-muted">A MortalByte school for AI, agents and cybersecurity. Practise only on systems you own or have written permission to test.</p>
              <p className="mt-4"><a className="link" href="mailto:mortaltechschool@gmail.com">mortaltechschool@gmail.com</a></p>
            </div>
            <FooterLinks title="Learn" links={[["Catalogue", "/#courses"], ["Free cheat sheet", "/#cheat-sheet"], ["My library", "/my-courses"]]} />
            <FooterLinks title="Help" links={[["Questions", "/#faq"], ["Refunds", "/policies#refunds"], ["Privacy", "/policies#privacy"], ["Terms", "/policies#terms"]]} />
            <FooterLinks title="Follow" links={[["Community", "https://community.mortaltechschool.in"], ["YouTube", "https://www.youtube.com/@mortaltechschool"], ["Instagram", "https://www.instagram.com/mortaltechschool/"]]} />
          </div>
          <p className="wrap mt-12 text-xs text-low">© {new Date().getFullYear()} Mortal Tech School. <a className="link" href="https://www.exchangerate-api.com">Rates By Exchange Rate API</a></p>
        </footer>
      </SearchProvider>
    </PricingProvider>
  );
}

const FooterLinks = ({ title, links }: { title: string; links: [string, string][] }) => (
  <div>
    <p className="font-semibold">{title}</p>
    <ul className="mt-2 text-muted">{links.map(([name, href]) => <li key={href}><a className="inline-block py-1.5 hover:text-ink" href={href}>{name}</a></li>)}</ul>
  </div>
);
