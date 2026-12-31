import type { Metadata } from "next";
import { CommunityForm } from "@/components/community-form";
import { CheckItem, Icon } from "@/components/ui";
import { CHANNELS, EMAIL } from "@/lib/site";

export const metadata: Metadata = { title: "Join the community", description: "Visual Virtuoso is Mortal Tech School's free community on WhatsApp and Telegram, for students, developers, creators and founders.", alternates: { canonical: "/community" } };

export default function Page() {
  return (
    <main className="wrap grid items-start gap-x-16 gap-y-12 overflow-x-clip pb-20 pt-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:pt-16">
      <div>
        <h1 className="h1">Join our community</h1>
        <p className="mt-5 max-w-xl text-lg text-muted">Visual Virtuoso is our free community for students, developers, creators and founders, on WhatsApp and Telegram.</p>
        <ul className="mt-8 grid gap-3">
          <CheckItem>News about workshops, new courses and new lessons</CheckItem>
          <CheckItem>A WhatsApp channel for students, and another for people at work</CheckItem>
          <CheckItem>Mritunjay&apos;s Telegram channel, for updates and resources</CheckItem>
        </ul>
        <h2 className="mb-4 mt-12 text-[1.3rem]">Find us anywhere</h2>
        <ul className="grid max-w-xl gap-3 sm:grid-cols-2">
          {([["youtube", CHANNELS.youtube], ["instagram", CHANNELS.instagram], ["instagram", { ...CHANNELS.founder, name: "Mritunjay on Instagram" }], ["mail", { name: "Email", handle: EMAIL, href: `mailto:${EMAIL}` }]] as const).map(([icon, c]) => (
            <li key={c.href}><a href={c.href} {...(c.href.startsWith("http") && { target: "_blank", rel: "noopener" })} className="panel flex h-full items-center gap-4 p-4 transition-colors hover:border-edge hover:bg-raised"><Icon name={icon} className="size-6 text-signal" /><span className="min-w-0"><span className="block font-semibold">{c.name}</span><span className="block break-words text-sm text-muted">{c.handle}</span></span></a></li>
          ))}
        </ul>
      </div>
      <div className="panel p-6 sm:p-8"><CommunityForm /></div>
    </main>
  );
}
