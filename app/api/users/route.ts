import { connection, type NextRequest } from "next/server";
import { resolveOptionalActor } from "@/lib/api/auth";
import { handleApiError, jsonSuccess } from "@/lib/api/http";
import { listUsers } from "@/lib/services/user-service";

export async function GET(request: NextRequest) {
  await connection();
  try {
    const activeUser = resolveOptionalActor(request);
    const users = listUsers();
    return jsonSuccess({
      users,
      activeUser,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
