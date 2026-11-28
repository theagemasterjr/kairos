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
        <AppFrame dev={<DemoPanel />}>
          {children}
          <Toaster />
        </AppFrame>
      </body>
    </html>
  );
}
