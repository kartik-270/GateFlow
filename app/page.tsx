import { Suspense } from "react";
import { WorkflowDashboard } from "@/components/workflow-dashboard";

function DashboardShellFallback() {
  return (
    <div className="min-h-screen bg-neutral-50">
      <div className="border-b border-neutral-200 bg-white h-14" />
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 space-y-4">
        <div className="h-9 animate-pulse rounded-md bg-neutral-200/70" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="h-64 animate-pulse rounded-lg border border-neutral-200 bg-white lg:col-span-5" />
          <div className="h-64 animate-pulse rounded-lg border border-neutral-200 bg-white lg:col-span-7" />
        </div>
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<DashboardShellFallback />}>
      <WorkflowDashboard />
    </Suspense>
  );
}
