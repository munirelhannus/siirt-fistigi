import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { assertRole, PERMISSIONS, ForbiddenError, UnauthorizedError } from "@/lib/rbac";
import { createDeductionSafe } from "@/lib/services/deductionService";
import { BusinessRuleError } from "@/lib/services/deliveryService";

const createDeductionSchema = z.object({
  producerId: z.number().int().positive(),
  amount: z.union([z.number().positive(), z.string().min(1)]),
  reason: z.string().trim().min(1).max(300),
});

export async function POST(req: Request) {
  try {
    const session = await getSession();
    assertRole(session?.role, PERMISSIONS.MANAGE_FINANCE);

    const body = await req.json();
    const parsed = createDeductionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Kesinti tutarı ve gerekçesi zorunludur." }, { status: 400 });
    }

    const deduction = await createDeductionSafe({
      producerId: parsed.data.producerId,
      amount: parsed.data.amount,
      reason: parsed.data.reason,
      userId: session!.userId,
    });

    return NextResponse.json({ deduction }, { status: 201 });
  } catch (err) {
    if (err instanceof UnauthorizedError) return NextResponse.json({ error: err.message }, { status: 401 });
    if (err instanceof ForbiddenError) return NextResponse.json({ error: err.message }, { status: 403 });
    if (err instanceof BusinessRuleError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json({ error: "Kesinti kaydı sırasında hata oluştu." }, { status: 500 });
  }
}