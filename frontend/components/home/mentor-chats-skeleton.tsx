import { Skeleton } from "@/components/ui/skeleton";

/** Placeholder rows and Ask box while the Mentor chats load. */
export function MentorChatsSkeleton() {
  return (
    <div data-testid="mentor-chats-skeleton" className="flex flex-col gap-4">
      <div className="space-y-2">
        <Skeleton className="h-6 w-48" />
        {[0, 1].map((i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
      <div className="bg-subtle space-y-2 rounded-lg border p-4">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
      </div>
    </div>
  );
}
