# Setup guide

The site runs on Vercel with a free Postgres database. There is no server to look after. Do the steps in order and test everything on a preview address before it replaces the live site.

You need accounts at Vercel, Neon, Resend, Razorpay and Google. Keep every key in Vercel's settings, never in the code or in a chat.

## 1. Create the database (Neon)

Neon keeps your courses, orders and students. It is separate from the website, so nothing is lost when you deploy.

1. Sign up at [neon.com](https://neon.com) and create a project. Pick the region closest to your students, for example Singapore or Mumbai.
2. Open **Connect**, keep **Connection pooling** on, and copy the connection string. It starts with `postgresql://`.
3. This is your `DATABASE_URL`.

You don't need to create any tables. The first visit creates them and adds your existing 8 products.

Supabase works the same way with its connection string, but its free projects pause after a week without activity.

## 2. Set up email (Resend)

Students sign in with a 6-digit code sent by email, so this has to work before you sell.

1. Sign up at [resend.com](https://resend.com), choose **Domains**, and add `mortaltechschool.in`.
2. Add the DNS records it shows you wherever you manage your domain. Wait until the domain says **Verified**.
3. Create an API key with permission to send. This is `RESEND_API_KEY`.
4. Set `MAIL_FROM` to `Mortal Tech School <hello@mortaltechschool.in>`.

The free plan sends up to 100 emails a day and 3,000 a month. Each sale and each sign-in uses one.

## 3. Get Razorpay test keys

1. In the Razorpay Dashboard, switch to **Test Mode**.
2. Go to **Account & Settings**, then **API Keys**, and generate a key. These are `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`.

To charge in dollars, euros and other currencies, ask Razorpay to turn on **International Payments** for your account. Until it is on, the site offers the buyer a rupee price instead and asks them to confirm it.

## 4. Deploy a preview on Vercel

Your current site is already on Vercel, so anything pushed to `main` replaces it straight away. Work on a branch until step 7.

1. Push the `redesign/nextjs-platform` branch to GitHub. Vercel builds a preview of it if your project is connected to this repository.
2. Open the project in Vercel. If the repository isn't connected yet, connect it under **Settings**, **Git**.
3. In **Settings**, **Environment Variables**, add the values you have so far. `.env.example` lists every name. Tick **Preview** and **Production**.
4. Deploy the branch and open its preview address.
5. Go to `/admin/login`. Because no admin exists yet, it shows a form. Enter your email and a long password, and it gives you `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH` and `JWT_SECRET`. The password never leaves your browser.
6. Add those three to Vercel and redeploy. Now `/admin/login` is a normal sign-in page.

Use a separate Neon branch or project for **Preview** if you don't want test orders mixed with real ones.

Vercel's free plan has rules about commercial use. Read its current fair use terms before you sell from it, because you may need the paid plan.

## 5. Add the Razorpay webhook

The webhook gives buyers access even if they close the tab right after paying.

1. In Razorpay, go to **Account & Settings**, then **Webhooks**, and add `https://YOUR-SITE/api/razorpay/webhook`.
2. Make up a long random secret. Enter it there and in Vercel as `RAZORPAY_WEBHOOK_SECRET`.
3. Tick the events `order.paid`, `payment.captured` and `refund.processed`.
4. Redeploy.

Vercel protects preview addresses with a login by default, which also blocks Razorpay. To test the webhook on a preview, turn off **Deployment Protection** for a short time, or test it on the live address in Test Mode.

Test and live mode have separate keys and separate webhooks in Razorpay.

## 6. Add your lessons

**Videos**

1. Upload the video to YouTube and set its visibility to **Unlisted**. Leave **Allow embedding** on.
2. In `/admin`, open the course, choose a lesson and paste the link. Any YouTube link works. The video appears next to it, and its length is read from YouTube.
3. For many lessons, use **Paste many YouTube links** at the end of a module. Links fill the lessons without a video, in order.
4. Add a description if you want one. Students see it under the video.
5. Tick **Free preview** on one or two lessons per course. Anyone can watch those without paying, so their video IDs become public.
6. Drag lessons to reorder them, then press **Save**.

**Downloads**

Paste a link to a single Google Drive file, not a folder. Put several files into one ZIP. Then choose one of these:

- **Simple:** share the file as **Anyone with the link**. Students never see the link, but anyone who gets it could open the file.
- **Private (better):** in [Google Cloud](https://console.cloud.google.com), create a project, enable the **Google Drive API**, create a service account and download its JSON key. Put the whole JSON in Vercel as `GOOGLE_SERVICE_ACCOUNT`. Then share your Drive folder with the service account's email address as **Viewer**. The files can stay private.

A course can be bought as soon as one lesson has a video, and buyers are told how many lessons are available. A toolkit needs at least one file. Everything else shows **Notify me**.

Students can claim a certificate once they have finished every lesson, including ones you haven't uploaded yet. If you decide not to record a lesson, remove it from the course.

**Your photo and bio**

These appear on every course page. Put a square photo in the `public` folder, for example `public/instructor.jpg`, then set `photo: "/instructor.jpg"` and edit `bio` in `lib/site.ts`.

## 7. Test it, then go live

On the preview, with Razorpay in Test Mode:

- [ ] Buy a course with one of [Razorpay's test cards](https://razorpay.com/docs/payments/payments/test-card-details/). The lesson opens straight away.
- [ ] Open the site in a private window, sign in with the emailed code, and check the course is there.
- [ ] Watch a free preview without signing in.
- [ ] Write a note on a lesson, reload, and check it is still there.
- [ ] Download a file.
- [ ] In `/admin`, under **Students**, remove that student's access. Their next click is refused.
- [ ] Refund the test payment in Razorpay. Access closes.

Then:

1. Replace the test keys and webhook with the live ones, for **Production** only.
2. Merge the branch and point `mortaltechschool.in` at the Vercel project.
3. Buy the cheapest product yourself with real money, check it, and refund it.
4. Add past buyers under **Students**, **Give someone access**.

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

`npm test` runs the checks for prices, links, payments and access rules.

## If something goes wrong

| What you see | What to do |
| --- | --- |
| Every course says **Notify me** | Open **Settings check** in `/admin` for missing settings, and **Products** for products with no content. |
| Courses show, but **My learning** gives an error | Check `DATABASE_URL`. The site shows the starting catalogue when it can't reach the database. |
| Codes don't arrive | Check the domain is verified in Resend, and look at its **Logs**. |
| A buyer paid but has no access | Find the payment in Razorpay. Use **Students**, **Give someone access**, then check the webhook. |
| "We couldn't open this file" | Check the Drive file's sharing, and that the link is a file and not a folder. |
| You forgot the admin password | Delete `ADMIN_PASSWORD_HASH` in Vercel and redeploy. `/admin/login` shows the setup form again. |
| You want to sign everyone out | Change `JWT_SECRET` and redeploy. |
