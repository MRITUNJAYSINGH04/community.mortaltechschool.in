/* The Sign out button. */
"use client";

import { send } from "@/lib/send";

export function SignOut({ url, to }: { url: string; to: string }) {
  return (
    <button type="button" className="btn btn-small" onClick={async () => { await send(url); location.assign(to); }}>
      Sign out
    </button>
  );
}
