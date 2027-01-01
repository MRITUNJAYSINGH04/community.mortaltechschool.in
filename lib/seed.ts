/* The courses and products a brand new database starts with. */
import curriculum from "../data/curriculum.json" with { type: "json" };
import flagship from "../data/flagship.json" with { type: "json" };
import type { BasePrice, Kind, LessonKind, Level, TrackId } from "./catalog.ts";
import type { Query } from "./db.ts";

/** The starting catalogue, taken from the original site. After the first run, the admin panel is where products change. */
/** A lesson is only a title until it is made. The two flagship courses arrive with their videos and written notes. */
type SeedLesson = { title: string; kind: LessonKind; summary: string; body: string; video?: string; seconds?: number; preview?: boolean };
type Seed = {
  slug: string; track: TrackId | null; kind: Kind; title: string; formerly?: string; summary: string; level: Level;
  tools: string[]; outcomes: string[]; needs?: string[]; price: BasePrice; modules: { title: string; handsOn?: boolean; lessons: (string | SeedLesson)[] }[];
  /** Positions of the modules that are mostly hands-on. */
  handsOn?: number[];
  /** Planned, not made yet. Shown with its plan and a waitlist, never a price. */
  waitlist?: boolean;
};

const modules = curriculum as Record<string, Seed["modules"]>;
const made = flagship as Record<string, { title: string; handsOn: boolean; lessons: SeedLesson[] }[]>;
/** The flagship videos are public on YouTube, whose rules don't allow charging people to watch them, so these courses start free. */
const FREE: BasePrice = { INR: 0, USD: 0, ppp: null };
const COURSE: BasePrice = { INR: 299, USD: 15, ppp: 5 };
const VAULT: BasePrice = { INR: 149, USD: 9, ppp: 4 };
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

/** Shown nowhere while a course is on a waitlist. Set the real price in the admin panel before opening it. */
const UNPRICED: BasePrice = { INR: 499, USD: 19, ppp: 7 };

