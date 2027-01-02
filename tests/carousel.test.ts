/* Posts with several pages: order, shape, trimming and the limits. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { byName, differs, handles, moved, PLAIN, plan, shapeOf, tagged } from "../lib/carousel.ts";
import { problemsFor } from "../lib/social-rules.ts";

const jpeg = (width = 1080, height = 1350) => ({ type: "image/jpeg", size: 1000, width, height, seconds: null });
const post = (media: ReturnType<typeof jpeg>[], extras = {}) => ({ title: "", caption: "Hi", media, extras });

test("a page moves to its new place and the others close up", () => {
  assert.deepEqual(moved(["a", "b", "c", "d"], 0, 2), ["b", "c", "a", "d"]);
  assert.deepEqual(moved(["a", "b", "c", "d"], 3, 0), ["d", "a", "b", "c"]);
  for (const [from, to] of [[0, 0], [-1, 2], [1, 9], [9, 1]] as const) assert.deepEqual(moved(["a", "b"], from, to), ["a", "b"]);
});

test("slide 2 comes before slide 10", () => {
  assert.deepEqual(byName([{ name: "slide 10.jpg" }, { name: "slide 2.jpg" }, { name: "slide 1.jpg" }]).map((f) => f.name), ["slide 1.jpg", "slide 2.jpg", "slide 10.jpg"]);
});

test("pages take the shape of page 1, inside what Instagram allows", () => {
  assert.equal(shapeOf("page1", { width: 1000, height: 1000 }), 1);
  assert.equal(shapeOf("page1", { width: 1080, height: 1920 }), 0.8);
  assert.equal(shapeOf("page1", { width: 3000, height: 1000 }), 1.91);
  assert.equal(shapeOf("page1", undefined), null);
  assert.equal(shapeOf("none", { width: 1, height: 1 }), null);
  assert.equal(shapeOf("square", { width: 1080, height: 1920 }), 1);
});

test("trimming keeps the chosen part and never leaves the picture", () => {
  for (const [w, h] of [[4000, 3000], [1080, 1920], [500, 500], [3000, 900]] as const) for (const ratio of [0.8, 1, 1.91]) for (const x of [0, 0.5, 1]) for (const zoom of [1, 2.5]) {
    const p = plan(w, h, ratio, { ...PLAIN, x, y: x, zoom });
    assert.ok(Math.abs(p.width / p.height - ratio) < 1e-9);
    assert.ok(p.from.x >= -1e-6 && p.from.y >= -1e-6 && p.from.x + p.from.width <= w + 1e-6 && p.from.y + p.from.height <= h + 1e-6);
  }
  assert.equal(plan(2000, 1000, 1, { ...PLAIN, x: 1 }).from.x, 1000);
});

test("the whole picture can be shown, with room around it", () => {
  const p = plan(2000, 1000, 1, { ...PLAIN, whole: true });
  assert.deepEqual([p.width, p.height, p.to], [2000, 2000, { x: 0, y: 500, width: 2000, height: 1000 }]);
});

test("a picture is only made again when something about it changed", () => {
  const had = { ratio: 0.8, frame: PLAIN };
  assert.equal(differs(had, { ratio: 0.8004, frame: { ...PLAIN } }, 1.5), false);
  assert.equal(differs(had, { ratio: 1, frame: PLAIN }, 1.5), true);
  assert.equal(differs(had, { ratio: 0.8, frame: { ...PLAIN, x: 0 } }, 1.5), true);
  assert.equal(differs(had, { ratio: null, frame: PLAIN }, 1.5), true);
  assert.equal(differs({ ratio: null, frame: PLAIN }, { ratio: 1, frame: PLAIN }, null), false);
});

test("Instagram takes 20 pages and not 21", () => {
  assert.deepEqual(problemsFor("instagram", post(Array.from({ length: 20 }, () => jpeg()))), []);
  assert.match(problemsFor("instagram", post(Array.from({ length: 21 }, () => jpeg()))).join(), /up to 20 pages/);
});

test("names are cleaned, checked and given a place on the picture", () => {
  assert.deepEqual(handles("@one, two  @one,,three.x"), ["one", "two", "three.x"]);
  assert.match(problemsFor("instagram", post([jpeg()], { together: ["bad name!"] })).join(), /isn't an Instagram name/);
  assert.match(problemsFor("instagram", post([jpeg()], { together: ["a", "b", "c", "d"] })).join(), /up to 3 people/);
  for (const n of [1, 3, 4, 20]) for (const t of tagged(Array.from({ length: n }, (_, i) => `p${i}`))) assert.ok(t.x > 0 && t.x < 1 && t.y > 0 && t.y < 1);
});
