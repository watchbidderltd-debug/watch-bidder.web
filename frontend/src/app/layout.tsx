import type { Metadata } from "next";
import { Montserrat } from "next/font/google";
import "./globals.css";

const montserrat = Montserrat({
  variable: "--font-montserrat",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  // Link previews (opengraph-image) need absolute URLs.
  metadataBase: process.env.NEXT_PUBLIC_APP_URL
    ? new URL(process.env.NEXT_PUBLIC_APP_URL)
    : undefined,
  title: "Watch Bidder — Luxury Watch Marketplace",
  description: "The world's most exclusive watch auction platform",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${montserrat.variable} h-full antialiased`}>
      {/* overflow-x-clip is a seatbelt, not a fix: nothing else in the app stops
          one oversized box from scrolling the whole document sideways on a
          phone. <html> has no overflow of its own, so this value propagates to
          the viewport and kills the sideways scroll.
          `clip` rather than `hidden` because clip cannot be scrolled at all,
          not even programmatically, whereas hidden leaves a scrollable area
          that script and focus-into-view can still shift. Verified in Chrome
          that both block the scroll and that neither breaks `position: sticky`
          here — the listing pages' `lg:sticky` column keeps working.
          Note it only catches overflow from NESTED content. An over-wide
          element that is itself a direct child of <body> still scrolls; every
          real page is nested inside its role wrapper, so that case does not
          arise, but do not read this as a blanket guarantee. */}
      <body className="min-h-full flex flex-col overflow-x-clip">{children}</body>
    </html>
  );
}
