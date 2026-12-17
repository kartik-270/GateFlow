# Gateflow — Role-Based Request Workflow & Approval System

A full-stack Next.js (App Router + TypeScript) application for creating, submitting, reviewing, and managing organizational requests through strictly enforced status transitions and role-based access control (RBAC).

---

## Tech Stack

- **Framework:** Next.js 16 (App Router, `cacheComponents` & `partialPrefetching` enabled)
- **Language:** TypeScript (strict mode)
- **Validation:** Zod (`zod` v4)
- **UI & Styling:** React 19, Tailwind CSS v4, Lucide Icons, React Hot Toast

---

## Getting Started (Local Setup)

This application runs completely locally with zero external databases or infrastructure dependencies.

### Prerequisites

- Node.js `20.9+` (tested on Node `24.11`)
- `pnpm` (or `npm`)

### Installation & Running

```bash
# 1. Install dependencies
pnpm install

# 2. Start the development server
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Additional Scripts

```bash
# Run ESLint checks
pnpm lint

# Create production build and start production server
pnpm build
pnpm start
```

---

## Workflow Rules & Role Matrix

### Status State Machine

Every request follows a deterministic finite state machine enforced centrally in [`lib/workflow/workflow.ts`](lib/workflow/workflow.ts):

```
         Submit (Creator)             Approve (Reviewer)
[Draft] ──────────────────▶ [Submitted] ──────────────────▶ [Approved]  (terminal)
   │                            │     │
   │ Cancel (Creator)           │     │ Reject (Reviewer)
   ▼                            │     └───────────────────▶ [Rejected]  (terminal)
[Cancelled] ◀───────────────────┘
 (terminal)   Cancel (Creator)
```

| Current Status | Allowed Next States | Permitted Role |
| --- | --- | --- |
| `Draft` | `Submitted`, `Cancelled` | `Creator` (owner only) |
| `Submitted` | `Approved`, `Rejected`, `Cancelled` | `Reviewer` (`Approved`/`Rejected`), `Creator` owner (`Cancelled`) |
| `Approved` | *(none — terminal)* | — |
| `Rejected` | *(none — terminal)* | — |
| `Cancelled` | *(none — terminal)* | — |

### Role Permissions

- **Creator**
  - Can view, edit (`Draft` only), submit, and cancel only requests they created (`createdBy === user.id`); other Creators' requests are hidden from list responses and blocked with `403 Forbidden` on direct lookup.
  - Can create new requests (initial status is always forced to `Draft`).
  - Can edit `title` and `description` of their own `Draft` requests.
  - Can submit their own `Draft` requests (`Draft -> Submitted`).
  - Can cancel their own pre-decision requests (`Draft -> Cancelled`, `Submitted -> Cancelled`).
  - Cannot approve or reject requests (`403 Forbidden`).
- **Reviewer**
  - Can view `Submitted`, `Approved`, and `Rejected` requests; `Draft` and `Cancelled` requests are hidden from list responses and blocked with `403 Forbidden` on direct single-request lookup.
  - Can approve or reject `Submitted` requests (`Submitted -> Approved` or `Submitted -> Rejected`) with an optional decision note.
  - Cannot create requests, edit drafts, submit requests, or cancel requests (`403 Forbidden`).
  - Cannot review `Draft` or terminal requests (`409 Conflict`).

---

## Architecture & Modular Structure

Business logic, validation, persistence, and HTTP API transport are cleanly separated:

```
app/
├── page.tsx                              # App Router entry point (static shell + Suspense)
└── api/
    ├── health/route.ts                   # GET health check
    ├── users/route.ts                    # GET seeded user directory + current identity
    ├── session/route.ts                  # GET / POST / DELETE active user session cookie
    └── requests/
        ├── route.ts                      # GET (list + filters), POST (create Draft)
        └── [id]/
            ├── route.ts                  # GET (single request), PATCH (edit Draft)
            └── transition/route.ts       # POST (centralized status transition endpoint)
