import { type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { INFO_CALLOUT } from "@/lib/callout-color";

const tones = {
  info: { box: INFO_CALLOUT, text: "text-info" },
  warning: {
    box: "bg-warning-soft border-warning-border",
    text: "text-warning",
  },
} as const;

/** Icon, bold title and body in a tinted box. */
export function Callout({
  tone,
  icon,
  title,
  role,
  className,
  children,
}: {
  tone: keyof typeof tones;
  icon: ReactNode;
  title: ReactNode;
  role?: "status" | "note";
  className?: string;
  children?: ReactNode;
}) {
  const t = tones[tone];
  return (
    <div
      role={role}
      className={cn(
        "text-ui text-fg flex gap-3 rounded-lg border px-4 py-3",
        t.box,
        className,
      )}
    >
      <span aria-hidden="true" className={cn("mt-0.5 shrink-0", t.text)}>
        {icon}
      </span>
      <div>
        <p className={cn("font-semibold", t.text)}>{title}</p>
        {children}
      </div>
    </div>
  );
}
