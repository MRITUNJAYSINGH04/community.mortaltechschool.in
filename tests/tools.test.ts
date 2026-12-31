import assert from "node:assert/strict";
import { test } from "node:test";
import { certificatePath, PATH } from "../lib/certificate-path.ts";
import { TOOLS, toolsIn } from "../lib/tools.ts";

const names = (...text: [string, ...string[]]) => toolsIn(...text).map((t) => t.name);

test("a lesson lists the tools it talks about, and not ordinary words that look like them", () => {
  assert.deepEqual(names("Scanning web servers with Nikto", "On Kali Linux", "Run nikto, then nmap -sV"), ["Nikto", "Kali Linux", "Nmap"]);
  assert.deepEqual(names("How to amass a list", "beef and a frida kahlo print"), []);
  assert.deepEqual(names("The OWASP LLM Top 10"), ["OWASP LLM Top 10"]);
  assert.deepEqual(names("Using Metasploitable"), ["Metasploitable"], "not Metasploit as well");
  assert.ok(TOOLS.every((t) => t.href.startsWith("https://") && t.about.endsWith(".")));
});

test("certificate addresses are readable, safe, and never cover a page of the site", () => {
  const id = "MTS-2027-7K4Q-9XWM";
  assert.equal(certificatePath("Asha Rao", "osint900", id), "asha-rao/osint900");
  assert.equal(certificatePath("  José  D'Souza ", "osint900", id, "2"), "jose-d-souza-2/osint900");
  assert.equal(certificatePath("आशा राव", "osint900", id), "mts-2027-7k4q-9xwm/osint900");
  assert.equal(certificatePath("Courses", "osint900", id), "mts-2027-7k4q-9xwm/osint900");
  for (const name of ["<script>", "../../admin", "a".repeat(80)]) assert.match(certificatePath(name, "x", id), PATH);
});
