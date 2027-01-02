/* Orders, access and certificates, on a real practice database. */
import assert from "node:assert/strict";
import test from "node:test";

process.env.LOCAL_DATA = "memory://";
delete process.env.DATABASE_URL;
const db = await import("../lib/db.ts");
const store = await import("../lib/store.ts");

const product = async (slug: string) => (await store.listAllProducts()).find((p) => p.slug === slug)!;
const order = (id: string, productId: string, email: string) => store.saveOrder({ id, productId, title: "Test", email, amount: 44900, currency: "INR", country: "IN" });
const me = (email: string, orderId: string | null = null) => ({ email, orderId });

test("the first query creates the tables and the real catalogue", async () => {
  const products = await store.listProducts();
  assert.deepEqual(Object.fromEntries(products.map((p) => [p.slug, p.lessons])), { "ethical-hacking-masterclass": 68, "cybersecurity-ai-defense": 55, "llm-foundations": 15, "ai-agents": 14, "ai-automation": 12, "ai-security": 10, bootcamp: 199, osint: 47, blackhat: 42, android: 20, osint900: 19, cyber400: 7, detective: 4, malware: 4 });
  assert.deepEqual(products.filter((p) => p.ready).map((p) => p.slug), ["ethical-hacking-masterclass", "cybersecurity-ai-defense"], "nothing else opens before it has content");
});

test("saving keeps lesson IDs, and the public catalogue never carries video or Drive IDs", async () => {
  const { id } = await product("bootcamp");
  const before = (await store.getForEditing(id))!;
  before.modules[0]!.lessons[0]!.video = "dQw4w9WgXcQ";
  before.modules[0]!.lessons[0]!.files = [{ id: null, title: "Notes", link: "1AbCdEfGhIjKlMnOpQrStUvWxYz012345" }];
  before.modules[1]!.lessons.pop();
  assert.equal(await store.saveProduct(before), "saved");
  assert.equal(await store.saveProduct(before), "stale", "a second save from an old copy is refused");
  const after = (await store.getForEditing(id))!;
  assert.equal(after.modules[0]!.lessons[0]!.id, before.modules[0]!.lessons[0]!.id);
  assert.equal(after.modules[1]!.lessons.length, 12);
  const open = JSON.stringify(await store.listProducts());
  assert.ok(!open.includes("dQw4w9WgXcQ") && !open.includes("1AbCdEfGh"));
  assert.deepEqual([(await product("bootcamp")).ready, (await product("bootcamp")).lessonsReady], [true, 1]);
  assert.equal(await store.saveProduct({ ...(await store.getForEditing(id))!, slug: "osint" }), "slug");
});

test("saving one product cannot take over another product's lessons", async () => {
  const [a, b] = [(await store.getForEditing((await product("bootcamp")).id))!, (await store.getForEditing((await product("osint")).id))!];
  const stolen = a.modules[0]!.lessons[0]!.id;
  b.modules[0]!.lessons[0]!.id = stolen;
  assert.equal(await store.saveProduct(b), "saved");
  assert.equal((await store.getForEditing(a.id))!.modules[0]!.lessons[0]!.id, stolen);
});

test("paying opens the course once, for the right person only", async () => {
  const { id } = await product("bootcamp");
  const lesson = (await store.getForEditing(id))!.modules[0]!.lessons[0]!;
  await order("order_1", id, "a@x.com");
  assert.equal(await store.getVideo(me("a@x.com"), lesson.id!), undefined, "an unpaid order opens nothing");
  assert.equal(await store.fulfil("order_1", "pay_1"), true);
  assert.equal(await store.fulfil("order_1", "pay_1"), false, "the webhook and the browser can both report it");
  assert.equal((await store.getVideo(me("a@x.com"), lesson.id!))?.video_id, "dQw4w9WgXcQ");
  assert.equal((await store.getFile(me("a@x.com"), lesson.files[0]!.id!))?.title, "Notes");
  assert.equal(await store.getVideo(me("b@x.com"), lesson.id!), undefined);
  assert.equal(await store.getFile(me("b@x.com"), lesson.files[0]!.id!), undefined);
});

