import { PrismaClient, Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash("123456", 12);

  const users = [
    { username: "yonetici", fullName: "Yönetici Kullanıcı", role: "Yonetici" as const },
    { username: "kantar", fullName: "Kantar Personeli", role: "KantarPersoneli" as const },
    { username: "kalite", fullName: "Kalite Personeli", role: "KalitePersoneli" as const },
    { username: "muhasebe", fullName: "Muhasebe Personeli", role: "MuhasebePersoneli" as const },
    { username: "depo", fullName: "Depo Sorumlusu", role: "DepoSorumlusu" as const },
  ];

  for (const u of users) {
    await prisma.user.upsert({
      where: { username: u.username },
      update: {},
      create: {
        username: u.username,
        fullName: u.fullName,
        role: u.role,
        passwordHash,
        isActive: true,
      },
    });
  }

  const admin = await prisma.user.findUniqueOrThrow({ where: { username: "yonetici" } });

  const quality = await prisma.qualityClass.upsert({
    where: { qualityName: "Siirt 1. Sınıf" },
    update: {},
    create: {
      qualityName: "Siirt 1. Sınıf",
      description: "Standart üstü kalite sınıfı",
      isActive: true,
    },
  });

  const existingPrice = await prisma.priceHistory.findFirst({
    where: { qualityId: quality.qualityId, validTo: null },
  });
  if (!existingPrice) {
    await prisma.priceHistory.create({
      data: {
        qualityId: quality.qualityId,
        unitPrice: new Prisma.Decimal("350.00"),
        validFrom: new Date(Date.now() - 1000 * 60 * 60 * 24),
        createdBy: admin.userId,
      },
    });
  }

  const producer = await prisma.producer.upsert({
    where: { nationalId: "12345678901" },
    update: {},
    create: {
      nationalId: "12345678901",
      firstName: "Ahmet",
      lastName: "Yılmaz",
      phone: "05551234567",
      address: "Siirt Merkez",
      status: "Aktif",
    },
  });

  const existingDelivery = await prisma.delivery.findFirst({
    where: { producerId: producer.producerId },
  });
  if (!existingDelivery) {
    await prisma.delivery.create({
      data: {
        producerId: producer.producerId,
        grossWeight: new Prisma.Decimal("520.000"),
        tareWeight: new Prisma.Decimal("20.000"),
        netWeight: new Prisma.Decimal("500.000"),
        qualityId: quality.qualityId,
        status: "KaliteOnaylandi",
        createdBy: admin.userId,
      },
    });
  }

  console.log("Seed completed. Default password for all users: 123456");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });