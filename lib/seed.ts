import curriculum from "../data/curriculum.json" with { type: "json" };
import type { BasePrice, Kind, Level, TrackId } from "./catalog.ts";
import type { Query } from "./db.ts";

/** The starting catalogue, taken from the original site. After the first run, the admin panel is where products change. */
type Seed = {
  slug: string; track: TrackId | null; kind: Kind; title: string; formerly?: string; summary: string; level: Level;
  tools: string[]; outcomes: string[]; needs?: string[]; price: BasePrice; modules: { title: string; lessons: string[] }[];
  /** Positions of the modules that are mostly hands-on. */
  handsOn?: number[];
};

const modules = curriculum as Record<string, Seed["modules"]>;
const COURSE: BasePrice = { INR: 299, USD: 15, ppp: 5 };
const VAULT: BasePrice = { INR: 149, USD: 9, ppp: 4 };
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

export const PRODUCTS: Seed[] = [
  {
    slug: "bootcamp",
    track: "hacking",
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
      `insert into products (slug, kind, track, title, formerly, summary, level, price_inr, price_usd, price_ppp, outcomes, tools, needs, published, position)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12::jsonb,$13::jsonb,true,$14) returning id`,
      [p.slug, p.kind, p.track, p.title, p.formerly ?? "", p.summary, p.level, p.price.INR, p.price.USD, p.price.ppp,
        JSON.stringify(p.outcomes), JSON.stringify(p.tools), JSON.stringify(p.needs ?? []), position],
    );
    for (const [index, module] of p.modules.entries()) {
      await query(
        `with m as (insert into modules (product_id, title, hands_on, position) values ($1, $2, $3, $4) returning id)
         insert into lessons (module_id, title, position) select m.id, t.title, t.n - 1 from m, jsonb_array_elements_text($5::jsonb) with ordinality t(title, n)`,
        [row!.id, module.title, p.handsOn?.includes(index) ?? false, index, JSON.stringify(module.lessons)],
      );
    }
  }
}
