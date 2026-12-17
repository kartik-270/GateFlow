"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Search } from "lucide-react";
import toast from "react-hot-toast";
import {
  REQUEST_STATUSES,
  type RequestStatus,
  type User,
  type WorkflowRequest,
} from "@/lib/workflow/types";
import { isStatusVisibleToRole } from "@/lib/workflow/workflow";
import { workflowApi } from "@/lib/api/client";
import { RequestDetailPanel } from "./request-detail-panel";
import { RequestFormModal } from "./request-form-modal";
import { StatusBadge } from "./status-badge";

type StatusFilter = "All" | RequestStatus;

const DEFAULT_COUNTS: Record<RequestStatus, number> = {
  Draft: 0,
  Submitted: 0,
  Approved: 0,
  Rejected: 0,
  Cancelled: 0,
};

export function WorkflowDashboard() {
  const [users, setUsers] = useState<User[]>([]);
  const [activeUser, setActiveUser] = useState<User | null>(null);
  const [requests, setRequests] = useState<WorkflowRequest[]>([]);
  const [countsByStatus, setCountsByStatus] =
    useState<Record<RequestStatus, number>>(DEFAULT_COUNTS);
  const [totalCount, setTotalCount] = useState(0);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [modalState, setModalState] = useState<
    | { open: false }
    | { open: true; mode: "create" }
    | { open: true; mode: "edit"; request: WorkflowRequest }
  >({ open: false });

  const loadRequests = useCallback(
    async (opts?: {
      filterStatus?: StatusFilter;
      search?: string;
      userId?: string | null;
    }) => {
      const targetUserId =
        opts?.userId !== undefined ? opts.userId : activeUser?.id;
      if (!targetUserId) return;

      const targetStatus = opts?.filterStatus ?? statusFilter;
      const targetSearch = opts?.search ?? searchQuery;

      const res = await workflowApi.fetchRequests(
        {
          status: targetStatus,
          search: targetSearch,
        },
        targetUserId
      );

      if (res.ok && res.data) {
        setRequests(res.data);
        if (res.meta) {
          setCountsByStatus(res.meta.countsByStatus);
          setTotalCount(res.meta.total);
        }
        setSelectedId((prev) => {
          if (prev && res.data!.some((r) => r.id === prev)) {
            return prev;
          }
          return res.data![0]?.id ?? null;
        });
      }
    },
    [activeUser, searchQuery, statusFilter]
  );

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      setLoading(true);
      const userRes = await workflowApi.fetchUsers();
      if (!active) return;

      let resolvedUserId: string | undefined;
      if (userRes.ok && userRes.data) {
        setUsers(userRes.data.users);
        let current = userRes.data.activeUser;

        if (!current && userRes.data.users.length > 0) {
          const defaultUser = userRes.data.users[0];
          const sessionRes = await workflowApi.switchSession(defaultUser.id);
          if (active && sessionRes.ok && sessionRes.data) {
            current = sessionRes.data.user;
          } else {
            current = defaultUser;
          }
        }
        if (active) {
          setActiveUser(current);
          resolvedUserId = current?.id;
        }
      }

      const reqRes = await workflowApi.fetchRequests(
        { status: "All" },
        resolvedUserId
      );
      if (!active) return;

      if (reqRes.ok && reqRes.data) {
        setRequests(reqRes.data);
        if (reqRes.meta) {
          setCountsByStatus(reqRes.meta.countsByStatus);
          setTotalCount(reqRes.meta.total);
        }
        setSelectedId(reqRes.data[0]?.id ?? null);
      }

      setLoading(false);
    }

    void bootstrap();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (loading) return;
    const timer = setTimeout(() => {
      void loadRequests();
    }, 120);
    return () => clearTimeout(timer);
  }, [loading, statusFilter, searchQuery, activeUser, loadRequests]);

  async function handleSwitchUser(userId: string) {
    setBusy(true);
    const res = await workflowApi.switchSession(userId);
    setBusy(false);

    if (res.ok && res.data) {
      const nextUser = res.data.user;
      const shouldResetFilter =
        statusFilter !== "All" &&
        !isStatusVisibleToRole(statusFilter, nextUser.role);
      const nextFilter = shouldResetFilter ? "All" : statusFilter;

      setActiveUser(nextUser);
      if (shouldResetFilter) {
        setStatusFilter("All");
      }
      toast.dismiss("create-request-role-error");
      await loadRequests({
        filterStatus: nextFilter,
        userId: nextUser.id,
      });
    } else {
      toast.error(res.error?.message ?? "Failed to switch user.", {
        id: "switch-user-error",
      });
    }
  }

  async function handleTransition(
    requestId: string,
    targetStatus: RequestStatus,
    note?: string
  ) {
    setBusy(true);
    const res = await workflowApi.transitionRequest(
      requestId,
      { targetStatus, ...(note ? { note } : {}) },
      activeUser?.id
    );
    setBusy(false);

    if (res.ok && res.data) {
      toast.success(`${requestId} moved to ${res.data.status}.`, {
        id: `transition-${requestId}`,
      });
      await loadRequests();
      setSelectedId(res.data.id);
    } else {
      toast.error(
        res.error?.message ?? `Transition failed (${res.status}).`,
        {
          id: `transition-error-${requestId}`,
        }
      );
      if (res.status === 409) {
        await loadRequests();
      }
    }
  }

  const selectedRequest =
    requests.find((r) => r.id === selectedId) ?? null;

  return (
    <div className="min-h-screen bg-neutral-50">
      {/* Header */}
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <h1 className="text-sm font-semibold tracking-tight text-neutral-900">
            Gateflow
          </h1>

          <div className="flex flex-wrap items-center gap-2.5">
            <label htmlFor="user-switcher" className="sr-only">
              Active User
            </label>
            <select
              id="user-switcher"
              value={activeUser?.id ?? ""}
              onChange={(e) => handleSwitchUser(e.target.value)}
              disabled={busy || users.length === 0}
              className="rounded-md border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-800 outline-none focus:border-neutral-900"
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.id} · {u.role}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => {
                if (activeUser?.role !== "Creator") {
                  toast.error(
                    "Only users with the Creator role can create requests.",
                    { id: "create-request-role-error" }
                  );
                  return;
                }
                setModalState({ open: true, mode: "create" });
              }}
              className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                activeUser?.role === "Creator"
                  ? "bg-neutral-900 text-white hover:bg-neutral-800"
                  : "border border-neutral-200 bg-neutral-100 text-neutral-400"
              }`}
            >
              <Plus className="h-3.5 w-3.5" />
              New Request
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-4 px-4 py-6 sm:px-6">
        {/* Filter & Search Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => setStatusFilter("All")}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                statusFilter === "All"
                  ? "bg-neutral-900 text-white"
                  : "text-neutral-600 hover:bg-neutral-200/60"
              }`}
            >
              All ({totalCount})
            </button>
            {REQUEST_STATUSES.filter((status) =>
              activeUser ? isStatusVisibleToRole(status, activeUser.role) : true
            ).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  statusFilter === status
                    ? "bg-neutral-900 text-white"
                    : "text-neutral-600 hover:bg-neutral-200/60"
                }`}
              >
                {status} ({countsByStatus[status]})
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search..."
              className="w-44 rounded-md border border-neutral-300 bg-white py-1 pl-8 pr-2.5 text-xs text-neutral-900 outline-none placeholder:text-neutral-400 focus:border-neutral-900 sm:w-52"
            />
          </div>
        </div>

        {/* Master-Detail Split */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Request List */}
          <section
            aria-label="Request list"
            className="lg:col-span-5"
          >
            {loading ? (
              <div className="space-y-2">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-20 animate-pulse rounded-lg border border-neutral-200 bg-white"
                  />
                ))}
              </div>
            ) : requests.length === 0 ? (
              <div className="rounded-lg border border-dashed border-neutral-300 bg-white p-6 text-center text-xs text-neutral-500">
                No requests found.
              </div>
            ) : (
              <div className="divide-y divide-neutral-200 overflow-hidden rounded-lg border border-neutral-200 bg-white">
                {requests.map((req) => {
                  const isSelected = req.id === selectedId;
                  return (
                    <button
                      key={req.id}
                      type="button"
                      onClick={() => setSelectedId(req.id)}
                      className={`block w-full px-4 py-3 text-left transition ${
                        isSelected
                          ? "bg-neutral-100/80"
                          : "bg-white hover:bg-neutral-50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] text-neutral-500">
                          {req.id}
                        </span>
                        <StatusBadge status={req.status} />
                      </div>
                      <h3 className="mt-1 line-clamp-1 text-sm font-medium text-neutral-900">
                        {req.title}
                      </h3>
                      <p className="mt-0.5 text-xs text-neutral-500">
                        {req.createdBy}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Detail View */}
          <section aria-label="Request details" className="lg:col-span-7">
            <RequestDetailPanel
              key={selectedRequest?.id ?? "empty"}
              request={selectedRequest}
              activeUser={activeUser}
              busy={busy}
              onEditDraft={(req) =>
                setModalState({ open: true, mode: "edit", request: req })
              }
              onTransition={handleTransition}
            />
          </section>
        </div>
      </main>

      {modalState.open && activeUser && (
        <RequestFormModal
          mode={modalState.mode}
          initialRequest={
            modalState.mode === "edit" ? modalState.request : undefined
          }
          activeUserId={activeUser.id}
          onClose={() => setModalState({ open: false })}
          onSuccess={(saved) => {
            const isCreate = modalState.mode === "create";
            setModalState({ open: false });
            toast.success(
              isCreate
                ? `Created draft ${saved.id}.`
                : `Updated draft ${saved.id}.`,
              {
                id: isCreate
                  ? `create-draft-${saved.id}`
                  : `update-draft-${saved.id}`,
              }
            );
            void loadRequests().then(() => setSelectedId(saved.id));
          }}
        />
      )}
    </div>
  );
}
