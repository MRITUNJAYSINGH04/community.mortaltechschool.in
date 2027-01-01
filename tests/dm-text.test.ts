/* Words that start an auto DM. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { emailIn, matches } from "../lib/dm-text.ts";

test("finds the email in a message", () => {
  assert.equal(emailIn("here: Asha.R+x@Gmail.com, thanks"), "asha.r+x@gmail.com");
  assert.equal(emailIn("me@mail.example.co.in"), "me@mail.example.co.in");
  for (const text of ["no", "@asha", "asha@gmail", "a @ b.com", ""]) assert.equal(emailIn(text), "");
});

test("matches whole words in any script", () => {
  assert.ok(matches(["link"], "LINK please!"));
  assert.ok(!matches(["link"], "linking park"));
  assert.ok(matches(["लिंक"], "भाई लिंक दो"));
  assert.ok(matches(["🔥"], "wow 🔥🔥"));
  assert.ok(matches([], "anything"));
});
