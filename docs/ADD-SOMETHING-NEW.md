# Add something new

**First ask: does it need code?** Courses, products, prices, words, pictures, colours, menus, questions, automations and links are all changed in the [admin panel](ADMIN-GUIDE.md). Only new *kinds* of things need this page.

## The way to work

```
git switch main
git pull
git switch -c my-change
npm run dev
```

Change, look at it, then check everything:

```
npm run typecheck
npm run lint
npm test
npm run map
npm run build
```

Then push the branch. Vercel makes a preview of it. Merge into `main` when it looks right, and it goes live by itself.

## The rules of this code

1. **The server decides.** Prices, access and payments are never trusted from the browser
2. **Every admin page** starts with `await adminPage("section")`, and **every admin API** with `await requireAdmin("section")`
3. **Every API** uses `answer(request, ...)` and checks what comes in with `read(request, Shape)`
4. **A message people see** is a `new Problem(status, "Plain words")`. Any other error is logged and hidden
5. **Only official APIs** of Instagram, YouTube and the others. Never ask for somebody's social media password
6. **Nothing invented:** no made-up reviews, buyers or counters
7. **Each file** starts with a comment that says what it does
8. **No secrets in the code.** This repository is public

## Recipes

### A new public page

Make `app/(site)/about/page.tsx`. The folder's name is its address, `/about`.

```tsx
/* /about: who we are. */
import type { Metadata } from "next";

export const metadata: Metadata = { title: "About" };

export default function Page() {
  return <main className="wrap max-w-3xl py-20"><h1 className="h1">About us</h1></main>;
}
```

Add it to `app/sitemap.ts`. Add `about` to the reserved words in `lib/certificate-path.ts`, so no certificate or short link takes the address. Put it in the menu under **Appearance**.

### A new admin page

1. Make `app/admin/(panel)/partners/page.tsx`, starting with `await adminPage("sales")`. The names are in `lib/sections.ts`
2. Add one line to `GROUPS` in `components/admin/nav.tsx`

### A new API address

Make `app/api/partners/route.ts`:

```ts
/* Saves a partner's details. */
import { z } from "zod";
import { allow } from "@/lib/db";
import { answer, clientIp, email, Problem, read } from "@/lib/http";

const Body = z.object({ name: z.string().trim().min(2, "Enter your name.").max(80), email });

export const POST = (request: Request) =>
  answer(request, async () => {
    const body = await read(request, Body);
    if (!(await allow(`partner:${clientIp(request)}`, 10, 60))) throw new Problem(429, "Too many tries. Wait a while.");
    // save it here
    return Response.json({ ok: true });
  });
```

In the browser, call it with `send` from `lib/send.ts`.

### A new table or column

Add it near the end of `SCHEMA` in `lib/schema.ts`, above `${QUEUE}`:

```sql
create table if not exists partners (id uuid primary key default gen_random_uuid(), name text not null, created_at timestamptz not null default now());
alter table products add column if not exists colour text not null default '';
```

- It must be safe to run many times, so always `if not exists`
- Keep each statement you add on **one line**, ending in `;`
- Add a new table's name to `TABLES` in the same file, which locks it from the outside
- Add a line about it in `docs/make-map.mjs`
- The live database changes by itself the first time a query needs the new part
- Never delete or rename a column that the live site still reads

### A new thing in the log and the Sheet

1. Add its name and words to `lib/event-words.ts`
2. Call `await record("YOUR_EVENT", { email, title })` from `lib/events.ts` where it happens

It then shows on the dashboard and in the `Site_Log` tab.

### A new column in the Google Sheet

Find the tab in `lib/sheet.ts` and add a heading with its SQL to `columns`. Then press **Send everything again** in Settings.

### New words or a picture the owner can change

1. Add the field and its first value in `lib/site-content.ts`
2. Allow it in `lib/site-input.ts`
3. Add a box for it in `components/admin/appearance.tsx`
4. Use it on the page, from `getContent()`

### A new social platform

1. Add it to `PLATFORMS` in `lib/social.ts`, and to the allowed list on `social_accounts` in `lib/schema.ts`
2. Its developer app goes in `lib/apps.ts`, and the steps to make one in `lib/app-steps.ts`
3. Signing in, posting and followers go in `lib/social-api.ts`. Use the platform's official API
4. What a post may hold goes in `lib/social-rules.ts`

### Another kind of auto DM

The places it can start are `TRIGGERS` in `lib/dm-text.ts`, and the check on `dm_rules.trigger` in `lib/schema.ts`. Messages come in at `app/api/social/webhook/route.ts`. What to send next is decided in `decide` in `lib/auto-dm.ts`. Add a test to `tests/follow-ups.test.ts`.

### Another kind of video

`lib/links.ts` understands the pasted link, `app/api/stream/authorize/route.ts` decides what the browser gets, and `lib/media-player.ts` plays it. Allow its address in the policy in `proxy.ts`.

### Something that runs later, or every day

Later: save a row with a time, take it in `runDue` in `lib/worker.ts`, and add its check to the clock's SQL in `startClock`. Every day: add it to `daily`. Afterwards press **Start** on the minute clock again, or wait for the night, when the clock renews itself.

## Style

- Words on the site are short, plain English
- Colours come from `@theme` in `app/globals.css`, such as `text-muted` and `bg-surface`. Don't write colour codes in pages
- Buttons are `btn`, `btn btn-main` and `btn btn-small`. Boxes are `panel`. Width is `wrap`
- Look at every change at 360, 768 and 1280 pixels wide. Nothing should scroll sideways, and things to tap should be 44 pixels high

## The checks

| File | What it makes sure of |
| --- | --- |
| `tests/store.test.ts` | Orders, access, refunds and certificates on a real practice database |
| `tests/settle.test.ts` | A real payment always opens its course, and a made-up one never does |
| `tests/pricing.test.ts` | Every country sees the right price |
| `tests/session.test.ts` | Logins and signatures can't be faked |
| `tests/follow-ups.test.ts`, `tests/dm-text.test.ts` | Auto DMs |
| `tests/sheet.test.ts`, `tests/site-log.test.ts` | The Sheet and the log |
| The others | Links, progress, colours, tools, uploads, settings |

When you fix a mistake, add a check that would have caught it.
