"use client";

import { useState } from "react";
import { PASS_PERCENT } from "@/lib/catalog";
import { certificatePath } from "@/lib/certificate-path";
import { Certificate } from "./certificate";

export function CertificatePreview({ title, slug, heading = "h2" }: { title: string; slug: string; heading?: string }) {
  const [name, setName] = useState("");
  return (
    <div className="grid items-center gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,0.65fr)_minmax(0,1.35fr)]">
      <div>
        <h2 className={heading}>A certificate anyone can check</h2>
        <p className="mt-3 text-muted">Finish {PASS_PERCENT}% of the lessons and it&apos;s made for you. Scan the code on it and your own page opens on this site, with your name and course, so an employer can see it&apos;s real.</p>
        <label className="mt-6 block"><span className="label">See it with your name</span><input className="field" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" autoComplete="off" /></label>
      </div>
      <Certificate sample name={name.trim() || "Your name"} title={title} date="The day you finish" id="MTS-2026-7K4Q-9XWM" address={`mortaltechschool.in/${certificatePath(name.trim() || "Your name", slug, "MTS-2026-7K4Q-9XWM")}`} />
    </div>
  );
}
