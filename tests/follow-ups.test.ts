/* Follow-up DMs, from the first message to the last. */
import assert from "node:assert/strict";
import { test } from "node:test";

process.env.LOCAL_DATA = "memory://";
process.env.JWT_SECRET = "x".repeat(40);
delete process.env.DATABASE_URL;
const { query } = await import("../lib/db.ts");
const dm = await import("../lib/auto-dm.ts");
const { saveAccount } = await import("../lib/social.ts");

/** Stands in for Instagram, and keeps what we sent. */
type Out = { to: { id?: string; comment_id?: string }; text: string; buttons: { title: string; url?: string }[] };
const out: Out[] = [];
let down = false;
globalThis.fetch = (async (url: string | URL, init?: RequestInit) => {
  const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
  if (!new URL(url).pathname.endsWith("/messages")) return reply({ id: "r", username: "asha" });
  if (down) return reply({ error: { message: "Service unavailable", code: 2 } }, 500);
  const { recipient, message } = JSON.parse(String(init?.body)), card = message.attachment?.payload;
  out.push({ to: recipient, text: card?.text ?? message.text, buttons: card?.buttons ?? [] });
  return reply({ recipient_id: recipient.id ?? "P-" + recipient.comment_id });
}) as typeof fetch;

await saveAccount({ platform: "instagram", externalId: "1784", name: "School", handle: "school", avatar: "", followers: null, token: "t", expiresAt: null });
const link = (n: number) => [{ label: "Open", url: `https://example.com/${n}` }];
const base = { id: null, scope: "all" as const, accounts: [], posts: [], cover: "", replies: [], ask_follow: false, ask_email: false, texts: {} };
const rule = (word: string, trigger: "comment" | "dm", waits: number[]) => dm.saveRule({ ...base, name: word, trigger, words: [word], message: `main ${word}`, buttons: link(0), followups: waits.map((wait, i) => ({ wait, message: `next ${i + 1} {name}`, buttons: link(i + 1) })) }) as Promise<string>;
const comment = (id: string, text: string) => dm.onComment("1784", { id, text, username: "asha" + id, from: "", media: "9", at: new Date() });
const write = (from: string, text: string) => dm.onMessage("1784", { id: `${from}${text}${Math.random()}`, from, username: "asha", text, at: new Date(), kind: "dm" });
const go = async () => { out.length = 0; await dm.sendMessages(); await dm.sendFollowUps(); return out.map((m) => m.text); };
/** Everything happened this many minutes earlier. */
const pass = async (minutes: number) => { await query("update dm_followups set due_at = due_at - make_interval(mins => $1::int), sent_at = sent_at - make_interval(mins => $1::int)", [minutes]); await query("update dm_jobs set heard_at = heard_at - make_interval(mins => $1::int), sent_at = sent_at - make_interval(mins => $1::int), next_at = next_at - make_interval(mins => $1::int)", [minutes]); };
const state = (word: string) => query<{ step: number; status: string; problem: string }>("select f.step, f.status, f.problem from dm_followups f join dm_jobs j on j.comment_id = f.comment_id join dm_rules r on r.id = j.rule_id where r.name = $1 order by f.step", [word]);

test("an auto DM without follow-ups works as it always did", async () => {
  await rule("plain", "comment", []);
  await comment("c0", "plain please");
  assert.deepEqual(await go(), ["main plain"]);
  assert.deepEqual(out[0]!.to, { comment_id: "c0" }, "the main message is the first one");
  await pass(2000);
  assert.deepEqual(await go(), []);
});

test("a rule saved before follow-ups existed still sends", async () => {
  await query("insert into dm_rules (name, trigger, words, message, active) values ('older', 'comment', '[\"older\"]', 'main older', true)");
  await comment("c00", "older");
  assert.deepEqual(await go(), ["main older"]);
});

test("after a DM each follow-up goes out once, after its own wait", async () => {
  await rule("price", "dm", [1, 120, 30]);
  await write("P1", "price?");
  assert.deepEqual(await go(), ["main price"]);
  await pass(1);
  assert.deepEqual(await go(), ["next 1 @asha"]);
  assert.match(out[0]!.buttons[0]!.url!, /\/go\/[0-9a-f]{12}\/3$/);
  assert.deepEqual(await go(), [], "not twice");
  await pass(119);
  assert.deepEqual(await go(), [], "not early");
  await pass(1);
  assert.deepEqual(await go(), ["next 2 @asha"]);
  await pass(30);
  assert.deepEqual(await go(), ["next 3 @asha"]);
  const code = out[0]!.buttons[0]!.url!.match(/go\/(\w+)\/9$/)![1]!;
  assert.equal(await dm.countClick(code, 9, true), "https://example.com/3");
  assert.equal(await dm.countClick(code, 0, true), "https://example.com/0");
  assert.equal(await dm.countClick(code, 12, true), null);
  await pass(600);
  assert.deepEqual(await go(), [], "nothing after the last one");
  const log = await query<{ type: string; detail: string }>("select type, meta ->> 'detail' as detail from events where meta ->> 'detail' like 'Follow-up%' order by at");
  assert.deepEqual(log, [1, 2, 3].map((n) => ({ type: "DM_SENT", detail: `Follow-up ${n}: next ${n} @asha` })));
  const row = (await dm.listSent()).find((s) => s.rule === "price")!;
  assert.deepEqual(row.more, { sent: 3, next: null, problem: "" });
});

test("after a comment the rest waits for the person's tap", async () => {
  await rule("guide", "comment", [5]);
  await comment("c1", "guide");
  assert.match((await go())[0]!, /Tap the button/);
  await pass(60);
  assert.deepEqual(await go(), [], "nobody is chased who never answered");
  await write("P-c1", "Send it to me");
  assert.deepEqual(await go(), ["main guide"]);
  await pass(5);
  assert.deepEqual(await go(), ["next 1 @ashac1"]);
  assert.deepEqual(out[0]!.to, { id: "P-c1" });
});

test("it stops when the auto DM is turned off, and after Instagram's 24 hours", async () => {
  const off = await rule("stop", "dm", [5]);
  await write("P2", "stop"); await go();
  await dm.setRule(off, false); await pass(5);
  assert.deepEqual(await go(), []);
  assert.deepEqual(await state("stop"), [{ step: 0, status: "skipped", problem: "The auto DM was turned off." }]);
  await rule("late", "dm", [5]);
  await write("P3", "late"); await go(); await pass(24 * 60 + 1);
  assert.deepEqual(await go(), []);
  assert.equal((await state("late"))[0]!.status, "skipped");
});

test("a short break at Instagram is tried again, and writing back keeps the 24 hours open", async () => {
  await rule("retry", "dm", [5, 5]);
  await write("P4", "retry"); await go(); await pass(5);
  down = true; await go(); down = false;
  assert.equal((await state("retry"))[0]!.status, "waiting");
  await pass(23 * 60);
  await write("P4", "thanks"); await pass(120);
  assert.deepEqual(await go(), ["next 1 @asha"]);
});
