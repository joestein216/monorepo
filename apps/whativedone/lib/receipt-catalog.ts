import type { DiagnosticRecorder } from "./turn-diagnostics";
import type { PortfolioData } from "./portfolio-topics";

function sourceMetadata(context: PortfolioData, id: string) {
  return {
    interpretation: context.evidence?.[id]?.interpretation,
    sourceEvidence: (context.evidence?.[id]?.sourceIds ?? []).flatMap(sourceId => {
      const source = context.sources?.find(source => source.id === sourceId);
      return source ? [{ id: source.id, title: source.title, url: source.url, method: source.method, retrievedAt: source.retrievedAt, excerpt: source.text.slice(0, 1500) }] : [];
    }),
  };
}

// Selectable supporting records are projects, individual achievements, and courses.
// Roles and education records supply context; their parent IDs are not selectable.
// Keep source evidence separate from the metadata returned by server hydration.
export function getReceiptCatalog(context: PortfolioData, record: DiagnosticRecorder = () => {}) {
  const courses = (context.courses ?? []).flatMap(course => {
    if (!course.education || !course.title?.trim() || !course.description?.trim()) {
      record("catalog.excluded", "Excluded incomplete course evidence", { id: course._id,
        rule: "course-requires-title-description-and-published-education", reason: !course.education ? "missing-published-education" : "incomplete-course-content" }, "notice");
      return [];
    }
    return [{ id: course._id, type: "course" as const,
      evidence: { description: course.description, reflection: course.reflection },
      metadata: { ...sourceMetadata(context, course._id), educationId: course.education._id, institution: course.education.institution,
        educationCredential: course.education.credential, educationStatus: course.education.status,
        title: course.title, courseCode: course.courseCode, completionStatus: course.completionStatus,
        topics: course.topics, sourceUrl: course.sourceUrl },
    }];
  });
  const records = [
    ...courses,
    ...context.projects.map((project) => ({
      id: project._id,
      type: "project" as const,
      evidence: { problem: project.problem, architectureNotes: project.architectureNotes },
      metadata: {
        ...sourceMetadata(context, project._id),
        title: project.title, subtitle: project.subtitle, technologies: project.techStack,
        liveUrl: project.liveUrl, repoUrl: project.repoUrl, architectureNotes: project.architectureNotes,
      },
    })),
    ...context.roles.flatMap((role) => (role.achievements ?? []).map((achievement) => ({
      id: achievement._key,
      type: "achievement" as const,
      evidence: { bullet: achievement.bullet, deepDive: achievement.deepDive, tracks: achievement.tracks },
      metadata: {
        ...sourceMetadata(context, achievement._key),
        roleId: role._id, roleTitle: role.title, company: role.company, dateRange: role.dateRange,
        technologies: achievement.technologies, deepDive: achievement.deepDive,
      },
    }))),
  ];
  const counts = new Map<string, number>();
  for (const record of records) counts.set(record.id, (counts.get(record.id) ?? 0) + 1);
  const excluded = records.filter(item => counts.get(item.id) !== 1);
  if (excluded.length) record("catalog.excluded", "Excluded ambiguous evidence identities", {
    rule: "unique-receipt-identity", action: "omit-from-model-catalog-and-hydration", excluded,
  }, "notice");
  return records.filter(item => counts.get(item.id) === 1);
}

export function getPortfolioPromptData(context: PortfolioData) {
  return {
    subjectName: context.subjectName,
    claimEvidence: context.evidence,
    about: context.about,
    education: (context.education ?? []).map(({ institution, credential, fieldOfStudy, status, dateRange, summary }) => ({
      institution, credential, fieldOfStudy, status, dateRange, summary,
    })),
    technologies: context.technologies,
    // Published editorial architecture notes ground prose without becoming
    // selectable receipts or changing authoritative ID hydration.
    colophonSummary: context.colophonSummary ?? null,
    // Role summaries provide career context but expose no selectable parent IDs.
    roles: context.roles.map(({ company, title, dateRange, roleSummary, technologies }) => ({
      company, title, dateRange, roleSummary, technologies,
    })),
    receiptCatalog: getReceiptCatalog(context).map((record) => ({
      id: record.id, type: record.type, ...record.evidence,
      ...Object.fromEntries(Object.entries(record.metadata).filter(([key]) => key !== "roleId" && key !== "educationId")),
    })),
  };
}
