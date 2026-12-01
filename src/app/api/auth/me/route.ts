import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/session'
import { capabilitiesOf } from '@/lib/permissions'
import { handler, ok } from '@/lib/api-helpers'

export const dynamic = 'force-dynamic'

export async function GET() {
  return handler(async () => {
    const user = await getSessionUser()
    if (!user) return ok({ user: null, businesses: [] })
    const memberships = await db.businessMembership.findMany({
      where: { userId: user.id, isActive: true },
      include: { business: { include: { capabilities: true } } },
      orderBy: { joinedAt: 'asc' },
    })
    return ok({
      user,
      businesses: memberships.map((m) => ({
        id: m.business.id,
        slug: m.business.slug,
        nameEn: m.business.tradeNameEn || m.business.legalNameEn,
        nameAr: m.business.tradeNameAr || m.business.legalNameAr,
        isVerified: m.business.isVerified,
        verificationStatus: m.business.verificationStatus,
        role: m.role,
        capabilities: capabilitiesOf(m.business),
      })),
    })
  })
}
