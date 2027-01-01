import "server-only";
import { databaseUrl } from "./database-url.ts";
import { mailReady } from "./mail.ts";
import { paymentsReady } from "./razorpay.ts";
import { sheetReady } from "./sheet.ts";
import { storageReady } from "./storage.ts";
import { supabaseReady } from "./supabase.ts";
import { clockRuns } from "./worker.ts";

export type Check = { name: string; keys: string; ok: boolean; optional?: boolean; missing: string };

/** What has been set in Vercel, and what stops working without it. Values are never shown. */
export const checks = async (): Promise<Check[]> => { const [mail, clock] = await Promise.all([mailReady(), clockRuns()]); return [
  { name: "Database", keys: "DATABASE_URL", ok: Boolean(databaseUrl()), missing: "On this computer a local database is used. On Vercel, nothing would be saved." },
  { name: "Payments", keys: "RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET", ok: paymentsReady(), missing: "Nothing can be bought." },
  { name: "Payment backup", keys: "RAZORPAY_WEBHOOK_SECRET", ok: Boolean(process.env.RAZORPAY_WEBHOOK_SECRET), missing: "Buyers who close the tab right after paying don't get access, and refunds don't close it." },
  { name: "File storage", keys: "SUPABASE_SERVICE_ROLE_KEY", ok: storageReady(), missing: "Files and pictures can't be uploaded. Links to Google Drive still work." },
  { name: "Email", keys: "A mailbox that sends for the site, under Inbox (or RESEND_API_KEY, MAIL_FROM)", ok: mail, missing: "Receipts aren't sent, and nobody can reset a password by email." },
  { name: "Google and GitHub sign-in", keys: "NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY", ok: supabaseReady(), missing: "People can still sign in with an email or phone number and a password. A provider's button shows up once you switch it on in Supabase." },
  { name: "Admin sign-in with your own account", keys: "ADMIN_EMAILS", ok: Boolean(process.env.ADMIN_EMAILS), optional: true, missing: "Optional. Until it's set, only the admin password opens this panel." },
  { name: "Google Sheet copy", keys: "SHEET_BRIDGE_URL, SHEET_BRIDGE_SECRET, SHEET_URL", ok: sheetReady() && Boolean(process.env.SHEET_URL), missing: "Nothing is copied to the Sheet, and the site has no backup to read from if the database is down." },
  { name: "Daily job", keys: "The minute clock above (or CRON_SECRET)", ok: clock || Boolean(process.env.CRON_SECRET), missing: "Instagram keys run out after 60 days. A change that couldn't reach the Sheet waits for the next one, and a free database may be paused after a quiet week." },
  { name: "Private Google Drive files", keys: "GOOGLE_SERVICE_ACCOUNT", ok: Boolean(process.env.GOOGLE_SERVICE_ACCOUNT), optional: true, missing: "Optional. Without it, each file must be shared as “Anyone with the link”." },
]; };
