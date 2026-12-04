import type { Metadata } from "next";
import social from "@/assets/brand/social-cards.json";

export function socialMetadata(kind: keyof typeof social.cards, content?: { title?: string | null; description?: string | null }): Metadata {
  const card = social.cards[kind];
  const title = content?.title?.trim() || card.title;
  // Editorial subtitles can be intentionally short. Prefer the dedicated social
  // description over padding one just to meet LinkedIn's preview recommendation.
  const editorialDescription = content?.description?.trim();
  const description = editorialDescription && editorialDescription.length >= 100 ? editorialDescription : card.description;
  const url = new URL(card.path, social.origin).href;
  const image = { url: new URL(card.src, social.origin).href, width: social.width, height: social.height, alt: card.alt, type: "image/png" };
  return {
    metadataBase: new URL(social.origin), title, description,
    alternates: { canonical: url },
    openGraph: {
      type: kind === "colophon" ? "article" : "website",
      siteName: social.siteName, locale: "en_US", url, title, description, images: [image],
      ...(kind === "colophon" ? { authors: ["Joe Stein"] } : {}),
    },
    twitter: { card: "summary_large_image", title, description, images: [{ url: image.url, alt: image.alt }] },
  };
}
