import { db } from '@/lib/db'
import { requireBusinessContext, getSessionUser } from '@/lib/session'
import { can } from '@/lib/permissions'
import { validateTiers } from '@/lib/orders'
import { handler, ok, bad, readJson, ipOf } from '@/lib/api-helpers'
import { logAudit } from '@/lib/audit'

export const dynamic = 'force-dynamic'

type TierInput = { minQuantity: number; maxQuantity: number | null; unitPrice: number }
type Body = Partial<{
  sku: string; baseWholesalePrice: number; minOrderQuantity: number; quantityIncrement: number
  stockQuantity: number | null; availableFrom: string | null; availableUntil: string | null
  isActive: boolean; tiers: TierInput[]
}>

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handler(async () => {
    const { id } = await params
    const ctx = await requireBusinessContext()
    if (!can(ctx.membership, 'wholesale.offers')) return bad('FORBIDDEN', 403)
    const offer = await db.wholesaleOffer.findUnique({ where: { id }, include: { priceTiers: true } })
    if (!offer || offer.businessId !== ctx.business.id) return bad('NOT_FOUND', 404)
    const body = await readJson<Body>(req)

    const data: Record<string, unknown> = {}
    let moq = offer.minOrderQuantity
    if (typeof body.minOrderQuantity === 'number' && Number.isInteger(body.minOrderQuantity) && body.minOrderQuantity >= 1) {
      data.minOrderQuantity = body.minOrderQuantity
      moq = body.minOrderQuantity
    }
    if (typeof body.quantityIncrement === 'number' && Number.isInteger(body.quantityIncrement) && body.quantityIncrement >= 1) data.quantityIncrement = body.quantityIncrement
    if (typeof body.baseWholesalePrice === 'number' && body.baseWholesalePrice > 0) data.baseWholesalePrice = body.baseWholesalePrice
    if (typeof body.sku === 'string') data.sku = body.sku || null
    if (body.stockQuantity === null || (typeof body.stockQuantity === 'number' && body.stockQuantity >= 0)) data.stockQuantity = body.stockQuantity
    if (body.availableFrom !== undefined) data.availableFrom = body.availableFrom ? new Date(body.availableFrom) : null
    if (body.availableUntil !== undefined) data.availableUntil = body.availableUntil ? new Date(body.availableUntil) : null
    if (typeof body.isActive === 'boolean') data.isActive = body.isActive

    if (Array.isArray(body.tiers)) {
      if (body.tiers.length === 0) return bad('TIERS_REQUIRED')
      const tierError = validateTiers(body.tiers, moq)
      if (tierError) return bad(tierError)
    }

    await db.wholesaleOffer.update({ where: { id }, data })
    if (Array.isArray(body.tiers)) {
      await db.wholesalePriceTier.deleteMany({ where: { wholesaleOfferId: id } })
      await db.wholesalePriceTier.createMany({
        data: body.tiers.map((t, i) => ({ wholesaleOfferId: id, minQuantity: t.minQuantity, maxQuantity: t.maxQuantity, unitPrice: t.unitPrice, sortOrder: i })),
      })
    }
    const user = await getSessionUser()
    await logAudit({
      actorUserId: user?.id, actorBusinessId: ctx.business.id, action: 'wholesale_offer.updated',
      entityType: 'WholesaleOffer', entityId: id, newValues: body, ipAddress: ipOf(req),
    })
    return ok({ ok: true })
  })
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handler(async () => {
    const { id } = await params
    const ctx = await requireBusinessContext()
    if (!can(ctx.membership, 'wholesale.offers')) return bad('FORBIDDEN', 403)
    const offer = await db.wholesaleOffer.findUnique({ where: { id }, include: { _count: { select: { orderItems: true } } } })
    if (!offer || offer.businessId !== ctx.business.id) return bad('NOT_FOUND', 404)
    const user = await getSessionUser()
    if (offer._count.orderItems > 0) {
      await db.wholesaleOffer.update({ where: { id }, data: { isActive: false } })
      await logAudit({ actorUserId: user?.id, actorBusinessId: ctx.business.id, action: 'wholesale_offer.deactivated', entityType: 'WholesaleOffer', entityId: id, ipAddress: ipOf(req) })
      return ok({ deactivated: true })
    }
    await db.wholesaleOffer.delete({ where: { id } })
    await logAudit({ actorUserId: user?.id, actorBusinessId: ctx.business.id, action: 'wholesale_offer.deleted', entityType: 'WholesaleOffer', entityId: id, ipAddress: ipOf(req) })
    return ok({ deleted: true })
  })
}
