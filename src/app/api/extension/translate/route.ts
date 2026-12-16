import { z } from "zod";
import { getAllowedBearerSession } from "@/lib/auth";
import { hasOpenAIConfig } from "@/lib/config";
import { extensionOptions, extensionResponse } from "@/lib/extension-api";
import { translateWithAI } from "@/lib/openai/translate";

const schema = z.object({
  text: z.string().trim().min(1).max(500),
  direction: z.enum(["en-vi", "vi-en"])
});

export function OPTIONS(request: Request) { return extensionOptions(request); }

export async function POST(request: Request) {
  const session = await getAllowedBearerSession(request);
  if (!session) return extensionResponse(request, { error: "Sign in again to use AI translation." }, 401);
  let raw: unknown;
  try { raw = await request.json(); } catch { return extensionResponse(request, { error: "Invalid JSON" }, 400); }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return extensionResponse(request, { error: "Invalid translation request" }, 400);
  if (!hasOpenAIConfig()) return extensionResponse(request, { error: "AI translation is not configured." }, 503);

  try {
    const { status, body } = await translateWithAI(session.supabase, parsed.data, { timeout: 30_000, maxRetries: 0 });
    if (status === 429) return extensionResponse(request, { error: "You have reached your daily AI translation limit." }, 429);
    if (status === 200) return extensionResponse(request, { translation: body.translation });
  } catch { /* Show the same retry message for upstream errors and timeouts. */ }
  return extensionResponse(request, { error: "AI translation is unavailable right now. Try again." }, 502);
}
