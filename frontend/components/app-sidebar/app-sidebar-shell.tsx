"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import {
  IconLayoutSidebarLeftCollapse,
  IconLayoutSidebarLeftExpand,
} from "@tabler/icons-react";
import { cn } from "@/lib/utils";
import { useHeaderOffset } from "@/hooks/use-header-offset";
import { FeedLeftNav } from "@/components/feed/feed-left-nav";
import { RailTooltip } from "./rail-tooltip";
import { sidebarCookie, sidebarModeFor } from "./sidebar-mode";

const SIDEBAR_ID = "app-sidebar";

/**
 * Home's left sidebar on every signed-in page, collapsible to an icon rail
 * (ODY-1052). It is fixed under the site header and stops at the footer.
 * The page beside it is padded by `--app-sidebar-w`, which fixed side menus
 * further in (Admin, Settings) also use to sit next to it. Below md there is
 * no sidebar and the variable is unset.
 */
export function AppSidebarShell({
  userId,
  defaultCollapsed,
  countSync,
  children,
}: {
  userId: number;
  /** The remembered choice, read from the cookie on the server */
  defaultCollapsed: boolean;
  /** Streams in the My Feed unread count without holding up the page */
  countSync?: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const mode = sidebarModeFor(pathname);
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  // Expanding the rail beside Admin or Settings isn't remembered
  const [railOpen, setRailOpen] = useState(false);
  const [onRail, setOnRail] = useState(mode === "rail");
  if (onRail !== (mode === "rail")) {
    setOnRail(mode === "rail");
    setRailOpen(false);
  }

  const shown = mode !== "hidden";
  const expanded = mode === "rail" ? railOpen : !collapsed;
  const { top } = useHeaderOffset();
  const sidebarRef = useRef<HTMLDivElement>(null);

  // Stop at the footer, as the page scrolls it into view
  useEffect(() => {
    if (!shown) return;
    const update = () => {
      const sidebar = sidebarRef.current;
      const footer = document.querySelector<HTMLElement>("footer");
      if (!sidebar || !footer) return;
      const footerTop = footer.getBoundingClientRect().top;
      sidebar.style.bottom = `${Math.max(0, window.innerHeight - footerTop)}px`;
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    // A new page or late content moves the footer without a scroll
    const observer = new ResizeObserver(update);
    observer.observe(document.body);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      observer.disconnect();
    };
  }, [shown, pathname]);

  const toggle = () => {
    if (mode === "rail") {
      setRailOpen((open) => !open);
      return;
    }
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = sidebarCookie(next);
  };

  const toggleLabel = expanded ? "Collapse sidebar" : "Expand sidebar";
  const ToggleIcon = expanded
    ? IconLayoutSidebarLeftCollapse
    : IconLayoutSidebarLeftExpand;

  return (
    <div
      data-app-sidebar={!shown ? "hidden" : expanded ? "expanded" : "collapsed"}
      className={cn(
        "flex flex-grow flex-col",
        shown &&
          "transition-[padding-left] duration-200 ease-out motion-reduce:transition-none md:pl-[var(--app-sidebar-w)]",
        shown &&
          (expanded
            ? "md:[--app-sidebar-w:260px]"
            : "md:[--app-sidebar-w:4rem]"),
      )}
    >
      {countSync}
      {shown && (
        <div
          id={SIDEBAR_ID}
          ref={sidebarRef}
          className={cn(
            "fixed left-0 z-40 hidden flex-col overflow-hidden border-r border-[#D0D5DD] bg-[#FCFCFD] transition-[width] duration-200 ease-out motion-reduce:transition-none md:flex dark:border-slate-700 dark:bg-slate-900",
            expanded ? "w-[260px]" : "w-16",
          )}
          style={{ top }}
        >
          <FeedLeftNav userId={userId} collapsed={!expanded} />
          <div className="border-t border-[#D0D5DD] p-3 dark:border-slate-700">
            <RailTooltip label={toggleLabel} enabled={!expanded}>
              <button
                type="button"
                onClick={toggle}
                aria-expanded={expanded}
                aria-controls={SIDEBAR_ID}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-[#475569] transition-colors hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-[#287697] focus-visible:outline-none dark:text-slate-400 dark:hover:bg-slate-800 dark:focus-visible:ring-[#4AABCF]"
              >
                <ToggleIcon
                  aria-hidden="true"
                  className="h-4 w-4 shrink-0"
                  stroke={1.75}
                />
                <span
                  className={
                    expanded ? "truncate whitespace-nowrap" : "sr-only"
                  }
                >
                  {toggleLabel}
                </span>
              </button>
            </RailTooltip>
          </div>
        </div>
      )}
      {children}
    </div>
  );
}
