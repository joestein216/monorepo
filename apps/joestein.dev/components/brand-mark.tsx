import Image from "next/image";
import marks from "@/assets/brand/metadata.json";

export function BrandMark({ tone }: { tone: "light" | "dark" }) {
  // Dimensions describe the source image's intrinsic ratio, not its visual size.
  // Theme tokens size the mark; the adjacent name supplies its accessible label.
  return <Image data-slot="brand-mark" data-tone={tone} {...marks[tone]}
    alt="" aria-hidden="true" unoptimized />;
}

// Home starts a fresh document even when the current conversation already
// lives at /. A client-side same-route transition could preserve its state.
export function BrandHomeLink({ tone, name }: { tone: "light" | "dark"; name: string }) {
  // eslint-disable-next-line @next/next/no-html-link-for-pages -- Intentional full navigation to the initial home experience.
  return <a data-slot="brand-home-link" href="/"><BrandMark tone={tone} /><span data-slot="brand-name">{name}</span></a>;
}
