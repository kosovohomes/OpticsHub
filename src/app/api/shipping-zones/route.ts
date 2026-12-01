import { db } from '@/lib/db'
import { requireBusinessContext, getSessionUser } from '@/lib/session'
import { can } from '@/lib/permissions'
import { handler, ok, bad, readJson, ipOf } from '@/lib/api-helpers'
import { logAudit } from '@/lib/audit'

export const dynamic = 'force-dynamic'

type Body = { name: string; cities: string[]; price: number; estimatedDaysMin?: number | null; estimatedDaysMax?: number | null }

export async function GET(req: Request) {
  return handler(async () => {
    // Public: shipping options of a specific verified shop (used at checkout)
    const publicBusinessId = new URL(req.url).searchParams.get('businessId')
    if (publicBusinessId) {
      const business = await db.business.findUnique({ where: { id: publicBusinessId } })
      if (!business || !business.isVerified || !business.isActive) return ok({ items: [] })
      const zones = await db.shippingZone.findMany({ where: { businessId: publicBusinessId }, orderBy: { name: 'asc' } })
      return ok({ items: zones })
    }
    const ctx = await requireBusinessContext()
    const zones = await db.shippingZone.findMany({ where: { businessId: ctx.business.id }, orderBy: { name: 'asc' } })
    return ok({ items: zones })
  })
}

export async function POST(req: Request) {
  return handler(async () => {
    const ctx = await requireBusinessContext()
    if (!can(ctx.membership, 'retail.shipping')) return bad('FORBIDDEN', 403)
    const body = await readJson<Body>(req)
    if (!body.name || !Array.isArray(body.cities) || body.cities.length === 0 || !(body.price >= 0)) return bad('MISSING_FIELDS')
    const zone = await db.shippingZone.create({
      data: {
        businessId: ctx.business.id, name: body.name.trim(),
        cities: JSON.stringify(body.cities.map((c) => c.trim()).filter(Boolean)) as unknown as object,
        price: body.price,
        estimatedDaysMin: body.estimatedDaysMin ?? null,
        estimatedDaysMax: body.estimatedDaysMax ?? null,
      },
    })
    const user = await getSessionUser()
    await logAudit({ actorUserId: user?.id, actorBusinessId: ctx.business.id, action: 'shipping_zone.created', entityType: 'ShippingZone', entityId: zone.id, newValues: { name: body.name, price: body.price }, ipAddress: ipOf(req) })
    return ok({ id: zone.id })
  })
}
