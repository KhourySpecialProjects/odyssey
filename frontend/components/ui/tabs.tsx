"use client";

import * as React from "react";
import Link from "next/link";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import { cn } from "@/lib/utils";

export type TabItem = {
  value: string;
  label: React.ReactNode;
  count?: number;
  /** Read after the count by screen readers, e.g. "unread" */
  countLabel?: string;
  disabled?: boolean;
};

const listClass =
  "flex gap-6 overflow-x-auto border-b [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";
const tabClass =
  "group inline-flex h-11 shrink-0 items-center gap-2 whitespace-nowrap border-b-2 border-transparent text-sm text-muted hover:text-fg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-55";
const activeClass =
  "data-[state=active]:border-accent data-[state=active]:font-semibold data-[state=active]:text-fg aria-[current=page]:border-accent aria-[current=page]:font-semibold aria-[current=page]:text-fg";

/** Hides the focus ring while a tab is focused by mouse or touch */
const pointerFocusClass = "data-[pointer-focus]:focus-visible:outline-none";

function clearPointerFocus(e: React.SyntheticEvent<HTMLElement>) {
  delete e.currentTarget.dataset.pointerFocus;
}

function Count({ count, countLabel }: { count?: number; countLabel?: string }) {
  if (count === undefined) return null;
  return (
    <span className="bg-muted text-muted group-data-[state=active]:bg-accent-soft group-data-[state=active]:text-accent-strong group-aria-[current=page]:bg-accent-soft group-aria-[current=page]:text-accent-strong rounded-full px-2 text-xs">
      {count}
      {countLabel && <span className="sr-only"> {countLabel}</span>}
    </span>
  );
}

export function Tabs({
  items,
  className,
  contentClassName = "mt-4",
  forceMount,
  "aria-label": ariaLabel,
  ...root
}: {
  "aria-label": string;
  items: (TabItem & { content: React.ReactNode })[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  className?: string;
  /** Classes for each tab's content; defaults to a top margin */
  contentClassName?: string;
  /** Keeps inactive panels mounted (hidden) so their state survives a tab switch */
  forceMount?: boolean;
}) {
  const uncontrolled =
    root.value === undefined && root.defaultValue === undefined;
  return (
    <TabsPrimitive.Root
      className={className}
      {...root}
      defaultValue={uncontrolled ? items[0]?.value : root.defaultValue}
    >
      <TabsPrimitive.List aria-label={ariaLabel} className={listClass}>
        {items.map((item) => (
          <TabsPrimitive.Trigger
            key={item.value}
            value={item.value}
            disabled={item.disabled}
            className={cn(tabClass, activeClass, pointerFocusClass)}
            // Radix focuses the tab from code on mouse down, which Chrome
            // treats as keyboard focus, so a click drew the focus ring.
            // The mark keeps the ring for keyboard focus only.
            onPointerDown={(e) => {
              e.currentTarget.dataset.pointerFocus = "";
            }}
            onKeyDown={clearPointerFocus}
            onBlur={clearPointerFocus}
          >
            {item.label}
            <Count count={item.count} countLabel={item.countLabel} />
          </TabsPrimitive.Trigger>
        ))}
      </TabsPrimitive.List>
      {items.map((item) => (
        <TabsPrimitive.Content
          key={item.value}
          value={item.value}
          forceMount={forceMount || undefined}
          // Radix leaves an empty `hidden` panel; a `flex` class would show it
          className={cn(contentClassName, "data-[state=inactive]:hidden")}
        >
          {item.content}
        </TabsPrimitive.Content>
      ))}
    </TabsPrimitive.Root>
  );
}

/** URL-driven tabs: plain links, no tab roles. */
export function TabLinks({
  items,
  value,
  className,
  "aria-label": ariaLabel,
}: {
  "aria-label": string;
  items: (Omit<TabItem, "disabled"> & { href: string })[];
  value: string;
  className?: string;
}) {
  return (
    <nav aria-label={ariaLabel} className={cn(listClass, className)}>
      {items.map((item) => (
        <Link
          key={item.value}
          href={item.href}
          aria-current={item.value === value ? "page" : undefined}
          className={cn(tabClass, activeClass)}
        >
          {item.label}
          <Count count={item.count} countLabel={item.countLabel} />
        </Link>
      ))}
    </nav>
  );
}
