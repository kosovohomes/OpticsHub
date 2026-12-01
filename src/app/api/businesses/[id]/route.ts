import { db } from '@/lib/db'
import { requireMembershipOf } from '@/lib/session'
import { can } from '@/lib/permissions'
import { handler, ok, bad, readJson, ipOf } from '@/lib/api-helpers'
import { logAudit } from '@/lib/audit'

export const dynamic = 'force-dynamic'

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handler(async () => {
    const { id } = await params
    const { membership } = await requireMembershipOf(id)
    const business = await db.business.findUnique({
      where: { id },
      include: { capabilities: true, subscriptions: { include: { plan: true }, where: { status: 'active' }, take: 1 } },
    })
    if (!business) return bad('NOT_FOUND', 404)
    return ok({ business, role: membership.role })
  })
}

type Body = Partial<{
  tradeNameAr: string; tradeNameEn: string
  descriptionAr: string; descriptionEn: string
  logoUrl: string; bannerUrl: string
  city: string; address: string
  phone: string; whatsapp: string; email: string; website: string
  cliqAlias: string; cliqIban: string; bankName: string; bankAccountName: string
}>

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handler(async () => {
    const { id } = await params
    const { user, membership } = await requireMembershipOf(id)
    if (!can(membership, 'settings.manage')) return bad('FORBIDDEN', 403)
    const body = await readJson<Body>(req)
    const allowed = [
      'tradeNameAr', 'tradeNameEn', 'descriptionAr', 'descriptionEn', 'logoUrl', 'bannerUrl',
      'city', 'address', 'phone', 'whatsapp', 'email', 'website',
      'cliqAlias', 'cliqIban', 'bankName', 'bankAccountName',
    ] as const
    const data: Record<string, string> = {}
    for (const key of allowed) if (typeof body[key] === 'string') data[key] = (body[key] as string).trim()
    if (Object.keys(data).length === 0) return bad('NO_CHANGES')
    const before = await db.business.findUnique({ where: { id }, select: Object.fromEntries(allowed.map((k) => [k, true])) })
    const business = await db.business.update({ where: { id }, data })
    await logAudit({
      actorUserId: user.id, actorBusinessId: id, action: 'business.profile_updated',
      entityType: 'Business', entityId: id, oldValues: before, newValues: data, ipAddress: ipOf(req),
    })
    return ok({ ok: true })
  })
}
