"use client";

import { useState } from "react";
import { Certificate } from "./certificate";

export function CertificatePreview({ title, lessons, heading = "h2" }: { title: string; lessons: number; heading?: string }) {
  const [name, setName] = useState("");
  return (
    <div className="grid items-center gap-x-12 gap-y-8 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
      <div>
        <h2 className={heading}>A certificate anyone can check</h2>
        <p className="mt-3 text-muted">Finish every lesson to claim it. Each one has its own page, so an employer can confirm it&apos;s real.</p>
        <label className="mt-6 block"><span className="label">See it with your name</span><input className="field" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" autoComplete="off" /></label>
      </div>
      <Certificate sample name={name.trim() || "Your name"} title={title} lessons={lessons} id="MTS-7K4Q-9XWM" />
    </div>
  );
}
