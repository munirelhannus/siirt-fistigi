import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "./audit";

export class BusinessRuleError extends Error {
  constructor(message: string, public readonly status = 400) {
    super(message);
    this.name = "BusinessRuleError";
  }
}

export async function approveDelivery(deliveryId: number, userId: number) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`
      SELECT "delivery_id" FROM "deliveries" WHERE "delivery_id" = ${deliveryId} FOR UPDATE
    `;

    const delivery = await tx.delivery.findUnique({ where: { deliveryId } });
    if (!delivery) throw new BusinessRuleError("Teslimat bulunamadı.", 404);
    if (delivery.status === "IptalEdildi") {
      throw new BusinessRuleError("İptal edilmiş teslimat onaylanamaz.");
    }
    if (!delivery.qualityId) {
      throw new BusinessRuleError("Kalite sınıfı atanmadan teslimat onaylanamaz.");
    }

    if (delivery.status === "TeslimatOnaylandi" && delivery.stockPosted) {
      return delivery;
    }

    if (delivery.status !== "KaliteOnaylandi") {
      throw new BusinessRuleError(
        `Geçersiz durum geçişi: ${delivery.status} durumundan TeslimatOnaylandi geçişine izin verilmez.`
      );
    }

    await tx.$executeRaw`
      SELECT "quality_id" FROM "stock_balances" WHERE "quality_id" = ${delivery.qualityId} FOR UPDATE
    `;

    const now = new Date();
    const activePrice = await tx.priceHistory.findFirst({
      where: {
        qualityId: delivery.qualityId,
        validFrom: { lte: now },
        OR: [{ validTo: null }, { validTo: { gt: now } }],
      },
      orderBy: { validFrom: "desc" },
    });

    if (!activePrice) {
      throw new BusinessRuleError("Bu kalite sınıfı için aktif birim fiyat bulunamadı.");
    }

    const totalAmount = new Prisma.Decimal(delivery.netWeight)
      .mul(activePrice.unitPrice)
      .toDecimalPlaces(2);

    const updated = await tx.delivery.update({
      where: { deliveryId },
      data: {
        unitPrice: activePrice.unitPrice,
        totalAmount,
        status: "TeslimatOnaylandi",
        stockPosted: true,
        approvedBy: userId,
        approvedAt: now,
      },
    });

    const existingEntry = await tx.stockMovement.findFirst({
      where: { deliveryId, movementType: "Giris" },
    });

    if (!existingEntry) {
      await tx.stockMovement.create({
        data: {
          deliveryId,
          qualityId: delivery.qualityId,
          movementType: "Giris",
          quantity: delivery.netWeight,
          description: `Teslimat #${deliveryId} onayı`,
          createdBy: userId,
        },
      });
    }

    await writeAuditLog(tx, {
      userId,
      action: "DELIVERY_APPROVED",
      entityName: "Delivery",
      entityId: deliveryId,
      oldValue: { status: delivery.status, stockPosted: delivery.stockPosted },
      newValue: { status: updated.status, unitPrice: updated.unitPrice, totalAmount: updated.totalAmount },
    });

    return updated;
  });
}

