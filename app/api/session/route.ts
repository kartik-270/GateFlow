import { connection, type NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, resolveOptionalActor } from "@/lib/api/auth";
import { handleApiError, jsonSuccess, parseJsonBody } from "@/lib/api/http";
import { NotFoundError } from "@/lib/errors/app-error";
import { getUserById } from "@/lib/services/user-service";
import { sessionSchema, validatePayload } from "@/lib/validation/request-schemas";

export async function GET(request: NextRequest) {
  await connection();
  try {
    const user = resolveOptionalActor(request);
    return jsonSuccess({ user });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await parseJsonBody(request);
    const { userId } = validatePayload(sessionSchema, body);
    const user = getUserById(userId);

    if (!user) {
      throw new NotFoundError(
        `User '${userId}' was not found. Check GET /api/users for available users.`,
        { userId }
      );
    }

    const response = jsonSuccess({ user }, 200);
    response.cookies.set(SESSION_COOKIE_NAME, user.id, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: request.nextUrl.protocol === "https:",
      maxAge: 60 * 60 * 24 * 7,
    });
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE() {
  const response = jsonSuccess({ user: null }, 200);
  response.cookies.delete(SESSION_COOKIE_NAME);
  return response;
}
