"use client";

import { visionTool } from "@sanity/vision";
import { defineConfig } from "sanity";
import { presentationTool } from "sanity/presentation";
import { structureTool } from "sanity/structure";
import { apiVersion, dataset, projectId } from "./sanity/env";
import { schemaTypes } from "./sanity/schemaTypes";
import { structure } from "./sanity/structure";

export default defineConfig({
  name: "default",
  title: "gabrielurena.dev",
  projectId,
  dataset,
  basePath: "/studio",
  plugins: [
    structureTool({ structure }),
    visionTool({ defaultApiVersion: apiVersion }),
    presentationTool({
      previewUrl: {
        initial: "http://localhost:3007",
        previewMode: { enable: "/api/draft-mode/enable" },
      },
    }),
  ],
  schema: {
    types: schemaTypes,
    templates: (templates) => [
      ...templates.filter((template) => !["about", "siteSettings"].includes(template.schemaType)),
      { id: "course-for-education", title: "Course at this institution", schemaType: "course",
        parameters: [{ name: "educationId", type: "string" }],
        value: ({ educationId }: { educationId: string }) => ({
          education: { _type: "reference", _ref: educationId.replace(/^drafts\./, "") }, completionStatus: "unspecified",
        }),
      },
    ],
  },
  document: {
    actions: (actions, context) => ["about", "siteSettings"].includes(context.schemaType) || context.documentId === "page-colophon"
      ? actions.filter(({ action }) => action !== "duplicate" && action !== "delete" && action !== "unpublish")
      : actions,
  },
});
