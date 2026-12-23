import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { ForbiddenError, UnauthorizedError } from "@/lib/rbac";
import { cancelApprovedDelivery, BusinessRuleError } from "@/lib/services/deliveryService";

const cancelSchema = z.object({
  reason: z.string().trim().min(1, "İptal gerekçesi zorunludur."),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      throw new UnauthorizedError("Oturum açmanız gerekiyor.");
    }
    if (session.role !== "Yonetici") {
      throw new ForbiddenError("Teslimat iptali yalnızca Yönetici (Yonetici) yetkisine aittir.");
    }

    const { id } = await context.params;
    const deliveryId = Number(id);
    if (!Number.isInteger(deliveryId) || deliveryId <= 0) {
      return NextResponse.json({ error: "Geçersiz teslimat ID." }, { status: 400 });
    }

    const body = await req.json();
    const parsed = cancelSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "İptal gerekçesi zorunludur." }, { status: 400 });
    }

    const delivery = await cancelApprovedDelivery(
      deliveryId,
      session.userId,
      parsed.data.reason
    );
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
    return NextResponse.json({ error: "İptal sırasında hata oluştu." }, { status: 500 });
  }
}