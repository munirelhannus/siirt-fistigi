import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { writeAuditLog } from "@/lib/services/audit";

const updatePriceSchema = z.object({
  qualityId: z.coerce.number().int().positive(),
  unitPrice: z.coerce.number().positive("Birim fiyat 0'dan büyük olmalıdır."),
});

export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Oturum açmanız gerekiyor." }, { status: 401 });
    }

    const history = await prisma.priceHistory.findMany({
      include: {
        quality: { select: { qualityId: true, qualityName: true } },
        creator: { select: { userId: true, fullName: true } },
      },
      orderBy: [{ validFrom: "desc" }],
      take: 100,
    });

    return NextResponse.json({ history });
  } catch (err) {
    console.error("GET /api/prices error:", err);
    return NextResponse.json({ error: "Fiyat geçmişi alınamadı." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Oturum açmanız gerekiyor." }, { status: 401 });
    }
    if (session.role !== "Yonetici") {
      return NextResponse.json(
        { error: "Fiyat güncelleme yalnızca Yönetici yetkisine aittir." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = updatePriceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Geçersiz fiyat." },
        { status: 400 }
      );
    }

    const { qualityId, unitPrice } = parsed.data;
    const now = new Date();

    const newPrice = await prisma.$transaction(async (tx) => {
      const quality = await tx.qualityClass.findUnique({ where: { qualityId } });
      if (!quality) {
        throw new Error("NOT_FOUND");
      }

      const activeOld = await tx.priceHistory.findFirst({
        where: {
          qualityId,
          validFrom: { lte: now },
          OR: [{ validTo: null }, { validTo: { gt: now } }],
        },
        orderBy: { validFrom: "desc" },
      });

      if (activeOld) {
        await tx.priceHistory.update({
          where: { priceId: activeOld.priceId },
          data: { validTo: now },
        });
      }

      const created = await tx.priceHistory.create({
        data: {
          qualityId,
          unitPrice: unitPrice.toFixed(2),
          validFrom: now,
          createdBy: session.userId,
        },
      });

      await writeAuditLog(tx, {
        userId: session.userId,
        action: "PRICE_UPDATED",
        entityName: "PriceHistory",
        entityId: created.priceId,
        oldValue: activeOld ? { unitPrice: activeOld.unitPrice } : null,
        newValue: { qualityId, unitPrice: created.unitPrice, validFrom: now },
      });

      return created;
    });

    return NextResponse.json({ price: newPrice }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return NextResponse.json({ error: "Kalite sınıfı bulunamadı." }, { status: 404 });
    }
    console.error("POST /api/prices error:", err);
    return NextResponse.json({ error: "Fiyat güncellenirken hata oluştu." }, { status: 500 });
  }
}
