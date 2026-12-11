"use client";

import { Tabs } from "@/components/ui/tabs";

/** @deprecated use `Tabs` from `@/components/ui/tabs`. */
export function AdminSelector({
  content,
}: {
  content: Record<string, React.ReactNode>;
}) {
  const items = Object.entries(content).map(([key, node]) => ({
    value: key,
    label: key,
    content: node,
  }));
  return <Tabs aria-label="Sections" items={items} />;
}
