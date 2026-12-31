import "server-only";
import { mailReady } from "./mail.ts";
import { paymentsReady } from "./razorpay.ts";

export type Check = { name: string; keys: string; ok: boolean; optional?: boolean; missing: string };

/** What has been set in Vercel, and what stops working without it. Values are never shown. */
export const checks = (): Check[] => [
  { name: "Database", keys: "DATABASE_URL", ok: Boolean(process.env.DATABASE_URL), missing: "On this computer a local database is used. On Vercel, nothing would be saved." },
  { name: "Payments", keys: "RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET", ok: paymentsReady(), missing: "Nothing can be bought." },
  { name: "Payment backup", keys: "RAZORPAY_WEBHOOK_SECRET", ok: Boolean(process.env.RAZORPAY_WEBHOOK_SECRET), missing: "Buyers who close the tab right after paying don't get access, and refunds don't close it." },
  { name: "Email", keys: "RESEND_API_KEY, MAIL_FROM", ok: Boolean(process.env.RESEND_API_KEY && process.env.MAIL_FROM), missing: mailReady() ? "On this computer, sign-in codes are printed in the terminal instead." : "Students can't get sign-in codes." },
  { name: "Private Google Drive files", keys: "GOOGLE_SERVICE_ACCOUNT", ok: Boolean(process.env.GOOGLE_SERVICE_ACCOUNT), optional: true, missing: "Optional. Without it, each file must be shared as “Anyone with the link”." },
];
