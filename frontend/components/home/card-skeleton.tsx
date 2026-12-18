import { Skeleton } from "../ui/skeleton";

/** Placeholder for a right-column card while it loads. */
export function CardSkeleton() {
  return (
    <div className="bg-raised rounded-xl border p-5 shadow-xs">
      <Skeleton className="mb-4 h-6 w-1/3" />
      <Skeleton className="mb-2 h-4 w-full" />
      <Skeleton className="h-4 w-2/3" />
    </div>
  );
}
