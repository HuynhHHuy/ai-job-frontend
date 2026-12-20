import { Suspense } from "react";
import { EditJobView } from "@/components/recruiter/job-editor-form";
import { RecruiterGuard } from "@/components/recruiter/recruiter-guard";

async function EditJobLoader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <RecruiterGuard>
      <EditJobView jobId={id} />
    </RecruiterGuard>
  );
}

export default function RecruiterEditJobPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={<div className="h-96 animate-pulse rounded-lg bg-muted/40" />}
    >
      <EditJobLoader params={params} />
    </Suspense>
  );
}
