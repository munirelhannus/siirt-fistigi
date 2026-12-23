import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";

export type AppRole =
  | "Yonetici"
  | "KantarPersoneli"
  | "KalitePersoneli"
  | "MuhasebePersoneli"
  | "DepoSorumlusu";

export class UnauthorizedError extends Error {
  status = 401 as const;
  constructor(message = "Oturum açmanız gerekiyor.") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

export class ForbiddenError extends Error {
  status = 403 as const;
  constructor(message = "Bu işlem için yetkiniz yok.") {
    super(message);
    this.name = "ForbiddenError";
  }
}

export const PERMISSIONS = {
  MANAGE_PRODUCERS: ["Yonetici"] as const,
  READ_PRODUCERS: ["Yonetici", "KantarPersoneli", "MuhasebePersoneli"] as const,
  CREATE_DELIVERY: ["Yonetici", "KantarPersoneli"] as const,
  APPROVE_OR_CANCEL_DELIVERY: ["Yonetici"] as const,
  READ_DELIVERIES: ["Yonetici", "KantarPersoneli", "MuhasebePersoneli", "KalitePersoneli"] as const,
  ASSIGN_QUALITY: ["Yonetici", "KalitePersoneli"] as const,
  MANAGE_FINANCE: ["Yonetici", "MuhasebePersoneli"] as const,
  MANAGE_STOCK: ["Yonetici", "DepoSorumlusu"] as const,
  VIEW_STOCK_REPORTS: ["Yonetici", "MuhasebePersoneli", "DepoSorumlusu"] as const,
} as const;

export function assertRole(role: string | undefined | null, allowedRoles: readonly string[]) {
  if (!role) throw new UnauthorizedError();
  if (!allowedRoles.includes(String(role))) throw new ForbiddenError();
}

export async function requireRole(allowedRoles: readonly AppRole[]) {
  const session = await getSession();
  if (!session) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Oturum açmanız gerekiyor." }, { status: 401 }),
    };
  }

  const role = String(session.role) as AppRole;
  if (!allowedRoles.includes(role)) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Bu işlem için yetkiniz yok." }, { status: 403 }),
    };
  }

  return { ok: true as const, session, role };
}