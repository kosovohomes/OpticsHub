import { db } from '@/lib/db'
import { requireBusinessContext, getSessionUser } from '@/lib/session'
import { can } from '@/lib/permissions'
import { handler, ok, bad, readJson, ipOf } from '@/lib/api-helpers'
import { logAudit } from '@/lib/audit'

export const dynamic = 'force-dynamic'

type Body = Partial<{
  sku: string; retailPrice: number; compareAtPrice: number | null; stockQuantity: number
  isActive: boolean; isFeatured: boolean
  shopSpecificTitleAr: string; shopSpecificTitleEn: string; imageUrl: string
}>

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handler(async () => {
    const { id } = await params
    const ctx = await requireBusinessContext()
    if (!can(ctx.membership, 'retail.products')) return bad('FORBIDDEN', 403)
    const listing = await db.retailListing.findUnique({ where: { id } })
    if (!listing || listing.businessId !== ctx.business.id) return bad('NOT_FOUND', 404)
    const body = await readJson<Body>(req)

    const data: Record<string, unknown> = {}
    if (typeof body.sku === 'string') data.sku = body.sku || null
    if (typeof body.retailPrice === 'number' && body.retailPrice > 0) data.retailPrice = body.retailPrice
    if (body.compareAtPrice === null || (typeof body.compareAtPrice === 'number' && body.compareAtPrice > 0)) data.compareAtPrice = body.compareAtPrice
    if (typeof body.stockQuantity === 'number' && Number.isInteger(body.stockQuantity) && body.stockQuantity >= 0) data.stockQuantity = body.stockQuantity
    if (typeof body.isActive === 'boolean') data.isActive = body.isActive
    if (typeof body.isFeatured === 'boolean') data.isFeatured = body.isFeatured
    if (typeof body.shopSpecificTitleAr === 'string') data.shopSpecificTitleAr = body.shopSpecificTitleAr || null
    if (typeof body.shopSpecificTitleEn === 'string') data.shopSpecificTitleEn = body.shopSpecificTitleEn || null
    if (Object.keys(data).length === 0) return bad('NO_CHANGES')

    const user = await getSessionUser()
    await db.retailListing.update({ where: { id }, data })
    if (typeof body.imageUrl === 'string' && body.imageUrl.startsWith('data:')) {
      await db.retailListingImage.deleteMany({ where: { retailListingId: id } })
      await db.retailListingImage.create({ data: { retailListingId: id, url: body.imageUrl, isPrimary: true } })
    }
    await logAudit({
      actorUserId: user?.id, actorBusinessId: ctx.business.id, action: 'retail_listing.updated',
      entityType: 'RetailListing', entityId: id, oldValues: { price: listing.retailPrice, stock: listing.stockQuantity }, newValues: data, ipAddress: ipOf(req),
    })
    return ok({ ok: true })
  })
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handler(async () => {
    const { id } = await params
    const ctx = await requireBusinessContext()
    if (!can(ctx.membership, 'retail.products')) return bad('FORBIDDEN', 403)
    const listing = await db.retailListing.findUnique({
      where: { id }, include: { _count: { select: { orderItems: true, reviews: true } } },
    })
    if (!listing || listing.businessId !== ctx.business.id) return bad('NOT_FOUND', 404)
    const user = await getSessionUser()
    if (listing._count.orderItems > 0) {
      // Historical order data must remain immutable (spec §8) — deactivate instead.
      await db.retailListing.update({ where: { id }, data: { isActive: false } })
      await logAudit({ actorUserId: user?.id, actorBusinessId: ctx.business.id, action: 'retail_listing.deactivated', entityType: 'RetailListing', entityId: id, ipAddress: ipOf(req) })
      return ok({ deactivated: true })
    }
    await db.retailListing.delete({ where: { id } })
    await logAudit({ actorUserId: user?.id, actorBusinessId: ctx.business.id, action: 'retail_listing.deleted', entityType: 'RetailListing', entityId: id, ipAddress: ipOf(req) })
    return ok({ deleted: true })
  })
}
