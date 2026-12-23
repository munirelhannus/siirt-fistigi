import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "./audit";
import { BusinessRuleError } from "./deliveryService";

export async function getProducerBalanceSummary(
  tx: Prisma.TransactionClient,
  producerId: number
) {
  const deliveries = await tx.delivery.aggregate({
    where: { producerId, status: "TeslimatOnaylandi" },
    _sum: { totalAmount: true },
  });

  // يُجمع مرة واحدة على مستوى producerId (وليس لكل تسليم) لمنع الازدواج
  const advances = await tx.advance.aggregate({
    where: { producerId, isReversed: false },
    _sum: { amount: true },
  });

  const deductions = await tx.deduction.aggregate({
    where: { producerId, isReversed: false },
    _sum: { amount: true },
  });

  const payments = await tx.payment.aggregate({
    where: {
      producerId,
      status: { in: ["KismiOdendi", "Tamamlandi"] },
    },
    _sum: { amount: true },
  });

  const totalDeliveries = deliveries._sum.totalAmount ?? new Prisma.Decimal(0);
  const totalAdvances = advances._sum.amount ?? new Prisma.Decimal(0);
  const totalDeductions = deductions._sum.amount ?? new Prisma.Decimal(0);
  const totalPayments = payments._sum.amount ?? new Prisma.Decimal(0);

  const netEntitlement = totalDeliveries
    .sub(totalAdvances)
    .sub(totalDeductions)
    .toDecimalPlaces(2);

  const remainingBalance = netEntitlement.sub(totalPayments).toDecimalPlaces(2);

  return {
    totalDeliveries,
    totalAdvances,
    totalDeductions,
    totalPayments,
    netEntitlement,
    remainingBalance,
  };
}

export async function assertActiveProducerLocked(
  tx: Prisma.TransactionClient,
  producerId: number
) {
  await tx.$executeRaw`
    SELECT "producer_id" FROM "producers" WHERE "producer_id" = ${producerId} FOR UPDATE
  `;

  const producer = await tx.producer.findUnique({
    where: { producerId },
  });

  if (!producer) {
    throw new BusinessRuleError("Üretici bulunamadı.", 404);
  }

  if (producer.status !== "Aktif") {
    throw new BusinessRuleError(
      `Pasif üretici için finansal işlem yapılamaz (durum: ${producer.status}).`,
      409
    );
  }

  return producer;
}

export async function createPaymentSafe(input: {
  producerId: number;
  amount: string | number;
  paymentMethod: "Nakit" | "BankaTransferi";
  referenceNumber?: string;
  userId: number;
}) {
  const amountDec = new Prisma.Decimal(input.amount).toDecimalPlaces(2);
  if (amountDec.lte(0)) {
    throw new BusinessRuleError("Ödeme tutarı sıfırdan büyük olmalıdır.");
  }

  return prisma.$transaction(async (tx) => {
    await assertActiveProducerLocked(tx, input.producerId);

    const summary = await getProducerBalanceSummary(tx, input.producerId);
    if (amountDec.gt(summary.remainingBalance)) {
      throw new BusinessRuleError(
        `Ödeme tutarı (${amountDec}) kalan hak edişten (${summary.remainingBalance}) fazla olamaz.`
      );
    }

    const newPaidTotal = summary.totalPayments.add(amountDec);
    const nextStatus = newPaidTotal.eq(summary.netEntitlement)
      ? "Tamamlandi"
      : "KismiOdendi";

    const payment = await tx.payment.create({
      data: {
        producerId: input.producerId,
        amount: amountDec,
        paymentMethod: input.paymentMethod,
        referenceNumber: input.referenceNumber?.trim() || null,
        status: nextStatus,
        createdBy: input.userId,
      },
    });

    await writeAuditLog(tx, {
      userId: input.userId,
      action: "PAYMENT_CREATED",
      entityName: "Payment",
      entityId: payment.paymentId,
      newValue: {
        producerId: input.producerId,
        amount: amountDec,
        paymentMethod: input.paymentMethod,
        status: nextStatus,
        remainingAfter: summary.remainingBalance.sub(amountDec),
      },
    });

    return payment;
  });
}