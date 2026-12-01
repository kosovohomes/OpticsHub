import { db } from '@/lib/db'
import { isPlatformAdmin } from '@/lib/session'
import { handler, ok, bad, readJson, ipOf } from '@/lib/api-helpers'
import { logAudit } from '@/lib/audit'

export const dynamic = 'force-dynamic'

type Body = Partial<{
  isVerified: boolean
  verificationStatus: 'pending' | 'approved' | 'rejected'
  isActive: boolean
  commissionRate: number
  notes: string
}>

/** List all businesses (admin). */
export async function GET() {
  return handler(async () => {
    if (!(await isPlatformAdmin())) return bad('FORBIDDEN', 403)
    const businesses = await db.business.findMany({
      include: {
        capabilities: true,
        memberships: { include: { user: { select: { fullName: true, email: true } } } },
        documents: { orderBy: { createdAt: 'desc' } },
        verificationEvents: { orderBy: { createdAt: 'desc' }, take: 5 },
        subscriptions: { include: { plan: true }, where: { status: 'active' }, take: 1 },
        _count: { select: { retailListings: true, wholesaleOffers: true, retailOrders: true } },
      },
      orderBy: { createdAt: 'desc' },
    })
    return ok({ items: businesses })
  })
}
