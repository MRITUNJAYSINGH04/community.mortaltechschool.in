import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import { Funnel_Display, Inter, JetBrains_Mono, Mrs_Saint_Delafield } from "next/font/google";
import type { ReactNode } from "react";
import { SwayamRebuildEngine } from "@/components/swayam-rebuild";
import { SITE } from "@/lib/site-url";
import "./globals.css";

const display = Funnel_Display({ subsets: ["latin"], variable: "--font-funnel" });
const sans = Inter({ subsets: ["latin"], variable: "--font-inter" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", adjustFontFallback: false });
const signature = Mrs_Saint_Delafield({ subsets: ["latin"], weight: "400", variable: "--font-signature", preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "Mortal Tech School: learn AI, agents and cybersecurity by doing", template: "%s | Mortal Tech School" },
  description: "AI, agents and automation, with a deep track in cybersecurity and OSINT. Practise on real tools in your own lab and finish with a certificate anyone can check.",
  openGraph: { type: "website", siteName: "Mortal Tech School", url: SITE },
};
export const viewport: Viewport = { themeColor: "#050507" };

export default async function RootLayout({ children }: { children: ReactNode }) {
  await connection(); // the security policy needs a fresh code on every page, so none can be built ahead of time
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} ${mono.variable} ${signature.variable}`}>
      <body><SwayamRebuildEngine />{children}</body>
    </html>
  );
}
