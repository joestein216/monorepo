import { PortfolioPrototype } from "@/components/portfolio-prototype";
import { getSanityContext } from "@/lib/sanity-context";

export default async function Home({ searchParams }: PageProps<"/">) {
  const [context, params] = await Promise.all([getSanityContext().catch(() => null), searchParams]);
  return <PortfolioPrototype
    context={context ?? { siteSettings: null, about: null, projects: [], roles: [], education: [], courses: [], technologies: [], colophonSummary: null, starterTopics: [] }}
    initialMode={params.mode === "overview" ? "overview" : "prompt"}
    loadError={context === null}
  />;
}
