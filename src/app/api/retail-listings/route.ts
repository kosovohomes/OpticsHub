import { db } from '@/lib/db'
import { requireBusinessContext, getSessionUser } from '@/lib/session'
import { can } from '@/lib/permissions'
import { handler, ok, bad, readJson, ipOf } from '@/lib/api-helpers'
import { logAudit } from '@/lib/audit'

export const dynamic = 'force-dynamic'

type Body = {
  productMasterId?: string
  newMaster?: {
    nameAr: string; nameEn: string; brandId?: string; categoryId?: string
    modelCode?: string; descriptionAr?: string; descriptionEn?: string
  }
  sku?: string
  retailPrice: number
  compareAtPrice?: number | null
  stockQuantity: number
  isActive?: boolean
  isFeatured?: boolean
  shopSpecificTitleAr?: string
  shopSpecificTitleEn?: string
  imageUrl?: string
}

export async function GET() {
  return handler(async () => {
    const ctx = await requireBusinessContext()
    const listings = await db.retailListing.findMany({
      where: { businessId: ctx.business.id },
      include: {
        productMaster: {
          include: {
            brand: { select: { name: true } },
            category: { select: { slug: true, nameEn: true, nameAr: true } },
            images: { orderBy: { sortOrder: 'asc' }, take: 1 },
          },
        },
        images: { orderBy: { sortOrder: 'asc' }, take: 1 },
      },
      orderBy: { createdAt: 'desc' },
    })
    return ok({
      items: listings.map((l) => ({
        id: l.id, sku: l.sku, retailPrice: l.retailPrice, compareAtPrice: l.compareAtPrice,
        stockQuantity: l.stockQuantity, isActive: l.isActive, isFeatured: l.isFeatured,
        shopSpecificTitleAr: l.shopSpecificTitleAr, shopSpecificTitleEn: l.shopSpecificTitleEn,
        soldCount: l.soldCount, viewCount: l.viewCount,
        productMaster: {
          id: l.productMaster.id, nameEn: l.productMaster.nameEn, nameAr: l.productMaster.nameAr,
          modelCode: l.productMaster.modelCode,
          brandName: l.productMaster.brand?.name || null,
          categorySlug: l.productMaster.category?.slug || null,
          categoryNameEn: l.productMaster.category?.nameEn || null,
          categoryNameAr: l.productMaster.category?.nameAr || null,
          image: l.productMaster.images[0]?.url || l.images[0]?.url || null,
        },
        imageUrl: l.images[0]?.url || null,
      })),
    })
  })
}

export async function POST(req: Request) {
  return handler(async () => {
    const ctx = await requireBusinessContext()
    const user = await getSessionUser()
    if (!can(ctx.membership, 'retail.products')) return bad('FORBIDDEN', 403)
    if (!ctx.business.capabilities.some((c) => c.capability === 'retail_shop' && c.isActive)) return bad('NOT_RETAIL_SHOP')
    const body = await readJson<Body>(req)
    if (!(body.retailPrice > 0)) return bad('BAD_PRICE')
    if (!Number.isInteger(body.stockQuantity) || body.stockQuantity < 0) return bad('BAD_STOCK')

    let masterId = body.productMasterId
    if (!masterId && body.newMaster) {
      if (!body.newMaster.nameAr || !body.newMaster.nameEn) return bad('MISSING_MASTER_NAME')
      const master = await db.productMaster.create({ data: { ...body.newMaster } })
      masterId = master.id
    }
    if (!masterId) return bad('MISSING_PRODUCT')
    const master = await db.productMaster.findUnique({ where: { id: masterId } })
    if (!master) return bad('MASTER_NOT_FOUND', 404)

    const listing = await db.retailListing.create({
      data: {
        businessId: ctx.business.id, productMasterId: masterId,
        sku: body.sku || null, retailPrice: body.retailPrice,
        compareAtPrice: body.compareAtPrice ?? null,
        stockQuantity: body.stockQuantity,
        isActive: body.isActive !== false,
        isFeatured: body.isFeatured === true,
        shopSpecificTitleAr: body.shopSpecificTitleAr || null,
        shopSpecificTitleEn: body.shopSpecificTitleEn || null,
        images: body.imageUrl ? { create: { url: body.imageUrl, isPrimary: true } } : undefined,
      },
    })
    await logAudit({
      actorUserId: user?.id, actorBusinessId: ctx.business.id, action: 'retail_listing.created',
      entityType: 'RetailListing', entityId: listing.id,
      newValues: { price: body.retailPrice, stock: body.stockQuantity, masterId }, ipAddress: ipOf(req),
    })
    return ok({ id: listing.id })
  })
}
