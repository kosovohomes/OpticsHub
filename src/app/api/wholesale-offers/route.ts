import { db } from '@/lib/db'
import { getSessionUser, getBusinessContext, requireBusinessContext } from '@/lib/session'
import { can } from '@/lib/permissions'
import { validateTiers } from '@/lib/orders'
import { handler, ok, bad, readJson, ipOf } from '@/lib/api-helpers'
import { logAudit } from '@/lib/audit'

export const dynamic = 'force-dynamic'

type TierInput = { minQuantity: number; maxQuantity: number | null; unitPrice: number }
type Body = {
  productMasterId: string
  sku?: string
  baseWholesalePrice: number
  minOrderQuantity: number
  quantityIncrement?: number
  stockQuantity?: number | null
  availableFrom?: string | null
  availableUntil?: string | null
  tiers: TierInput[]
}

/**
 * GET — wholesale catalogue (spec §5.3), restricted to members of verified businesses.
 * POST — create a wholesale offer (verified suppliers with the right permission).
 */
export async function GET(req: Request) {
  return handler(async () => {
    const user = await getSessionUser()
    if (!user) return ok({ gated: 'AUTH', items: [] })
    const ctx = await getBusinessContext()
    if (!ctx) return ok({ gated: 'NO_BUSINESS', items: [] })

    const q = new URL(req.url).searchParams

    // Supplier's own offers (dashboard view)
    if (q.get('mine') === '1') {
      const mine = await db.wholesaleOffer.findMany({
        where: { businessId: ctx.business.id },
        include: {
          productMaster: {
            include: {
              brand: { select: { name: true } },
              images: { orderBy: { sortOrder: 'asc' }, take: 1 },
            },
          },
          priceTiers: { orderBy: { minQuantity: 'asc' } },
        },
        orderBy: { createdAt: 'desc' },
      })
      return ok({
        gated: null,
        items: mine.map((o) => ({
          id: o.id, sku: o.sku, basePrice: o.baseWholesalePrice, moq: o.minOrderQuantity,
          increment: o.quantityIncrement, stock: o.stockQuantity, isActive: o.isActive,
          tiers: o.priceTiers.map((t) => ({ minQuantity: t.minQuantity, maxQuantity: t.maxQuantity, unitPrice: t.unitPrice })),
          product: {
            nameEn: o.productMaster.nameEn, nameAr: o.productMaster.nameAr,
            brand: o.productMaster.brand?.name || null, image: o.productMaster.images[0]?.url || null,
          },
        })),
      })
    }

    if (!ctx.business.isVerified || !ctx.business.isActive) {
      return ok({ gated: 'UNVERIFIED', items: [], verificationStatus: ctx.business.verificationStatus })
    }

    const where: {
      isActive: boolean
      business: { isVerified: boolean; isActive: boolean; slug?: string }
      productMaster?: { isActive: boolean; categoryId?: string; OR?: object[] }
    } = { isActive: true, business: { isVerified: true, isActive: true }, productMaster: { isActive: true } }
    const search = (q.get('q') || '').trim()
    if (search) {
      where.productMaster!.OR = [
        { nameEn: { contains: search } },
        { nameAr: { contains: search } },
        { modelCode: { contains: search } },
        { brand: { name: { contains: search } } },
      ]
    }
    if (q.get('category')) where.productMaster!.categoryId = q.get('category')!
    if (q.get('supplier')) where.business.slug = q.get('supplier')!

    const offers = await db.wholesaleOffer.findMany({
      where,
      include: {
        business: { select: { id: true, slug: true, legalNameEn: true, legalNameAr: true, tradeNameEn: true, tradeNameAr: true, city: true, ratingAvg: true, isVerified: true, whatsapp: true, email: true } },
        productMaster: {
          include: {
            brand: { select: { name: true } },
            category: { select: { slug: true, nameEn: true, nameAr: true } },
            images: { orderBy: { sortOrder: 'asc' }, take: 1 },
          },
        },
        priceTiers: { orderBy: { minQuantity: 'asc' } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    })
    return ok({
      gated: null,
      items: offers.map((o) => ({
        id: o.id,
        sku: o.sku,
        basePrice: o.baseWholesalePrice,
        currency: o.currency,
        moq: o.minOrderQuantity,
        increment: o.quantityIncrement,
        stock: o.stockQuantity,
        availableFrom: o.availableFrom,
        availableUntil: o.availableUntil,
        tiers: o.priceTiers.map((t) => ({ minQuantity: t.minQuantity, maxQuantity: t.maxQuantity, unitPrice: t.unitPrice })),
        product: {
          id: o.productMaster.id, nameEn: o.productMaster.nameEn, nameAr: o.productMaster.nameAr,
          modelCode: o.productMaster.modelCode,
          brand: o.productMaster.brand?.name || null,
          categorySlug: o.productMaster.category?.slug || null,
          image: o.productMaster.images[0]?.url || null,
        },
        supplier: {
          id: o.business.id, slug: o.business.slug,
          nameEn: o.business.tradeNameEn || o.business.legalNameEn,
          nameAr: o.business.tradeNameAr || o.business.legalNameAr,
          city: o.business.city, rating: o.business.ratingAvg,
          whatsapp: o.business.whatsapp, email: o.business.email,
        },
      })),
    })
  })
}

export async function POST(req: Request) {
  return handler(async () => {
    const ctx = await requireBusinessContext()
    const user = await getSessionUser()
    if (!can(ctx.membership, 'wholesale.offers')) return bad('FORBIDDEN', 403)
    if (!ctx.business.capabilities.some((c) => c.capability === 'wholesale_supplier' && c.isActive)) return bad('NOT_SUPPLIER')
    if (!ctx.business.isVerified) return bad('MUST_BE_VERIFIED', 403)
    const body = await readJson<Body>(req)

    if (!(body.baseWholesalePrice > 0)) return bad('BAD_PRICE')
    if (!Number.isInteger(body.minOrderQuantity) || body.minOrderQuantity < 1) return bad('BAD_MOQ')
    const inc = body.quantityIncrement ?? 1
    if (!Number.isInteger(inc) || inc < 1) return bad('BAD_INCREMENT')
    if (!Array.isArray(body.tiers) || body.tiers.length === 0) return bad('TIERS_REQUIRED')
    const tierError = validateTiers(body.tiers, body.minOrderQuantity)
    if (tierError) return bad(tierError)
    const master = await db.productMaster.findUnique({ where: { id: body.productMasterId } })
    if (!master) return bad('MASTER_NOT_FOUND', 404)

    const offer = await db.wholesaleOffer.create({
      data: {
        businessId: ctx.business.id, productMasterId: body.productMasterId,
        sku: body.sku || null, baseWholesalePrice: body.baseWholesalePrice,
        minOrderQuantity: body.minOrderQuantity, quantityIncrement: inc,
        stockQuantity: (typeof body.stockQuantity === 'number' && body.stockQuantity >= 0) ? body.stockQuantity : null,
        availableFrom: body.availableFrom ? new Date(body.availableFrom) : null,
        availableUntil: body.availableUntil ? new Date(body.availableUntil) : null,
        priceTiers: {
          create: body.tiers.map((t, i) => ({ minQuantity: t.minQuantity, maxQuantity: t.maxQuantity, unitPrice: t.unitPrice, sortOrder: i })),
        },
      },
    })
    await logAudit({
      actorUserId: user?.id, actorBusinessId: ctx.business.id, action: 'wholesale_offer.created',
      entityType: 'WholesaleOffer', entityId: offer.id,
      newValues: { base: body.baseWholesalePrice, moq: body.minOrderQuantity, tiers: body.tiers.length }, ipAddress: ipOf(req),
    })
    return ok({ id: offer.id })
  })
}
