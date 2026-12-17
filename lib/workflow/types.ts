export const USER_ROLES = ["Creator", "Reviewer"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const REQUEST_STATUSES = [
  "Draft",
  "Submitted",
  "Approved",
  "Rejected",
  "Cancelled",
] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export interface User {
  id: string;
  role: UserRole;
}

export interface RequestAuditEntry {
  id: string;
  fromStatus: RequestStatus | null;
  toStatus: RequestStatus;
  actorId: string;
  actorRole: UserRole;
  timestamp: string;
  note?: string;
}

export interface WorkflowRequest {
  id: string;
  title: string;
  description: string;
  status: RequestStatus;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  reviewedBy: string | null;
  decisionNote: string | null;
  history: RequestAuditEntry[];
}

export interface ListRequestsFilter {
  status?: RequestStatus;
  createdBy?: string;
  search?: string;
}
