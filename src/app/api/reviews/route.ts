import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/session'
import { handler, ok, bad, readJson, ipOf } from '@/lib/api-helpers'
import { logAudit } from '@/lib/audit'

export const dynamic = 'force-dynamic'

type Body = {
  retailListingId?: string
  businessId: string
  rating: number
  title?: string
  comment?: string
}

/**
 * Submit a product or shop review (spec §5.1).
 * Verified-purchase detection: a delivered retail order by this customer
 * containing this listing (product review) or from this shop (shop review).
 */
export async function POST(req: Request) {
  return handler(async () => {
    const user = await getSessionUser()
    if (!user) return bad('UNAUTHENTICATED', 401)
    const body = await readJson<Body>(req)
    const rating = Math.round(Number(body.rating))
    if (!rating || rating < 1 || rating > 5) return bad('BAD_RATING')
    const businessId = body.businessId
    if (!businessId) return bad('MISSING_BUSINESS')

    const deliveredWhere = { customerId: user.id, businessId, status: 'delivered' }
    let isVerifiedPurchase = false
    if (body.retailListingId) {
      const order = await db.retailOrder.findFirst({
        where: { ...deliveredWhere, items: { some: { retailListingId: body.retailListingId } } },
        select: { id: true },
      })
      isVerifiedPurchase = !!order
      if (order) {
        const already = await db.review.findFirst({ where: { customerId: user.id, retailListingId: body.retailListingId } })
        if (already) return bad('ALREADY_REVIEWED', 409)
      }
    } else {
      const order = await db.retailOrder.findFirst({ where: deliveredWhere, select: { id: true } })
      isVerifiedPurchase = !!order
      const already = await db.review.findFirst({ where: { customerId: user.id, businessId, retailListingId: null } })
      if (already) return bad('ALREADY_REVIEWED', 409)
    }

    // If an order context is provided and valid, link it
    let retailOrderId: string | null = null
    if (body.retailListingId) {
      const linked = await db.retailOrder.findFirst({
        where: { customerId: user.id, businessId, status: 'delivered', items: { some: { retailListingId: body.retailListingId } } },
        select: { id: true },
      })
      retailOrderId = linked?.id || null
    }

    const review = await db.review.create({
      data: {
        retailListingId: body.retailListingId || null,
        businessId,
        retailOrderId,
        customerId: user.id,
        rating,
        title: body.title?.slice(0, 250) || null,
        comment: body.comment || null,
        isVerifiedPurchase,
        isApproved: isVerifiedPurchase, // unverified reviews await admin approval
      },
    })
    await logAudit({ actorUserId: user.id, action: 'review.created', entityType: 'Review', entityId: review.id, newValues: { rating, businessId }, ipAddress: ipOf(req) })
    return ok({ id: review.id, isVerifiedPurchase, isApproved: review.isApproved })
  })
}
