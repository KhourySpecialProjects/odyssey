import { Skeleton } from "@/components/ui/skeleton";

/** Same footprint as the hero card while it loads. */
export function HeroSkeleton() {
  return (
    <div
      data-testid="hero-skeleton"
      className="bg-raised mb-6 flex shrink-0 flex-col overflow-hidden rounded-lg border sm:flex-row"
    >
      <Skeleton className="h-40 rounded-none sm:h-auto sm:min-h-[200px] sm:w-[55%]" />
      <div className="flex flex-1 flex-col gap-3 p-5">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-6 w-2/3" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-1.5 w-full" />
        <Skeleton className="h-10 w-36" />
      </div>
    </div>
  );
}
