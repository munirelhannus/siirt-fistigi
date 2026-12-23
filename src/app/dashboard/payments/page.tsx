import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { PaymentsClient } from "@/components/payments/PaymentsClient";
import type { SessionUser } from "@/components/dashboard/types";

export default async function PaymentsPage() {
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

  return <PaymentsClient user={user} />;
}
