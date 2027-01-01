"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { send, type Reply } from "@/lib/send";

/** Sends one change, keeps the message to show, and refreshes the page's data when it worked. */
export function useAct() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; bad: boolean } | null>(null);
  async function act<T = { ok: true }>(url: string, body: unknown, method = "POST", done = ""): Promise<Reply<T>> {
    setBusy(true);
    const reply = await send<T>(url, body, method);
    setNote(reply.ok ? (done ? { text: done, bad: false } : null) : { text: reply.message, bad: true });
    setBusy(false);
    if (reply.ok) router.refresh();
    return reply;
  }
  return { act, busy, note, setNote };
}
