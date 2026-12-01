import { db } from '@/lib/db'
import { requireBusinessContext, getSessionUser } from '@/lib/session'
import { can } from '@/lib/permissions'
import { handler, ok, bad, readJson, ipOf } from '@/lib/api-helpers'
import { logAudit } from '@/lib/audit'

export const dynamic = 'force-dynamic'

type Body = Partial<{ name: string; cities: string[]; price: number; estimatedDaysMin: number | null; estimatedDaysMax: number | null }>

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handler(async () => {
    const { id } = await params
    const ctx = await requireBusinessContext()
    if (!can(ctx.membership, 'retail.shipping')) return bad('FORBIDDEN', 403)
    const zone = await db.shippingZone.findUnique({ where: { id } })
    if (!zone || zone.businessId !== ctx.business.id) return bad('NOT_FOUND', 404)
    const body = await readJson<Body>(req)
    const data: Record<string, unknown> = {}
    if (typeof body.name === 'string' && body.name.trim()) data.name = body.name.trim()
    if (Array.isArray(body.cities) && body.cities.length > 0) data.cities = JSON.stringify(body.cities.map((c) => c.trim()).filter(Boolean)) as unknown as object
    if (typeof body.price === 'number' && body.price >= 0) data.price = body.price
    if (body.estimatedDaysMin === null || typeof body.estimatedDaysMin === 'number') data.estimatedDaysMin = body.estimatedDaysMin
    if (body.estimatedDaysMax === null || typeof body.estimatedDaysMax === 'number') data.estimatedDaysMax = body.estimatedDaysMax
    if (Object.keys(data).length === 0) return bad('NO_CHANGES')
    await db.shippingZone.update({ where: { id }, data })
    const user = await getSessionUser()
    await logAudit({ actorUserId: user?.id, actorBusinessId: ctx.business.id, action: 'shipping_zone.updated', entityType: 'ShippingZone', entityId: id, newValues: data, ipAddress: ipOf(req) })
    return ok({ ok: true })
  })
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handler(async () => {
    const { id } = await params
    const ctx = await requireBusinessContext()
    if (!can(ctx.membership, 'retail.shipping')) return bad('FORBIDDEN', 403)
    const zone = await db.shippingZone.findUnique({ where: { id } })
    if (!zone || zone.businessId !== ctx.business.id) return bad('NOT_FOUND', 404)
    await db.shippingZone.delete({ where: { id } })
    const user = await getSessionUser()
    await logAudit({ actorUserId: user?.id, actorBusinessId: ctx.business.id, action: 'shipping_zone.deleted', entityType: 'ShippingZone', entityId: id, ipAddress: ipOf(req) })
    return ok({ ok: true })
  })
}
