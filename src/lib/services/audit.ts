import type { Prisma } from "@prisma/client";

export interface AuditInput {
  userId: number;
  action: string;
  entityName: string;
  entityId: string | number;
  reason?: string;
  oldValue?: unknown;
  newValue?: unknown;
}

export async function writeAuditLog(
  tx: Prisma.TransactionClient,
  input: AuditInput
): Promise<void> {
  await tx.auditLog.create({
    data: {
      userId: input.userId,
      action: input.action,
      entityName: input.entityName,
      entityId: String(input.entityId),
      reason: input.reason ?? null,
      oldValue: input.oldValue !== undefined ? JSON.stringify(input.oldValue) : null,
      newValue: input.newValue !== undefined ? JSON.stringify(input.newValue) : null,
    },
  });
}