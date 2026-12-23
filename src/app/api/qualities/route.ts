import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { writeAuditLog } from "@/lib/services/audit";

const createQualitySchema = z.object({
  qualityName: z.string().trim().min(2, "Kalite adı en az 2 karakter olmalıdır."),
  description: z.string().trim().optional().nullable(),
  initialPrice: z.coerce.number().positive("Fiyat 0'dan büyük olmalıdır.").optional().nullable(),
});

export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Oturum açmanız gerekiyor." }, { status: 401 });
    }

    const now = new Date();
    const qualities = await prisma.qualityClass.findMany({
      orderBy: { qualityId: "asc" },
      include: {
        stockBalance: { select: { availableQuantity: true } },
        priceHistories: {
          where: {
            validFrom: { lte: now },
            OR: [{ validTo: null }, { validTo: { gt: now } }],
          },
          orderBy: { validFrom: "desc" },
          take: 1,
        },
        _count: { select: { deliveries: true } },
      },
    });

    const data = qualities.map((q) => {
      const activePrice = q.priceHistories[0] ?? null;
      return {
        qualityId: q.qualityId,
        qualityName: q.qualityName,
        description: q.description,
        isActive: q.isActive,
        deliveryCount: q._count.deliveries,
        availableStockKg: Number(q.stockBalance?.availableQuantity ?? 0),
        activeUnitPrice: activePrice ? Number(activePrice.unitPrice) : null,
        priceValidFrom: activePrice ? activePrice.validFrom : null,
      };
    });

    return NextResponse.json({ qualities: data });
  } catch (err) {
    console.error("GET /api/qualities error:", err);
    return NextResponse.json({ error: "Kalite sınıfları alınamadı." }, { status: 500 });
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
        { error: "Yeni kalite sınıfı ekleme yalnızca Yönetici yetkisine aittir." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = createQualitySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Geçersiz veri." },
        { status: 400 }
      );
    }

    const { qualityName, description, initialPrice } = parsed.data;
    const now = new Date();

    const created = await prisma.$transaction(async (tx) => {
      const exists = await tx.qualityClass.findUnique({ where: { qualityName } });
      if (exists) {
        throw new Error("DUPLICATE_QUALITY");
      }

      const quality = await tx.qualityClass.create({
        data: {
          qualityName,
          description: description || null,
          isActive: true,
        },
      });

      await tx.stockBalance.create({
        data: {
          qualityId: quality.qualityId,
          availableQuantity: 0,
        },
      });

      if (initialPrice != null) {
        await tx.priceHistory.create({
          data: {
            qualityId: quality.qualityId,
            unitPrice: initialPrice.toFixed(2),
            validFrom: now,
            createdBy: session.userId,
          },
        });
      }

      await writeAuditLog(tx, {
        userId: session.userId,
        action: "QUALITY_CREATED",
        entityName: "QualityClass",
        entityId: quality.qualityId,
        newValue: { qualityName, description, initialPrice },
      });

      return quality;
    });

    return NextResponse.json({ quality: created }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "DUPLICATE_QUALITY") {
      return NextResponse.json({ error: "Bu kalite adı zaten mevcut." }, { status: 409 });
    }
    console.error("POST /api/qualities error:", err);
    return NextResponse.json({ error: "Kalite eklenirken hata oluştu." }, { status: 500 });
  }
}
