"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { send } from "@/lib/send";
import { Dialog } from "./dialog";
import { Icon } from "./ui";

export type CertificateLink = { id: string; title: string; year: number; month: number; url: string };

/** Everything someone can do with a certificate they earned. */
export function CertificateActions({ id, title, year, month, url, small }: CertificateLink & { small?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const post = useRef<HTMLTextAreaElement>(null);
  const [copied, setCopied] = useState("");
  const size = `btn ${small ? "btn-small" : ""}`;
  const profile = `https://www.linkedin.com/profile/add?${new URLSearchParams({ startTask: "CERTIFICATION_NAME", name: title, organizationName: "Mortal Tech School", issueYear: String(year), issueMonth: String(month), certUrl: url, certId: id })}`;
  async function copy(text: string, what: string) {
    try { await navigator.clipboard.writeText(text); setCopied(what); }
    catch { setCopied("failed"); }
    setTimeout(() => setCopied(""), 2500);
  }
  return (
    <>
      <div className="flex flex-wrap gap-2.5">
        <a className={`${size} btn-main`} href={`/verify/${id}/certificate.pdf`} download><Icon name="file" className="size-4" />Download PDF</a>
        <a className={size} href={`/verify/${id}/certificate.png`} download>PNG image</a>
        <a className={size} href={profile} target="_blank" rel="noreferrer">Add to LinkedIn profile</a>
        <button type="button" className={size} onClick={() => dialog.current?.showModal()}>Share a post</button>
        <button type="button" className={size} onClick={() => copy(url, "link")}><Icon name="link" className="size-4" />{copied === "link" ? "Copied" : "Copy link"}</button>
      </div>
      <p role="status" className="sr-only">{copied === "failed" ? "Your browser blocked copying" : copied && "Copied"}</p>
      <Dialog ref={dialog} title="Share your achievement">
        <label><span className="label">Your post. Edit it so it sounds like you.</span>
          <textarea ref={post} className="field min-h-56 py-3" defaultValue={`I've just completed "${title}" at Mortal Tech School.\n\nThe parts I found most useful:\n- \n- \n\nAnyone can check my certificate here: ${url}\n\n#CyberSecurity #EthicalHacking #MortalTechSchool`} />
        </label>
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" className="btn btn-main" onClick={() => copy(post.current!.value, "post")}>{copied === "post" ? "Copied" : "Copy the text"}</button>
          <a className="btn" href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`} target="_blank" rel="noreferrer">Open LinkedIn</a>
        </div>
        <p className="mt-3 text-sm text-low">{copied === "failed" ? "Your browser blocked copying. Select the text and copy it yourself." : "Copy the text first, then paste it into the post LinkedIn opens. Attach the PNG if you want the picture to show."}</p>
      </Dialog>
    </>
  );
}

/** One chance to put a misspelt name right. */
export function FixName({ id, name }: { id: string; name: string }) {
  const dialog = useRef<HTMLDialogElement>(null), router = useRouter();
  const [error, setError] = useState(""), [busy, setBusy] = useState(false);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const reply = await send<{ path: string }>("/api/certificates", { id, name: new FormData(event.currentTarget).get("name") }, "PATCH");
    setBusy(false);
    if (!reply.ok) return setError(reply.message);
    dialog.current?.close();
    router.replace(`/${reply.data.path}`);
    router.refresh();
  }
  return (
    <>
      <p className="mt-5 text-sm text-muted">Is your name spelt wrong? <button type="button" className="link text-ink" onClick={() => dialog.current?.showModal()}>Correct it</button></p>
      <Dialog ref={dialog} title="Correct your name">
        <form onSubmit={save} className="grid gap-4">
          <p className="text-muted">You can do this once. The address of your certificate changes with the name, so download it again afterwards.</p>
          <label><span className="label">Your full name</span><input name="name" required minLength={2} maxLength={80} autoComplete="name" defaultValue={name} className="field" /></label>
          {error && <p role="alert" className="text-warn">{error}</p>}
          <button className="btn btn-main" disabled={busy}>{busy ? "Saving…" : "Save the name"}</button>
        </form>
      </Dialog>
    </>
  );
}
