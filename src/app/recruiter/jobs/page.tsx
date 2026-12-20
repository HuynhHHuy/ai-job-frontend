import { MyJobsView } from "@/components/recruiter/my-jobs-view";
import { RecruiterGuard } from "@/components/recruiter/recruiter-guard";

export default function RecruiterJobsPage() {
  return (
    <RecruiterGuard>
      <MyJobsView />
    </RecruiterGuard>
  );
}
