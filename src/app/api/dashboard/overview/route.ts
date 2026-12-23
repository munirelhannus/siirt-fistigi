import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { UnauthorizedError } from "@/lib/rbac";

function serializeBigInt<T>(value: T): T {
  return JSON.parse(
    JSON.stringify(value, (_key, val) => (typeof val === "bigint" ? val.toString() : val))
  );
}

export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      throw new UnauthorizedError("Oturum açmanız gerekiyor.");
    }

    const [producers, deliveries, stockBalances, qualityClasses, payments, auditLogs] =
      await Promise.all([
        prisma.producer.findMany({
          orderBy: { producerId: "desc" },
          take: 50,
        }),
        prisma.delivery.findMany({
          orderBy: { deliveryId: "desc" },
          take: 50,
          include: {
            producer: { select: { firstName: true, lastName: true } },
          },
        }),
        prisma.stockBalance.findMany({
          orderBy: { qualityId: "asc" },
        }),
        prisma.qualityClass.findMany({
          select: { qualityId: true, qualityName: true },
        }),
        prisma.payment.findMany({
          orderBy: { paymentId: "desc" },
          take: 50,
          include: {
            producer: { select: { firstName: true, lastName: true } },
          },
        }),
        prisma.auditLog.findMany({
          orderBy: { logId: "desc" },
          take: 50,
          include: {
            user: { select: { username: true, role: true } },
          },
        }),
      ]);

    const qualityMap = new Map(qualityClasses.map((q) => [q.qualityId, q.qualityName]));

    const enrichedDeliveries = deliveries.map((d) => ({
      ...d,
      qualityName: d.qualityId ? qualityMap.get(d.qualityId) ?? null : null,
    }));

    const enrichedBalances = stockBalances.map((b) => ({
      ...b,
      qualityName: qualityMap.get(b.qualityId) ?? null,
    }));

    return NextResponse.json(
      serializeBigInt({
        producers,
        deliveries: enrichedDeliveries,
        stockBalances: enrichedBalances,
        payments,
        auditLogs,
      })
    );
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: err.message }, { status: 401 });
    }
    console.error("OVERVIEW_ERROR:", err);
    return NextResponse.json({ error: "Veriler yüklenemedi." }, { status: 500 });
  }
}