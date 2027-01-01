/* Pieces shared by /courses/... and /p/... */
import Link from "next/link";
import { isFree, kindName, plural, shows, type Product } from "@/lib/catalog";
import { Price } from "./pricing-context";
import { PromoVideo } from "./promo-video";
import { CheckItem, Cover } from "./ui";

/** The cover picture, or the video when there is one. */
export const Hero = ({ p, className = "" }: { p: Product; className?: string }) => p.page.video ? <PromoVideo video={p.page.video} title={p.title} className={className} /> : <Cover slug={p.slug} kind={p.kind} track={p.track} thumbnail={p.thumbnail} className={className} />;

/** How many people have it. Only the real number, and only if there is one to show. */
export const Joined = ({ p }: { p: Product }) => p.page.count && p.students ? <span className="text-sm font-medium"><span className="font-mono">{p.students.toLocaleString("en-IN")}</span> {p.students === 1 ? "person has" : "people have"} joined</span> : null;

export const Skills = ({ p }: { p: Product }) => shows(p, "skills") && p.page.skills?.length ? <><h2 className="mb-2 mt-12 text-[1.6rem]">What you will be able to do</h2><p className="mb-5 text-muted">In simple words:</p><ul className="grid gap-x-10 gap-y-3 sm:grid-cols-2">{p.page.skills.map((s) => <CheckItem key={s}>{s}</CheckItem>)}</ul></> : null;

export const Gallery = ({ p }: { p: Product }) => shows(p, "gallery") && p.page.gallery?.length ? (
  <ul className="grid gap-4 sm:grid-cols-2">{p.page.gallery.map((url, i) => (
    // eslint-disable-next-line @next/next/no-img-element -- the address can be on any host
    <li key={url}><a href={url} target="_blank" rel="noreferrer"><img src={url} alt={`${p.title}, picture ${i + 1}`} loading="lazy" className="w-full rounded-md border border-line" /></a></li>
  ))}</ul>
) : null;

/** Other things on sale, chosen in the admin panel. */
export const More = ({ items }: { items: Product[] }) => (
  <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{items.map((m) => (
    <li key={m.id}><Link href={`/courses/${m.slug}`} className="card flex h-full sm:flex-col"><Cover slug={m.slug} kind={m.kind} track={m.track} thumbnail={m.thumbnail} className="border-line max-sm:!aspect-auto max-sm:!w-28 max-sm:shrink-0 max-sm:border-r sm:border-b" /><span className="block min-w-0 p-4 sm:p-5"><span className="block text-sm text-low">{kindName(m)}{m.lessons > 0 && `, ${plural(m.lessons, "lesson")}`}</span><span className="mt-1 block font-semibold">{m.title}</span>{!m.waitlist && <span className="mt-3 block"><Price product={m} className={isFree(m) ? "" : "font-semibold"} /></span>}</span></Link></li>
  ))}</ul>
);

/** The page's own colour, if it has one. */
export const coloured = (p: Pick<Product, "page">) => (p.page.colour ? ({ "--color-signal": p.page.colour, "--color-mint": p.page.colour, "--signal-edge": "rgb(255 255 255 / 0.25)" } as React.CSSProperties) : undefined);
export const access = (p: Product) => (p.page.days ? `Open for ${plural(p.page.days, "day")} from when you join` : "No expiry date");
