import Image from "next/image";

export function BrandBanner() {
  return (
    <Image data-slot="brand-banner" src="/brand/welcome-banner.svg"
      width={873} height={295} unoptimized
      alt="Bring your things… do your thing! A gramophone connects familiar inputs to digital outcomes." />
  );
}
