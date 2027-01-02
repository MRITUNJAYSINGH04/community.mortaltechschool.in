/* Admin: the list of courses or products, with their buttons. */
"use client";

import { Copy } from "./copy";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { FORMAT_NAMES, isFree, kindName, plural, type Product } from "@/lib/catalog";
import { send, type Reply } from "@/lib/send";
import { Dialog } from "../dialog";
import { Cover } from "../ui";
import { Arrows } from "./fields";

type Row = Product & { published: boolean };

function status(p: Row): { text: string; warn?: boolean } {
  if (p.waitlist) return { text: "On a waitlist: shows its plan, no price" };
  if (p.kind === "bundle") return p.ready ? { text: plural(p.includes.length, "product") } : { text: p.includes.length ? "Something inside it isn't ready" : "Empty", warn: true };
  if (p.kind === "toolkit") return p.files ? { text: `${p.files} ${p.files === 1 ? "file" : "files"}` } : { text: p.presell ? "No files or links yet. People can pre-order it" : "No files or links yet, so nobody can get it", warn: true };
  if (!p.lessonsReady) return { text: "No lessons ready yet, so nobody can enrol", warn: true };
  return { text: `${p.lessonsReady} of ${p.lessons} lessons are ready`, warn: p.lessonsReady < p.lessons };
}

/** One list for courses, one for everything else. Both use the same editor. */
export function ProductList({ site, products, courses }: { site: string; products: Row[]; courses?: boolean }) {
  const base = courses ? "/admin/courses" : "/admin/products";
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);

  async function act(work: Promise<Reply<unknown>>) {
    setBusy(true);
    setError("");
    const reply = await work;
    if (!reply.ok) setError(reply.message);
    router.refresh();
    setBusy(false);
  }

  function move(index: number, to: number) {
    if (busy) return;
    const ids = products.map((p) => p.id);
    ids.splice(to, 0, ...ids.splice(index, 1));
    void act(send("/api/admin/products/reorder", { ids }));
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const [kind, format] = String(form.get("type")).split(":");
    const reply = await send<{ id: string }>("/api/admin/products", { kind, format: format ?? null, title: form.get("title") });
    if (reply.ok) router.push(`${base}/${reply.data.id}`);
    else { setBusy(false); setError(reply.message); dialog.current?.close(); }
  }

  return (
    <section>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4"><h1 className="text-[1.7rem]">{courses ? "Courses" : "Digital products"}</h1><div className="flex flex-wrap gap-3">{!courses && <Link href="/admin/products/new" className="btn btn-main">Create a payment page</Link>}<button type="button" className={`btn ${courses ? "btn-main" : ""}`} onClick={() => dialog.current?.showModal()}>{courses ? "New course" : "Empty product"}</button></div></div>
      {error && <p role="alert" className="mb-4 border-l-2 border-warn pl-3">{error}</p>}
      {products.length === 0 && <p className="panel px-6 py-10 text-center text-muted">{courses ? "No courses yet." : "No products yet. Sell a PDF, a prompt pack, source code or a link to your own web app here."}</p>}
      <ul className="grid gap-3">
        {products.map((p, i) => {
          const s = status(p);
          return (
            <li key={p.id} className="panel flex flex-wrap items-center gap-x-5 gap-y-3 p-4 sm:p-3 sm:pr-4 transition-colors hover:border-edge">
              <Cover slug={p.slug} kind={p.kind} track={p.track} thumbnail={p.thumbnail} className="max-w-28 rounded-md border border-line max-sm:hidden" />
              <span className="min-w-0 flex-1 basis-64">
                <Link href={`${base}/${p.id}`} className="font-display font-semibold hover:underline">{p.title}</Link>
                <span className="mt-0.5 block text-sm text-muted">{kindName(p)}, {p.waitlist ? "no price shown" : isFree(p) ? "free" : <span className="font-mono">₹{p.price.saleINR ?? p.price.INR} {p.price.auto ? "" : ` / $${p.price.saleUSD ?? p.price.USD}`}</span>}{(p.price.saleINR ?? p.price.saleUSD) && !p.waitlist ? <span className="text-ai"> on sale</span> : null}</span>
                <span className={`block text-sm ${s.warn ? "text-warn" : "text-low"}`}>{s.text}</span>
              </span>
              <span className={`text-sm font-semibold ${p.published ? "text-ok" : "text-low"}`}>{p.published ? "Published" : "Draft"}{p.hidden && <span className="block font-normal text-muted">Link only</span>}{p.featured && <span className="block font-normal text-muted">Featured</span>}</span>
              <span className="flex flex-wrap items-center gap-2">
                <Arrows name={p.title} index={i} count={products.length} disabled={busy} onMove={(to) => move(i, to)} />
                {p.published && <Copy text={p.hidden ? `${site}/p/${p.slug}` : `${site}/course/${p.slug}`} label="Copy link" />}
                <Link href={`${base}/${p.id}`} className="btn btn-small">Edit<span className="sr-only"> {p.title}</span></Link>
                <button type="button" disabled={busy} className="btn btn-small" aria-pressed={p.featured} onClick={() => act(send(`/api/admin/products/${p.id}`, { featured: !p.featured }, "PATCH"))}>{p.featured ? "Unfeature" : "Feature"}<span className="sr-only"> {p.title}</span></button>
                <button type="button" disabled={busy} className="btn btn-small sm:w-24" onClick={() => act(send(`/api/admin/products/${p.id}`, { published: !p.published }, "PATCH"))}>{p.published ? "Hide" : "Publish"}<span className="sr-only"> {p.title}</span></button>
                <button type="button" disabled={busy} className="btn btn-small text-muted" onClick={() => confirm(`Delete "${p.title}" and its lessons? This can't be undone.`) && act(send(`/api/admin/products/${p.id}`, undefined, "DELETE"))}>Delete<span className="sr-only"> {p.title}</span></button>
              </span>
            </li>
          );
        })}
      </ul>
      <Dialog ref={dialog} title={courses ? "New course" : "New product"}>
        <form onSubmit={create} className="grid gap-4">
          <label><span className="label">Title</span><input name="title" required minLength={2} maxLength={200} className="field" /></label>
          {courses ? <input type="hidden" name="type" value="course" /> : <label><span className="label">Type</span>
            <select name="type" className="field">{Object.entries(FORMAT_NAMES).map(([id, name]) => <option key={id} value={`toolkit:${id}`}>{name}</option>)}<option value="bundle">Bundle of products</option></select>
          </label>}
          <button className="btn btn-main">Create</button>
          <p className="text-sm text-muted">It stays hidden until you publish it.</p>
        </form>
      </Dialog>
    </section>
  );
}
