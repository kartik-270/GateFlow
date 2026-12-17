import type { User, WorkflowRequest } from "@/lib/workflow/types";

interface MemoryStoreState {
  users: Map<string, User>;
  requests: Map<string, WorkflowRequest>;
  nextSequence: number;
}

const SEED_USERS: User[] = [
  { id: "creator-1", role: "Creator" },
  { id: "creator-2", role: "Creator" },
  { id: "reviewer-1", role: "Reviewer" },
];

function createSeedRequests(): WorkflowRequest[] {
  return [
    {
      id: "REQ-1001",
      title: "Provision staging GPU cluster for ML pipeline",
      description:
        "Requesting 2x A10G staging instances for Q1 model evaluation benchmarking before production rollout.",
      status: "Draft",
      createdBy: "creator-1",
      createdAt: "2026-12-16T09:15:00.000Z",
      updatedAt: "2026-12-16T09:15:00.000Z",
      reviewedBy: null,
      decisionNote: null,
      history: [
        {
          id: "evt-1001-1",
          fromStatus: null,
          toStatus: "Draft",
          actorId: "creator-1",
          actorRole: "Creator",
          timestamp: "2026-12-16T09:15:00.000Z",
          note: "Draft request created.",
        },
      ],
    },
    {
      id: "REQ-1002",
      title: "Add SOC2 audit log export webhook",
      description:
        "Enable automated nightly export of immutable workflow events to our compliance S3 archive bucket.",
      status: "Submitted",
      createdBy: "creator-1",
      createdAt: "2026-12-16T10:30:00.000Z",
      updatedAt: "2026-12-16T11:05:00.000Z",
      reviewedBy: null,
      decisionNote: null,
      history: [
        {
          id: "evt-1002-1",
          fromStatus: null,
          toStatus: "Draft",
          actorId: "creator-1",
          actorRole: "Creator",
          timestamp: "2026-12-16T10:30:00.000Z",
          note: "Draft request created.",
        },
        {
          id: "evt-1002-2",
          fromStatus: "Draft",
          toStatus: "Submitted",
          actorId: "creator-1",
          actorRole: "Creator",
          timestamp: "2026-12-16T11:05:00.000Z",
          note: "Ready for security and compliance review.",
        },
      ],
    },
    {
      id: "REQ-1003",
      title: "Upgrade PostgreSQL connection pooler to PgBouncer 1.23",
      description:
        "Increases max client connections for peak reporting hours and reduces failover reconnect latency.",
      status: "Submitted",
      createdBy: "creator-2",
      createdAt: "2026-12-16T14:00:00.000Z",
      updatedAt: "2026-12-16T14:20:00.000Z",
      reviewedBy: null,
      decisionNote: null,
      history: [
        {
          id: "evt-1003-1",
          fromStatus: null,
          toStatus: "Draft",
          actorId: "creator-2",
          actorRole: "Creator",
          timestamp: "2026-12-16T14:00:00.000Z",
          note: "Draft request created.",
        },
        {
          id: "evt-1003-2",
          fromStatus: "Draft",
          toStatus: "Submitted",
          actorId: "creator-2",
          actorRole: "Creator",
          timestamp: "2026-12-16T14:20:00.000Z",
          note: "Submitted for DBA and platform approval.",
        },
      ],
    },
    {
      id: "REQ-1004",
      title: "Enable hardware FIDO2 passkey enforcement for admins",
      description:
        "Require WebAuthn security keys for all production console administrators effective next sprint.",
      status: "Approved",
      createdBy: "creator-1",
      createdAt: "2026-12-15T08:40:00.000Z",
      updatedAt: "2026-12-15T16:10:00.000Z",
      reviewedBy: "reviewer-1",
      decisionNote: "Approved for immediate rollout in Q1 hardening window.",
      history: [
        {
          id: "evt-1004-1",
          fromStatus: null,
          toStatus: "Draft",
          actorId: "creator-1",
          actorRole: "Creator",
          timestamp: "2026-12-15T08:40:00.000Z",
          note: "Draft request created.",
        },
        {
          id: "evt-1004-2",
          fromStatus: "Draft",
          toStatus: "Submitted",
          actorId: "creator-1",
          actorRole: "Creator",
          timestamp: "2026-12-15T09:10:00.000Z",
        },
        {
          id: "evt-1004-3",
          fromStatus: "Submitted",
          toStatus: "Approved",
          actorId: "reviewer-1",
          actorRole: "Reviewer",
          timestamp: "2026-12-15T16:10:00.000Z",
          note: "Approved for immediate rollout in Q1 hardening window.",
        },
      ],
    },
    {
      id: "REQ-1005",
      title: "Disable TLS 1.2 deprecation warning in public gateway",
      description:
        "Suppress legacy client warnings on edge load balancers for 6 months.",
      status: "Rejected",
      createdBy: "creator-2",
      createdAt: "2026-12-14T11:20:00.000Z",
      updatedAt: "2026-12-14T17:45:00.000Z",
      reviewedBy: "reviewer-1",
      decisionNote:
        "Security policy requires keeping deprecation warnings active prior to Q2 cutoff.",
      history: [
        {
          id: "evt-1005-1",
          fromStatus: null,
          toStatus: "Draft",
          actorId: "creator-2",
          actorRole: "Creator",
          timestamp: "2026-12-14T11:20:00.000Z",
          note: "Draft request created.",
        },
        {
          id: "evt-1005-2",
          fromStatus: "Draft",
          toStatus: "Submitted",
          actorId: "creator-2",
          actorRole: "Creator",
          timestamp: "2026-12-14T11:45:00.000Z",
        },
        {
          id: "evt-1005-3",
          fromStatus: "Submitted",
          toStatus: "Rejected",
          actorId: "reviewer-1",
          actorRole: "Reviewer",
          timestamp: "2026-12-14T17:45:00.000Z",
          note: "Security policy requires keeping deprecation warnings active prior to Q2 cutoff.",
        },
      ],
    },
  ];
}

