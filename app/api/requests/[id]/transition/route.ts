import type { NextRequest } from "next/server";
import { requireActor } from "@/lib/api/auth";
import { handleApiError, jsonSuccess, parseJsonBody } from "@/lib/api/http";
import { transitionRequestStatus } from "@/lib/services/request-service";
import {
  transitionRequestSchema,
  validatePayload,
} from "@/lib/validation/request-schemas";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = requireActor(request);
    const { id } = await context.params;
    const body = await parseJsonBody(request);
    const input = validatePayload(transitionRequestSchema, body);
    const updated = transitionRequestStatus(id, input, actor);
    return jsonSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
