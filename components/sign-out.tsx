/* The Sign out button. */
"use client";

import { useState } from "react";
import { send } from "@/lib/send";

export function SignOut({ url, to }: { url: string; to: string }) {
  const [problem, setProblem] = useState("");
  async function leave() {
    const reply = await send(url);
    if (reply.ok || reply.status === 401) location.assign(to); else setProblem("You're still signed in. Try again.");
  }
  return <>{problem && <span role="alert" className="text-sm text-warn">{problem}</span>}<button type="button" className="btn btn-small" onClick={leave}>Sign out</button></>;
}
