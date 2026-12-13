import { defineArrayMember, defineField, defineType } from "sanity";
import { DocumentTextIcon } from "@sanity/icons/DocumentText";

// Simple editorial data tables. Column position gives each cell its meaning;
// rows have stable keys, and cell values are plain text rather than HTML.
export const tableType = defineType({
  name: "table",
  type: "object",
  icon: DocumentTextIcon,
  fields: [
    defineField({ name: "caption", type: "string", validation: rule => rule.required() }),
    defineField({ name: "headers", type: "array", of: [defineArrayMember({ type: "string" })],
      validation: rule => rule.required().min(1), description: "Column headings, in reading order." }),
    defineField({ name: "rows", type: "array", of: [defineArrayMember({ name: "tableRow", type: "object", fields: [
      defineField({ name: "cells", type: "array", of: [defineArrayMember({ type: "string" })], validation: rule => rule.required().min(1) }),
    ], preview: { select: { title: "cells.0" } } })], validation: rule => rule.required().min(1) }),
  ],
  validation: rule => rule.custom(value => {
    if (!value) return true;
    const table = value as { headers?: string[]; rows?: { cells?: string[] }[] };
    return !table.headers?.length || !table.rows?.some(row => row.cells?.length !== table.headers?.length)
      || "Every row must have one cell per column heading.";
  }),
  preview: { select: { title: "caption" } },
});
