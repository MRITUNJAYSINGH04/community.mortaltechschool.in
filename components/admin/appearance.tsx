/* Admin: the editor for the site's words, colours, pictures and motion. */
"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { uploadPicture } from "@/lib/picture";
import { send } from "@/lib/send";
import { contrast, DEFAULTS, SECTIONS, type Link, type SiteContent } from "@/lib/site-content";
import { Arrows, Lines, Text } from "./fields";

type Change = (edit: (draft: SiteContent) => void) => void;
type Saved = { id: string; at: string; title: string };
const TABS = [["home", "Home page"], ["look", "Colours and motion"], ["pages", "Other pages"], ["contact", "Menu, links and footer"], ["versions", "Earlier versions"]] as const;
type Tab = (typeof TABS)[number][0];
/** The page each tab is best judged on. */
const SHOWS: Record<Tab, string> = { home: "/", look: "/", pages: "/courses", contact: "/", versions: "/" };

export function AppearanceEditor({ initial, hasDraft, versions: first }: { initial: SiteContent; hasDraft: boolean; versions: Saved[] }) {
  const [content, setContent] = useState(initial);
  const [tab, setTab] = useState<Tab>("home");
  const [dirty, setDirty] = useState(false);
  const [draft, setDraft] = useState(hasDraft);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  const [view, setView] = useState<{ n: number; path: string; phone: boolean } | null>(null);
  const [stamp, setStamp] = useState(0);
  const [versions, setVersions] = useState(first);

  const during = useRef<((draft: SiteContent) => void)[] | null>(null);
  const change: Change = (edit) => {
    during.current?.push(edit);
    setContent((current) => { const next = structuredClone(current); edit(next); return next; });
    setDirty(true);
    setNote(null);
  };
  /** Swaps everything at once. The stamp makes the boxes that keep their own text start again. */
  const load = (next: SiteContent) => { setContent(next); setStamp((n) => n + 1); };

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [dirty]);

  async function preview() {
    setBusy("preview");
    during.current = [];
    const reply = await send("/api/admin/appearance", { content }, "PUT");
    setBusy("");
    const later = during.current ?? [];
    during.current = null;
    if (!reply.ok) return setNote({ text: reply.message, bad: true });
    setDirty(later.length > 0);
    setDraft(true);
    setNote({ text: "Draft saved. Only you can see it, in the preview and on the site." });
    setView((v) => ({ n: (v?.n ?? 0) + 1, path: v?.path ?? SHOWS[tab], phone: v?.phone ?? false }));
  }

  async function publish() {
    if (!confirm("Publish these changes to the live site? Every visitor will see them straight away.")) return;
    setBusy("publish");
    during.current = [];
    const reply = await send<{ content: SiteContent }>("/api/admin/appearance", { content });
    setBusy("");
    const later = during.current ?? [], next = structuredClone(reply.ok ? reply.data.content : content);
    during.current = null;
    if (!reply.ok) return setNote({ text: reply.message, bad: true });
    for (const edit of later) edit(next); // typed while it was publishing
    setContent(next);
    setDirty(later.length > 0);
    setDraft(false);
    setVersions((list) => [{ id: "", at: new Date().toISOString(), title: reply.data.content.hero.title }, ...list].slice(0, 10));
    setNote({ text: "Published. The live site has your changes now." });
    setView((v) => v && { ...v, n: v.n + 1 });
  }

  async function discard() {
    if (!confirm("Throw away every change you haven't published?")) return;
    setBusy("discard");
    const reply = await send<{ content: SiteContent }>("/api/admin/appearance", undefined, "DELETE");
    setBusy("");
    if (!reply.ok) return setNote({ text: reply.message, bad: true });
    load(reply.data.content);
    setDirty(false);
    setDraft(false);
    setNote({ text: "Back to what is live." });
    setView((v) => v && { ...v, n: v.n + 1 });
  }

  async function restore(id: string) {
    const reply = await send<{ content: SiteContent }>("/api/admin/appearance", { version: id }, "PATCH");
    if (!reply.ok) return setNote({ text: reply.message, bad: true });
    load(reply.data.content);
    setDirty(true);
    setNote({ text: "That version is open in the editor. Publish it to bring it back." });
  }

  const props = { content, change };
  return (
    <>
      <div className="sticky top-0 z-20 -mx-4 -mt-6 bg-canvas px-4 pt-3 sm:pt-6 max-lg:top-[4.25rem] sm:-mx-5 sm:px-5 short:relative short:top-0 lg:-mx-9 lg:-mt-7 lg:px-9 lg:pt-7">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 sm:gap-x-4 sm:gap-y-3">
          <h1 className="min-w-0 flex-1 basis-full text-[1.4rem] sm:basis-56 sm:text-[1.7rem]">Appearance</h1>
          <span className={`text-sm max-sm:basis-full ${dirty ? "text-warn" : "text-low"}`}>{dirty ? "Changes not saved yet" : draft ? "Draft saved, not published" : "Same as the live site"}</span>
          {(dirty || draft) && <button type="button" className="btn btn-small" disabled={Boolean(busy)} onClick={discard}>Discard</button>}
          <button type="button" className="btn btn-small" disabled={Boolean(busy)} onClick={preview}>{busy === "preview" ? "Saving…" : "Preview changes"}</button>
          <button type="button" className="btn btn-small btn-main px-5" disabled={Boolean(busy) || (!dirty && !draft)} onClick={publish}>{busy === "publish" ? "Publishing…" : "Publish to live site"}</button>
        </div>
        <p role={note?.bad ? "alert" : "status"} className={note ? `mt-3 border-l-2 pl-3 text-sm ${note.bad ? "border-warn" : "border-ok text-muted"}` : "sr-only"}>{note?.text}</p>
        <div role="tablist" aria-label="What to change" className="tabs mt-3">
          {TABS.map(([id, name]) => <button key={id} type="button" role="tab" id={`tab-${id}`} aria-controls="appearance" aria-selected={tab === id} className="tab" onClick={() => setTab(id)}>{name}</button>)}
        </div>
      </div>

      {view && <Preview {...view} onChange={(next) => setView({ ...view, ...next })} onClose={() => setView(null)} />}

      <div key={`${tab}${stamp}`} role="tabpanel" id="appearance" aria-labelledby={`tab-${tab}`} className="grid max-w-4xl grid-cols-1 gap-4 pt-6">
        {tab === "home" && <HomeTab {...props} />}
        {tab === "look" && <LookTab {...props} />}
        {tab === "pages" && <PagesTab {...props} />}
        {tab === "contact" && <ContactTab {...props} />}
        {tab === "versions" && (versions.length === 0 ? <p className="panel px-6 py-10 text-center text-muted">Nothing has been published from here yet. Each time you publish, a copy is kept here.</p> : (
          <ul className="panel divide-y divide-line">
            {versions.map((v, i) => (
              <li key={v.at} className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-3.5"><time dateTime={v.at} className="font-mono text-sm text-low">{v.at.slice(0, 16).replace("T", " ")} UTC</time><span className="min-w-0 flex-1 basis-52">{v.title}</span>
                {i === 0 ? <span className="text-sm font-semibold text-ok">Live now</span> : v.id ? <button type="button" className="btn btn-small" onClick={() => restore(v.id)}>Open this version</button> : <span className="text-sm text-low">Reload to open it</span>}</li>
            ))}
          </ul>
        ))}
      </div>
    </>
  );
}