test("paying with someone else's email does not open their other courses", async () => {
  await store.grant("victim@x.com", (await product("bootcamp")).id);
  await order("order_2", (await product("android")).id, "victim@x.com");
  await store.fulfil("order_2", "pay_2");
  assert.deepEqual((await store.listOwned(me("victim@x.com", "order_2"))).map((c) => c.slug), ["android"]);
  assert.deepEqual((await store.listOwned(me("victim@x.com"))).map((c) => c.slug), ["bootcamp", "android"]);
});

test("free previews open only when ticked, published and filmed, and lengths are public", async () => {
  const { id } = await product("bootcamp");
  const draft = (await store.getForEditing(id))!;
  const [first, second] = draft.modules[0]!.lessons as [typeof draft.modules[0]["lessons"][0], typeof draft.modules[0]["lessons"][0]];
  assert.equal(await store.getPreview(first.id!), undefined, "not ticked");
  Object.assign(first, { preview: true, seconds: 754 });
  Object.assign(second, { preview: true, seconds: 99 });
  assert.equal(await store.saveProduct(draft), "saved");
  assert.equal((await store.getPreview(first.id!))?.video_id, "dQw4w9WgXcQ");
  assert.equal(await store.getPreview(second.id!), undefined, "ticked, but there is no video");
  const shown = (await product("bootcamp")).modules[0]!.lessons;
  assert.deepEqual([shown[0]!.preview, shown[0]!.seconds, shown[1]!.preview, shown[1]!.seconds], [true, 754, false, null]);
  assert.ok(!JSON.stringify(await store.listProducts()).includes("dQw4w9WgXcQ"));
  await store.setPublished(id, false);
  assert.equal(await store.getPreview(first.id!), undefined, "the course is hidden");
  await store.setPublished(id, true);
});

test("notes are private, and paying with someone's email does not show their older notes", async () => {
  const { id } = await product("android");
  const [one, two] = (await store.getForEditing(id))!.modules.flatMap((m) => m.lessons).map((l) => l.id!) as [string, string];
  const note = async (viewer: ReturnType<typeof me>, lesson: string) => (await store.getLearnPage(viewer, "android"))!.modules.flatMap((m) => m.lessons).find((l) => l.id === lesson)!.note;
  await store.grant("notes@x.com", id);
  assert.equal(await store.saveNote(me("notes@x.com"), one, "mine"), true);
  assert.equal(await store.saveNote(me("other@x.com"), one, "hello"), false, "no access to the course");
  await store.grant("other@x.com", id);
  assert.equal(await note(me("other@x.com"), one), "");
  // Someone else's active access isn't touched by a stranger's payment, so that session opens nothing of theirs.
  await order("order_3a", id, "notes@x.com");
  await store.fulfil("order_3a", "pay_3a");
  assert.equal(await store.getLearnPage(me("notes@x.com", "order_3a"), "android"), null);
  await store.refund("order_3a", "pay_3a");
  assert.equal((await store.listOwned(me("notes@x.com"))).length, 1, "refunding it doesn't lock them out");
  await store.setRevoked((await store.listPeople("notes@x.com"))[0]!.access[0]!.id, true);
  await order("order_3", id, "notes@x.com");
  await store.fulfil("order_3", "pay_3");
  const stranger = me("notes@x.com", "order_3");
  assert.equal(await note(stranger, one), "");
  assert.equal(await store.saveNote(stranger, one, "overwritten"), false);
  assert.equal(await store.saveNote(stranger, two, "new"), true);
  assert.deepEqual([await note(stranger, two), await note(me("notes@x.com"), one), await note(me("notes@x.com"), two)], ["new", "mine", "new"]);
});

