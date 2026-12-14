import assert from "node:assert/strict";
import { test } from "node:test";
import { gzipSync } from "node:zlib";
import { validateInputs, publicUrl, githubLogin } from "../lib/discovery/urls.ts";
import { mergeSources, rankRelatedSources } from "../lib/discovery/orchestrate.ts";
import { artifactKind, selectArtifactPaths } from "../lib/discovery/artifacts.ts";
import { assemblePortfolio, fallback } from "../lib/discovery/transform.ts";
import { signContext, verifyContext } from "../lib/demo-session.ts";
import { githubDiscovery } from "../lib/discovery/github.ts";
import { createPortfolioTools } from "../lib/portfolio-tools.ts";

const source = { id: "source:1", url: "https://github.com/demo/project", title: "Demo project", text: "A TypeScript application", method: "github-api", retrievedAt: "2026-12-13T00:00:00.000Z" };
const discovery = { inputs: { github: "https://github.com/demo", linkedin: "" }, sources: [source], events: [] };
const value = { name: "Demo Person", headline: "Engineer", summary: "Builds applications.", aboutSourceIds: [source.id], skills: [{ name: "TypeScript", sourceIds: [source.id], interpretation: "inferred" }], projects: [{ title: "Demo project", summary: "A public project", implementation: "Uses TypeScript", technologies: ["TypeScript"], repoUrl: source.url, liveUrl: "javascript:alert(1)", sourceIds: [source.id], interpretation: "observed" }], roles: [], education: [], questions: ["What stands out?"] };

test("entry validation supports GitHub, LinkedIn, and combined profiles", () => {
  for (const inputs of [{ github: "https://github.com/demo", linkedin: "" }, { github: "", linkedin: "https://www.linkedin.com/in/demo/" }, { github: "https://github.com/demo", linkedin: "https://uk.linkedin.com/in/demo?trk=public" }]) assert.ok(validateInputs(inputs));
  for (const inputs of [{ github: "", linkedin: "" }, { github: "https://github.com/demo/project", linkedin: "" }, { github: "https://github.com@evil.com/demo", linkedin: "" }, { github: "", linkedin: "https://linkedin.com.evil.com/in/demo" }]) assert.throws(() => validateInputs(inputs));
  assert.equal(githubLogin("https://github.com/settings"), undefined);
});
test("discovered URL policy rejects private addresses, credentials and executable schemes", () => {
  for (const url of ["http://github.com/demo", "https://127.0.0.1", "https://2130706433", "https://[::1]", "https://192.168.1.2", "https://a.internal", "https://localhost", "https://user:password@example.com", "file:///etc/passwd", "javascript:alert(1)", "https://example.com:444"]) assert.equal(publicUrl(url), undefined, url);
  assert.equal(publicUrl("https://github.com/demo#fragment"), "https://github.com/demo");
});
test("source deduplication retains evidence and drops unsafe source links", () => {
  const sources = mergeSources([source, { ...source, text: "Additional evidence" }, { ...source, url: "https://127.0.0.1/private" }]);
  assert.equal(sources.length, 1);
  assert.match(sources[0].text, /Additional evidence/);
});
test("transformation validates source references and receipts hydrate attributed evidence", async () => {
  const context = assemblePortfolio({ ...value, projects: [...value.projects, { ...value.projects[0], sourceIds: ["invented"] }] }, discovery);
  assert.equal(context.projects.length, 1);
  assert.equal(context.projects[0].liveUrl, null);
  const output = await createPortfolioTools(context).showReceipts.execute({ receipts: [{ id: "project:0", relevanceScore: 90, tailoredNarrative: "A useful project." }, { id: "invented", relevanceScore: 99, tailoredNarrative: "Invalid." }] }, { toolCallId: "test", messages: [] });
  assert.equal(output.length, 1);
  assert.equal(output[0].sourceEvidence[0].url, source.url);
  assert.equal(output[0].interpretation, "observed");
});
test("transient context survives a new request but rejects tampering, wrong secrets and expiry", () => {
  const old = process.env.DEMO_CONTEXT_SECRET;
  process.env.DEMO_CONTEXT_SECRET = "test-secret-1";
  try {
    const context = assemblePortfolio(value, discovery);
    const token = signContext(context, 1000);
    assert.deepEqual(verifyContext(token, 2000), context);
    const payload = gzipSync(JSON.stringify({ context: { ...context, subjectName: "Impersonated" }, expires: 9999999999999, version: "1" })).toString("base64url");
    assert.throws(() => verifyContext(`${payload}.${token.split(".")[1]}`, 2000));
    assert.throws(() => verifyContext(token, 1000 + 6 * 60 * 60 * 1000));
    process.env.DEMO_CONTEXT_SECRET = "test-secret-2";
    assert.throws(() => verifyContext(token, 2000));
  } finally { if (old === undefined) delete process.env.DEMO_CONTEXT_SECRET; else process.env.DEMO_CONTEXT_SECRET = old; }
});
test("GitHub ingestion reads nested app docs at immutable commits and includes forks", async () => {
  const original = globalThis.fetch;
  const requests = [];
  const commit = "a".repeat(40), tree = "b".repeat(40);
  globalThis.fetch = async (url, options) => {
    requests.push({ url, options });
    if (url.includes("raw.githubusercontent.com")) return new Response("# App\nA TypeScript deployment.");
    if (url.includes("/commits/main")) return Response.json({ sha: commit, commit: { tree: { sha: tree } } });
    if (url.includes(`/git/trees/${tree}`)) return Response.json({ sha: tree, truncated: false, tree: [{ type: "blob", path: "apps/example/README.md", size: 100 }, { type: "blob", path: "services/api/Api.csproj", size: 100 }, { type: "blob", path: ".github/workflows/build.yml", size: 100 }] });
    if (url.includes("/repos?")) return Response.json([{ name: "project", full_name: "demo/project", html_url: "https://github.com/demo/project", default_branch: "main", fork: true, archived: false, pushed_at: "2026-12-01" }]);
    return Response.json({ login: "demo", name: "Demo Person" });
  };
  try {
    const sources = await githubDiscovery("https://github.com/demo", () => {}, new AbortController().signal);
    assert.ok(sources.some(item => item.url.includes(`/blob/${commit}/apps/example/README.md`)));
    assert.ok(sources.some(item => item.url.endsWith("/services/api/Api.csproj")));
    assert.ok(sources.some(item => item.url.endsWith("/.github/workflows/build.yml")));
    assert.ok(requests.filter(item => item.url.includes("raw.githubusercontent.com")).every(item => item.url.includes(`/${commit}/`) && !item.url.includes(tree)));
    assert.ok(sources.some(item => item.text.includes('"fork":true')));
    const raw = requests.find(item => item.url.includes("raw.githubusercontent.com"));
    assert.equal(raw.options.headers, undefined);
    assert.equal(raw.options.cache, "no-store");
  } finally { globalThis.fetch = original; }
});

