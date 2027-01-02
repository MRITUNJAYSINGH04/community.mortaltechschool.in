/* Reading Instagram messages when Instagram says it is too much, and the sums behind big videos. */
import assert from "node:assert/strict";
import test from "node:test";

process.env.LOCAL_DATA = "memory://";
process.env.JWT_SECRET = "x".repeat(40);
delete process.env.DATABASE_URL;
type Reply = { status?: number; body: unknown };
let asked: URL[] = [], instagram: (url: URL) => Reply = () => ({ body: {} });
globalThis.fetch = (async (input: string) => {
  const url = new URL(String(input)), { status = 200, body } = instagram(url);
  asked.push(url);
  return Response.json(body, { status });
}) as unknown as typeof fetch;
const { cutter, instagramMessages } = await import("../lib/social-api.ts");
const { problemsFor, TOO_BIG } = await import("../lib/social-rules.ts");
const { bitrateFor, sizeFor } = await import("../lib/shrink-video.ts");

test("parts go up in order, and only a part that failed is sent again", async () => {
  const { sendParts } = await import("../lib/upload.ts"), sent: string[] = [], percents: number[] = [];
  let bad = 2;
  class Fake { upload: { onprogress?: (e: { loaded: number }) => void } = {}; onloadend?: () => void; status = 0; to = ""; open(_: string, to: string) { this.to = to; } setRequestHeader() {} abort() { this.status = 0; this.onloadend?.(); }
    send(body: Blob) { sent.push(`${this.to}:${body.size}`); this.status = this.to === "b" && bad-- > 0 ? 500 : 200; queueMicrotask(() => this.onloadend?.()); } }
  (globalThis as { XMLHttpRequest?: unknown }).XMLHttpRequest = Fake;
  const file = new File([new Uint8Array(25)], "a.mp4"), go = (signal = new AbortController().signal) => sendParts(["a", "b", "c"], 10, file, (n) => percents.push(n), signal, 1);
  assert.deepEqual(await go(), { ok: true });
  assert.deepEqual(sent, ["a:10", "b:10", "b:10", "b:10", "c:5"]);
  assert.equal(percents.at(-1), 100);
  bad = 99;
  assert.equal((await go()).ok, false);
  assert.equal((await go(AbortSignal.abort())).ok, false);
});

const account = { id: "a", platform: "instagram", external_id: "100", handle: "school", name: "School", token: "t", refresh: "", expires_at: null } as unknown as Parameters<typeof instagramMessages>[0];
const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const tooMuch: Reply = { status: 500, body: { error: { code: 1, message: "Please reduce the amount of data you're asking for, then retry your request" } } };
const message = (id: string, from = "7", minutes = 1) => ({ id, created_time: ago(minutes), from: { id: from, username: `user${from}` }, message: "link" });
const isList = (u: URL) => u.pathname.endsWith("/conversations"), limit = (u: URL) => Number(u.searchParams.get("limit") ?? u.searchParams.get("fields")?.match(/limit\((\d+)\)/)?.[1]);
const read = async (since = 0) => { asked = []; return instagramMessages(account, since); };