/** The real site in a frame, showing the saved draft. */
function Preview({ n, path, phone, onChange, onClose }: { n: number; path: string; phone: boolean; onChange: (next: { path?: string; phone?: boolean }) => void; onClose: () => void }) {
  const place = useRef<HTMLElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const watcher = new ResizeObserver(([entry]) => setWidth(entry!.contentRect.width));
    watcher.observe(place.current!);
    return () => watcher.disconnect();
  }, []);
  // A computer screen is wider than the space here, so it is drawn at full size and scaled down.
  const size = phone ? { w: 390, h: 720 } : { w: 1280, h: 800 }, scale = Math.min(1, width / size.w);
  return (
    <section ref={place} aria-label="Preview" className="mt-6">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h2 className="mr-auto text-lg">Preview</h2>
        <label className="flex items-center gap-2 text-sm">Page<select className="field min-h-9 w-auto py-1 text-sm" value={path} onChange={(e) => onChange({ path: e.target.value })}><option value="/">Home</option><option value="/courses">Courses</option><option value="/products">Products</option><option value="/community">Community</option></select></label>
        <button type="button" className="btn btn-small" aria-pressed={phone} onClick={() => onChange({ phone: !phone })}>{phone ? "Show on a computer" : "Show on a phone"}</button>
        <a className="btn btn-small" href={path} target="_blank" rel="noreferrer">Open in a new tab</a>
        <button type="button" className="btn btn-small" onClick={onClose}>Close preview</button>
      </div>
      {width > 0 && <div className="overflow-hidden border border-edge" style={{ width: size.w * scale, height: size.h * scale }}><iframe key={`${n}${path}`} title="Preview of the site" src={path} style={{ width: size.w, height: size.h, transform: `scale(${scale})`, transformOrigin: "0 0" }} /></div>}
    </section>
  );
}

