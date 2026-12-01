import { db } from '@/lib/db'
import { handler, ok } from '@/lib/api-helpers'

export const dynamic = 'force-dynamic'

type Query = Record<string, string | undefined>

/**
 * Public B2C marketplace discovery (spec §5.1).
 * Only listings of verified + active shops are returned.
 */
export async function GET(req: Request) {
  return handler(async () => {
    const url = new URL(req.url)
    const q = url.searchParams
    const params: Query = Object.fromEntries(q.entries())

    const whereListing: {
      isActive: boolean
      business: { isVerified: boolean; isActive: boolean; city?: string; ratingAvg?: { gte: number }; slug?: string }
      retailPrice?: { gte?: number; lte?: number }
      productMasterId?: { in: string[] }
      productMaster: { isActive: boolean; categoryId?: string; brandId?: string; OR?: object[]; brand?: { name?: { contains: string }; slug?: string } }
    } = {
      isActive: true,
      business: { isVerified: true, isActive: true },
      productMaster: { isActive: true },
    }

    // text search
    const search = (params.q || '').trim()
    if (search) {
      whereListing.productMaster.OR = [
        { nameEn: { contains: search } },
        { nameAr: { contains: search } },
        { modelCode: { contains: search } },
        { brand: { name: { contains: search } } },
      ]
    }
    // category / brand
    if (params.category) whereListing.productMaster.categoryId = params.category
    if (params.brand) whereListing.productMaster.brandId = params.brand
    // price
    const minPrice = parseFloat(params.minPrice || '')
    const maxPrice = parseFloat(params.maxPrice || '')
    whereListing.retailPrice = {}
    if (!Number.isNaN(minPrice)) whereListing.retailPrice.gte = minPrice
    if (!Number.isNaN(maxPrice)) whereListing.retailPrice.lte = maxPrice
    if (Object.keys(whereListing.retailPrice).length === 0) delete whereListing.retailPrice
    // city & rating & shop
    if (params.city) whereListing.business.city = params.city
    const minRating = parseFloat(params.minRating || '')
    if (!Number.isNaN(minRating) && minRating > 0) whereListing.business.ratingAvg = { gte: minRating }
    if (params.shop) whereListing.business.slug = params.shop

    // attribute option filters (AND across attributes)
    const attrFilters: [string, string[]][] = []
    for (const code of ['gender', 'frame_shape', 'frame_material', 'lens_type', 'uv_protection', 'frame_size']) {
      const values = (q.get(code) || '').split(',').filter(Boolean)
      if (values.length === 0) continue
      const options = await db.attributeOption.findMany({
        where: { attribute: { code }, value: { in: values } },
        select: { id: true },
      })
      if (options.length === 0) return ok({ items: [], total: 0 })
      const av = await db.productMasterAttributeValue.findMany({
        where: { attribute: { code }, optionId: { in: options.map((o) => o.id) } },
        select: { productMasterId: true },
      })
      attrFilters.push([code, [...new Set(av.map((a) => a.productMasterId))]])
    }
    if (attrFilters.length > 0) {
      attrFilters.sort((a, b) => a[1].length - b[1].length)
      let set = new Set(attrFilters[0][1])
      for (const [, ids] of attrFilters.slice(1)) set = new Set(ids.filter((id) => set.has(id)))
      whereListing.productMasterId = { in: [...set] }
      if (set.size === 0) return ok({ items: [], total: 0 })
    }

    const page = Math.max(1, parseInt(params.page || '1', 10) || 1)
    const limit = Math.min(48, parseInt(params.limit || '24', 10) || 24)

    const orderBy = (() => {
      switch (params.sort) {
        case 'price_asc': return [{ retailPrice: 'asc' as const }]
        case 'price_desc': return [{ retailPrice: 'desc' as const }]
        case 'rating': return [{ business: { ratingAvg: 'desc' as const } }, { soldCount: 'desc' as const }]
        default: return [{ isFeatured: 'desc' as const }, { createdAt: 'desc' as const }]
      }
    })()

    const [total, rows] = await Promise.all([
      db.retailListing.count({ where: whereListing }),
      db.retailListing.findMany({
        where: whereListing,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
        include: {
          business: { select: { id: true, slug: true, legalNameEn: true, legalNameAr: true, tradeNameEn: true, tradeNameAr: true, city: true, ratingAvg: true, ratingCount: true, isVerified: true, whatsapp: true, email: true } },
          productMaster: {
            include: {
              brand: { select: { name: true, slug: true } },
              category: { select: { slug: true, nameEn: true, nameAr: true } },
              images: { orderBy: { sortOrder: 'asc' }, take: 1 },
            },
          },
        },
      }),
    ])

    return ok({
      total,
      page,
      limit,
      items: rows.map((r) => ({
        id: r.id,
        price: r.retailPrice,
        compareAt: r.compareAtPrice,
        stock: r.stockQuantity,
        isFeatured: r.isFeatured,
        soldCount: r.soldCount,
        nameEn: r.shopSpecificTitleEn || r.productMaster.nameEn,
        nameAr: r.shopSpecificTitleAr || r.productMaster.nameAr,
        modelCode: r.productMaster.modelCode,
        brand: r.productMaster.brand?.name || null,
        categorySlug: r.productMaster.category?.slug || null,
        image: r.productMaster.images[0]?.url || null,
        shop: {
          id: r.business.id,
          slug: r.business.slug,
          nameEn: r.business.tradeNameEn || r.business.legalNameEn,
          nameAr: r.business.tradeNameAr || r.business.legalNameAr,
          city: r.business.city,
          rating: r.business.ratingAvg,
          ratingCount: r.business.ratingCount,
          isVerified: r.business.isVerified,
          whatsapp: r.business.whatsapp,
          email: r.business.email,
        },
      })),
    })
  })
}
