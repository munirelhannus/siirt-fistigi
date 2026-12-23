import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { assertRole, UnauthorizedError, ForbiddenError } from "@/lib/rbac";
import { getProducerBalanceSummary } from "@/lib/services/financeService";

function csvEscape(v: unknown): string {
  const s = String(v ?? "");
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET(req: Request) {
  try {
    const session = await getSession();
    assertRole(session?.role, ["Yonetici", "MuhasebePersoneli", "DepoSorumlusu"]);

    const { searchParams } = new URL(req.url);
    const format = searchParams.get("format");

    const [producers, deliveriesAgg, advancesAgg, deductionsAgg, paymentsAgg] =
      await Promise.all([
        prisma.producer.findMany({
          orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
          select: {
            producerId: true,
            firstName: true,
            lastName: true,
            nationalId: true,
            status: true,
          },
        }),
        prisma.delivery.aggregate({
          _sum: { netWeight: true, totalAmount: true },
          _count: { deliveryId: true },
        }),
        prisma.advance.aggregate({
          _sum: { amount: true },
          _count: { advanceId: true },
        }),
        prisma.deduction.aggregate({
          _sum: { amount: true },
          _count: { deductionId: true },
        }),
        prisma.payment.aggregate({
          _sum: { amount: true },
          _count: { paymentId: true },
        }),
      ]);

    const rows = await prisma.$transaction(async (tx) =>
      Promise.all(
        producers.map(async (p) => {
          const bal = await getProducerBalanceSummary(tx, p.producerId);
          const kgAgg = await prisma.delivery.aggregate({
          where: { producerId: p.producerId, status: "TeslimatOnaylandi" },
          _sum: { netWeight: true },
        });
        const totalKg = Number(kgAgg._sum?.netWeight ?? 0);
        return {
          totalKg,
            producerId: p.producerId,
            fullName: `${p.firstName} ${p.lastName}`.trim(),
            nationalId: p.nationalId,
            status: p.status,
            totalDeliveries: bal.totalDeliveries.toString(),
            totalAdvances: bal.totalAdvances.toString(),
            totalDeductions: bal.totalDeductions.toString(),
            totalPayments: bal.totalPayments.toString(),
            netEntitlement: bal.netEntitlement.toString(),
            remainingBalance: bal.remainingBalance.toString(),
          };
        })
      )
    );

    if (format === "csv") {
      const headers = [
        "producerId",
        "fullName",
        "nationalId",
        "status",
        "totalDeliveries",
        "totalAdvances",
        "totalDeductions",
        "totalPayments",
        "netEntitlement",
        "remainingBalance",
      ];
      const lines = [
        headers.join(","),
        ...rows.map((r) => headers.map((h) => csvEscape(r[h as keyof typeof r])).join(",")),
      ];
      return new NextResponse(lines.join("\n"), {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="raporlar.csv"',
        },
      });
    }

    return NextResponse.json({
      totals: {
        producersCount: producers.length,
        deliveriesCount: deliveriesAgg._count?.deliveryId ?? 0,
        totalDeliveryKg: (deliveriesAgg._sum.netWeight ?? 0).toString(),
        totalDeliveryAmount: (deliveriesAgg._sum?.totalAmount ?? 0).toString(),
        advancesCount: advancesAgg._count.advanceId,
        totalAdvances: (advancesAgg._sum.amount ?? 0).toString(),
        deductionsCount: deductionsAgg._count.deductionId,
        totalDeductions: (deductionsAgg._sum.amount ?? 0).toString(),
        paymentsCount: paymentsAgg._count.paymentId,
        totalPayments: (paymentsAgg._sum.amount ?? 0).toString(),
      },
      rows,
    });
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: err instanceof Error ? err.message : "Unauthorized" }, { status: 401 });
    }
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err instanceof Error ? err.message : "Forbidden" }, { status: 403 });
    }
    return NextResponse.json({ error: "Rapor verileri yüklenemedi." }, { status: 500 });
  }
}
