import { defineQuery } from "next-sanity";

export const PORTFOLIO_CONTEXT_QUERY = defineQuery(`{
  "siteSettings": *[_type == "siteSettings" && _id == "site-settings"][0]{
    identity{brandName}, modes{prompt{label, navigationLabel}, overview{label, navigationLabel}},
    navigation{colophonLabel},
    promptExperience{maxReceipts, invitation, invitationContinuation, idlePlaceholder, activePlaceholder, activeExamplePlaceholder, idleSelectLabel, activeSelectLabel, activeExampleSelectLabel, submitLabel, pendingLabel, starterQuestions[]{_key, question}}
  },
  "colophonSummary": *[_type == "page" && slug.current == "colophon"] | order(_updatedAt desc)[0]{
    title, subtitle,
    "sections": sections[]{_key, heading, anchorId},
    "plainText": select(count(sections) > 0 => array::join(sections[]{"text": heading + "\n\n" + coalesce(pt::text(body), "")}.text, "\n\n"), pt::text(body)),
    "technicalBlocks": select(count(sections) > 0 => sections[].body[], body)[_type in ["mermaidDiagram", "codeBlock"]]{_key, _type, caption, language, code},
    "tables": select(count(sections) > 0 => sections[].body[], body)[_type == "table"]{_key, caption, headers, rows[]{_key, cells}},
    "exhibits": select(count(sections) > 0 => sections[].body[], body)[_type == "svgExhibit"]{_key, title, caption, accessibleDescription}
  },
  "about": *[_type == "about" && _id == "about"][0]{
    _id, headline, intro, story, nextRole, advisory, contact,
    downloads[]{_key, label, description, "url": file.asset->url, "filename": file.asset->originalFilename}
  },
  "projects": *[_type == "project"] | order(order asc, title asc){
    _id, title, "slug": slug.current, subtitle, order, liveUrl, repoUrl, problem, architectureNotes,
    techStack[]->{_id, name, "slug": slug.current, category, iconKey}
  },
  "roles": *[_type == "role"] | order(order asc, company asc){
    _id, company, title, dateRange, order, roleSummary,
    technologies[]->{_id, name, "slug": slug.current, category, iconKey},
    achievements[]{_key, bullet, deepDive, tracks, includeInDefaultOverview,
      technologies[]->{_id, name, "slug": slug.current, category, iconKey}}
  },
  "education": *[_type == "education"] | order(order asc, institution asc){
    _id, institution, credential, fieldOfStudy, status, dateRange, summary, order
  },
  "courses": *[_type == "course"] | order(title asc){
    _id, courseCode, title, description, completionStatus, topics, reflection, sourceUrl,
    education->{_id, institution, credential, fieldOfStudy, status, dateRange}
  },
  "technologies": *[_type == "technology"] | order(category asc, name asc){_id, name, "slug": slug.current, category, iconKey}
}`);

export const COLOPHON_PAGE_QUERY = defineQuery(`
  *[_type == "page" && slug.current == "colophon"] | order(_updatedAt desc)[0]{
    _id, title, subtitle, eyebrow, "slug": slug.current, body,
    sections[]{_key, heading, anchorId, body},
    "plainText": select(count(sections) > 0 => array::join(sections[]{"text": heading + "\n\n" + coalesce(pt::text(body), "")}.text, "\n\n"), pt::text(body))
  }
`);

export const SITE_SETTINGS_QUERY = defineQuery(`
  *[_type == "siteSettings" && _id == "site-settings"][0]{
    identity{brandName}, modes{prompt{label, navigationLabel}, overview{label, navigationLabel}},
    navigation{colophonLabel},
    promptExperience{maxReceipts, invitation, invitationContinuation, idlePlaceholder, activePlaceholder, activeExamplePlaceholder, idleSelectLabel, activeSelectLabel, activeExampleSelectLabel, submitLabel, pendingLabel, starterQuestions[]{_key, question}}
  }
`);
