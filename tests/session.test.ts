/* Logins, signatures and passwords. */
import assert from "node:assert/strict";
import { pbkdf2Sync, randomBytes } from "node:crypto";
import test from "node:test";

process.env.JWT_SECRET = "x".repeat(40);
process.env.ADMIN_EMAIL = "admin@example.com";
const hash = (password: string) => { const salt = randomBytes(16); return `pbkdf2:100000:${salt.toString("base64url")}:${pbkdf2Sync(password, salt, 100_000, 32, "sha256").toString("base64url")}`; };
process.env.ADMIN_PASSWORD_HASH = hash("correct horse");
const s = await import("../lib/session.ts");

test("admin password", async () => {
  assert.equal(await s.isAdminPassword("correct horse"), true);
  assert.equal(await s.isAdminPassword("wrong"), false);
  const saved = process.env.ADMIN_PASSWORD_HASH;
  for (const bad of ["", "correct horse", "pbkdf2:1:a:b"]) { process.env.ADMIN_PASSWORD_HASH = bad; assert.equal(await s.isAdminPassword("correct horse"), false); }
  process.env.ADMIN_PASSWORD_HASH = saved;
});

test("a student session can never open the admin panel, and changing the password ends admin sessions", async () => {
  const admin = await s.makeAdminToken("admin@example.com");
  const student = await s.makeStudentToken({ email: "admin@example.com", orderId: null });
  assert.equal(await s.isAdminToken(admin), true);
  assert.equal(await s.isAdminToken(student), false);
  assert.equal(await s.isAdminToken(await s.makeAdminToken("someone@example.com")), false, "only listed emails are admins");
  assert.equal(await s.readStudentToken(admin), null);
  assert.equal(await s.isAdminToken(admin.slice(0, -3) + "abc"), false);
  const unsigned = `${Buffer.from('{"alg":"none"}').toString("base64url")}.${admin.split(".")[1]}.`;
  assert.equal(await s.isAdminToken(unsigned), false);
  process.env.ADMIN_PASSWORD_HASH = hash("new password");
  assert.equal(await s.isAdminToken(admin), false);
});

test("payment signatures", () => {
  const good = s.hmac("order_1|pay_1", "secret");
  assert.equal(s.isSigned("order_1|pay_1", good, "secret"), true);
  assert.equal(s.isSigned("order_1|pay_2", good, "secret"), false);
  assert.equal(s.isSigned("order_1|pay_1", s.hmac("order_1|pay_1", ""), ""), false, "an unset secret must never pass");
  assert.equal(s.isSigned("order_1|pay_1", undefined, "secret"), false);
});
