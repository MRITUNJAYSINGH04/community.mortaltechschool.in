/* The Google Sheet copy. */
import assert from "node:assert/strict";
import test from "node:test";
import { fakeSheet } from "./fake-sheet.mjs";

process.env.LOCAL_DATA = "memory://";
process.env.JWT_SECRET = "x".repeat(40);
process.env.SHEET_BRIDGE_URL = "https://script.google.test/exec";
process.env.SHEET_BRIDGE_SECRET = "s".repeat(40);
delete process.env.DATABASE_URL;

const google = fakeSheet(process.env.SHEET_BRIDGE_SECRET);
let failing = false;
const send = async (body: string) => { if (failing) throw new TypeError("fetch failed"); return new Response(google.post(body)); };
globalThis.fetch = (async (_url: string, init: RequestInit) => send(String(init.body))) as typeof fetch;

const db = await import("../lib/db.ts");
const store = await import("../lib/store.ts");
const sheet = await import("../lib/sheet.ts");
const { seal, unseal } = await import("../lib/seal.ts");
const { record, getNumbers } = await import("../lib/events.ts");
const row = (tab: string, column: string, value: string) => google.rows(tab).find((r: Record<string, unknown>) => r[column] === value);

test("everything that changes reaches the right tab, once", async () => {
  assert.ok((await store.listProducts()).length > 0);
  assert.deepEqual(await sheet.syncSheet().then((r) => r.problem), "");
  const courses = google.rows("Courses_Catalog"), products = google.rows("Digital_Products");
  assert.deepEqual([courses.length, products.length], [10, 4]);
  assert.equal(row("Courses_Catalog", "Slug", "bootcamp")!.Price_INR, 449);
  assert.equal(row("Courses_Catalog", "Slug", "ai-agents")!.Category, "Agents");
  assert.equal(google.rows("Course_Curriculum").length, courses.length ? (await db.query("select 1 from lessons")).length : 0);
  assert.equal((await db.query("select 1 from sheet_queue")).length, 0);
  assert.deepEqual(await sheet.syncSheet(), { sent: 0, problem: "" });
});

test("video and file links are sealed, and names can't run as formulas", async () => {
  const course = (await store.getForEditing(String(row("Courses_Catalog", "Slug", "bootcamp")!.Course_ID)))!;
  course.title = "=IMPORTXML(\"https://evil.example\")";
  course.modules[0]!.lessons[0]!.video = "dQw4w9WgXcQ";
  course.modules[0]!.lessons[1]!.title = "2024";
  course.modules[1]!.lessons.pop();
  await store.saveProduct(course);
  const kit = (await store.getForEditing(String(row("Digital_Products", "Slug", "osint900")!.Product_ID)))!;
  kit.files = [{ id: null, title: "Open it", link: "https://tool.example/private" }];
  await store.saveProduct(kit);
  const before = google.rows("Course_Curriculum").length;
  await sheet.syncSheet();
  assert.equal(row("Courses_Catalog", "Slug", "bootcamp")!.Title, course.title);
  const lesson = row("Course_Curriculum", "Item_ID", course.modules[0]!.lessons[0]!.id!)!;
  assert.ok(!JSON.stringify(google.tabs).includes("dQw4w9WgXcQ") && !JSON.stringify(google.tabs).includes("tool.example"));
  assert.equal(unseal(lesson.Video_Source_Encoded), "dQw4w9WgXcQ");
  assert.equal(unseal(row("Digital_Products", "Slug", "osint900")!.Delivery_URL_Encoded), "https://tool.example/private");
  assert.strictEqual(row("Course_Curriculum", "Item_ID", course.modules[0]!.lessons[1]!.id!)!.Lesson_Title, "2024");
  assert.equal(google.rows("Course_Curriculum").length, before - 1, "a deleted lesson leaves the Sheet too");
  assert.equal(unseal(seal("a").slice(0, -2) + "xx"), "");
});

