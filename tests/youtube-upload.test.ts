/* Uploading a video in pieces. */
import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";
import { uploadToYoutube } from "../lib/youtube-upload.ts";

/** Plays YouTube's side: `answers` decides what each request gets, and `seen` is what was sent. */
type Sent = { range: string; bytes: number };
type Reply = { status: number; range?: string; body?: string };
let seen: Sent[], answers: ((sent: Sent) => Reply)[];
class FakeRequest {
  upload: { onprogress?: (e: { loaded: number }) => void } = {}; onloadend?: () => void; status = 0; responseText = ""; header = ""; got: string | null = null;
  open() {} abort() { this.status = 0; this.onloadend?.(); }
  setRequestHeader(_: string, value: string) { this.header = value; }
  getResponseHeader() { return this.got; }
  send(body: Blob | null) {
    const sent = { range: this.header, bytes: body?.size ?? 0 }, next = answers.shift(), reply: Reply = next ? next(sent) : { status: 500 };
    seen.push(sent);
    this.upload.onprogress?.({ loaded: sent.bytes });
    this.status = reply.status; this.got = reply.range ?? null; this.responseText = reply.body ?? "";
    queueMicrotask(() => this.onloadend?.());
  }
}
beforeEach(() => { seen = []; answers = []; (globalThis as { XMLHttpRequest?: unknown }).XMLHttpRequest = FakeRequest; });
const MB = 1024 * 1024, file = (size: number) => ({ size, slice: (a: number, b: number) => ({ size: b - a }) }) as unknown as File;
const go = async (size: number, signal = new AbortController().signal) => {
  // No real waiting between tries.
  const timer = mock.method(globalThis, "setTimeout", ((run: () => void) => { queueMicrotask(run); return 0; }) as unknown as typeof setTimeout), percents: number[] = [];
  try { return { ...(await uploadToYoutube("https://x", file(size), (n) => percents.push(n), signal)), percents }; } finally { timer.mock.restore(); }
};
const done = () => ({ status: 200, body: '{"id":"abc123"}' });

test("a small video goes in one piece", async () => {
  answers = [done];
  const r = await go(10);
  assert.equal(r.ok && r.id, "abc123"); assert.deepEqual(seen, [{ range: "bytes 0-9/10", bytes: 10 }]); assert.equal(r.percents.at(-1), 100);
});
test("a big one goes in pieces, in order", async () => {
  answers = [() => ({ status: 308, range: `bytes=0-${32 * MB - 1}` }), () => ({ status: 308, range: `bytes=0-${64 * MB - 1}` }), done];
  assert.ok((await go(70 * MB)).ok);
  assert.deepEqual(seen.map((s) => s.bytes), [32 * MB, 32 * MB, 6 * MB]); assert.ok(seen[2]!.range.startsWith(`bytes ${64 * MB}-`));
});
test("after a lost connection it asks how much arrived and goes on from there", async () => {
  answers = [() => ({ status: 0 }), () => ({ status: 308, range: `bytes=0-${8 * MB - 1}` }), done];
  assert.ok((await go(20 * MB)).ok);
  assert.deepEqual(seen.map((s) => s.range), [`bytes 0-${20 * MB - 1}/${20 * MB}`, `bytes */${20 * MB}`, `bytes ${8 * MB}-${20 * MB - 1}/${20 * MB}`]);
});
test("a lost last answer doesn't send the video twice", async () => {
  answers = [() => ({ status: 0 }), done];
  assert.ok((await go(20)).ok); assert.deepEqual(seen.map((s) => s.bytes), [20, 0]);
});
test("nothing had arrived, so it starts from the beginning", async () => {
  answers = [() => ({ status: 503 }), () => ({ status: 308 }), done];
  assert.ok((await go(20)).ok); assert.equal(seen[2]!.range, "bytes 0-19/20");
});
test("it gives up in the end, and a refusal is shown at once", async () => {
  const lost = await go(20); assert.ok(!lost.ok && /connection/.test(lost.message)); assert.ok(seen.length < 12);
  answers = [() => ({ status: 400, body: '{"error":{"message":"Bad title"}}' })]; seen = [];
  const no = await go(20); assert.ok(!no.ok && no.message === "Bad title"); assert.equal(seen.length, 1);
});
test("stopping stops", async () => {
  const stop = new AbortController(); stop.abort();
  const r = await go(20, stop.signal); assert.ok(!r.ok && /stopped/.test(r.message)); assert.equal(seen.length, 0);
});
