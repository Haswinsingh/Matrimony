import { HttpsError } from 'firebase-functions/v2/https';
import type { ZodSchema } from 'zod';

/**
 * Parses unknown callable input with a Zod schema and maps validation failures
 * to a structured Firebase `invalid-argument` HttpsError.
 */
export function parseOrThrow<T>(schema: ZodSchema<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'root'}: ${issue.message}`)
      .join('; ');
    throw new HttpsError('invalid-argument', `Validation failed: ${details}`);
  }
  return result.data;
}
