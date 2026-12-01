"use client";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { NavItem } from "@/types";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** Whether the item is the current section: href's path, or its activePrefix. */
export function isNavItemActive(item: NavItem, pathname: string): boolean {
  const path = item.href.split("?")[0];
  return (
    pathname === path ||
    pathname.startsWith(`${path}/`) ||
    (!!item.activePrefix && pathname.startsWith(item.activePrefix))
  );
}

const linkStyles = {
  bar: {
    base: "flex items-center gap-1.5 rounded-md px-1 py-2 text-ui font-medium transition-colors duration-fast",
    active: "text-accent-text font-semibold",
    idle: "text-muted hover:text-fg",
  },
  menu: {
    base: "flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-body font-medium transition-colors duration-fast",
    active: "bg-accent-soft text-accent-text font-semibold",
    idle: "text-fg hover:bg-subtle",
  },
} as const;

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

  return (
    <ul
      className={cn(
        "flex",
        variant === "bar" ? "items-center gap-6" : "flex-col gap-1",
        className,
      )}
    >
      {items.map((item) => {
        const active = isNavItemActive(item, pathname);
        const count = counts?.[item.href];
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onLinkClick}
              aria-current={active ? "page" : undefined}
              className={cn(styles.base, active ? styles.active : styles.idle)}
            >
              {item.label}
              {!!count && (
                <Badge variant="status" tone="review" className="h-5 px-1.5">
                  {count}
                  <span className="sr-only"> waiting</span>
                </Badge>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
