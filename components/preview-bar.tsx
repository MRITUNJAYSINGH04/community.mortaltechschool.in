/* The bar an admin sees while previewing changes. */
"use client";

import { send } from "@/lib/send";

/** Shown only to an admin who is looking at changes they haven't published. */
export const PreviewBar = () => (
  <div className="no-print flex flex-wrap items-center justify-center gap-x-5 gap-y-2 bg-agents px-5 py-2 text-sm font-semibold text-black">
    <p>Preview: only you can see these changes.</p>
    <span className="flex gap-4"><a className="underline underline-offset-4" href="/admin/appearance" target="_top">Keep editing</a><button type="button" className="underline underline-offset-4" onClick={async () => { await send("/api/admin/appearance", { preview: false }, "PATCH"); location.reload(); }}>See the live site</button></span>
  </div>
);