type Props = { content: SiteContent; change: Change };

function HomeTab({ content: c, change }: Props) {
  const hero = c.hero;
  return (
    <>
      <Group title="Announcement bar" note={c.bar.on ? "Showing at the top of every page" : "Off"}>
        <Switch label="Show the bar" on={c.bar.on} onChange={(on) => change((d) => { d.bar.on = on; })} />
        <Text label="Announcement" value={c.bar.text} placeholder="New: the Ethical Hacking Masterclass is open" onChange={(v) => change((d) => { d.bar.text = v; })} />
        <LinkFields name="link" link={c.bar} onChange={(next) => change((d) => { Object.assign(d.bar, next); })} />
      </Group>
      <Group title="Top of the page" note={hero.title} open>
        <Text label="Headline" value={hero.title} onChange={(v) => change((d) => { d.hero.title = v; })} />
        <Area label="Text under it" value={hero.text} onChange={(v) => change((d) => { d.hero.text = v; })} />
        <LinkFields name="main button" link={hero.main} onChange={(next) => change((d) => { Object.assign(d.hero.main, next); })} />
        <LinkFields name="second button" link={hero.second} onChange={(next) => change((d) => { Object.assign(d.hero.second, next); })} />
        <label><span className="label">Background</span>
          <select className="field" value={hero.backdrop} onChange={(e) => change((d) => { d.hero.backdrop = e.target.value as SiteContent["hero"]["backdrop"]; })}><option value="plain">The page colour</option><option value="gradient">A gradient</option><option value="picture">A picture</option></select></label>
        {hero.backdrop === "gradient" && <div className="grid gap-4 sm:grid-cols-2"><Colour label="From" value={hero.from} onChange={(v) => change((d) => { d.hero.from = v; })} /><Colour label="To" value={hero.to} onChange={(v) => change((d) => { d.hero.to = v; })} /></div>}
        {hero.backdrop === "picture" && (
          <>
            <Picture label="Background picture" value={hero.image} onChange={(v) => change((d) => { d.hero.image = v; })} />
            <Range label="Shade over the picture" value={hero.overlay} min={40} max={95} step={5} show={`${hero.overlay}%`} onChange={(v) => change((d) => { d.hero.overlay = v; })} note="More shade makes the text easier to read." />
          </>
        )}
        <Switch label="Show the large logo beside the headline (on computers)" on={hero.logo} onChange={(on) => change((d) => { d.hero.logo = on; })} />
        <Items name="number" note="Use real figures, and link each one to where people can check it." items={hero.proof} max={3} empty={{ figure: "", label: "", href: "" }} change={(edit) => change((d) => edit(d.hero.proof))}>
          {(item, edit) => <div className="grid gap-4 sm:grid-cols-[8rem_1fr_1fr]"><Text label="Number" value={item.figure} onChange={(v) => edit((x) => { x.figure = v; })} /><Text label="What it counts" value={item.label} onChange={(v) => edit((x) => { x.label = v; })} /><Text label="Link (optional)" value={item.href} onChange={(v) => edit((x) => { x.href = v; })} /></div>}
        </Items>
      </Group>
      <Group title="Sections: show, hide and order" note={`${c.sections.filter((s) => s.on).length} of ${c.sections.length} showing`}>
        <ul className="divide-y divide-line border border-line">
          {c.sections.map((s, i) => (
            <li key={s.id} className="flex items-center gap-3 px-4 py-1.5"><label className="flex min-h-10 min-w-0 flex-1 cursor-pointer items-center gap-3"><input type="checkbox" className="size-4 accent-signal" checked={s.on} onChange={(e) => change((d) => { d.sections[i]!.on = e.target.checked; })} />{SECTIONS[s.id]}{s.id === "testimonials" && !c.testimonials.items.length && <span className="text-sm text-low">Hidden until you add a review</span>}</label>
              <Arrows name={SECTIONS[s.id]} index={i} count={c.sections.length} onMove={(to) => change((d) => { d.sections.splice(to, 0, ...d.sections.splice(i, 1)); })} /></li>
          ))}
        </ul>
      </Group>
      <Group title="Featured courses" note={c.open.title || "Title written for you"}>
        <p className="text-sm text-muted">Tick “Featured” on a course or product to choose what shows here. With none ticked, the first two open courses show.</p>
        <Text label="Title (optional)" value={c.open.title} placeholder="Two free courses, open now" note="Leave it empty and it follows what is open." onChange={(v) => change((d) => { d.open.title = v; })} />
        <Area label="Text (optional)" value={c.open.text} onChange={(v) => change((d) => { d.open.text = v; })} />
      </Group>
      <Group title="How it works" note={`${c.steps.items.length} steps`}>
        <Text label="Title" value={c.steps.title} onChange={(v) => change((d) => { d.steps.title = v; })} />
        <Items name="step" items={c.steps.items} max={6} empty={{ title: "", text: "" }} change={(edit) => change((d) => edit(d.steps.items))}>
          {(item, edit) => <><Text label="Title" value={item.title} onChange={(v) => edit((x) => { x.title = v; })} /><Area label="Text" value={item.text} onChange={(v) => edit((x) => { x.text = v; })} /></>}
        </Items>
      </Group>
      <Group title="Certificate" note={c.certificate.title}>
        <Text label="Title" value={c.certificate.title} onChange={(v) => change((d) => { d.certificate.title = v; })} />
        <Area label="Text (optional)" value={c.certificate.text} onChange={(v) => change((d) => { d.certificate.text = v; })} note="Leave it empty to show each course's own pass mark." />
      </Group>
      <Group title="Instructor" note={c.instructor.name}>
        <Text label="Heading" value={c.instructor.title} onChange={(v) => change((d) => { d.instructor.title = v; })} />
        <div className="grid gap-4 sm:grid-cols-2"><Text label="Name" value={c.instructor.name} onChange={(v) => change((d) => { d.instructor.name = v; })} /><Text label="Role" value={c.instructor.role} onChange={(v) => change((d) => { d.instructor.role = v; })} /></div>
        <Area label="Bio" value={c.instructor.bio} onChange={(v) => change((d) => { d.instructor.bio = v; })} note="Also shown on course pages and next to lessons. Certificates and PDFs keep the signature they were designed with." />
        <Area label="Closing line (home page only)" value={c.instructor.text} onChange={(v) => change((d) => { d.instructor.text = v; })} />
        <Picture label="Photo (optional)" value={c.instructor.photo} square onChange={(v) => change((d) => { d.instructor.photo = v; })} />
      </Group>
      <Group title="Student reviews" note={c.testimonials.items.length ? `${c.testimonials.items.length} added` : "None yet, so the section is hidden"}>
        <p className="text-sm text-muted">Only add words a real student wrote, and ask them first.</p>
        <Text label="Title" value={c.testimonials.title} onChange={(v) => change((d) => { d.testimonials.title = v; })} />
        <Items name="review" items={c.testimonials.items} max={12} empty={{ name: "", role: "", text: "", link: "" }} change={(edit) => change((d) => edit(d.testimonials.items))}>
          {(item, edit) => <><Area label="What they said" value={item.text} onChange={(v) => edit((x) => { x.text = v; })} /><div className="grid gap-4 sm:grid-cols-3"><Text label="Name" value={item.name} onChange={(v) => edit((x) => { x.name = v; })} /><Text label="Role (optional)" value={item.role} onChange={(v) => edit((x) => { x.role = v; })} /><Text label="Profile link (optional)" value={item.link} onChange={(v) => edit((x) => { x.link = v; })} /></div></>}
        </Items>
      </Group>
      <Group title="Community" note={c.community.title}>
        <Text label="Title" value={c.community.title} onChange={(v) => change((d) => { d.community.title = v; })} />
        <Area label="Text" value={c.community.text} onChange={(v) => change((d) => { d.community.text = v; })} />
        <Text label="Button" value={c.community.label} onChange={(v) => change((d) => { d.community.label = v; })} />
      </Group>
      <Group title="Questions" note={`${c.faq.items.length} questions`}>
        <Text label="Title" value={c.faq.title} onChange={(v) => change((d) => { d.faq.title = v; })} />
        <Text label="Text before your email address" value={c.faq.text} onChange={(v) => change((d) => { d.faq.text = v; })} />
        <Items name="question" items={c.faq.items} max={20} empty={{ title: "", text: "" }} change={(edit) => change((d) => edit(d.faq.items))}>
          {(item, edit) => <><Text label="Question" value={item.title} onChange={(v) => edit((x) => { x.title = v; })} /><Area label="Answer" value={item.text} onChange={(v) => edit((x) => { x.text = v; })} /></>}
        </Items>
      </Group>
    </>
  );
}

