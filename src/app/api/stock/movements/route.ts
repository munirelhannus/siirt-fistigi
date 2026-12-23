import { NextResponse } from "next/server";
import { Prisma, StockMovementType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

const ALLOWED_TYPES = new Set<string>(Object.values(StockMovementType));

export async function GET(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Oturum açmanız gerekiyor." }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const movementType = searchParams.get("movementType");
    const qualityIdRaw = searchParams.get("qualityId");

    const where: Prisma.StockMovementWhereInput = {};

    if (movementType && movementType !== "ALL" && ALLOWED_TYPES.has(movementType)) {
      where.movementType = movementType as StockMovementType;
    }

    if (qualityIdRaw) {
      const qId = Number(qualityIdRaw);
      if (Number.isInteger(qId) && qId > 0) {
        where.qualityId = qId;
      }
    }

    const movements = await prisma.stockMovement.findMany({
      where,
      orderBy: { movementId: "desc" },
      take: 200,
      include: {
        quality: {
          select: { qualityId: true, qualityName: true },
        },
        creator: {
          select: { userId: true, fullName: true },
        },
      },
    });

    return NextResponse.json({ movements });
  } catch (err) {
    console.error("GET /api/stock/movements error:", err);
    return NextResponse.json(
      { error: "Stok hareketleri alınamadı." },
      { status: 500 }
    );
  }
}
