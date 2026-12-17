import { connection } from "next/server";
import { jsonSuccess } from "@/lib/api/http";

export async function GET() {
  await connection();
  return jsonSuccess({
    status: "ok",
    timestamp: new Date().toISOString(),
  });
}
