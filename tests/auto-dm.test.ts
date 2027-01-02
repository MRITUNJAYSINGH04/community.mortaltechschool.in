/* Auto DMs: comments on older posts, switching one off, and an account that has to be connected again. */
import assert from "node:assert/strict";
import { test } from "node:test";

process.env.LOCAL_DATA = "memory://";
process.env.JWT_SECRET = "x".repeat(40);
delete process.env.DATABASE_URL;
const { query } = await import("../lib/db.ts");
const dm = await import("../lib/auto-dm.ts");
const { saveAccount } = await import("../lib/social.ts");

/** Stands in for Instagram: 150 posts, the newest first, with their comments. */
type Said = { id: string; text: string; username: string; timestamp: string };
const posts = Array.from({ length: 150 }, (_, i) => String(9000 - i)), said = new Map<string, Said[]>(), out: string[] = [], read: string[] = [];
let signedOut = false, busy = "";
globalThis.fetch = (async (url: string | URL, init?: RequestInit) => {
  const { pathname, searchParams } = new URL(url), reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status }), id = pathname.split("/")[2]!;
  if (signedOut) return reply({ error: { message: "Session expired", code: 190 } }, 401);
  if (pathname.endsWith("/media")) {
    const from = Number(searchParams.get("after") ?? 0), to = from + Number(searchParams.get("limit"));
    return reply({ data: posts.slice(from, to).map((p) => ({ id: p, comments_count: said.get(p)?.length ?? 0, media_type: "IMAGE", permalink: "", timestamp: "2026-01-01T00:00:00+0000" })), paging: to < posts.length ? { next: "more", cursors: { after: String(to) } } : {} });
  }
  if (pathname.endsWith("/comments")) { read.push(id); return id === busy ? reply({ error: { message: "Busy", code: 2 } }, 500) : reply({ data: said.get(id) ?? [] }); }
  if (pathname.endsWith("/messages")) { const { recipient, message } = JSON.parse(String(init?.body)); out.push(`${recipient.comment_id ?? recipient.id}: ${message.text ?? message.attachment.payload.text}`); return reply({ recipient_id: recipient.id ?? "P" + recipient.comment_id }); }
  return reply({ id, username: "asha" });
}) as typeof fetch;

const account = { platform: "instagram" as const, externalId: "1784", name: "School", handle: "school", avatar: "", followers: null, token: "t", expiresAt: null };
await saveAccount(account);
const base = { id: null, scope: "all" as const, accounts: [], posts: [] as string[], cover: "", replies: [], ask_follow: false, ask_email: false, texts: {}, buttons: [], followups: [] as { wait: number; message: string; buttons: [] }[] };
let n = 0;
const comment = (post: string, text: string, minutes = 0) => { const c = { id: `c${++n}`, text, username: `person${n}`, timestamp: new Date(Date.now() - minutes * 60_000).toISOString() }; said.set(post, [c, ...(said.get(post) ?? [])]); return c.id; };
/** One turn of the clock, two minutes after the last. `deep` also lets ten minutes go by. */
const clock = async (deep = false) => {
  await query("update admin_state set at = at - interval '2 minutes' where key in ('dm_look', 'dm_talk')");
  if (deep) await query("update admin_state set at = at - interval '10 minutes' where key like 'dm_deep:%'");
  out.length = 0; read.length = 0;
  await dm.findPeople(); await dm.sendMessages(); await dm.sendFollowUps();
  return [...out].sort();
};
const job = async (id: string) => (await query<{ status: string; problem: string; tries: number }>("select status, problem, tries from dm_jobs where comment_id = $1", [id]))[0];

const any = (await dm.saveRule({ ...base, name: "link", trigger: "comment", words: ["link"], message: "here" }))!;

test("a comment on an older post gets its message, and old comments don't", async () => {
  await query("update dm_rules set since = now() - interval '3 days'");
  const fresh = comment(posts[2]!, "link", 5);
  comment(posts[40]!, "link", 60);
  assert.deepEqual(await clock(), [`${fresh}: here`], "the first look starts from now on older posts");
  assert.equal(read.length, 8, "only the newest eight are read");
  assert.deepEqual(await clock(), []);
  const later = comment(posts[40]!, "link please");
  assert.deepEqual(await clock(), [`${later}: here`], "not the one from an hour ago");
  assert.equal(read.length, 9, "one older post changed, so one is read");
  assert.deepEqual(await clock(), [], "and nobody gets it twice");
  assert.equal(read.length, 8);
});

test("posts before the newest hundred are looked at every ten minutes", async () => {
  const id = comment(posts[140]!, "link");
  assert.deepEqual(await clock(), []);
  assert.deepEqual(await clock(true), [`${id}: here`]);
});

test("when many older posts change at once, nobody is forgotten", async () => {
  const ids = posts.slice(20, 50).map((p) => `${comment(p, "link")}: here`);
  const first = await clock(), second = [...(await clock())];
  assert.equal(first.length, 20);
  assert.deepEqual([...first, ...second].sort(), ids.sort());
});