function createInitialState(): MemoryStoreState {
  const users = new Map<string, User>();
  for (const user of SEED_USERS) {
    users.set(user.id, { ...user });
  }

  const requests = new Map<string, WorkflowRequest>();
  for (const req of createSeedRequests()) {
    requests.set(req.id, cloneRequest(req));
  }

  return {
    users,
    requests,
    nextSequence: 1006,
  };
}

function cloneRequest(req: WorkflowRequest): WorkflowRequest {
  return {
    ...req,
    history: req.history.map((entry) => ({ ...entry })),
  };
}

declare global {
  var __requestWorkflowStore: MemoryStoreState | undefined;
}

function getStore(): MemoryStoreState {
  if (!globalThis.__requestWorkflowStore) {
    globalThis.__requestWorkflowStore = createInitialState();
  }
  return globalThis.__requestWorkflowStore;
}

export const userRepository = {
  findAll(): User[] {
    return Array.from(getStore().users.values()).map((u) => ({ ...u }));
  },

  findById(id: string): User | null {
    const user = getStore().users.get(id);
    return user ? { ...user } : null;
  },
};

export const requestRepository = {
  findAll(): WorkflowRequest[] {
    return Array.from(getStore().requests.values()).map(cloneRequest);
  },

  findById(id: string): WorkflowRequest | null {
    const req = getStore().requests.get(id);
    return req ? cloneRequest(req) : null;
  },

  generateId(): string {
    const store = getStore();
    const id = `REQ-${store.nextSequence}`;
    store.nextSequence += 1;
    return id;
  },

  save(req: WorkflowRequest): WorkflowRequest {
    const copy = cloneRequest(req);
    getStore().requests.set(copy.id, copy);
    return cloneRequest(copy);
  },
};