test("web synthesis never corrupts structured GitHub JSON for the same URL", () => {
  const api = { ...source, text: JSON.stringify({ name: "Demo Person", login: "demo" }) };
  const research = { ...source, id: "web:1", method: "url-context", text: "A research synthesis." };
  const sources = mergeSources([api, research]);
  assert.equal(sources.length, 2);
  assert.equal(JSON.parse(sources[0].text).login, "demo");
});

test("public LinkedIn extraction retains separate professional sections and removes masked content", async () => {
  const { extractLinkedin } = await import("../lib/discovery/linkedin.ts");
  const html = `<script type="application/ld+json">{"@graph":[{"@type":"Person","name":"Demo Person","url":"https://www.linkedin.com/in/demo","description":"*** masked ***"}]}</script>
    <section data-section="summary"><h2>About</h2><p>Builds &amp; maintains systems.</p></section>
    <section data-section="websites"><a href="https://github.com/demo">GitHub</a></section>`;
  const sources = extractLinkedin(html, "https://www.linkedin.com/in/demo");
  assert.equal(sources.length, 3);
  assert.equal(JSON.parse(sources[0].text)[0].description, undefined);
  assert.ok(sources.some(item => item.text.includes("Builds & maintains systems.")));
  assert.ok(sources[0].links.includes("https://github.com/demo"));
  assert.equal(mergeSources(sources).length, 3, "section locators retain evidence on the same public page");
});

