/* How the browser calls our own API. */
export type Reply<T> = { ok: true; data: T } | { ok: false; status: number; message: string; data: Record<string, unknown> };

/** Calls our own API from the browser. Always returns a message that can be shown to the visitor. */
export async function send<T = { ok: true }>(url: string, body?: unknown, method = "POST"): Promise<Reply<T>> {
  try {
    const reply = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
    const data = await reply.json().catch(() => ({}));
    if (reply.ok) return { ok: true, data: data as T };
    return { ok: false, status: reply.status, message: typeof data.message === "string" ? data.message : "Something went wrong. Please try again.", data };
  } catch {
    return { ok: false, status: 0, message: "We couldn't reach the server. Check your connection and try again.", data: {} };
  }
}
