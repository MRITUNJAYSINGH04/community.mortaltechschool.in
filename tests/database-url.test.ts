/* The database address. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { databaseUrl } from "../lib/database-url.ts";

test("the database address comes from either name, without the parts that break the connection", () => {
  const pooler = "postgres://postgres.ref:pa%3Fss@pooler.example.com:6543/postgres";
  assert.equal(databaseUrl({}), undefined);
  assert.equal(databaseUrl({ POSTGRES_URL: `${pooler}?sslmode=require&supa=base-pooler.x` }), pooler);
  assert.equal(databaseUrl({ DATABASE_URL: "postgres://mine/db", POSTGRES_URL: pooler }), "postgres://mine/db");
  assert.equal(databaseUrl({ DATABASE_URL: "", POSTGRES_URL: pooler }), pooler);
  assert.equal(databaseUrl({ DATABASE_URL: `${pooler}?sslmode=verify-full&options=-c%20jit%3Dtrue` }), `${pooler}?sslmode=verify-full&options=-c%20jit%3Dtrue`);
});
