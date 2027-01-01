/* /community: the groups people can join, and the form that adds them to the community list. */
import type { Metadata } from "next";
import { CommunityForm } from "@/components/community-form";
import { CheckItem, Icon } from "@/components/ui";
import Link from "next/link";
import { listGroups } from "@/lib/groups";
import { getContent } from "@/lib/content";
import { getInvites } from "@/lib/link-page";
import { socials } from "@/lib/site-content";

export const metadata: Metadata = { title: "Join the community", description: "Visual Virtuoso is Mortal Tech School's free community on WhatsApp and Telegram, for students, developers, creators and founders.", alternates: { canonical: "/community" } };

export default async function Page() {
  const [content, groups, invites] = await Promise.all([getContent(), listGroups(true).catch(() => []), getInvites().catch(() => [])]), rooms = invites.filter((g) => g.on), { communityPage: words, links } = content;
  return (
    <main className="wrap grid items-start gap-x-16 gap-y-12 overflow-x-clip pb-20 pt-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:pt-16">
      <div>
        <h1 className="h1">{words.title}</h1>
        <p className="mt-5 max-w-xl text-lg text-muted">{words.text}</p>
        <ul className="mt-8 grid gap-3">{words.points.map((point) => <CheckItem key={point}>{point}</CheckItem>)}</ul>
        {rooms.length > 0 && <><h2 className="mb-4 mt-12 text-[1.3rem]">Our groups</h2><ul className="grid max-w-xl gap-3">{rooms.map((g) => <li key={g.url}><a href={g.url} target="_blank" rel="noopener" className="panel flex items-center gap-4 p-4 transition-colors hover:border-edge hover:bg-raised"><Icon name={g.kind} className="size-6 text-signal" /><span className="min-w-0 flex-1"><span className="block font-semibold">{g.title}</span>{g.about && <span className="mt-0.5 block text-sm text-muted">{g.about}</span>}</span><span className="text-sm font-semibold">Join</span></a></li>)}</ul></>}
        {groups.length > 0 && <><h2 className="mb-4 mt-12 text-[1.3rem]">Chat here on the site</h2><ul className="grid max-w-xl gap-3">{groups.map((g) => <li key={g.id}><Link href={`/groups/${g.slug}`} className="panel block p-4 transition-colors hover:border-edge hover:bg-raised"><span className="font-semibold">{g.title}</span><span className="mt-0.5 block text-sm text-muted">{g.about || `${g.channels.length} channels`}{g.access === "buyers" && " For buyers."}</span></Link></li>)}</ul></>}
        <h2 className="mb-4 mt-12 text-[1.3rem]">Find us anywhere</h2>
        <ul className="grid max-w-xl gap-3 sm:grid-cols-2">
          {[...socials(content).filter((c) => c.icon !== "telegram"), { icon: "mail" as const, name: "Email", handle: links.email, href: `mailto:${links.email}` }].map((c) => (
            <li key={c.href}><a href={c.href} {...(c.href.startsWith("http") && { target: "_blank", rel: "noopener" })} className="panel flex h-full items-center gap-4 p-4 transition-colors hover:border-edge hover:bg-raised"><Icon name={c.icon} className="size-6 text-signal" /><span className="min-w-0"><span className="block font-semibold">{c.name}</span><span className="block break-words text-sm text-muted">{c.handle}</span></span></a></li>
          ))}
        </ul>
      </div>
      <div className="panel p-6 sm:p-8"><CommunityForm links={links} /></div>
    </main>
  );
}
