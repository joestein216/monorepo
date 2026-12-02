import assert from "node:assert/strict";
import { test } from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { parse, evaluate } = createRequire(require.resolve("sanity/package.json"))("groq-js");
import { PORTFOLIO_CONTEXT_QUERY } from "../sanity/lib/queries.ts";
import { getPortfolioPromptData, getReceiptCatalog } from "../lib/receipt-catalog.ts";
import { createPortfolioTools, createReceiptsInputSchema, receiptsInputSchema } from "../lib/portfolio-tools.ts";
import { EducationSection, ReceiptCard } from "../components/portfolio-content.tsx";

const education = { _id: "education-example", institution: "Example College", credential: null, fieldOfStudy: "Computer Science", status: "coursework", dateRange: null, summary: "Computer Science coursework.", order: 0 };
const course = { _id: "course-example", education, courseCode: "CS-TEST", title: "Foundations of Computation", description: "Studies algorithms, logical reasoning, and computational models.", completionStatus: "completed", topics: ["Algorithms", "Logical reasoning"], reflection: "I enjoy connecting formal ideas to practical software.", sourceUrl: "https://example.com/catalog/course" };
const fixture = () => ({ about: null, roles: [], projects: [], technologies: [], education: [education], courses: [course] });
const select = (id, relevanceScore = 90) => ({ id, relevanceScore, tailoredNarrative: "Joe studied algorithms and logical reasoning. He enjoys connecting formal ideas to practical software." });
const options = { toolCallId: "test", messages: [] };

test("course receipts hydrate institution, topics, completion and source from Sanity", async () => {
  const input = receiptsInputSchema.parse({ receipts: [{ ...select(course._id), type: "project", institution: "Invented University", topics: ["Invented topic"], sourceUrl: "https://untrusted.example" }] });
  const [receipt] = await createPortfolioTools(fixture()).showReceipts.execute(input, options);
  assert.equal(receipt.type, "course");
  assert.equal(receipt.institution, education.institution);
  assert.equal(receipt.educationStatus, "coursework");
  assert.equal(receipt.educationCredential, null);
  assert.deepEqual(receipt.topics, course.topics);
  assert.equal(receipt.sourceUrl, course.sourceUrl);
  assert.equal(receipt.completionStatus, "completed");
  assert.equal(receipt.tailoredNarrative, input.receipts[0].tailoredNarrative);
  const prompt = getPortfolioPromptData(fixture());
  assert.equal(prompt.education[0].status, "coursework");
  assert.equal(prompt.education[0].credential, null);
  assert.equal(prompt.receiptCatalog[0].reflection, course.reflection);
  assert.equal("educationId" in prompt.receiptCatalog[0], false);
  assert.equal("_id" in prompt.education[0], false);
  assert.deepEqual(await createPortfolioTools(fixture()).showReceipts.execute({ receipts: [select(education._id)] }, options), []);
});

test("courses rank with projects and achievements under the same configured budget", async () => {
  const context = fixture();
  context.siteSettings = { promptExperience: { maxReceipts: 3 } };
  context.projects = [{ _id: "project", title: "Project", techStack: [] }];
  context.roles = [{ _id: "role", title: "Engineer", company: "Employer", achievements: [{ _key: "achievement", bullet: "Built software.", technologies: [] }] }];
  const results = await createPortfolioTools(context).showReceipts.execute({ receipts: [select(course._id, 85), select("achievement", 95), select("project", 90)] }, options);
  assert.deepEqual(results.map(receipt => receipt.type), ["achievement", "project", "course"]);
  context.courses.push({ ...course, _id: "another-course" });
  assert.equal(createReceiptsInputSchema(3).safeParse({ receipts: [select(course._id), select("achievement"), select("project"), select("another-course")] }).success, false);
});

test("incomplete courses and unresolved parents cannot become receipts; cross-type collisions remain rejected", () => {
  const context = fixture();
  context.courses = [{ ...course, education: null }, { ...course, _id: "empty-title", title: " " }, { ...course, _id: "empty-description", description: null }];
  assert.deepEqual(getReceiptCatalog(context), []);
  context.courses = [course]; context.projects = [{ _id: course._id }];
  assert.deepEqual(getReceiptCatalog(context), []);
});

test("overview groups courses by institution and distinguishes topics from technologies", () => {
  const html = renderToStaticMarkup(React.createElement(EducationSection, fixture()));
  assert.ok(html.includes('aria-label="Education"'));
  assert.ok(html.includes(education.institution));
  assert.ok(html.includes("Coursework"));
  assert.ok(html.includes(course.title));
  assert.ok(html.includes(course.description));
  assert.ok(html.includes(course.reflection));
  assert.ok(html.includes('aria-label="Course topics"'));
  assert.equal(html.includes('aria-label="Technologies"'), false);
  assert.equal(html.includes("Degree earned"), false);
  assert.equal(renderToStaticMarkup(React.createElement(EducationSection, { education: [], courses: [] })), "");
});

test("course cards retain the shared narrative, topics, footer hierarchy", async () => {
  const [receipt] = await createPortfolioTools(fixture()).showReceipts.execute({ receipts: [select(course._id)] }, options);
  const html = renderToStaticMarkup(React.createElement(ReceiptCard, { receipt }));
  assert.ok(html.includes('data-receipt-type="course"'));
  assert.ok(html.indexOf(receipt.tailoredNarrative) < html.indexOf('data-slot="course-topics"'));
  assert.ok(html.indexOf('data-slot="course-topics"') < html.indexOf('data-slot="receipt-footer"'));
  assert.ok(html.includes("CS-TEST"));
  assert.ok(html.includes("Course source"));
  assert.equal(html.includes('aria-label="Technologies"'), false);
});

test("the actual portfolio GROQ projection resolves coursework and preserves missing parent state", async () => {
  // Inputs represent the already-published perspective; drafts are excluded by
  // the context loader's published perspective, not by duplicating that policy.
  const raw = [{ ...education, _type: "education" }, { ...course, _type: "course", education: { _type: "reference", _ref: education._id } },
    { ...course, _id: "orphan", _type: "course", education: { _type: "reference", _ref: "absent" } }];
  const context = await (await evaluate(parse(PORTFOLIO_CONTEXT_QUERY), { dataset: raw })).get();
  assert.equal(context.education.length, 1);
  assert.equal(context.courses.find(item => item._id === course._id).education.institution, education.institution);
  assert.equal(context.courses.find(item => item._id === "orphan").education, null);
  assert.deepEqual(getReceiptCatalog(context).map(item => item.id), [course._id]);
});
