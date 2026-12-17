import { connection, type NextRequest } from "next/server";
import { requireActor } from "@/lib/api/auth";
import { handleApiError, jsonSuccess, parseJsonBody } from "@/lib/api/http";
import {
  getRequestById,
  updateDraftRequest,
} from "@/lib/services/request-service";
import {
  updateDraftRequestSchema,
  validatePayload,
} from "@/lib/validation/request-schemas";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  await connection();
  try {
    const actor = requireActor(request);
    const { id } = await context.params;
    const item = getRequestById(id, actor);
    return jsonSuccess(item);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = requireActor(request);
    const { id } = await context.params;
    const body = await parseJsonBody(request);
    const input = validatePayload(updateDraftRequestSchema, body);
    const updated = updateDraftRequest(id, input, actor);
    return jsonSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