test("refunds and manual removal close access at once", async () => {
  await store.refund("order_1", "pay_1");
  assert.deepEqual(await store.listOwned(me("a@x.com")), []);
  assert.equal(await store.fulfil("order_1", "pay_1"), false, "a refunded order cannot be reused");
  const access = (await store.listPeople("victim@x.com"))[0]!.access.find((a) => a.source === "admin")!;
  await store.setRevoked(access.id, true);
  assert.deepEqual((await store.listOwned(me("victim@x.com"))).map((c) => c.slug), ["android"]);
  await store.setRevoked(access.id, false);
  assert.equal((await store.listOwned(me("victim@x.com"))).length, 2);
});

test("a refund that arrives first wins, and a double charge refunded once keeps access", async () => {
  const { id } = await product("bootcamp");
  await order("order_late", id, "late@x.com");
  await store.refund("order_late", "pay_late");
  assert.equal(await store.fulfil("order_late", "pay_late"), false);
  assert.deepEqual(await store.listOwned(me("late@x.com")), []);
  for (const n of ["1", "2"]) { await order(`order_twice${n}`, id, "twice@x.com"); await store.fulfil(`order_twice${n}`, `pay_twice${n}`); }
  await store.refund("order_twice1", "pay_twice1");
  assert.equal((await store.listOwned(me("twice@x.com", "order_twice2"))).length, 1, "the other payment still counts");
  await store.refund("order_twice2", "pay_twice2");
  assert.deepEqual(await store.listOwned(me("twice@x.com")), []);
});

test("a bundle opens what is inside it, and sells only when all of it is ready", async () => {
  const id = await store.createProduct("bundle", "Starter Pack");
  const draft = (await store.getForEditing(id))!;
  const [bootcamp, osint] = [await product("bootcamp"), await product("osint")];
  assert.equal(await store.saveProduct({ ...draft, published: true, includes: [bootcamp.id, osint.id] }), "saved");
  assert.equal((await product("starter-pack")).ready, false);
  await store.grant("c@x.com", id);
  assert.deepEqual((await store.listOwned(me("c@x.com"))).map((c) => c.slug), ["bootcamp", "osint"]);
});

