import "server-only";
import { hasSender, siteSender } from "./mailbox.ts";
import { isPhoneEmail } from "./phone.ts";

export const SUPPORT = "mortaltechschool@gmail.com";
const resend = () => Boolean(process.env.RESEND_API_KEY && process.env.MAIL_FROM);
/** Mail goes out through Resend, or through a mailbox the admin connected under Inbox. */
export const mailReady = async () => resend() || !process.env.VERCEL || (await hasSender().catch(() => false));

/** Sends plain text. On your own computer with nothing set up, it prints the message instead. */
export async function sendMail(to: string, subject: string, text: string): Promise<boolean> {
  if (isPhoneEmail(to)) return false; // joined with a phone number, so there is no address
  if (!resend()) {
    const sender = await siteSender().catch(() => null);
    if (sender) return sender(to, subject, text).then(() => true, (error: Error) => { console.error("The connected mailbox couldn't send:", error.message); return false; });
    if (!process.env.VERCEL) console.log(`\n[mail not sent: no RESEND_API_KEY] to ${to}\n${subject}\n${text}\n`);
    return !process.env.VERCEL;
  }
  try {
    const reply = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.MAIL_FROM, to: [to], reply_to: SUPPORT, subject, text }),
      signal: AbortSignal.timeout(8000),
    });
    if (!reply.ok) console.error("Resend refused an email:", reply.status, (await reply.text()).slice(0, 300));
    return reply.ok;
  } catch (error) {
    console.error("Could not reach Resend:", (error as Error).message);
    return false;
  }
}
