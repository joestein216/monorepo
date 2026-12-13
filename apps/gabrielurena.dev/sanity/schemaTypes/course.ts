import { defineArrayMember, defineField, defineType } from "sanity";
import { DocumentTextIcon } from "@sanity/icons/DocumentText";
import { courseStatuses } from "../../lib/education";

export const course = defineType({
  name: "course",
  type: "document",
  icon: DocumentTextIcon,
  fields: [
    defineField({ name: "education", type: "reference", to: [{ type: "education" }], validation: rule => rule.required(), description: "The subject’s educational experience associated with this course." }),
    defineField({ name: "courseCode", type: "string", description: "Exact transcript code. Leave unset until known." }),
    defineField({ name: "title", type: "string", validation: rule => rule.required(), description: "Official course title, as recorded." }),
    defineField({ name: "description", type: "text", validation: rule => rule.required(), description: "Factual course content, preferably from the catalog or syllabus for the period attended." }),
    defineField({ name: "completionStatus", type: "string", initialValue: "unspecified", options: { list: [...courseStatuses] }, validation: rule => rule.required() }),
    defineField({ name: "topics", type: "array", of: [defineArrayMember({ type: "string", validation: rule => rule.required() })], validation: rule => rule.unique(), description: "Academic subjects and concepts, separate from technologies and professional skills." }),
    defineField({ name: "reflection", type: "text", description: "Optional: The subject’s own account of what interested them or influences their work." }),
    defineField({ name: "sourceUrl", type: "url", validation: rule => rule.uri({ scheme: ["http", "https"] }), description: "Optional public course-catalog or syllabus URL." }),
    defineField({
      name: "descriptionProvenance",
      type: "object",
      icon: DocumentTextIcon,
      description: "Optional editorial source tracking for the course description. The source basis does not indicate whether the subject has reviewed it. Keep personal experiences in Reflection and source links in Source URL.",
      fields: [
        defineField({
          name: "basis",
          type: "string",
          description: "Choose the source basis when adding provenance. Leave the entire provenance object unset if unknown.",
          options: {
            list: [
              { title: "Contemporary institutional catalog (period attended)", value: "contemporaryCatalog" },
              { title: "Later institutional catalog (matching or equivalent course)", value: "laterCatalog" },
              { title: "Secondary source (transfer evaluation or supporting material)", value: "secondarySource" },
              { title: "Inferred conservatively from the recorded course title", value: "inferred" },
            ],
          },
          validation: rule => rule.required(),
        }),
        defineField({ name: "reference", type: "string", description: "Catalog edition, page number, or other supporting material." }),
        defineField({ name: "notes", type: "text", description: "Source limitations, assumptions, or discrepancies." }),
      ],
    }),
  ],
  preview: { select: { title: "title", code: "courseCode", institution: "education.institution" }, prepare: ({ title, code, institution }) => ({ title: title || "Course details to add", subtitle: [code, institution].filter(Boolean).join(" · ") }) },
});
