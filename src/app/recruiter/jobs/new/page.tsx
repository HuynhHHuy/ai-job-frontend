import { NewJobView } from "@/components/recruiter/job-editor-form";
import { RecruiterGuard } from "@/components/recruiter/recruiter-guard";

export default function RecruiterNewJobPage() {
  return (
    <RecruiterGuard>
      <NewJobView />
    </RecruiterGuard>
  );
}
