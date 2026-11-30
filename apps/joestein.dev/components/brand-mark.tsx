import Image from "next/image";
import marks from "@/assets/brand/metadata.json";

export function BrandMark({ tone }: { tone: "light" | "dark" }) {
  // Dimensions describe the source image's intrinsic ratio, not its visual size.
  // Theme tokens size the mark; the adjacent name supplies its accessible label.
  return <Image data-slot="brand-mark" data-tone={tone} {...marks[tone]}
    alt="" aria-hidden="true" unoptimized />;
}
