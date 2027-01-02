/* /links: one page with every link, for an Instagram or LinkedIn bio. */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Traffic } from "@/components/traffic";
import { Icon, LogoMark } from "@/components/ui";
import { getContent } from "@/lib/content";
import { shareCard } from "@/lib/share";
import { getLinkPage } from "@/lib/link-page";
import { socials } from "@/lib/site-content";

export async function generateMetadata(): Promise<Metadata> {
  const { title, about, photo } = await getLinkPage();
  return { title, description: about || undefined, robots: { index: false }, openGraph: shareCard(title, about, "/links", photo) };
}

/** All links in one place, for a social media bio. */
export default async function Page() {
  const [page, content] = await Promise.all([getLinkPage(), getContent()]);
  if (!page.on) notFound();
  return (
    <div className="site"><main className="mx-auto min-h-dvh max-w-[34rem] px-5 pb-16 pt-12">
      <Traffic />
      <div className="text-center">
        {/* eslint-disable-next-line @next/next/no-img-element -- the address can be on any host */}
        {page.photo ? <img src={page.photo} alt="" data-piece className="mx-auto size-24 rounded-full border border-edge object-cover" /> : <div data-piece className="mx-auto size-24"><LogoMark className="size-24" /></div>}
        <h1 className="mt-5 text-[1.6rem]">{page.title}</h1>
        {page.about && <p className="mt-2 whitespace-pre-line text-muted">{page.about}</p>}
        <ul className="mt-5 flex flex-wrap justify-center gap-2">{socials(content).map((s) => <li key={s.href}><a href={s.href} target="_blank" rel="noopener" aria-label={s.name} className="grid size-11 place-items-center rounded-full border border-line text-muted hover:border-edge hover:text-ink"><Icon name={s.icon} /></a></li>)}</ul>
      </div>
      <ul className="mt-8 grid gap-3.5">{page.items.filter((item) => item.on).map((item, i) => (
        <li key={i}><a href={item.url} target="_blank" rel="noopener" className="panel flex min-h-[4.5rem] items-center gap-4 p-3 transition-colors hover:border-signal hover:bg-raised">
          {/* eslint-disable-next-line @next/next/no-img-element -- the address can be on any host */}
          {item.image && <img src={item.image} alt="" loading="lazy" className="size-14 shrink-0 rounded object-cover" />}
          <span className={`min-w-0 flex-1 ${item.image ? "" : "pl-2"}`}><span className="block font-semibold">{item.title}</span>{item.text && <span className="mt-0.5 block text-sm text-muted">{item.text}</span>}</span><Icon name="link" className="mr-1 size-4 text-low" />
        </a></li>
      ))}</ul>
    </main></div>
  );
}
