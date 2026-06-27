import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "clevvr.io — AI Visibility Intelligence",
    template: "%s | clevvr.io",
  },
  description:
    "Track how your brand performs in AI search. Monitor mentions across ChatGPT, Claude, Gemini, and Perplexity. Understand what AI says about you and how to improve it.",
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL ?? "https://clevvr.io"
  ),
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://clevvr.io",
    siteName: "clevvr.io",
    title: "clevvr.io — AI Visibility Intelligence",
    description:
      "Track how your brand performs in AI search. Monitor mentions across ChatGPT, Claude, Gemini, and Perplexity.",
  },
  twitter: {
    card: "summary_large_image",
    title: "clevvr.io — AI Visibility Intelligence",
    description:
      "Track how your brand performs in AI search.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full">
      <body className="h-full antialiased">{children}</body>
    </html>
  );
}
