import { defineField, defineType } from "sanity";
import { ImageIcon } from "@sanity/icons/Image";

export const svgExhibit = defineType({
  name: "svgExhibit", title: "SVG exhibit", type: "object", icon: ImageIcon,
  fields: [
    defineField({ name: "title", type: "string", description: "Editorial label and accessible name; not a visible heading.", validation: rule => rule.required() }),
    defineField({ name: "svg", title: "SVG source", type: "text", rows: 18,
      description: "Static SVG with a valid viewBox. Geometry is preserved; styles, scripts, links, images, IDs, and external resources are removed. Use the documented exhibit data-slot hooks for theme styling.",
      validation: rule => rule.required().max(100_000).custom(value => !value || /<svg[\s>]/i.test(value) || "Provide an SVG document with a viewBox."),
    }),
    defineField({ name: "caption", type: "text", rows: 2, validation: rule => rule.required() }),
    defineField({ name: "accessibleDescription", type: "text", rows: 3, description: "Describe the relationships or meaning of the illustration. Also supplied to the portfolio's AI context." }),
  ],
  preview: { select: { title: "title", subtitle: "caption" } },
});
