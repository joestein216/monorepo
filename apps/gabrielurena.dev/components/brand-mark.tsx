export function BrandHomeLink({ name }: { tone: "light" | "dark"; name: string }) {
  // eslint-disable-next-line @next/next/no-html-link-for-pages -- Full navigation resets the conversation.
  return <a data-slot="brand-home-link" href="/"><span data-slot="brand-name">{name}</span></a>;
}
