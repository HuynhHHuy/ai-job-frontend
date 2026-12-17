import { Suspense } from "react";
import { JobSearchView } from "@/components/jobs/job-search-view";

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-48 animate-pulse rounded bg-muted" />
          <div className="h-36 animate-pulse rounded-lg bg-muted/40" />
        </div>
      }
    >
      <JobSearchView />
    </Suspense>
  );
}
