import type { StructureResolver } from "sanity/structure";

export const structure: StructureResolver = (S) => S.list().title("Portfolio").items([
  S.listItem().title("Site Settings").child(S.document().schemaType("siteSettings").documentId("site-settings")),
  S.listItem().title("About Joe").child(S.document().schemaType("about").documentId("about")),
  S.listItem().title("Making of joestein.dev").child(S.document().schemaType("page").documentId("page-colophon")),
  S.listItem().title("Other pages").child(S.documentTypeList("page").title("Other pages")
    .filter('_type == "page" && _id != "page-colophon" && slug.current != "colophon"')),
  S.listItem().title("Education").schemaType("education").child(
    S.documentTypeList("education").title("Institutions").child(educationId =>
      S.list().title("Education and courses").items([
        S.listItem().title("Education details").child(S.document().schemaType("education").documentId(educationId)),
        S.listItem().title("Courses").schemaType("course").child(S.documentTypeList("course").title("Courses")
          .filter('_type == "course" && education._ref == $educationId').params({ educationId })
          .initialValueTemplates([S.initialValueTemplateItem("course-for-education", { educationId })])),
      ]))),
  S.divider(),
  ...S.documentTypeListItems().filter((item) => !["about", "page", "siteSettings", "education"].includes(item.getId() ?? "")),
]);
