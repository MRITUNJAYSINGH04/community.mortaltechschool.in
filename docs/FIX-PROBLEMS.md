# Fix problems

Start here when something breaks.

## First, three quick looks

1. **`/admin`, then Settings.** The list under **Site setup** shows what is missing and what stops working because of it
2. **Vercel, your project, Logs.** Look for red lines at the time it happened. The text says which part failed
3. **Is it them or us?** Look at the status page of [Vercel](https://www.vercel-status.com), [Supabase](https://status.supabase.com) or [Razorpay](https://status.razorpay.com)

```mermaid
flowchart TD
  A["Something is wrong"] --> B{"Does the site open?"}
  B -- No --> C{"Did you put something<br/>live just now?"}
  C -- Yes --> D["Vercel, Deployments,<br/>Instant Rollback"]
  C -- No --> E["Look at Vercel's status page,<br/>then the domain"]
  B -- Yes --> F{"Can people sign in<br/>and save?"}
  F -- No --> G["The database. Open Supabase:<br/>is the project paused?"]
  F -- Yes --> H["One part only.<br/>Find it in the tables below"]
```

## The site or the database

| What you see | Why | What to do |
| --- | --- | --- |
| The whole site is broken after a change | The change has a mistake | Vercel, **Deployments**, last good one, **Instant Rollback**. Then fix it calmly |
| "We can't save anything right now" | The database can't be reached | Open Supabase. If the project is paused, press **Restore**. If not, check `DATABASE_URL` in Vercel |
| Courses show, but **My learning** gives an error | Same as above. Courses come from a saved copy | Same as above |
| A new setting in Vercel does nothing | Settings only count for new deployments | Vercel, **Deployments**, **Redeploy** |
| An admin change doesn't show | It was saved, but not published | Press **Publish**. Then reload the page |
| The build fails in Vercel | A mistake in the code | Open the failed build and read the first red line. Run `npm run build` on your computer to see the same |

## Signing in

| What you see | What to do |
| --- | --- |
| You forgot the admin password | In Vercel, delete `ADMIN_PASSWORD_HASH` and redeploy. `/admin/login` then shows the form that makes a new one. Do this quickly, and check `ADMIN_EMAIL` is still yours |
| "Signed in with Google" but `/admin` is closed | That is normal. The panel has its own sign-in at `/admin/login` |
| A student can't see what they bought | They joined with a password and the email isn't confirmed. They can enter the payment ID under **My learning**, use an emailed code, or you press **Confirm account** under **Learners** |
| Someone was signed out everywhere | They chose a new password. That ends every older sign-in on purpose, so a stranger who was in is out |
| "Too many tries" at `/admin/login` | Somebody is guessing. The browser you normally use still lets you in. On a new one, wait 10 minutes |
| A student's password stopped working after they used Google | It was made before the email was confirmed, so it could have been anyone's. They press **Forgot your password?** once |
| No **Continue with Google** button | Settings, **Google**, switch on **Sign up with Google** |
| Google shows `redirect_uri_mismatch` | In Google Cloud, **Clients**, your client, add `https://www.mortaltechschool.in/auth/connect/youtube` under **Authorised redirect URIs** |
| Codes or receipts don't arrive | Settings, **Email**: is something connected? Then look in spam. The log in the Sheet shows **Email sent** or **Email not sent** |
| You want to sign everybody out | Change `JWT_SECRET` in Vercel and redeploy. **Careful:** social accounts, mailboxes and Google then have to be connected again, because their keys are locked with it |

## Payments

| What you see | What to do |
| --- | --- |
| **Notify me** shows in place of **Enrol** | The product has no lesson or file yet, or the Razorpay keys are missing |
| Someone paid but has no access | Wait a few minutes: the site asks Razorpay by itself. They can also open **My learning** and add the payment ID from their receipt. Still shut? Find the payment in Razorpay. Is it **Captured**? Then **Learners**, **Give someone access** |
| "We could not confirm this payment" | The same. If it happens to everyone, the Razorpay keys in Vercel have stopped working. Make a new secret in Razorpay, put it in Vercel as `RAZORPAY_KEY_SECRET`, and redeploy |
| Vercel's logs say a signature didn't match | Buyers still get their course. Razorpay has more than one secret for your key, and Vercel holds one that payments aren't signed with |
| Razorpay says the webhook fails | Razorpay, **Webhooks**: the address must be `https://www.mortaltechschool.in/api/payments/razorpay/webhook`, and its secret the same as `RAZORPAY_WEBHOOK_SECRET` in Vercel. Razorpay shows each call and the answer |
| "The price was updated" | The price or exchange rate changed while the page was open. The buyer presses pay again |
| Payment in dollars is refused | Ask Razorpay to turn on **International Payments**. Until then the site offers rupees |
| A refund didn't close the course | It closes at once if the webhook has the event `refund.processed`. Without it, the daily job finds the refund. Part refunds don't close a course, on purpose |
| "This payment was refunded" or "didn't go through" | That is Razorpay's own answer for that payment. The buyer can pay again |
| A product can't be changed to or from a bundle | People already have it, and they would lose what they bought. Make a new product |

## Auto DM and social media

| What you see | What to do |
| --- | --- |
| No DM goes out at all | 1. Settings: is the **minute clock** on? 2. Is the automation **Active**? 3. Accounts: is it **Connected**? 4. Was the comment made **after** you switched it on? Older ones are not answered |
| It works for some comments only | The comment has to have your word in it. Your own comments are never answered |
| DMs are slow, about 2 minutes | That is the normal look-up time. For seconds, set up **Auto DM**, **Speed** |
| Only the first DM comes, and no follow-up | The person has to tap the button or write back first. Also check the follow-up times: over 24 hours Instagram refuses |
| A video says "Request processing failed" or "too big for Instagram" | It is 4K or too heavy. Press **Use again**, then **Make it fit Instagram** under the video, and post it |
| **Log in again** on an account | Accounts, connect it once more. It happens after a password change, or after 60 days for LinkedIn |
| "We lost contact just as this was being posted" | Look at the account first. Only press **Try again** if the post isn't there, or it would be there twice |
| YouTube connection ends every 7 days | In Google Cloud, **Audience**, press **Publish app** |
| A YouTube upload is refused | Google's free limit for the day is used up. It starts again at midnight in California |

## Certificates

| What you see | What to do |
| --- | --- |
| "You've marked these lessons as done faster than they can be watched" | The message says when it opens. Want to give it now? **Certificates**, make one for them |

## Google Sheet

| What you see | What to do |
| --- | --- |
| No new rows | Settings, **Google Sheet** shows what is waiting and why. Press **Send everything again** |
| "Google ended the connection" | Connect it again there. Your Sheet and its rows stay |
| It says anyone with the link can open it | In the Sheet, **Share**, set **General access** to **Restricted**. The site refuses to send people's data into an open Sheet |
| Your changes in the Sheet disappeared | It is a copy, and the site writes over its own tabs. Keep your notes in a tab of your own |

## Videos and files

| What you see | What to do |
| --- | --- |
| A YouTube lesson doesn't play | On YouTube, the video must be **Public** or **Unlisted**, with **Allow embedding** on |
| "We couldn't open this file" | The Drive link must be one file, not a folder, and shared as **Anyone with the link** |
| Uploads fail | Settings, **File storage** must be on. A course file can be up to 50 MB on Supabase's free plan. A video for Social posts can be up to 500 MB |
| "There is room for … MB right now" when uploading a video | Videos of posts that are still waiting, failed or saved as drafts fill the free 1 GB. Post or delete some of those, or paste a Google Drive link. Switching on the free [Google Drive API](https://console.cloud.google.com/apis/library/drive.googleapis.com) also helps: big videos are then kept in your own Drive |
| A Google Drive link isn't accepted | In Google Drive press **Share** and choose **Anyone with the link**. It has to be one video or picture, not a folder |

## On your own computer

| What you see | What to do |
| --- | --- |
| `npm run dev` gives a database error | Two programs used the practice database at once. Stop both. If it stays broken, delete the `.data` folder. That only removes practice data |
| `Cannot strip types` or similar when testing | Node is too old. Install 22.18 or newer |
| The page looks old | Stop, delete the `.next` folder, and start again |

## Keep a real backup

The Google Sheet is easy to read, but it is not a full backup: passwords, notes and uploaded files are not in it. Once a month, make one on your computer with Postgres's own tool. Use the **Session pooler** address from Supabase, **Connect**:

```
pg_dump "YOUR-DATABASE-ADDRESS" > backup.sql
```

Keep that file private. It holds people's data.

## Still stuck?

Give an AI tool or a developer these four things: what you did, what you expected, what happened, and the red lines from Vercel's Logs. Point them to [AGENTS.md](../AGENTS.md). **Never send them passwords or keys.**
