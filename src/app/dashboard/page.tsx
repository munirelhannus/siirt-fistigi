import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { DashboardClient } from "@/components/dashboard/DashboardClient";
import type { SessionUser } from "@/components/dashboard/types";

export const instant = false;

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const user: SessionUser = {
    userId: Number(session.userId ?? 0),
    username: session.username ?? "user",
    fullName: (session as { fullName?: string }).fullName ?? session.username ?? "Kullanıcı",
    role: session.role as SessionUser["role"],
  };

  return <DashboardClient initialUser={user} />;
}