import modules from "@/data/course-import.json";
import { ProductInput } from "@/lib/admin-input";
import { answer, Problem, requireAdmin } from "@/lib/http";
import { refreshCatalog } from "@/lib/refresh";
import { getForEditing, listAllProducts, saveProduct } from "@/lib/store";

/** Runs once: fills the masterclass with every video of the channel. Removed after use. */
export const POST = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("courses");
    const row = (await listAllProducts()).find((p) => p.slug === "ethical-hacking-masterclass"), now = row && (await getForEditing(row.id));
    if (!now) throw new Problem(404, "The masterclass was not found.");
    const input = ProductInput.parse({
      ...now, modules, passPercent: 75, published: true,
      summary: "Every Mortal Tech School video in one free course, in order: build a lab, learn networks, information gathering, scanning and web security, then cryptography, Android and cloud, and how to defend against it all.",
      tools: ["Kali Linux", "Nmap", "Burp Suite", "Metasploit", "Maltego", "Nessus", "Nikto", "WPScan", "DVWA", "BeEF", "MobSF", "Frida", "Wireshark"].slice(0, 12),
      outcomes: ["Build a safe lab with Kali, Metasploitable and DVWA", "Explain networks, DNS, VPNs and firewalls", "Research a target with public sources", "Scan a lab, find weaknesses and rank them", "Explain the main web flaws and how to prevent them", "Say what encryption, hashing and signatures each protect", "Set up an Android app testing lab", "Write a finding that a developer can act on"],
      page: { ...now.page, faq: [
        { q: "Is it really free?", a: "Yes. Every video, note and link in this course is free." },
        { q: "When do I get my certificate?", a: "When you finish 75% of the lessons. Enter your name once, and your certificate is ready to download and share." },
        { q: "Do I need experience?", a: "No. Start with the first module and go in order." },
        { q: "Where can I practise?", a: "Only in the lab you build in the course, or on systems you have written permission to test." },
      ] },
    });
    const result = await saveProduct({ id: now.id, ...input });
    if (result !== "saved") throw new Problem(409, `Not saved: ${result}`);
    refreshCatalog();
    const saved = (await getForEditing(now.id))!;
    return Response.json({ modules: saved.modules.length, lessons: saved.modules.flatMap((m) => m.lessons).length, videos: new Set(saved.modules.flatMap((m) => m.lessons).map((l) => l.video).filter(Boolean)).size });
  });
