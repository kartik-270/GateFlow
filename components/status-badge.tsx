"use client";

import type { RequestStatus } from "@/lib/workflow/types";

const STATUS_STYLES: Record<
  RequestStatus,
  {
    pill: string;
    dot: string;
  }
> = {
  Draft: {
    pill: "bg-neutral-100 text-neutral-700 border-neutral-200",
    dot: "bg-neutral-400",
  },
  Submitted: {
    pill: "bg-amber-50 text-amber-800 border-amber-200/80",
    dot: "bg-amber-500",
  },
  Approved: {
    pill: "bg-emerald-50 text-emerald-800 border-emerald-200/80",
    dot: "bg-emerald-500",
  },
  Rejected: {
    pill: "bg-rose-50 text-rose-800 border-rose-200/80",
    dot: "bg-rose-500",
  },
  Cancelled: {
    pill: "bg-neutral-100 text-neutral-500 border-neutral-200",
    dot: "bg-neutral-400",
  },
};

export function StatusBadge({ status }: { status: RequestStatus }) {
  const style = STATUS_STYLES[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium ${style.pill}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {status}
    </span>
  );
}
