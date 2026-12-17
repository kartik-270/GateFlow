import type { NextRequest } from "next/server";
import type { User } from "@/lib/workflow/types";
import { ForbiddenError, UnauthorizedError } from "@/lib/errors/app-error";
import { getUserById } from "@/lib/services/user-service";

export const SESSION_COOKIE_NAME = "workflow_user_id";

export function resolveOptionalActor(request: NextRequest): User | null {
  const headerUserId = request.headers.get("x-user-id")?.trim();
  const cookieUserId = request.cookies.get(SESSION_COOKIE_NAME)?.value?.trim();
  const userId = headerUserId || cookieUserId;

  if (!userId) {
    return null;
  }

  const user = getUserById(userId);
  if (!user) {
    throw new UnauthorizedError(
      `Unknown user '${userId}'. Fetch GET /api/users for valid accounts.`
    );
  }

  const headerRole = request.headers.get("x-user-role")?.trim();
  if (headerRole && headerRole !== user.role) {
    throw new ForbiddenError(
      `Provided x-user-role '${headerRole}' does not match user '${user.id}' role '${user.role}'.`
    );
  }

  return user;
}

export function requireActor(request: NextRequest): User {
  const actor = resolveOptionalActor(request);
  if (!actor) {
    throw new UnauthorizedError();
  }
  return actor;
}
