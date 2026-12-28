import type * as z from "zod/mini";

// What was stored may come from an older version of the app, or be damaged: null for either.
export function parseJson<T>(schema: z.ZodMiniType<T>, stored: string | null): T | null {
  try {
    const parsed = schema.safeParse(JSON.parse(stored ?? "null"));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
