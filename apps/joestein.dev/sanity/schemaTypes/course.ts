import { defineArrayMember, defineField, defineType } from "sanity";
import { DocumentTextIcon } from "@sanity/icons/DocumentText";
import { courseStatuses } from "../../lib/education";

export const course = defineType({
  name: "course",
  type: "document",
  icon: DocumentTextIcon,
  fields: [
    defineField({ name: "education", type: "reference", to: [{ type: "education" }], validation: rule => rule.required(), description: "Joe’s educational experience associated with this course." }),
    defineField({ name: "courseCode", type: "string", description: "Exact transcript code. Leave unset until known." }),
    defineField({ name: "title", type: "string", validation: rule => rule.required(), description: "Official course title, as recorded." }),
    defineField({ name: "description", type: "text", validation: rule => rule.required(), description: "Factual course content, preferably from the catalog or syllabus for the period attended." }),
    defineField({ name: "completionStatus", type: "string", initialValue: "unspecified", options: { list: [...courseStatuses] }, validation: rule => rule.required() }),
    defineField({ name: "topics", type: "array", of: [defineArrayMember({ type: "string", validation: rule => rule.required() })], validation: rule => rule.unique(), description: "Academic subjects and concepts, separate from technologies and professional skills." }),
    defineField({ name: "reflection", type: "text", description: "Optional: Joe’s own account of what interested him, stayed with him, or influences his work." }),
    defineField({ name: "sourceUrl", type: "url", validation: rule => rule.uri({ scheme: ["http", "https"] }), description: "Optional public course-catalog or syllabus URL." }),
  ],
  preview: { select: { title: "title", code: "courseCode", institution: "education.institution" }, prepare: ({ title, code, institution }) => ({ title: title || "Course details to add", subtitle: [code, institution].filter(Boolean).join(" · ") }) },
});
