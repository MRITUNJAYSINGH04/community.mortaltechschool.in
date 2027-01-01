/* Asks for the name on a certificate when a student has earned it. */
"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { lessonsToPass, plural } from "@/lib/catalog";
import { send } from "@/lib/send";
import { CertificateActions } from "./certificate-actions";
import { Dialog } from "./dialog";
import { Icon, Status } from "./ui";
import type { IssuedCertificate } from "@/lib/store";
import { addressOf, numberOf } from "@/lib/certificate-path";
import { indianMonth } from "@/lib/time";

/** The certificate. This window opens when someone passes the mark, asks once for the name to print, and then the certificate is there to download and share. */
export function Claim({ productId, title, name, done, total, percent, certificate, onIssued, celebrate }: { productId: string; title: string; name: string; done: number; total: number; percent: number; certificate: IssuedCertificate | null; onIssued: (certificate: IssuedCertificate) => void; celebrate: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [party, setParty] = useState(false);
  const passed = total > 0 && done >= lessonsToPass(total, percent);

  useEffect(() => {
    if (!celebrate) return;
    dialog.current?.showModal();
    queueMicrotask(() => setParty(true));
  }, [celebrate]);

  async function claim(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const reply = await send<IssuedCertificate>("/api/certificates", { productId, name: new FormData(event.currentTarget).get("name") });
    setBusy(false);
    if (!reply.ok) return setError(reply.message);
    setError("");
    onIssued(reply.data);
    setParty(true);
  }

  if (!certificate && !passed) return null;
  const issued = certificate && new Date(certificate.at);
  const actions = certificate && <CertificateActions id={certificate.id} title={title} {...indianMonth(issued!)} url={typeof location === "undefined" ? "" : `${location.protocol}//${addressOf(certificate.path, certificate.own, location.host)}`} />;
  return (
    <>
      <section aria-label="Certificate" className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-4 border border-gold/45 bg-gold/[0.06] p-5">
        <Icon name="award" className="size-8 text-gold" />
        <div className="min-w-0 flex-1 basis-64">
          <h2 className="text-lg">{certificate ? "Your certificate is ready" : "You've earned your certificate"}</h2>
          <p className="mt-0.5 text-sm text-muted">{certificate ? <a className="link break-all" href={`/${certificate.path}`}>{numberOf(certificate.id)}</a> : `You've finished ${done} of ${plural(total, "lesson")}. That's past the ${percent}% you need.`}</p>
        </div>
        <button type="button" className={`btn ${certificate ? "" : "btn-main"}`} onClick={() => dialog.current?.showModal()}>{certificate ? "Download or share" : "Add your name"}</button>
      </section>
      <Dialog ref={dialog} title={certificate ? "Congratulations, you did it" : "What name should we print?"} onClose={() => setParty(false)}>
        {party && <Confetti />}
        {certificate ? (
          <>
            <Status tone="ok">Certificate issued</Status>
            <p className="mb-5 mt-2 text-muted">Your certificate for {title} is ready. Its number is <span className="font-mono text-ink">{numberOf(certificate.id)}</span>. The code on it opens <a className="link text-ink" href={`/${certificate.path}`}>its own page</a>, where anyone can check it.</p>
            {actions}
          </>
        ) : (
          <form onSubmit={claim} className="grid gap-4">
            <p className="text-muted">You&apos;ve passed {percent}% of {title}. Enter your name once and your certificate is ready. It can&apos;t be changed afterwards, so write it exactly as you want it printed.</p>
            <label><span className="label">Your full name</span><input name="name" required minLength={2} maxLength={80} autoComplete="name" defaultValue={name} className="field" /></label>
            <label className="flex items-start gap-3 text-sm text-muted"><input type="checkbox" required className="mt-1 size-4 accent-signal" /><span>I&apos;ve checked the spelling. Anyone with the certificate&apos;s link can see this name.</span></label>
            {error && <p role="alert" className="text-warn">{error}</p>}
            <button className="btn btn-main" disabled={busy}>{busy ? "Making it…" : "Make my certificate"}</button>
          </form>
        )}
      </Dialog>
    </>
  );
}

const COLOURS = ["#00ff85", "#50ffab", "#cdf80a", "#7c3aed", "#d9b45b"];

/** Two seconds of paper squares over the whole window. Nothing at all for people who prefer less motion. */
function Confetti() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current!, pen = el.getContext("2d");
    if (!pen || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.width = innerWidth; el.height = innerHeight;
    const bits = Array.from({ length: 130 }, (_, i) => ({ x: innerWidth * (i % 2 ? 0.12 : 0.88), y: innerHeight * 0.75, vx: (i % 2 ? 1 : -1) * (3 + Math.random() * 11), vy: -(9 + Math.random() * 12), size: 5 + Math.random() * 6, turn: Math.random() * 6, spin: (Math.random() - 0.5) * 0.3, colour: COLOURS[i % COLOURS.length]! }));
    const began = performance.now();
    let last = began, frame = 0;
    const draw = (now: number) => {
      const step = Math.min(3, (now - last) / 16.7), age = now - began;
      last = now;
      pen.clearRect(0, 0, el.width, el.height);
      if (age > 2600) return;
      pen.globalAlpha = Math.min(1, (2600 - age) / 700);
      for (const b of bits) {
        b.x += b.vx * step; b.y += b.vy * step; b.vy += 0.42 * step; b.vx *= 0.985; b.turn += b.spin * step;
        pen.save(); pen.translate(b.x, b.y); pen.rotate(b.turn); pen.fillStyle = b.colour; pen.fillRect(-b.size / 2, -b.size / 3, b.size, b.size * 0.66); pen.restore();
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);
  return <canvas ref={canvas} aria-hidden="true" className="pointer-events-none fixed inset-0 z-10 size-full" />;
}
