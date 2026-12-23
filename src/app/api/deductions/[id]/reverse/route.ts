import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { assertRole, PERMISSIONS, ForbiddenError, UnauthorizedError } from "@/lib/rbac";
import { reverseDeductionSafe } from "@/lib/services/deductionService";
import { BusinessRuleError } from "@/lib/services/deliveryService";

const reverseSchema = z.object({
  reason: z.string().trim().min(1).max(300),
});

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession();
    assertRole(session?.role, PERMISSIONS.MANAGE_FINANCE);

    const { id } = await context.params;
    const deductionId = Number(id);
    if (!Number.isInteger(deductionId) || deductionId <= 0) {
      return NextResponse.json({ error: "Geçersiz kesinti ID." }, { status: 400 });
    }

    const body = await req.json();
    const parsed = reverseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Ters kayıt gerekçesi zorunludur." }, { status: 400 });
    }

    const result = await reverseDeductionSafe({
      deductionId,
      reason: parsed.data.reason,
      userId: session!.userId,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    if (err instanceof UnauthorizedError) return NextResponse.json({ error: err.message }, { status: 401 });
    if (err instanceof ForbiddenError) return NextResponse.json({ error: err.message }, { status: 403 });
    if (err instanceof BusinessRuleError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json({ error: "Kesinti ters kaydı sırasında hata oluştu." }, { status: 500 });
  }
}