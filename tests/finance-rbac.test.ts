import { PrismaClient, ProducerStatus, DeliveryStatus, UserRole } from "@prisma/client";
import { prisma } from "../src/lib/prisma";
import { getProducerBalanceSummary } from "../src/lib/services/financeService";
import { createAdvanceSafe, reverseAdvanceSafe } from "../src/lib/services/advanceService";
import { createDeductionSafe, reverseDeductionSafe } from "../src/lib/services/deductionService";
import { BusinessRuleError } from "../src/lib/services/deliveryService";
import { assertRole, PERMISSIONS, UnauthorizedError, ForbiddenError } from "../src/lib/rbac";

const db = new PrismaClient();

async function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error("ASSERTION FAILED: " + msg);
}

async function main() {
  const results: Array<{ name: string; status: "PASS" | "FAIL"; detail: string }> = [];

  // RBAC checks
  try {
    let uErr = false;
    try { assertRole(undefined, PERMISSIONS.MANAGE_FINANCE); } catch (e) { uErr = e instanceof UnauthorizedError; }
    await assert(uErr, "Missing session must throw UnauthorizedError");

    let fErr = false;
    try { assertRole("Depo" as UserRole, PERMISSIONS.MANAGE_FINANCE); } catch (e) { fErr = e instanceof ForbiddenError; }
    await assert(fErr, "Non-finance role must throw ForbiddenError");

    results.push({ name: "R1_RBAC_401_403", status: "PASS", detail: "401 and 403 enforced" });
  } catch (e: any) {
    results.push({ name: "R1_RBAC_401_403", status: "FAIL", detail: e?.message ?? String(e) });
  }

  const roleValue = (UserRole as Record<string, UserRole>).Muhasebe ?? Object.values(UserRole)[0];
  const user = await db.user.upsert({
    where: { username: "test_fin_admin" },
    update: {},
    create: { username: "test_fin_admin", passwordHash: "hash_test", fullName: "Fin Admin", role: roleValue, isActive: true },
  });

  const quality = await db.qualityClass.upsert({
    where: { qualityName: "Test Siirt Fin" },
    update: {},
    create: { qualityName: "Test Siirt Fin", isActive: true },
  });

  const activeProducer = await db.producer.upsert({
    where: { nationalId: "88888888888" },
    update: { status: ProducerStatus.Aktif },
    create: { nationalId: "88888888888", firstName: "Active", lastName: "Prod", phone: "05000000001", status: ProducerStatus.Aktif },
  });

  const passiveProducer = await db.producer.upsert({
    where: { nationalId: "77777777777" },
    update: { status: ProducerStatus.Pasif },
    create: { nationalId: "77777777777", firstName: "Passive", lastName: "Prod", phone: "05000000002", status: ProducerStatus.Pasif },
  });

  // F1
  try {
    let rejected = false;
    try { await createDeductionSafe({ producerId: activeProducer.producerId, amount: "50.00", reason: "   ", userId: user.userId }); }
    catch (e) { rejected = e instanceof BusinessRuleError; }
    await assert(rejected, "Empty deduction reason must be rejected");
    results.push({ name: "F1_DEDUCTION_REASON_REQUIRED", status: "PASS", detail: "Empty reason rejected" });
  } catch (e: any) {
    results.push({ name: "F1_DEDUCTION_REASON_REQUIRED", status: "FAIL", detail: e?.message ?? String(e) });
  }

  // F2
  try {
    let advRejected = false;
    try { await createAdvanceSafe({ producerId: passiveProducer.producerId, amount: "100.00", description: "Test", userId: user.userId }); }
    catch (e) { advRejected = e instanceof BusinessRuleError; }
    await assert(advRejected, "Advance for Pasif must be rejected");

    let dedRejected = false;
    try { await createDeductionSafe({ producerId: passiveProducer.producerId, amount: "50.00", reason: "Test", userId: user.userId }); }
    catch (e) { dedRejected = e instanceof BusinessRuleError; }
    await assert(dedRejected, "Deduction for Pasif must be rejected");

    results.push({ name: "F2_PASSIVE_PRODUCER_BLOCKED", status: "PASS", detail: "Blocked for Pasif" });
  } catch (e: any) {
    results.push({ name: "F2_PASSIVE_PRODUCER_BLOCKED", status: "FAIL", detail: e?.message ?? String(e) });
  }

  // F3
  try {
    await db.payment.deleteMany({ where: { producerId: activeProducer.producerId } });
    await db.advance.deleteMany({ where: { producerId: activeProducer.producerId } });
    await db.deduction.deleteMany({ where: { producerId: activeProducer.producerId } });
    await db.delivery.deleteMany({ where: { producerId: activeProducer.producerId } });
    await db.delivery.createMany({
      data: [
        { producerId: activeProducer.producerId, qualityId: quality.qualityId, grossWeight: "100.000", tareWeight: "0.000", netWeight: "100.000", unitPrice: "5.00", totalAmount: "500.00", status: DeliveryStatus.TeslimatOnaylandi, stockPosted: true, createdBy: user.userId },
        { producerId: activeProducer.producerId, qualityId: quality.qualityId, grossWeight: "100.000", tareWeight: "0.000", netWeight: "100.000", unitPrice: "5.00", totalAmount: "500.00", status: DeliveryStatus.TeslimatOnaylandi, stockPosted: true, createdBy: user.userId },
      ],
    });

    const adv = await createAdvanceSafe({ producerId: activeProducer.producerId, amount: "200.00", description: "Avans 1", userId: user.userId });
    const ded = await createDeductionSafe({ producerId: activeProducer.producerId, amount: "100.00", reason: "Kantar farki", userId: user.userId });

    const beforeSummary = await prisma.$transaction((tx) => getProducerBalanceSummary(tx, activeProducer.producerId));
    await assert(beforeSummary.netEntitlement.toString() === "700", `Expected 700, got ${beforeSummary.netEntitlement.toString()}`);

    const advRevRes = await Promise.allSettled([
      reverseAdvanceSafe({ advanceId: adv.advanceId, reason: "Rev A", userId: user.userId }),
      reverseAdvanceSafe({ advanceId: adv.advanceId, reason: "Rev B", userId: user.userId }),
    ]);
    await assert(advRevRes.filter((r) => r.status === "fulfilled").length === 1, "Advance reversal once");

    const dedRevRes = await Promise.allSettled([
      reverseDeductionSafe({ deductionId: ded.deductionId, reason: "Rev A", userId: user.userId }),
      reverseDeductionSafe({ deductionId: ded.deductionId, reason: "Rev B", userId: user.userId }),
    ]);
    await assert(dedRevRes.filter((r) => r.status === "fulfilled").length === 1, "Deduction reversal once");

    const afterSummary = await prisma.$transaction((tx) => getProducerBalanceSummary(tx, activeProducer.producerId));
    await assert(afterSummary.netEntitlement.toString() === "1000", `Expected 1000, got ${afterSummary.netEntitlement.toString()}`);

    results.push({ name: "F3_NO_DOUBLE_COUNT_AND_IDEMPOTENT_REVERSALS", status: "PASS", detail: "700 -> 1000" });
  } catch (e: any) {
    results.push({ name: "F3_NO_DOUBLE_COUNT_AND_IDEMPOTENT_REVERSALS", status: "FAIL", detail: e?.message ?? String(e) });
  }

  console.log(JSON.stringify(results, null, 2));
  if (results.some((r) => r.status === "FAIL")) process.exitCode = 1;
}

main().finally(async () => {
  await db.$disconnect();
  await prisma.$disconnect();
});