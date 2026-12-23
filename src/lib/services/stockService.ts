import { Prisma, StockMovementType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "./audit";
import { BusinessRuleError } from "./deliveryService";

export async function recordStockMovement(input: {
  qualityId: number;
  movementType: Exclude<StockMovementType, "IptalTersHareket">;
  quantity: string | number;
  reason?: string;
  description?: string;
  userId: number;
}) {
  const qty = new Prisma.Decimal(input.quantity).toDecimalPlaces(3);
  if (qty.lte(0)) {
    throw new BusinessRuleError("Stok miktarı sıfırdan büyük olmalıdır.");
  }

  const isAdjustment =
    input.movementType === "DuzeltmeGiris" || input.movementType === "DuzeltmeCikis";

  if (isAdjustment && !input.reason?.trim()) {
    throw new BusinessRuleError("Düzeltme hareketi için gerekçe zorunludur.");
  }

  return prisma.$transaction(async (tx) => {
    const quality = await tx.qualityClass.findUnique({
      where: { qualityId: input.qualityId },
    });
    if (!quality) {
      throw new BusinessRuleError("Kalite sınıfı bulunamadı.", 404);
    }

    await tx.$executeRaw`
      SELECT "quality_id" FROM "stock_balances" WHERE "quality_id" = ${input.qualityId} FOR UPDATE
    `;

    const isOutgoing =
      input.movementType === "Cikis" || input.movementType === "DuzeltmeCikis";

    if (isOutgoing) {
      const balance = await tx.stockBalance.findUnique({
        where: { qualityId: input.qualityId },
      });
      const currentQty = balance ? new Prisma.Decimal(balance.availableQuantity) : new Prisma.Decimal(0);
      if (currentQty.lt(qty)) {
        throw new BusinessRuleError(
          `Yetersiz stok: ${qty.toString()} kg çıkış için mevcut stok ${currentQty.toString()} kg.`,
          409
        );
      }
    }

    const movement = await tx.stockMovement.create({
      data: {
        qualityId: input.qualityId,
        movementType: input.movementType,
        quantity: qty,
        reason: input.reason?.trim() || null,
        description: input.description?.trim() || `Stok hareketi: ${input.movementType}`,
        createdBy: input.userId,
      },
    });

    await writeAuditLog(tx, {
      userId: input.userId,
      action: "STOCK_MOVEMENT_RECORDED",
      entityName: "StockMovement",
      entityId: movement.movementId,
      reason: input.reason?.trim(),
      newValue: {
        qualityId: input.qualityId,
        movementType: input.movementType,
        quantity: qty,
      },
    });

    return movement;
  });
}