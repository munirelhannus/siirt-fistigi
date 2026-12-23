import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { assertRole, PERMISSIONS, ForbiddenError, UnauthorizedError } from "@/lib/rbac";

const updateDeliverySchema = z.object({
  producerId: z.coerce.number().int().positive().optional(),
  grossWeight: z.coerce.number().positive().optional(),
  tareWeight: z.coerce.number().min(0).optional(),
  qualityId: z.coerce.number().int().positive().nullable().optional(),
  unitPrice: z.coerce.number().min(0).nullable().optional(),
  deliveryDate: z.string().optional(),
  status: z.enum(["KaliteOnaylandi"]).optional(),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    assertRole(session?.role, PERMISSIONS.READ_DELIVERIES);

    const { id } = await context.params;
    const deliveryId = Number(id);
    if (!Number.isInteger(deliveryId) || deliveryId <= 0) {
      return NextResponse.json({ error: "Geçersiz teslimat ID." }, { status: 400 });
    }

    const delivery = await prisma.delivery.findUnique({
      where: { deliveryId },
      include: {
        producer: true,
        quality: true,
        creator: { select: { userId: true, fullName: true } },
        approver: { select: { userId: true, fullName: true } },
      },
    });

    if (!delivery) {
      return NextResponse.json({ error: "Teslimat bulunamadı." }, { status: 404 });
    }

    return NextResponse.json({ delivery });
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: err.message }, { status: 401 });
    }
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    console.error("DELIVERY_GET_ERROR:", err);
    return NextResponse.json({ error: "Teslimat detayı yüklenemedi." }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    const role = session?.role;
    const body = await req.json();
    const keys = Object.keys(body ?? {});
    const isQualityOnly =
      keys.length > 0 &&
      keys.every((k) => k === "qualityId" || k === "status") &&
      (role === "KalitePersoneli" || role === "Yonetici");

    if (isQualityOnly) {
      assertRole(role, PERMISSIONS.ASSIGN_QUALITY);
    } else {
      assertRole(role, PERMISSIONS.CREATE_DELIVERY);
    }

    const { id } = await context.params;
    const deliveryId = Number(id);
    if (!Number.isInteger(deliveryId) || deliveryId <= 0) {
      return NextResponse.json({ error: "Geçersiz teslimat ID." }, { status: 400 });
    }

    const existing = await prisma.delivery.findUnique({ where: { deliveryId } });
    if (!existing) {
      return NextResponse.json({ error: "Teslimat bulunamadı." }, { status: 404 });
    }

    if (existing.status === "IptalEdildi") {
      return NextResponse.json(
        { error: "İptal edilmiş teslimatlar düzenlenemez." },
        { status: 409 }
      );
    }
    if (!isQualityOnly && existing.status !== "Taslak") {
      return NextResponse.json(
        { error: "Yalnızca taslak (onaylanmamış) teslimatlar düzenlenebilir." },
        { status: 409 }
      );
    }

    const parsed = updateDeliverySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Geçersiz güncelleme verisi." },
        { status: 400 }
      );
    }

    if (
      parsed.data.status === "KaliteOnaylandi" &&
      !["Taslak", "TartimTamamlandi", "KaliteBekliyor", "KaliteOnaylandi"].includes(existing.status)
    ) {
      return NextResponse.json(
        { error: "Bu durumdan KaliteOnaylandi geçişine izin verilmez." },
        { status: 409 }
      );
    }

    const grossWeight = parsed.data.grossWeight ?? Number(existing.grossWeight);
    const tareWeight = parsed.data.tareWeight ?? Number(existing.tareWeight);
    const netWeight = Number((grossWeight - tareWeight).toFixed(3));
    if (netWeight <= 0) {
      return NextResponse.json(
        { error: "Net ağırlık (Brüt - Dara) 0'dan büyük olmalıdır." },
        { status: 400 }
      );
    }

    const unitPrice =
      parsed.data.unitPrice !== undefined
        ? parsed.data.unitPrice
        : existing.unitPrice !== null
          ? Number(existing.unitPrice)
          : null;
    const totalAmount = unitPrice != null ? Number((netWeight * unitPrice).toFixed(2)) : 0;

    const updated = await prisma.delivery.update({
      where: { deliveryId },
      data: {
        ...(parsed.data.producerId !== undefined ? { producerId: parsed.data.producerId } : {}),
        grossWeight,
        tareWeight,
        netWeight,
        ...(parsed.data.qualityId !== undefined ? { qualityId: parsed.data.qualityId } : {}),
        unitPrice,
        totalAmount,
        ...(parsed.data.deliveryDate ? { deliveryDate: new Date(parsed.data.deliveryDate) } : {}),
        ...(parsed.data.status ? { status: parsed.data.status } : {}),
      },
      include: {
        producer: { select: { producerId: true, firstName: true, lastName: true } },
        quality: { select: { qualityId: true, qualityName: true } },
      },
    });

    return NextResponse.json({ delivery: updated });
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: err.message }, { status: 401 });
    }
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    console.error("DELIVERY_PATCH_ERROR:", err);
    return NextResponse.json({ error: "Teslimat güncellenemedi." }, { status: 500 });
  }
}
