import * as React from "react";
import { cva } from "class-variance-authority";
import { cn } from "@/lib/utils";
import type { FocusArea } from "@/types";

const base = "inline-flex h-6 items-center whitespace-nowrap border";

const statusTones = {
  review: "border-info-border bg-info-soft text-info",
  changes: "border-warning-border bg-warning-soft text-warning",
  published: "border-success-border bg-success-soft text-success",
  overdue: "border-danger-border bg-danger-soft text-danger",
  neutral: "bg-subtle text-muted",
  live: "border-dashed border-info-border bg-transparent text-info",
} as const;

const focusDots = {
  personal: "bg-fa-personal",
  professional: "bg-fa-professional",
  technical: "bg-fa-technical",
} as const;

/** @deprecated use the status, focus or tag variants */
const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs transition-colors",
  {
    variants: {
      variant: {
        default: "border-transparent bg-accent text-on-accent",
        secondary: "border-transparent bg-subtle text-fg",
        destructive: "border-transparent bg-danger-fill text-white",
        outline: "border text-fg",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export type BadgeProps = React.HTMLAttributes<HTMLSpanElement> &
  (
    | {
        variant: "status";
        tone: keyof typeof statusTones;
      }
    | { variant: "focus"; area: FocusArea }
    | { variant: "tag" }
    // @deprecated, restyled with tokens
    | { variant?: "default" | "secondary" | "outline" | "destructive" }
  );

function Badge(props: BadgeProps) {
  if (props.variant === "status") {
    const { variant: _v, tone, className, ...rest } = props;
    return (
      <span
        className={cn(
          base,
          "rounded-full px-2 text-xs",
          statusTones[tone],
          className,
        )}
        {...rest}
      />
    );
  }
  if (props.variant === "focus") {
    const { variant: _v, area, className, children, ...rest } = props;
    return (
      <span
        className={cn(
          base,
          "text-muted gap-2 border-transparent text-xs font-medium",
          className,
        )}
        {...rest}
      >
        <span
          aria-hidden="true"
          className={cn("size-2 shrink-0 rounded-full", focusDots[area])}
        />
        {children}
      </span>
    );
  }
  if (props.variant === "tag") {
    const { variant: _v, className, ...rest } = props;
    return (
      <span
        className={cn(base, "text-muted rounded-md px-2 text-xs", className)}
        {...rest}
      />
    );
  }
  const { variant, className, ...rest } = props;
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...rest} />
  );
}

export { Badge, badgeVariants };
