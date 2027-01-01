# Mortal Tech School: read this first

You are working on a live online school that takes real payments. Real people are using it now. These notes are for AI tools and for developers.

## Find your way

1. [README.md](README.md): what this is, and how a change goes live
2. [docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md): every flow with a diagram and the files behind it
3. [docs/CODE-MAP.md](docs/CODE-MAP.md): every file, web address and database table
4. [docs/ADD-SOMETHING-NEW.md](docs/ADD-SOMETHING-NEW.md): recipes for common changes
5. [docs/FIX-PROBLEMS.md](docs/FIX-PROBLEMS.md): when something broke

Every code file also starts with a comment that says what it is for.

## The owner

- Is not a programmer. Explain things in short, plain words, and say what to press
- Runs everything from `/admin`. If something will change often, make it editable there, not in the code

## Never

- Push to `main` without running the checks. **`main` goes live by itself**
- Put a key, password, personal email or Google Sheet address in a file, commit, picture or this guide. **This repository is public**
- Ask for, or type in, the owner's passwords or keys. The owner adds them in Vercel or on the other service's own page
- Invent reviews, buyers, numbers or activity
- Use anything but the official APIs of Instagram, YouTube, Facebook and LinkedIn
- Stop or change a running auto DM, payment setting or scheduled post unless asked
- Delete or rename a database column that the live site still reads

## Always

- Decide prices, access and payments on the server
- Start each admin page with `adminPage(...)` and each admin API with `requireAdmin(...)`
- Wrap each API in `answer(...)` and check what comes in with `read(...)`
- Keep each statement you add to `lib/schema.ts` on one line, and safe to run again
- Look at changes at 360, 768 and 1280 pixels wide
- Keep the home page's cursor animation (`components/build-engine.tsx`) as it is, unless asked
- Start a new file with a comment that says what it does, then run `npm run map`
- Update the guide when you change how something works. Pictures come from a practice copy with invented data, never from the live site

## Checks before you push

```
npm run typecheck
npm run lint
npm test
npm run map
npm run build
```

Node 22.18 or newer. Without `DATABASE_URL`, everything runs on a practice database on your computer, so you can't harm the live one. `NEXT_PUBLIC_*` names can be seen by everyone: never put a secret in one.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
