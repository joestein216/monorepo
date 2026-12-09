import Image from "next/image";

export function BrandBanner() {
  return (
    <Image data-slot="brand-banner" src="/brand/welcome-banner.svg"
      width={873} height={291} unoptimized
      alt="Bring your things… do your thing! A gramophone connects everyday work to integration, observation, automation, creation, and growth. Digitize the work. Humanize the experience." />
  );
}
