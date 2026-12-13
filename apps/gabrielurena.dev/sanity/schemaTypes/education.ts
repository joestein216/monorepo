import { defineField, defineType } from "sanity";
import { BookIcon } from "@sanity/icons/Book";
import { educationStatuses } from "../../lib/education";

export const education = defineType({
  name: "education",
  type: "document",
  icon: BookIcon,
  fields: [
    defineField({ name: "institution", type: "string", validation: rule => rule.required() }),
    defineField({ name: "credential", type: "string", description: "Recorded degree or qualification. Leave unset for coursework without an earned credential." }),
    defineField({ name: "fieldOfStudy", type: "string" }),
    defineField({ name: "status", type: "string", options: { list: [...educationStatuses] }, validation: rule => rule.required() }),
    defineField({ name: "dateRange", type: "string", description: "Optional dates as recorded; leave unset when unknown." }),
    defineField({ name: "summary", type: "text", description: "Factual overview of the subject’s studies at this institution." }),
    defineField({ name: "order", type: "number" }),
  ],
  preview: { select: { title: "institution", subtitle: "fieldOfStudy" } },
  orderings: [{ title: "Education order", name: "educationOrder", by: [{ field: "order", direction: "asc" }] }],
});
