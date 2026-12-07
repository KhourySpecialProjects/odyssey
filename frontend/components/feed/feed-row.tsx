import type { LiHTMLAttributes, ReactNode } from "react";
import { Check, RotateCcw } from "lucide-react";
import { cn, getInitials } from "@/lib/utils";
import { feedTimeDetail, feedTimeLabel } from "@/lib/feed-time";

// The activity list (Figma Home → "Activity", ODY-1031): one bordered list
// whose rows are split by dividers. Each row keeps its type's colour from the
// old cards, as a stripe on the left and a faint tint (lib/feed-colors.ts).

export const feedListClass = "bg-surface divide-y rounded-xl border";

/** One "Activity item": leading circle, a sentence, its time, then actions. */
export function FeedRow({
  leading,
  children,
  meta,
  footer,
  actions,
  onMarkRead,
  onMarkUnread,
  tone,
  className,
  ...li
}: {
  leading: ReactNode;
  /** The row's sentence */
  children: ReactNode;
  /** Under the sentence, usually the time */
  meta?: ReactNode;
  /** Buttons under the meta line, aligned with the sentence */
  footer?: ReactNode;
  /** At the row's end, before the read toggle */
  actions?: ReactNode;
  onMarkRead?: () => void;
  onMarkUnread?: () => void;
  /** The type's stripe and tint, from `feedColorFor(type).row` */
  tone?: string;
} & Omit<LiHTMLAttributes<HTMLLIElement>, "children">) {
  return (
    <li
      className={cn(
        // Rounded ends keep the tint inside the list's rounded border
        "group flex flex-wrap gap-x-3 px-5 py-3.5 first:rounded-t-xl last:rounded-b-xl",
        tone && cn("border-l-4 pl-4", tone),
        className,
      )}
      {...li}
    >
      {leading}
      <div className="min-w-0 flex-1">
        <div className="text-ui text-fg break-words">{children}</div>
        {meta && (
          <div className="text-meta text-muted mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-1">
            {meta}
          </div>
        )}
        {footer && <div className="mt-3 flex flex-wrap gap-2">{footer}</div>}
      </div>
      {/* On phones the actions take their own line under the sentence (pl-9
          plus the button's own padding lines its text up with the sentence),
          so they don't squeeze it; from sm up they sit at the row's end. */}
      {actions && (
        <div className="order-last mt-1 flex basis-full gap-1 pl-9 sm:order-none sm:-my-1 sm:basis-auto sm:items-start sm:pl-0">
          {actions}
        </div>
      )}
      {(onMarkRead || onMarkUnread) && (
        <div className="-my-1 flex shrink-0 items-start">
          {onMarkRead && (
            <ReadToggle label="Mark as read" onClick={onMarkRead}>
              <Check size={16} aria-hidden="true" />
            </ReadToggle>
          )}
          {onMarkUnread && (
            <ReadToggle label="Mark as unread" onClick={onMarkUnread}>
              <RotateCcw size={16} aria-hidden="true" />
            </ReadToggle>
          )}
        </div>
      )}
    </li>
  );
}

// Shown on hover or keyboard focus; always shown where there's no hover (phones).
function ReadToggle({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="text-muted hover:bg-subtle hover:text-fg focus-visible:outline-focus rounded-md p-1.5 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 focus-visible:outline focus-visible:outline-2 [@media(hover:hover)]:opacity-0"
    >
      {children}
    </button>
  );
}

/** The grey circle with a type icon, in the type's colour when given */
export function FeedRowIcon({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "bg-subtle text-muted flex size-8 shrink-0 items-center justify-center rounded-full border",
        className,
      )}
    >
      {children}
    </span>
  );
}

const AVATAR_TINTS = [
  "bg-avatar-brand-bg text-avatar-brand-fg",
  "bg-avatar-indigo-bg text-avatar-indigo-fg",
  "bg-avatar-emerald-bg text-avatar-emerald-fg",
  "bg-avatar-amber-bg text-avatar-amber-fg",
];

/** A person's initials, tinted by their id so a person keeps one colour */
export function FeedRowAvatar({ id, name }: { id: number; name: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "text-label flex size-8 shrink-0 items-center justify-center rounded-full font-semibold",
        AVATAR_TINTS[Math.abs(id) % AVATAR_TINTS.length],
      )}
    >
      {getInitials(name).slice(0, 2)}
    </span>
  );
}

/** "Today, 9:10 AM" with the full date on hover */
export function FeedTime({
  value,
  zone,
  dateOnly,
}: {
  value: Date | string | undefined | null;
  zone?: string;
  dateOnly?: boolean;
}) {
  const detail = feedTimeDetail(value, { zone, dateOnly });
  if (!detail) return null;
  return (
    // "Today" can flip at midnight between the server render and hydration
    <time dateTime={detail.iso} title={detail.title} suppressHydrationWarning>
      {feedTimeLabel(value, { zone, dateOnly })}
    </time>
  );
}

/** A name in a row's sentence that opens its popup */
export function FeedName({
  onClick,
  children,
}: {
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-fg focus-visible:outline-focus rounded-sm font-medium hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      {children}
    </button>
  );
}