function LookTab({ content: { look, motion }, change }: Props) {
  return (
    <>
      <Group title="Colours" open>
        <div className="grid items-start gap-4 sm:grid-cols-3">
          <Colour label="Main colour" value={look.signal} against={look.canvas} note="Buttons, progress and links" onChange={(v) => change((d) => { d.look.signal = v; })} />
          <Colour label="Second colour" value={look.second} against={look.canvas} note="AI courses and sale prices" onChange={(v) => change((d) => { d.look.second = v; })} />
          <Colour label="Page background" value={look.canvas} note="Has to be very dark" onChange={(v) => change((d) => { d.look.canvas = v; })} />
        </div>
        <button type="button" className="btn btn-small justify-self-start" onClick={() => change((d) => { d.look = { ...DEFAULTS.look }; })}>Use the original colours</button>
      </Group>
      <Group title="Page-building cursors" note={motion.cursors ? "On" : "Off"} open>
        <p className="text-sm text-muted">Small cursors put a page together the first time someone opens it: the home, course and community pages, your link page, payment links and certificates. Visitors who ask their device for less motion never see it.</p>
        <Switch label="Show the cursors" on={motion.cursors} onChange={(on) => change((d) => { d.motion.cursors = on; })} />
        {motion.cursors && (
          <>
            <Range label="Speed" value={motion.speed} min={0.5} max={2} step={0.1} show={`${motion.speed}×`} onChange={(v) => change((d) => { d.motion.speed = v; })} />
            <Range label="Number of cursors" value={motion.count} min={1} max={9} step={1} show={String(motion.count)} note="Phones show four at most." onChange={(v) => change((d) => { d.motion.count = v; })} />
          </>
        )}
      </Group>
      <Group title="Activity notices" note={motion.notices ? "On" : "Off"} open>
        <Switch label="Show small notices of real enrolments, certificates and lessons" on={motion.notices} onChange={(on) => change((d) => { d.motion.notices = on; })} />
      </Group>
    </>
  );
}