lib/
├── workflow/
│   ├── types.ts                          # User, WorkflowRequest, RequestStatus, AuditEntry types
│   └── workflow.ts                       # Centralized transition matrix & validateStatusTransition()
├── validation/
│   └── request-schemas.ts                # Strict Zod input & query schemas
├── errors/
│   └── app-error.ts                      # Typed domain errors mapped to HTTP status codes
├── store/
│   └── memory-store.ts                   # globalThis-backed in-memory repository + demo seed data
├── services/
│   ├── user-service.ts                   # User lookups
│   └── request-service.ts                # Pure business operations + audit trail updates
└── api/
    ├── auth.ts                           # Header/cookie identity resolution & anti-spoof checks
    ├── http.ts                           # JSON parsing, unified success & error serialization
    └── client.ts                         # Typed frontend API client
components/
├── workflow-dashboard.tsx                # Main workspace UI, filters, role switcher
├── request-detail-panel.tsx              # Request details, role actions, and history log
├── request-form-modal.tsx                # Create/Edit Draft modal with server Zod error binding
└── status-badge.tsx                      # Minimal status pill indicators
```

---

## Seeded Users & Authentication

Because the application runs standalone without an external auth provider, three demo users are pre-seeded in memory (`GET /api/users`):

| User ID | Role |
| --- | --- |
| `creator-1` | `Creator` |
| `creator-2` | `Creator` |
| `reviewer-1` | `Reviewer` |

### How API Requests Identify Users

All request endpoints (`/api/requests*`) resolve the acting user on the backend via:

**`workflow_user_id` HTTP-only session cookie** (established via `POST /api/session` when switching accounts in the UI).

- Unauthenticated requests (missing both header and cookie, or unknown user ID) receive `401 Unauthorized`.
- If a caller also supplies `x-user-role` and it contradicts the stored user's role, the backend rejects the request with `403 Forbidden` to prevent role spoofing.

---

## API Reference

### Endpoints

| Method | Path | Auth Required | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | No | Service health check |
| `GET` | `/api/users` | No | List available users and resolved active user |
| `GET` / `POST` / `DELETE` | `/api/session` | No | Inspect, switch, or clear session user cookie |
| `GET` | `/api/requests` | Yes (Role-scoped) | List visible requests (`?status=`, `?createdBy=`, `?search=`) |
| `POST` | `/api/requests` | Yes (`Creator`) | Create a new request (defaults to `Draft`) |
| `GET` | `/api/requests/:id` | Yes (Role-scoped) | Retrieve single visible request with audit history |
| `PATCH` | `/api/requests/:id` | Yes (`Creator` owner) | Update `title`/`description` while in `Draft` |
| `POST` | `/api/requests/:id/transition` | Yes (Role-guarded) | Transition status via centralized validator |

### Structured Error Responses

All validation, authorization, and state transition failures return structured JSON:

```json
{
  "error": {
    "code": "INVALID_STATUS_TRANSITION",
    "message": "Approved requests cannot be cancelled.",
    "details": {
      "currentStatus": "Approved",
      "targetStatus": "Cancelled",
      "allowedTransitions": []
    }
  }
}
```

### HTTP Status Codes Used

- `200 OK` — Successful read, draft update, or status transition
- `201 Created` — Draft request created
- `400 Bad Request` — Malformed JSON or Zod payload/query validation failure
- `401 Unauthorized` — Missing or unknown user identity
- `403 Forbidden` — Role mismatch, ownership mismatch, or role-header spoof attempt
- `404 Not Found` — Request or user ID does not exist
- `409 Conflict` — Invalid workflow status transition or editing a non-Draft request

### Sample `curl` Walkthrough

```bash
# 1. Create a Draft request as Creator (returns 201 Created)
curl -X POST http://localhost:3000/api/requests \
  -H "Content-Type: application/json" \
  -H "x-user-id: creator-1" \
  -d '{"title":"Enable Read Replica","description":"Provision replica for BI analytics."}'

# 2. List visible requests as Creator vs Reviewer (Reviewer does not see Draft or Cancelled requests)
curl http://localhost:3000/api/requests -H "x-user-id: creator-1"
curl http://localhost:3000/api/requests -H "x-user-id: reviewer-1"

# 3. Attempt Reviewer creation (returns 403 Forbidden)
curl -X POST http://localhost:3000/api/requests \
  -H "Content-Type: application/json" \
  -H "x-user-id: reviewer-1" \
  -d '{"title":"Blocked","description":"Reviewers cannot create requests."}'

