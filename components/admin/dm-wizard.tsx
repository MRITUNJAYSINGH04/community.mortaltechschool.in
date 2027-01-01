/* Admin: the steps that make an auto DM, with a phone that shows what people will get. */
"use client";

import { useEffect, useState } from "react";
import type { Button, Rule } from "@/lib/auto-dm";
import { ASKS, LONGEST_WAIT, MOST_FOLLOWUPS, span, TRIGGERS, type Ask, type FollowUp, type Scope, type Trigger } from "@/lib/dm-text";
import { send } from "@/lib/send";
import type { InstagramPost } from "@/lib/social-api";
import { Icon } from "../ui";
import { Note } from "./note";
import { Face } from "./platform";
import { useAct } from "./use-act";

export type Mine = { id: string; name: string; handle: string; avatar: string; platform: "instagram" };
export type Draft = Omit<Rule, "id" | "active" | "words" | "replies"> & { id: string | null; words: string; any: boolean; replies: string };
export const blank = (trigger: Trigger, accounts: Mine[]): Draft => ({
  id: null, name: "", trigger, scope: trigger === "comment" ? "chosen" : "all", accounts: accounts[0] ? [accounts[0].id] : [], posts: [], cover: "", words: "", any: false, replies: trigger === "comment" ? "Sent! Check your DMs, {name}" : "",
  message: "Hi {name}! Here is the link you asked for.", buttons: [{ label: "Open the link", url: "" }], ask_follow: false, ask_email: false, texts: {}, followups: [],
});

const ICONS: Record<Trigger, "text" | "mail" | "clock" | "watch" | "instagram"> = { comment: "text", dm: "mail", story: "clock", live: "watch", share: "instagram" };
export const TriggerIcon = ({ trigger, className }: { trigger: Trigger; className?: string }) => <Icon name={ICONS[trigger]} className={className} />;
const ABOUT: Record<Trigger, string> = {
  comment: "They comment a word like “link” and get it in their DMs.", dm: "They write a word to you and get the answer at once.", story: "They reply to any of your stories.",
  live: "Only while you are live. Meta has to approve your app for this one.", share: "They send you any post or reel in a DM.",
};

/** The first question: what starts it. */
export const Chooser = ({ onPick }: { onPick: (trigger: Trigger) => void }) => (
  <ul className="grid gap-2">{(Object.keys(TRIGGERS) as Trigger[]).map((t) => (
    <li key={t}><button type="button" onClick={() => onPick(t)} className="flex w-full items-center gap-4 rounded-lg border border-line p-4 text-left hover:border-signal hover:bg-raised"><span className="grid size-10 shrink-0 place-items-center rounded-lg bg-raised"><TriggerIcon trigger={t} /></span><span className="min-w-0 flex-1"><span className="block font-semibold">{TRIGGERS[t].title}</span><span className="block text-sm text-muted">{ABOUT[t]}</span></span><Icon name="chevron" className="size-5 -rotate-90 text-low" /></button></li>
  ))}</ul>
);

type Post = InstagramPost & { account: string };
const Choice = ({ name, on, onPick, children }: { name: string; on: boolean; onPick: () => void; children: string }) => <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border border-line px-4 py-2.5 has-checked:border-signal has-checked:bg-raised"><input type="radio" name={name} className="size-4 accent-signal" checked={on} onChange={onPick} />{children}</label>;

/** Up to three buttons, each with a link. `of` tells them apart for screen readers. */
function Buttons({ list, onChange, of = "" }: { list: Button[]; onChange: (list: Button[]) => void; of?: string }) {
  const change = (i: number, part: Partial<Button>) => onChange(list.map((b, n) => (n === i ? { ...b, ...part } : b)));
  return (
    <fieldset className="min-w-0"><legend className="label">Buttons with a link (up to 3)</legend>
      <ul className="grid gap-2">{list.map((b, i) => <li key={i} className="flex flex-wrap gap-2"><input aria-label={`${of}Button ${i + 1}: words`} maxLength={20} placeholder="Open the link" className="field min-w-0 flex-1 basis-32" value={b.label} onChange={(e) => change(i, { label: e.target.value })} /><input aria-label={`${of}Button ${i + 1}: link`} type="url" placeholder="https://" className="field min-w-0 flex-[2] basis-44" value={b.url} onChange={(e) => change(i, { url: e.target.value })} /><button type="button" aria-label={`${of}Remove button ${i + 1}`} className="btn px-3" onClick={() => onChange(list.filter((_, n) => n !== i))}><Icon name="close" className="size-4" /></button></li>)}</ul>
      {list.length < 3 && <button type="button" className={`btn btn-small ${list.length ? "mt-3" : ""}`} onClick={() => onChange([...list, { label: "", url: "" }])}>Add a button</button>}</fieldset>
  );
}
const unfinished = (list: Button[]) => { const half = list.find((b) => !b.url.trim() || !b.label.trim()); return !half ? "" : half.url.trim() ? "Give every button a name." : `Add the link for “${half.label.trim() || "the button"}”, or remove that button.`; };

