# Mortal Tech School

The website at **[www.mortaltechschool.in](https://www.mortaltechschool.in)**: an online school that sells and teaches courses, and the admin panel that runs it.

![The home page on a computer](docs/images/home.webp)

![Five pages on a phone: home, menu, course, class room and My learning](docs/images/phone.webp)

## What this is

**In simple words.** Visitors see courses, make an account, pay, watch lessons and get a certificate. The owner does everything else from one private panel at `/admin`: add courses, take payments, see earnings, answer mail, post to social media, and send automatic Instagram messages. Nobody has to touch the code for daily work.

**In computer words.** One [Next.js](https://nextjs.org) 16 app (App Router, React 19, TypeScript, Tailwind CSS 4) hosted on Vercel. Data is in Postgres on Supabase. Razorpay takes payments. A scheduler inside the database wakes the site every minute for work that has to happen later. There is no second server and no separate backend: pages and API live in this one project.

## Where to read what

| You want to | Open |
| --- | --- |
| Understand how it all works, with diagrams | [docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md) |
| Use the admin panel, page by page, with pictures | [docs/ADMIN-GUIDE.md](docs/ADMIN-GUIDE.md) |
| Fix something that broke | [docs/FIX-PROBLEMS.md](docs/FIX-PROBLEMS.md) |
| Change the code or add a feature | [docs/ADD-SOMETHING-NEW.md](docs/ADD-SOMETHING-NEW.md) |
| Find which file does what, and every database table | [docs/CODE-MAP.md](docs/CODE-MAP.md) |
| Set the whole site up from nothing | [SETUP.md](SETUP.md) |
| Work on it with an AI tool | [AGENTS.md](AGENTS.md) (most tools read it by themselves) |

## The big picture

```mermaid
flowchart LR
  V["Visitors and students"] --> S
  O["Owner and team"] --> S
  subgraph Vercel
    S["The website and admin panel<br/>Next.js, this repository"]
  end
  S <--> D[("Database<br/>Supabase Postgres")]
  S <--> F[("Uploaded files<br/>Supabase Storage")]
  D -- "Minute clock: wake up, work is waiting" --> S
  S <--> R["Razorpay<br/>payments"]
  S --> G["Google<br/>Sheet copy, Gmail, sign-in"]
  S <--> I["Instagram, Facebook,<br/>YouTube, LinkedIn"]
  S <--> T["Telegram groups"]
  S --> Y["Videos: YouTube, Vimeo,<br/>Google Drive, MP4"]
```

**Your laptop does not need to be on.** Everything above runs on servers at Vercel, Supabase and the other services.

## What it can do

**For students**

- Courses with videos, articles, labs, files, notes and a PDF study guide for each module
- Free previews, progress, a study streak, and resume where you left off
- A certificate made by itself at the pass mark, with a QR code, PDF, picture and its own page
- Join with Google, or with an email or phone number and a password
- Prices in the visitor's own money, coupons, and pre-orders
- Community groups with chat, reviews, and a free cheat sheet
- Made for phones, tablets and computers

| Choosing a course | A course page |
| --- | --- |
| ![List of courses](docs/images/courses.webp) | ![A course page](docs/images/course-page.webp) |
| **The class room** | **My learning** |
| ![The class room](docs/images/class-room.webp) | ![My learning](docs/images/my-learning.webp) |

**For the owner**

- **Sell:** courses, digital products, bundles, payment links for anything, prices for each part of the world, coupons, and a price for one person
- **See:** sign-ups, buyers, revenue for any period, unfinished payments, refunds, settlements, visitors by country and city
- **People:** learners, free access, certificates, reviews, communities, an email inbox, tables that download as CSV
- **Grow:** posts to many accounts, Instagram auto DMs with follow-ups, YouTube uploads and auto replies, a link-in-bio page, short links with click counts
- **Site:** change words, colours, pictures and sections without code, with a preview and older versions
- **Safety:** team members who only see what you allow, a log of every change, and a live copy of everything in a Google Sheet

Every one of these is explained in the [admin guide](docs/ADMIN-GUIDE.md).

![The admin dashboard with sample data](docs/images/admin-dashboard.webp)

*All pictures here were taken on a practice copy with invented people and sales.*

## Run it on your computer

You need [Node.js](https://nodejs.org) 22.18 or newer and Git.

```
git clone https://github.com/MRITUNJAYSINGH04/community.mortaltechschool.in.git
cd community.mortaltechschool.in
npm install
npm run dev
```

Open `http://localhost:3000`. With no settings it makes its own practice database in the `.data` folder, so nothing you do there touches the real site. Emails are printed in the terminal instead of sent. To open the admin panel, go to `/admin/login`, and the page shows what to put in a file called `.env.local`.

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the site for working on it |
| `npm test` | Runs the checks for prices, payments, access, auto DMs, the Sheet and more |
| `npm run typecheck` | Finds mistakes in how the code fits together |
| `npm run lint` | Finds bad habits in the code |
| `npm run build` | Builds the real version. Stop `npm run dev` first |
| `npm run map` | Writes [docs/CODE-MAP.md](docs/CODE-MAP.md) again from the comments in the code |

## How a change goes live

```mermaid
flowchart LR
  A["Change the code<br/>on a branch"] --> B["Run the checks"] --> C["Push to GitHub"] --> D["Vercel builds a<br/>preview to look at"] --> E["Merge into main"] --> F["Vercel puts it live<br/>in a few minutes"]
```

**Anything that reaches `main` goes live.** If a change was a mistake, open the project in Vercel, go to **Deployments**, find the last good one and choose **Instant Rollback**.

Changes made in the admin panel (courses, prices, words, colours) are saved in the database, not in the code. They show at once and need no deploy.

## The folders

```
app/           Every page and API address. The folder name is the web address.
  (site)/      Public pages: home, courses, login, My learning, certificates
  admin/       The admin panel
  learn/       The class room
  api/         What the browser and other services call
components/    The pieces pages are made of. components/admin is for the panel
lib/           The rules and the work: database, prices, payments, auto DMs, Sheet
data/          The lessons a brand new database starts with
integrations/  The older Google Sheet script
tests/         Automatic checks
docs/          This guide
```

Every code file starts with a comment that says what it is for.

## Secrets

Keys and passwords are **never** in this repository, because anyone can read it. They are in Vercel under **Settings**, **Environment Variables**, or encrypted in the database. [`.env.example`](.env.example) lists every name with an explanation and no values. If a secret ever gets into a commit, deleting it is not enough: make a new one at the service it belongs to.

## Questions

Write to [mortaltechschool@gmail.com](mailto:mortaltechschool@gmail.com).
