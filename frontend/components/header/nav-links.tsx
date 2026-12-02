"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { NavItem } from "@/types";

/** Whether the item is the current section: href's path, or its activePrefix. */
export function isNavItemActive(item: NavItem, pathname: string): boolean {
  const path = item.href.split("?")[0];
  return (
    pathname === path ||
    pathname.startsWith(`${path}/`) ||
    (!!item.activePrefix && pathname.startsWith(item.activePrefix))
  );
}

// Figma "Nav item": muted medium text; active is semibold with a 2px teal underline.
const linkStyles = {
  bar: {
    base: "flex items-center gap-1 text-ui transition-colors duration-fast",
    active: "text-fg font-semibold",
    idle: "text-muted hover:text-fg font-medium",
  },
  menu: {
    base: "flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-body font-medium transition-colors duration-fast",
    active: "bg-accent-soft text-accent-text font-semibold",
    idle: "text-fg hover:bg-subtle",
  },
} as const;

const focusCls =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

/** Figma "Count badge": a small teal count, e.g. the Review queue. */
function CountBadge({ count }: { count: number }) {
  return (
    <span className="bg-accent text-on-accent text-label inline-flex min-w-[18px] items-center justify-center rounded-full px-1.5 font-semibold">
      {count}
      <span className="sr-only"> waiting</span>
    </span>
  );
}

/** The arrow beside a section: its pages, in a menu. */
function SectionMenu({ item }: { item: NavItem }) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`More in ${item.label}`}
          className={cn(
            "text-muted hover:text-fg duration-fast rounded p-0.5 transition-colors",
            focusCls,
          )}
        >
          <ChevronDown aria-hidden className="h-3.5 w-3.5" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-48">
        {item.menu!.map((page) => (
          <DropdownMenuItem key={page.href} asChild>
            <Link href={page.href}>{page.label}</Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function NavLinks({
  items,
  variant = "bar",
  counts,
  className,
  onLinkClick,
}: {
  items: NavItem[];
  /** "bar" for the desktop top bar, "menu" for the phone slide-out menu */
  variant?: "bar" | "menu";
  /** A count to show beside a link, keyed by href (the Review queue) */
  counts?: Record<string, number | null | undefined>;
  className?: string;
  onLinkClick?: () => void;
}) {
  const pathname = usePathname();
  const styles = linkStyles[variant];
  const bar = variant === "bar";

  return (
    <ul
      className={cn(
        "flex",
        bar ? "items-stretch gap-1" : "flex-col gap-1",
        className,
      )}
    >
      {items.map((item) => {
        const active = isNavItemActive(item, pathname);
        const count = counts?.[item.href];
        return (
          <li
            key={item.href}
            className={cn(
              bar && "flex h-16 items-center gap-1 border-b-2 px-3 pt-0.5",
              bar && (active ? "border-accent" : "border-transparent"),
            )}
          >
            <Link
              href={item.href}
              onClick={onLinkClick}
              aria-current={active ? "page" : undefined}
              className={cn(
                styles.base,
                active ? styles.active : styles.idle,
                bar && cn("rounded", focusCls),
              )}
            >
              {item.label}
              {!!count && <CountBadge count={count} />}
            </Link>
            {bar && !!item.menu?.length && <SectionMenu item={item} />}
          </li>
        );
      })}
    </ul>
  );
}
