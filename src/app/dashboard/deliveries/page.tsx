import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { assertRole, PERMISSIONS, ForbiddenError, UnauthorizedError } from "@/lib/rbac";
import type { SessionUser } from "@/components/dashboard/types";
import DeliveriesClient from "@/components/dashboard/DeliveriesClient";

export const instant = false;

export default async function DeliveriesPage() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  try {
    assertRole(session.role, PERMISSIONS.READ_DELIVERIES);
  } catch (err) {
    if (err instanceof UnauthorizedError) redirect("/login");
    if (err instanceof ForbiddenError) {
      return (
        <div className="p-6">
          <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-red-800">
            <h1 className="text-lg font-semibold">403 — Erişim Engellendi</h1>
            <p className="mt-1 text-sm">Bu sayfayı görüntüleme yetkiniz bulunmuyor.</p>
          </div>
        </div>
      );
    }
    throw err;
  }

  const user: SessionUser = {
    userId: Number(session.userId ?? 0),
    username: session.username ?? "user",
    fullName: (session as { fullName?: string }).fullName ?? session.username ?? "Kullanıcı",
    role: session.role as SessionUser["role"],
  };

  const [producers, qualityClasses] = await Promise.all([
    prisma.producer.findMany({
      where: { status: "Aktif" },
      select: { producerId: true, firstName: true, lastName: true },
      orderBy: { firstName: "asc" },
    }),
    user.role === "Yonetici" || user.role === "KalitePersoneli"
      ? prisma.qualityClass.findMany({
          where: { isActive: true },
          select: { qualityId: true, qualityName: true },
          orderBy: { qualityId: "asc" },
        })
      : Promise.resolve([]),
  ]);

  return (
    <DeliveriesClient
      initialUser={user}
      producers={producers}
      qualityClasses={qualityClasses}
    />
  );
}