import { db } from '@/lib/db'
import { getSessionUser, isPlatformAdmin } from '@/lib/session'
import { handler, ok, bad, readJson, ipOf } from '@/lib/api-helpers'
import { logAudit } from '@/lib/audit'

export const dynamic = 'force-dynamic'

type Body = { businessId: string; planId: string; months?: number }

/** Assign a subscription plan to a business (admin). */
export async function POST(req: Request) {
  return handler(async () => {
    if (!(await isPlatformAdmin())) return bad('FORBIDDEN', 403)
    const user = await getSessionUser()
    const body = await readJson<Body>(req)
    const plan = await db.subscriptionPlan.findUnique({ where: { id: body.planId } })
    const business = await db.business.findUnique({ where: { id: body.businessId } })
    if (!plan || !business) return bad('NOT_FOUND', 404)
    const months = Math.max(1, Math.min(36, body.months || 1))
    const endsAt = new Date()
    endsAt.setMonth(endsAt.getMonth() + months)
    await db.businessSubscription.updateMany({ where: { businessId: business.id, status: 'active' }, data: { status: 'replaced' } })
    const sub = await db.businessSubscription.create({
      data: { businessId: business.id, planId: plan.id, startsAt: new Date(), endsAt },
    })
    await logAudit({
      actorUserId: user?.id, action: 'subscription.assigned', entityType: 'BusinessSubscription', entityId: sub.id,
      newValues: { business: business.id, plan: plan.code, months }, ipAddress: ipOf(req),
    })
    return ok({ id: sub.id })
  })
}

export async function GET() {
  return handler(async () => {
    if (!(await isPlatformAdmin())) return bad('FORBIDDEN', 403)
    const plans = await db.subscriptionPlan.findMany({ where: { isActive: true }, orderBy: { priceMonthly: 'asc' } })
    return ok({ items: plans })
  })
}
