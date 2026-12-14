import "./globals.css";
import type { Metadata, Viewport } from "next";
export const metadata: Metadata = { title: "whativedone", description: "Explore a conversational portfolio from your public professional profiles.", robots: { index: false, follow: false } };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", interactiveWidget: "resizes-content" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
