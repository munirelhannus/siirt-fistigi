import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

const READ_ROLES = new Set(["Yonetici", "MuhasebePersoneli", "KantarPersoneli"]);
const WRITE_ROLES = new Set(["Yonetici"]);

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Oturum açmanız gerekiyor." }, { status: 401 });
    }
    if (!READ_ROLES.has(String(session.role))) {
      return NextResponse.json({ error: "Bu bölüme erişim yetkiniz yok." }, { status: 403 });
    }

    const { id } = await context.params;
    const producerId = Number(id);
    if (!Number.isInteger(producerId) || producerId <= 0) {
      return NextResponse.json({ error: "Geçersiz üretici ID." }, { status: 400 });
    }

    const producer = await prisma.producer.findUnique({ where: { producerId } });
    if (!producer) {
      return NextResponse.json({ error: "Üretici bulunamadı." }, { status: 404 });
    }

    return NextResponse.json({ producer });
  } catch (err) {
    console.error("PRODUCER_GET_ERROR:", err);
    return NextResponse.json({ error: "Üretici detayı yüklenemedi." }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Oturum açmanız gerekiyor." }, { status: 401 });
    }
    if (!WRITE_ROLES.has(String(session.role))) {
      return NextResponse.json({ error: "Üretici güncelleme yetkiniz yok." }, { status: 403 });
    }

    const { id } = await context.params;
    const producerId = Number(id);
    if (!Number.isInteger(producerId) || producerId <= 0) {
      return NextResponse.json({ error: "Geçersiz üretici ID." }, { status: 400 });
    }

    const body = await req.json();
    const data: Record<string, unknown> = {};

    if (body.firstName !== undefined) {
      const v = String(body.firstName).trim();
      if (!v) return NextResponse.json({ error: "Ad boş olamaz." }, { status: 400 });
      data.firstName = v;
    }
    if (body.lastName !== undefined) {
      const v = String(body.lastName).trim();
      if (!v) return NextResponse.json({ error: "Soyad boş olamaz." }, { status: 400 });
      data.lastName = v;
    }
    const rawNationalId = body.nationalId ?? body.tcNo;
    if (rawNationalId !== undefined) {
      const nationalId = String(rawNationalId).replace(/\D/g, "").trim();
      if (!/^\d{11}$/.test(nationalId)) {
        return NextResponse.json({ error: "TC Kimlik No 11 haneli olmalıdır." }, { status: 400 });
      }
      const dup = await prisma.producer.findFirst({
        where: { nationalId, NOT: { producerId } },
        select: { producerId: true },
      });
      if (dup) {
        return NextResponse.json(
          { error: "DOC-01: Bu TC Kimlik No başka bir üreticide kayıtlı." },
          { status: 409 }
        );
      }
      data.nationalId = nationalId;
    }
    if (body.phone !== undefined) {
      const v = String(body.phone).trim();
      if (!v) return NextResponse.json({ error: "Telefon numarası boş olamaz." }, { status: 400 });
      data.phone = v;
    }
    if (body.address !== undefined) data.address = String(body.address).trim() || null;
    const rawBank = body.bankAccount ?? body.iban;
    if (rawBank !== undefined) data.bankAccount = String(rawBank).trim() || null;
    if (body.status !== undefined) {
      if (body.status !== "Aktif" && body.status !== "Pasif") {
        return NextResponse.json({ error: "Geçersiz durum değeri." }, { status: 400 });
      }
      data.status = body.status;
    }

    const updated = await prisma.producer.update({
      where: { producerId },
      data,
    });

    return NextResponse.json({ producer: updated });
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === "P2025") {
      return NextResponse.json({ error: "Üretici bulunamadı." }, { status: 404 });
    }
    if (code === "P2002") {
      return NextResponse.json(
        { error: "DOC-01: Mükerrer üretici kaydı engellendi." },
        { status: 409 }
      );
    }
    console.error("PRODUCER_PATCH_ERROR:", err);
    return NextResponse.json({ error: "Üretici güncellenemedi." }, { status: 500 });
  }
}