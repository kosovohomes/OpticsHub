import { db } from '@/lib/db'

type AuditInput = {
  actorUserId?: string | null
  actorBusinessId?: string | null
  action: string
  entityType?: string
  entityId?: string
  oldValues?: unknown
  newValues?: unknown
  ipAddress?: string | null
  userAgent?: string | null
}

export async function logAudit(input: AuditInput): Promise<void> {
  try {
    await db.auditLog.create({
      data: {
        actorUserId: input.actorUserId ?? null,
        actorBusinessId: input.actorBusinessId ?? null,
        action: input.action,
        entityType: input.entityType ?? null,
        entityId: input.entityId ?? null,
        oldValues: input.oldValues !== undefined ? (JSON.stringify(input.oldValues) as unknown as object) : undefined,
        newValues: input.newValues !== undefined ? (JSON.stringify(input.newValues) as unknown as object) : undefined,
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
      },
    })
  } catch {
    // audit logging must never break the main flow
  }
}
