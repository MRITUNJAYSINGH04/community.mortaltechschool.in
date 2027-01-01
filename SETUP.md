# Setup guide

The site runs on Vercel. Supabase holds the data, and a private Google Sheet keeps a copy that the site reads from if Supabase is down. All of it can start on free plans.

Do the steps in order and test everything on a preview address before it replaces the live site. You need accounts at Vercel, Supabase, Google, GitHub, Resend and Razorpay. Keep every key in Vercel's settings, never in the code, the Sheet or a chat.

## 1. Create the database (Supabase)

1. Sign up at [supabase.com](https://supabase.com) and create a project for this site only. Pick **Mumbai** or the region closest to your students, and save the database password.
2. Press **Connect** and copy the **Transaction pooler** string (port 6543). Put your password in it. This is `DATABASE_URL`. If the password has symbols such as `@` or `#`, make a new one with only letters and numbers.
   Optional but better: under **Database Settings**, **SSL Configuration**, download the certificate and paste it into `DATABASE_CA`. The site then also checks that it is really talking to Supabase.
3. Open **Project Settings**, **API**. Copy the project URL to `NEXT_PUBLIC_SUPABASE_URL` and the `anon` or publishable key to `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

**Or let Vercel do it.** In your Vercel project, open **Storage**, **Create Database**, **Supabase**. It creates the project and fills in its own settings, and the site reads those, so you can skip the three steps above.

You don't need to create any tables. The first visit creates them, with row-level security on, and adds the starting catalogue: the two finished flagship courses, your 8 products and 4 planned AI courses.

**For uploads**, also set `SUPABASE_SERVICE_ROLE_KEY` (Project Settings, API). The site keeps your product files and pictures in a private Supabase bucket that it makes itself. This key can read and change everything, so it belongs only in Vercel's settings. If Supabase was added from Vercel's Storage page, it is already there. The free plan holds 1 GB, with 50 MB for one file.

Supabase pauses a free project after about a week with no activity. The daily job in `vercel.json` visits the database, which should keep it awake.

## 2. Turn on sign-in

People can join with an email or a phone number and a password, with no code to enter. An account whose email was never checked only opens what was bought from that account or that browser. Older purchases under the same email open with the payment ID, an emailed code, or **Confirm account** under **Learners**.

**Mail from the site.** Receipts and password resets need a way to send mail. The easiest is to connect your Gmail under **Inbox** in `/admin` and let it send for the site. For your own domain, use Resend:

1. Sign up at [resend.com](https://resend.com), choose **Domains**, and add `mortaltechschool.in`.
2. Add the DNS records it shows you wherever you manage your domain. Wait until the domain says **Verified**.
3. Create an API key with permission to send. This is `RESEND_API_KEY`.
4. Set `MAIL_FROM` to `Mortal Tech School <hello@mortaltechschool.in>`.

The free plan sends up to 100 emails a day and 3,000 a month. Each sale and each sign-in code uses one. If you move to a bigger plan, set `MAIL_DAILY_LIMIT` to its daily number. Until then the site stops sending codes at 85 a day, so receipts still go out. Google, GitHub and passwords use none.

**Google.**

1. In [Google Cloud](https://console.cloud.google.com), create a project for this site. Google may ask you to turn on 2-step verification first.
2. Set up the consent screen as **External** with your site name and support email, then publish it.
3. Create an **OAuth client ID** of type **Web application**. Under **Authorised redirect URIs** add the callback address Supabase shows under **Authentication**, **Sign In / Providers**, **Google**. It looks like `https://YOUR-PROJECT.supabase.co/auth/v1/callback`.
4. Paste the client ID and secret into that Supabase page and switch Google on.

**GitHub.** In GitHub, open **Settings**, **Developer settings**, **OAuth Apps**, and make a new app with the same callback address. Paste its ID and secret into Supabase under **GitHub** and switch it on.

**Both.** In Supabase, open **Authentication**, **URL Configuration**. Set the site URL to `https://mortaltechschool.in` and add these redirect URLs:

```
https://mortaltechschool.in/auth/callback
http://localhost:3000/auth/callback
https://YOUR-VERCEL-PROJECT-*.vercel.app/auth/callback
```

Don't use `https://*.vercel.app`. Anyone can put a site there, and it would be allowed to receive your sign-ins.

A button only shows on the site once its provider is on.

## 3. Connect the Google Sheet

1. Open the Sheet, press **Share**, and set **General access** to **Restricted**. It will hold names, emails and orders. The site refuses to send anything while strangers can open it.
2. Signed in as the account that owns the Sheet, go to [script.google.com](https://script.google.com) and make a new project. Don't use the Extensions menu inside the Sheet: everyone who can edit the Sheet could then read the script's secret.
3. Paste in `integrations/google-sheet/Code.gs`. In **Project Settings**, tick **Show "appsscript.json"**, then paste that file in too.
4. In **Project Settings**, **Script Properties**, add `SHEET_ID`. It's the long ID in the middle of the Sheet's address.
5. Choose `setup` at the top and press **Run**. Google asks you to allow it. It creates the six tabs and prints `SHEET_BRIDGE_SECRET` and `SHEET_URL`.
6. Press **Deploy**, **New deployment**, **Web app**. Execute as **Me**, access **Anyone**. Every request is signed, so "Anyone" can reach it but only your site can use it. The address ending in `/exec` is `SHEET_BRIDGE_URL`.
7. Start the minute clock (step 8), or set `CRON_SECRET` to any long random text. Either one runs the daily job.
8. After the site is deployed, open **Settings** in `/admin` and press **Send everything again**.

**How it behaves**

- The database is the original and the Sheet is a copy. Editing a row in the Sheet doesn't change the site.
- Each change is written to the database and to a waiting list in one step, then sent to the Sheet within seconds. If Google doesn't answer, it stays on the list until the next change or the daily job.
- Video and delivery links are sealed in the Sheet. Only the site can read them, using `JWT_SECRET`. If you change `JWT_SECRET`, or add it later, press **Send everything again**.
- If the database is down, visitors still see the catalogue, and students who are signed in can still open their lessons and videos. Buying, progress, notes, downloads and the admin panel wait until it is back.

## 4. Get Razorpay test keys

1. In the Razorpay Dashboard, switch to **Test Mode**.
2. Go to **Account & Settings**, then **API Keys**, and generate a key. These are `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`.

To charge in dollars, euros and other currencies, ask Razorpay to turn on **International Payments** for your account. Until it is on, the site offers the buyer a rupee price instead and asks them to confirm it.

## 5. Deploy a preview on Vercel

Your current site is already on Vercel, so anything pushed to `main` replaces it straight away. Work on a branch until step 9.

1. Push this branch to GitHub. Vercel builds a preview of it if your project is connected to this repository. In the project settings, the framework should say **Next.js**, because the old site was a plain page.
2. Open the project in Vercel. If the repository isn't connected yet, connect it under **Settings**, **Git**.
3. In **Settings**, **Environment Variables**, add the values you have so far. `.env.example` lists every name. Tick **Preview** and **Production**.
4. Deploy the branch and open its preview address.
5. Set `ADMIN_EMAILS` to the Google account you want to run the site with. Only accounts listed there can open `/admin`, and the server checks on every page and every request.
6. Go to `/admin/login`. If you also want a separate password as a way in when Google and email are down, use the form on that page. It makes `ADMIN_EMAIL` and `ADMIN_PASSWORD_HASH`, and `JWT_SECRET` if the site has no secret yet. The password never leaves your browser. Otherwise you can leave `JWT_SECRET` out if you connected Supabase through Vercel: the site makes its own from `SUPABASE_JWT_SECRET`. Changing either one signs everyone out.
7. Redeploy after adding values. Sign in at `/login`, and `/admin` opens.

Use a separate Supabase project for **Preview** if you don't want test orders mixed with real ones.

Vercel's free plan has rules about commercial use. Read its current fair use terms before you sell from it, because you may need the paid plan.

## 6. Add the Razorpay webhook

The webhook gives buyers access even if they close the tab right after paying.

1. In Razorpay, go to **Account & Settings**, then **Webhooks**, and add `https://YOUR-SITE/api/payments/razorpay/webhook`.
2. Make up a long random secret. Enter it there and in Vercel as `RAZORPAY_WEBHOOK_SECRET`.
3. Tick the events `order.paid`, `payment.captured`, `refund.processed` and `payment.dispute.lost`.
4. Redeploy.

Vercel protects preview addresses with a login by default, which also blocks Razorpay. To test the webhook on a preview, turn off **Deployment Protection** for a short time, or test it on the live address in Test Mode.

Test and live mode have separate keys and separate webhooks in Razorpay.

## 7. Check the two flagship courses, then add your lessons

**The flagship courses**

*Complete Ethical Hacking & Black Hat Offensive Security Masterclass* and *Ultimate Cybersecurity & AI Defense Bootcamp* open as soon as the database exists. They use public videos from the Mortal Tech School channel, with written notes for every lesson and a PDF study guide for every module. The site makes each PDF from the notes, so editing a lesson updates its guide.

- **Make sure you own every video, or have permission to teach with it.** Remove any you're unsure about in **Courses**. Its written notes can stay as an article.
- They start free, because YouTube doesn't allow charging people to watch videos hosted there. To sell a course, change its videos to files you host somewhere that allows it, then set a price under **Pricing**.
- The channel has no AI videos yet, so the AI defence module is written lessons and a lab. Paste a video link into any of them when you record one.

**Videos**

1. Upload the video to YouTube and set its visibility to **Unlisted**. Leave **Allow embedding** on. Vimeo, Google Drive and direct `.mp4` links work too. Drive and `.mp4` videos go through your own server, which hides the link but uses up Vercel's free data allowance quickly.
2. In `/admin`, open **Courses**, open the course, choose a lesson and paste the link. The video appears next to it.
3. For many lessons, use **Paste many YouTube links** at the end of a module. Links fill the lessons without a video, in order.
4. A lesson can also be an article, a lab or a resource. Write its text in Markdown and add the link to open. Group lessons with **Add sub-section**.
5. Tick **Free preview** on one or two lessons per course. Anyone can open those without paying, so their video IDs become public.
6. Drag lessons to reorder them, then press **Save**.

**Digital products and downloads**

Press **Create a payment page**. Add a title, cover, description, price and discount, then upload files or paste links, and you get an address and a QR code to share. For more control, edit the product. Under **Files and links**, paste any `https://` link, or a link to a single Google Drive file, not a folder. Links to other sites are only handed to people who have the product, but once it opens they can see and share the address, so protect the tool itself if that matters.

For Drive files, choose one of these:

- **Simple:** share the file as **Anyone with the link**. Students never see the link, but anyone who gets it could open the file.
- **Private (better):** in [Google Cloud](https://console.cloud.google.com), create a project, enable the **Google Drive API**, create a service account and download its JSON key. Put the whole JSON in Vercel as `GOOGLE_SERVICE_ACCOUNT`. Then share your Drive folder with the service account's email address as **Viewer**. The files can stay private.

A course opens as soon as one lesson has content, and buyers are told how many lessons are available. A digital product needs at least one file or link. A paid one that isn't finished can still be sold as a **Pre-order** (switch it under **Pricing**). Everything else shows **Notify me**.

Under **Pricing** you can make something free, set a sale price, or put it on a waitlist. The four AI courses start on a waitlist with outlines written for you as a first draft. Edit or hide them before you go live.

**Certificates**

A certificate is made by itself when a student finishes 75% of a course's lessons. The name comes from their account, or they are asked for it once. Lessons you haven't uploaded yet count towards the total, so remove any you decide not to record. They can correct the name once. Each one has an ID like `MTS-2026-7K4Q-9XWM`, a PDF, a PNG and its own page at `/student-name/course-name`, which the QR code opens. `/verify` finds that page from the ID. The mark is `PASS_PERCENT` in `lib/catalog.ts`.

The signature on it is your name in a handwriting font, not your real signature.

**Your photo and bio**

These appear on every course page. Put a square photo in the `public` folder, for example `public/instructor.jpg`, then set `photo: "/instructor.jpg"` and edit `bio` in `lib/site.ts`.

**Prices and country**

Visitors don't choose a currency. India sees rupees, the US sees dollars, and other countries see their own money if Razorpay supports it, or dollars. You set one price in rupees, and **Prices and coupons** says how many times that price each part of the world pays. A product can also have fixed prices of its own. The country comes from Vercel. If that is missing, the browser asks ipapi.co, then ipwho.is.

**The small notices**

The notices in the corner only show things that really happened in the last 7 days, such as "Someone in Pune joined", plus facts about the catalogue. They never name a student. With no activity yet, visitors only see the facts. Invented buyers would mislead people and are banned as a dark pattern in India, so don't add any.

**The community form**

It is the page at `/community`, and the old community address leads there. People who join are listed in the admin panel under Sheets, where you can sort them by category and download them as a CSV.

## 8. Connect social media, mail and groups

All of this is in `/admin`. Press **Connect** under **Accounts** or **Auto DM**. The first time, it shows the set-up one step at a time, with the exact addresses to copy, and ends at the platform's own login. After that the button goes straight to the login, for as many accounts as you like. The same steps are also under **Settings**, **Connections**. Secrets are encrypted in the database with `JWT_SECRET`, so if you change `JWT_SECRET`, connect everything again.

| What | What you need | Good to know |
| --- | --- | --- |
| Instagram | A free Meta app that belongs to a business portfolio, with your accounts added to it. Each account must be Business or Creator. It uses Meta's “Unified login”, the only one new apps get. | Any number of accounts. Instagram allows a limited number of posts a day for each. Your own accounts don't need Meta's app review. |
| Facebook Pages | The same Meta app, or another one. | Pages only. Facebook doesn't let any tool post to a personal profile. |
| YouTube | A Google Cloud project with YouTube Data API v3. | Publish the Google app under **Audience**. While it is in testing, the connection ends every 7 days. Google's free limit allows 100 uploads and about 200 replies a day. |
| LinkedIn | A LinkedIn app. | Connect again every 60 days. |
| Gmail and other mail | An app password, under **Inbox**. | Your mail stays with the provider. Nothing is copied to the site. |
| Outlook | A Microsoft app. | Microsoft no longer accepts passwords here. |
| Telegram | A bot from @BotFather, made admin of your groups. | Messages go both ways between a channel and its group. |
| WhatsApp | An invite link. | WhatsApp has no official way for a site to write in your groups. |

**The minute clock.** Scheduled posts and auto DMs need something that wakes the site every minute. Press **Start** next to **Minute clock** in **Settings**. It uses Supabase's own scheduler, and runs the daily clean-up too. Until then they go out while the panel is open.

**Auto DM.** It can start when someone comments on a post or reel, sends a DM, replies to a story, comments on a live, or sends you a post. Live comments need Meta's approval of the app. The others work for your own accounts without it. You can ask people to follow, or for their email, before they get the message. Instagram only lets a site see who follows after the person has written back or tapped a button, so those automations send one short question first.

**YouTube.** Under **YouTube** you can upload a video of any size, give it a time to go public, and answer comments. An auto reply answers comments that have your word in them. It is a public reply, because YouTube has no private messages a site could send. To post one short video to Instagram and YouTube together, use **Social posts**, which takes files up to 50 MB.

On Instagram, the site looks for new comments about every two minutes and for new messages about every minute while someone is being answered. To answer within seconds, set up the two values under **Auto DM**, **Speed**. Buttons go through `/go/…` on this site, so taps can be counted.

**Other admins.** Add them in **Settings**, **Team**, and tick what each one may open.

## 9. Test it, then go live

On the preview, with Razorpay in Test Mode:

- [ ] Sign up with Google, GitHub and an emailed code. Each makes a row in `Users_Log`.
- [ ] Make a free course, enrol in it from a second account, and check the Sheet.
- [ ] Buy a course with one of [Razorpay's test cards](https://razorpay.com/docs/payments/payments/test-card-details/). The lesson opens straight away.
- [ ] Open the site in a private window, sign in with the emailed code, and check the course is there.
- [ ] Watch a free preview without signing in.
- [ ] Write a note on a lesson, reload, and check it is still there.
- [ ] Finish 75% of a course, check that the certificate appears, scan its code, and open its PDF and PNG. Add it to LinkedIn.
- [ ] Download a file and a study guide.
- [ ] In `/admin`, under **Learners**, remove that student's access. Their next click is refused.
- [ ] Refund the test payment in Razorpay. Access closes.

Then:

1. Replace the test keys and webhook with the live ones, for **Production** only.
2. Merge the branch and point `mortaltechschool.in` at the Vercel project.
3. Buy the cheapest product yourself with real money, check it, and refund it.
4. Add past buyers under **Learners**, **Give someone access**.

## What the video protection does and doesn't do

Only enrolled students are sent a video, one lesson at a time. Free previews are the exception: anyone can watch them. No video address is in a public page. The player hides YouTube's buttons, blocks right-click, and shows the student's email and order ID over the picture.

It cannot fully protect an Unlisted YouTube video:

- The video has to play in the student's browser, so someone with technical skills can find its ID. Unlisted videos open for anyone who has the link.
- YouTube can't limit an Unlisted video to your website.
- No website can stop screen recording. The watermark only shows who leaked it.
- YouTube's rules don't allow covering its player or charging for access to videos hosted there. It could block the videos or act on your channel.

Keep your original video files, and consider a separate channel for lessons. If this becomes a problem, a paid video host with signed links (Bunny Stream, for example) fixes all of it except screen recording. Only `components/player.tsx` and `app/api/stream/authorize` would need to change.

## Running it on your computer

You need Node.js 22.18 or newer.

```
npm install
npm run dev
```

Without `DATABASE_URL`, it uses a practice database in the `.data` folder. Without a Resend key, sign-in codes are printed in the terminal. Put any keys in `.env.local`, which Git ignores.

`npm test` runs the checks for prices, links, payments, access rules and the Google Sheet. `npm run lint` and `npm run typecheck` check the code. Stop `npm run dev` before running a build, because two programs using the practice database at once can damage it.

## If something goes wrong

| What you see | What to do |
| --- | --- |
| Every course says **Notify me** | Open **Settings** in `/admin` for missing settings, and **Courses** for products with no content. |
| Courses show, but **My learning** gives an error | Check `DATABASE_URL`, and whether Supabase has paused the project. |
| The Sheet isn't updating | Open **Settings** in `/admin`. It shows what is waiting and why. |
| Google sign-in returns to the login page | Check the redirect URLs in Supabase, and that your email is verified with Google or GitHub. |
| Codes don't arrive | Check the domain is verified in Resend, and look at its **Logs**. |
| A buyer paid but has no access | Find the payment in Razorpay. Use **Learners**, **Give someone access**, then check the webhook. |
| "We couldn't open this file" | Check the Drive file's sharing, and that the link is a file and not a folder. |
| You forgot the admin password | Delete `ADMIN_PASSWORD_HASH` in Vercel and redeploy. `/admin/login` shows the setup form again. |
| You want to sign everyone out | Change `JWT_SECRET` and redeploy. |
