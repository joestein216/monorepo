import { defineArrayMember, defineField, defineType } from "sanity";
import { DocumentTextIcon } from "@sanity/icons/DocumentText";
import { pageBodyMembers } from "./pageBodyMembers";

export const pageType = defineType({
  name: "page",
  type: "document",
  icon: DocumentTextIcon,
  fields: [
    defineField({ name: "title", type: "string", validation: (rule) => rule.required() }),
    defineField({ name: "slug", type: "slug", options: { source: "title" }, validation: (rule) => rule.required() }),
    defineField({ name: "subtitle", type: "string" }),
    defineField({ name: "eyebrow", type: "string" }),
    defineField({ name: "sections", type: "array", of: [defineArrayMember({ type: "pageSection" })],
      description: "Ordered article sections. When populated, these supply the page and AI context. Anchors stay stable when headings change.",
      validation: rule => rule.custom(sections => {
        const anchors = (sections ?? []).map(section => (section as { anchorId?: string }).anchorId).filter(Boolean);
        return new Set(anchors).size === anchors.length || "Each section must have a unique anchor ID.";
      }),
    }),
    defineField({ name: "body", type: "array", of: pageBodyMembers(),
      description: "Body for pages without sections. Existing content is retained for compatibility when sections are introduced.",
      hidden: ({ document }) => Array.isArray(document?.sections) && document.sections.length > 0,
    }),
  ],
});
