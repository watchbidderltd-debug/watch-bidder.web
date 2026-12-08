import type { Metadata } from "next";
import { Montserrat } from "next/font/google";
import { themeInitScript } from "@/components/marketing/theme";
import "./globals.css";

const montserrat = Montserrat({
  variable: "--font-montserrat",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  // Link previews (opengraph-image) need absolute URLs. The public site
  // address — the landing has no env var for its own URL.
  metadataBase: new URL("https://www.watch-bidder.com"),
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
      <body className="min-h-full flex flex-col overflow-x-clip">
        {/* Blocking, runs before paint — applies the stored theme choice on
            every route in this app (landing pages + the funnel), so it
            never resets crossing between them. */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        {children}
      </body>
    </html>
  );
}