function PagesTab({ content: c, change }: Props) {
  return (
    <>
      <Group title="Courses page" open>
        <Text label="Title" value={c.coursesPage.title} onChange={(v) => change((d) => { d.coursesPage.title = v; })} />
        <Area label="Text" value={c.coursesPage.text} onChange={(v) => change((d) => { d.coursesPage.text = v; })} />
      </Group>
      <Group title="Community page" open>
        <Text label="Title" value={c.communityPage.title} onChange={(v) => change((d) => { d.communityPage.title = v; })} />
        <Area label="Text" value={c.communityPage.text} onChange={(v) => change((d) => { d.communityPage.text = v; })} />
        <Lines label="Points" value={c.communityPage.points} onChange={(v) => change((d) => { d.communityPage.points = v; })} />
      </Group>
      <Group title="Search results" open>
        <Text label="Title in Google and browser tabs" value={c.seo.title} onChange={(v) => change((d) => { d.seo.title = v; })} />
        <Area label="Description in Google" value={c.seo.text} onChange={(v) => change((d) => { d.seo.text = v; })} />
      </Group>
      <p className="text-sm text-muted">Each course page is written under Courses. The refund, privacy and terms page isn&apos;t edited here.</p>
    </>
  );
}

const PROFILES = [["youtube", "YouTube"], ["instagram", "Instagram, the school"], ["founder", "Instagram, Mritunjay"], ["telegram", "Telegram"], ["students", "WhatsApp channel for students"], ["professionals", "WhatsApp channel for professionals"]] as const;

