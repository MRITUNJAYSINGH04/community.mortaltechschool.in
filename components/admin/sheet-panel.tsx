"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { send } from "@/lib/send";

export function SheetPanel({ ready, waiting, lastSent, problem, url }: { ready: boolean; waiting: number; lastSent: string | null; problem: string; url: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function run(everything: boolean) {
    setBusy(true);
    setMessage("Sending. A full copy can take a minute.");
    const reply = await send<{ sent: number }>("/api/admin/sheet", { everything });
    setMessage(reply.ok ? (reply.data.sent ? `Sent ${reply.data.sent} rows.` : "Nothing was waiting.") : reply.message);
    setBusy(false);
    router.refresh();
  }
  return (
    <section className="panel mb-10 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg">Google Sheet</h2>{url && <a className="btn btn-small" href={url} target="_blank" rel="noreferrer">Open the Sheet</a>}</div>
      {!ready ? <p className="mt-2 text-muted">Not connected yet. The database already holds everything, and {waiting} changes are waiting to be copied. SETUP.md has the steps.</p> : (
        <>
          <p className="mt-2 text-muted">{waiting ? `${waiting} changes are waiting to be sent.` : "Up to date."}{lastSent && ` Last sent ${lastSent}.`}</p>
          {problem && <p role="alert" className="mt-3 border-l-2 border-warn pl-3 text-sm">{problem}</p>}
          <div className="mt-4 flex flex-wrap items-center gap-3"><button type="button" className="btn btn-small btn-main" disabled={busy} onClick={() => run(false)}>Send what&apos;s waiting</button><button type="button" className="btn btn-small" disabled={busy} onClick={() => run(true)}>Send everything again</button><span role="status" className="text-sm text-muted">{message}</span></div>
          <p className="mt-4 text-sm text-low">The Sheet is a copy. Editing a row there doesn&apos;t change the site, and the next update writes over it.</p>
        </>
      )}
    </section>
  );
}
