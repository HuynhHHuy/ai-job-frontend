import {
  APPLICATION_STATUS_CLASSES,
  APPLICATION_STATUS_LABELS,
  type ApplicationStatus,
} from "@/lib/applications/status";

export function ApplicationStatusBadge({
  status,
}: {
  status: ApplicationStatus;
}) {
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium ${APPLICATION_STATUS_CLASSES[status]}`}
    >
      {APPLICATION_STATUS_LABELS[status]}
    </span>
  );
}
