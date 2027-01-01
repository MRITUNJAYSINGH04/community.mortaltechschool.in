/* A community with its chat channels, for people who may enter it. */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GroupRoom } from "@/components/group-room";
import { CheckItem } from "@/components/ui";
import { GROUP_KINDS } from "@/lib/group-links";
import { getGroup, mayEnter } from "@/lib/groups";
import { getViewer } from "@/lib/http";
import { hasAccount } from "@/lib/session";

type Props = { params: Promise<{ slug: string }> };
const find = async ({ params }: Props) => { const group = await getGroup((await params).slug).catch(() => null); return group?.published ? group : null; };

export async function generateMetadata(props: Props): Promise<Metadata> {
  const group = await find(props);
  return group ? { title: group.title, description: group.about || undefined } : { title: "Not found" };
}

export default async function Page(props: Props) {
  const [group, viewer] = await Promise.all([find(props), getViewer().catch(() => null)]);
  if (!group) notFound();
  const inside = await mayEnter(viewer, group), signedIn = hasAccount(viewer);
  // Only people who may come in are shown the invite links.
  const links = inside && group.links.length > 0 && <ul className="mt-5 flex flex-wrap gap-3">{group.links.map((l, i) => <li key={i}><a className="btn btn-small" href={l.url} target="_blank" rel="noreferrer">{l.label || GROUP_KINDS[l.kind]}</a></li>)}</ul>;
  return (
    <main className="wrap pb-16 pt-8">
      <h1 className="text-[clamp(1.8rem,4vw,2.6rem)]">{group.title}</h1>
      {group.about && <p className="mt-3 max-w-2xl text-muted">{group.about}</p>}
      {links}
      {inside ? <GroupRoom channels={group.channels.map(({ id, name, topic, locked }) => ({ id, name, topic, locked }))} /> : (
        <div className="panel mt-8 max-w-xl p-6">
          <h2 className="text-xl">{signedIn ? "This community is for buyers" : "Sign in to come in"}</h2>
          <p className="mt-2 text-muted">{group.access === "open" ? "It's free. You only need an account." : group.product ? `It comes with ${group.product}.` : "It's open to everyone who has one of our courses or products."}</p>
          <ul className="mt-4 grid gap-2">{group.channels.slice(0, 6).map((c) => <CheckItem key={c.id}># {c.name}</CheckItem>)}</ul>
          <Link className="btn btn-main mt-6" href={signedIn ? "/courses" : `/login?new=1&next=${encodeURIComponent(`/groups/${group.slug}`)}`}>{signedIn ? "See the courses" : "Create an account or sign in"}</Link>
        </div>
      )}
    </main>
  );
}
