import { db } from '@/lib/db'
import { getSessionUser, isPlatformAdmin } from '@/lib/session'
import { handler, ok, bad, readJson, ipOf } from '@/lib/api-helpers'
import { logAudit } from '@/lib/audit'

export const dynamic = 'force-dynamic'

type Body = { reviewId: string; approve: boolean }

/** Review moderation (admin): approve pending reviews. */
export async function GET() {
  return handler(async () => {
    if (!(await isPlatformAdmin())) return bad('FORBIDDEN', 403)
    const pending = await db.review.findMany({
      where: { isApproved: false },
      include: {
        business: { select: { slug: true, legalNameEn: true, tradeNameEn: true } },
        customer: { select: { fullName: true } },
        retailListing: { select: { id: true, productMaster: { select: { nameEn: true } } } },
      },
      orderBy: { createdAt: 'desc' },
    })
    return ok({ items: pending })
  })
}

export async function POST(req: Request) {
  return handler(async () => {
    if (!(await isPlatformAdmin())) return bad('FORBIDDEN', 403)
    const user = await getSessionUser()
    const body = await readJson<Body>(req)
    const review = await db.review.findUnique({ where: { id: body.reviewId } })
    if (!review) return bad('NOT_FOUND', 404)
    await db.review.update({ where: { id: review.id }, data: { isApproved: body.approve !== false } })
    await logAudit({
      actorUserId: user?.id, action: body.approve !== false ? 'review.approved' : 'review.rejected',
      entityType: 'Review', entityId: review.id, ipAddress: ipOf(req),
    })
    return ok({ ok: true })
  })
}
