/* The doors an audit found open, each with the way in that used to work. */
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

process.env.LOCAL_DATA = "memory://";
process.env.LOCAL_FILES = path.join(tmpdir(), "mts-test-files");
process.env.JWT_SECRET = "x".repeat(40);
delete process.env.DATABASE_URL;
// There is no visitor here to ask about, so the part of Next that knows them is left out.
const nobody = "data:text/javascript,export const headers = async () => new Headers(); export const cookies = async () => new Map();";
registerHooks({ resolve: (name, context, next) => (name === "next/headers" ? { url: nobody, shortCircuit: true } : next(/^next\/\w+$/.test(name) ? `${name}.js` : name, context)) });
const { query } = await import("../lib/db.ts");
const store = await import("../lib/store.ts");
const users = await import("../lib/users.ts");
const coupons = await import("../lib/coupons.ts");
const { guardMailbox } = await import("../lib/mailbox.ts");
const { removeMedia, unneeded } = await import("../lib/storage.ts");
const { savePost } = await import("../lib/social.ts");
const { home } = await import("../lib/http.ts");
const { fitsYouTube, problemsFor } = await import("../lib/social-rules.ts");

const product = async (slug: string) => (await store.listAllProducts()).find((p) => p.slug === slug)!;

test("a password planted on someone's email ends when they sign in with Google", async () => {
  assert.equal(await users.createAccount("victim@example.com", "planted-password-1", null), "made");
  assert.ok(await users.checkPassword("victim@example.com", "planted-password-1"));
  await users.signIn({ email: "victim@example.com", provider: "Google", verified: true });
  assert.equal(await users.checkPassword("victim@example.com", "planted-password-1"), null);
});

test("their own confirmed password stays when they use Google as well", async () => {
  await users.signIn({ email: "both@example.com", provider: "Email", verified: true });
  await users.setPassword("both@example.com", "a-password-of-mine");
  await users.signIn({ email: "both@example.com", provider: "Google", verified: true });
  assert.deepEqual(await users.checkPassword("both@example.com", "a-password-of-mine"), { verified: true });
});

test("a new password signs out everyone who was in before", async () => {
  await users.signIn({ email: "reset@example.com", provider: "Email", verified: true });
  const before = Math.floor(Date.now() / 1000) - 60;
  assert.equal(await users.stillSignedIn("reset@example.com", before), true);
  await users.setPassword("reset@example.com", "another-password-2");
  assert.equal(await users.stillSignedIn("reset@example.com", before), false);
  assert.equal(await users.stillSignedIn("reset@example.com", Math.floor(Date.now() / 1000)), true, "the new session stays");
});

test("a coupon for one person can't be used by two who pay at the same time", async () => {
  const { id } = await product("ethical-hacking-masterclass");
  await coupons.saveCoupon({ code: "ONCE", percent: 50, productId: null, maxUses: 1, expiresAt: null });
  await store.saveOrder({ id: "order_first", productId: id, title: "Test", email: "first@example.com", amount: 100, currency: "INR", country: "IN", coupon: "ONCE" });
  assert.equal(await coupons.couponFor("once", id, "second@example.com"), null);
  assert.equal((await coupons.couponFor("once", id, "first@example.com"))?.percent, 50, "the first one can try again");
  await query("update orders set created_at = now() - interval '20 minutes' where id = 'order_first'");
  assert.equal((await coupons.couponFor("once", id, "second@example.com"))?.percent, 50, "it is free again when nobody paid");
});

test("something people bought can't be turned into or out of a bundle", async () => {
  const id = await store.createProduct("bundle", "Two in one"), edit = async () => (await store.getForEditing(id))!;
  assert.equal(await store.saveProduct({ ...(await edit()), kind: "course" }), "saved", "nobody has it yet");
  await store.grant("owner@example.com", id);
  await assert.rejects(store.saveProduct({ ...(await edit()), kind: "bundle" }), /already have this/);
  assert.equal(await store.saveProduct({ ...(await edit()), title: "A new name" }), "saved");
});

test("only the owner opens the mailbox that holds sign-in codes", async () => {
  const add = async (address: string, sends: boolean) => (await query<{ id: string }>("insert into mailboxes (address, kind, secret, sends) values ($1, 'password', 'x', $2) returning id", [address, sends]))[0]!.id;
  const codes = await add("codes@example.com", true), help = await add("help@example.com", false);
  await assert.rejects(guardMailbox(codes, false), /only the owner/);
  await guardMailbox(codes, true);
  await guardMailbox(help, false);
});

test("the clean-up and a new post can't both have the same file", async () => {
  const add = async () => (await query<{ id: string }>("insert into media (path, name, type, size, purpose, ready, created_at) values ('social/x.mp4', 'x.mp4', 'video/mp4', 10, 'social', true, now() - interval '5 days') returning id"))[0]!.id;
  const post = (media: string) => savePost({ id: null, title: "", caption: "Hi", link: "", privacy: "public", media: [media], accounts: [], draft: true, runAt: null });
  const kept = await add(), old = await add(), list = await unneeded(2);
  assert.equal(list.length, 2);
  assert.ok(await post(kept), "the post is saved after the clean-up made its list");
  assert.equal(await removeMedia(list.find((m) => m.id === kept)!, 2), false, "so the file stays");
  assert.equal(await removeMedia(list.find((m) => m.id === old)!, 2), true);
  await assert.rejects(post(old), /deleted from storage/);
});

test("uploads that never finished are cleaned up after two days", async () => {
  await query("insert into media (path, name, type, size, purpose, ready, created_at) values ('file/half.zip', 'half.zip', 'application/zip', 10, 'file', false, now() - interval '3 days'), ('file/now.zip', 'now.zip', 'application/zip', 10, 'file', false, now()), ('file/sold.zip', 'sold.zip', 'application/zip', 10, 'file', true, now() - interval '90 days')");
  assert.deepEqual((await unneeded(2)).map((m) => m.name), ["half.zip"], "a finished product file is never touched");
});

test("one home counts as one visitor", () => {
  assert.equal(home("203.0.113.9"), "203.0.113.9");
  assert.equal(home("2001:db8:1:2:3:4:5:6"), home("2001:db8:1:2:ffff::1"));
  assert.notEqual(home("2001:db8:1:2::1"), home("2001:db8:1:3::1"));
  assert.equal(home("2001:db8::1"), "2001:db8:0:0::");
  assert.equal(home("::ffff:203.0.113.9"), "::ffff:203.0.113.9");
});

test("limits count what really goes out: the link, and bytes on YouTube", () => {
  const draft = { title: "T", media: [], link: "https://example.com/a" };
  assert.equal(problemsFor("linkedin", { ...draft, caption: "a".repeat(2970) }).length, 0);
  assert.equal(problemsFor("linkedin", { ...draft, caption: "a".repeat(2990) }).length, 1);
  assert.equal(fitsYouTube("अ".repeat(1600)), true);
  assert.equal(fitsYouTube("अ".repeat(1700)), false);
});
