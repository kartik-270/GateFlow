import { NextResponse } from "next/server";
import { AppError, InvalidJsonError } from "@/lib/errors/app-error";

export async function parseJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new InvalidJsonError();
  }
}

export function jsonSuccess<T>(
  data: T,
  status = 200,
  meta?: Record<string, unknown>
): NextResponse {
  return NextResponse.json(
    meta !== undefined ? { data, meta } : { data },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}

export function handleApiError(error: unknown): NextResponse {
  if (error instanceof AppError) {
    return NextResponse.json(error.toJSON(), {
      status: error.statusCode,
      headers: {
        "Cache-Control": "no-store",
      },
    });
  }

  console.error("Unhandled API error:", error);
  return NextResponse.json(
    {
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected internal server error occurred.",
      },
    },
    {
      status: 500,
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
