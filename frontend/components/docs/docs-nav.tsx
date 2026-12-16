import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { DOCS_SECTIONS } from "@/lib/docs/site-map";
import { cn } from "@/lib/utils";

/** The docs nav: seven sections, each collapsible, with the current page marked. */
export function DocsNav({ current }: { current: string }) {
  return (
    <nav aria-label="Docs">
      <ul className="space-y-4">
        {DOCS_SECTIONS.map((section) => (
          <li key={section.title}>
            <details open className="group">
              <summary className="text-meta text-subtle hover:text-fg flex cursor-pointer list-none items-center gap-1 rounded px-2 py-1 font-semibold tracking-wide uppercase [&::-webkit-details-marker]:hidden">
                <ChevronRight
                  aria-hidden
                  className="h-3.5 w-3.5 shrink-0 transition-transform group-open:rotate-90 motion-reduce:transition-none"
                />
                {section.title}
              </summary>
              <ul className="mt-1 space-y-0.5">
                {section.links.map((link) => {
                  const active = link.href === current;
                  return (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "text-ui block rounded-md py-1.5 pr-2 pl-6 transition-colors",
                          active
                            ? "bg-accent-soft text-accent-text font-medium"
                            : "text-muted hover:bg-subtle hover:text-fg",
                        )}
                      >
                        {link.title}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </details>
          </li>
        ))}
      </ul>
    </nav>
  );
}
