/* The outermost frame of every page: fonts, the site's colours, and the small cursors that build the page. */
import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import { Funnel_Display, Inter, JetBrains_Mono, Mrs_Saint_Delafield } from "next/font/google";
import type { ReactNode } from "react";
import { BuildEngine } from "@/components/build-engine";
import { getContent } from "@/lib/content";
import { themeCss } from "@/lib/site-content";
import { SITE } from "@/lib/site-url";
import "./globals.css";

const display = Funnel_Display({ subsets: ["latin"], variable: "--font-funnel" });
const sans = Inter({ subsets: ["latin"], variable: "--font-inter" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", adjustFontFallback: false, preload: false });
const signature = Mrs_Saint_Delafield({ subsets: ["latin"], weight: "400", variable: "--font-signature", preload: false });

export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await getContent();
  return {
    metadataBase: new URL(SITE),
    title: { default: seo.title, template: "%s | Mortal Tech School" },
    description: seo.text,
    openGraph: { type: "website", siteName: "Mortal Tech School", url: SITE },
  };
}
export const viewport: Viewport = { themeColor: "#050507" };

export default async function RootLayout({ children }: { children: ReactNode }) {
  await connection(); // the security policy needs a fresh code on every page, so none can be built ahead of time
  const { look, motion } = await getContent(), theme = themeCss(look);
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} ${mono.variable} ${signature.variable}`}>
      <body>{theme && <style dangerouslySetInnerHTML={{ __html: theme }} />}{children}<BuildEngine cursors={motion.cursors} speed={motion.speed} count={motion.count} /></body>
    </html>
  );
}
