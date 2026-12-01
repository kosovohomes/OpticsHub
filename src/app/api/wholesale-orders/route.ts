import { db } from '@/lib/db'
import { getSessionUser, requireBusinessContext } from '@/lib/session'
import { can, capabilitiesOf } from '@/lib/permissions'
import { resolveWholesalePrice, round3 } from '@/lib/orders'
import { generateOrderNumber } from '@/lib/auth'
import { handler, ok, bad, readJson, ipOf } from '@/lib/api-helpers'
import { logAudit } from '@/lib/audit'

export const dynamic = 'force-dynamic'

type Body = {
  supplierBusinessId: string
  items: { offerId: string; qty: number }[]
  paymentArrangement?: string
  notes?: string
}

class WsError extends Error {
  code: string
  detail?: unknown
  constructor(code: string, detail?: unknown) { super(code); this.code = code; this.detail = detail }
}

/**
 * Direct wholesale ordering (spec §5.3, §8):
 * - Buyers must be members of a VERIFIED retail shop with the wholesale.buy permission.
 * - One supplier per order (enforced).
 * - MOQ / quantity increment / tiers / availability / stock are validated server-side.
 * - Supplier stock decrement is concurrency-safe (conditional update in a transaction).
 */
export async function POST(req: Request) {
  return handler(async () => {
    const user = await getSessionUser()
    if (!user) return bad('UNAUTHENTICATED', 401)
    const ctx = await requireBusinessContext()
    if (!capabilitiesOf(ctx.business).includes('retail_shop')) return bad('NOT_RETAIL_SHOP')
    if (!ctx.business.isVerified || !ctx.business.isActive) return bad('MUST_BE_VERIFIED', 403)
    if (!can(ctx.membership, 'wholesale.buy')) return bad('FORBIDDEN', 403)

    const body = await readJson<Body>(req)
    if (!body.supplierBusinessId) return bad('MISSING_SUPPLIER')
    if (!Array.isArray(body.items) || body.items.length === 0) return bad('EMPTY_ORDER')
    if (body.supplierBusinessId === ctx.business.id) return bad('SELF_ORDER')

    const supplier = await db.business.findUnique({ where: { id: body.supplierBusinessId }, include: { capabilities: true } })
    if (!supplier || !supplier.isVerified || !supplier.isActive || !capabilitiesOf(supplier).includes('wholesale_supplier')) {
      return bad('SUPPLIER_UNAVAILABLE', 404)
    }

    try {
      const result = await db.$transaction(async (tx) => {
        let subtotal = 0
        const itemRows: {
          wholesaleOfferId: string; productNameSnapshot: string; skuSnapshot: string | null
          quantity: number; unitPrice: number; appliedTierMinQty: number | null; lineTotal: number
        }[] = []

        for (const it of body.items) {
          const offer = await tx.wholesaleOffer.findUnique({
            where: { id: it.offerId },
            include: { productMaster: true, priceTiers: { orderBy: { minQuantity: 'asc' } } },
          })
          if (!offer || offer.businessId !== body.supplierBusinessId) throw new WsError('OFFER_NOT_FOUND', it.offerId)
          const res = resolveWholesalePrice(offer as never, offer.priceTiers as never, it.qty)
          if (!res.ok) throw new WsError(res.code, res.message)
          // Concurrency-safe stock reservation for tracked offers
          if (offer.stockQuantity !== null) {
            const upd = await tx.wholesaleOffer.updateMany({
              where: { id: offer.id, stockQuantity: { gte: it.qty } },
              data: { stockQuantity: { decrement: it.qty } },
            })
            if (upd.count !== 1) throw new WsError('INSUFFICIENT_STOCK', offer.productMaster.nameEn)
          }
          subtotal = round3(subtotal + res.lineTotal)
          itemRows.push({
            wholesaleOfferId: offer.id,
            productNameSnapshot: `${offer.productMaster.nameEn} / ${offer.productMaster.nameAr}`,
            skuSnapshot: offer.sku || offer.productMaster.modelCode || null,
            quantity: it.qty, unitPrice: res.unitPrice, appliedTierMinQty: res.appliedTierMinQty, lineTotal: res.lineTotal,
          })
        }

        const order = await tx.wholesaleOrder.create({
          data: {
            orderNumber: generateOrderNumber('W'),
            buyerBusinessId: ctx.business.id,
            supplierBusinessId: body.supplierBusinessId,
            status: 'pending_supplier_confirmation',
            subtotal, totalAmount: subtotal,
            paymentArrangement: body.paymentArrangement || null,
            notes: body.notes || null,
            createdById: user.id,
            items: { create: itemRows },
          },
        })
        await tx.wholesaleOrderStatusHistory.create({
          data: { wholesaleOrderId: order.id, fromStatus: null, toStatus: 'pending_supplier_confirmation', changedById: user.id, notes: 'Direct order submitted by buyer.' },
        })
        return { order, subtotal }
      })

      await logAudit({
        actorUserId: user.id, actorBusinessId: ctx.business.id, action: 'wholesale_order.created',
        entityType: 'WholesaleOrder', entityId: result.order.id,
        newValues: { orderNumber: result.order.orderNumber, supplier: body.supplierBusinessId, subtotal: result.subtotal }, ipAddress: ipOf(req),
      })
      await logAudit({
        actorUserId: user.id, actorBusinessId: body.supplierBusinessId, action: 'wholesale_order.incoming',
        entityType: 'WholesaleOrder', entityId: result.order.id,
        newValues: { orderNumber: result.order.orderNumber, buyer: ctx.business.id }, ipAddress: ipOf(req),
      })
      return ok({ id: result.order.id, orderNumber: result.order.orderNumber, subtotal: result.subtotal })
    } catch (e) {
      if (e instanceof WsError) return bad(e.code, 409)
      throw e
    }
  })
}

/** List wholesale orders for the active business — ?scope=buyer|supplier */
export async function GET(req: Request) {
  return handler(async () => {
    const user = await getSessionUser()
    if (!user) return bad('UNAUTHENTICATED', 401)
    const ctx = await requireBusinessContext()
    const scope = new URL(req.url).searchParams.get('scope') || 'buyer'
    const statusParam = new URL(req.url).searchParams.get('status')
    const where = scope === 'supplier' ? { supplierBusinessId: ctx.business.id } : { buyerBusinessId: ctx.business.id }
    // 'open' = actionable pipeline (awaiting confirmation / confirmed / preparing)
    const status = statusParam === 'open'
      ? { in: ['pending_supplier_confirmation', 'confirmed', 'preparing'] }
      : statusParam || undefined
    const orders = await db.wholesaleOrder.findMany({
      where: { ...where, ...(status ? { status } : {}) },
      include: {
        items: true,
        buyerBusiness: { select: { id: true, slug: true, legalNameEn: true, legalNameAr: true, tradeNameEn: true, tradeNameAr: true, whatsapp: true } },
        supplierBusiness: { select: { id: true, slug: true, legalNameEn: true, legalNameAr: true, tradeNameEn: true, tradeNameAr: true, whatsapp: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    })
    return ok({ items: orders })
  })
}
