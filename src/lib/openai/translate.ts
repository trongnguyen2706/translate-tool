import { checkDailyLimit, recordUsage } from "@/lib/api";
import { openaiClient, openaiModel } from "@/lib/openai/client";
import { summarizeCost } from "@/lib/openai/pricing";
import type { Direction } from "@/lib/validation";

const languageInstructions = {
  "en-vi": "Translate from English to natural Vietnamese. Keep meaning, tone, names and paragraph breaks. Return only the translation.",
  "vi-en": "Translate from Vietnamese to natural English. Keep meaning, tone, names and paragraph breaks. Return only the translation.",
  "en-en": "Rewrite the English in clear, natural English and explain difficult expressions briefly in English. Preserve the original meaning. Return only the rewritten text and concise explanation."
} as const;

export async function translateWithAI(
  supabase: Parameters<typeof checkDailyLimit>[0],
  { text, direction }: { text: string; direction: Direction },
  options?: { timeout: number; maxRetries: number }
) {
  const requestId = crypto.randomUUID();
  if (!await checkDailyLimit(supabase, "translation", requestId)) return { status: 429, body: {} };

  const response = await openaiClient().responses.create({
    model: openaiModel(),
    instructions: languageInstructions[direction],
    input: text,
    max_output_tokens: 6000,
    store: false
  }, options);
  await recordUsage(supabase, "translation", response.usage?.input_tokens ?? 0, response.usage?.output_tokens ?? 0, requestId);
  const translation = response.output_text?.trim();
  if (!translation) return { status: 502, body: {} };
  return { status: 200, body: { translation, usage: summarizeCost(response.model, response.usage) } };
}
