import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "./audit";
import { BusinessRuleError } from "./deliveryService";
import { assertActiveProducerLocked } from "./financeService";

export async function createAdvanceSafe(input: {
  producerId: number;
  amount: string | number;
  description: string;
  userId: number;
}) {
  const amountDec = new Prisma.Decimal(input.amount).toDecimalPlaces(2);
  if (amountDec.lte(0)) {
    throw new BusinessRuleError("Avans tutarı sıfırdan büyük olmalıdır.");
  }

  const trimmedDesc = input.description.trim();
  if (!trimmedDesc) {
    throw new BusinessRuleError("Avans açıklaması zorunludur.");
  }

  return prisma.$transaction(async (tx) => {
    await assertActiveProducerLocked(tx, input.producerId);

    const advance = await tx.advance.create({
      data: {
        producerId: input.producerId,
        amount: amountDec,
        description: trimmedDesc,
        isReversed: false,
        createdBy: input.userId,
      },
    });

    await writeAuditLog(tx, {
      userId: input.userId,
      action: "ADVANCE_CREATED",
      entityName: "Advance",
      entityId: advance.advanceId,
      newValue: {
        producerId: input.producerId,
        amount: amountDec,
        description: trimmedDesc,
      },
    });

    return advance;
  });
}

export async function reverseAdvanceSafe(input: {
  advanceId: number;
  reason: string;
  userId: number;
}) {
  const trimmedReason = input.reason.trim();
  if (!trimmedReason) {
    throw new BusinessRuleError("Avans ters kayıt gerekçesi zorunludur.");
  }

  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`
      SELECT "advance_id" FROM "advances" WHERE "advance_id" = ${input.advanceId} FOR UPDATE
    `;

    const original = await tx.advance.findUnique({
      where: { advanceId: input.advanceId },
    });
    if (!original) {
      throw new BusinessRuleError("Avans kaydı bulunamadı.", 404);
    }

    await assertActiveProducerLocked(tx, original.producerId);

    if (original.isReversed || original.reversedByAdvanceId !== null) {
      throw new BusinessRuleError("Bu avans zaten ters kayıt ile iptal edilmiş.", 409);
    }

    const existingReversal = await tx.advance.findFirst({
      where: { reversedByAdvanceId: original.advanceId },
    });
    if (existingReversal) {
      throw new BusinessRuleError("Bu avans için ters kayıt zaten mevcut.", 409);
    }

    const reversal = await tx.advance.create({
      data: {
        producerId: original.producerId,
        amount: original.amount,
        description: `Ters kayıt (#${original.advanceId}): ${trimmedReason}`,
        isReversed: true,
        reversedByAdvanceId: original.advanceId,
        createdBy: input.userId,
      },
    });

    await tx.advance.update({
      where: { advanceId: original.advanceId },
      data: {
        isReversed: true,
        reversedByAdvanceId: reversal.advanceId,
      },
    });

    await writeAuditLog(tx, {
      userId: input.userId,
      action: "ADVANCE_REVERSED",
      entityName: "Advance",
      entityId: original.advanceId,
      reason: trimmedReason,
      oldValue: { isReversed: false, reversedByAdvanceId: null },
      newValue: { isReversed: true, reversalAdvanceId: reversal.advanceId },
    });

    return { originalAdvanceId: original.advanceId, reversal };
  });
}