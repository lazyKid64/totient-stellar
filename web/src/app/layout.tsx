import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import PromptAlertHost from "@/components/PromptAlertHost";
import WalletWindowHost from "@/components/WalletWindowHost";
import "./globals.css";
import "./theme.css";

// Served from our own site: next/font downloads them once at build time.
const sans = Geist({ subsets: ["latin"], variable: "--font-geist" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });

// Vercel sets this to the site's own domain.
const SITE = `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "localhost:3000"}`;

export const metadata: Metadata = {
  title: "Totient: Google sign-in verified on Stellar",
  description: "Sign in to Stellar contracts with Google. The RS256 token is verified inside the contract: no wallet, no seed phrase.",
  metadataBase: new URL(SITE),
  openGraph: {
    title: "Totient: Google sign-in verified on Stellar",
    description: "No wallet. No seed phrase. Google's signature checked directly inside a Stellar contract.",
    url: "/",
    siteName: "Totient",
    images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "Totient: login, proven on chain" }],
  },
  twitter: { card: "summary_large_image", images: ["/og.jpg"] },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body>
        {children}
        <PromptAlertHost />
        <WalletWindowHost />
      </body>
    </html>
  );
}
