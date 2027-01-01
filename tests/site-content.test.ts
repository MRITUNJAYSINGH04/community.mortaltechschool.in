/* The site's words and colours. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { complete, contrast, DEFAULTS, handleOf, SECTIONS, themeCss, type SiteContent } from "../lib/site-content.ts";
import { ContentInput, isLink, readContent } from "../lib/site-input.ts";

const edited = (edit: (c: SiteContent) => void) => { const c = structuredClone(DEFAULTS); edit(c); return ContentInput.safeParse(c); };

test("the site's usual words pass their own checks", () => {
  assert.deepEqual(readContent(DEFAULTS), DEFAULTS);
  assert.deepEqual(readContent({}), DEFAULTS);
  assert.equal(themeCss(DEFAULTS.look), "");
});

test("an older saved copy gets the settings it doesn't have", () => {
  const c = complete({ hero: { title: "Hi" }, sections: [{ id: "faq", on: false }, { id: "gone", on: true }, { id: "faq", on: true }] });
  assert.equal(c.hero.title, "Hi");
  assert.equal(c.hero.main.href, "/courses");
  assert.deepEqual(c.sections[0], { id: "faq", on: false });
  assert.equal(c.sections.length, Object.keys(SECTIONS).length);
});

test("a copy that is broken is refused, so the page uses its usual words", () => {
  for (const bad of [{ hero: { title: 5 } }, { look: { signal: "red" } }, { faq: { items: "x" } }, { motion: { speed: 99 } }]) assert.equal(readContent(bad), null, JSON.stringify(bad));
});

test("links can't run code or pretend to be a page on this site", () => {
  for (const good of ["/courses", "/#faq", "#open", "https://example.com/a?b=1", "mailto:a@b.co"]) assert.ok(isLink(good), good);
  for (const bad of ["javascript:alert(1)", "//evil.example", "/\\evil.example", "http://x.com", "data:text/html,x", "https://", "courses"]) assert.ok(!isLink(bad), bad);
  assert.ok(!edited((c) => { c.hero.main.href = "javascript:alert(1)"; }).success);
  assert.ok(!edited((c) => { c.footer.columns[0]!.links[0]!.href = "//evil.example"; }).success);
  assert.ok(!edited((c) => { c.links.youtube = "javascript:alert(1)"; }).success);
  assert.ok(!edited((c) => { c.hero.backdrop = "picture"; c.hero.image = "https://x.com/a.png') url('https://evil.example"; }).success);
});

test("colours have to stay readable, and can't carry other CSS", () => {
  assert.ok(contrast("#ffffff", "#000000") === 21);
  assert.ok(edited((c) => { c.look.signal = "#FF8800"; }).success);
  for (const colour of ["#0a0a0a", "red;}body{display:none", "#fff"]) assert.ok(!edited((c) => { c.look.signal = colour; }).success, colour);
  assert.ok(!edited((c) => { c.look.canvas = "#ffffff"; }).success);
  assert.ok(!edited((c) => { c.hero.from = "#ffffff"; }).success);
  assert.match(themeCss({ ...DEFAULTS.look, signal: "#ff8800" }), /^:root\{--color-signal:#ff8800;--color-mint:#[\da-f]{6};/);
});

test("an announcement needs words, and a link needs both halves", () => {
  assert.ok(!edited((c) => { c.bar.on = true; }).success);
  assert.ok(!edited((c) => { c.bar = { on: true, text: "Hi", label: "Go", href: "" }; }).success);
  assert.ok(edited((c) => { c.bar = { on: true, text: "Hi", label: "Go", href: "/courses" }; }).success);
});

test("profile names come from their links", () => {
  assert.equal(handleOf("https://www.youtube.com/@mortaltechschool"), "@mortaltechschool");
  assert.equal(handleOf("https://www.instagram.com/myself_immortal/"), "@myself_immortal");
  assert.equal(handleOf("https://t.me/Myself_Immortal"), "Myself_Immortal");
});
