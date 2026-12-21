import { Suspense } from "react";
import { CandidateGuard } from "@/components/candidate/candidate-guard";
import { MyCvsView } from "@/components/cvs/my-cvs-view";

export const metadata = {
  title: "CV của tôi — AI Job Platform",
};

export default function MyCvsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-56 animate-pulse rounded bg-muted" />
          <div className="h-48 animate-pulse rounded-lg bg-muted/40" />
        </div>
      }
    >
      <CandidateGuard>
        <MyCvsView />
      </CandidateGuard>
    </Suspense>
  );
}
