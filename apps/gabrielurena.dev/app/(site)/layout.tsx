import "../globals.css";
import type { Metadata, Viewport } from "next";
import { draftMode } from "next/headers";
import { VisualEditing } from "next-sanity/visual-editing";
import { SanityLive } from "@/sanity/lib/live";
import { socialMetadata } from "@/lib/social-metadata";
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", interactiveWidget: "resizes-content" };
export const metadata: Metadata = { ...socialMetadata("portfolio"), applicationName: "gabrielurena.dev" };
export default async function RootLayout({ children }: LayoutProps<"/">) {
  return <html lang="en"><body>{children}<SanityLive />{(await draftMode()).isEnabled && <VisualEditing />}</body></html>;
}
