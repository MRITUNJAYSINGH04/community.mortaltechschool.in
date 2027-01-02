/* Short links, such as /451. Counts the click and sends the visitor on. */
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { clientIp } from "@/lib/http";
import { openShortLink } from "@/lib/short-links";

export const metadata: Metadata = { robots: { index: false } };

/** mortaltechschool.in/451: a short link made in the admin panel. It goes straight to the long one. */
export default async function Page({ params }: { params: Promise<{ name: string }> }) {
  const sent = await headers(), url = await openShortLink((await params).name, sent.get("user-agent") ?? "", clientIp({ headers: sent }));
  return url ? redirect(url) : notFound();
}
