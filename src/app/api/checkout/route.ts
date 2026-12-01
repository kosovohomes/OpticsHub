import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/session'
import { generateOrderNumber } from '@/lib/auth'
import { round3, computeCommission } from '@/lib/orders'
import { handler, ok, bad, readJson, ipOf } from '@/lib/api-helpers'
import { logAudit } from '@/lib/audit'

export const dynamic = 'force-dynamic'

type CheckoutItem = { listingId: string; qty: number }
type CheckoutGroup = { businessId: string; zoneId: string | null; items: CheckoutItem[] }
type Body = {
  customerName: string
  customerPhone: string
  customerEmail?: string
  customerCity?: string
  customerAddress: string
  paymentMethod: 'cod' | 'cliq' | 'bank_transfer'
  notes?: string
  groups: CheckoutGroup[]
}

export class CheckoutError extends Error {
  code: string
  detail?: unknown
  constructor(code: string, detail?: unknown) {
    super(code)
    this.code = code
    this.detail = detail
  }
}

/**
 * B2C checkout (spec §5.1, §5.5, §8):
 * - Multi-shop carts are split into one independent order per shop.
 * - Prices, names, SKUs and attributes are snapshotted from the DB — never trusted from the client.
 * - Commission rate is snapshotted at order creation time.
 * - Stock decrement is concurrency-safe (conditional update inside a transaction).
 */
export async function POST(req: Request) {
  return handler(async () => {
    const user = await getSessionUser()
    const body = await readJson<Body>(req)
    if (!body.customerName || !body.customerPhone || !body.customerAddress) return bad('MISSING_FIELDS')
    if (!['cod', 'cliq', 'bank_transfer'].includes(body.paymentMethod)) return bad('BAD_PAYMENT_METHOD')
    if (!Array.isArray(body.groups) || body.groups.length === 0) return bad('EMPTY_CART')

    try {
      const results = await db.$transaction(async (tx) => {
        const ordersOut: { orderNumber: string; businessName: string; businessId: string; total: number; commission: number }[] = []
        const createdIds: string[] = []

        for (const group of body.groups) {
          const business = await tx.business.findUnique({ where: { id: group.businessId } })
          if (!business || !business.isVerified || !business.isActive) {
            throw new CheckoutError('SHOP_UNAVAILABLE', business?.legalNameEn || group.businessId)
          }
          const items = (group.items || []).filter((i) => Number.isInteger(i.qty) && i.qty > 0)
          if (items.length === 0) throw new CheckoutError('EMPTY_GROUP')

          const listingIds = items.map((i) => i.listingId)
          const listings = await tx.retailListing.findMany({
            where: { id: { in: listingIds }, businessId: group.businessId, isActive: true },
            include: {
              productMaster: { include: { brand: true, category: true } },
            },
          })
          if (listings.length !== items.length) throw new CheckoutError('ITEM_UNAVAILABLE')

          let shipping = 0
          if (group.zoneId) {
            const zone = await tx.shippingZone.findUnique({ where: { id: group.zoneId } })
            if (!zone || zone.businessId !== group.businessId) throw new CheckoutError('BAD_ZONE')
            shipping = zone.price
          }

          const subtotal = round3(items.reduce((s, i) => {
            const l = listings.find((x) => x.id === i.listingId)!
            return s + l.retailPrice * i.qty
          }, 0))
          const total = round3(subtotal + shipping)
          const rate = business.commissionRate
          const commission = computeCommission(subtotal, rate)

          const order = await tx.retailOrder.create({
            data: {
              orderNumber: generateOrderNumber('R'),
              businessId: business.id,
              customerId: user?.id || null,
              customerName: body.customerName.trim(),
              customerPhone: body.customerPhone.trim(),
              customerEmail: body.customerEmail || null,
              customerCity: body.customerCity || null,
              customerAddress: body.customerAddress.trim(),
              status: 'pending',
              paymentMethod: body.paymentMethod,
              paymentStatus: 'pending',
              subtotal, shippingCost: shipping, totalAmount: total,
              commissionRate: rate, commissionAmount: commission,
              notes: body.notes || null,
            },
          })

          for (const i of items) {
            const l = listings.find((x) => x.id === i.listingId)!
            // Concurrency-safe reservation: conditional decrement, fails when stock ran out.
            const upd = await tx.retailListing.updateMany({
              where: { id: l.id, stockQuantity: { gte: i.qty } },
              data: { stockQuantity: { decrement: i.qty }, soldCount: { increment: i.qty } },
            })
            if (upd.count !== 1) {
              throw new CheckoutError('INSUFFICIENT_STOCK', l.productMaster.nameEn)
            }
            await tx.retailOrderItem.create({
              data: {
                retailOrderId: order.id,
                retailListingId: l.id,
                productNameSnapshot: `${l.productMaster.nameEn} / ${l.productMaster.nameAr}`,
                skuSnapshot: l.sku || l.productMaster.modelCode || null,
                quantity: i.qty,
                unitPrice: l.retailPrice,
                totalPrice: round3(l.retailPrice * i.qty),
                attributesSnapshot: JSON.stringify({
                  brand: l.productMaster.brand?.name || null,
                  category: l.productMaster.category?.slug || null,
                }) as unknown as object,
              },
            })
          }

          await tx.retailCommissionLedger.create({
            data: {
              businessId: business.id, retailOrderId: order.id,
              orderTotal: subtotal, commissionRate: rate, commissionAmount: commission,
              status: 'pending',
              periodMonth: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
            },
          })

          ordersOut.push({ orderNumber: order.orderNumber, businessName: business.tradeNameEn || business.legalNameEn, businessId: business.id, total, commission })
          createdIds.push(order.id)
        }
        return { ordersOut, createdIds }
      })

      for (let i = 0; i < results.ordersOut.length; i++) {
        await logAudit({
          actorUserId: user?.id || null, actorBusinessId: results.ordersOut[i].businessId,
          action: 'retail_order.created', entityType: 'RetailOrder', entityId: results.createdIds[i],
          newValues: { orderNumber: results.ordersOut[i].orderNumber, total: results.ordersOut[i].total }, ipAddress: ipOf(req),
        })
      }
      return ok({
        orders: results.ordersOut,
        grandTotal: round3(results.ordersOut.reduce((s, o) => s + o.total, 0)),
      })
    } catch (e) {
      if (e instanceof CheckoutError) return bad(e.code, 409)
      throw e
    }
  })
}
