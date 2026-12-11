import { formatUnreadCount } from "@/lib/unread-count";

/**
 * The count pill at the end of a nav row; reads as ", N unread" in the link.
 * With `dot`, a small dot on the row's icon instead, for the collapsed
 * sidebar (ODY-1052): the link must be `relative` so the dot sits on it.
 */
export function UnreadBadge({
  count,
  dot = false,
}: {
  count: number;
  dot?: boolean;
}) {
  const text = formatUnreadCount(count);
  if (!text) return null;
  return (
    <>
      {dot ? (
        <span
          aria-hidden="true"
          data-testid="unread-dot"
          className="absolute top-2 left-[22px] h-2 w-2 rounded-full bg-[#287697] ring-2 ring-[#FCFCFD] dark:bg-[#4AABCF] dark:ring-slate-900"
        />
      ) : (
        <span
          aria-hidden="true"
          className="shrink-0 rounded-full bg-[#287697] px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-white dark:bg-[#4AABCF] dark:text-slate-900"
        >
          {text}
        </span>
      )}
      <span className="sr-only">, {count} unread</span>
    </>
  );
}