function ContactTab({ content: c, change }: Props) {
  const links = (list: Link[], edit: (run: (list: Link[]) => void) => void, name: string, max: number) => (
    <Items name={name} items={list} max={max} empty={{ label: "", href: "" }} change={edit}>{(item, set) => <LinkFields name="link" link={item} onChange={(next) => set((x) => { Object.assign(x, next); })} />}</Items>
  );
  return (
    <>
      <Group title="Contact and profiles" open>
        <Text label="Contact email" value={c.links.email} note="Shown on the site. Payment and video error messages keep mortaltechschool@gmail.com." onChange={(v) => change((d) => { d.links.email = v; })} />
        <div className="grid gap-4 sm:grid-cols-2">{PROFILES.map(([id, name]) => <Text key={id} label={name} value={c.links[id]} placeholder="https://…" onChange={(v) => change((d) => { d.links[id] = v; })} />)}</div>
        <p className="text-sm text-muted">Empty ones are left off the site.</p>
      </Group>
      <Group title="Menu" note={c.menu.map((l) => l.label).join(", ")}>{links(c.menu, (edit) => change((d) => edit(d.menu)), "menu link", 4)}</Group>
      <Group title="Footer">
        <Area label="Text under the logo" value={c.footer.text} onChange={(v) => change((d) => { d.footer.text = v; })} />
        {c.footer.columns.map((column, i) => (
          <div key={i} className="grid gap-4 border-t border-line pt-4"><Text label={`Column ${i + 1} title`} value={column.title} onChange={(v) => change((d) => { d.footer.columns[i]!.title = v; })} />{links(column.links, (edit) => change((d) => edit(d.footer.columns[i]!.links)), "footer link", 8)}</div>
        ))}
      </Group>
    </>
  );
}

/* ---------- Pieces ---------- */

const Group = ({ title, note, open, children }: { title: string; note?: string; open?: boolean; children: ReactNode }) => (
  <details className="panel" open={open}>
    <summary className="flex min-h-14 items-center gap-4 px-5 py-3 hover:bg-raised"><h2 className="shrink-0 text-[1.05rem]">{title}</h2><span className="min-w-0 flex-1 truncate text-right text-sm text-low">{note}</span><svg viewBox="0 0 24 24" className="chevron size-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg></summary>
    <div className="grid grid-cols-1 gap-4 border-t border-line p-5">{children}</div>
  </details>
);

const Area = ({ label, value, onChange, note }: { label: string; value: string; onChange: (value: string) => void; note?: string }) => (
  <label className="block"><span className="label">{label}</span><textarea rows={Math.min(7, 2 + Math.floor(value.length / 110))} className="field" value={value} onChange={(e) => onChange(e.target.value)} />{note && <span className="mt-1 block text-sm text-low">{note}</span>}</label>
);

