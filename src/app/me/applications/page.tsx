import { Suspense } from "react";
import { MyApplicationsView } from "@/components/applications/my-applications-view";
import { CandidateGuard } from "@/components/candidate/candidate-guard";

export const metadata = {
  title: "Đơn của tôi — AI Job Platform",
};

export default function MyApplicationsPage() {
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
        <MyApplicationsView />
      </CandidateGuard>
    </Suspense>
  );
}
