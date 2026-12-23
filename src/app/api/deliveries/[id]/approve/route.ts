import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { assertRole, PERMISSIONS, ForbiddenError, UnauthorizedError } from "@/lib/rbac";
import { approveDelivery, BusinessRuleError } from "@/lib/services/deliveryService";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    assertRole(session?.role, PERMISSIONS.APPROVE_OR_CANCEL_DELIVERY);

    const { id } = await context.params;
    const deliveryId = Number(id);
    if (!Number.isInteger(deliveryId) || deliveryId <= 0) {
      return NextResponse.json({ error: "Geçersiz teslimat ID." }, { status: 400 });
    }

    const delivery = await approveDelivery(deliveryId, session!.userId);
    return NextResponse.json({ delivery });
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: err.message }, { status: 401 });
    }
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    if (err instanceof BusinessRuleError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Onay sırasında hata oluştu." }, { status: 500 });
  }
}