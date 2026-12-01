import { db } from '@/lib/db'
import { getSessionUser, requireBusinessContext } from '@/lib/session'
import { can } from '@/lib/permissions'
import { handler, ok, bad } from '@/lib/api-helpers'

export const dynamic = 'force-dynamic'

/** List retail orders — ?scope=customer (own orders) or ?scope=shop (business orders). */
export async function GET(req: Request) {
  return handler(async () => {
    const user = await getSessionUser()
    if (!user) return bad('UNAUTHENTICATED', 401)
    const scope = new URL(req.url).searchParams.get('scope') || 'customer'
    const status = new URL(req.url).searchParams.get('status') || undefined

    if (scope === 'shop') {
      const ctx = await requireBusinessContext()
      if (!can(ctx.membership, 'retail.orders')) return ok({ items: [], forbidden: true })
      const orders = await db.retailOrder.findMany({
        where: { businessId: ctx.business.id, ...(status ? { status } : {}) },
        include: {
          items: true,
          customer: { select: { id: true, fullName: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 200,
      })
      return ok({ items: orders })
    }

    const orders = await db.retailOrder.findMany({
      where: { customerId: user.id, ...(status ? { status } : {}) },
      include: {
        items: true,
        business: { select: { id: true, slug: true, legalNameEn: true, legalNameAr: true, tradeNameEn: true, tradeNameAr: true, whatsapp: true, cliqAlias: true, cliqIban: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    })
    return ok({ items: orders })
  })
}