test("certificates open at 75% of the whole course, and stop being valid if access ends", async () => {
  const { id } = await product("bootcamp");
  const course = (await store.getForEditing(id))!, extra = course.modules[0]!.lessons.slice(0, 4);
  course.modules = [{ ...course.modules[0]!, lessons: extra }];
  assert.equal(await store.saveProduct(course), "saved");
  const lessons = (await store.getForEditing(id))!.modules[0]!.lessons.map((l) => l.id!);
  await db.query("update lessons set ready = true where id = any($1::uuid[])", [lessons]);
  const claim = (name: string) => store.issueCertificate(me("c@x.com"), id, name);
  assert.equal(await store.setDone(me("nobody@x.com"), lessons[0]!, true), null);
  for (const lesson of lessons.slice(0, 2)) await store.setDone(me("c@x.com"), lesson, true);
  assert.equal(await claim("Asha Rao"), null, "half is not enough");
  assert.equal(await store.passedCourse(me("c@x.com"), lessons[0]!), null);
  await store.setDone(me("c@x.com"), lessons[2]!, true);
  // Ticking lessons faster than anyone can watch them doesn't open the certificate yet.
  const joined = (email: string, days: number) => db.query("update enrolments set created_at = now() - make_interval(days => $2) where email = $1", [email, days]);
  const length = (seconds: number) => db.query("update lessons set seconds = $2 where id = any($1::uuid[])", [lessons, seconds]);
  await joined("c@x.com", 0); await length(1000);
  assert.equal(await store.passedCourse(me("c@x.com"), lessons[2]!), null, "three long videos in a second");
  assert.equal(await claim("Asha Rao"), null);
  const opens = (await store.certificateOpens(me("c@x.com"), id))!;
  assert.ok(Math.abs(+new Date(opens) - Date.now() - 1_200_000) < 60_000, "0.4 of 3,000 seconds after they joined");
  await joined("c@x.com", 1);
  assert.equal(await store.passedCourse(me("c@x.com"), lessons[2]!), id, "75% passes");
  const first = (await claim("Asha Rao"))!;
  assert.equal(await store.passedCourse(me("c@x.com"), lessons[2]!), null, "only once");
  assert.match(first.id, /^[1-9]\d{5}$/, "six random digits");
  assert.equal(first.isNew, true);
  assert.deepEqual(await claim("Someone Else"), { id: first.id, isNew: false }, "the name is locked once issued");
  assert.deepEqual([(await store.getCertificate(first.id))!.name, (await store.getCertificate(first.id))!.valid], ["Asha Rao", true]);
  assert.equal((await store.listOwned(me("c@x.com"))).find((c) => c.id === id)!.certificate!.id, first.id);
  const slug = (await store.listOwned(me("c@x.com"))).find((c) => c.id === id)!.slug, at = async (path: string) => (await store.getCertificateAt(path))?.id;
  assert.equal(await at(`asha-rao/${slug}`), first.id, "it has its own address");
  // Someone else with the same name gets an address of their own.
  await store.grant("d@x.com", id); await joined("d@x.com", 1);
  for (const lesson of lessons.slice(0, 3)) await store.setDone(me("d@x.com"), lesson, true);
  const second = (await store.issueCertificate(me("d@x.com"), id, "Asha Rao"))!;
  assert.equal((await store.getCertificate(second.id))!.path, `asha-rao-2/${slug}`);
  // The name is asked for once: a later certificate carries the same one, whatever is sent.
  const other = (await product("android")).id, all = (await store.getForEditing(other))!.modules.flatMap((m) => m.lessons).map((l) => l.id!);
  await db.query("update lessons set ready = true where id = any($1::uuid[])", [all]);
  await store.grant("d@x.com", other); await joined("d@x.com", 30);
  for (const lesson of all) await store.setDone(me("d@x.com"), lesson, true);
  const third = (await store.issueCertificate(me("d@x.com"), other, "Another Name"))!;
  assert.deepEqual([(await store.getCertificate(third.id))!.name, (await store.getCertificate(third.id))!.path], ["Asha Rao", "asha-rao-2/android"]);
  assert.deepEqual((await store.getCertificatesOf("asha-rao-2")).map((c) => c.id), [second.id, third.id]);
  // One the admin makes needs no account, is valid, and can be deleted.
  const made = await store.makeCertificate("Asha Rao", "Weekend Workshop", "2026-12-20"), row = (await store.getCertificate(made))!;
  assert.deepEqual([row.valid, row.title, row.path], [true, "Weekend Workshop", "asha-rao-3/weekend-workshop"]);
  assert.equal((await store.listCertificates(`#${made}`))[0]!.manual, true);
  assert.equal(await store.deleteCertificate(made), true);
  assert.equal(await store.getCertificate(made), undefined);
  const study = await store.getStudy(me("c@x.com"));
  assert.deepEqual([study.lessons, study.days.length], [3, 1]);
  await store.setRevoked((await store.listPeople("c@x.com"))[0]!.access[0]!.id, true);
  assert.equal((await store.getCertificate(first.id))!.valid, false);
});

test("the flagship courses arrive finished, with videos, written notes and a study guide each", async () => {
  const [masterclass, bootcamp] = (await store.listProducts()).slice(0, 2);
  assert.deepEqual([masterclass!.slug, bootcamp!.slug], ["ethical-hacking-masterclass", "cybersecurity-ai-defense"]);
  for (const course of [masterclass!, bootcamp!]) {
    assert.ok(course.ready && course.lessons > 40 && course.lessons === course.lessonsReady);
    assert.ok(!JSON.stringify(course).includes("W1G2Pf7Jzi4"), "no video ID in the public catalogue");
    await store.enrolFree("flag@x.com", course.slug, "IN");
    const page = (await store.getLearnPage(me("flag@x.com"), course.slug))!;
    assert.ok(page.modules.every((m) => m.guide && m.lessons.every((l) => l.body.length > 600 && l.summary)));
    assert.equal((await store.getGuide(me("flag@x.com"), page.modules[0]!.id))!.lessons.length, page.modules[0]!.lessons.length);
    assert.equal(await store.getGuide(me("stranger@x.com"), page.modules[0]!.id), undefined);
    assert.equal(await store.setVisit(me("stranger@x.com"), page.modules[0]!.lessons[1]!.id), false);
    assert.equal(await store.setVisit(me("flag@x.com"), page.modules[0]!.lessons[1]!.id), true);
    assert.equal((await store.getLearnPage(me("flag@x.com"), course.slug))!.last, page.modules[0]!.lessons[1]!.id);
  }
});

