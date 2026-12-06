import { PortableText, type PortableTextComponents } from "@portabletext/react";
import Link from "next/link";
import type { COLOPHON_PAGE_QUERY_RESULT, Table } from "@/sanity.types";
import { MermaidDiagram } from "./mermaid-diagram";
import { SectionLink } from "./section-link";
import { ArticleActions } from "./article-actions";
import { SvgExhibit } from "./svg-exhibit";
import { BrandBanner } from "./brand-banner";

export type ColophonPage = NonNullable<COLOPHON_PAGE_QUERY_RESULT>;

function ArticleTable({ value }: { value: Table }) {
  return <table data-slot="colophon-table">
    <caption data-slot="colophon-table-caption">{value.caption}</caption>
    <thead data-slot="colophon-table-head"><tr data-slot="colophon-table-row">
      {(value.headers ?? []).map((header, column) => <th key={column} scope="col" data-slot="colophon-table-heading">{header}</th>)}
    </tr></thead>
    <tbody data-slot="colophon-table-body">{(value.rows ?? []).map(row => <tr key={row._key} data-slot="colophon-table-row">
      {(row.cells ?? []).map((cell, column) => <td key={column} data-slot="colophon-table-cell">{cell}</td>)}
    </tr>)}</tbody>
  </table>;
}

export function editorialHref(value: unknown) {
  if (typeof value !== "string") return undefined;
  if (/^(\/(?!\/)|#)/.test(value) && !/[\\\u0000-\u0020]/.test(value)) return value;
  try { return ["https:", "http:", "mailto:"].includes(new URL(value).protocol) ? value : undefined; }
  catch { return undefined; }
}

const components = {
  block: {
    normal: ({ children }) => <p data-slot="colophon-paragraph">{children}</p>,
    h2: ({ children }) => <h2 data-slot="colophon-h2">{children}</h2>,
    h3: ({ children }) => <h3 data-slot="colophon-h3">{children}</h3>,
    h4: ({ children }) => <h4 data-slot="colophon-h4">{children}</h4>,
    blockquote: ({ children }) => <blockquote data-slot="colophon-quote">{children}</blockquote>,
  },
  list: {
    bullet: ({ children }) => <ul data-slot="colophon-list">{children}</ul>,
    number: ({ children }) => <ol data-slot="colophon-list">{children}</ol>,
  },
  listItem: ({ children }) => <li data-slot="colophon-list-item">{children}</li>,
  marks: {
    code: ({ children }) => <code data-slot="inline-code">{children}</code>,
    link: ({ value, children }) => {
      const href = editorialHref(value?.href);
      return href ? <a data-slot="colophon-text-link" href={href}>{children}</a> : <>{children}</>;
    },
  },
  types: {
    svgExhibit: ({ value }) => <SvgExhibit value={value} />,
    table: ({ value }) => <ArticleTable value={value} />,
    mermaidDiagram: ({ value }) => <MermaidDiagram code={value.code ?? ""} caption={value.caption} />,
    codeBlock: ({ value }) => <figure data-slot="code-figure">
      {value.language && <figcaption data-slot="code-caption">{value.language}</figcaption>}
      <pre data-slot="code-block"><code>{value.code}</code></pre>
    </figure>,
  },
} satisfies PortableTextComponents;

export function ColophonContent({ page }: { page: ColophonPage }) {
  const sections = (page.sections ?? []).map(section => ({ ...section,
    anchorId: section.anchorId || `section-${section._key}`, heading: section.heading || "Section",
  }));
  const closingBody = sections.at(-1)?.body ?? page.body;
  const closingBlock = closingBody?.at(-1);
  const articleComponents: PortableTextComponents = {
    ...components,
    block: {
      ...components.block,
      normal: ({ children, value }) => <p data-slot="colophon-paragraph">{children}
        {value._key === closingBlock?._key && <ArticleActions title={page.title ?? "Making of joestein.dev"} />}
      </p>,
    },
  };
  return <article data-slot="colophon-article">
    <header data-slot="colophon-introduction">
      {page.eyebrow && <p data-slot="colophon-eyebrow">{page.eyebrow}</p>}
      <h1 data-slot="colophon-title">{page.title}</h1>
      {page.subtitle && <p data-slot="colophon-subtitle">{page.subtitle}</p>}
    </header>
    {sections.length > 0 ? <>
      <nav aria-label="Article contents" data-slot="colophon-toc">
        <h2 data-slot="colophon-toc-heading">On this page</h2>
        <ul data-slot="colophon-toc-list" role="list">{sections.map(section => <li key={section._key} data-slot="colophon-toc-item">
          <a href={`#${section.anchorId}`} data-slot="colophon-toc-link">{section.heading}</a>
        </li>)}</ul>
      </nav>
      {sections.map(section => <section key={section._key} aria-labelledby={section.anchorId} data-slot="colophon-section">
        <header data-slot="colophon-section-heading">
          <h2 id={section.anchorId} tabIndex={-1} data-slot="colophon-h2">{section.heading}</h2>
          <SectionLink anchorId={section.anchorId} heading={section.heading} />
        </header>
        {section.body?.length ? <PortableText value={section.body} components={section._key === sections.at(-1)?._key ? articleComponents : components} /> : null}
      </section>)}
    </> : page.body?.length ? <PortableText value={page.body} components={articleComponents} /> : <p data-slot="colophon-paragraph">Engineering notes are being prepared.</p>}
    <BrandBanner />
    <footer data-slot="colophon-footer"><Link href="/?mode=prompt" prefetch={false}>Ask Joe’s portfolio a question</Link></footer>
  </article>;
}
