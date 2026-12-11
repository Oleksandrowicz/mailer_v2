import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/empty-state";
import { cn } from "@/lib/cn";

/** Suspense fallback for the journal tile while the query string resolves. */
export function JournalSkeleton({ className }: { className?: string }) {
  return (
    <Card className={cn("p-6", className)} aria-busy="true" aria-label="Завантаження журналу">
      <Skeleton className="size-10 rounded-tile" />
      <div className="mt-6 grid gap-3">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-11 w-full" />
        ))}
      </div>
    </Card>
  );
}