test("purchases, access and events show up for the person", async () => {
  const course = row("Courses_Catalog", "Slug", "bootcamp")!, kit = row("Digital_Products", "Slug", "osint900")!;
  await store.saveOrder({ id: "order_1", productId: String(course.Course_ID), title: "Bootcamp", email: "a@x.com", amount: 44900, currency: "INR", country: "IN" });
  await store.fulfil("order_1", "pay_1");
  await store.grant("a@x.com", String(kit.Product_ID));
  await record("PURCHASE_SUCCESS", { email: "a@x.com", id: "order_1", title: "Bootcamp", meta: { amount: 449, currency: "INR" } });
  await sheet.syncSheet();
  const user = row("Users_Log", "Email", "a@x.com")!, order = row("Orders_Revenue", "Order_ID", "order_1")!;
  assert.deepEqual([user.Enrolled_Courses, user.Purchased_Products, user.Status], ["bootcamp", "osint900", "active"]);
  assert.deepEqual([order.Amount, order.Payment_Status, order.Payment_Gateway, order.Transaction_Ref], [449, "paid", "Razorpay", "pay_1"]);
  assert.equal(google.rows("Site_Log").find((r: Record<string, unknown>) => r.Event_Type === "PURCHASE_SUCCESS")!.Amount, "INR 449");
  assert.deepEqual([(await getNumbers()).inr, (await getNumbers()).enrolments, (await getNumbers()).users], [449, 2, 1]);
  const { id } = (await store.listPeople("a@x.com"))[0]!.access.find((a) => a.title === "OSINT Vault: 900+ tools")!;
  await store.setRevoked(id, true);
  await sheet.syncSheet();
  assert.equal(row("Users_Log", "Email", "a@x.com")!.Purchased_Products, "");
});

test("nothing is sent while the Sheet is open to anyone, and nothing is lost", async () => {
  google.state.open = true;
  await record("COURSE_VIEW", { id: "x", title: "Held back" });
  assert.match((await sheet.syncSheet()).problem, /Restricted/);
  assert.ok(!JSON.stringify(google.tabs).includes("Held back"));
  assert.match((await sheet.sheetStatus()).problem, /Restricted/);
  google.state.open = false;
  failing = true;
  assert.match((await sheet.syncSheet()).problem, /didn't answer/);
  failing = false;
  assert.equal((await sheet.syncSheet()).sent, 1);
  assert.ok(JSON.stringify(google.tabs).includes("Held back"));
  assert.deepEqual([(await sheet.sheetStatus()).waiting, (await sheet.sheetStatus()).problem], [0, ""]);
});

test("two syncs at once send each row once", async () => {
  await Promise.all(Array.from({ length: 5 }, (_, i) => record("COURSE_VIEW", { id: `p${i}`, title: "Busy" })));
  await Promise.all([sheet.syncSheet(), sheet.syncSheet(), sheet.syncSheet()]);
  assert.equal(google.rows("Site_Log").filter((r: Record<string, unknown>) => r.About === "Busy").length, 5);
});

test("a request with the wrong secret or an old time is refused", async () => {
  const old = JSON.stringify({ ts: Date.now() - 600_000, sig: "", payload: "{}" });
  assert.equal(JSON.parse(google.post(old)).ok, false);
  assert.equal(JSON.parse(google.post(JSON.stringify({ ts: Date.now(), sig: "0".repeat(64), payload: '{"action":"read","tab":"Users_Log"}' }))).ok, false);
});

test("when the database is down, students can still open what they own", async () => {
  await store.grant("b@x.com", String(row("Courses_Catalog", "Slug", "osint")!.Course_ID));
  await sheet.syncSheet();
  (globalThis as { mtsDownUntil?: number }).mtsDownUntil = Date.now() + 60_000;
  const me = { email: "a@x.com", orderId: null };
  assert.deepEqual((await store.listOwned(me)).map((c) => c.slug), ["bootcamp"]);
  const page = (await store.getLearnPage(me, "bootcamp"))!;
  assert.equal(page.readOnly, true);
  const lesson = page.modules[0]!.lessons[0]!;
  assert.equal((await store.getVideo(me, lesson.id))?.video_id, "dQw4w9WgXcQ");
  assert.equal(await store.getVideo({ email: "b@x.com", orderId: null }, lesson.id), undefined, "someone else's course stays closed");
  assert.equal(await store.getLearnPage(me, "osint"), null);
  assert.equal((await store.listOwned({ email: "a@x.com", orderId: "order_1" })).length, 1);
  assert.equal((await store.listOwned({ email: "a@x.com", orderId: "order_9" })).length, 0);
  assert.deepEqual([await db.allow("k", 1, 1), await db.allow("k", 1, 1)], [true, false], "limits still count");
  await record("LOGIN", { email: "a@x.com", title: "During the outage" });
  assert.ok(JSON.stringify(google.tabs).includes("During the outage"));
  await assert.rejects(store.saveNote(me, lesson.id, "x"), db.DatabaseDown);
});
