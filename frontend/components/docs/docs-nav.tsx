import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { DOCS_SECTIONS } from "@/lib/docs/site-map";
import { cn } from "@/lib/utils";

/**
 * The docs nav: seven sections, each collapsible, with the current page marked.
 * It sits on bg-subtle on wide screens, so section titles use text-muted
 * (text-subtle is below 4.5:1 there) and hovers use bg-muted.
 */
export function DocsNav({ current }: { current: string }) {
  return (
    <nav aria-label="Docs">
      <ul className="space-y-3">
        {DOCS_SECTIONS.map((section) => (
          <li key={section.title}>
            <details open className="group">
              <summary className="text-meta text-muted hover:text-fg flex cursor-pointer list-none items-center gap-1 rounded px-2 py-1 font-semibold tracking-wide uppercase [&::-webkit-details-marker]:hidden">
                <ChevronRight
                  aria-hidden
                  className="h-3.5 w-3.5 shrink-0 transition-transform group-open:rotate-90 motion-reduce:transition-none"
                />
                {section.title}
              </summary>
              <ul className="mt-0.5">
                {section.links.map((link) => {
                  const active = link.href === current;
                  return (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "text-ui block rounded-md border py-1 pr-2 pl-6 leading-snug transition-colors",
                          active
                            ? "bg-surface text-accent-text font-medium shadow-sm"
                            : "text-muted hover:bg-muted hover:text-fg border-transparent",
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
