/* Admin: communities, channels and chat. */
"use client";

import { useState, type FormEvent } from "react";
import { GROUP_KINDS } from "@/lib/group-links";
import type { Channel, Group, GroupInput, GroupLink } from "@/lib/groups";
import { send } from "@/lib/send";
import { Chat } from "../chat";
import { Copy } from "./copy";
import { Note } from "./note";
import { useAct } from "./use-act";

type Props = { groups: Group[]; chats: { id: string; title: string }[]; bot: string | null; products: { id: string; title: string }[]; site: string };
const EMPTY: GroupInput = { id: null, slug: "", title: "", about: "", cover: "", access: "open", productId: null, links: [], published: true, channels: [{ id: null, name: "announcements", topic: "", locked: true, telegram: null }, { id: null, name: "general", topic: "", locked: false, telegram: null }] };
const toSlug = (text: string) => text.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);

export function Communities({ groups, chats, bot, products, site }: Props) {
  const { act, busy, note } = useAct();
  const [draft, setDraft] = useState<GroupInput | null>(null);
  const [room, setRoom] = useState<{ id: string; name: string } | null>(null);
  const edit = (g: Group) => { setDraft({ id: g.id, slug: g.slug, title: g.title, about: g.about, cover: g.cover, access: g.access, productId: g.productId, links: g.links, published: g.published, channels: g.channels }); scrollTo({ top: 0 }); };
  return (
    <>
      {draft ? <GroupForm key={draft.id ?? "new"} start={draft} chats={chats} bot={bot} products={products} site={site} onClose={() => setDraft(null)} /> : <button type="button" className="btn btn-main mb-6" onClick={() => setDraft(EMPTY)}>New community</button>}
      <div className="mb-3 empty:hidden"><Note note={note} /></div>
      {groups.length === 0 && !draft && <p className="panel px-6 py-10 text-center text-muted">No communities yet.</p>}
      <ul className="grid gap-4">{groups.map((g) => (
        <li key={g.id} className="panel p-5">
          <div className="flex flex-wrap items-start gap-x-6 gap-y-3"><div className="min-w-0 flex-1 basis-64"><p className="text-lg font-semibold">{g.title}</p><p className="text-sm text-muted">{g.access === "open" ? "Open to every account" : g.product ? `For buyers of ${g.product}` : "For anyone who bought something"}, {g.messages} {g.messages === 1 ? "message" : "messages"}</p></div>
            <span className={`text-sm font-semibold ${g.published ? "text-ok" : "text-low"}`}>{g.published ? "On the site" : "Hidden"}</span>
            {g.published && <Copy text={`${site}/groups/${g.slug}`} label="Copy link" />}<button type="button" className="btn btn-small" onClick={() => edit(g)}>Edit<span className="sr-only"> {g.title}</span></button>
            <button type="button" className="btn btn-small text-muted" disabled={busy} onClick={() => confirm(`Delete ${g.title} and all ${g.messages} messages in it? This can't be undone.`) && act("/api/admin/groups", { id: g.id }, "DELETE")}>Delete<span className="sr-only"> {g.title}</span></button></div>
          <div role="group" aria-label={`Channels of ${g.title}`} className="mt-4 flex flex-wrap pl-px pt-px">{g.channels.map((c) => <button key={c.id} type="button" aria-pressed={room?.id === c.id} className="chip px-4" onClick={() => setRoom(room?.id === c.id ? null : { id: c.id, name: c.name })}># {c.name}{c.telegram && <span className="ml-2 text-xs">Telegram</span>}</button>)}</div>
          {room && g.channels.some((c) => c.id === room.id) && <div className="mt-4 flex h-[26rem] border border-line bg-canvas"><Chat key={room.id} channel={`# ${room.name}`} url={`/api/admin/groups/messages?channel=${room.id}`} canWrite most={4000} post={async (body) => { const reply = await send("/api/admin/groups/messages", { channels: [room.id], body }); return reply.ok ? "" : reply.message; }} moderate={(id, hidden) => send("/api/admin/groups/messages", { id, hidden }, "PATCH")} /></div>}
          {g.links.length > 0 && <ul className="mt-4 flex flex-wrap gap-2">{g.links.map((l, i) => <li key={i}><a className="btn btn-small" href={l.url} target="_blank" rel="noreferrer">{l.label || GROUP_KINDS[l.kind]}</a></li>)}</ul>}
        </li>
      ))}</ul>
      {groups.length > 0 && <Announce groups={groups} />}
    </>
  );
}

/** One message for many channels. Linked Telegram groups get it too. WhatsApp has no way in for other sites, so it opens with the text ready. */
function Announce({ groups }: { groups: Group[] }) {
  const { act, busy, note } = useAct();
  const all = groups.flatMap((g) => g.channels.map((c) => ({ ...c, group: g.title })));
  const [text, setText] = useState(""), [to, setTo] = useState<string[]>([]);
  const whatsapp = groups.flatMap((g) => g.links.filter((l) => l.kind === "whatsapp").map((l) => ({ ...l, group: g.title })));
  return (
    <section className="panel mt-10 grid gap-5 p-5">
      <div><h2 className="text-lg">Send one message everywhere</h2><p className="mt-1 text-sm text-muted">It goes to the channels you tick, and to their Telegram groups.</p></div>
      <div className="flex flex-wrap gap-x-6 gap-y-2">{all.map((c) => <label key={c.id} className="flex cursor-pointer items-center gap-2.5 text-sm"><input type="checkbox" className="size-4 accent-signal" checked={to.includes(c.id)} onChange={(e) => setTo(e.target.checked ? [...to, c.id] : to.filter((id) => id !== c.id))} />{c.group}, #{c.name}</label>)}</div>
      <label><span className="label">Message</span><textarea rows={4} maxLength={4000} className="field" value={text} onChange={(e) => setText(e.target.value)} /></label>
      <div className="flex flex-wrap items-center gap-3"><button type="button" className="btn btn-main" disabled={busy || !text.trim() || !to.length} onClick={async () => { if ((await act("/api/admin/groups/messages", { channels: to, body: text }, "POST", `Sent to ${to.length} ${to.length === 1 ? "channel" : "channels"}.`)).ok) setText(""); }}>Send</button><a className={`btn ${text.trim() ? "" : "pointer-events-none opacity-50"}`} aria-disabled={!text.trim()} href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">Open in WhatsApp</a><Note note={note} /></div>
      {whatsapp.length > 0 && <p className="text-sm text-muted">WhatsApp doesn&apos;t let other sites write in a group. “Open in WhatsApp” fills in the text, and you choose your groups there.</p>}
    </section>
  );
}

function GroupForm({ start, chats, bot, products, site, onClose }: Omit<Props, "groups"> & { start: GroupInput; onClose: () => void }) {
  const { act, busy, note } = useAct();
  const [g, setG] = useState(start);
  const set = (part: Partial<GroupInput>) => setG((old) => ({ ...old, ...part }));
  const channel = (i: number, part: Partial<Channel>) => set({ channels: g.channels.map((c, n) => (n === i ? { ...c, ...part } : c)) });
  const link = (i: number, part: Partial<GroupLink>) => set({ links: g.links.map((l, n) => (n === i ? { ...l, ...part } : l)) });
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (start.channels.some((c) => c.id && !g.channels.some((x) => x.id === c.id)) && !confirm("You removed a channel. Its messages will be deleted. Go on?")) return;
    if ((await act("/api/admin/groups", { ...g, slug: g.slug || toSlug(g.title), links: g.links.filter((l) => l.url.trim()) })).ok) onClose();
  }
  return (
    <form onSubmit={submit} className="panel mb-8 grid gap-6 p-5">
      <div className="grid gap-4 sm:grid-cols-2"><label><span className="label">Name</span><input required minLength={2} maxLength={100} className="field" value={g.title} onChange={(e) => set({ title: e.target.value, ...(!g.id && { slug: toSlug(e.target.value) }) })} /></label><label><span className="label">Web address</span><span className="flex items-center gap-1 text-sm text-low"><span className="max-sm:hidden">{new URL(site).host}/groups/</span><input required maxLength={60} className="field min-w-0 font-mono" value={g.slug} onChange={(e) => set({ slug: e.target.value.toLowerCase() })} /></span></label></div>
      <label><span className="label">What it&apos;s about</span><textarea rows={2} maxLength={1000} className="field" value={g.about} onChange={(e) => set({ about: e.target.value })} /></label>
      <label className="max-w-md"><span className="label">Who can come in</span><select className="field" value={g.access === "open" ? "open" : g.productId ?? "any"} onChange={(e) => set(e.target.value === "open" ? { access: "open", productId: null } : { access: "buyers", productId: e.target.value === "any" ? null : e.target.value })}><option value="open">Anyone with an account</option><option value="any">Anyone who has any course or product</option>{products.map((p) => <option key={p.id} value={p.id}>Only people who have {p.title}</option>)}</select></label>
      <fieldset><legend className="label">Channels</legend>
        <ul className="grid gap-3">{g.channels.map((c, i) => (
          <li key={c.id ?? `new-${i}`} className="grid items-center gap-3 border border-line p-3 md:grid-cols-[12rem_minmax(0,1fr)_14rem_auto_auto]"><input aria-label={`Channel ${i + 1}: name`} required maxLength={50} placeholder="general" className="field" value={c.name} onChange={(e) => channel(i, { name: e.target.value })} /><input aria-label={`Channel ${i + 1}: topic`} maxLength={200} placeholder="What it's for (optional)" className="field" value={c.topic} onChange={(e) => channel(i, { topic: e.target.value })} />
            <select aria-label={`Channel ${i + 1}: Telegram group`} className="field" value={c.telegram ?? ""} onChange={(e) => channel(i, { telegram: e.target.value || null })}><option value="">No Telegram group</option>{c.telegram && !chats.some((x) => x.id === c.telegram) && <option value={c.telegram}>A group the bot has left</option>}{chats.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</select>
            <label className="flex items-center gap-2 whitespace-nowrap text-sm"><input type="checkbox" className="size-4 accent-signal" checked={c.locked} onChange={(e) => channel(i, { locked: e.target.checked })} />Only the team writes</label>
            <button type="button" className="btn btn-small" disabled={g.channels.length === 1} onClick={() => set({ channels: g.channels.filter((_, n) => n !== i) })}>Remove<span className="sr-only"> channel {c.name}</span></button></li>
        ))}</ul>
        <button type="button" className="btn btn-small mt-3" onClick={() => set({ channels: [...g.channels, { id: null, name: "", topic: "", locked: false, telegram: null }] })}>Add a channel</button>
        <p className="mt-3 text-sm text-muted">{bot ? (chats.length ? "Messages go both ways between a channel and its Telegram group." : `Add @${bot} to your Telegram group and make it an admin. Write one message there, then reload this page to choose the group.`) : "To join a Telegram group to a channel, connect a Telegram bot first under Settings, then Connections."}</p></fieldset>
      <fieldset><legend className="label">Your groups elsewhere</legend>
        <ul className="grid gap-2">{g.links.map((l, i) => <li key={i} className="flex flex-wrap gap-2"><select aria-label={`Group ${i + 1}: where`} className="field w-auto" value={l.kind} onChange={(e) => link(i, { kind: e.target.value as GroupLink["kind"] })}>{Object.entries(GROUP_KINDS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select><input aria-label={`Group ${i + 1}: name`} maxLength={60} placeholder="Name" className="field min-w-0 flex-1 basis-36" value={l.label} onChange={(e) => link(i, { label: e.target.value })} /><input aria-label={`Group ${i + 1}: link`} type="url" placeholder="https://chat.whatsapp.com/…" className="field min-w-0 flex-[2] basis-56" value={l.url} onChange={(e) => link(i, { url: e.target.value })} /><button type="button" className="btn" onClick={() => set({ links: g.links.filter((_, n) => n !== i) })}>Remove<span className="sr-only"> group {i + 1}</span></button></li>)}</ul>
        <button type="button" className="btn btn-small mt-3" onClick={() => set({ links: [...g.links, { kind: "whatsapp", label: "", url: "" }] })}>Add a WhatsApp, Telegram or Discord link</button></fieldset>
      <label className="flex cursor-pointer gap-3"><input type="checkbox" className="mt-1 size-4 accent-signal" checked={g.published} onChange={(e) => set({ published: e.target.checked })} />Show it on the site</label>
      <div className="flex flex-wrap items-center gap-4"><button className="btn btn-main" disabled={busy}>Save</button><button type="button" className="btn" onClick={onClose}>Cancel</button><Note note={note} /></div>
    </form>
  );
}
