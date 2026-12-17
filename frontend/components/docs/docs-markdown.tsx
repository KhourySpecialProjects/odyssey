import Image from "next/image";
import Link from "next/link";
import Markdown, { type Components, type ExtraProps } from "react-markdown";
import remarkGfm from "remark-gfm";
import { slugify } from "@/lib/docs/markdown";
import { DOCS_IMAGES } from "@/lib/docs/site-map";
import { cn } from "@/lib/utils";

type HastNode = NonNullable<ExtraProps["node"]>["children"][number];

function nodeText(node: HastNode | ExtraProps["node"]): string {
  if (!node) return "";
  if (node.type === "text") return node.value;
  return "children" in node ? node.children.map(nodeText).join("") : "";
}

type LinkCard = { href: string; title: string; description: string };

/**
 * A list whose every item is `[Title](/path): One sentence.` shows as link
 * cards (hub pages are built from these). Anything else stays a list.
 */
function linkCards(list: ExtraProps["node"]): LinkCard[] | null {
  const items = list?.children.filter((c) => c.type === "element") ?? [];
  if (!items.length) return null;
  const cards: LinkCard[] = [];
  for (const item of items) {
    if (item.type !== "element" || item.tagName !== "li") return null;
    let inline = item.children.filter(
      (c) => !(c.type === "text" && !c.value.trim()),
    );
    const only = inline[0];
    if (inline.length === 1 && only.type === "element" && only.tagName === "p")
      inline = only.children;
    const [first, ...rest] = inline;
    if (first?.type !== "element" || first.tagName !== "a") return null;
    const href = String(first.properties.href ?? "");
    const after = rest.map(nodeText).join("");
    if (!href.startsWith("/") || !after.startsWith(":")) return null;
    cards.push({
      href,
      title: nodeText(first),
      description: after.replace(/^:\s*/, ""),
    });
  }
  return cards;
}

function DocsLink({
  href = "",
  children,
}: {
  href?: string;
  children?: React.ReactNode;
}) {
  if (href.startsWith("/") || href.startsWith("#"))
    return <Link href={href}>{children}</Link>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

function makeComponents(cards: boolean): Components {
  return {
    h2: ({ node, children }) => (
      <h2 id={slugify(nodeText(node))} className="scroll-mt-28">
        {children}
      </h2>
    ),
    a: ({ href, children }) => <DocsLink href={href}>{children}</DocsLink>,
    img: ({ src, alt }) => {
      const size = typeof src === "string" ? DOCS_IMAGES[src] : undefined;
      if (typeof src !== "string" || !size) return null;
      return (
        <Image
          src={src}
          alt={alt ?? ""}
          width={size.width}
          height={size.height}
          unoptimized
          className="bg-surface h-auto w-auto max-w-full rounded-lg border shadow-sm"
        />
      );
    },
    blockquote: ({ children }) => (
      <div
        role="note"
        className="not-prose border-info-border bg-info-soft text-fg text-ui my-6 rounded-lg border px-4 py-3 [&_code]:font-mono [&_p]:my-0 [&_strong]:font-semibold"
      >
        {children}
      </div>
    ),
    table: ({ children }) => (
      <div className="my-6 overflow-x-auto">
        <table className="my-0">{children}</table>
      </div>
    ),
    ul: ({ node, children }) => {
      const found = cards ? linkCards(node) : null;
      if (!found) return <ul>{children}</ul>;
      return (
        <ul className="not-prose my-6 grid gap-3 sm:grid-cols-2">
          {found.map((card) => (
            <li key={card.href}>
              <Link
                href={card.href}
                className="group bg-surface hover:border-accent hover:bg-subtle focus-visible:ring-focus block h-full rounded-lg border p-4 shadow-xs transition-colors focus-visible:ring-2 focus-visible:outline-none"
              >
                <span className="text-ui text-accent-text block font-semibold group-hover:underline">
                  {card.title}
                </span>
                <span className="text-ui text-muted mt-1 block">
                  {card.description}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      );
    },
  };
}

const WITH_CARDS = makeComponents(true);
const PLAIN = makeComponents(false);

/** A docs page's Markdown, styled for reading. `cards` turns link lists into cards. */
export function DocsMarkdown({
  children,
  cards = true,
  className,
}: {
  children: string;
  cards?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "prose prose-slate dark:prose-invert prose-headings:text-ink prose-headings:tracking-tight prose-a:text-accent-text prose-a:underline-offset-2 prose-code:before:content-none prose-code:after:content-none prose-code:font-normal prose-th:text-left max-w-measure",
        className,
      )}
    >
      <Markdown
        remarkPlugins={[remarkGfm]}
        components={cards ? WITH_CARDS : PLAIN}
      >
        {children}
      </Markdown>
    </div>
  );
}
