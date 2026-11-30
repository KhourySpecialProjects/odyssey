import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import * as React from "react";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  // Focus is an outline, so it needs no ring-offset colour. The ::before widens the hit area.
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:translate-y-px motion-reduce:active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-[.55] disabled:shadow-none aria-disabled:cursor-not-allowed aria-disabled:pointer-events-none aria-disabled:opacity-[.55] aria-disabled:shadow-none",
  {
    variants: {
      variant: {
        brand:
          "bg-accent text-on-accent hover:bg-accent-hover active:bg-accent-active",
        outline:
          "border border-input bg-surface text-fg hover:bg-subtle aria-pressed:border-accent-soft-border aria-pressed:bg-accent-soft aria-pressed:text-accent-text",
        ghost:
          "text-fg hover:bg-subtle aria-pressed:bg-accent-soft aria-pressed:text-accent-text",
        destructive: "bg-danger-fill text-on-accent hover:bg-danger-fill-hover",
        "danger-ghost": "text-danger hover:bg-danger-soft",
        link: "text-accent-text underline-offset-4 hover:text-accent-text-hover hover:underline",
        /** @deprecated use "brand" */
        default:
          "bg-accent text-on-accent hover:bg-accent-hover active:bg-accent-active",
        /** @deprecated use "outline" */
        secondary:
          "border border-input bg-surface text-fg hover:bg-subtle aria-pressed:border-accent-soft-border aria-pressed:bg-accent-soft aria-pressed:text-accent-text",
      },
      size: {
        sm: "relative h-8 px-3 before:absolute before:-inset-1.5 before:content-['']",
        md: "h-10 px-4",
        lg: "h-12 px-6 text-base",
        icon: "h-10 w-10",
        "icon-sm":
          "relative h-8 w-8 before:absolute before:-inset-1.5 before:content-['']",
        /** @deprecated use "md" */
        default: "h-10 px-4",
        /** @deprecated use "sm" */
        xs: "relative h-8 px-3 before:absolute before:-inset-1.5 before:content-['']",
      },
      block: { true: "w-full", false: "" },
    },
    defaultVariants: {
      variant: "brand",
      size: "md",
      block: false,
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  after?: React.ReactElement<HTMLElement>;
  asChild?: boolean;
  before?: React.ReactElement<HTMLElement>;
  loading?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      after,
      asChild = false,
      before,
      children,
      className,
      variant,
      size,
      block,
      loading = false,
      ...props
    },
    ref,
  ) => {
    const useAsChild = asChild && React.isValidElement(children);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const asChildElement = children as React.ReactElement<any>;
    const Comp = asChild ? Slot : "button";

    const renderIcon = (icon: React.ReactElement<HTMLElement>) => {
      const Component = React.isValidElement(icon) ? Slot : "span";
      const iconClasses = cn(icon.props?.className, "w-4 h-4");
      return <Component className={iconClasses}>{icon}</Component>;
    };

    // A link can't be `disabled`, so asChild gets aria-disabled instead.
    const loadingProps = loading
      ? asChild
        ? { "aria-disabled": true, "aria-busy": true }
        : { disabled: true, "aria-busy": true }
      : {};
    const beforeIcon = loading ? (
      <Loader2 className="animate-spin motion-reduce:animate-none" />
    ) : (
      before
    );

    const innerContent = useAsChild ? (
      React.cloneElement(asChildElement, {
        className: cn(asChildElement.props.className, "gap-2"),
        children: (
          <>
            {beforeIcon ? renderIcon(beforeIcon) : null}
            {children && <>{asChildElement.props.children}</>}
            {after ? renderIcon(after) : null}
          </>
        ),
      })
    ) : (
      <>
        {beforeIcon ? renderIcon(beforeIcon) : null}
        {children && <>{children}</>}
        {after ? renderIcon(after) : null}
      </>
    );

    return (
      <>
        <Comp
          className={cn(buttonVariants({ variant, size, block, className }))}
          draggable={false}
          ref={ref}
          {...props}
          {...loadingProps}
        >
          {innerContent}
        </Comp>
      </>
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
