import type { Metadata, Viewport } from "next";
import { Inter, Newsreader } from "next/font/google";
import "./globals.css";
import AppFrame from "@/components/system/AppFrame";
import DemoPanel from "@/components/system/DemoPanel";
import Toaster from "@/components/ui/Toaster";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin"],
  style: ["normal", "italic"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Kairos — Carpools for families",
  description:
    "Discover trusted carpool groups, simplify your weekly schedule, and stay connected from pickup to drop-off.",
};

export const viewport: Viewport = { themeColor: "#F8F7F4", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${newsreader.variable} antialiased`}>
      <body>
        {/* liquid-glass refraction: referenced by .liquid via backdrop-filter:url(#kx-liquid) (Chromium); others fall back to blur */}
        <svg aria-hidden width="0" height="0" style={{ position: "absolute" }}>
          <filter id="kx-liquid" x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency="0.05 0.05" numOctaves="1" seed="1" result="turbulence" />
            <feGaussianBlur in="turbulence" stdDeviation="2" result="blurredNoise" />
            <feDisplacementMap in="SourceGraphic" in2="blurredNoise" scale="70" xChannelSelector="R" yChannelSelector="B" result="displaced" />
            <feGaussianBlur in="displaced" stdDeviation="4" result="finalBlur" />
            <feComposite in="finalBlur" in2="finalBlur" operator="over" />
          </filter>
        </svg>
        <AppFrame dev={<DemoPanel />}>
          {children}
          <Toaster />
        </AppFrame>
      </body>
    </html>
  );
}
