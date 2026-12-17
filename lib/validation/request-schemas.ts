import { flattenError, z, type ZodType } from "zod";
import { REQUEST_STATUSES } from "@/lib/workflow/types";
import { ValidationError } from "@/lib/errors/app-error";

const titleSchema = z
  .string("Title is required and must be a string.")
  .trim()
  .min(1, "Title cannot be empty.")
  .max(150, "Title must be 150 characters or fewer.");

const descriptionSchema = z
  .string("Description is required and must be a string.")
  .trim()
  .min(1, "Description cannot be empty.")
  .max(2000, "Description must be 2000 characters or fewer.");

export const createRequestSchema = z.strictObject({
  title: titleSchema,
  description: descriptionSchema,
});

export const updateDraftRequestSchema = z
  .strictObject({
    title: titleSchema.optional(),
    description: descriptionSchema.optional(),
  })
  .refine(
    (data) => data.title !== undefined || data.description !== undefined,
    {
      message: "Provide at least one of 'title' or 'description' to update.",
    }
  );

export const transitionRequestSchema = z.strictObject({
  targetStatus: z.enum(
    REQUEST_STATUSES,
    "targetStatus must be one of: Draft, Submitted, Approved, Rejected, Cancelled."
  ),
  note: z
    .string("Note must be a string.")
    .trim()
    .max(500, "Note must be 500 characters or fewer.")
    .optional(),
});

export const listRequestsQuerySchema = z.strictObject({
  status: z
    .enum(
      REQUEST_STATUSES,
      "status filter must be one of: Draft, Submitted, Approved, Rejected, Cancelled."
    )
    .optional(),
  createdBy: z.string().trim().min(1, "createdBy filter cannot be empty.").optional(),
  search: z.string().trim().max(100, "search query must be 100 characters or fewer.").optional(),
});

export const sessionSchema = z.strictObject({
  userId: z
    .string("userId is required and must be a string.")
    .trim()
    .min(1, "userId cannot be empty."),
});

export type CreateRequestInput = z.infer<typeof createRequestSchema>;
export type UpdateDraftRequestInput = z.infer<typeof updateDraftRequestSchema>;
export type TransitionRequestInput = z.infer<typeof transitionRequestSchema>;
export type ListRequestsQueryInput = z.infer<typeof listRequestsQuerySchema>;
export type SessionInput = z.infer<typeof sessionSchema>;

/**
 * Validates unknown input against a Zod schema and throws a structured ValidationError on failure.
 */
export function validatePayload<T>(schema: ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    const flattened = flattenError(result.error);
    const firstIssueMessage =
      result.error.issues[0]?.message ?? "Request payload validation failed.";
    throw new ValidationError(firstIssueMessage, {
      fieldErrors: flattened.fieldErrors,
      formErrors: flattened.formErrors,
    });
  }
  return result.data;
}
