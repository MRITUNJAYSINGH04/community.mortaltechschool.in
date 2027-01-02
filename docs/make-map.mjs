/* Writes docs/CODE-MAP.md from the first comment of every file. Run it with `npm run map` after adding a file or a table. */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

/** What each database table holds. A new table in lib/schema.ts needs a line here. */
const TABLES = {
  "Courses and products": {
    products: "Every course, product and bundle, with its price and page",
    modules: "The parts of a course",
    lessons: "Lessons: video, article, lab or resource",
    resources: "Files and links that belong to a product or lesson",
    bundle_items: "Which products are inside a bundle",
    slugs: "Old addresses of products, so old links still work",
    images: "Small pictures uploaded before file storage was added",
    media: "Uploaded files. The files themselves are in Supabase Storage",
  },
  "People and learning": {
    users: "Everyone with an account",
    passwords: "Scrambled passwords, and whether the email was confirmed",
    login_codes: "Codes sent by email, for a few minutes",
    enrolments: "Who may open what, since when and until when",
    progress: "Finished lessons",
    notes: "Students' notes",
    visits: "The last lesson each student opened",
    study_days: "Days someone studied, for the streak",
    certificates: "Every certificate",
    reviews: "Reviews, waiting, shown or hidden",
    community_members: "The form on /community",
    leads: "Emails on waitlists, and those collected by auto DMs",
  },
  "Money": {
    orders: "Every time someone pressed pay: created, paid or refunded",
    coupons: "Discount codes",
    offers: "A price made for one person",
    pay_links: "Payment links",
    order_checks: "When the clock last asked Razorpay about an order that looks unpaid",
  },
  "Groups": {
    communities: "Communities",
    channels: "Their channels",
    chat_messages: "Chat messages",
    telegram_chats: "Telegram groups the bot is in",
  },
  "Social media": {
    social_accounts: "Connected accounts. Their keys are encrypted",
    social_posts: "Posts that were written",
    social_targets: "One row for each account a post goes to",
    social_stats: "Followers, once a day",
    dm_rules: "Instagram automations, with their follow-ups",
    dm_jobs: "Each person an automation answers, and how far it is",
    dm_followups: "Follow-up messages, waiting or sent",
    dm_heard: "Messages already seen, for 3 days, so none is answered twice",
    dm_clicks: "Taps on buttons in messages",
    yt_rules: "YouTube auto replies",
    yt_jobs: "Comments they answer",
  },
  "The site and its figures": {
    settings: "Small settings, and encrypted keys of connected apps",
    site_versions: "Published versions of the site's words and look",
    admins: "Team members and what each may open",
    admin_log: "Who changed what",
    admin_state: "Small marks the site keeps for itself",
    events: "The log of everything that happens",
    sheet_queue: "Rows waiting to go to the Google Sheet",
    traffic: "Page visits for each day, page, source and country",
    places: "Visits for each city",
    visitors: "A scrambled mark for each visitor, new every day, only to count them",
    mailboxes: "Mailboxes under Inbox. Their keys are encrypted",
    short_links: "Super links and their clicks",
    rate_limits: "How often something was tried, so nobody can guess or flood",
  },
};

const FOLDERS = [
  ["app/(site)/", "Public pages", "The name in brackets is only for order. It isn't part of the address."],
  ["app/admin/", "Admin pages", ""],
  ["app/api/admin/", "API for the admin panel", "Each one checks who is asking."],
  ["app/api/", "API for visitors, students and other services", ""],
  ["app/", "Other pages and special files", ""],
  ["components/admin/", "Pieces of the admin panel", ""],
  ["components/", "Pieces of the public site", ""],
  ["lib/", "The rules and the work", "Files that start with `import \"server-only\"` can never reach a browser."],
  ["tests/", "Checks", ""],
  ["integrations/", "Google Sheet script", ""],
  ["", "Settings of the project", ""],
];

const code = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], { encoding: "utf8" }).split("\n").filter((f) => /\.(tsx?|mjs|gs)$/.test(f));

/** The first comment of a file, without its stars. Only its first two sentences, if it is long. */
function about(file) {
  const text = /\/\*+([\s\S]*?)\*\//.exec(readFileSync(file, "utf8"))?.[1].replace(/^\s*\*/gm, "").replace(/\s+/g, " ").trim() ?? "";
  const short = text.length > 260 ? (/^(.+?[.!?] .+?[.!?])(?= |$)/.exec(text)?.[1] ?? text) : text;
  return short.replaceAll("|", "\\|").replaceAll("<", "&lt;");
}

/** app/(site)/courses/[slug]/page.tsx answers at /courses/[slug]. */
const address = (file) => (/^app\/.*(page|route)\.tsx?$/.test(file) ? "/" + file.replace(/^app\//, "").replace(/\/?(page|route)\.tsx?$/, "").split("/").filter((part) => part && !/^\(.*\)$/.test(part)).join("/") : "");

const left = new Set(code);
const parts = FOLDERS.map(([start, title, note]) => {
  const files = [...left].filter((f) => f.startsWith(start)).sort();
  files.forEach((f) => left.delete(f));
  const pages = start.startsWith("app/");
  const rows = files.map((f) => `| [${f.slice(start.length)}](../${encodeURI(f).replaceAll("(", "%28").replaceAll(")", "%29").replaceAll("[", "%5B").replaceAll("]", "%5D")}) |${pages ? ` ${address(f) && `\`${address(f)}\``} |` : ""} ${about(f)} |`);
  return `## ${title}\n\n${start ? `In \`${start}\`. ` : ""}${note}\n\n| File |${pages ? " Address |" : ""} What it does |\n| --- |${pages ? " --- |" : ""} --- |\n${rows.join("\n")}\n`;
});

const schema = readFileSync("lib/schema.ts", "utf8"), made = [...schema.matchAll(/create table if not exists (\w+)/g)].map((m) => m[1]);
const told = Object.values(TABLES).flatMap(Object.keys);
const missing = [...code.filter((f) => !about(f)).map((f) => `${f} has no comment that says what it does.`), ...made.filter((t) => !told.includes(t)).map((t) => `The table ${t} isn't described in docs/make-map.mjs.`), ...told.filter((t) => !made.includes(t)).map((t) => `The table ${t} doesn't exist any more.`)];
if (missing.length) { console.error(missing.join("\n")); process.exitCode = 1; }

const tables = Object.entries(TABLES).map(([title, list]) => `### ${title}\n\n| Table | What it holds |\n| --- | --- |\n${Object.entries(list).map(([name, what]) => `| \`${name}\` | ${what} |`).join("\n")}\n`);
writeFileSync("docs/CODE-MAP.md", `# Code map

Every code file and database table, and what it is for. This page is written by \`npm run map\` from the comments in the code, so change the comment and not this page.

**In this page:** ${[...FOLDERS.map(([, title]) => title), "Database tables"].map((t) => `[${t}](#${t.toLowerCase().replaceAll(",", "").replaceAll(" ", "-")})`).join(" · ")}

${parts.join("\n")}
## Database tables

All of them are made by [lib/schema.ts](../lib/schema.ts). To look inside, open Supabase, **Table Editor**. Look, but change things in the admin panel, which also checks them.

${tables.join("\n")}`);
console.log(`docs/CODE-MAP.md: ${code.length} files, ${told.length} tables`);
