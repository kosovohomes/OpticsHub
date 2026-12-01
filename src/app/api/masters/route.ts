import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/session'
import { handler, ok } from '@/lib/api-helpers'

export const dynamic = 'force-dynamic'

/** Product master catalogue for listing/offer creation dropdowns. */
export async function GET() {
  return handler(async () => {
    const user = await getSessionUser()
    if (!user) return ok({ items: [] })
    const items = await db.productMaster.findMany({
      where: { isActive: true },
      include: {
        brand: { select: { id: true, name: true } },
        category: { select: { id: true, slug: true, nameEn: true, nameAr: true } },
        images: { orderBy: { sortOrder: 'asc' }, take: 1 },
      },
      orderBy: { createdAt: 'desc' },
      take: 500,
    })
    return ok({
      items: items.map((m) => ({
        id: m.id, nameEn: m.nameEn, nameAr: m.nameAr, modelCode: m.modelCode,
        brandId: m.brandId, brandName: m.brand?.name || null,
        categoryId: m.categoryId, categorySlug: m.category?.slug || null,
        categoryNameEn: m.category?.nameEn || null, categoryNameAr: m.category?.nameAr || null,
        image: m.images[0]?.url || null,
      })),
    })
  })
}
