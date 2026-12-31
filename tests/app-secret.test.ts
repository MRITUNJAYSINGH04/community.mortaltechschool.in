import assert from "node:assert/strict";
import { test } from "node:test";
import { appSecret } from "../lib/app-secret.ts";
import { storeLink } from "../lib/catalog.ts";

test("the site's secret is its own, or made from Supabase's, and never a weak one", () => {
  const own = "a".repeat(32), theirs = "b".repeat(40);
  assert.equal(appSecret({ JWT_SECRET: own, SUPABASE_JWT_SECRET: theirs }), own);
  const made = appSecret({ SUPABASE_JWT_SECRET: theirs });
  assert.ok(made.length >= 43 && !made.includes(theirs) && made === appSecret({ SUPABASE_JWT_SECRET: theirs }));
  assert.equal(appSecret({}), "");
  assert.equal(appSecret({ SUPABASE_JWT_SECRET: "short" }), "");
  assert.equal(appSecret({ JWT_SECRET: "short", SUPABASE_JWT_SECRET: theirs }), "");
});

test("an original product sends buyers to the store only until it is ready here", () => {
  assert.equal(storeLink({ slug: "bootcamp", ready: false, waitlist: false }), "https://superprofile.bio/course/Bootcamp");
  assert.equal(storeLink({ slug: "bootcamp", ready: true, waitlist: false }), null);
  assert.equal(storeLink({ slug: "ai-agents", ready: false, waitlist: true }), null);
  assert.equal(storeLink({ slug: "constructor", ready: false, waitlist: false }), null);
});
