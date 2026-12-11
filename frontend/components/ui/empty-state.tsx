import { type ReactNode } from "react";
import { cn } from "@/lib/utils";

export function EmptyState({
  icon,
  title,
  message,
  action,
  className,
}: {
  icon: ReactNode;
  title: string;
  message?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border py-16 text-center",
        className,
      )}
    >
      <div className="bg-surface mb-4 flex h-14 w-14 items-center justify-center rounded-full border">
        {icon}
      </div>
      <p className="text-fg text-base font-medium">{title}</p>
      {message != null && message !== "" && (
        <p className="text-muted mt-1 text-sm">{message}</p>
      )}
      {action != null && <div className="mt-4">{action}</div>}
    </div>
  );
}
