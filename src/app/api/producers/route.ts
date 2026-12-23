import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

const READ_ROLES = new Set(["Yonetici", "MuhasebePersoneli", "KantarPersoneli"]);
const WRITE_ROLES = new Set(["Yonetici"]);

export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Oturum açmanız gerekiyor." }, { status: 401 });
    }
    if (!READ_ROLES.has(String(session.role))) {
      return NextResponse.json({ error: "Bu bölüme erişim yetkiniz yok." }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") ?? "").trim();
    const status = (searchParams.get("status") ?? "").trim();

    const where: Record<string, unknown> = {};
    if (status === "Aktif" || status === "Pasif") {
      where.status = status;
    }
    if (q) {
      where.OR = [
        { firstName: { contains: q, mode: "insensitive" } },
        { lastName: { contains: q, mode: "insensitive" } },
        { nationalId: { contains: q } },
        { phone: { contains: q } },
      ];
    }

    const producers = await prisma.producer.findMany({
      where,
      orderBy: { producerId: "desc" },
    });

    return NextResponse.json({ producers });
  } catch (err) {
    console.error("PRODUCERS_GET_ERROR:", err);
    return NextResponse.json({ error: "Üretici listesi yüklenemedi." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Oturum açmanız gerekiyor." }, { status: 401 });
    }
    if (!WRITE_ROLES.has(String(session.role))) {
      return NextResponse.json({ error: "Üretici ekleme yetkiniz yok." }, { status: 403 });
    }

    const body = await req.json();
    const firstName = String(body.firstName ?? "").trim();
    const lastName = String(body.lastName ?? "").trim();
    const nationalId = String(body.nationalId ?? body.tcNo ?? "").replace(/\D/g, "").trim();
    const phone = String(body.phone ?? "").trim();
    const address = String(body.address ?? "").trim();
    const bankAccount = String(body.bankAccount ?? body.iban ?? "").trim();
    const status = body.status === "Pasif" ? "Pasif" : "Aktif";

    if (!firstName || !lastName) {
      return NextResponse.json({ error: "Ad ve soyad zorunludur." }, { status: 400 });
    }
    if (!/^\d{11}$/.test(nationalId)) {
      return NextResponse.json({ error: "TC Kimlik No 11 haneli olmalıdır." }, { status: 400 });
    }
    if (!phone) {
      return NextResponse.json({ error: "Telefon numarası zorunludur." }, { status: 400 });
    }

    const existing = await prisma.producer.findUnique({
      where: { nationalId },
      select: { producerId: true },
    });
    if (existing) {
      return NextResponse.json(
        { error: "DOC-01: Bu TC Kimlik No ile kayıtlı üretici zaten mevcut." },
        { status: 409 }
      );
    }

    const created = await prisma.producer.create({
      data: {
        firstName,
        lastName,
        nationalId,
        phone,
        address: address || null,
        bankAccount: bankAccount || null,
        status,
      },
    });

    return NextResponse.json({ producer: created }, { status: 201 });
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === "P2002") {
      return NextResponse.json(
        { error: "DOC-01: Mükerrer üretici kaydı engellendi." },
        { status: 409 }
      );
    }
    console.error("PRODUCERS_POST_ERROR:", err);
    return NextResponse.json({ error: "Üretici kaydedilemedi." }, { status: 500 });
  }
}