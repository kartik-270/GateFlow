import { connection, type NextRequest } from "next/server";
import { requireActor } from "@/lib/api/auth";
import { handleApiError, jsonSuccess, parseJsonBody } from "@/lib/api/http";
import { createDraftRequest, listRequests } from "@/lib/services/request-service";
import {
  createRequestSchema,
  listRequestsQuerySchema,
  validatePayload,
} from "@/lib/validation/request-schemas";

export async function GET(request: NextRequest) {
  await connection();
  try {
    const actor = requireActor(request);
    const params = request.nextUrl.searchParams;
    const rawSearch = params.get("search")?.trim();

    const filters = validatePayload(listRequestsQuerySchema, {
      status: params.has("status") ? params.get("status") : undefined,
      createdBy: params.has("createdBy") ? params.get("createdBy") : undefined,
      search: rawSearch && rawSearch.length > 0 ? rawSearch : undefined,
    });

    const result = listRequests(filters, actor);
    return jsonSuccess(result.requests, 200, {
      total: result.total,
      filteredCount: result.requests.length,
      countsByStatus: result.countsByStatus,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = requireActor(request);
    const body = await parseJsonBody(request);
    const input = validatePayload(createRequestSchema, body);
    const created = createDraftRequest(input, actor);
    return jsonSuccess(created, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
