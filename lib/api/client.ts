import type { RequestStatus, User, WorkflowRequest } from "@/lib/workflow/types";

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: {
      fieldErrors?: Record<string, string[] | undefined>;
      formErrors?: string[];
      currentStatus?: RequestStatus;
      targetStatus?: RequestStatus;
      allowedTransitions?: RequestStatus[];
      [key: string]: unknown;
    };
  };
}

export interface ApiCallResult<T> {
  ok: boolean;
  status: number;
  data?: T;
  meta?: {
    total: number;
    filteredCount: number;
    countsByStatus: Record<RequestStatus, number>;
  };
  error?: ApiErrorBody["error"];
  raw: unknown;
}

async function callApi<T>(
  url: string,
  options: RequestInit = {},
  activeUserId?: string | null
): Promise<ApiCallResult<T>> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (activeUserId) {
    headers.set("x-user-id", activeUserId);
  }

  const response = await fetch(url, {
    ...options,
    headers,
    cache: "no-store",
  });

  let raw: unknown = null;
  try {
    raw = await response.json();
  } catch {
    raw = null;
  }

  if (response.ok) {
    const payload = raw as {
      data: T;
      meta?: ApiCallResult<T>["meta"];
    };
    return {
      ok: true,
      status: response.status,
      data: payload.data,
      meta: payload.meta,
      raw,
    };
  }

  const errPayload = raw as Partial<ApiErrorBody> | null;
  return {
    ok: false,
    status: response.status,
    error: errPayload?.error ?? {
      code: "REQUEST_FAILED",
      message: `Request failed with status ${response.status}.`,
    },
    raw,
  };
}

export const workflowApi = {
  fetchUsers(activeUserId?: string | null) {
    return callApi<{ users: User[]; activeUser: User | null }>(
      "/api/users",
      { method: "GET" },
      activeUserId
    );
  },

  switchSession(userId: string) {
    return callApi<{ user: User }>("/api/session", {
      method: "POST",
      body: JSON.stringify({ userId }),
    });
  },

  fetchRequests(
    params: {
      status?: RequestStatus | "All";
      createdBy?: string;
      search?: string;
    },
    activeUserId?: string | null
  ) {
    const qs = new URLSearchParams();
    if (params.status && params.status !== "All") {
      qs.set("status", params.status);
    }
    if (params.createdBy) {
      qs.set("createdBy", params.createdBy);
    }
    if (params.search && params.search.trim().length > 0) {
      qs.set("search", params.search.trim());
    }
    const query = qs.toString();
    return callApi<WorkflowRequest[]>(
      `/api/requests${query ? `?${query}` : ""}`,
      { method: "GET" },
      activeUserId
    );
  },

  createRequest(
    input: { title: string; description: string },
    activeUserId?: string | null
  ) {
    return callApi<WorkflowRequest>(
      "/api/requests",
      {
        method: "POST",
        body: JSON.stringify(input),
      },
      activeUserId
    );
  },

  updateDraft(
    id: string,
    input: { title?: string; description?: string },
    activeUserId?: string | null
  ) {
    return callApi<WorkflowRequest>(
      `/api/requests/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        body: JSON.stringify(input),
      },
      activeUserId
    );
  },

  transitionRequest(
    id: string,
    input: { targetStatus: RequestStatus; note?: string },
    activeUserId?: string | null
  ) {
    return callApi<WorkflowRequest>(
      `/api/requests/${encodeURIComponent(id)}/transition`,
      {
        method: "POST",
        body: JSON.stringify(input),
      },
      activeUserId
    );
  },
};
