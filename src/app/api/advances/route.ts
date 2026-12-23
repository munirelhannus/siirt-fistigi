import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { assertRole, PERMISSIONS, ForbiddenError, UnauthorizedError } from "@/lib/rbac";
import { createAdvanceSafe } from "@/lib/services/advanceService";
import { BusinessRuleError } from "@/lib/services/deliveryService";

const createAdvanceSchema = z.object({
  producerId: z.number().int().positive(),
  amount: z.union([z.number().positive(), z.string().min(1)]),
  description: z.string().trim().min(1).max(300),
});

export async function POST(req: Request) {
  try {
    const session = await getSession();
    assertRole(session?.role, PERMISSIONS.MANAGE_FINANCE);

    const body = await req.json();
    const parsed = createAdvanceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Geçersiz avans bilgileri." }, { status: 400 });
    }

    const advance = await createAdvanceSafe({
      producerId: parsed.data.producerId,
      amount: parsed.data.amount,
      description: parsed.data.description,
      userId: session!.userId,
    });

    return NextResponse.json({ advance }, { status: 201 });
  } catch (err) {
    if (err instanceof UnauthorizedError) return NextResponse.json({ error: err.message }, { status: 401 });
    if (err instanceof ForbiddenError) return NextResponse.json({ error: err.message }, { status: 403 });
    if (err instanceof BusinessRuleError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json({ error: "Avans kaydı sırasında hata oluştu." }, { status: 500 });
  }
}