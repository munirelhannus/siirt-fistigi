import { PrismaClient, DeliveryStatus, UserRole, ProducerStatus } from "@prisma/client";
import { approveDelivery, cancelApprovedDelivery, BusinessRuleError } from "../src/lib/services/deliveryService";
import { recordStockMovement } from "../src/lib/services/stockService";

const prisma = new PrismaClient();

async function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error("ASSERTION FAILED: " + msg);
}

async function main() {
  const results: Array<{ name: string; status: "PASS" | "FAIL"; detail: string }> = [];

  const user = await prisma.user.upsert({
    where: { username: "test_admin_int" },
    update: {},
    create: {
      username: "test_admin_int",
      passwordHash: "hash_test",
      fullName: "Test Admin",
      role: UserRole.Yonetici,
      isActive: true,
    },
  });

  const quality = await prisma.qualityClass.upsert({
    where: { qualityName: "Test Siirt 1" },
    update: {},
    create: { qualityName: "Test Siirt 1", isActive: true },
  });

  const producer = await prisma.producer.upsert({
    where: { nationalId: "99999999999" },
    update: {},
    create: {
      nationalId: "99999999999",
      firstName: "Test",
      lastName: "Producer",
      phone: "05000000000",
      status: ProducerStatus.Aktif,
    },
  });

  const now = new Date();
  const activePrice = await prisma.priceHistory.findFirst({
    where: { qualityId: quality.qualityId, validTo: null },
  });
  if (!activePrice) {
    await prisma.priceHistory.create({
      data: {
        qualityId: quality.qualityId,
        unitPrice: "100.00",
        validFrom: new Date(now.getTime() - 86400000),
        createdBy: user.userId,
      },
    });
  }

  // T1
  try {
    const draftDel = await prisma.delivery.create({
      data: {
        producerId: producer.producerId,
        qualityId: quality.qualityId,
        grossWeight: "100.000", tareWeight: "10.000", netWeight: "90.000",
        status: DeliveryStatus.Taslak, stockPosted: false, createdBy: user.userId,
      },
    });
    let rejectedDraft = false;
    try { await approveDelivery(draftDel.deliveryId, user.userId); } catch (e) { rejectedDraft = e instanceof BusinessRuleError; }
    await assert(rejectedDraft, "Taslak delivery should be rejected");

    const cancelledDel = await prisma.delivery.create({
      data: {
        producerId: producer.producerId,
        qualityId: quality.qualityId,
        grossWeight: "100.000", tareWeight: "10.000", netWeight: "90.000",
        status: DeliveryStatus.IptalEdildi, cancelReason: "Pre-cancelled", stockPosted: false, createdBy: user.userId,
      },
    });
    let rejectedCancelled = false;
    try { await approveDelivery(cancelledDel.deliveryId, user.userId); } catch (e) { rejectedCancelled = e instanceof BusinessRuleError; }
    await assert(rejectedCancelled, "IptalEdildi delivery should be rejected");

    results.push({ name: "T1_REJECT_INVALID_STATE_APPROVE", status: "PASS", detail: "Taslak and IptalEdildi rejected" });
  } catch (e: any) {
    results.push({ name: "T1_REJECT_INVALID_STATE_APPROVE", status: "FAIL", detail: e?.message ?? String(e) });
  }

  // T2
  try {
    const readyDel = await prisma.delivery.create({
      data: {
        producerId: producer.producerId,
        qualityId: quality.qualityId,
        grossWeight: "500.000", tareWeight: "50.000", netWeight: "450.000",
        status: DeliveryStatus.KaliteOnaylandi, stockPosted: false, createdBy: user.userId,
      },
    });
    await approveDelivery(readyDel.deliveryId, user.userId);
    await cancelApprovedDelivery(readyDel.deliveryId, user.userId, "Sequential cancel 1");
    await cancelApprovedDelivery(readyDel.deliveryId, user.userId, "Sequential cancel 2");

    const parallelRes = await Promise.allSettled([
      cancelApprovedDelivery(readyDel.deliveryId, user.userId, "Parallel cancel A"),
      cancelApprovedDelivery(readyDel.deliveryId, user.userId, "Parallel cancel B"),
    ]);

    const reversals = await prisma.stockMovement.findMany({
      where: { deliveryId: readyDel.deliveryId, movementType: "IptalTersHareket" },
    });
    await assert(reversals.length === 1, `Expected 1 reversal movement, got ${reversals.length}`);
    await assert(parallelRes.every((r) => r.status === "fulfilled"), "Parallel cancels should fulfill");

    results.push({ name: "T2_CANCEL_IDEMPOTENCY_SEQ_AND_PARALLEL", status: "PASS", detail: `reversals=${reversals.length}` });
  } catch (e: any) {
    results.push({ name: "T2_CANCEL_IDEMPOTENCY_SEQ_AND_PARALLEL", status: "FAIL", detail: e?.message ?? String(e) });
  }

  // T3
  try {
    const bal = await prisma.stockBalance.findUnique({ where: { qualityId: quality.qualityId } });
    const overQty = (Number(bal?.availableQuantity ?? 0) + 999999).toFixed(3);

    let cikisRejected = false;
    try {
      await recordStockMovement({ qualityId: quality.qualityId, movementType: "Cikis", quantity: overQty, description: "Over exit test", userId: user.userId });
    } catch (e) { cikisRejected = Boolean(e); }
    await assert(cikisRejected, "Cikis exceeding balance should be rejected");

    let adjRejected = false;
    try {
      await recordStockMovement({ qualityId: quality.qualityId, movementType: "DuzeltmeCikis", quantity: overQty, reason: "Over adjustment test", userId: user.userId });
    } catch (e) { adjRejected = Boolean(e); }
    await assert(adjRejected, "DuzeltmeCikis exceeding balance should be rejected");

    results.push({ name: "T3_REJECT_NEGATIVE_STOCK_MOVEMENTS", status: "PASS", detail: "Cikis and DuzeltmeCikis rejected" });
  } catch (e: any) {
    results.push({ name: "T3_REJECT_NEGATIVE_STOCK_MOVEMENTS", status: "FAIL", detail: e?.message ?? String(e) });
  }

  console.log(JSON.stringify(results, null, 2));
  if (results.some((r) => r.status === "FAIL")) process.exitCode = 1;
}

main().finally(() => prisma.$disconnect());