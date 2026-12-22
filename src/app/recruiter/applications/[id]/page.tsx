import { Suspense } from "react";
import { ApplicationDetailView } from "@/components/recruiter/application-detail-view";
import { RecruiterGuard } from "@/components/recruiter/recruiter-guard";

async function ApplicationLoader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <RecruiterGuard>
      <ApplicationDetailView key={id} applicationId={id} />
    </RecruiterGuard>
  );
}

export default function RecruiterApplicationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={<div className="h-96 animate-pulse rounded-lg bg-muted/40" />}
    >
      <ApplicationLoader params={params} />
    </Suspense>
  );
}
