"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { send } from "@/lib/send";

export function GrantForm({ products }: { products: { id: string; title: string }[] }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const reply = await send("/api/admin/access", { email: data.get("email"), productId: data.get("product") });
    setNote(reply.ok ? `${data.get("email")} now has access. They can sign in with that email.` : reply.message);
    if (reply.ok) { form.reset(); router.refresh(); }
  }
  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
      <label className="min-w-0 flex-1 basis-56"><span className="label">Student&apos;s email</span><input name="email" type="email" required className="field" /></label>
      <label className="min-w-0 flex-1 basis-56"><span className="label">Product</span><select name="product" className="field">{products.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
      <button className="btn btn-main">Give access</button>
      <p role="status" className="w-full text-sm text-muted">{note}</p>
    </form>
  );
}

export function AccessButton({ id, email, revoked }: { id: string; email: string; revoked: boolean }) {
  const router = useRouter();
  const [error, setError] = useState("");
  return (
    <>
      <button type="button" className="btn btn-small w-24" onClick={async () => {
        if (!revoked && !confirm(`Remove access for ${email}? You can restore it later.`)) return;
        const reply = await send("/api/admin/access", { id, revoked: !revoked }, "PATCH");
        setError(reply.ok ? "" : reply.message);
        router.refresh();
      }}>{revoked ? "Restore" : "Remove"}<span className="sr-only"> access for {email}</span></button>
      {revoked && <span className="ml-2 text-warn">Removed</span>}
      {error && <span role="alert" className="ml-2 text-warn">{error}</span>}
    </>
  );
}

export function BlockButton({ id, email, blocked }: { id: string; email: string; blocked: boolean }) {
  const router = useRouter();
  const [error, setError] = useState("");
  return (
    <>
      <button type="button" className="btn btn-small text-ink" onClick={async () => {
        if (!blocked && !confirm(`Block ${email}? They lose access to everything until you unblock them.`)) return;
        const reply = await send("/api/admin/users", { id, blocked: !blocked }, "PATCH");
        setError(reply.ok ? "" : reply.message);
        router.refresh();
      }}>{blocked ? "Unblock" : "Block"}<span className="sr-only"> {email}</span></button>
      {error && <span role="alert" className="text-warn">{error}</span>}
    </>
  );
}

/** Issues a certificate before the pass mark, for someone the admin knows has finished. */
export function CertificateButton({ id, email, name, title }: { id: string; email: string; name: string; title: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reply = await send("/api/admin/certificates", { id, name: new FormData(event.currentTarget).get("name") });
    if (!reply.ok) return setError(reply.message);
    setOpen(false);
    router.refresh();
  }
  if (!open) return <button type="button" className="btn btn-small" onClick={() => setOpen(true)}>Issue certificate<span className="sr-only"> to {email} for {title}</span></button>;
  return (
    <form onSubmit={submit} className="order-last flex w-full flex-wrap items-end gap-3 border border-gold/45 p-4">
      <label className="min-w-0 flex-1 basis-56"><span className="label">Name on the certificate</span><input name="name" required minLength={2} maxLength={80} defaultValue={name} className="field" autoFocus /></label>
      <button className="btn btn-main">Issue it</button><button type="button" className="btn" onClick={() => setOpen(false)}>Cancel</button>
      <p className="w-full text-muted">Only do this for someone who has met the course&apos;s requirements. The certificate has a public page that says so, and the name can be corrected once.</p>
      {error && <p role="alert" className="w-full text-warn">{error}</p>}
    </form>
  );
}
