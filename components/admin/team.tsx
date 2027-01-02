/* Admin: who else can use the panel, and what each may open. */
"use client";

import { useState, type FormEvent } from "react";
import type { TeamMember } from "@/lib/admin";
import { SECTIONS, type Section } from "@/lib/sections";
import { Copy } from "./copy";
import { Note } from "./note";
import { useAct } from "./use-act";

type Member = Omit<TeamMember, "created_at" | "last_login"> & { last_login: string | null };
const ALL = Object.keys(SECTIONS) as Section[];

export function Team({ team, site }: { team: Member[]; site: string }) {
  const { act, busy, note } = useAct();
  const [picked, setPicked] = useState<Section[]>(["courses"]);
  const [made, setMade] = useState<{ email: string; password: string } | null>(null);
  async function give(email: string, name: string, sections: Section[]) {
    const reply = await act<{ password: string }>("/api/admin/team", { email, name, sections });
    if (reply.ok) setMade({ email, password: reply.data.password });
    return reply.ok;
  }
  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget, data = new FormData(form);
    if (await give(String(data.get("email")).trim().toLowerCase(), String(data.get("name")), picked)) form.reset();
  }
  return (
    <section id="team" className="mb-12 scroll-mt-24">
      <h2 className="mb-2 text-[1.4rem]">Team</h2>
      <p className="mb-5 max-w-2xl text-muted">Let other people help without giving them your password. Each one opens only the parts you tick, and the activity list shows who did what.</p>
      {made && <div role="status" className="panel mb-5 border-signal/50 p-5"><p className="font-semibold">Send this to {made.email}. It is shown only now.</p><p className="my-3 break-all font-mono">{made.password}</p><div className="flex flex-wrap gap-3"><Copy label="Copy the details" className="btn btn-small btn-main" text={`${site}/admin/login\nEmail: ${made.email}\nPassword: ${made.password}`} /><button type="button" className="btn btn-small" onClick={() => setMade(null)}>Done</button></div></div>}
      {team.length > 0 && <ul className="panel mb-5 divide-y divide-line">{team.map((m) => (
        <li key={m.email} className="p-5">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3"><span className="min-w-0 flex-1 basis-56"><span className="font-semibold">{m.name}</span><span className="block break-all text-sm text-muted">{m.email}, {m.last_login ? `last signed in ${m.last_login.slice(0, 10)}` : "hasn't signed in yet"}</span></span>
            <span className={`text-sm font-semibold ${m.active ? "text-ok" : "text-low"}`}>{m.active ? "Active" : "Paused"}</span>
            <button type="button" className="btn btn-small" disabled={busy} onClick={() => act("/api/admin/team", { email: m.email, sections: m.sections, active: !m.active }, "PATCH")}>{m.active ? "Pause" : "Let back in"}<span className="sr-only"> {m.name}</span></button>
            <button type="button" className="btn btn-small" disabled={busy} onClick={() => confirm(`Make a new password for ${m.name}? The old one stops working.`) && give(m.email, m.name, m.sections)}>New password<span className="sr-only"> for {m.name}</span></button>
            <button type="button" className="btn btn-small text-muted" disabled={busy} onClick={() => confirm(`Remove ${m.name} from the team?`) && act("/api/admin/team", { email: m.email }, "DELETE")}>Remove<span className="sr-only"> {m.name}</span></button></div>
          <Parts name={m.name} value={m.sections} onChange={(sections) => sections.length > 0 && act("/api/admin/team", { email: m.email, sections, active: m.active }, "PATCH")} busy={busy} />
        </li>
      ))}</ul>}
      <form onSubmit={add} className="panel p-5">
        <div className="grid gap-4 sm:grid-cols-2"><label><span className="label">Name</span><input name="name" required maxLength={80} className="field" /></label><label><span className="label">Email</span><input name="email" type="email" required maxLength={200} className="field" /></label></div>
        <Parts name="the new person" value={picked} onChange={setPicked} />
        <div className="mt-5 flex flex-wrap items-center gap-4"><button className="btn btn-main" disabled={busy || !picked.length}>Add admin</button><Note note={note} /></div>
      </form>
    </section>
  );
}

const Parts = ({ name, value, onChange, busy }: { busy?: boolean; name: string; value: Section[]; onChange: (next: Section[]) => void }) => (
  <fieldset className="mt-4" disabled={busy}><legend className="sr-only">What {name} can open</legend><div className="flex flex-wrap gap-x-6 gap-y-2">{ALL.map((id) => <label key={id} className="flex cursor-pointer items-center gap-2.5 text-sm"><input type="checkbox" className="size-4 accent-signal" checked={value.includes(id)} onChange={(e) => onChange(e.target.checked ? [...value, id] : value.filter((v) => v !== id))} />{SECTIONS[id]}</label>)}</div></fieldset>
);