test("a post Instagram was too busy to show is read again", async () => {
  const id = comment(posts[30]!, "link");
  busy = posts[30]!;
  assert.deepEqual(await clock(), []);
  busy = "";
  assert.deepEqual(await clock(), [`${id}: here`]);
});

test("switching it off stops the people who were waiting, and they can ask again later", async () => {
  await dm.onComment("1784", { id: "w1", text: "link", username: "waits", from: "", media: posts[1]!, at: new Date() });
  await dm.setRule(any, false);
  assert.deepEqual([(await job("w1"))?.status, (await job("w1"))?.problem], ["failed", "The auto DM was turned off."]);
  assert.deepEqual(await clock(), []);
  await dm.setRule(any, true);
  assert.deepEqual(await clock(), [], "turning it on again doesn't send the old one");
  await dm.onComment("1784", { id: "w2", text: "link", username: "waits", from: "", media: posts[1]!, at: new Date() });
  assert.deepEqual(await clock(), ["w2: here"]);
  await dm.onComment("1784", { id: "w3", text: "link", username: "waits", from: "", media: posts[1]!, at: new Date() });
  assert.deepEqual(await clock(), [], "but still only one each");
});

test("someone who answers after it was switched off gets nothing more", async () => {
  const rule = (await dm.saveRule({ ...base, name: "steps", trigger: "comment", words: ["steps"], message: "main", followups: [{ wait: 1, message: "more", buttons: [] }] }))!;
  await dm.onComment("1784", { id: "s1", text: "steps", username: "slow", from: "", media: posts[1]!, at: new Date() });
  assert.equal((await clock()).length, 1, "the first message, with a button");
  await dm.setRule(rule, false);
  await dm.onMessage("1784", { id: "m1", from: "Ps1", username: "slow", text: "Send it to me", at: new Date(), kind: "dm" });
  assert.deepEqual(await clock(), []);
  assert.equal((await job("s1"))?.problem, "The auto DM was turned off.");
});

test("messages wait while an account has to be connected again, and then go out", async () => {
  for (const id of ["r1", "r2"]) await dm.onComment("1784", { id, text: "link", username: id, from: "", media: posts[1]!, at: new Date() });
  signedOut = true;
  out.length = 0; await dm.sendMessages();
  for (const id of ["r1", "r2"]) assert.deepEqual(await job(id), { status: "waiting", problem: "This goes out once the account is connected again.", tries: 0 });
  assert.equal((await query<{ problem: string }>("select problem from social_accounts"))[0]!.problem, "Connect this account again.");
  assert.equal(await dm.sendMessages(), 0, "nothing is tried until then");
  signedOut = false;
  assert.deepEqual(await clock(), [], "not even when Instagram answers again");
  const missed = comment(posts[60]!, "link");
  await saveAccount(account);
  assert.deepEqual(await clock(), [`${missed}: here`, "r1: here", "r2: here"].sort(), "and a comment made meanwhile is found");
  assert.deepEqual(await clock(), []);
});

test("a follow-up waits for the account too", async () => {
  await dm.saveRule({ ...base, name: "price", trigger: "dm", words: ["price"], message: "main price", followups: [{ wait: 1, message: "still there?", buttons: [] }] });
  await dm.onMessage("1784", { id: "m2", from: "P9", username: "ravi", text: "price", at: new Date(), kind: "dm" });
  assert.deepEqual(await clock(), ["P9: main price"]);
  await query("update dm_followups set due_at = now() - interval '1 second'");
  signedOut = true;
  await dm.sendFollowUps();
  assert.equal((await query<{ status: string }>("select status from dm_followups where person = 'ravi'"))[0]!.status, "waiting");
  signedOut = false;
  await saveAccount(account);
  assert.deepEqual(await clock(), ["P9: still there?"]);
});

test("nobody waits for ever", async () => {
  await dm.onComment("1784", { id: "late", text: "link", username: "late", from: "", media: posts[1]!, at: new Date() });
  await query("update social_accounts set problem = 'Connect this account again.'");
  await dm.tidyDms();
  assert.equal((await job("late"))?.status, "waiting");
  await query("update dm_jobs set created_at = now() - interval '8 days' where comment_id = 'late'");
  await dm.tidyDms();
  assert.deepEqual([(await job("late"))?.status, (await job("late"))?.problem], ["failed", "The account wasn't connected again in time."]);
  await query("update social_accounts set problem = ''");
});

test("posts chosen past the twentieth are looked at as well", async () => {
  await dm.setRule(any, false);
  await dm.saveRule({ ...base, name: "chosen", scope: "chosen", posts: posts.slice(70, 95), trigger: "comment", words: ["guide"], message: "the guide" });
  await clock();
  const id = comment(posts[94]!, "guide"); comment(posts[96]!, "guide");
  assert.deepEqual(await clock(), [`${id}: the guide`], "and only the chosen ones");
});
