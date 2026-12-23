import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "./audit";
import { BusinessRuleError } from "./deliveryService";
import { assertActiveProducerLocked } from "./financeService";

export async function createDeductionSafe(input: {
  producerId: number;
  amount: string | number;
  reason: string;
  userId: number;
}) {
  const amountDec = new Prisma.Decimal(input.amount).toDecimalPlaces(2);
  if (amountDec.lte(0)) {
    throw new BusinessRuleError("Kesinti tutarı sıfırdan büyük olmalıdır.");
  }

  const trimmedReason = input.reason.trim();
  if (!trimmedReason) {
    throw new BusinessRuleError("Kesinti gerekçesi zorunludur.");
  }

  return prisma.$transaction(async (tx) => {
    await assertActiveProducerLocked(tx, input.producerId);

    const deduction = await tx.deduction.create({
      data: {
        producerId: input.producerId,
        amount: amountDec,
        reason: trimmedReason,
        isReversed: false,
        createdBy: input.userId,
      },
    });

    await writeAuditLog(tx, {
      userId: input.userId,
      action: "DEDUCTION_CREATED",
      entityName: "Deduction",
      entityId: deduction.deductionId,
      reason: trimmedReason,
      newValue: {
        producerId: input.producerId,
        amount: amountDec,
        reason: trimmedReason,
      },
    });

    return deduction;
  });
}

export async function reverseDeductionSafe(input: {
  deductionId: number;
  reason: string;
  userId: number;
}) {
  const trimmedReason = input.reason.trim();
  if (!trimmedReason) {
    throw new BusinessRuleError("Kesinti ters kayıt gerekçesi zorunludur.");
  }

  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`
      SELECT "deduction_id" FROM "deductions" WHERE "deduction_id" = ${input.deductionId} FOR UPDATE
    `;

    const original = await tx.deduction.findUnique({
      where: { deductionId: input.deductionId },
    });
    if (!original) {
      throw new BusinessRuleError("Kesinti kaydı bulunamadı.", 404);
    }

    await assertActiveProducerLocked(tx, original.producerId);

    if (original.isReversed || original.reversedByDeductionId !== null) {
      throw new BusinessRuleError("Bu kesinti zaten ters kayıt ile iptal edilmiş.", 409);
    }

    const existingReversal = await tx.deduction.findFirst({
      where: { reversedByDeductionId: original.deductionId },
    });
    if (existingReversal) {
      throw new BusinessRuleError("Bu kesinti için ters kayıt zaten mevcut.", 409);
    }

    const reversal = await tx.deduction.create({
      data: {
        producerId: original.producerId,
        amount: original.amount,
        reason: `Ters kayıt (#${original.deductionId}): ${trimmedReason}`,
        isReversed: true,
        reversedByDeductionId: original.deductionId,
        createdBy: input.userId,
      },
    });

    await tx.deduction.update({
      where: { deductionId: original.deductionId },
      data: {
        isReversed: true,
        reversedByDeductionId: reversal.deductionId,
      },
    });

    await writeAuditLog(tx, {
      userId: input.userId,
      action: "DEDUCTION_REVERSED",
      entityName: "Deduction",
      entityId: original.deductionId,
      reason: trimmedReason,
      oldValue: { isReversed: false, reversedByDeductionId: null },
      newValue: { isReversed: true, reversalDeductionId: reversal.deductionId },
    });

    return { originalDeductionId: original.deductionId, reversal };
  });
}