test("free products open once, and never for someone the admin removed", async () => {
  const kit = (await store.getForEditing((await product("detective")).id))!;
  assert.equal(await store.enrolFree("free@x.com", "detective", "IN"), null, "it still has a price");
  await store.saveProduct({ ...kit, priceInr: 0, priceUsd: 0 });
  assert.equal(((await store.enrolFree("free@x.com", "detective", "IN")) as { isNew: boolean }).isNew, true);
  assert.equal(((await store.enrolFree("free@x.com", "detective", "IN")) as { isNew: boolean }).isNew, false);
  assert.equal((await store.listOrders("free@x.com")).length, 1);
  await store.setRevoked((await store.listPeople("free@x.com"))[0]!.access[0]!.id, true);
  assert.equal(await store.enrolFree("free@x.com", "detective", "IN"), "removed");
  assert.equal(await store.enrolFree("free@x.com", "ai-agents", "IN"), null, "a waitlist can't be enrolled in");
});

test("blocking someone closes everything they own", async () => {
  await store.grant("blocked@x.com", (await product("android")).id);
  const person = (await store.listPeople("blocked@x.com"))[0]!;
  await store.setBlocked(person.id!, true);
  assert.deepEqual(await store.listOwned(me("blocked@x.com")), []);
  await store.setBlocked(person.id!, false);
  assert.equal((await store.listOwned(me("blocked@x.com"))).length, 1);
});

test("sign-in codes work once and stop after five guesses", async () => {
  await store.saveCode("a@x.com", "right");
  assert.deepEqual([await store.checkCode("a@x.com", "wrong"), await store.checkCode("a@x.com", "right"), await store.checkCode("a@x.com", "right")], [false, true, false]);
  await store.saveCode("a@x.com", "right");
  await Promise.all(Array.from({ length: 5 }, () => store.checkCode("a@x.com", "wrong")));
  assert.equal(await store.checkCode("a@x.com", "right"), false);
});

test("rate limits count, then reset", async () => {
  assert.deepEqual([await db.allow("k", 2, 15), await db.allow("k", 2, 15), await db.allow("k", 2, 15)], [true, true, false]);
  await db.query("update rate_limits set resets_at = now() - interval '1 minute' where key = 'k'");
  assert.equal(await db.allow("k", 2, 15), true);
});

test("a product students have cannot be deleted", async () => {
  assert.equal(await store.deleteProduct((await product("bootcamp")).id), false);
  assert.equal(await store.deleteProduct((await product("malware")).id), true);
});

test("a changed web address leaves the old one leading to the new one", async () => {
  const p = (await store.getForEditing((await product("osint900")).id))!;
  assert.equal(await store.saveProduct({ ...p, slug: "osint-vault" }), "saved");
  assert.deepEqual((await product("osint-vault")).oldSlugs, ["osint900"]);
  const now = (await store.getForEditing(p.id))!;
  assert.equal(await store.saveProduct({ ...now, slug: "osint900", page: { header: "", faq: [{ q: "Is it free?", a: "No." }] } }), "saved");
  assert.deepEqual([(await product("osint900")).oldSlugs, (await product("osint900")).page.faq!.length], [["osint-vault"], 1]);
});