export async function cancelApprovedDelivery(deliveryId: number, userId: number, reason: string) {
  const trimmedReason = reason.trim();
  if (!trimmedReason) {
    throw new BusinessRuleError("İptal gerekçesi zorunludur.", 400);
  }

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "delivery_id" FROM "deliveries" WHERE "delivery_id" = ${deliveryId} FOR UPDATE`;

    const delivery = await tx.delivery.findUnique({ where: { deliveryId } });
    if (!delivery) {
      throw new BusinessRuleError("Teslimat bulunamadı.", 404);
    }

    if (delivery.status === "IptalEdildi") {
      return delivery;
    }

    if (delivery.status !== "TeslimatOnaylandi") {
      throw new BusinessRuleError(
        `Yalnızca onaylanmış (TeslimatOnaylandi) teslimatlar iptal edilebilir. Mevcut durum: ${delivery.status}`,
        409
      );
    }

    let entryToReverse: { movementId: number; quantity: Prisma.Decimal } | null = null;
    if (delivery.stockPosted) {
      if (!delivery.qualityId) {
        throw new BusinessRuleError(
          "Stok işlenmiş teslimatta kalite sınıfı eksik; iptal engellendi.",
          409
        );
      }

      const qualityId = delivery.qualityId;

      const lockedBalances = await tx.$queryRaw<Array<{ quality_id: number }>>`
        SELECT "quality_id" FROM "stock_balances" WHERE "quality_id" = ${qualityId} FOR UPDATE
      `;
      if (lockedBalances.length === 0) {
        throw new BusinessRuleError(
          `Veri bütünlüğü hatası: Kalite #${qualityId} için stok bakiyesi kaydı bulunamadı.`,
          409
        );
      }

      const entry = await tx.stockMovement.findFirst({
        where: { deliveryId, qualityId, movementType: "Giris" },
      });
      if (!entry) {
        throw new BusinessRuleError(
          "Stok işlenmiş teslimat için teslimat ve kaliteyle eşleşen Giris hareketi bulunamadı.",
          409
        );
      }

      if (entry.deliveryId !== deliveryId || entry.qualityId !== qualityId) {
        throw new BusinessRuleError(
          "Veri bütünlüğü hatası: Giris hareketi teslimat veya kalite sınıfıyla uyuşmuyor.",
          409
        );
      }

      const reverseQty = new Prisma.Decimal(entry.quantity);
      if (reverseQty.lte(0)) {
        throw new BusinessRuleError(
          `Veri bütünlüğü hatası: Giris hareket miktarı pozitif olmalıdır (${reverseQty.toString()}).`,
          409
        );
      }

      const existingReversal = await tx.stockMovement.findFirst({
        where: {
          reversalOfMovementId: entry.movementId,
          movementType: "IptalTersHareket",
        },
      });
      if (existingReversal) {
        throw new BusinessRuleError(
          `Veri tutarsızlığı: Teslimat #${deliveryId} onaylı görünmesine rağmen iptal ters hareketi zaten mevcut.`,
          409
        );
      }

      const balance = await tx.stockBalance.findUnique({ where: { qualityId } });
      if (!balance) {
        throw new BusinessRuleError(
          `Veri bütünlüğü hatası: Kalite #${qualityId} için stok bakiyesi okunamadı.`,
          409
        );
      }

      const currentQty = new Prisma.Decimal(balance.availableQuantity);
      if (currentQty.lt(reverseQty)) {
        throw new BusinessRuleError(
          `Yetersiz stok: İptal için ${reverseQty.toString()} kg gerekli, mevcut stok ${currentQty.toString()} kg.`,
          409
        );
      }

      entryToReverse = { movementId: entry.movementId, quantity: entry.quantity };
    }

    const updated = await tx.delivery.update({
      where: { deliveryId },
      data: { status: "IptalEdildi", cancelReason: trimmedReason },
    });

    if (entryToReverse && delivery.qualityId) {
      await tx.stockMovement.create({
        data: {
          deliveryId,
          qualityId: delivery.qualityId,
          movementType: "IptalTersHareket",
          quantity: entryToReverse.quantity,
          reversalOfMovementId: entryToReverse.movementId,
          reason: trimmedReason,
          description: `Teslimat #${deliveryId} iptal ters hareketi`,
          createdBy: userId,
        },
      });
    }

    await writeAuditLog(tx, {
      userId,
      action: "DELIVERY_CANCELLED",
      entityName: "Delivery",
      entityId: deliveryId,
      reason: trimmedReason,
      oldValue: { status: delivery.status },
      newValue: { status: "IptalEdildi", cancelReason: trimmedReason },
    });

    return updated;
  });
}
