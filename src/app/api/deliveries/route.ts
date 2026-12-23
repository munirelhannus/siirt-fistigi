import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { assertRole, PERMISSIONS, ForbiddenError, UnauthorizedError } from "@/lib/rbac";

const createDeliverySchema = z.object({
  producerId: z.coerce.number().int().positive("Geçerli bir üretici seçin."),
  grossWeight: z.coerce.number().positive("Brüt ağırlık 0'dan büyük olmalıdır."),
  tareWeight: z.coerce.number().min(0, "Dara ağırlığı negatif olamaz.").default(0),
  qualityId: z.coerce.number().int().positive().nullable().optional(),
  unitPrice: z.coerce.number().min(0).nullable().optional(),
  deliveryDate: z.string().optional(),
});

export async function GET() {
  try {
    const session = await getSession();
    assertRole(session?.role, PERMISSIONS.READ_DELIVERIES);

    const deliveries = await prisma.delivery.findMany({
      include: {
        producer: { select: { producerId: true, firstName: true, lastName: true, phone: true } },
        quality: { select: { qualityId: true, qualityName: true } },
        creator: { select: { userId: true, fullName: true } },
        approver: { select: { userId: true, fullName: true } },
      },
      orderBy: { deliveryDate: "desc" },
    });

    return NextResponse.json({ deliveries });
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: err.message }, { status: 401 });
    }
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    console.error("DELIVERIES_GET_ERROR:", err);
    return NextResponse.json({ error: "Teslimatlar yüklenemedi." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    assertRole(session?.role, PERMISSIONS.CREATE_DELIVERY);

    const body = await req.json();
    const parsed = createDeliverySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Geçersiz teslimat verisi." },
        { status: 400 }
      );
    }

    const { producerId, grossWeight, tareWeight, deliveryDate } = parsed.data; const canQuality = session!.role === "Yonetici" || session!.role === "KalitePersoneli"; const qualityId = canQuality ? parsed.data.qualityId : null; const unitPrice = session!.role === "Yonetici" ? parsed.data.unitPrice : null;
    const netWeight = Number((grossWeight - tareWeight).toFixed(3));
    if (netWeight <= 0) {
      return NextResponse.json(
        { error: "Net ağırlık (Brüt - Dara) 0'dan büyük olmalıdır." },
        { status: 400 }
      );
    }

    const producer = await prisma.producer.findUnique({ where: { producerId } });
    if (!producer) {
      return NextResponse.json({ error: "Üretici bulunamadı." }, { status: 404 });
    }

    const totalAmount = unitPrice != null ? Number((netWeight * unitPrice).toFixed(2)) : 0;

    const delivery = await prisma.delivery.create({
      data: {
        producerId,
        grossWeight,
        tareWeight,
        netWeight,
        qualityId: qualityId ?? null,
        unitPrice: unitPrice ?? null,
        totalAmount,
        status: "Taslak",
        createdBy: session!.userId,
        ...(deliveryDate ? { deliveryDate: new Date(deliveryDate) } : {}),
      },
      include: {
        producer: { select: { producerId: true, firstName: true, lastName: true } },
        quality: { select: { qualityId: true, qualityName: true } },
      },
    });

    return NextResponse.json({ delivery }, { status: 201 });
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: err.message }, { status: 401 });
    }
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    console.error("DELIVERIES_POST_ERROR:", err);
    return NextResponse.json({ error: "Teslimat oluşturulamadı." }, { status: 500 });
  }
}