test("only the conversations that changed are opened, and our own messages are left out", async () => {
  instagram = (u) => isList(u) ? { body: { data: [{ id: "t1", updated_time: ago(1) }, { id: "t2", updated_time: ago(60) }] } } : { body: { messages: { data: [message("m2", "7", 1), message("mine", "100"), message("m1", "7", 2)] } } };
  const { messages, upTo } = await read(Date.now() - 10 * 60_000);
  assert.deepEqual(messages.map((m) => m.id), ["m1", "m2"]);
  assert.deepEqual(asked.map((u) => u.pathname.split("/").pop()), ["conversations", "t1"]);
  assert.ok(Date.now() - upTo < 130_000 && Date.now() - upTo >= 120_000);
});
test("it asks for less when Instagram says it is too much", async () => {
  instagram = (u) => limit(u) > (isList(u) ? 5 : 1) ? tooMuch : isList(u) ? { body: { data: [{ id: "t1", updated_time: ago(1) }] } } : { body: { messages: { data: [message("m1")] } } };
  assert.equal((await read()).messages.length, 1);
  assert.deepEqual(asked.map(limit), [25, 10, 5, 8, 3, 1]);
});
test("one conversation that fails is read again next time, and the others still come", async () => {
  instagram = (u) => isList(u) ? { body: { data: [{ id: "t1", updated_time: ago(1) }, { id: "t2", updated_time: ago(9) }] } } : u.pathname.endsWith("t2") ? tooMuch : { body: { messages: { data: [message("m1")] } } };
  const { messages, upTo } = await read();
  assert.equal(messages.length, 1);
  assert.ok(upTo <= Date.now() - 9 * 60_000, "goes on from before the one that was missed");
});
test("it only gives up when everything fails, or the account is signed out", async () => {
  instagram = () => tooMuch;
  await assert.rejects(read(), /reduce the amount/);
  assert.equal(asked.length, 3);
  instagram = () => ({ status: 401, body: { error: { code: 190, message: "Signed out" } } });
  await assert.rejects(read(), (e: { account: boolean }) => e.account);
  assert.equal(asked.length, 1);
});
test("an account that can't open conversations one by one is read all in one", async () => {
  instagram = (u) => !isList(u) ? { status: 400, body: { error: { code: 100, message: "Unsupported get request" } } } : u.searchParams.get("fields")!.includes("messages") ? { body: { data: [{ messages: { data: [message("m1")] } }] } } : { body: { data: [{ id: "t1", updated_time: ago(1) }] } };
  assert.deepEqual((await read()).messages.map((m) => m.id), ["m1"]);
});
test("a busy inbox is read over several pages", async () => {
  instagram = (u) => !isList(u) ? { body: { messages: { data: [message(`m-${u.pathname.split("/").pop()}`, u.pathname.split("/").pop())] } } } : u.searchParams.get("after") ? { body: { data: [{ id: "t3", updated_time: ago(3) }] } } : { body: { data: [{ id: "t1", updated_time: ago(1) }, { id: "t2", updated_time: ago(2) }], paging: { next: "x", cursors: { after: "c1" } } } };
  assert.equal((await read()).messages.length, 3);
});

test("a file is cut into exactly the pieces asked for", async () => {
  const bytes = Uint8Array.from({ length: 1000 }, (_, i) => i % 251), body = () => new ReadableStream<Uint8Array>({ start(c) { for (let i = 0; i < 1000; i += 37) c.enqueue(bytes.slice(i, i + 37)); c.close(); } });
  const file = cutter(body()), got = [await file.take(400), await file.take(400), await file.take(200)].flatMap((p) => [...p]);
  assert.deepEqual(got, [...bytes]);
  const short = cutter(body());
  await short.take(900);
  await assert.rejects(short.take(200), /ended too early/);
});
test("Instagram's 300 MB is said before posting, and the others take 500 MB", () => {
  const draft = (mb: number) => ({ title: "T", caption: "C", media: [{ type: "video/mp4", size: mb * 1024 * 1024, width: 1080, height: 1920, seconds: 60 }] });
  assert.deepEqual(problemsFor("instagram", draft(300)), []);
  assert.deepEqual(problemsFor("instagram", draft(301)), [TOO_BIG]);
  for (const p of ["facebook", "youtube", "linkedin"] as const) assert.deepEqual(problemsFor(p, draft(500)), []);
});
test("the smaller copy fits", () => {
  const most = 300 * 1024 * 1024;
  for (const seconds of [3, 60, 300, 900]) assert.ok(((bitrateFor(most, seconds) + 320_000) * seconds) / 8 < most, String(seconds));
  assert.deepEqual(sizeFor(3840, 2160), { width: 1920, height: 1080 });
  assert.deepEqual(sizeFor(1080, 1920), { width: 1080, height: 1920 });
});
