import { defineField, defineType } from "sanity";
import { DocumentTextIcon } from "@sanity/icons/DocumentText";
import { pageBodyMembers } from "./pageBodyMembers";

export const pageSection = defineType({
  name: "pageSection", type: "object", icon: DocumentTextIcon,
  fields: [
    defineField({ name: "heading", type: "string", validation: rule => rule.required() }),
    defineField({ name: "anchorId", type: "string", description: "Stable URL fragment, e.g. runtime-operations. Keep it unchanged after sharing section links.",
      validation: rule => rule.required().max(100).regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/, { name: "lowercase words separated by hyphens" }),
    }),
    defineField({ name: "body", type: "array", of: pageBodyMembers(true), validation: rule => rule.required().min(1) }),
  ],
  preview: { select: { title: "heading", subtitle: "anchorId" } },
});