export const PRODUCTS: Seed[] = [
  {
    slug: "ethical-hacking-masterclass",
    track: "hacking",
    kind: "course",
    title: "Complete Ethical Hacking & Black Hat Offensive Security Masterclass",
    summary: "Build a lab, then learn how attackers work inside it: reconnaissance, scanning, web attacks, Metasploit and social engineering, and how to report what you find.",
    level: "Beginner",
    tools: ["Kali Linux", "Nmap", "Burp Suite", "Metasploit", "Maltego", "Nessus", "Nikto", "WPScan", "DVWA", "BeEF"],
    outcomes: [
      "Build a safe lab with Kali, Metasploitable and DVWA",
      "Map a target with OSINT, Nmap, Zenmap and subdomain tools",
      "Find and explain SQL injection, XSS, CSRF, command injection and file upload flaws",
      "Run a payload in your own lab and see what a defender would see",
      "Write a finding that a developer can act on",
    ],
    needs: ["A computer that can run a virtual machine: 8 GB of memory works, 16 GB is comfortable", "No coding or security experience"],
    price: FREE,
    modules: made.masterclass!,
  },
  {
    slug: "cybersecurity-ai-defense",
    track: "cyber",
    kind: "course",
    title: "Ultimate Cybersecurity & AI Defense Bootcamp",
    summary: "How attacks work and how to stop them: networks, malware, cryptography and risk, then AI threats such as prompt injection, voice cloning and agents with too much power.",
    level: "Beginner",
    tools: ["MITRE ATT&CK", "OWASP LLM Top 10", "Tor Browser", "Hashing tools", "Python"],
    outcomes: [
      "Explain the main threats and the control that answers each one",
      "Say what encryption, hashing, signatures and certificates each protect",
      "Run a vulnerability assessment from planning to retest",
      "Spot prompt injection and set limits an AI agent can't talk its way past",
      "Leave with a one-page defence plan for yourself or a small team",
    ],
    needs: ["A computer and an internet connection", "No technical background"],
    price: FREE,
    modules: made.defense!,
  },
  {
    slug: "llm-foundations",
    track: "ai",
    kind: "course",
    title: "LLM Foundations & Prompt Engineering",
    summary: "How language models work, why they get things wrong, and how to write prompts you can test instead of guess at.",
    level: "Beginner",
    waitlist: true,
    tools: ["Python", "LLM APIs", "Embeddings", "RAG"],
    outcomes: [
      "Explain what a model does with your prompt, in plain words",
      "Write prompts that give the same shape of answer every time",
      "Connect a model to your own documents and show its sources",
      "Test a prompt against examples before you rely on it",
    ],
    needs: ["A computer and an internet connection", "No coding for the first half, a little Python for the second"],
    price: UNPRICED,
    modules: [
      { title: "How a language model works", lessons: ["Tokens and context windows", "What training does and doesn't teach", "Why models make things up", "Temperature and other settings"] },
      { title: "Prompts that hold up", lessons: ["Instructions, examples and limits", "Getting structured output", "Breaking a task into steps", "Keeping versions of a prompt"] },
      { title: "Answers from your own documents", lessons: ["Embeddings without the maths", "Splitting and finding text", "Answers that show their sources", "When retrieval fails"] },
      { title: "Knowing whether it works", lessons: ["Building a small test set", "Grading answers", "Cost and speed"] },
    ],
  },
  {
    slug: "ai-agents",
    track: "agents",
    kind: "course",
    title: "Building AI Agents",
    summary: "Give a model tools, memory and a goal. Build one agent, then a small team of them, with limits that keep them in check.",
    level: "Intermediate",
    waitlist: true,
    tools: ["Python", "Tool calling", "MCP", "Agent loops"],
    outcomes: [
      "Build an agent that plans, uses tools and checks its own work",
      "Split a job between a planner, workers and a reviewer",
      "Set spending limits and ask a person before anything risky",
      "Read an agent's log and find where it went wrong",
    ],
    needs: ["Basic Python", "Comfort with prompts, or the LLM Foundations course"],
    price: UNPRICED,
    modules: [
      { title: "From chatbot to agent", lessons: ["The agent loop", "Giving a model tools", "Memory between steps", "When you don't need an agent"] },
      { title: "Tools and context", lessons: ["Describing a tool so it gets used well", "Connecting tools with MCP", "Handling errors and retries"] },
      { title: "Agents that work together", lessons: ["Planner, worker, reviewer", "Handing work over", "Knowing when to stop"] },
      { title: "Running one safely", lessons: ["Logging every step", "Spending limits", "Asking a person first", "Testing an agent"] },
    ],
  },
  {
    slug: "ai-automation",
    track: "agents",
    kind: "course",
    title: "AI Automation for Everyday Work",
    summary: "Pick a task you repeat every week and hand it to a workflow: email, spreadsheets, research and reports.",
    level: "Beginner",
    waitlist: true,
    tools: ["n8n", "Webhooks", "Google Sheets", "LLM APIs"],
    outcomes: [
      "Spot which tasks are worth automating and which aren't",
      "Build a workflow that reads, decides and writes",
      "Add a check so a wrong answer doesn't go out by itself",
    ],
    needs: ["A computer and an internet connection", "No coding"],
    price: UNPRICED,
    modules: [
      { title: "Choosing the right task", lessons: ["Mapping work you repeat", "What a model should and shouldn't decide", "Counting the time you save"] },
      { title: "Your first workflow", lessons: ["Triggers and steps", "Adding a model to a step", "Reading and writing a spreadsheet"] },
      { title: "Workflows people use", lessons: ["Sorting an inbox", "A weekly research brief", "Drafting reports from raw notes"] },
      { title: "Keeping it running", lessons: ["Checks before sending", "When a step fails", "Costs and limits"] },
    ],
  },
  {
    slug: "ai-security",
    track: "ai",
    kind: "course",
    title: "Attacking & Defending LLM Apps",
    summary: "Prompt injection, poisoned documents and agent abuse in a closed lab, then how to defend against each one.",
    level: "Intermediate",
    waitlist: true,
    tools: ["OWASP LLM Top 10", "Python", "RAG", "Red-team reports"],
    outcomes: [
      "Map where an AI app trusts something it shouldn't",
      "Run direct and indirect prompt injection against a test app",
      "Limit what a tool or agent can do when it is tricked",
      "Write up a finding a developer can act on",
    ],
    needs: ["Basic Python", "Curiosity about how things break"],
    price: UNPRICED,
    modules: [
      { title: "How AI apps fail", lessons: ["Trust boundaries", "The OWASP Top 10 for LLM applications", "Threat modelling a chatbot"] },
      { title: "Attacking", lessons: ["Direct and indirect prompt injection", "Poisoned documents in RAG", "Leaking system prompts", "Abusing tools and agents"] },
      { title: "Defending", lessons: ["Least privilege for tools", "Handling model output safely", "Testing and reports"] },
    ],
  },
  {
    slug: "bootcamp",
    track: "cyber",
    kind: "course",
    title: "Ethical Hacking & Digital Forensics Bootcamp",
    formerly: "Unethical/Ethical Hacking, Cybersecurity & Digital Forensics Bootcamp",
    summary: "The full path from your first virtual machine to web, network, cloud and Android testing. Start here if you are new.",
    level: "Beginner",
    tools: ["Kali Linux", "Burp Suite", "Nmap", "Nessus", "Metasploit", "Maltego", "MobSF", "Frida"],
    outcomes: [
      "Build an isolated lab with Kali, Metasploitable and DVWA",
      "Scan a network and turn the results into a ranked list of weaknesses",
      "Find and explain SQL injection, XSS, CSRF and file upload flaws",
      "Take an Android app apart and test how it stores and sends data",
    ],
    needs: ["A computer that can run a virtual machine", "No coding or security experience"],
    price: { INR: 449, USD: 19, ppp: 7 },
    modules: modules.bootcamp!,
    handsOn: [1, 3, 4, 5, 7],
  },
  {
    slug: "osint",
    track: "osint",
    kind: "course",
    title: "Digital Detective: OSINT Investigations",
    formerly: "Digital Detective: Master OSINT & Real-World Investigations",
    summary: "Investigate with public sources only: search operators, image location, email and username research, and careful notes.",
    level: "Beginner",
    tools: ["Google operators", "Maltego", "theHarvester", "ExifTool", "Hunter.io", "Satellite imagery"],
    outcomes: [
      "Work out where a photo was taken and prove it",
      "Trace a username or email across public sites",
      "Check whether an account or image is what it claims to be",
      "Keep notes someone else can follow and verify",
    ],
    needs: ["A computer and an internet connection", "No technical background"],
    price: COURSE,
    modules: modules.osint!,
    handsOn: range(3, 13),
  },
  {
    slug: "blackhat",
    track: "hacking",
    kind: "course",
    title: "Offensive Security Lab: Kali, Wi-Fi & Metasploit",
    formerly: "Complete Black Hat (Unethical) Hacking Course",
    summary: "Run the attacks defenders worry about, against machines and networks you own, so you know what they look like.",
    level: "Offensive/Red Team",
    tools: ["Kali Linux", "Aircrack-ng", "Metasploit", "Nmap", "Wireshark", "ProxyChains", "Shodan"],
    outcomes: [
      "Test the strength of your own WPA/WPA2 network",
      "Generate payloads and catch sessions inside a closed lab",
      "Read a packet capture in Wireshark",
      "See what Shodan exposes about internet-connected devices",
    ],
    needs: ["A computer with at least 4 GB of RAM", "For the Wi-Fi lessons, an adapter that supports monitor mode"],
    price: COURSE,
    modules: modules.blackhat!,
    handsOn: range(2, 20),
  },
  {
    slug: "android",
    track: "hacking",
    kind: "course",
    title: "Android App Security & Bug Bounty",
    formerly: "Hack Android Apps Like a Pro: Complete Bug Bounty Course",
    summary: "Decompile a deliberately vulnerable banking app, find what is wrong with it, and write the report.",
    level: "Intermediate",
    tools: ["Jadx", "Apktool", "Drozer", "Dex2Jar", "Burp Suite", "ADB"],
    outcomes: [
      "Set up a rooted emulator and intercept app traffic",
      "Decompile an APK and find secrets left in the code",
      "Test activities, broadcast receivers and content providers",
      "Score a finding with CVSS and report it properly",
    ],
    needs: ["A computer that can run Android Studio", "Basic command-line confidence"],
    price: COURSE,
    modules: modules.android!,
    handsOn: range(0, 5),
  },
  {
    slug: "osint900",
    track: "osint",
    kind: "toolkit",
    title: "OSINT Vault: 900+ tools",
    formerly: "IMMORTAL OSINT Vault – 900+ Categorized Tools",
    summary: "A searchable dashboard of open-source intelligence tools, sorted into 19 categories.",
    level: "Beginner",
    tools: [],
    outcomes: ["Search and filter 900+ tools in the browser", "Go straight to each tool's official source"],
    price: { INR: 199, USD: 9, ppp: 4 },
    modules: modules.osint900!,
  },
  {
    slug: "cyber400",
    track: null,
    kind: "toolkit",
    title: "Security Toolbox: 400+ tools",
    formerly: "400+ Tools Used by Cyber Experts and Hackers",
    summary: "Web, mobile, network, cloud and system testing tools, each with a plain description of what it is for.",
    level: "Beginner",
    tools: [],
    outcomes: ["Find the right tool by the job it does", "Runs in the browser, with nothing to install"],
    price: VAULT,
    modules: modules.cyber400!,
  },
  {
    slug: "detective",
    track: "osint",
    kind: "toolkit",
    title: "Digital Detective Kit",
    formerly: "IMMORTAL VAULT: The All-in-One Digital Detective Kit",
    summary: "A smaller investigation dashboard: maps and satellite imagery, usernames, public records and reverse image search.",
    level: "Beginner",
    tools: [],
    outcomes: ["Start an investigation from a place, name, email or image", "Runs in the browser, with nothing to install"],
    price: VAULT,
    modules: modules.detective!,
  },
  {
    slug: "malware",
    track: null,
    kind: "toolkit",
    title: "Malware Research Library: 200+ resources",
    formerly: "IMMORTAL Malware, RAT & Trojan Resource Library",
    summary: "Threat feeds, sandboxes, analysis platforms and reference material. It contains links, not malware.",
    level: "Intermediate",
    tools: [],
    outcomes: ["Follow current threats from one place", "Find a safe sandbox for analysing a sample"],
    price: VAULT,
    modules: modules.malware!,
  },
];

