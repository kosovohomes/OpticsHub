import { db } from '@/lib/db'
import { isPlatformAdmin } from '@/lib/session'
import { handler, ok, bad } from '@/lib/api-helpers'

export const dynamic = 'force-dynamic'

/** Platform analytics for the admin dashboard (spec §5.6). */
export async function GET() {
  return handler(async () => {
    if (!(await isPlatformAdmin())) return bad('FORBIDDEN', 403)
    const [
      totalBusinesses, verifiedShops, suppliers, users, retailOrders, wholesaleOrders,
      gmvAgg, wsAgg, commissionAgg, pendingVerifications, pendingReviews, pendingDocs,
    ] = await Promise.all([
      db.business.count(),
      db.business.count({ where: { isVerified: true, capabilities: { some: { capability: 'retail_shop' } } } }),
      db.business.count({ where: { isVerified: true, capabilities: { some: { capability: 'wholesale_supplier' } } } }),
      db.user.count(),
      db.retailOrder.count(),
      db.wholesaleOrder.count(),
      db.retailOrder.aggregate({ _sum: { totalAmount: true, commissionAmount: true } }),
      db.wholesaleOrder.aggregate({ _sum: { totalAmount: true } }),
      db.retailCommissionLedger.aggregate({ _sum: { commissionAmount: true }, where: { status: 'pending' } }),
      db.business.count({ where: { verificationStatus: 'pending' } }),
      db.review.count({ where: { isApproved: false } }),
      db.businessDocument.count({ where: { status: 'pending' } }),
    ])
    const topShops = await db.business.findMany({
      where: { capabilities: { some: { capability: 'retail_shop' } } },
      orderBy: { ratingCount: 'desc' },
      take: 5,
      select: { id: true, slug: true, legalNameEn: true, legalNameAr: true, tradeNameEn: true, tradeNameAr: true, ratingAvg: true, ratingCount: true, isVerified: true },
    })
    return ok({
      totalBusinesses, verifiedShops, suppliers, users, retailOrders, wholesaleOrders,
      gmvRetail: gmvAgg._sum.totalAmount || 0,
      commissionTotal: gmvAgg._sum.commissionAmount || 0,
      gmvWholesale: wsAgg._sum.totalAmount || 0,
      commissionPending: commissionAgg._sum.commissionAmount || 0,
      pendingVerifications, pendingReviews, pendingDocs,
      topShops,
    })
  })
}
