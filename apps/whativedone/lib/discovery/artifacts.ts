// Evidence selection shared by both GitHub retrieval methods, not by other apps.
// Inspect descriptive/configuration artifacts, never execute repository code.
const excludedDirectories = /^(?:node_modules|vendor|\.next|dist|build|coverage|target|bin|obj|\.git|\.gradle|\.venv|venv|Pods|Carthage|__pycache__)$/i;
export function isArtifactPath(path: string): boolean {
  const parts = path.split("/");
  return parts.length > 0 && !parts.some(part => !part || part === "." || part === ".." || part.includes("\\") || /[\x00-\x1f]/.test(part)) &&
    !parts.slice(0, -1).some(part => excludedDirectories.test(part));
}
export function isArtifactDirectory(path: string): boolean {
  return isArtifactPath(path) && !excludedDirectories.test(path.split("/").at(-1) ?? "");
}
export function artifactKind(path: string): "documentation" | "manifest" | "infrastructure" | undefined {
  if (!isArtifactPath(path)) return;
  const name = path.split("/").at(-1)!;
  if (/^(?:readme(?:\.[\w-]+)?|agents\.md|architecture\.md|contributing\.md|design\.md)$/i.test(name) ||
      /(?:^|\/)(?:adr|adrs|decisions)\/[^/]+\.(?:md|rst)$/i.test(path)) return "documentation";
  if (/^(?:package\.json|pyproject\.toml|requirements(?:-[\w-]+)?\.txt|setup\.(?:cfg|py)|cargo\.toml|go\.mod|[^/]+\.(?:csproj|fsproj|vbproj|sln|slnx)|directory\.build\.props|directory\.packages\.props|pom\.xml|(?:build|settings)\.gradle(?:\.kts)?|package\.swift|podfile|gemfile|composer\.json|cmakelists\.txt|makefile|meson\.build|pubspec\.yaml|mix\.exs|build\.sbt|deps\.edn|project\.clj|stack\.yaml|[^/]+\.cabal|dune-project|deno\.jsonc?)$/i.test(name)) return "manifest";
  if (/^(?:dockerfile(?:\.[\w-]+)?|(?:docker-)?compose(?:\.[\w-]+)?\.ya?ml|[^/]+\.tf|chart\.yaml|kustomization\.ya?ml|\.gitlab-ci\.yml|jenkinsfile|azure-pipelines\.ya?ml|buildspec\.ya?ml|openapi\.(?:json|ya?ml)|swagger\.(?:json|ya?ml))$/i.test(name) ||
      /^\.github\/workflows\/[^/]+\.ya?ml$/i.test(path) || /^\.circleci\/config\.ya?ml$/i.test(path)) return "infrastructure";
}
export function selectArtifactPaths(paths: string[], limit = 40): string[] {
  const candidates = [...new Set(paths)].filter(path => artifactKind(path));
  candidates.sort((a, b) => a.split("/").length - b.split("/").length || a.localeCompare(b));
  // Keep room for all available evidence categories under the existing cap.
  const groups = ["documentation", "manifest", "infrastructure"].map(kind => candidates.filter(path => artifactKind(path) === kind));
  const selected: string[] = [];
  while (selected.length < limit && groups.some(group => group.length)) {
    for (const group of groups) {
      if (selected.length === limit) break;
      const path = group.shift();
      if (path) selected.push(path);
    }
  }
  return selected;
}
export function directoryPriority(path: string): number {
  const name = path.split("/").at(-1) ?? "";
  if (/^(?:apps|packages|docs|src|lib|client|server|frontend|backend|services|projects|modules|components|examples|mobile|android|ios|infra|infrastructure|deploy|terraform|k8s|helm|\.github|\.circleci|workflows|adr|adrs|decisions)$/i.test(name)) return 0;
  return 1;
}
