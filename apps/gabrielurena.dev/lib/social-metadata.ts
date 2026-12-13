import type { Metadata } from "next";
const origin = "https://gabrielurena.dev";
export function socialMetadata(kind: "portfolio" | "colophon", content?: { description?: string | null; title?: string | null }): Metadata {
  const title = content?.title || (kind === "portfolio" ? "Gabriel Urena | Portfolio" : "Portfolio notes");
  const description = content?.description || "Explore Gabriel Urena’s published portfolio.";
  const url = new URL(kind === "portfolio" ? "/" : "/colophon", origin).href;
  return { metadataBase: new URL(origin), title, description, alternates: { canonical: url },
    openGraph: { type: kind === "colophon" ? "article" : "website", siteName: "gabrielurena.dev", url, title, description } };
}