test("provider schema stays structural while local validation retains field bounds", async () => {
  const { asSchema } = await import("ai");
  const { portfolioGenerationSchema } = await import("../lib/discovery/transform.ts");
  const provider = await asSchema(portfolioGenerationSchema).jsonSchema;
  assert.doesNotMatch(JSON.stringify(provider), /maxLength|maxItems|minItems/);
  const parsed = await asSchema(portfolioGenerationSchema).validate({ ...value, questions: ["x".repeat(201), "What stands out?"] });
  assert.equal(parsed.success, true);
  assert.deepEqual(parsed.value.questions, ["What stands out?"]);
  assert.equal((await asSchema(portfolioGenerationSchema).validate({ ...value, summary: "x".repeat(6001) })).success, false);
});

test("discovery models fall back for quota/retirement but stop for invalid configuration", async () => {
  const { withDiscoveryModel } = await import("../lib/discovery/models.ts");
  const models = [];
  const result = await withDiscoveryModel(async model => {
    models.push(model);
    if (models.length === 1) throw Object.assign(new Error("This model is no longer available to new users"), { statusCode: 404 });
    if (models.length === 2) throw Object.assign(new Error("Quota exceeded"), { statusCode: 429 });
    return "ready";
  }, () => {}, new AbortController().signal, "test");
  assert.equal(result, "ready");
  assert.equal(new Set(models).size, 3);
  let calls = 0;
  await assert.rejects(withDiscoveryModel(async () => { calls++; throw Object.assign(new Error("Invalid schema"), { statusCode: 400 }); }, () => {}, new AbortController().signal, "test"));
  assert.equal(calls, 1);
});

test("public page retrieval rejects unexpected origins and bounds raw file reads", async () => {
  const { readPublicPage, readPublicFile } = await import("../lib/discovery/public-pages.ts");
  await assert.rejects(readPublicPage("https://evil.com/profile", "https://github.com", new AbortController().signal));
  const text = await readPublicFile(new Response("x".repeat(2000)), 100);
  assert.equal(text.length, 100);
});

test("GitHub HTML fallback preserves immutable nested documentation without forwarding credentials", async () => {
  const { githubPublicDiscovery } = await import("../lib/discovery/github-public.ts");
  const original = globalThis.fetch;
  const requests = [];
  const commit = "a".repeat(40);
  const page = (items, route = "codeViewRepoRoute") => `<script data-target="react-app.embeddedData">${JSON.stringify({ payload: { [route]: { refInfo: { currentOid: commit }, tree: { items } } } })}</script>`;
  globalThis.fetch = async (url, options) => {
    url = String(url); requests.push({ url, options });
    if (url.includes("raw.githubusercontent.com")) return new Response("# Nested app\nTypeScript application.");
    if (url.includes("?tab=repositories")) return new Response('<span class="p-name">Demo Person</span><a href="/demo/project">Project</a>');
    if (url.includes(`/tree/${commit}/apps/example`)) return new Response(page([{ path: "apps/example/README.md", contentType: "file" }], "codeViewTreeRoute"));
    if (url.includes(`/tree/${commit}/apps`)) return new Response(page([{ path: "apps/example", contentType: "directory" }], "codeViewTreeRoute"));
    return new Response(page([{ path: "apps", contentType: "directory" }]));
  };
  try {
    const sources = await githubPublicDiscovery("https://github.com/demo", () => {}, new AbortController().signal);
    assert.ok(sources.some(item => item.url.includes(`/blob/${commit}/apps/example/README.md`)));
    assert.ok(requests.filter(item => item.url.includes("github.com")).every(item => item.options.headers?.Authorization === undefined));
  } finally { globalThis.fetch = original; }
});


test("artifact selection is ecosystem-independent, bounded and excludes generated directories", () => {
  const files = ["README.md", "src/Service.csproj", "app/pom.xml", "android/build.gradle.kts", "ios/Package.swift", "Podfile", "Gemfile", "composer.json", "CMakeLists.txt", "pubspec.yaml", "infra/main.tf", "Dockerfile", ".github/workflows/build.yml", "node_modules/x/package.json", "obj/Generated.csproj", ".env", "secrets.json"];
  const selected = selectArtifactPaths(files);
  assert.deepEqual(new Set(selected), new Set(files.slice(0, 13)));
  assert.deepEqual(new Set(selectArtifactPaths(files, 3).map(artifactKind)), new Set(["documentation", "manifest", "infrastructure"]));
});
test("related-source ranking favors explicit profile and project links over incidental docs", () => {
  const sources = [
    { ...source, method: "github-file", text: "See https://dependency-docs.org/start and https://shields.io/badge.svg" },
    { ...source, method: "github-api", text: JSON.stringify({ homepage: "https://myproject.dev" }) },
    { ...source, method: "linkedin-public", links: ["https://mywork.dev", "https://github.com/demo"] },
  ];
  assert.deepEqual(rankRelatedSources(sources, discovery.inputs), ["https://mywork.dev/", "https://myproject.dev/", "https://dependency-docs.org/start"]);
});

