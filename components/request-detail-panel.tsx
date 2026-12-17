"use client";

import { useState } from "react";
import type { RequestStatus, User, WorkflowRequest } from "@/lib/workflow/types";
import { getAvailableTransitionsForUser } from "@/lib/workflow/workflow";
import { StatusBadge } from "./status-badge";

interface RequestDetailPanelProps {
  request: WorkflowRequest | null;
  activeUser: User | null;
  busy: boolean;
  onEditDraft: (request: WorkflowRequest) => void;
  onTransition: (
    requestId: string,
    targetStatus: RequestStatus,
    note?: string
  ) => Promise<void>;
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function RequestDetailPanel({
  request,
  activeUser,
  busy,
  onEditDraft,
  onTransition,
}: RequestDetailPanelProps) {
  const [note, setNote] = useState("");

  if (!request) {
    return (
      <div className="flex min-h-[320px] items-center justify-center rounded-lg border border-dashed border-neutral-300 bg-white p-8 text-center">
        <p className="text-xs text-neutral-500">
          Select a request to view details and actions.
        </p>
      </div>
    );
  }

  const availableTransitions = getAvailableTransitionsForUser(
    request,
    activeUser
  );
  const isOwner = activeUser?.id === request.createdBy;
  const isTerminal =
    request.status === "Approved" ||
    request.status === "Rejected" ||
    request.status === "Cancelled";

  async function runAction(targetStatus: RequestStatus) {
    const trimmed = note.trim();
    await onTransition(
      request!.id,
      targetStatus,
      trimmed.length > 0 ? trimmed : undefined
    );
    setNote("");
  }

  return (
    <div className="divide-y divide-neutral-200 rounded-lg border border-neutral-200 bg-white">
      {/* Header & Body */}
      <div className="p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs text-neutral-500">
              {request.id}
            </span>
            <StatusBadge status={request.status} />
          </div>
          <span className="text-xs text-neutral-400">
            {formatDate(request.updatedAt)}
          </span>
        </div>

        <h2 className="mt-3 text-base font-semibold text-neutral-900">
          {request.title}
        </h2>
        <p className="mt-1 text-xs text-neutral-500">
          Created by {request.createdBy} · {formatDate(request.createdAt)}
        </p>

        <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-neutral-700">
          {request.description}
        </p>

        {request.decisionNote && (
          <div className="mt-4 rounded-md border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-xs text-neutral-700">
            <span className="font-medium text-neutral-900">
              Review note ({request.reviewedBy ?? "Reviewer"}):
            </span>{" "}
            {request.decisionNote}
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="p-5">
        {availableTransitions.length > 0 ? (
          <div className="space-y-3">
            <input
              id="transition-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                activeUser?.role === "Reviewer"
                  ? "Optional review note..."
                  : "Optional note..."
              }
              className="w-full rounded-md border border-neutral-300 px-3 py-1.5 text-sm text-neutral-900 outline-none placeholder:text-neutral-400 focus:border-neutral-900"
            />

            <div className="flex flex-wrap items-center gap-2">
              {request.status === "Draft" &&
                activeUser?.role === "Creator" &&
                isOwner && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onEditDraft(request)}
                    className="rounded-md border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-50"
                  >
                    Edit
                  </button>
                )}

              {availableTransitions.includes("Submitted") && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runAction("Submitted")}
                  className="rounded-md bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
                >
                  Submit
                </button>
              )}

              {availableTransitions.includes("Approved") && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runAction("Approved")}
                  className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  Approve
                </button>
              )}

              {availableTransitions.includes("Rejected") && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runAction("Rejected")}
                  className="rounded-md bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-50"
                >
                  Reject
                </button>
              )}

              {availableTransitions.includes("Cancelled") && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runAction("Cancelled")}
                  className="rounded-md border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                >
                  Cancel Request
                </button>
              )}
            </div>
          </div>
        ) : (
          <p className="text-xs text-neutral-500">
            {isTerminal
              ? `Finalized in ${request.status} status. No further transitions allowed.`
              : activeUser?.role === "Creator" && !isOwner
                ? `Owned by ${request.createdBy}. Only the creator can modify or cancel.`
                : activeUser?.role === "Creator" &&
                    request.status === "Submitted"
                  ? "Awaiting review."
                  : activeUser?.role === "Reviewer" &&
                      request.status === "Draft"
                    ? "Drafts must be submitted by their creator before review."
                    : "No actions available for the current role."}
          </p>
        )}
      </div>

      {/* History */}
      <div className="p-5">
        <h3 className="text-xs font-medium text-neutral-500">History</h3>
        <ul className="mt-3 space-y-2.5">
          {request.history.map((entry) => (
            <li key={entry.id} className="text-xs text-neutral-600">
              <div className="flex items-baseline justify-between gap-2">
                <span>
                  <span className="font-medium text-neutral-900">
                    {entry.actorId}
                  </span>{" "}
                  <span className="text-neutral-400">({entry.actorRole})</span>{" "}
                  {entry.fromStatus
                    ? `${entry.fromStatus} → ${entry.toStatus}`
                    : `created ${entry.toStatus}`}
                </span>
                <span className="shrink-0 text-[11px] text-neutral-400">
                  {formatDate(entry.timestamp)}
                </span>
              </div>
              {entry.note && (
                <p className="mt-0.5 text-neutral-500">“{entry.note}”</p>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
