import { Suspense } from "react";
import { JobDetailView } from "@/components/jobs/job-detail-view";

async function JobDetailLoader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <JobDetailView jobId={id} />;
}

export default function JobDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-1/2 animate-pulse rounded bg-muted" />
          <div className="h-32 animate-pulse rounded-lg bg-muted/50" />
          <div className="h-48 animate-pulse rounded-lg bg-muted/50" />
        </div>
      }
    >
      <JobDetailLoader params={params} />
    </Suspense>
  );
}
