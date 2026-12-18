import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Menu } from "lucide-react";
import { DocsMarkdown } from "@/components/docs/docs-markdown";
import { DocsNav } from "@/components/docs/docs-nav";
import { readDocsPage } from "@/lib/docs/content";
import { docsHeadings, splitNextSteps } from "@/lib/docs/markdown";
import {
  docsNeighbours,
  docsSectionOf,
  findDocsPage,
} from "@/lib/docs/site-map";

type Props = { params: Promise<{ slug?: string[] }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const page = findDocsPage(slug);
  if (!page) return {};
  const { description } = await readDocsPage(page);
  return {
    title: page.slug.length ? `${page.title} · Docs` : "Docs",
    description,
  };
}

export default async function DocsRoute({ params }: Props) {
  const { slug } = await params;
  const page = findDocsPage(slug);
  if (!page) notFound();

  const { description, body } = await readDocsPage(page);
  const { main, nextSteps } = splitNextSteps(body);
  const headings = docsHeadings(body);
  const section = docsSectionOf(page.href);
  const { previous, next } = docsNeighbours(page.href);

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 py-6 md:px-8 md:py-10">
      <details className="group bg-surface mb-6 rounded-lg border md:hidden">
        <summary className="text-ui text-fg flex cursor-pointer list-none items-center gap-2 px-4 py-3 font-medium [&::-webkit-details-marker]:hidden">
          <Menu aria-hidden className="h-4 w-4" />
          Docs menu
        </summary>
        <div className="border-t px-2 py-4">
          <DocsNav current={page.href} />
        </div>
      </details>

      <div className="grid gap-10 md:grid-cols-[15rem_minmax(0,1fr)] xl:grid-cols-[15rem_minmax(0,1fr)_12rem]">
        <aside className="hidden md:block">
          <div className="bg-subtle sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto rounded-xl border p-3">
            <DocsNav current={page.href} />
          </div>
        </aside>

        <article className="min-w-0">
          {page.slug.length > 0 && (
            <nav aria-label="Breadcrumb" className="text-meta text-muted mb-3">
              <ol className="flex flex-wrap items-center gap-1.5">
                <li>
                  <Link href="/docs" className="hover:text-fg hover:underline">
                    Docs
                  </Link>
                </li>
                {section && (
                  <li className="flex items-center gap-1.5">
                    <span aria-hidden>/</span>
                    {section.title}
                  </li>
                )}
              </ol>
            </nav>
          )}
          <h1 className="text-title-sm md:text-title text-ink font-semibold tracking-tight">
            {page.title}
          </h1>
          {description && (
            <p className="text-card text-muted max-w-measure mt-3">
              {description}
            </p>
          )}

          <DocsMarkdown className="mt-8">{main}</DocsMarkdown>

          {nextSteps && (
            <section aria-labelledby="next-steps" className="mt-10">
              <h2
                id="next-steps"
                className="text-ink scroll-mt-28 text-xl font-semibold tracking-tight"
              >
                Next steps
              </h2>
              <DocsMarkdown cards={false} className="mt-3">
                {nextSteps}
              </DocsMarkdown>
            </section>
          )}

          {(previous || next) && (
            <nav
              aria-label="Previous and next pages"
              className="max-w-measure mt-12 grid gap-3 border-t pt-6 sm:grid-cols-2"
            >
              {previous && (
                <Link
                  href={previous.href}
                  className="hover:bg-subtle rounded-lg border p-4 transition-colors"
                >
                  <span className="text-meta text-muted flex items-center gap-1">
                    <ArrowLeft aria-hidden className="h-3.5 w-3.5" />
                    Previous
                  </span>
                  <span className="text-ui text-accent-text mt-1 block font-medium">
                    {previous.title}
                  </span>
                </Link>
              )}
              {next && (
                <Link
                  href={next.href}
                  className="hover:bg-subtle rounded-lg border p-4 text-right transition-colors sm:col-start-2"
                >
                  <span className="text-meta text-muted flex items-center justify-end gap-1">
                    Next
                    <ArrowRight aria-hidden className="h-3.5 w-3.5" />
                  </span>
                  <span className="text-ui text-accent-text mt-1 block font-medium">
                    {next.title}
                  </span>
                </Link>
              )}
            </nav>
          )}
        </article>

        {headings.length > 0 && (
          <aside className="hidden xl:block">
            <nav aria-label="On this page" className="sticky top-24">
              <p className="text-meta text-subtle mb-2 font-semibold tracking-wide uppercase">
                On this page
              </p>
              <ul className="space-y-1.5 border-l">
                {headings.map((h) => (
                  <li key={h.id}>
                    <a
                      href={`#${h.id}`}
                      className="text-ui text-muted hover:text-fg -ml-px block border-l border-transparent pl-3 hover:border-current"
                    >
                      {h.text}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </aside>
        )}
      </div>
    </div>
  );
}
