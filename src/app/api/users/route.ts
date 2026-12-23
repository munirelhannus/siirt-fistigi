import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { writeAuditLog } from "@/lib/services/audit";

const toggleSchema = z.object({
  userId: z.coerce.number().int().positive(),
  isActive: z.boolean(),
});

export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Oturum açmanız gerekiyor." }, { status: 401 });
    }
    if (session.role !== "Yonetici") {
      return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 403 });
    }

    const users = await prisma.user.findMany({
      orderBy: { userId: "asc" },
      select: {
        userId: true,
        username: true,
        fullName: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ users });
  } catch (err) {
    console.error("GET /api/users error:", err);
    return NextResponse.json({ error: "Kullanıcılar alınamadı." }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Oturum açmanız gerekiyor." }, { status: 401 });
    }
    if (session.role !== "Yonetici") {
      return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 403 });
    }

    const body = await req.json();
    const parsed = toggleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Geçersiz istek." }, { status: 400 });
    }

    const { userId, isActive } = parsed.data;
    if (userId === session.userId && !isActive) {
      return NextResponse.json(
        { error: "Kendi hesabınızı pasif hale getiremezsiniz." },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({
        where: { userId },
        select: { userId: true, isActive: true, username: true },
      });
      if (!existing) {
        throw new Error("NOT_FOUND");
      }

      const user = await tx.user.update({
        where: { userId },
        data: { isActive },
        select: {
          userId: true,
          username: true,
          fullName: true,
          role: true,
          isActive: true,
          createdAt: true,
        },
      });

      await writeAuditLog(tx, {
        userId: session.userId,
        action: isActive ? "USER_ACTIVATED" : "USER_DEACTIVATED",
        entityName: "User",
        entityId: userId,
        oldValue: { isActive: existing.isActive },
        newValue: { isActive },
      });

      return user;
    });

    return NextResponse.json({ user: updated });
  } catch (err) {
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return NextResponse.json({ error: "Kullanıcı bulunamadı." }, { status: 404 });
    }
    console.error("PATCH /api/users error:", err);
    return NextResponse.json({ error: "Kullanıcı güncellenemedi." }, { status: 500 });
  }
}
