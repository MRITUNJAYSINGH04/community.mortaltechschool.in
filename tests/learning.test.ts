/* Progress, streaks and the pass mark. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { lessonsToPass } from "../lib/catalog.ts";
import { parseMarkdown } from "../lib/markdown.ts";
import { notices } from "../lib/pulse.ts";
import { streak } from "../lib/streak.ts";
import { indianMonth } from "../lib/time.ts";

test("a streak lasts while the last day was today or yesterday", () => {
  assert.deepEqual(streak([], "2026-12-31"), { current: 0, best: 0 });
  assert.deepEqual(streak(["2026-12-31", "2026-12-30", "2026-12-29", "2026-12-20"], "2026-12-31"), { current: 3, best: 3 });
  assert.deepEqual(streak(["2026-12-30"], "2026-12-31"), { current: 1, best: 1 });
  assert.deepEqual(streak(["2026-12-28", "2026-12-27", "2026-12-26"], "2026-12-31"), { current: 0, best: 3 });
  assert.deepEqual(streak(["2027-01-01", "2026-12-31", "2026-12-10", "2026-12-09", "2026-12-08"], "2027-01-01"), { current: 2, best: 3 });
});

test("three quarters is rounded up to a whole lesson", () => {
  assert.deepEqual([1, 4, 5, 68, 55].map((n) => lessonsToPass(n, 75)), [1, 3, 4, 51, 42]);
  assert.deepEqual([50, 100, 1].map((percent) => lessonsToPass(7, percent)), [4, 7, 1]);
});

test("notices never carry an email or a name, and fall back to true facts", () => {
  const events = [{ type: "FREE_ENROLL" as const, title: "Course A", place: "Pune", at: new Date(), email: "asha@x.com" }, { type: "CERTIFICATE_ISSUED" as const, title: "Course A", place: "", at: new Date() }];
  const out = notices(events, []);
  assert.deepEqual(out.map((n) => n.text), ["A learner in Pune joined Course A", "A learner earned the certificate for Course A"]);
  assert.ok(!JSON.stringify(out).includes("asha"));
  assert.deepEqual(notices([], []), []);
});

test("Markdown keeps code as code and links only to the web", () => {
  const [code, text, table] = parseMarkdown("```\n<script>**x**</script>\n```\n\n[a](javascript:alert(1)) and **b `c`**\n\n| A | B |\n|---|---|\n| 1 | x \\| y |");
  assert.deepEqual(code, { type: "code", lines: ["<script>**x**</script>"] });
  assert.ok(text!.type === "text" && text!.spans.every((s) => !s.href));
  assert.ok(table!.type === "table" && table!.rows[0]![1]![0]!.text === "x | y");
});

test("a certificate earned just after midnight in India carries the new year everywhere", () => {
  assert.deepEqual(indianMonth("2026-12-31T18:45:00Z"), { year: 2027, month: 1 });
  assert.deepEqual(indianMonth("2026-12-31T18:15:00Z"), { year: 2026, month: 12 });
});