export async function seed(query: Query) {
  for (const [position, p] of PRODUCTS.entries()) {
    const [row] = await query<{ id: string }>(
      `insert into products (slug, kind, track, title, formerly, summary, level, price_inr, price_usd, price_ppp, outcomes, tools, needs, published, waitlist, format, position)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12::jsonb,$13::jsonb,true,$14,$15,$16) returning id`,
      [p.slug, p.kind, p.track, p.title, p.formerly ?? "", p.summary, p.level, p.price.INR, p.price.USD, p.price.ppp,
        JSON.stringify(p.outcomes), JSON.stringify(p.tools), JSON.stringify(p.needs ?? []), p.waitlist ?? false, p.kind === "toolkit" ? "vault" : null, position],
    );
    for (const [index, module] of p.modules.entries()) {
      await query(
        `with m as (insert into modules (product_id, title, hands_on, position) values ($1, $2, $3, $4) returning id)
         insert into lessons (module_id, title, position, kind, summary, body, video_id, seconds, preview, ready)
         select m.id, t.l ->> 'title', t.n - 1, coalesce(t.l ->> 'kind', 'video'), coalesce(t.l ->> 'summary', ''), coalesce(t.l ->> 'body', ''), t.l ->> 'video', (t.l ->> 'seconds')::int, coalesce((t.l ->> 'preview')::boolean, false), t.l ? 'body'
         from m, jsonb_array_elements($5::jsonb) with ordinality t(l, n)`,
        [row!.id, module.title, module.handsOn ?? p.handsOn?.includes(index) ?? false, index, JSON.stringify(module.lessons.map((l) => (typeof l === "string" ? { title: l } : l)))],
      );
    }
  }
}