const Switch = ({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) => (
  <label className="flex cursor-pointer items-start gap-3"><input type="checkbox" role="switch" className="mt-1 size-4 shrink-0 accent-signal" checked={on} onChange={(e) => onChange(e.target.checked)} />{label}</label>
);

const LinkFields = ({ name, link, onChange }: { name: string; link: Link; onChange: (next: Partial<Link>) => void }) => (
  <div className="grid gap-4 sm:grid-cols-2"><Text label={`Words on the ${name}`} value={link.label} onChange={(label) => onChange({ label })} /><Text label={`Where the ${name} goes`} value={link.href} placeholder="/courses or https://…" onChange={(href) => onChange({ href })} /></div>
);

const Range = ({ label, value, min, max, step, show, note, onChange }: { label: string; value: number; min: number; max: number; step: number; show: string; note?: string; onChange: (value: number) => void }) => (
  <label className="block"><span className="label flex justify-between"><span>{label}</span><span className="font-mono text-muted">{show}</span></span><input type="range" className="w-full accent-signal" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />{note && <span className="mt-1 block text-sm text-low">{note}</span>}</label>
);

function Colour({ label, value, against, note, onChange }: { label: string; value: string; against?: string; note?: string; onChange: (value: string) => void }) {
  const good = /^#[\da-f]{6}$/i.test(value), pale = good && against && /^#[\da-f]{6}$/i.test(against) && contrast(value, against) < 4.5;
  return (
    <div>
      <label className="block"><span className="label">{label}</span><span className="flex gap-2"><input type="color" aria-label={`Pick the ${label.toLowerCase()}`} className="h-11 w-14 shrink-0 cursor-pointer rounded-[5px] border border-edge bg-canvas p-1" value={good ? value : "#000000"} onChange={(e) => onChange(e.target.value)} /><input className="field min-w-0 font-mono" aria-invalid={!good} value={value} maxLength={7} onChange={(e) => onChange(e.target.value)} /></span></label>
      <p className={`mt-1 text-sm ${!good || pale ? "text-warn" : "text-low"}`}>{!good ? "Write it like #00ff85." : pale ? "Too close to the background to read." : note}</p>
    </div>
  );
}

function Picture({ label, value, square, onChange }: { label: string; value: string; square?: boolean; onChange: (value: string) => void }) {
  const [note, setNote] = useState("");
  return (
    <div className="grid items-start gap-4 sm:grid-cols-[1fr_auto]">
      <div>
        <Text label={label} value={value} placeholder="https://…" note="Paste a link, or upload a JPG, PNG or WebP. Large ones are made smaller for you." onChange={onChange} />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <label className="btn btn-small focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-signal">Upload a picture<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            setNote("Uploading…");
            const result = await uploadPicture(file);
            if ("url" in result) { onChange(result.url); setNote(""); } else setNote(result.problem);
          }} /></label>
          {value && <button type="button" className="btn btn-small" onClick={() => onChange("")}>Remove</button>}
          <span role="status" className="text-sm text-muted">{note}</span>
        </div>
      </div>
      {/^(https:\/\/.|\/api\/images\/)/.test(value) && (
        // eslint-disable-next-line @next/next/no-img-element -- the address can be on any host
        <img src={value} alt="" className={`border border-line object-cover ${square ? "size-24" : "aspect-video w-48"}`} />
      )}
    </div>
  );
}

/** A list whose entries can be added, moved and removed. */
function Items<T extends object>({ name, note, items, max, empty, change, children }: { name: string; note?: string; items: T[]; max: number; empty: T; change: (edit: (list: T[]) => void) => void; children: (item: T, edit: (run: (item: T) => void) => void) => ReactNode }) {
  return (
    <div>
      {note && <p className="mb-3 text-sm text-muted">{note}</p>}
      <ul className="grid grid-cols-1 gap-3">
        {items.map((item, i) => (
          <li key={i} className="grid grid-cols-1 gap-4 border border-line bg-canvas p-4">
            <div className="flex items-center gap-2"><span className="mr-auto text-sm font-semibold text-low">{name[0]!.toUpperCase() + name.slice(1)} {i + 1}</span><Arrows name={`${name} ${i + 1}`} index={i} count={items.length} onMove={(to) => change((list) => { list.splice(to, 0, ...list.splice(i, 1)); })} /><button type="button" className="btn btn-small" onClick={() => change((list) => { list.splice(i, 1); })}>Remove<span className="sr-only"> {name} {i + 1}</span></button></div>
            {children(item, (run) => change((list) => run(list[i]!)))}
          </li>
        ))}
      </ul>
      {items.length < max && <button type="button" className="btn btn-small mt-3" onClick={() => change((list) => { list.push(structuredClone(empty)); })}>Add a {name}</button>}
    </div>
  );
}
