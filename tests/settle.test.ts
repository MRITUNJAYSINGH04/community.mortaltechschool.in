/* A real payment opens its course even when its signature can't be checked and nobody told us about it. A made-up one never does. */
import assert from "node:assert/strict";
import test from "node:test";

process.env.LOCAL_DATA = "memory://";
process.env.RAZORPAY_KEY_ID = " rzp_test_x\n";
process.env.RAZORPAY_KEY_SECRET = '"the secret"\n';
process.env.JWT_SECRET = "x".repeat(40);
delete process.env.DATABASE_URL;
const payments: Record<string, { id: string; order_id: string; amount: number; currency: string; status: string }[]> = {};
const asked: string[] = [], keys = new Set<string>();
globalThis.fetch = (async (url: string, init: RequestInit) => {
  const path = String(url).split("/v1/")[1] ?? "";
  asked.push(path);
  keys.add(atob(new Headers(init.headers).get("authorization")!.slice(6)));
  const list = path.match(/^orders\/(.+)\/payments$/)?.[1];
  if (list) return Response.json({ items: payments[list] ?? [] });
  const [, id, capture] = path.match(/^payments\/([^/]+)(\/capture)?$/) ?? [], found = Object.values(payments).flat().find((p) => p.id === id);
  if (!found) return Response.json({ error: { description: "The id provided does not exist" } }, { status: 400 });
  if (capture) found.status = "captured";
  return Response.json(found);
}) as typeof fetch;
const { query } = await import("../lib/db.ts");
const store = await import("../lib/store.ts");
const { findPaid, findRefunds, open, paidEarlier, UNSURE } = await import("../lib/settle.ts");

const product = (await store.listAllProducts()).find((p) => p.slug === "ethical-hacking-masterclass")!;
async function start(id: string, minutes: number, status?: string, amount = 100) {
  await store.saveOrder({ id, productId: product.id, title: "Test", email: `${id}@example.com`, amount: 100, currency: "INR", country: "IN" });
  await query("update orders set created_at = now() - make_interval(mins => $2) where id = $1", [id, minutes]);
  if (status) payments[id] = [{ id: `pay_bad_${id}`, order_id: id, amount, currency: "INR", status: "failed" }, { id: `pay_${id}`, order_id: id, amount, currency: "INR", status }];
  return (await store.getOrder(id))!;
}
const has = async (id: string) => Boolean((await store.hasProduct({ email: `${id}@example.com`, orderId: null }, product.id))?.theirs);

test("a payment opens its own order only, once", async () => {
  const a = await start("order_a", 0, "authorized"), b = await start("order_b", 0);
  await assert.rejects(open(b, "pay_order_a"), /does not match/);
  await assert.rejects(open(b, "pay_made_up"), /doesn't know/);
  assert.equal(await has("order_b"), false);
  assert.equal(await open(a, "pay_order_a"), true, "collected and opened");
  assert.equal(await open(a, "pay_order_a"), false, "the second time changes nothing");
  assert.equal(await has("order_a"), true);
  assert.deepEqual([...keys], ["rzp_test_x:the secret"], "spaces, line breaks and quotes around a key are ignored");
});

test("the clock finds paid orders nobody told us about, and leaves the rest shut", async () => {
  await start("order_paid", 5, "captured");
  await start("order_unpaid", 5);
  await start("order_failed", 5, "failed");
  await start("order_cheap", 5, "captured", 1);
  await start("order_back", 5, "refunded");
  await start("order_new", 0, "captured");
  await start("order_old", 60 * 24 * 40, "captured");
  assert.equal((await query(`select 1 ${UNSURE}`)).length, 5);
  assert.deepEqual((await Promise.all([findPaid(), findPaid()])).sort(), [0, 1], "two runs at once open it once");
  for (const [id, open] of [["paid", true], ["unpaid", false], ["failed", false], ["cheap", false], ["back", false], ["new", false], ["old", false]] as const) assert.equal(await has(`order_${id}`), open, id);
  assert.equal((await store.getOrder("order_paid"))!.paymentId, "pay_order_paid");
});

test("it looks again later, and stops in the end", async () => {
  asked.length = 0;
  await findPaid();
  assert.equal(asked.length, 0, "not due yet");
  for (let n = 0; n < 9; n++) { await query("update order_checks set next_at = now()"); await findPaid(); }
  assert.equal(asked.filter((p) => p.includes("order_unpaid")).length, 6, "seven looks altogether");
  payments.order_unpaid = [{ id: "pay_late", order_id: "order_unpaid", amount: 100, currency: "INR", status: "captured" }];
  await query("update order_checks set looks = 3, next_at = now() where order_id = 'order_unpaid'");
  assert.equal(await findPaid(), 1, "paid late");
  assert.equal(await has("order_unpaid"), true);
});

test("someone who paid and lost the page is not asked to pay again", async () => {
  await start("order_lost", 3, "captured");
  assert.equal((await paidEarlier("order_lost@example.com", { product: product.id }))?.payment.id, "pay_order_lost");
  assert.equal(await paidEarlier("stranger@example.com", { product: product.id }), null);
  await start("order_waits", 3);
  assert.equal(await paidEarlier("order_waits@example.com", { product: product.id }), null, "nothing was paid");
});

test("a refunded or failed payment says so, and opens nothing", async () => {
  const back = await start("order_gone", 1, "refunded");
  await assert.rejects(open(back, "pay_order_gone"), /refunded/);
  await assert.rejects(open(back, "pay_bad_order_gone"), /didn't go through/);
  assert.equal(await has("order_gone"), false);
});

test("a refund nobody told us about closes the course at night", async () => {
  const paid = await start("order_later", 5, "captured");
  await open(paid, "pay_order_later");
  assert.equal(await findRefunds(), 0);
  payments.order_later!.find((p) => p.id === "pay_order_later")!.status = "refunded";
  assert.equal(await findRefunds(), 1);
  assert.equal(await has("order_later"), false);
  assert.equal(await findRefunds(), 0);
});
