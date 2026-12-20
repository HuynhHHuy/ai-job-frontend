import { CompanyFormView } from "@/components/recruiter/company-form-view";
import { RecruiterGuard } from "@/components/recruiter/recruiter-guard";

export default function RecruiterCompanyPage() {
  return (
    <RecruiterGuard>
      <CompanyFormView />
    </RecruiterGuard>
  );
}
