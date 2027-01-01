/* Admin: makes a certificate by hand. */
"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { certificatePath, numberOf, slugOf } from "@/lib/certificate-path";
import { send } from "@/lib/send";
import { Certificate } from "../certificate";
import { Copy } from "./copy";
import { Note } from "./note";
import { Text } from "./fields";
import { useAct } from "./use-act";

const long = (day: string) => (day ? new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : "");

/** Type a name and a course, watch the certificate change, then download it. */
export function CertificateMaker({ courses, today, host }: { courses: string[]; today: string; host: string }) {
  const router = useRouter();
  const [name, setName] = useState(""), [title, setTitle] = useState(courses[0] ?? ""), [date, setDate] = useState(today);
  const [made, setMade] = useState<{ id: string; name: string } | null>(null), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError("");
    const reply = await send<{ id: string }>("/api/admin/certificates", { name, title, day: date });
    setBusy(false);
    if (!reply.ok) return setError(reply.message);
    setMade({ id: reply.data.id, name });
    setName("");
    router.refresh();
  }
  return (
    <section className="panel grid items-start gap-x-8 gap-y-6 p-5 sm:p-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
      <form onSubmit={submit} className="grid gap-4">
        <h2 className="text-[1.3rem]">Create new certificate</h2>
        <Text label="Name" value={name} placeholder="Asha Rao" onChange={setName} />
        <Text label="Course name" list="certificate-courses" value={title} onChange={setTitle} note="Pick one of yours or type any name." />
        <datalist id="certificate-courses">{courses.map((c) => <option key={c} value={c} />)}</datalist>
        <label className="block"><span className="label">Date</span><input type="date" className="field font-mono" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <div><button className="btn btn-main" disabled={busy}>{busy ? "Creating…" : "Create certificate"}</button></div>
        {error && <p role="alert" className="border-l-2 border-warn pl-3 text-sm">{error}</p>}
        {made && (
          <div role="status" className="border border-ok/40 p-4">
            <p className="font-semibold">{numberOf(made.id)} is ready for {made.name}</p>
            <div className="mt-3 flex flex-wrap gap-2.5"><a className="btn btn-small btn-main" href={`/verify/${made.id}/certificate.pdf`} download>Download PDF</a><a className="btn btn-small" href={`/verify/${made.id}/certificate.png`} download>PNG image</a><Copy text={`https://www.${host}/verify/${made.id}`} label="Copy link" /></div>
          </div>
        )}
      </form>
      <Certificate sample name={name.trim() || "Their name"} title={title.trim() || "Course name"} date={long(date)} id="#------" address={`${host}/${certificatePath(name.trim() || "Their name", slugOf(title) || "certificate", "482913")}`} />
    </section>
  );
}

export function DeleteCertificate({ id, name }: { id: string; name: string }) {
  const { act, busy, note } = useAct();
  return <><button type="button" className="btn btn-small" disabled={busy} onClick={() => confirm(`Delete the certificate of ${name}? Its number stops working and this can't be undone.`) && act("/api/admin/certificates", { id }, "DELETE")}>Delete<span className="sr-only"> the certificate of {name}</span></button><Note note={note} /></>;
}

export function OwnAddresses({ on, host }: { on: boolean; host: string }) {
  const { act, busy, note } = useAct();
  return (
    <section className="panel mt-12 max-w-3xl p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div><h2 className="text-[1.2rem]">A web address for each person</h2><p className="mt-1 text-muted">Certificates open at <span className="font-mono text-ink">asha-rao.{host}</span>, for as many people as you like.</p></div>
        <button type="button" className={`btn ${on ? "" : "btn-main"}`} disabled={busy} onClick={() => act("/api/admin/certificates", { on: !on }, "PATCH")}>{busy ? "Checking…" : on ? "Turn off" : "Check and turn on"}</button>
      </div>
      <Note note={note} />
      {on ? <p className="mt-4 font-semibold text-ok">On</p> : (
        <ol className="mt-4 grid list-decimal gap-1.5 pl-5 text-muted">
          <li>In Vercel, open this project, then Settings, then Domains. Add <span className="font-mono text-ink">*.{host}</span>. Vercel shows two nameservers.</li>
          <li>In GoDaddy, open {host}, then Nameservers, and replace both with those two. If you use email on this domain, add its records in Vercel first.</li>
        </ol>
      )}
    </section>
  );
}
