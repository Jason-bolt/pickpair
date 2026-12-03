import type { z } from "zod";

export function fieldErrors(err: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of err.issues) out[issue.path.join(".") || "_"] ??= issue.message;
  return out;
}
