import {
  ConflictError,
  ForbiddenError,
  type AppError,
} from "@/lib/errors/app-error";
import type { RequestStatus, User, UserRole, WorkflowRequest } from "./types";

/**
 * Centralized state machine definition for Request lifecycle.
 * Terminal states (Approved, Rejected, Cancelled) allow no outgoing transitions.
 */
export const ALLOWED_TRANSITIONS: Record<
  RequestStatus,
  readonly RequestStatus[]
> = {
  Draft: ["Submitted", "Cancelled"],
  Submitted: ["Approved", "Rejected", "Cancelled"],
  Approved: [],
  Rejected: [],
  Cancelled: [],
};

/**
 * Request statuses that are private to the owning Creator and hidden from Reviewers.
 */
export const REVIEWER_HIDDEN_STATUSES: readonly RequestStatus[] = [
  "Draft",
  "Cancelled",
];

/**
 * Returns whether requests in the given status are visible to the given role.
 * Ownership checks for Creators are enforced separately per request.
 */
export function isStatusVisibleToRole(
  status: RequestStatus,
  role: UserRole
): boolean {
  if (role === "Reviewer") {
    return !REVIEWER_HIDDEN_STATUSES.includes(status);
  }
  return true;
}

/**
 * Required role to execute a transition into each target status.
 * Draft is strictly an initial creation state and cannot be entered via transition.
 */
export const TARGET_STATUS_ROLE: Partial<Record<RequestStatus, UserRole>> = {
  Submitted: "Creator",
  Cancelled: "Creator",
  Approved: "Reviewer",
  Rejected: "Reviewer",
};

export interface TransitionValidationInput {
  currentStatus: RequestStatus;
  targetStatus: RequestStatus;
  createdBy: string;
  actor: User;
}

export type TransitionValidationResult =
  | {
      valid: true;
      from: RequestStatus;
      to: RequestStatus;
    }
  | {
      valid: false;
      error: AppError;
    };

function buildInvalidTransitionMessage(
  currentStatus: RequestStatus,
  targetStatus: RequestStatus
): string {
  if (targetStatus === "Draft") {
    return "Requests cannot be transitioned back to 'Draft'.";
  }

  if (currentStatus === targetStatus) {
    return `Request is already in '${currentStatus}' status.`;
  }

  if (currentStatus === "Approved" && targetStatus === "Cancelled") {
    return "Approved requests cannot be cancelled.";
  }

  if (currentStatus === "Rejected" && targetStatus === "Cancelled") {
    return "Rejected requests have already completed review and cannot be cancelled.";
  }

  if (
    currentStatus === "Draft" &&
    (targetStatus === "Approved" || targetStatus === "Rejected")
  ) {
    return `Cannot move request from 'Draft' to '${targetStatus}'. Only 'Submitted' requests can be reviewed.`;
  }

  if (
    currentStatus === "Approved" ||
    currentStatus === "Rejected" ||
    currentStatus === "Cancelled"
  ) {
    return `'${currentStatus}' is a terminal state and cannot transition to '${targetStatus}'.`;
  }

  return `Invalid status transition from '${currentStatus}' to '${targetStatus}'.`;
}

/**
 * Centralized status transition and role-based access validation function.
 * Validates target-state role permissions, ownership constraints, and the state machine graph.
 */
export function validateStatusTransition(
  input: TransitionValidationInput
): TransitionValidationResult {
  const { currentStatus, targetStatus, createdBy, actor } = input;
  const allowedTransitions = ALLOWED_TRANSITIONS[currentStatus];

  if (targetStatus === "Draft") {
    return {
      valid: false,
      error: new ConflictError(
        buildInvalidTransitionMessage(currentStatus, targetStatus),
        "INVALID_STATUS_TRANSITION",
        {
          currentStatus,
          targetStatus,
          allowedTransitions: [...allowedTransitions],
        }
      ),
    };
  }

  const requiredRole = TARGET_STATUS_ROLE[targetStatus];
  if (!requiredRole || actor.role !== requiredRole) {
    return {
      valid: false,
      error: new ForbiddenError(
        `Only users with the '${requiredRole}' role can transition a request to '${targetStatus}'.`,
        {
          requiredRole,
          actorRole: actor.role,
          targetStatus,
        }
      ),
    };
  }

  if (requiredRole === "Creator" && createdBy !== actor.id) {
    return {
      valid: false,
      error: new ForbiddenError(
        `Only the Creator who created this request (${createdBy}) can transition it to '${targetStatus}'.`,
        {
          createdBy,
          actorId: actor.id,
          targetStatus,
        }
      ),
    };
  }

  if (!allowedTransitions.includes(targetStatus)) {
    return {
      valid: false,
      error: new ConflictError(
        buildInvalidTransitionMessage(currentStatus, targetStatus),
        "INVALID_STATUS_TRANSITION",
        {
          currentStatus,
          targetStatus,
          allowedTransitions: [...allowedTransitions],
        }
      ),
    };
  }

  return {
    valid: true,
    from: currentStatus,
    to: targetStatus,
  };
}

export function assertCanCreateRequest(actor: User): void {
  if (actor.role !== "Creator") {
    throw new ForbiddenError(
      "Only users with the 'Creator' role can create requests.",
      {
        requiredRole: "Creator",
        actorRole: actor.role,
      }
    );
  }
}

export function assertCanEditDraft(
  request: WorkflowRequest,
  actor: User
): void {
  if (actor.role !== "Creator") {
    throw new ForbiddenError(
      "Only users with the 'Creator' role can edit draft requests.",
      {
        requiredRole: "Creator",
        actorRole: actor.role,
      }
    );
  }

  if (request.createdBy !== actor.id) {
    throw new ForbiddenError(
      `Only the Creator who created this request (${request.createdBy}) can edit it.`,
      {
        createdBy: request.createdBy,
        actorId: actor.id,
      }
    );
  }

  if (request.status !== "Draft") {
    throw new ConflictError(
      `Only 'Draft' requests can be edited. Current status is '${request.status}'.`,
      "INVALID_STATUS_TRANSITION",
      {
        currentStatus: request.status,
      }
    );
  }
}

export function getAvailableTransitionsForUser(
  request: WorkflowRequest,
  actor: User | null
): RequestStatus[] {
  if (!actor) {
    return [];
  }

  return ALLOWED_TRANSITIONS[request.status].filter(
    (targetStatus) =>
      validateStatusTransition({
        currentStatus: request.status,
        targetStatus,
        createdBy: request.createdBy,
        actor,
      }).valid
  );
}