test("project links and introductory prose require associated evidence", () => {
  const file = { ...source, method: "github-file", url: "https://github.com/demo/project/blob/" + "a".repeat(40) + "/README.md", text: "Live: https://project.dev/" };
  const context = assemblePortfolio({ ...value, aboutSourceIds: ["unknown"], projects: [{ ...value.projects[0], liveUrl: "https://project.dev" }, { ...value.projects[0], liveUrl: "https://unrelated.dev" }] }, { ...discovery, sources: [file] });
  assert.equal(context.about.intro, null);
  assert.equal(context.projects[0].repoUrl, "https://github.com/demo/project");
  assert.equal(context.projects[0].liveUrl, "https://project.dev/");
  assert.equal(context.projects[1].liveUrl, null);
});
test("synthesis fallback retains public LinkedIn biography and repository inventory", () => {
  const linkedin = { ...source, id: "li:1", method: "linkedin-public", locator: "profile", text: JSON.stringify([{ name: "Demo Person", description: "Builds systems", jobTitle: "Engineer" }]) };
  const inventory = { ...source, id: "gh:1", text: JSON.stringify([{ full_name: "demo/project", name: "project", html_url: source.url, language: "C#" }]) };
  const context = assemblePortfolio(fallback({ ...discovery, sources: [linkedin, inventory] }), { ...discovery, sources: [linkedin, inventory] });
  assert.equal(context.subjectName, "Demo Person");
  assert.equal(context.about.intro, "Builds systems");
  assert.equal(context.projects[0].repoUrl, source.url);
  assert.equal(context.projects[0].techStack[0].name, "C#");
});

test("public LinkedIn extraction retains earlier roles and additional professional sections when present", async () => {
  const { extractLinkedin } = await import("../lib/discovery/linkedin.ts");
  const html = '<section data-section="currentPositionsDetails"><p>Current role</p></section><section data-section="pastPositionsDetails"><p>Earlier role</p></section><section data-section="skills"><p>C#</p></section><section data-section="certifications"><p>Certificate</p></section><section data-section="projects"><p>Independent application</p></section>';
  const sources = extractLinkedin(html, "https://www.linkedin.com/in/demo");
  assert.deepEqual(sources.map(item => item.locator), ["currentPositionsDetails", "pastPositionsDetails", "skills", "certifications", "projects"]);
  assert.ok(sources.some(item => item.text.includes("Earlier role")));
});
test("distinct historical responsibilities remain independently selectable even without outcome or implementation details", async () => {
  const oldRole = { company: "Earlier employer", title: "Engineer", dateRange: "2010–2013", summary: "Worked on integrations and accessibility.", technologies: [], sourceIds: [source.id], interpretation: "observed", achievements: [
    { summary: "Maintained partner integrations.", details: "", sourceIds: [source.id], interpretation: "observed" },
    { summary: "Supported accessibility improvements.", details: "", sourceIds: [source.id], interpretation: "observed" },
  ] };
  const context = assemblePortfolio({ ...value, roles: [oldRole] }, discovery);
  const { getReceiptCatalog } = await import("../lib/receipt-catalog.ts");
  const catalog = getReceiptCatalog(context);
  assert.equal(catalog.filter(record => record.type === "achievement").length, 2);
  const receipts = await createPortfolioTools(context).showReceipts.execute({ receipts: [
    { id: "role:0:achievement:0", relevanceScore: 85, tailoredNarrative: "Demo Person maintained partner integrations." },
    { id: "role:0:achievement:1", relevanceScore: 70, tailoredNarrative: "Demo Person supported accessibility improvements." },
  ] }, { toolCallId: "test", messages: [] });
  assert.equal(receipts.length, 2);
});
