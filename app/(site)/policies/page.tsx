/* /policies: refunds, privacy and terms. */
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getContent } from "@/lib/content";

export const metadata: Metadata = { title: "Refunds, privacy and terms", description: "Our refund policy, what we store about you, and the rules for using our courses." };

async function Mail() {
  const { links: { email } } = await getContent();
  return <a className="link" href={`mailto:${email}`}>{email}</a>;
}

export default function Page() {
  return (
    <main className="wrap max-w-3xl py-12">
      <h1 className="h1">Refunds, privacy and terms</h1>
      <Part id="refunds" title="Refunds">
        <p>Courses, toolkits and bundles are digital and open straight away, so sales are final once you have access.</p>
        <p>We will fix or refund it if you were charged twice, or if you paid and we couldn&apos;t give you access. Email <Mail /> with your payment ID. A refund goes back to the way you paid, and closes access to what was refunded.</p>
        <p>Nothing here takes away rights you have by law where you live.</p>
      </Part>
      <Part id="privacy" title="Privacy">
        <p>We store your email address, what you bought, your payment ID and country, the lessons you mark as done, the notes you write, the days you studied, and the name on your certificate. Anyone who has a certificate&apos;s address can open its page, which shows the name, course, date and number. If you make an account we also store your name, whether you study or work and in what, how you signed in, how often and when you last did. If you use Google or GitHub, they give us your name, email and picture, and nothing else. If you ask for the cheat sheet or a waitlist, we store your email and which one it was. If you join the community, we store your name, email, phone number if you give one, and what you do.</p>
        <p>We keep a log of sign-ins, course pages opened, lessons finished, downloads and purchases. We use it to see what is useful and to spot shared accounts. Small notices on the site may say that someone enrolled, bought a course, finished a lesson or earned a certificate in the last week. They can show a city and never a name. We also count how many visits each page, country and city gets. The place comes from your internet connection, and only the count is kept, without your IP address.</p>
        <p>If you comment on our Instagram posts or write to us there and an automatic message answers you, we store your Instagram name, what you wrote, whether you follow us, taps on our links, and your email if you send it. We use it only to answer you and to send what you asked for.</p>
        <p>We never see or store card numbers or UPI details. Razorpay handles those.</p>
        <p>Your email and order ID appear on lesson videos while you watch, to discourage sharing.</p>
        <p>These companies process data for us: Vercel (hosting), Supabase (database and Google or GitHub sign-in), Razorpay (payments), Resend or Gmail (email), Vimeo (some lesson videos), and Google (lesson videos, downloads, and a private spreadsheet that keeps a copy of accounts, orders and activity). If our host can&apos;t tell which country you&apos;re in, your browser asks ipapi.co or ipwho.is so we can show the right currency.</p>
        <p>We use cookies to keep you signed in and to remember which country you&apos;re in for prices. Your browser also remembers where you stopped in a video. We have no advertising trackers and we don&apos;t sell your data.</p>
        <p>To see, correct or delete your data, or to stop our emails, write to <Mail />. We keep payment records for as long as tax law requires.</p>
      </Part>
      <Part id="terms" title="Terms">
        <p>A purchase is for one person. Don&apos;t share your access, or copy, record or resell lessons and files. We can close an account that does.</p>
        <p>Use what you learn only on systems you own or have written permission to test. You are responsible for what you do with it.</p>
        <p>Certificates show that you completed the share of a course that its page asks for, usually 75%. They are not industry certifications, and we don&apos;t promise a job, income or exam result.</p>
      </Part>
      <Part id="contact" title="Contact"><p>Mortal Tech School, <Mail /></p></Part>
    </main>
  );
}

const Part = ({ id, title, children }: { id: string; title: string; children: ReactNode }) => <section id={id} className="mt-10 border-t border-line pt-6"><h2 className="mb-3 text-2xl">{title}</h2><div className="grid gap-3 text-muted">{children}</div></section>;
