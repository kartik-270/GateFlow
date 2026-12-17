import {
  REQUEST_STATUSES,
  type ListRequestsFilter,
  type RequestStatus,
  type User,
  type WorkflowRequest,
} from "@/lib/workflow/types";
import {
  assertCanCreateRequest,
  assertCanEditDraft,
  isStatusVisibleToRole,
  validateStatusTransition,
} from "@/lib/workflow/workflow";
import { ForbiddenError, NotFoundError } from "@/lib/errors/app-error";
import { requestRepository } from "@/lib/store/memory-store";
import type {
  CreateRequestInput,
  TransitionRequestInput,
  UpdateDraftRequestInput,
} from "@/lib/validation/request-schemas";

export interface ListRequestsResult {
  requests: WorkflowRequest[];
  total: number;
  countsByStatus: Record<RequestStatus, number>;
}

function buildStatusCounts(
  requests: WorkflowRequest[]
): Record<RequestStatus, number> {
  const counts: Record<RequestStatus, number> = {
    Draft: 0,
    Submitted: 0,
    Approved: 0,
    Rejected: 0,
    Cancelled: 0,
  };

  for (const status of REQUEST_STATUSES) {
    counts[status] = 0;
  }

  for (const req of requests) {
    counts[req.status] += 1;
  }

  return counts;
}

export function canViewRequest(req: WorkflowRequest, actor: User): boolean {
  if (actor.role === "Creator") {
    return req.createdBy === actor.id;
  }
  return isStatusVisibleToRole(req.status, actor.role);
}

export function assertCanViewRequest(req: WorkflowRequest, actor: User): void {
  if (actor.role === "Creator" && req.createdBy !== actor.id) {
    throw new ForbiddenError("Creators can only view requests they created.", {
      id: req.id,
      createdBy: req.createdBy,
      actorId: actor.id,
    });
  }

  if (!isStatusVisibleToRole(req.status, actor.role)) {
    throw new ForbiddenError(
      `${actor.role}s cannot view requests in '${req.status}' status.`,
      {
        id: req.id,
        status: req.status,
        actorRole: actor.role,
      }
    );
  }
}

export function listRequests(
  filter: ListRequestsFilter = {},
  actor: User
): ListRequestsResult {
  const visibleRequests = requestRepository
    .findAll()
    .filter((req) => canViewRequest(req, actor))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const countsByStatus = buildStatusCounts(visibleRequests);
  const searchLower = filter.search?.toLowerCase();

  const filtered = visibleRequests.filter((req) => {
    if (filter.status && req.status !== filter.status) {
      return false;
    }
    if (filter.createdBy && req.createdBy !== filter.createdBy) {
      return false;
    }
    if (searchLower) {
      const haystack =
        `${req.id} ${req.title} ${req.description} ${req.createdBy}`.toLowerCase();
      if (!haystack.includes(searchLower)) {
        return false;
      }
    }
    return true;
  });

  return {
    requests: filtered,
    total: visibleRequests.length,
    countsByStatus,
  };
}

export function getRequestById(
  id: string,
  actor?: User
): WorkflowRequest {
  const found = requestRepository.findById(id);
  if (!found) {
    throw new NotFoundError(`Request '${id}' was not found.`, { id });
  }
  if (actor) {
    assertCanViewRequest(found, actor);
  }
  return found;
}

export function createDraftRequest(
  input: CreateRequestInput,
  actor: User
): WorkflowRequest {
  assertCanCreateRequest(actor);

  const now = new Date().toISOString();
  const id = requestRepository.generateId();

  const created: WorkflowRequest = {
    id,
    title: input.title,
    description: input.description,
    status: "Draft",
    createdBy: actor.id,
    createdAt: now,
    updatedAt: now,
    reviewedBy: null,
    decisionNote: null,
    history: [
      {
        id: `evt-${id}-1`,
        fromStatus: null,
        toStatus: "Draft",
        actorId: actor.id,
        actorRole: actor.role,
        timestamp: now,
        note: "Draft request created.",
      },
    ],
  };

  return requestRepository.save(created);
}

export function updateDraftRequest(
  id: string,
  input: UpdateDraftRequestInput,
  actor: User
): WorkflowRequest {
  const existing = getRequestById(id);
  assertCanEditDraft(existing, actor);

  const now = new Date().toISOString();
  const updated: WorkflowRequest = {
    ...existing,
    title: input.title ?? existing.title,
    description: input.description ?? existing.description,
    updatedAt: now,
  };

  return requestRepository.save(updated);
}

export function transitionRequestStatus(
  id: string,
  input: TransitionRequestInput,
  actor: User
): WorkflowRequest {
  const existing = getRequestById(id);

  const validation = validateStatusTransition({
    currentStatus: existing.status,
    targetStatus: input.targetStatus,
    createdBy: existing.createdBy,
    actor,
  });

  if (!validation.valid) {
    throw validation.error;
  }

  const now = new Date().toISOString();
  const cleanNote = input.note && input.note.length > 0 ? input.note : undefined;
  const isReviewDecision =
    validation.to === "Approved" || validation.to === "Rejected";

  const updated: WorkflowRequest = {
    ...existing,
    status: validation.to,
    updatedAt: now,
    reviewedBy: isReviewDecision ? actor.id : existing.reviewedBy,
    decisionNote: isReviewDecision
      ? cleanNote ?? existing.decisionNote
      : existing.decisionNote,
    history: [
      ...existing.history,
      {
        id: `evt-${existing.id}-${existing.history.length + 1}`,
        fromStatus: validation.from,
        toStatus: validation.to,
        actorId: actor.id,
        actorRole: actor.role,
        timestamp: now,
        ...(cleanNote ? { note: cleanNote } : {}),
      },
    ],
  };

  return requestRepository.save(updated);
}
