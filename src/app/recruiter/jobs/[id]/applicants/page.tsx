import { Suspense } from "react";
import { ApplicantsView } from "@/components/recruiter/applicants-view";
import { RecruiterGuard } from "@/components/recruiter/recruiter-guard";

async function ApplicantsLoader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <RecruiterGuard>
      <ApplicantsView jobId={id} />
    </RecruiterGuard>
  );
}

export default function RecruiterApplicantsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={<div className="h-96 animate-pulse rounded-lg bg-muted/40" />}
    >
      <ApplicantsLoader params={params} />
    </Suspense>
  );
}