# 4. Submit Draft -> Submitted as Creator (returns 200 OK)
curl -X POST http://localhost:3000/api/requests/REQ-1006/transition \
  -H "Content-Type: application/json" \
  -H "x-user-id: creator-1" \
  -d '{"targetStatus":"Submitted","note":"Ready for review"}'

# 5. Approve Submitted -> Approved as Reviewer (returns 200 OK)
curl -X POST http://localhost:3000/api/requests/REQ-1006/transition \
  -H "Content-Type: application/json" \
  -H "x-user-id: reviewer-1" \
  -d '{"targetStatus":"Approved","note":"Approved for rollout"}'

# 6. Attempt to cancel an Approved request (returns 409 Conflict)
curl -X POST http://localhost:3000/api/requests/REQ-1006/transition \
  -H "Content-Type: application/json" \
  -H "x-user-id: creator-1" \
  -d '{"targetStatus":"Cancelled"}'
```

---

## Assumptions & Design Decisions

### Assumptions
1. **Simulated Identity Without External Auth:** Because the PRD defines `User` as `{ id, role }` without login/password or OAuth flows and requires zero external infrastructure, three users (`creator-1`, `creator-2`, `reviewer-1`) are pre-seeded in memory. Clients identify themselves via the `x-user-id` header or the HTTP-only `workflow_user_id` cookie set by `POST /api/session`, with an `x-user-role` consistency check to prevent role spoofing.
2. **Creator Isolation & Draft/Cancelled Privacy:** Each Creator can only view, edit (`Draft`), submit, and cancel requests where `createdBy === user.id`. Reviewers can view `Submitted`, `Approved`, and `Rejected` requests across Creators, while `Draft` and `Cancelled` requests remain hidden from Reviewers (`403 Forbidden` on direct lookup).
3. **Terminal States (`Approved`, `Rejected`, `Cancelled`):** Once a request enters `Approved`, `Rejected`, or `Cancelled`, no further state transitions are permitted. In particular, `Rejected -> Cancelled` is blocked because review has already concluded and overwriting a Reviewer's rejection with `Cancelled` would compromise audit integrity; cancellation is allowed strictly before approval/decision (`Draft` and `Submitted`).
4. **Ephemeral In-Memory Persistence:** Data is stored in memory for local zero-setup execution; restarting the Node.js process resets the store back to the 5 seeded requests.

### Design Decisions
1. **Layered Separation of Concerns:** HTTP parsing, auth resolution, and error serialization live in `app/api/` and `lib/api/`, input schemas in `lib/validation/`, typed errors in `lib/errors/`, pure business services in `lib/services/`, and state-machine rules in `lib/workflow/`. Services have zero dependency on `NextRequest` or `NextResponse`.
2. **Centralized State-Machine Validator:** All status transition checks, role checks, and ownership checks live in a single pure function (`validateStatusTransition` in `lib/workflow/workflow.ts`) backed by `ALLOWED_TRANSITIONS` and `TARGET_STATUS_ROLE`. Both API mutations and UI action controls derive allowed actions from this module.
3. **Strict Zod Input Validation:** Payloads and query strings are validated with `z.strictObject(...)` in `lib/validation/request-schemas.ts`, blocking missing/invalid fields as well as unexpected overrides like injecting `status: "Approved"` or `createdBy` on creation.
4. **Single-Process Concurrency Safety:** `transitionRequestStatus()` performs its read–validate–write synchronously inside Node's single-threaded event loop, so concurrent Creator (`Cancel`) and Reviewer (`Approve`/`Reject`) requests resolve deterministically as first-write-wins with `409 Conflict` returned to the losing request. Moving to an external async database would pair this with optimistic locking (`version` column).
5. **In-Memory Store via `globalThis`:** Store state is attached to `globalThis` in `lib/store/memory-store.ts` so all Next.js App Router Route Handlers share one consistent dataset across requests and HMR reloads during development.
6. **Next.js 16 Cache Components Compatibility:** Dynamic `GET` API handlers call `await connection()` from `next/server` so synchronous in-memory reads execute per request rather than at build time, while `app/page.tsx` wraps the client workspace in `<Suspense>` to emit a clean static shell.
