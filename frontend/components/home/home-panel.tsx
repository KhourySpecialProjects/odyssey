import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** The right-column card shell: a title, an optional action and a body. */
export function HomePanel({
  title,
  action,
  className,
  children,
}: {
  title: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      className={cn("bg-raised rounded-xl border p-5 shadow-xs", className)}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-section text-ink font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
