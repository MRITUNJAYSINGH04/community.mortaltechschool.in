import type { Metadata } from "next";
import { CommunityForm } from "@/components/community-form";
import { CheckItem, Icon } from "@/components/ui";
import { getContent } from "@/lib/content";
import { socials } from "@/lib/site-content";

export const metadata: Metadata = { title: "Join the community", description: "Visual Virtuoso is Mortal Tech School's free community on WhatsApp and Telegram, for students, developers, creators and founders.", alternates: { canonical: "/community" } };

export default async function Page() {
  const content = await getContent(), { communityPage: words, links } = content;
  return (
    <main className="wrap grid items-start gap-x-16 gap-y-12 overflow-x-clip pb-20 pt-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:pt-16">
      <div>
        <h1 className="h1">{words.title}</h1>
        <p className="mt-5 max-w-xl text-lg text-muted">{words.text}</p>
        <ul className="mt-8 grid gap-3">{words.points.map((point) => <CheckItem key={point}>{point}</CheckItem>)}</ul>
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
