import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { SITE } from "@/lib/site";
import "./globals.css";

const display = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta" });
const sans = Inter({ subsets: ["latin"], variable: "--font-inter" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", adjustFontFallback: false });

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "Mortal Tech School: cybersecurity skills you can prove", template: "%s | Mortal Tech School" },
  description: "Practitioner-led courses in ethical hacking, OSINT and Android security. Practise in your own lab and finish with a certificate anyone can check.",
  openGraph: { type: "website", siteName: "Mortal Tech School", url: SITE },
};
export const viewport: Viewport = { themeColor: "#06080c" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
