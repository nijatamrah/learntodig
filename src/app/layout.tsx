import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Navbar from "./components/Navbar";
import GlossaryWrapper from "./components/GlossaryWrapper";
import ActivityTracker from "@/components/tracker/ActivityTracker";
import Footer from "./components/Footer";
import VisitPing from "./components/VisitPing";
import FeedbackButton from "./components/FeedbackButton";
import Script from "next/script";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "LearntoDig",
    template: "%s | LearntoDig",
  },
  description: "Neft-qaz sahəsi üçün interaktiv öyrənmə platformu",
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
    shortcut: "/favicon.ico",
  },
  manifest: "/manifest.json",
  metadataBase: new URL("https://learntodig.org"),
  openGraph: {
    type: "website",
    url: "https://learntodig.org",
    siteName: "LearntoDig",
    title: "LearntoDig",
    description: "Neft-qaz sahəsi üçün interaktiv öyrənmə platformu",
    locale: "az_AZ",
  },
  twitter: {
    card: "summary_large_image",
    title: "LearntoDig",
    description: "Neft-qaz sahəsi üçün interaktiv öyrənmə platformu",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="az">
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className={`${inter.variable} antialiased bg-[#0A0F1E]`}>
        <Navbar />
        <GlossaryWrapper />
        <ActivityTracker />
        <VisitPing />
        <FeedbackButton />
        <NavContent>{children}</NavContent>
        <Footer />
        {/* Vercel Web Analytics (kuki istifadə etmir). Vercel panelində Analytics > Enable edilməlidir. */}
        {process.env.NODE_ENV === "production" && (
          <Script src="/_vercel/insights/script.js" strategy="afterInteractive" defer />
        )}
      </body>
    </html>
  );
}

function NavContent({ children }: { children: React.ReactNode }) {
  return <div className="pt-16">{children}</div>;
}