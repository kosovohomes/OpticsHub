import { db } from '@/lib/db'
import { getSessionUser, isPlatformAdmin } from '@/lib/session'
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

/** Verification decisions, suspension and commission configuration (spec §5.6, §8). */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handler(async () => {
    const { id } = await params
    if (!(await isPlatformAdmin())) return bad('FORBIDDEN', 403)
    const user = await getSessionUser()
    const business = await db.business.findUnique({ where: { id } })
    if (!business) return bad('NOT_FOUND', 404)
    const body = await readJson<Body>(req)

    const data: Record<string, unknown> = {}
    const events: { eventType: string; from: string; to: string; notes?: string }[] = []

    if (typeof body.commissionRate === 'number' && body.commissionRate >= 0 && body.commissionRate <= 100) {
      data.commissionRate = body.commissionRate
    }
    if (typeof body.isActive === 'boolean') data.isActive = body.isActive
    if (typeof body.isVerified === 'boolean') {
      data.isVerified = body.isVerified
      const to = body.isVerified ? 'approved' : 'pending'
      if (to !== business.verificationStatus) data.verificationStatus = to
      events.push({
        eventType: body.isVerified ? 'approved' : 'revoked',
        from: business.verificationStatus,
        to,
        notes: body.notes || undefined,
      })
    }
    if (body.verificationStatus && ['pending', 'approved', 'rejected'].includes(body.verificationStatus)) {
      if (body.verificationStatus !== business.verificationStatus) {
        data.verificationStatus = body.verificationStatus
        if (body.verificationStatus === 'approved') data.isVerified = true
        if (body.verificationStatus === 'rejected' || body.verificationStatus === 'pending') data.isVerified = false
        events.push({
          eventType: body.verificationStatus,
          from: business.verificationStatus,
          to: body.verificationStatus,
          notes: body.notes || undefined,
        })
      }
    }
    if (Object.keys(data).length === 0 && events.length === 0) return bad('NO_CHANGES')

    await db.business.update({ where: { id }, data })
    for (const ev of events) {
      await db.businessVerificationEvent.create({
        data: {
          businessId: id, eventType: ev.eventType, fromStatus: ev.from, toStatus: ev.to,
          performedBy: user?.id, notes: ev.notes || null,
        },
      })
    }
    await logAudit({
      actorUserId: user?.id, action: 'business.admin_updated', entityType: 'Business', entityId: id,
      oldValues: { verificationStatus: business.verificationStatus, commissionRate: business.commissionRate, isActive: business.isActive },
      newValues: { ...data, events }, ipAddress: ipOf(req),
    })
    return ok({ ok: true })
  })
}
