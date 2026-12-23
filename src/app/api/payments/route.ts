import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { assertRole, PERMISSIONS, ForbiddenError, UnauthorizedError } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { getProducerBalanceSummary, createPaymentSafe } from "@/lib/services/financeService";
import { BusinessRuleError } from "@/lib/services/deliveryService";

const paymentSchema = z.object({
  producerId: z.number().int().positive(),
  amount: z.union([z.number().positive(), z.string().min(1)]),
  paymentMethod: z.enum(["Nakit", "BankaTransferi"]),
  referenceNumber: z.string().max(100).optional(),
});

export async function GET(req: Request) {
  try {
    const session = await getSession();
    assertRole(session?.role, PERMISSIONS.MANAGE_FINANCE);

    const { searchParams } = new URL(req.url);
    const producerIdParam = searchParams.get("producerId");

    const producerRows = await prisma.producer.findMany({
      select: {
        producerId: true,
        firstName: true,
        lastName: true,
        nationalId: true,
        status: true,
      },
      orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
    });

    const producers = producerRows.map((p) => ({
      producerId: p.producerId,
      fullName: `${p.firstName} ${p.lastName}`.trim(),
      nationalId: p.nationalId,
      status: p.status,
    }));

    const selectedProducerId = producerIdParam
      ? Number(producerIdParam)
      : (producers.find((p: { status?: string }) => p.status === "Aktif")?.producerId ?? producers[0]?.producerId ?? null);

    let summary = null;
    let payments: Array<{
      paymentId: number;
      producerId: number;
      amount: string;
      paymentMethod: string;
      referenceNumber: string | null;
      status: string;
      paymentDate: Date;
    }> = [];

    if (selectedProducerId && Number.isInteger(selectedProducerId) && selectedProducerId > 0) {
      summary = await prisma.$transaction(async (tx) => {
        const s = await getProducerBalanceSummary(tx, selectedProducerId);
        return {
          totalDeliveries: s.totalDeliveries.toString(),
          totalAdvances: s.totalAdvances.toString(),
          totalDeductions: s.totalDeductions.toString(),
          totalPayments: s.totalPayments.toString(),
          netEntitlement: s.netEntitlement.toString(),
          remainingBalance: s.remainingBalance.toString(),
        };
      });

      const rows = await prisma.payment.findMany({
        where: { producerId: selectedProducerId },
        orderBy: { paymentDate: "desc" },
        take: 30,
        select: {
          paymentId: true,
          producerId: true,
          amount: true,
          paymentMethod: true,
          referenceNumber: true,
          status: true,
          paymentDate: true,
        },
      });

      payments = rows.map((r) => ({
        paymentId: r.paymentId,
        producerId: r.producerId,
        amount: r.amount.toString(),
        paymentMethod: r.paymentMethod,
        referenceNumber: r.referenceNumber,
        status: r.status,
        paymentDate: r.paymentDate,
      }));
    }

    return NextResponse.json({
      producers,
      selectedProducerId,
      summary,
      payments,
    });
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: err.message }, { status: 401 });
    }
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    return NextResponse.json({ error: "Ödeme verileri yüklenemedi." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getSession();
    assertRole(session?.role, PERMISSIONS.MANAGE_FINANCE);

    const body = await req.json();
    const parsed = paymentSchema.safeParse({
      ...body,
      producerId: Number(body?.producerId),
    });
    if (!parsed.success) {
      return NextResponse.json({ error: "Geçersiz ödeme bilgileri." }, { status: 400 });
    }

    const payment = await createPaymentSafe({
      producerId: parsed.data.producerId,
      amount: parsed.data.amount,
      paymentMethod: parsed.data.paymentMethod,
      referenceNumber: parsed.data.referenceNumber,
      userId: session!.userId,
    });

    return NextResponse.json({ payment }, { status: 201 });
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
    return NextResponse.json({ error: "Ödeme kaydı sırasında hata oluştu." }, { status: 500 });
  }
}
