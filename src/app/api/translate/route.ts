import { NextRequest, NextResponse } from "next/server";
import { apiError, requireApiSession } from "@/lib/api";
import { hasOpenAIConfig } from "@/lib/config";
import { translateWithAI } from "@/lib/openai/translate";
import { translateSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const session = await requireApiSession();
  if (!session) return apiError("Bạn cần đăng nhập bằng tài khoản được phép.", 401);
  if (!hasOpenAIConfig()) return apiError("OpenAI API chưa được cấu hình.", 503);
  let body: unknown;
  try { body = await request.json(); } catch { return apiError("Dữ liệu không hợp lệ."); }
  const parsed = translateSchema.safeParse(body);
  if (!parsed.success) return apiError("Văn bản cần dịch dài tối đa 12.000 ký tự.");
  try {
    const { status, body } = await translateWithAI(session.supabase, parsed.data);
    if (status === 429) return apiError("Bạn đã hết lượt dịch hôm nay.", 429);
    if (status === 502) return apiError("Chưa nhận được bản dịch. Hãy thử lại.", 502);
    return NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return apiError("Không thể dịch lúc này. Hãy thử lại sau.", 502);
  }
}
