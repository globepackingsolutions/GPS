"use strict";
import { Manrope, Fraunces } from "next/font/google";
import "./globals.css";
import { SiteTools } from "@/components/site/tools";
const sans = Manrope({ subsets: ["latin"], variable: "--font-dm-sans" });
const serif = Fraunces({ subsets: ["latin"], variable: "--font-playfair" });
export const metadata = { title: "Globe Packing Solutions | Glass Jars & Bottles", description: "Discover thoughtful glass packaging for food, beverage, personal care and more." };
export const viewport = { themeColor: "#14532d" };
export default function RootLayout({ children }) {
  return <html lang="en" suppressHydrationWarning className="bg-background"><body className={`${sans.variable} ${serif.variable} font-sans antialiased`}>{children}<SiteTools /></body></html>;
}
