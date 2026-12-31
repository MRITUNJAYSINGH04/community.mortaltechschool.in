import "server-only";

export const SUPPORT = "mortaltechschool@gmail.com";
export const mailReady = () => Boolean(process.env.RESEND_API_KEY && process.env.MAIL_FROM) || !process.env.VERCEL;

/** Sends plain text through Resend. On your own computer without a key, it prints the message instead. */
export async function sendMail(to: string, subject: string, text: string): Promise<boolean> {
  if (!process.env.RESEND_API_KEY || !process.env.MAIL_FROM) {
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
