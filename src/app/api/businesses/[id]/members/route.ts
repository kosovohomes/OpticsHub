import { db } from '@/lib/db'
import { requireMembershipOf } from '@/lib/session'
import { can, ROLE_DEFAULTS, PERMISSION_KEYS, type PermissionKey } from '@/lib/permissions'
import { handler, ok, bad, readJson, ipOf } from '@/lib/api-helpers'
import { logAudit } from '@/lib/audit'

export const dynamic = 'force-dynamic'

type Body = { email: string; role: 'owner' | 'manager' | 'staff'; permissions?: string[] }

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handler(async () => {
    const { id } = await params
    const { user, membership } = await requireMembershipOf(id)
    if (!can(membership, 'team.manage')) return bad('FORBIDDEN', 403)
    const body = await readJson<Body>(req)
    if (!['owner', 'manager', 'staff'].includes(body.role)) return bad('BAD_ROLE')
    const target = await db.user.findUnique({ where: { email: (body.email || '').trim().toLowerCase() } })
    if (!target) return bad('USER_NOT_FOUND', 404)
    const existing = await db.businessMembership.findUnique({ where: { businessId_userId: { businessId: id, userId: target.id } } })
    if (existing) return bad('ALREADY_MEMBER', 409)

    const perms: Record<string, boolean> = {}
    for (const key of body.permissions || []) {
      if ((PERMISSION_KEYS as readonly string[]).includes(key)) perms[key] = true
    }
    const m = await db.businessMembership.create({
      data: {
        businessId: id, userId: target.id, role: body.role,
        permissions: JSON.stringify(perms) as unknown as object, invitedById: user.id,
      },
    })
    await logAudit({
      actorUserId: user.id, actorBusinessId: id, action: 'team.member_added',
      entityType: 'BusinessMembership', entityId: m.id,
      newValues: { email: target.email, role: body.role, permissions: perms }, ipAddress: ipOf(req),
    })
    return ok({ id: m.id })
  })
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handler(async () => {
    const { id } = await params
    await requireMembershipOf(id)
    const members = await db.businessMembership.findMany({
      where: { businessId: id },
      include: { user: { select: { id: true, email: true, fullName: true, phone: true, lastLoginAt: true } } },
      orderBy: { joinedAt: 'asc' },
    })
    return ok(members.map((m) => ({
      id: m.id, role: m.role, isActive: m.isActive, joinedAt: m.joinedAt,
      permissions: m.permissions || {},
      defaults: ROLE_DEFAULTS[m.role] || [],
      user: m.user,
    })))
  })
}
