"use client";

import { useState, type FormEvent } from "react";
import { X } from "lucide-react";
import type { WorkflowRequest } from "@/lib/workflow/types";
import { workflowApi, type ApiCallResult } from "@/lib/api/client";

interface RequestFormModalProps {
  mode: "create" | "edit";
  initialRequest?: WorkflowRequest;
  activeUserId: string;
  onClose: () => void;
  onSuccess: (
    saved: WorkflowRequest,
    result: ApiCallResult<WorkflowRequest>
  ) => void;
}

export function RequestFormModal({
  mode,
  initialRequest,
  activeUserId,
  onClose,
  onSuccess,
}: RequestFormModalProps) {
  const [title, setTitle] = useState(initialRequest?.title ?? "");
  const [description, setDescription] = useState(
    initialRequest?.description ?? ""
  );
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    title?: string[];
    description?: string[];
  }>({});

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);
    setFieldErrors({});

    const result =
      mode === "create"
        ? await workflowApi.createRequest(
            { title, description },
            activeUserId
          )
        : await workflowApi.updateDraft(
            initialRequest!.id,
            { title, description },
            activeUserId
          );

    setSubmitting(false);

    if (result.ok && result.data) {
      onSuccess(result.data, result);
      return;
    }

    setFormError(result.error?.message ?? "Failed to save request.");
    if (result.error?.details?.fieldErrors) {
      setFieldErrors({
        title: result.error.details.fieldErrors.title,
        description: result.error.details.fieldErrors.description,
      });
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="request-modal-title"
    >
      <div className="w-full max-w-md rounded-lg border border-neutral-200 bg-white shadow-lg">
        <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-3.5">
          <h2
            id="request-modal-title"
            className="text-sm font-semibold text-neutral-900"
          >
            {mode === "create"
              ? "New Draft Request"
              : `Edit Draft · ${initialRequest?.id}`}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4 p-5">
          {formError && (
            <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {formError}
            </p>
          )}

          <div>
            <label
              htmlFor="req-title"
              className="block text-xs font-medium text-neutral-700"
            >
              Title
            </label>
            <input
              id="req-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Short summary of the request"
              className={`mt-1 w-full rounded-md border px-3 py-2 text-sm text-neutral-900 outline-none placeholder:text-neutral-400 ${
                fieldErrors.title?.length
                  ? "border-rose-400 focus:border-rose-500"
                  : "border-neutral-300 focus:border-neutral-900"
              }`}
            />
            {fieldErrors.title?.map((msg) => (
              <p key={msg} className="mt-1 text-xs text-rose-600">
                {msg}
              </p>
            ))}
          </div>

          <div>
            <label
              htmlFor="req-description"
              className="block text-xs font-medium text-neutral-700"
            >
              Description
            </label>
            <textarea
              id="req-description"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Details and justification"
              className={`mt-1 w-full rounded-md border px-3 py-2 text-sm text-neutral-900 outline-none placeholder:text-neutral-400 ${
                fieldErrors.description?.length
                  ? "border-rose-400 focus:border-rose-500"
                  : "border-neutral-300 focus:border-neutral-900"
              }`}
            />
            {fieldErrors.description?.map((msg) => (
              <p key={msg} className="mt-1 text-xs text-rose-600">
                {msg}
              </p>
            ))}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-neutral-200 bg-white px-3.5 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-neutral-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
            >
              {submitting
                ? "Saving..."
                : mode === "create"
                  ? "Create Draft"
                  : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
