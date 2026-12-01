import { db } from '@/lib/db'
import { getSessionUser, isPlatformAdmin } from '@/lib/session'
import { handler, ok, bad } from '@/lib/api-helpers'

export const dynamic = 'force-dynamic'

/** Wholesale order detail — buyer member, supplier member or platform admin only. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handler(async () => {
    const { id } = await params
    const user = await getSessionUser()
    if (!user) return bad('UNAUTHENTICATED', 401)
    const order = await db.wholesaleOrder.findUnique({
      where: { id },
      include: {
        items: true,
        buyerBusiness: { select: { id: true, slug: true, legalNameEn: true, legalNameAr: true, tradeNameEn: true, tradeNameAr: true, whatsapp: true } },
        supplierBusiness: { select: { id: true, slug: true, legalNameEn: true, legalNameAr: true, tradeNameEn: true, tradeNameAr: true, whatsapp: true } },
        statusHistory: { include: { changedBy: { select: { fullName: true } } }, orderBy: { createdAt: 'asc' } },
        paymentRecords: { include: { recordedByBusiness: { select: { id: true, tradeNameEn: true, tradeNameAr: true } }, recordedByUser: { select: { fullName: true } } }, orderBy: { recordedAt: 'asc' } },
      },
    })
    if (!order) return bad('NOT_FOUND', 404)
    const admin = await isPlatformAdmin()
    if (!admin) {
      const membership = await db.businessMembership.findFirst({
        where: {
          userId: user.id, isActive: true,
          businessId: { in: [order.buyerBusinessId, order.supplierBusinessId] },
        },
      })
      if (!membership) return bad('FORBIDDEN', 403)
    }
    return ok(order)
  })
}