/** Messages that go out by themselves after the main one, each after its own wait. */
function FollowUps({ list, onChange }: { list: FollowUp[]; onChange: (list: FollowUp[]) => void }) {
  const change = (i: number, part: Partial<FollowUp>) => onChange(list.map((f, n) => (n === i ? { ...f, ...part } : f)));
  const total = list.reduce((n, f) => n + f.wait, 0), number = (value: string, most: number) => Math.min(most, Math.max(0, Math.floor(Number(value)) || 0));
  return (
    <fieldset className="grid min-w-0 gap-3"><legend className="label">Follow-up messages (up to {MOST_FOLLOWUPS})</legend>
      <p className="-mt-1 text-sm text-low">They go out by themselves, one after another. Instagram allows this for 24 hours after the person taps or writes, so all the waits together can be up to {span(LONGEST_WAIT)}.</p>
      {list.map((f, i) => (
        <div key={i} className="grid gap-4 rounded-lg border border-line p-4">
          <div className="flex items-center justify-between gap-3"><h3 className="font-semibold">Follow-up {i + 1}</h3><button type="button" aria-label={`Remove follow-up ${i + 1}`} className="btn btn-small px-3" onClick={() => onChange(list.filter((_, n) => n !== i))}><Icon name="close" className="size-4" /></button></div>
          <div className="flex flex-wrap items-center gap-2"><span>Send it</span>
            <input type="number" min={0} max={23} inputMode="numeric" placeholder="0" aria-label={`Follow-up ${i + 1}: hours to wait`} className="field w-20" value={Math.floor(f.wait / 60) || ""} onChange={(e) => change(i, { wait: number(e.target.value, 23) * 60 + (f.wait % 60) })} /><span>h</span>
            <input type="number" min={0} max={59} inputMode="numeric" placeholder="0" aria-label={`Follow-up ${i + 1}: minutes to wait`} className="field w-20" value={f.wait % 60 || ""} onChange={(e) => change(i, { wait: Math.floor(f.wait / 60) * 60 + number(e.target.value, 59) })} /><span>min after {i ? `follow-up ${i}` : "the message"}</span></div>
          <label><span className="label">Message</span><textarea rows={3} maxLength={900} placeholder="Hi {name}, did you get a chance to look?" className="field" value={f.message} onChange={(e) => change(i, { message: e.target.value })} /></label>
          <Buttons of={`Follow-up ${i + 1}, `} list={f.buttons} onChange={(buttons) => change(i, { buttons })} />
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">{list.length < MOST_FOLLOWUPS && <button type="button" className="btn btn-small" onClick={() => onChange([...list, { wait: 30, message: "", buttons: [] }])}>Add a follow-up</button>}
        {list.length > 0 && <span className={`text-sm ${total > LONGEST_WAIT ? "text-warn" : "text-low"}`}>The last one goes out {span(total)} after the message.</span>}</div>
    </fieldset>
  );
}

/** Three steps: where, what they write, and what they get. */
export function DmWizard({ start, accounts, onDone }: { start: Draft; accounts: Mine[]; onDone: () => void }) {
  const { act, busy, note, setNote } = useAct();
  const [d, setD] = useState(start), [at, setAt] = useState(0);
  const [posts, setPosts] = useState<Post[] | null>(null), [trouble, setTrouble] = useState("");
  const set = (part: Partial<Draft>) => { setNote(null); setD((old) => ({ ...old, ...part })); };
  const t = TRIGGERS[d.trigger], from = accounts.filter((a) => !d.accounts.length || d.accounts.includes(a.id)), face = from[0], choosing = d.trigger === "comment" && d.scope === "chosen", key = from.map((a) => a.id).join();

  useEffect(() => {
    if (!choosing || !key) return;
    let gone = false;
    void (async () => {
      const replies = await Promise.all(accounts.filter((a) => key.split(",").includes(a.id)).map(async (a) => ({ a, reply: await send<InstagramPost[]>(`/api/admin/social/accounts?id=${a.id}`, undefined, "GET") })));
      if (gone) return;
      setPosts(replies.flatMap(({ a, reply }) => (reply.ok ? reply.data.map((p) => ({ ...p, account: a.handle })) : [])).sort((x, y) => y.at.localeCompare(x.at)));
      setTrouble(replies.flatMap(({ a, reply }) => (reply.ok ? [] : [`@${a.handle}: ${reply.message}`])).join(" "));
    })();
    return () => { gone = true; };
  }, [choosing, key, accounts]);

  const words = d.any ? [] : d.words.split(/[,\n]/).map((w) => w.trim()).filter(Boolean), buttons = d.buttons.filter((b) => b.url.trim());
  const first = d.followups.flatMap((f, i) => { const wrong = f.wait < 1 ? "set how long to wait (1 minute or more)." : !f.message.trim() ? "write the message." : unfinished(f.buttons); return wrong ? [`Follow-up ${i + 1}: ${wrong}`] : []; })[0];
  const late = d.followups.reduce((n, f) => n + f.wait, 0) > LONGEST_WAIT ? `All the waits together can be up to ${span(LONGEST_WAIT)}. Make one of them shorter.` : "", byComment = d.trigger === "comment" || d.trigger === "live";
  const problem = [choosing && !d.posts.length ? "Choose a post first." : "", !d.any && !words.length ? "Write at least one word, or choose any." : "", !d.message.trim() ? "Write the message." : unfinished(d.buttons) || first || late];
  const title = d.name.trim() || `${words.length ? words.slice(0, 3).join(", ") : `Any ${t.say}`}`;
  async function next() {
    if (problem[at]) return setNote({ text: problem[at], bad: true });
    if (at < 2) { setNote(null); return setAt(at + 1); }
    const texts = Object.fromEntries((Object.keys(ASKS) as Ask[]).map((k) => [k, d.texts[k]?.trim() === ASKS[k].text ? "" : d.texts[k]?.trim() ?? ""]));
    const body = { id: d.id, name: title, trigger: d.trigger, scope: d.trigger === "comment" ? d.scope : "all", accounts: d.accounts, posts: choosing ? d.posts : [], cover: choosing ? posts?.find((p) => d.posts.includes(p.id))?.picture ?? d.cover : "", words, replies: d.trigger === "comment" ? d.replies.split("\n").map((w) => w.trim()).filter(Boolean) : [], message: d.message, buttons, ask_follow: d.ask_follow, ask_email: d.ask_email, texts, followups: d.followups };
    if ((await act("/api/admin/social/rules", body)).ok) onDone();
  }

  return (
    <div className="grid items-start gap-8 md:grid-cols-[minmax(0,1fr)_17rem]">
      <div className="min-w-0">
        <div className="mb-5 flex flex-wrap items-center gap-3">{face ? <Face {...face} /> : <span className="grid size-10 place-items-center rounded-full bg-raised"><Icon name="instagram" /></span>}<span className="min-w-0 flex-1"><span className="block truncate font-semibold">{face ? (from.length > 1 ? `${from.length} accounts` : face.name) : "No account connected yet"}</span><span className="block truncate text-sm text-low">{from.map((a) => `@${a.handle}`).join(", ") || "It starts once you connect one."}</span></span></div>

        {at === 0 && <div className="grid gap-5">
          {accounts.length > 1 && <fieldset><legend className="label">Which account</legend><div className="flex flex-wrap gap-2">
            {[{ id: "", handle: "" }, ...accounts].map((a) => <label key={a.id} className="cursor-pointer rounded-lg border border-line px-3 py-2 text-sm has-checked:border-signal has-checked:bg-raised has-focus-visible:outline-2 has-focus-visible:outline-signal"><input type="checkbox" className="sr-only" checked={a.id ? d.accounts.includes(a.id) : !d.accounts.length} onChange={(e) => { setPosts(null); set({ posts: [], accounts: !a.id ? [] : e.target.checked ? [...d.accounts, a.id] : d.accounts.filter((x) => x !== a.id) }); }} />{a.id ? `@${a.handle}` : "All accounts"}</label>)}</div></fieldset>}
          {d.trigger === "comment" ? <fieldset className="min-w-0"><legend className="label">The comment is on</legend>
            <div className="grid gap-2 sm:grid-cols-3">{([["chosen", "A specific post or reel"], ["all", "Any post or reel"], ["next", "My next post or reel"]] as [Scope, string][]).map(([id, text]) => <Choice key={id} name="scope" on={d.scope === id} onPick={() => set({ scope: id })}>{text}</Choice>)}</div>
            {choosing && <div className="mt-4">{trouble && <p role="alert" className="mb-2 text-sm text-warn">{trouble}</p>}
              {!key ? <p className="text-sm text-muted">Your posts show up here once an account is connected.</p> : !posts ? <p role="status" className="text-sm text-muted">Getting your posts…</p> : !posts.length && !trouble ? <p className="text-sm text-muted">This account has no posts yet.</p>
                : <ul className="thin-scroll -m-1 grid max-h-80 grid-cols-3 gap-2 overflow-y-auto p-1 sm:grid-cols-4">{posts.map((p) => (
                  <li key={p.id}><label className="relative block cursor-pointer overflow-hidden rounded-lg border-2 border-line has-checked:border-signal has-focus-visible:outline-2 has-focus-visible:outline-signal"><input type="checkbox" className="peer sr-only" checked={d.posts.includes(p.id)} onChange={(e) => set({ posts: e.target.checked ? [...d.posts, p.id] : d.posts.filter((id) => id !== p.id) })} />
                    {/* eslint-disable-next-line @next/next/no-img-element -- it comes from Instagram */}
                    <span className="relative grid aspect-[4/5] place-items-center bg-raised text-low"><Icon name={p.kind === "VIDEO" ? "play" : "instagram"} />{p.picture && <img src={p.picture} alt="" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.hidden = true; }} className="absolute inset-0 size-full object-cover [&[hidden]]:hidden" />}</span>
                    <span className="absolute right-1.5 top-1.5 hidden size-6 place-items-center rounded-full bg-signal text-canvas peer-checked:grid"><Icon name="check" className="size-4 stroke-[3]" /></span>
                    <span className="block truncate px-2 py-1.5 text-xs text-muted">{from.length > 1 && `@${p.account} `}{p.caption || new Date(p.at).toLocaleDateString("en-GB")}</span></label></li>
                ))}</ul>}</div>}
            {d.scope === "next" && <p className="mt-3 text-sm text-muted">It waits for the first post after you switch this on, and stays with that one.</p>}
          </fieldset> : <p className="text-muted">{ABOUT[d.trigger]}{d.trigger !== "live" && " One person gets one answer a day."}</p>}
        </div>}

        {at === 1 && <div className="grid gap-5">
          <fieldset><legend className="label">What does the {t.say} say?</legend><div className="grid gap-2 sm:grid-cols-2"><Choice name="any" on={!d.any} onPick={() => set({ any: false })}>Certain words</Choice><Choice name="any" on={d.any} onPick={() => set({ any: true })}>{`Any ${t.say}`}</Choice></div></fieldset>
          {!d.any && <label><span className="label">Words</span><input autoFocus className="field" placeholder="link, pdf, send" value={d.words} onChange={(e) => set({ words: e.target.value })} /><span className="mt-1.5 block text-sm text-low">Put commas between them. Capital letters don&apos;t matter.</span></label>}
          {d.trigger === "comment" && <label><span className="label">Public reply under the comment (optional)</span><textarea rows={3} className="field" value={d.replies} onChange={(e) => set({ replies: e.target.value })} /><span className="mt-1.5 block text-sm text-low">Write one on each line. A different one is picked each time.</span></label>}
        </div>}

        {at === 2 && <div className="grid gap-5">
          <label><span className="label">Message</span><textarea rows={4} maxLength={900} className="field" value={d.message} onChange={(e) => set({ message: e.target.value })} /><span className="mt-1.5 block text-sm text-low">{"{name}"} becomes their Instagram name.</span></label>
          <Buttons list={d.buttons} onChange={(buttons) => set({ buttons })} />
          <fieldset className="grid gap-2"><legend className="label">Before they get it</legend>
            {([["ask_follow", "Ask them to follow first", ["follow"]], ["ask_email", "Ask for their email first", ["email"]]] as const).map(([field, text, asks]) => (
              <div key={field} className="rounded-lg border border-line px-4 py-3 has-checked:border-signal"><label className="flex cursor-pointer items-center gap-3"><input type="checkbox" className="size-4 accent-signal" checked={d[field]} onChange={(e) => set({ [field]: e.target.checked })} /><span className="font-medium">{text}</span></label>
                {d[field] && asks.map((k) => <textarea key={k} rows={2} maxLength={300} aria-label={`Words for: ${text}`} className="field mt-3" value={d.texts[k] || ASKS[k].text} onChange={(e) => set({ texts: { ...d.texts, [k]: e.target.value } })} />)}</div>
            ))}
          </fieldset>
          <FollowUps list={d.followups} onChange={(followups) => set({ followups })} />
          {byComment && (d.ask_follow || d.ask_email || d.followups.length > 0) && <label className="rounded-lg border border-signal/50 p-4"><span className="label">First message, sent when they comment</span><textarea rows={2} maxLength={300} className="field" value={d.texts.open || ASKS.open.text} onChange={(e) => set({ texts: { ...d.texts, open: e.target.value } })} /><span className="mt-1.5 block text-sm text-low">After a comment, Instagram allows only one message until the person taps or writes back. So this goes first, with a “{ASKS.open.button}” button, and the rest follows their tap.</span></label>}
          <label><span className="label">Name, only for you</span><input maxLength={100} placeholder={title} className="field" value={d.name} onChange={(e) => set({ name: e.target.value })} /></label>
        </div>}

        <div className="mt-5 empty:hidden"><Note note={note} /></div>
        <div className="mt-6 flex items-center justify-between gap-3 border-t border-line pt-4"><button type="button" className={`btn ${at ? "" : "invisible"}`} onClick={() => { setNote(null); setAt(at - 1); }}>Back</button><span className="text-sm text-low">Step {at + 1} of 3</span><button type="button" className="btn btn-main" disabled={busy} onClick={next}>{at < 2 ? "Next" : d.id ? "Save" : "Turn on"}</button></div>
      </div>
      <Preview d={d} word={words[0] ?? (d.trigger === "share" ? "Shared a reel" : "Nice!")} handle={face?.handle ?? "you"} />
    </div>
  );
}

/** The whole talk as the other person sees it. */
function Preview({ d, word, handle }: { d: Draft; word: string; handle: string }) {
  const fill = (text: string) => text.replaceAll("{name}", "@asha").replaceAll("{account}", `@${handle}`), say = (k: Ask) => fill(d.texts[k] || ASKS[k].text);
  const talk: { me?: boolean; wait?: string; text: string; buttons?: string[] }[] = [{ me: true, text: word }], byComment = d.trigger === "comment" || d.trigger === "live";
  if (byComment && (d.ask_follow || d.ask_email || d.followups.length)) talk.push({ text: say("open"), buttons: [ASKS.open.button] }, { me: true, text: ASKS.open.button });
  if (d.ask_follow) talk.push({ text: say("follow"), buttons: [`Open @${handle}`.slice(0, 20), ASKS.follow.button] }, { me: true, text: ASKS.follow.button });
  if (d.ask_email) talk.push({ text: say("email") }, { me: true, text: "asha@example.com" });
  talk.push({ text: fill(d.message), buttons: d.buttons.filter((b) => b.label).map((b) => b.label) });
  for (const f of d.followups) talk.push({ wait: `${span(f.wait)} later`, text: fill(f.message) || "…", buttons: f.buttons.filter((b) => b.label).map((b) => b.label) });
  return (
    <figure aria-label="What they will see" className="thin-scroll hidden max-h-[32rem] overflow-y-auto rounded-2xl border border-line bg-canvas p-4 md:block"><figcaption className="mb-4 text-center text-xs text-low">What they will see</figcaption>
      <div className="grid gap-3 text-sm">{talk.map((m, i) => m.me ? <p key={i} className="ml-auto w-fit max-w-[85%] break-words rounded-2xl bg-white/10 px-3.5 py-2">{m.text}</p> : <div key={i}>{m.wait && <p className="mb-3 text-center text-xs text-low">{m.wait}</p>}<div className="max-w-[90%] overflow-hidden rounded-2xl bg-raised"><p className="whitespace-pre-line break-words px-3.5 py-2.5">{m.text}</p>{m.buttons?.map((b, n) => <p key={n} className="border-t border-line px-3.5 py-2 text-center font-semibold">{b}</p>)}</div></div>)}</div>
    </figure>
  );
}
