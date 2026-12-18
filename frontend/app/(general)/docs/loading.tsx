import { Skeleton } from "@/components/ui/skeleton";

/**
 * Shown in the content column while a docs page loads. Keep this file even
 * though pages load fast: it gives each docs page its own loading boundary.
 * Without one, a nav click waits inside the root boundary for the streamed
 * page, and the React that Next 15.5 bundles can drop the wake-up for that
 * wait, so the URL never changes (fixed in the React bundled with Next 16.3).
 * It fades in after a beat, so quick loads don't flash.
 */
export default function DocsLoading() {
  return (
    <div
      role="status"
      aria-label="Loading page"
      className="animate-in fade-in fill-mode-both max-w-measure space-y-4 delay-150 duration-300"
    >
      <Skeleton className="h-4 w-32" />
      <Skeleton className="h-9 w-2/3" />
      <Skeleton className="h-5 w-full" />
      <div className="space-y-3 pt-6">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-11/12" />
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
      </div>
    </div>
  );
}
