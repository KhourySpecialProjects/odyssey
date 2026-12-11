"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface ResponsiveDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: "md" | "lg";
  returnFocusRef?: React.RefObject<HTMLElement | null>;
  className?: string;
}

/**
 * Radix only restores focus to its own Trigger, and these dialogs are
 * controlled, so remember the opener and refocus it (or returnFocusRef) on close.
 */
export function useReturnFocus(
  open: boolean,
  returnFocusRef?: React.RefObject<HTMLElement | null>,
) {
  const opener = React.useRef<HTMLElement | null>(null);
  React.useLayoutEffect(() => {
    if (open) opener.current = document.activeElement as HTMLElement | null;
  }, [open]);
  return (event: Event) => {
    const target = [returnFocusRef?.current, opener.current].find(
      (el) => el?.isConnected,
    );
    if (target) {
      event.preventDefault();
      target.focus();
    }
  };
}

// One Radix dialog restyled by breakpoint: bottom sheet below md, centred from md.
export function ResponsiveDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  size = "md",
  returnFocusRef,
  className,
}: ResponsiveDialogProps) {
  const onCloseAutoFocus = useReturnFocus(open, returnFocusRef);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onCloseAutoFocus={onCloseAutoFocus}
        className={cn(
          "max-md:data-[state=closed]:slide-out-to-bottom max-md:data-[state=open]:slide-in-from-bottom max-md:data-[state=closed]:slide-out-to-left-0 max-md:data-[state=open]:slide-in-from-left-0 max-md:data-[state=closed]:zoom-out-100 max-md:data-[state=open]:zoom-in-100 max-md:top-auto max-md:bottom-0 max-md:left-0 max-md:max-h-[86vh] max-md:w-full max-md:max-w-none max-md:translate-x-0 max-md:translate-y-0 max-md:rounded-t-2xl max-md:rounded-b-none",
          "md:w-[min(480px,100vw-32px)] md:max-w-none",
          size === "lg" && "md:w-[min(560px,100vw-32px)]",
          className,
        )}
      >
        <div
          aria-hidden="true"
          className="bg-muted mx-auto -mt-1 h-1 w-10 rounded-full md:hidden"
        />
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description != null && (
            <DialogDescription>{description}</DialogDescription>
          )}
        </DialogHeader>
        {children}
        {footer && <DialogFooter>{footer}</DialogFooter>}
      </DialogContent>
    </Dialog>
  );
}
